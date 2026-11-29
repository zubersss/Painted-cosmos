// Painted Cosmos: THE RIVER'S WAY AT EACH STROKE CELL, for the water's paint. OWNER: PAINTER (the water group, lane W3).
//
// The look director (24 Nov night, on the game's first view): where a river bends the new strokes fanned out in wedges, like
// planks radiating from a point. The paint lays a current's strokes in cells, each cell's rows turned about its own middle;
// the way it turned them was the pixel's own current, so across a cell where the river bends the rows of one cell turned
// differently from pixel to pixel and bunched into fans. A stroke should take ONE way. The water lead's ruling: the river's
// own current at each stroke cell's centre (world/rivers.js net.currentAt, a function of the place only, so the same on
// every patch and at every level of the ground).
//
// The paint's cells are not one grid: their size goes with the stroke octave, which goes with the distance from the eye
// (8, 16, 31, 63, 125 m ...), and near a cell's edge a pixel weighs the strokes of the cell across it too, each with its
// own way. So the way is not baked into the ground's vertices (one value a vertex, blended across triangles) but laid in a
// small FLOW TEXTURE in the ground chart's own coordinates round the eye (chunks.js pcGroundChart: on a cube face, the
// metres R * atan(q.xy / q.z)): N x N texels of T metres, each the river's downstream way at the texel's centre, turned
// into the chart. The paint reads it at each candidate cell's centre (render/waterchunk.js pcWFlowAt), so every stroke of
// a cell lies one way at every cell size, and the two sides of a cell's edge each have their own.
//
// Built here, a part of the water's frame (world/waterhooks.js WATER_PARTS), after the surface and never inside a sample;
// only with the new paint, the oil look and the flow tree's rivers (S.rivers); ?wflow=0 leaves it out. Rebuilt when the
// eye has gone a quarter of the span from the texture's middle or onto another face of the cube, a slice of rows a frame
// into a back buffer (the build is a few thousand river queries a frame at most), then swapped in whole.
import * as THREE from 'three';
import { MODE } from '../data/mode.js';
import { WATER_PARTS, WATER_BENCH } from '../world/waterhooks.js';
import { getSurface } from '../world/surface.js';

export const WFLOW = { N: 128, T: 12, rowsPerFrame: 16, near: 12, hold: false };   // texels a side, metres a texel, rows built a frame, m past a river's half width; hold: the speed test's row has it off

const _data = new Uint8Array(WFLOW.N * WFLOW.N * 4), _back = new Uint8Array(WFLOW.N * WFLOW.N * 4);
const _tex = new THREE.DataTexture(_data, WFLOW.N, WFLOW.N, THREE.RGBAFormat, THREE.UnsignedByteType);
_tex.magFilter = THREE.LinearFilter; _tex.minFilter = THREE.LinearFilter; _tex.generateMipmaps = false;
_tex.wrapS = _tex.wrapT = THREE.ClampToEdgeWrapping; _tex.needsUpdate = true;
// uWFlowO: the texture's chart origin (x, y, m), its span (m), the cube face it lies on (0..5: axis * 2 + negative)
export const WFLOW_U = { uWFlowTex: { value: _tex }, uWFlowO: { value: new THREE.Vector4(0, 0, 1, -1) }, uWFlowOn: { value: 0 } };

// The face a body-local point lies on, and its chart (metres): pcGroundChart's own laying.
export function chartOf(x, y, z, R, out) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  let qx, qy, qz, face;
  if (ax >= ay && ax >= az) { qx = y; qy = z; qz = ax; face = x < 0 ? 1 : 0; }
  else if (ay >= az) { qx = z; qy = x; qz = ay; face = y < 0 ? 3 : 2; }
  else { qx = x; qy = y; qz = az; face = z < 0 ? 5 : 4; }
  out.face = face; out.cx = R * Math.atan2(qx, qz); out.cy = R * Math.atan2(qy, qz);
  return out;
}
// The unit direction whose chart on `face` is (cx, cy): pcGroundChart undone.
export function unchart(face, cx, cy, R, out) {
  const s = (face & 1) ? -1 : 1, tx = Math.tan(cx / R), ty = Math.tan(cy / R), ax = face >> 1;
  let x, y, z;
  if (ax === 0) { x = s; y = tx; z = ty; } else if (ax === 1) { x = ty; y = s; z = tx; } else { x = tx; y = ty; z = s; }
  const l = Math.hypot(x, y, z); out.x = x / l; out.y = y / l; out.z = z / l;
  return out;
}
// A tangent vector (bx, by, bz) at the unit direction (x, y, z), in the chart (pcGroundChartD's laying; unnormalised).
export function chartDir(x, y, z, bx, by, bz, out) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  let qx, qy, qz, dx, dy, dz;
  if (ax >= ay && ax >= az) { qx = y; qy = z; qz = ax; dx = by; dy = bz; dz = bx * Math.sign(x); }
  else if (ay >= az) { qx = z; qy = x; qz = ay; dx = bz; dy = bx; dz = by * Math.sign(y); }
  else { qx = x; qy = y; qz = az; dx = bx; dy = by; dz = bz * Math.sign(z); }
  out.x = (qz * dx - qx * dz) / (qz * qz + qx * qx); out.y = (qz * dy - qy * dz) / (qz * qz + qy * qy);
  return out;
}

// one texel: the river's way at the chart point (cx, cy) on `face`, into `buf` at q
const _u = { x: 0, y: 0, z: 0 }, _c = { x: 0, y: 0, d: 0, hw: 0 }, _cd = { x: 0, y: 0 }, _cur = { x: 0, y: 0, z: 0, d: 0, hw: 0 };
export function texel(net, R, face, cx, cy, buf, q) {
  unchart(face, cx, cy, R, _u);
  if (net.currentAt(_u.x, _u.y, _u.z, _cur) && _cur.d < _cur.hw + WFLOW.near) {
    chartDir(_u.x, _u.y, _u.z, _cur.x, _cur.y, _cur.z, _cd);
    const l = Math.hypot(_cd.x, _cd.y);
    if (l > 1e-9) {
      buf[q] = Math.max(1, Math.min(255, Math.round(128 + 127 * _cd.x / l)));
      buf[q + 1] = Math.max(1, Math.min(255, Math.round(128 + 127 * _cd.y / l)));
      buf[q + 2] = 0; buf[q + 3] = 255;
      return true;
    }
  }
  buf[q] = 128; buf[q + 1] = 128; buf[q + 2] = 0; buf[q + 3] = 0;
  return false;
}

// THE PART: stepped by the water's frame
const B = { body: '', face: -1, ox: 0, oy: 0, row: -1, nFace: -1, nOx: 0, nOy: 0, built: false };
const _e = { face: 0, cx: 0, cy: 0 };
export const WFLOW_PART = {
  name: 'waterflow',
  update(ctx) {
    const W = MODE.water;
    if (!MODE.oil || !W || !(Math.max(W.wpaint, W.wsea || 0) >= 1) || W.wflow === 0) return;
    const S = getSurface(ctx.bodyId), net = S && S.rivers;
    if (!net || typeof net.currentAt !== 'function' || !ctx.camL) { if (B.body === ctx.bodyId) WFLOW_U.uWFlowOn.value = 0; return; }
    const R = S.R, N = WFLOW.N, T = WFLOW.T, span = N * T;
    const p = ctx.camL;
    chartOf(p.x, p.y, p.z, R, _e);
    if (B.row < 0) {
      // (a rebuild is due when the eye is on another world or face, or a quarter of the span from the middle)
      const far = B.body !== ctx.bodyId || B.face !== _e.face || Math.abs(_e.cx - (B.ox + span / 2)) > span / 4 || Math.abs(_e.cy - (B.oy + span / 2)) > span / 4;
      if (!B.built || far) {
        B.nFace = _e.face; B.nOx = Math.round(_e.cx / T) * T - span / 2; B.nOy = Math.round(_e.cy / T) * T - span / 2;
        B.row = 0; B.nBody = ctx.bodyId;
      }
    }
    if (B.row >= 0) {
      const r1 = Math.min(N, B.row + (B.built ? WFLOW.rowsPerFrame : N));      // (the first build at once: nothing to show before it)
      for (let j = B.row; j < r1; j++) for (let i = 0; i < N; i++) texel(net, R, B.nFace, B.nOx + (i + 0.5) * T, B.nOy + (j + 0.5) * T, _back, (j * N + i) * 4);
      B.row = r1;
      if (B.row >= N) {
        _data.set(_back); _tex.needsUpdate = true;
        B.face = B.nFace; B.ox = B.nOx; B.oy = B.nOy; B.body = B.nBody; B.built = true; B.row = -1;
        WFLOW_U.uWFlowO.value.set(B.ox, B.oy, span, B.face);
        WFLOW_U.uWFlowOn.value = WFLOW.hold ? 0 : 1;
      }
    }
    if (B.body !== ctx.bodyId) WFLOW_U.uWFlowOn.value = 0;
  },
};
// (registered by the paint when a water material is made with the switch: render/waterchunk.js waterflowOn)
export function registerWaterflow() {
  if (WATER_PARTS.includes(WFLOW_PART)) return;
  WATER_PARTS.push(WFLOW_PART);
  // (the speed test's rows, ?bench=water: the river's strokes the pixel's own way, the other way from how the run started --
  //  the texture is built only with the switch, so the row turns it off. At the bank and the landing's first view; '400' for
  //  the 400 m view where the speed test lays its own rows there)
  for (const view of ['bank', 'first', '400']) {
    WATER_BENCH.push({ name: "river strokes the pixel's own way", view,
      on: () => { WFLOW.hold = true; WFLOW_U.uWFlowOn.value = 0; },
      off: () => { WFLOW.hold = false; WFLOW_U.uWFlowOn.value = B.built ? 1 : 0; } });
  }
}
