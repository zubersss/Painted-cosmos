// The sea read once a pixel (group D, 30 Nov, for the water lead): under PC_SEA_ONCE, pcPhysSeaRead(p) reads the sea map
// once and the *R twins take its numbers. What the GPU computes cannot be run here; what is checked is the text: the twins
// are the originals with only the reads swapped for the read numbers, they read nothing themselves, the reading is done
// once (one warp read, one blended read: 12 texels), and none of it exists unless a material defines PC_SEA_ONCE.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WATER_GLSL } from './water.js';

const body = (src, head) => { const a = src.indexOf(head); assert.ok(a >= 0, head); return src.slice(a, src.indexOf('\n}\n', a) + 2); };
const READ = '    mat2 Jt; vec2 gw = g + pcPhysSeaWarp(g, Jt);\n    vec4 sdx, sdz; vec4 sm = pcPhysSeaP(g, sdx, sdz);';
const ONCE = '    mat2 Jt = pcSeaJt; vec2 gw = g + pcSeaW;\n    vec4 sdx = pcSeaMdx, sdz = pcSeaMdz; vec4 sm = pcSeaM;';

test('the read-once block exists only under PC_SEA_ONCE, after everything it calls', () => {
  const i = WATER_GLSL.indexOf('#ifdef PC_SEA_ONCE');
  assert.ok(i > 0);
  const outside = WATER_GLSL.slice(0, i);
  for (const n of ['pcPhysSeaRead', 'pcPhysWaterDR', 'pcPhysWaterLongR', 'pcPhysWaterRunupR', 'pcPhysSeaLocalR', 'pcPhysSeaDirR', 'pcSeaJt']) assert.ok(!outside.includes(n), n + ' outside the guard');
  for (const n of ['vec3 pcPhysWaterD(', 'vec3 pcPhysWaterLong(', 'float pcPhysWaterRunup(', 'vec4 pcPhysSeaLocal(', 'vec2 pcPhysSeaDir(', 'vec3 pcPhysWake(']) assert.ok(outside.includes(n), n + ' defined before the block');
});

test('the twins are the originals with only the place and the reads swapped', () => {
  const pairs = [
    ['vec3 pcPhysWaterD(vec3 p, out vec2 along)', 'vec3 pcPhysWaterDR(out vec2 along)'],
    ['float pcPhysWaterRunup(vec3 p, float slope)', 'float pcPhysWaterRunupR(float slope)'],
    ['vec3 pcPhysWaterLong(vec3 p)', 'vec3 pcPhysWaterLongR()'],
  ];
  for (const [o, r] of pairs) {
    const a = body(WATER_GLSL, o), b = body(WATER_GLSL, r);
    assert.ok(a.includes(READ) && b.includes(ONCE), o);
    const back = b.replace(r, o).replace(ONCE, READ).replace('vec2 g = pcSeaG', 'vec2 g = pcPhysGrid(p)');
    assert.equal(back, a, o);
  }
});

test('the twins read nothing; pcPhysSeaRead reads the warp once and the blended sea once', () => {
  for (const r of ['vec3 pcPhysWaterDR(', 'vec3 pcPhysWaterLongR(', 'float pcPhysWaterRunupR(', 'vec4 pcPhysSeaLocalR(', 'vec2 pcPhysSeaDirR(']) {
    assert.doesNotMatch(body(WATER_GLSL, r), /pcPhysSeaWarp\(|pcPhysSeaP\(|pcPhysSeaTap\(|texelFetch|pcPhysGrid\(/, r);
  }
  const rd = body(WATER_GLSL, 'void pcPhysSeaRead(');
  assert.equal((rd.match(/pcPhysSeaWarp\(/g) || []).length, 1);
  assert.equal((rd.match(/pcPhysSeaP\(/g) || []).length, 1);
  assert.equal((rd.match(/pcPhysGrid\(/g) || []).length, 1);
});
