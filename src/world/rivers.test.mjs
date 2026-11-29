// Painted Cosmos: rivers drawn from the drainage field's own flow tree (?rivers=tree; docs/lead/WATER-DESIGN.md 3.2).
// OWNER: PAINTER (the water group, lane W1). Run: node --test src/world/rivers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODE, overlayOil } from '../data/mode.js';
import { LOOKS } from '../data/looks.js';
MODE.oil = true; overlayOil(LOOKS); MODE.water.rivers = 1;
const { getSurface, makeSample, NOLQ } = await import('./surface.js');
const { ensureDrainage } = await import('./drainage.js');
const { attachRivers } = await import('./rivers.js');

const S = getSurface('earth');
const spawn = S.getSpawn();                      // (the landing, as the game has it before the rivers attach)
const D = ensureDrainage('earth');
const t0 = performance.now();
const net = attachRivers(S, D);
const buildMs = performance.now() - t0;

test('the field kept its flow tree for the rivers, and its levels are v34\'s', () => {
  assert.ok(D.to && D.accF && D.ordR, 'to, accF and the routing order are kept');
  assert.ok(D.lvlR, 'the routing had its own flood over the roughened base');
  for (let p = 0; p < D.g.len; p += 97) if (D.ter[p] !== 0 || D.lvl[p] !== 0) assert.ok(D.lvl[p] >= D.ter[p] - 1e-3);
});

test('a network: every reach ends in a junction, the sea, the edge of the wood or an outlet, and some reach the sea', () => {
  assert.ok(net, 'attached');
  assert.equal(S.rivers, net);
  const ends = {};
  for (const r of net.reaches) { ends[r.end] = (ends[r.end] || 0) + 1; assert.ok(['join', 'sea', 'edge', 'outlet'].includes(r.end)); }
  assert.ok((ends.join || 0) > 50, 'rivers join rivers: ' + JSON.stringify(ends));
  assert.ok(net.mouths.length > 5, 'rivers reach the coast: ' + net.mouths.length + ' mouths');
  for (const m of net.mouths) assert.ok(m.levelTop >= m.levelSea - 1e-3, 'a mouth stands over the sea');
});

test('the water never rises downstream, and the rivers widen downstream', () => {
  const { sP, sW, sR, nSeg } = net;
  let rises = 0, narrows = 0, steps = 0;
  for (let s = 0; s + 1 < nSeg; s++) {
    if (sR[s] !== sR[s + 1]) continue;
    steps++;
    if (sP[s * 2 + 1] > sP[s * 2] + 1e-4) rises++;
    if (sP[(s + 1) * 2] > sP[s * 2 + 1] + 1e-4) rises++;
  }
  assert.equal(rises, 0, 'no segment rises (of ' + steps + ')');
  // widths: along each reach the width at its last segment is at least the first's (save the thinning at a wood's edge)
  const first = new Map(), last = new Map();
  for (let s = 0; s < nSeg; s++) { if (!first.has(sR[s])) first.set(sR[s], sW[s * 2]); last.set(sR[s], sW[s * 2 + 1]); }
  // (a river is one curve through its junctions, so the thinning over a wood's edge's last 90 m may reach back past a junction
  //  into the reach above it: net.reaches[r].thin says so)
  for (const [r, w0] of first) if (net.reaches[r].end !== 'edge' && !net.reaches[r].thin && last.get(r) < w0 - 1e-3) narrows++;
  assert.equal(narrows, 0, 'no reach ends narrower than it starts');
});

test('a sample on a river: the water there, a current running downstream, a level that falls with it', () => {
  const o = makeSample(S.nB), R = S.R;
  // the middle of a long segment of a wide river, inland (a reach that ends in a junction: at the sea the mouth is lane W2's
  // to cut, and at a wood's edge the river thins away into ground that is not the wood's)
  let best = -1;
  for (let s = 0; s < net.nSeg; s++) if (net.sW[s * 2] > 4 && net.reaches[net.sR[s]].end === 'join' && !net.reaches[net.sR[s]].thin && (best < 0 || net.sQ[s] > net.sQ[best])) best = s;
  assert.ok(best >= 0);
  const a = best * 3;
  const mid = [0, 1, 2].map((i) => (net.sA[a + i] + net.sB[a + i]) * 0.5 / R);
  const l = Math.hypot(...mid); for (let i = 0; i < 3; i++) mid[i] /= l;
  S.sample(mid[0], mid[1], mid[2], o, true);
  assert.ok(o.lq !== NOLQ && o.lq > o.h, 'water on the river: ground ' + o.h.toFixed(2) + ', water ' + o.lq.toFixed(2));
  assert.ok(o.fu !== 0 || o.fv !== 0, 'a current');
  // the current's direction against the segment's own (downstream), in the place's tangent axes
  const [x, y, z] = mid;
  let ux, uy, uz; if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
  const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
  const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
  const bx = net.sB[a] - net.sA[a], by = net.sB[a + 1] - net.sA[a + 1], bz = net.sB[a + 2] - net.sA[a + 2];
  const du = bx * ux + by * uy + bz * uz, dv = bx * vx + by * vy + bz * vz;
  assert.ok(o.fu * du + o.fv * dv > 0, 'the current runs downstream');
});

test('currentAt (for the paint\'s one way a cell): the same way the sample gives, inside the rivers of the tree, and at the meeting by the landing', () => {
  const o = makeSample(S.nB), out = {};
  let n = 0, agree = 0, worst = 1, ring = 0;
  // points across the middles of the rivers' segments, and a ring round the landing where two meet
  const pts = [];
  for (let s = 0; s < net.nSeg; s += 7) { const a = s * 3; for (const t of [0.25, 0.5, 0.75]) pts.push([0, 1, 2].map((i) => net.sA[a + i] + (net.sB[a + i] - net.sA[a + i]) * t)); }
  for (let k = 0; k < 400; k++) { const an = k * 2.399, r = 2 + (k % 40) * 1.5; const k3 = r / S.R; pts.push([spawn.x + Math.cos(an) * k3, spawn.y + Math.sin(an) * k3, spawn.z + Math.cos(an * 1.3) * k3]); }      // (spawn is a unit direction)
  for (const p of pts) {
    const l = Math.hypot(...p), x = p[0] / l, y = p[1] / l, z = p[2] / l;
    S.sample(x, y, z, o, true);
    if (!(Math.abs(o.rsd) < o.rhw) || (o.fu === 0 && o.fv === 0)) continue;      // (inside a river of the tree, with a current)
    if (!net.currentAt(x, y, z, out)) continue;
    let ux, uy, uz; if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
    const cu = out.x * ux + out.y * uy + out.z * uz, cv = out.x * vx + out.y * vy + out.z * vz;
    const dot = cu * o.fu + cv * o.fv;
    n++; if (dot > 0.9999) agree++; worst = Math.min(worst, dot); if (pts.indexOf(p) >= pts.length - 400) ring++;
  }
  if (process.env.PC_VERBOSE) console.log('currentAt: ' + agree + ' of ' + n + ' agree, worst cos ' + worst.toFixed(4) + ', ring ' + ring);
  assert.ok(n > 200, 'river points asked: ' + n);
  assert.ok(agree >= n * 0.97, 'the same way as the sample at ' + agree + ' of ' + n + ' (worst cos ' + worst.toFixed(4) + ')');
  // a unit vector in the tangent plane, and false far from every river of the tree
  const l0 = Math.hypot(spawn.x, spawn.y, spawn.z);
  if (net.currentAt(spawn.x / l0, spawn.y / l0, spawn.z / l0, out)) {
    assert.ok(Math.abs(Math.hypot(out.x, out.y, out.z) - 1) < 1e-9);
    assert.ok(Math.abs(out.x * spawn.x / l0 + out.y * spawn.y / l0 + out.z * spawn.z / l0) < 1e-9);
  }
});

test('the landing stays dry, with a brook by it', () => {
  const o = makeSample(S.nB);
  S.sample(spawn.x, spawn.y, spawn.z, o, true);
  assert.ok(!(o.lq !== NOLQ && o.lq > o.h - 0.3), 'dry at the landing');
  assert.ok(o.s < 60, 'water within 60 m of the landing (s = ' + o.s.toFixed(1) + ')');
});

test('the trees stand back from the point bars: none on the bar, fewer within 6 m of it (F, 24 Nov)', () => {
  const o = makeSample(S.nB), R = S.R;
  let seed = 17; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let ex = spawn.z, ez = -spawn.x; const el = Math.hypot(ex, ez); ex /= el; ez /= el;
  const nx = spawn.y * ez, ny = spawn.z * ex - spawn.x * ez, nz = -spawn.y * ex;
  let zone = 0, bad = 0;
  for (let i = 0; i < 60000; i++) {
    const e = (rnd() * 2 - 1) * 2000, n = (rnd() * 2 - 1) * 2000;
    let x = spawn.x + (ex * e + nx * n) / R, y = spawn.y + (ny * n) / R, z = spawn.z + (ez * e + nz * n) / R; const l = Math.hypot(x, y, z);
    S.sample(x / l, y / l, z / l, o, true);
    // (barZone is written by the rivers' sample, which runs for a point where a wood's recipe does: only those are asked)
    if (S.biomes[o.top].terrain !== 'forest') continue;
    const bz = S._ctx.barZone || 0;
    if (bz > 0.05) { zone++; if (o.trees > 1 - bz + 1e-6) bad++; }
  }
  assert.ok(zone > 30, 'points by a bar: ' + zone);
  assert.equal(bad, 0, 'trees no denser than 1 - barZone by a bar');
});

test('the budget: build, memory and the cost of a sample', () => {
  assert.ok(buildMs < 600, 'the network built in ' + buildMs.toFixed(0) + ' ms (here; the design budget is 150 ms with the drainage)');
  assert.ok(net.bytes() < 2.5 * 1024 * 1024, 'memory ' + (net.bytes() / 1024).toFixed(0) + ' KB');
  const o = makeSample(S.nB), R = S.R, c = [spawn.x, spawn.y, spawn.z];
  let ex = c[2], ez = -c[0]; const el = Math.hypot(ex, ez); ex /= el; ez /= el;
  const nx = c[1] * ez, ny = c[2] * ex - c[0] * ez, nz = -c[1] * ex;
  const N = 40000, P = new Float64Array(N * 3); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const e = (rnd() * 2 - 1) * 900, n = (rnd() * 2 - 1) * 900; let x = c[0] + (ex * e + nx * n) / R, y = c[1] + (ny * n) / R, z = c[2] + (ez * e + nz * n) / R; const k = Math.hypot(x, y, z); P[i * 3] = x / k; P[i * 3 + 1] = y / k; P[i * 3 + 2] = z / k; }
  // (against today's rivers in the same run, not a number of microseconds: the suites share this machine with other work, and
  //  an absolute limit failed once at 4.01 us under load where the sample costs 1.5 us alone)
  const time = () => {
    for (let i = 0; i < N; i++) S.sample(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], o, false);
    const t = performance.now();
    for (let i = 0; i < N; i++) S.sample(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], o, false);
    return (performance.now() - t) * 1000 / N;
  };
  // (alternated over four rounds and the best of each kept: the suite runs its files side by side, and a burst of load
  //  between two single timings failed this test at 3.36 against 2.09 us where alone it reads 1.65 against 2.66)
  const keep = S.rivers;
  let us = Infinity, today = Infinity;
  for (let k = 0; k < 4; k++) { S.rivers = keep; us = Math.min(us, time()); S.rivers = null; today = Math.min(today, time()); }
  S.rivers = keep;
  // (a sanity bound, not the budget: measured alone the tree's sample is CHEAPER, 1.49-1.65 us against 2.29-2.66 us, and that
  //  measurement is docs/notes/water.md's; under the suite's own load the two timings still wander, so the test only
  //  catches a real regression -- twice today's)
  assert.ok(us < today * 2, 'a sample in the wood ' + us.toFixed(2) + ' us with the tree rivers, ' + today.toFixed(2) + ' us with today\'s');
});

test('no seam: walking away from the rivers, the ground steps no more often than today\'s does along the same lines', () => {
  const o = makeSample(S.nB), R = S.R;
  const walk = () => {
    let big = 0, band = 0;
    for (let s = 0; s < net.nSeg; s += 61) {
      const a = s * 3, mx = (net.sA[a] + net.sB[a]) / 2, my = (net.sA[a + 1] + net.sB[a + 1]) / 2, mz = (net.sA[a + 2] + net.sB[a + 2]) / 2;
      const ml = Math.hypot(mx, my, mz), ux = mx / ml, uy = my / ml, uz = mz / ml;
      const bx = net.sB[a] - net.sA[a], by = net.sB[a + 1] - net.sA[a + 1], bz = net.sB[a + 2] - net.sA[a + 2];
      let px = uy * bz - uz * by, py = uz * bx - ux * bz, pz = ux * by - uy * bx; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
      for (const side of [1, -1]) {
        let prev = null;
        for (let d = 60; d <= 160; d += 0.5) {
          let x = mx + px * d * side, y = my + py * d * side, z = mz + pz * d * side; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
          S.sample(x, y, z, o, false);
          if (prev !== null) { const j = Math.abs(o.h - prev); if (j > 1) { big++; if (d > 95 && d < 105) band++; } }
          prev = o.h;
        }
      }
    }
    return { big, band };
  };
  const t = walk(); const keep = S.rivers; S.rivers = null; const v = walk(); S.rivers = keep;
  assert.ok(t.big <= v.big * 1.1 + 5, 'steps over 1 m: tree ' + t.big + ', today ' + v.big);
  assert.ok(t.band <= v.band + 3, 'steps over 1 m at the 100 m switch: tree ' + t.band + ', today ' + v.band);
});

test('a world with no wood gets no network and no rough routing: under ?rivers=tree it is the world it was', () => {
  for (const id of ['venus', 'jupiter', 'saturn', 'uranus', 'neptune']) {
    const Sx = getSurface(id), Dx = ensureDrainage(id);
    if (!Dx) continue;
    assert.equal(Dx.rough, 0, id + ': no roughness in its routing');
    assert.equal(Dx.to, null, id + ': no flow tree kept');
    assert.equal(attachRivers(Sx, Dx), null, id + ': no network');
    assert.equal(Sx.rivers, null);
  }
});
