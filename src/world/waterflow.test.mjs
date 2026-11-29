// Painted Cosmos: the river's way at each stroke cell (render/waterflow.js, the water's paint, lane W3) -- the chart it is laid
// in, and the river's way it holds. OWNER: PAINTER (the water group). Run: node --test src/world/waterflow.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const three = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../vendor/three/three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: '${three}', shortCircuit: true };
  return next(specifier, context);
}`), import.meta.url);
const { MODE, overlayOil, waterFromSearch } = await import('../data/mode.js');
const { LOOKS } = await import('../data/looks.js');
const { chartOf, unchart, chartDir, texel, WFLOW_U, WFLOW_PART, WFLOW } = await import('../render/waterflow.js');
// (after the import: the surface's chain loads render/shared.js, which sets MODE.oil from the page's address, none here)
MODE.oil = true; overlayOil(LOOKS);

test('the chart: a place and back, on every face; a way on the ground turned into the chart as the chart itself turns', () => {
  const R = 4000, c = {}, u = {}, d = {};
  for (const p of [[0.3, 0.8, 0.5], [-0.9, 0.2, 0.1], [0.1, -0.7, 0.6], [0.2, 0.3, -0.9], [0.7, 0.1, 0.2], [-0.1, 0.2, -0.95]]) {
    const l = Math.hypot(...p), x = p[0] / l, y = p[1] / l, z = p[2] / l;
    chartOf(x, y, z, R, c); unchart(c.face, c.cx, c.cy, R, u);
    assert.ok(Math.hypot(u.x - x, u.y - y, u.z - z) < 1e-9, 'round trip on face ' + c.face);
    // a small step along a tangent way: the chart moves by chartDir times the step
    let tx = -y, ty = x, tz = 0; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const e = 1e-6, c2 = {}; chartOf(x + tx * e, y + ty * e, z + tz * e, R, c2);
    chartDir(x, y, z, tx, ty, tz, d);
    if (c2.face === c.face) {
      const mx = (c2.cx - c.cx) / e / R, my = (c2.cy - c.cy) / e / R;
      assert.ok(Math.abs(mx - d.x) < 1e-3 && Math.abs(my - d.y) < 1e-3, 'chartDir ' + [mx, my, d.x, d.y]);
    }
  }
});

test('with the oil look\'s rivers: the texture holds the river\'s way at the landing, nothing far from a river, and its frame builds it', async () => {
  waterFromSearch('?look=oil');
  try {
    const WH = await import('./waterhooks.js');
    await WH.loadWater(); MODE.oil = true; WH.ensureWater('earth');      // (the water's parts load render/shared.js too: the flag again)
    const { getSurface, makeSample } = await import('./surface.js');
    const S = getSurface('earth'), R = S.R, net = S.rivers;
    assert.ok(net && typeof net.currentAt === 'function');
    // the landing's river, 10 m south of the landing: the texel's way against the sample's own current turned into the chart
    const P0 = [0.19461, 0.62161, 0.75877], l0 = Math.hypot(...P0);
    const off = (e, n) => { const u = P0.map((v) => v / l0); let ex = u[2], ey = 0, ez = -u[0]; const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el; const nx = u[1] * ez - u[2] * ey, ny = u[2] * ex - u[0] * ez, nz = u[0] * ey - u[1] * ex; const x = u[0] + (ex * e + nx * n) / R, y = u[1] + (ey * e + ny * n) / R, z = u[2] + (ez * e + nz * n) / R, k = Math.hypot(x, y, z); return [x / k, y / k, z / k]; };
    const p = off(0, -10), c = {}; chartOf(p[0], p[1], p[2], R, c);
    const buf = new Uint8Array(4);
    assert.ok(texel(net, R, c.face, c.cx, c.cy, buf, 0), 'a river at the landing');
    const tx = (buf[0] - 128) / 127, ty = (buf[1] - 128) / 127;
    const o = makeSample(S.nB); S.sample(p[0], p[1], p[2], o, false);
    // the sample's current in its own tangent axes (surface.js / patchgen: u = (-z, 0, x) or (0, z, -y), v = up x u)
    const [x, y, z] = p; let ux, uy, uz; if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
    const bx = ux * o.fu + vx * o.fv, by = uy * o.fu + vy * o.fv, bz = uz * o.fu + vz * o.fv, d = {};
    chartDir(x, y, z, bx, by, bz, d); const dl = Math.hypot(d.x, d.y);
    assert.ok(dl > 0, 'the sample has a current there');
    assert.ok((tx * d.x + ty * d.y) / dl > 0.95, 'the texture runs the river\'s own way: ' + [tx, ty, d.x / dl, d.y / dl]);
    // far from any river (the open sea south-west): nothing
    const q = off(-1720, -1240), c2 = {}; chartOf(q[0], q[1], q[2], R, c2);
    assert.equal(texel(net, R, c2.face, c2.cx, c2.cy, buf, 0), false, 'no river at sea');
    // the part builds the texture round the eye, whole on its first frame
    WFLOW_U.uWFlowOn.value = 0;
    WFLOW_PART.update({ bodyId: 'earth', camL: { x: p[0] * R, y: p[1] * R, z: p[2] * R }, dt: 0.016 });
    assert.equal(WFLOW_U.uWFlowOn.value, 1, 'built');
    assert.equal(WFLOW_U.uWFlowO.value.z, WFLOW.N * WFLOW.T);
    assert.equal(WFLOW_U.uWFlowO.value.w, c.face);
  } finally { waterFromSearch(''); }
});
