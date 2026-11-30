// Painted Cosmos: THE MERES (?meres=1, the oil look; world/surface.js, the misty wetland's recipe in _generic). OWNER: PAINTER
// (the far view, group C). Run: node --test src/world/meres.test.mjs
// The wetland's water gathered into a few large meres instead of a lace of small pools, a fifth of it kept in small reed
// pools: the same share of water, nothing else on the planet touched, Earth's landing where it was.
// (THE BIT-EXACT PROOF that the switch off leaves the world as it was is a fingerprint over 30,000 wetland points and 10,000
// others, recorded before the switch was written: run with PC_MERES_PROOF=1. It is not run by default, since any later
// change to the planet's surface moves the fingerprint.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { MODE, overlayOil } from '../data/mode.js';
import { LOOKS } from '../data/looks.js';
MODE.oil = true; overlayOil(LOOKS);
const { getSurface, makeSample, NOLQ, setMeres, setMarshFields } = await import('./surface.js');

const S = getSurface('earth');
const wi = S.biomes.findIndex((b) => b.terrain === 'wetland');
const w = new Float32Array(S.nB), o = makeSample(S.nB);
const pts = (n, wet, seed0) => {
  let seed = seed0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = [];
  while (out.length < n) {
    const z = rnd() * 2 - 1, t = rnd() * 6.2832, r = Math.sqrt(1 - z * z), x = r * Math.cos(t), y = r * Math.sin(t);
    S.biomeWeights(x, y, z, w);
    if (wet ? w[wi] >= 0.95 : w[wi] === 0) out.push([x, y, z]);
  }
  return out;
};
const pooled = (p) => { S.sample(p[0], p[1], p[2], o, false); return o.lq !== NOLQ && o.lq > o.h; };
const WET = pts(4000, true, 11), DRY = pts(3000, false, 13);

test('the switch: off in Node unless asked; nothing off the wetland moves when it is on', () => {
  const F = ['h', 'lq', 'r', 'g', 'b', 'r2', 'g2', 'b2', 'trees'];
  setMeres(false);
  const off = DRY.map((p) => { S.sample(p[0], p[1], p[2], o, true); return F.map((k) => o[k]); });
  setMeres(true);
  const on = DRY.map((p) => { S.sample(p[0], p[1], p[2], o, true); return F.map((k) => o[k]); });
  setMeres(false);
  assert.deepEqual(on, off, 'a point off the wetland is the same with the meres on');
});

test('the same share of water, most of it in meres, a fifth in small reed pools', () => {
  setMeres(false); const s0 = WET.filter(pooled).length / WET.length;
  setMeres(true); const s1 = WET.filter(pooled).length / WET.length;
  setMeres(false);
  assert.ok(Math.abs(s0 - 0.392) < 0.03, 'the wetland\'s pools without the switch: ' + s0.toFixed(3));
  assert.ok(Math.abs(s1 - s0) < 0.03, 'the share of water kept: ' + s0.toFixed(3) + ' -> ' + s1.toFixed(3));
  // (pools crossed along lines through the wetland, 4 m steps: fewer, and the water in much longer runs)
  const runs = (on) => {
    setMeres(on); const a = [];
    for (let L = 0; L < 16; L++) {
      const p = WET[L * 211 % WET.length], d = [Math.sin(L * 1.7), Math.cos(L * 2.3), Math.sin(L * 0.9 + 1)];
      const dp = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; for (let i = 0; i < 3; i++) d[i] -= dp * p[i];
      const dl = Math.hypot(...d); let run = 0;
      for (let s = 0; s < 400; s++) {
        const q = [0, 1, 2].map((i) => p[i] + d[i] / dl * s * 4 / S.R), ql = Math.hypot(...q);
        if (pooled(q.map((v) => v / ql))) run += 4; else if (run) { a.push(run); run = 0; }
      }
    }
    setMeres(false);
    return a;
  };
  // (most of the water now lies in meres, runs of 150 m and more; a fifth stays in the old small reed pools, the look
  // director's marsh on foot)
  const r0 = runs(false), r1 = runs(true);
  const big = (a) => a.filter((v) => v >= 150).reduce((s, v) => s + v, 0) / Math.max(1, a.reduce((s, v) => s + v, 0));
  assert.ok(big(r1) > 0.5 && big(r1) > big(r0) * 3, 'the water in runs of 150 m and more: ' + big(r0).toFixed(2) + ' -> ' + big(r1).toFixed(2));
  assert.ok(r1.filter((v) => v < 60).length > 10, 'small reed pools kept: ' + r1.filter((v) => v < 60).length + ' crossed');
});

test('Earth\'s landing is where it was', () => {
  // (each in a fresh process: the landing search lays its levelled pads into the world, so a second search in the same
  // process would stand on the first one's pads)
  const src = "import { MODE, overlayOil } from './src/data/mode.js'; import { LOOKS } from './src/data/looks.js'; MODE.oil = true; overlayOil(LOOKS);" +
    " const { getSurface } = await import('./src/world/surface.js'); const p = getSurface('earth').getSpawn();" +
    " console.log([p.x, p.y, p.z, p.yaw, p.pitch].map((v) => v.toFixed(9)).join(' '));";
  const run = (m) => execFileSync(process.execPath, ['--input-type=module', '-e', src], { cwd: new URL('../..', import.meta.url).pathname, env: { ...process.env, PC_MERES: m } }).toString().trim();
  const a = run('0'), b = run('1');
  assert.ok(/^[-0-9. ]+$/.test(a), 'a landing: ' + a);
  assert.equal(b, a);
});

test('the switch off leaves the world as it was, to the bit (PC_MERES_PROOF=1)', { skip: process.env.PC_MERES_PROOF !== '1' && 'a one-off proof: PC_MERES_PROOF=1' }, () => {
  setMeres(false);
  const wa = new Float32Array(S.nB); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer); let hsh = 2166136261;
  const F = ['h', 'lq', 'r', 'g', 'b', 'r2', 'g2', 'b2', 'dry', 'wet', 'canopy', 'trees', 'under', 'rock', 'snowK'];
  let nw = 0, na = 0;
  while (nw < 30000 || na < 10000) {
    const z = rnd() * 2 - 1, t = rnd() * 6.2832, r = Math.sqrt(1 - z * z), x = r * Math.cos(t), y = r * Math.sin(t);
    S.biomeWeights(x, y, z, wa); const isW = wa[wi] >= 0.95;
    if (isW ? nw >= 30000 : na >= 10000) continue;
    if (isW) nw++; else na++;
    S.sample(x, y, z, o, true);
    for (const k of F) { f32[0] = o[k] || 0; hsh = Math.imul(hsh ^ u32[0], 16777619) >>> 0; }
  }
  assert.equal(hsh.toString(16), 'aa5d7220', 'recorded on farview before the switch was written');
});

test('the marsh in fields (?marshfields=1): two tones one value step apart, nothing off the wetland moves', () => {
  const F = ['h', 'lq', 'r', 'g', 'b', 'r2', 'g2', 'b2'];
  setMarshFields(false);
  const off = DRY.map((p) => { S.sample(p[0], p[1], p[2], o, true); return F.map((k) => o[k]); });
  setMarshFields(true);
  const on = DRY.map((p) => { S.sample(p[0], p[1], p[2], o, true); return F.map((k) => o[k]); });
  // (the wetland's land, off the pools: how much lies in the ochre fields, by the wash's value)
  let hi = 0, n = 0;
  for (const p of WET) { S.sample(p[0], p[1], p[2], o, true); if (o.lq !== NOLQ && o.lq > o.h) continue; n++; if (Math.max(o.r, o.g, o.b) > 0.70) hi++; }
  setMarshFields(false);
  assert.deepEqual(on, off, 'a point off the wetland is the same with the fields on');
  assert.ok(hi / n > 0.3 && hi / n < 0.7, 'the ochre fields take ' + (hi / n).toFixed(2) + ' of the land');
});
