// Dump the exact fragment text three.js hands the GPU for one painted program (default: the ground, pc-terrain),
// headless, without waiting for the software GPU to compile it. The text is taken when three.js calls shaderSource,
// which happens at the first frame that draws the program.
//
// Usage (from any directory; <tree> is the checkout to measure, it must have tools/serve.mjs):
//   node tools/shadercount/dump.mjs <tree> <out.frag.glsl> [pagePathAndQuery] [--name pc-terrain] [--timeout 600000]
// Default page: /gallery.html?body=earth&t=0&ui=0&quality=1&look=oil&biome=alpine_meadow&time=12&cam=high
// Of all programs with that name it keeps the longest fragment text (the one with the most parts compiled in) and
// prints each one's #define PC_ list, so you can see which parts the dump carries.
// One browser at a time on the cloud machine: do not run this while a still is being rendered.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const pos = []; const opt = { name: 'pc-terrain', timeout: '600000' };
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else pos.push(args[i]); }
if (pos.length < 2) { console.error('usage: node dump.mjs <tree> <out.frag.glsl> [pagePathAndQuery] [--name pc-terrain]'); process.exit(2); }
const [tree, out] = pos;
const pagePath = pos[2] || '/gallery.html?body=earth&t=0&ui=0&quality=1&look=oil&biome=alpine_meadow&time=12&cam=high';
const root = path.resolve(tree);
const { startServer } = await import(pathToFileURL(path.join(root, 'tools/serve.mjs')).href);
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];

const srv = await startServer(0, root);
const browser = await chromium.launch({ args: GL_ARGS });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
await page.addInitScript((name) => {
  window.__pcDump = [];
  const P = WebGL2RenderingContext.prototype, src = P.shaderSource;
  P.shaderSource = function (sh, text) {
    try {
      if (this.getShaderParameter(sh, this.SHADER_TYPE) === this.FRAGMENT_SHADER && text.includes('#define SHADER_NAME ' + name + '\n')) window.__pcDump.push(text);
    } catch (e) { }
    return src.call(this, sh, text);
  };
}, opt.name);
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(srv.url + (pagePath.startsWith('/') ? pagePath : '/' + pagePath));
const t0 = Date.now(); let n = 0, settled = 0;
while (Date.now() - t0 < +opt.timeout) {
  await page.waitForTimeout(2000);
  const k = await page.evaluate(() => window.__pcDump.length);
  if (k > 0 && k === n) { if (++settled >= 3) break; } else settled = 0;      // (6 s with no new program of that name)
  n = k;
}
const texts = await page.evaluate(() => window.__pcDump);
await browser.close(); srv.server.close();
if (!texts.length) { console.error('no fragment program named ' + opt.name + ' within the timeout' + (errs.length ? '; page errors: ' + errs.join(' | ') : '')); process.exit(1); }
const defs = (t) => (t.match(/^#define PC_[A-Z0-9_]+/gm) || []).map((s) => s.slice(8)).join(' ');
texts.forEach((t, i) => console.log(`program ${i}: ${t.length} chars; ${defs(t)}`));
const best = texts.reduce((a, b) => (b.length > a.length ? b : a));
fs.writeFileSync(out, best);
console.log(`kept the longest (${best.length} chars) -> ${out}`);
