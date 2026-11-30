// Painted Cosmos: THE WATER'S OWN PAINT, the GLSL the water's materials share. OWNER: PAINTER (the water group, lane W3).
//
// docs/lead/WATER-DESIGN.md 3.4 and 5.3. Everything here is the water's NEW paint, asked for in the address with
// ?wpaint=2 (data/mode.js MODE.water.wpaint). Without it nothing of this file is compiled into any shader and the
// water is v37's paint exactly. With it the paint is compiled in behind ONE UNIFORM (uWPaint), so the speed test can
// time v37's paint against the new one without rebuilding a shader (core/bench.js, the rows registered below).
//
// What the water's materials include from here (render/materials.js WATER_FRAG; the falls' material of the bodies of
// water, render/fallmat.js, may include WATERCHUNK_GLSL for its plunge pool: the functions' names and arguments below
// are its interface and stay as they are):
//   pcWStrokes(ch, wdx, wdy, d, spd, w0, asp, oc, out rnd, out rndN, out own)  the water's strokes at a pixel
// It needs chunks.js' pcThinR, pcChartToPx and uTime (in every painted fragment shader's FRAG_PARS).
import { MODE } from '../data/mode.js';
import { WATER_BENCH } from '../world/waterhooks.js';
import { WAKES2 } from '../physics/water.js';
import { SPLASHES } from '../physics/splash.js';
import { WFLOW_U, registerWaterflow } from './waterflow.js';
export { WFLOW_U };

// The new paint is compiled in with the oil look when either water asks for it (read at use: MODE is set after this module
// runs). Its level is a uniform, one for rivers and ponds (uWPaint, ?wpaint=: 1 the new strokes, the default) and one for
// the sea and the water at its level (uWSea, ?wsea=, else as ?wpaint=: 0 v37's by default); 2 is the strokes and the new
// colour (steps 2-3, under review). ?wpaint=0 alone puts both to 0 and nothing of this is compiled: v37's water exactly.
const lv = (v) => Math.max(0, Math.min(2, v | 0));
// (the sea's own part of the new paint -- its pointed strokes, their turn -- compiled in only when the sea takes the new
// paint: ?wsea >= 1, or ?wpaint=2 alone)
export function wseaOn() { const W = MODE.water; return !!(MODE.oil && W && (W.wsea || 0) >= 1); }
export function wpaintOn() {
  const W = MODE.water;
  const on = !!(MODE.oil && W && Math.max(W.wpaint, W.wsea || 0) >= 1);
  if (on) {
    WPAINT.uWPaint.value = lv(W.wpaint); WPAINT.uWSea.value = lv(W.wsea || 0);
    WPAINT.uWTurn.value = Math.tan(Math.max(0, Math.min(25, W.wturn ?? 10)) * Math.PI / 180);
    WPAINT.uWLace.value = Math.max(0, W.wlace || 0);
  }
  return on;
}

// THE PLAYER'S OWN SMALL WAVES (lane W4, ?wakes=2) and SPLASHES (?splash=1), with the oil look. Physics keeps their sources
// (physics/water.js WAKES2, physics/splash.js) but never turns them on itself: the paint does, here, when a water material
// is made with the switch. The uniforms are physics' own array and live count, read every frame.
export function wakesOn() {
  const on = !!(MODE.oil && MODE.water && MODE.water.wakes >= 2);
  if (on) WAKES2.on = true;
  if (MODE.oil && MODE.water && MODE.water.splash >= 1) SPLASHES.on = true;
  return on;
}
// THE RIVER'S WAY AT EACH STROKE CELL (render/waterflow.js; the look director's wedges): with the new paint, the oil look and
// the flow tree's rivers, unless ?wflow=0. The texture is built by the water's frame; the paint reads it (PC_WFLOW).
export function waterflowOn() {
  const W = MODE.water;
  const on = !!(MODE.oil && W && Math.max(W.wpaint, W.wsea || 0) >= 1 && W.rivers && W.wflow !== 0);
  if (on) registerWaterflow();
  return on;
}
export const WAKE_U = { uWWake: { value: WAKES2.buf }, uWWakeN: { get value() { return WAKES2.live; }, set value(v) { /* (physics owns it) */ } } };

// THE WATER THAT COMES AND GOES WITH THE RAIN (?runoff=1, the water group's lead's contract): the world's wetness now, the
// streams' rise and the brown, from world/waterstate.js (fetched only with the switch; its hydrograph is stepped by the
// water's frame), read every frame into uRunoff = (wet, rise m, mud, 0).
let _ws = null, _wsP = null;
const _ro = new Float32Array(4);
export function runoffOn() {
  if (!(MODE.oil && MODE.water && MODE.water.runoff)) return false;
  if (!_wsP) _wsP = import('../world/waterstate.js').then((m) => { _ws = m.WATERSTATE; }).catch(() => {});
  return true;
}
export const RUNOFF_U = { uRunoff: { get value() { if (_ws) { _ro[0] = _ws.wet; _ro[1] = _ws.rise; _ro[2] = _ws.mud; } return _ro; }, set value(v) { /* (the world's) */ } } };

// 1: the new strokes, 2: and the new colour, 0: v37's; uWPaint on rivers and ponds, uWSea on the sea. The same object in every
// water material, so one write switches them all.
export const WPAINT = { uWPaint: { value: 1 }, uWSea: { value: 0 }, uWTurn: { value: Math.tan(10 * Math.PI / 180) }, uWLace: { value: 0 } };
// (uWLace: past this many metres the churn's lace is laid as its mean, its strokes not worked out: ?wlace=, 0 never. A
//  phone-only cut, the look director's call of 30 Nov: the lace is the largest block of the water's program)
// (uWTurn: the tangent of the most a stroke of the sea is turned from its row, on the screen: ?wturn=, degrees, 10 by
//  default, 0 none. E-W2 and the look director: the open sea laid in strokes, not hair)

// The speed test's rows for the new paint (WATER-DESIGN.md 6; the coordinator, 24 Nov: the table that decides v39.6's
// water paint): at the brook's bank, the sea shore and the landing's first view, each against its own view's "as set"
// row, and each ASKING THE OTHER WAY FROM HOW THE RUN STARTED (as the trees' rows do). Started with the new paint
// (?wpaint=1 or 2): the row lays v37's, by the uniform. Started with v37's (?wpaint=0, the default): the new paint is not
// compiled in, so the row compiles it into every water material (WATER_MATS, from render/materials.js) and takes it out
// again after; three.js keeps both programs, so only the first swap compiles, and the row is timed after the table's own
// settling wait. Registered once, in the oil look.
export const WATER_MATS = [];
let benched = false;
function compileWPaint(level) {
  for (const m of WATER_MATS) {
    if (level >= 1) { m.defines.PC_WPAINT = 1; m.uniforms.uWPaint = WPAINT.uWPaint; m.uniforms.uWSea = WPAINT.uWSea; m.uniforms.uWTurn = WPAINT.uWTurn; m.uniforms.uWLace = WPAINT.uWLace; if (wseaOn()) m.defines.PC_WSEA = 1; } else { delete m.defines.PC_WPAINT; delete m.defines.PC_WSEA; }
    m.needsUpdate = true;
  }
  WPAINT.uWPaint.value = level >= 1 ? level : 0;
}
export function benchWPaint() {
  if (benched || !MODE.oil || !MODE.water) return;
  benched = true;
  const start = lv(MODE.water.wpaint), startS = lv(MODE.water.wsea || 0);
  for (const view of ['bank', 'shore', 'first']) {
    if (Math.max(start, startS) >= 1) WATER_BENCH.push({ name: 'v37 water paint', view, on: () => { WPAINT.uWPaint.value = 0; WPAINT.uWSea.value = 0; }, off: () => { WPAINT.uWPaint.value = start; WPAINT.uWSea.value = startS; } });
    else WATER_BENCH.push({ name: 'new water paint', view, on: () => compileWPaint(1), off: () => compileWPaint(0) });
  }
  // (THE FAR LACE AS ITS MEAN, the phone-only cut the look director asked to price, 30 Nov: at the brook's bank and the
  //  landing's first view, the other way from how the run started -- past 30 m, or in strokes everywhere)
  if (start >= 1) {
    const l0 = WPAINT.uWLace.value;
    for (const view of ['bank', 'first']) WATER_BENCH.push({ name: l0 > 0 ? 'the far lace in strokes' : 'the lace past 30 m as its mean', view,
      on: () => { WPAINT.uWLace.value = l0 > 0 ? 0 : 30; }, off: () => { WPAINT.uWLace.value = l0; } });
  }
}

export const WATERCHUNK_GLSL = /* glsl */`
// ---- THE WATER'S STROKES (lane W3, ?wpaint=2; render/waterchunk.js) ---------------------------------------------
// v37's water was ONE layer of thin strokes whose width was the distance's octave: at fixed distances every stroke
// doubled at once (a hard circle round the eye from above, a line across a river from its bank: the design's w20 and
// w05). And where the water has a current its strokes were laid in cells some 26 m across, each turned its own way and
// each with its own strokes, so a wide river was a patchwork with an edge round every cell (wood grain, w09), and in a
// widened pool the current's direction ran round the field's closed contours (a whorl, w06).
// Here: TWO OCTAVES, and each stroke of the finer one is there or not by its own number against how far the distance
// has gone toward the next octave, asked at the stroke's own centre, so strokes come and go whole and the coarser layer
// shows where they have gone (the ground's snow and dabs do the same: chunks.js pcDabLayer, materials.js pcSnowLayer).
// And A STROKE BELONGS TO ONE CELL: the cell its centre lies in (or lies just past the edge of). Near the edge of a cell
// the pixel asks its own cell and the cell across the edge, and draws whichever of their strokes is real there (on top:
// the higher number), so no edge is drawn between two cells and no stroke is cut. The cells grow with the strokes (some sixty strokes' widths), so a far stroke is never
// longer than its cell. Still water is turned to the wind (the caller's d), which needs no cell edge either.
// Nothing here takes a screen derivative or reads a texture: it may run inside a branch.
float pcWHash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
// (the cells' edges waver a little, so no ruled grid shows even where two cells' strokes meet)
vec2 pcWWob(vec2 ch, float C) { return 0.10 * vec2(sin(ch.y * (6.0 / C)), sin(ch.x * (4.9 / C))); }
vec2 pcWCellOf(vec2 ch, float C) { return floor(ch / C + pcWWob(ch, C) + 0.5); }
#ifdef PC_WFLOW
// THE RIVER'S WAY AT A CELL'S CENTRE (render/waterflow.js: the flow texture in the chart round the eye). gWFlowK: the caller's
// say how much the water here is a current (0 still: the texture is not read); gWFace: the cube face the pixel lies on.
// False where the texture has no river there, on another face, or out of its span: the caller's own way stands.
uniform sampler2D uWFlowTex;
uniform vec4 uWFlowO;      // the texture's chart origin (m), its span (m), its face
uniform float uWFlowOn;
float gWFlowK = 0.0, gWFace = -1.0;
bool pcWFlowAt(vec2 c, out vec2 d) {
  d = vec2(1.0, 0.0);
  if (gWFlowK < 0.5 || uWFlowOn < 0.5 || abs(gWFace - uWFlowO.w) > 0.1) return false;
  vec2 uv = (c - uWFlowO.xy) / uWFlowO.z;
  if (any(lessThan(uv, vec2(0.004))) || any(greaterThan(uv, vec2(0.996)))) return false;
  vec4 t = textureLod(uWFlowTex, uv, 0.0);
  if (t.a < 0.5) return false;
  vec2 v = t.rg * (255.0 / 127.0) - (128.0 / 127.0);
  float l = length(v);
  if (l < 0.2) return false;
  d = v / l;
  return true;
}
#endif
// POINTED ENDS (the look director, 24 Nov, on the sea's near chop: "the new dashes have square ends, so the near chop reads
// as bricks or tiles; give the dash pointed or rounded ends -- the clip's dabs are pointed at both ends"). 0 square ends,
// as before; 1 each stroke drawn in to a point over its last 1.3 widths at both ends, the water's body showing past the
// point. Set by the caller before pcWStrokes (a global, so the function's arguments stay as they are).
float gWLens = 0.0;
// a cell for strokes wL wide (m) and asp long: 26 m near the eye, as v37's, never under sixty-six strokes' widths, and
// at least two and a half strokes long (a stroke laid long to make up for foreshortening must still lie in its cell)
// (and never under gWCellMin metres: 26 as v37's for still water, whose strokes all lie one way; less for a current, whose
// strokes each cell turns about its own middle by the way the water runs at the pixel: the look director and the water
// lead on the bend by the landing, 24 Nov: with 26 m cells a point 13 m from the middle moved metres for a few degrees of
// turn and the strokes bunched into bands. Set by the caller, as gWLens.)
float gWCellMin = 26.0;
float pcWCellC(float wL, float asp) { return max(gWCellMin, wL * max(66.0, 2.5 * asp)); }
// THE SEA'S STROKES EACH TURNED A LITTLE (E-W2 for the look director, 29 Nov: "let their way vary a little stroke to
// stroke, so the open sea reads as calm water laid in strokes, not hair"). The tangent of the most a pointed stroke is
// turned from its row ON THE SCREEN (each stroke by its own number, either way), 0 none. Set by the caller with gWLens.
float gWTurn = 0.0;
// (what pcWCand would show with the turn's own care -- the row beside's stroke laid over, the two rows blended across a
// bare middle -- kept apart for pcWStrokes, which uses it only where no other cell's stroke lies over the pixel too: where
// one does, pcWStrokes shows that stroke past this one, and the two sets of numbers set side by side made dots)
float gWFOn = 0.0, gWFo = 1.0;
vec3 gWFr = vec3(0.5, 0.99, 0.99), gWFrN = vec3(0.5, 0.99, 0.99);
// The stroke of row r at the turned chart point q, laid as pcThinR lays it (chunks.js: the row's lean, shift and jittered
// ends; no rag on the water): x, the point along the row in columns; c, the column; jl, jr, the column's two ends.
vec4 pcWRowCol(vec2 q, float r, float asp) {
  vec3 h = pcHash3(vec2(r, 7.31));
  float x = (q.x + (q.y - r - 0.5) * (h.z - 0.5) * 2.6) / asp + h.x * 17.0 + 0.5 * r, c = floor(x);
  float jl = c + (pcHash3(vec2(c, r)).y - 0.5) * 0.6, jr = c + 1.0 + (pcHash3(vec2(c + 1.0, r)).y - 0.5) * 0.6;
  if (x < jl) { c -= 1.0; jr = jl; jl = c + (pcHash3(vec2(c, r)).y - 0.5) * 0.6; }
  else if (x > jr) { c += 1.0; jl = jr; jr = c + 1.0 + (pcHash3(vec2(c + 1.0, r)).y - 0.5) * 0.6; }
  return vec4(x, c, jl, jr);
}
#ifdef PC_WSEA
// (where the centre of a stroke of the cell's rows lies on the water, as pcWCand finds its own -- c, its centre as pcThinR
// gives it: the rows' sway undone, then the bend -- as the chart offset from the pixel, m; and whether it lies in the cell
// or within mC of it, so that the stroke is the cell's)
bool pcWCtrIn(vec2 c, vec2 p0, float bph, float wL, vec2 d, vec2 n, vec2 ch, float C, vec2 cell, vec2 mC, out vec2 dv) {
  float yc = c.y;
  for (int k = 0; k < 4; k++) yc = c.y - 0.27 * sin(1.7 * yc + 0.9 * sin(0.21 * c.x));
  yc -= 0.9 * sin(c.x * 0.11 + bph);
  vec2 v = (vec2(c.x, yc) - p0) * wL;
  dv = d * v.x + n * v.y;
  vec2 fc = (ch + dv) / C + pcWWob(ch + dv, C) + 0.5 - cell;
  return !(any(lessThan(fc, -mC)) || any(greaterThan(fc, 1.0 + mC)));
}
// (a stroke is there only if it is the cell's and, in the finer layer, has not thinned away by the octave at its centre:
// the same test for a stroke beside as for the pixel's own, so its edge is drawn alike from both sides of it)
bool pcWThere(vec2 c, vec3 id, float fine, vec3 oc, vec2 p0, float bph, float wL, vec2 d, vec2 n, vec2 ch, float C, vec2 cell, vec2 mC) {
  vec2 dv;
  if (!pcWCtrIn(c, p0, bph, wL, d, n, ch, C, cell, mC, dv)) return false;
  return !(fine > 0.5 && id.z < smoothstep(0.15, 0.85, oc.x + dot(oc.yz, dv)));
}
// The next stroke of row r past the nearer end (left or not) of column cy, whose ends are cz, cw (pcWRowCol's): its
// numbers, or the water's middle numbers where it is not there.
vec3 pcWNext(float r, float cy, float cz, float cw, bool left, float asp, float fine, vec3 oc, vec2 d, vec2 n, float wL,
             vec2 p0, float bph, vec2 ch, float C, vec2 cell, vec2 mC) {
  float cN = cy + (left ? -1.0 : 1.0);
  vec3 id = pcHash3(vec2(cN + 0.37, r + 0.71));
  float e2 = left ? cN + (pcHash3(vec2(cN, r)).y - 0.5) * 0.6 : cN + 1.0 + (pcHash3(vec2(cN + 1.0, r)).y - 0.5) * 0.6;
  float mid = left ? 0.5 * (e2 + cz) : 0.5 * (cw + e2);
  vec2 c = vec2((mid - (pcHash3(vec2(r, 7.31)).x * 17.0 + 0.5 * r)) * asp, r + 0.5);
  return pcWThere(c, id, fine, oc, p0, bph, wL, d, n, ch, C, cell, mC) ? id : vec3(0.5, 0.99, 0.99);
}
// The edge of the band of the stroke s rows over (sg: -1 its lower edge, 1 its upper), across this row's units, with the
// stroke's thickness and turn taken where that edge itself lies along it: the rows lean, so a column is slanted, and where
// a stroke tapers to its point or turns, the place along it at the pixel's height yP is not the place at its edge's.
// Taken at the pixel's place, a stroke's edge stood up to a fifth of a row apart as two neighbouring pixels saw it, each
// gave its own stroke the whole pixel, and the edge had no pixel between. Two steps toward it from uP, the pixel's place
// along the stroke (dudy: how far along it one row moves).
float pcWEdge(float s, float sg, float uP, float dudy, float yP, float sO, float asp, float sq) {
  float u = uP, e = 0.0;
  for (int it = 0; it < 3; it++) {
    float m = sO * (u - 0.5) * asp;
    float h = max(mix(1.0, clamp(min(u, 1.0 - u) * asp / 1.3, 0.0, 1.0), gWLens), sq * clamp(1.5 - abs(m) / sq, 0.0, 1.0));
    e = s + 0.5 + m + sg * 0.5 * h;
    u = clamp(uP + dudy * (e - yP), 0.0, 1.0);
  }
  return e;
}
// The stroke of the row beside (s: 1 above, -1 below) at the turned chart point q, as pcThinR lays that row: a band
// across THIS row's units (lo, hi), its numbers and place in the pile (the water's middle numbers and -1 where it is not
// there: not the cell's, or thinned away), how far the nearer end of its column is (pixels: measured across the column's
// slanted end by the chart's own gradients gqx, gqy -- across the rows' squeeze the lean moves an end further a pixel than
// the stroke's own length does, and measured along the stroke alone the end was blended over a fraction of a pixel, part
// of F's stairs at 1 km) and the stroke past that end.
void pcWBeside(vec2 q, float row, float s, float y, float asp, float kT, float sq, vec2 gqx, vec2 gqy, float fine, vec3 oc, vec2 d, vec2 n, float wL,
               vec2 p0, float bph, vec2 ch, float C, vec2 cell, vec2 mC,
               out float lo, out float hi, out vec3 id, out float pr, out float eX, out vec3 cn) {
  float r = row + s;
  vec4 c = pcWRowCol(q, r, asp);
  vec3 hr = pcHash3(vec2(r, 7.31));
  id = pcHash3(vec2(c.y + 0.37, r + 0.71));
  float u = (c.x - c.z) / max(c.w - c.z, 1e-4), ln = (hr.z - 0.5) * 2.6;
  float sO = (fract(id.y * 5.31 + id.x * 2.17) - 0.5) * 2.0 * kT, dudy = ln / (asp * max(c.w - c.z, 1e-4));
  lo = pcWEdge(s, -1.0, u, dudy, y, sO, asp, sq); hi = pcWEdge(s, 1.0, u, dudy, y, sO, asp, sq);
  bool left = c.x - c.z < c.w - c.x;
  eX = (left ? c.x - c.z : c.w - c.x) / max(length(gqx + ln * gqy) / asp, 1e-6);
  pr = fract(id.x * 7.13 + id.z * 3.71);
  vec2 ctr = vec2(((c.z + c.w) * 0.5 - (hr.x * 17.0 + 0.5 * r)) * asp, r + 0.5);
  if (!pcWThere(ctr, id, fine, oc, p0, bph, wL, d, n, ch, C, cell, mC)) { id = vec3(0.5, 0.99, 0.99); pr = -1.0; }
  cn = eX < 0.5 ? pcWNext(r, c.y, c.z, c.w, left, asp, fine, oc, d, n, wL, p0, bph, ch, C, cell, mC) : vec3(0.5, 0.99, 0.99);
}
// Which of the three bands (0 this row's, 1 above, 2 below) is at z across the rows: the highest of those over z, or,
// over none, the nearest (a gap goes to the stroke on each side of its middle).
int pcWBandAt(float z, vec3 lo, vec3 hi, vec3 pr) {
  int b = -1; float bp = -9.0;
  for (int i = 0; i < 3; i++) { if (z > lo[i] && z < hi[i] && pr[i] > bp) { b = i; bp = pr[i]; } }
  if (b >= 0) return b;
  float bd = 1e9;
  for (int i = 0; i < 3; i++) { float e = max(lo[i] - z, z - hi[i]); if (e < bd) { bd = e; b = i; } }
  return b;
}
#endif
// One cell's stroke over the pixel. ch: the pixel's chart (m); cell, C: the cell and its size; mC: how far past its edge
// (in cells, along each axis) a stroke's centre may lie and the stroke still be the cell's; d, n: the way its strokes
// run and across it (chart, unit); tdx, tdy: the turned chart's screen derivatives and wdx, wdy the chart's own (m a
// pixel); wL: a stroke's width (m); asp: its length over its width; spd: how fast the strokes run along d (m/s; 0
// still); oc: how far toward the next octave at the pixel, and its screen derivatives; fine: the finer layer (its
// strokes thin out toward the next octave). Returns 1 where the stroke is real here (its centre in this cell, and
// present), 2 where it is the cell's but has thinned away (the finer layer); pri: its place in the pile; nOn: whether the
// stroke that has the rest of the pixel at its edge is there too (the finer layer: by its own number against the pixel's
// share of the way to the next octave).
float pcWCand(vec2 ch, vec2 cell, float C, vec2 mC, vec2 d, vec2 n, vec2 tdx, vec2 tdy, vec2 wdx, vec2 wdy, float wL, float asp,
              float spd, vec3 oc, bool fine, out vec3 rnd, out vec3 rndN, out float own, out float pri, out float nOn) {
  gWFOn = 0.0;
  #ifdef PC_WFLOW
  // (a current's cell lies the river's own way at its centre, one way for every stroke of it: the look director's wedges)
  { vec2 dC; if (pcWFlowAt(cell * C, dC)) { d = dC; n = vec2(-dC.y, dC.x); tdx = vec2(dot(wdx, d), dot(wdx, n)); tdy = vec2(dot(wdy, d), dot(wdy, n)); } }
  #endif
  float hf = pcWHash(cell + C * 0.0137);
  vec2 rel = ch - cell * C;
  // (each cell its own pace, a sixth either way, so two cells' strokes never march in step: v33's spread)
  float slide = uTime * spd * (0.84 + 0.32 * hf);
  vec2 p0 = vec2(dot(rel, d) - slide + hf * 173.0, dot(rel, n) + hf * 91.0) / wL;
  // (the rows sway, as water does: a bend that is a function of the run alone, so a stroke's centre is known exactly)
  float bph = hf * 6.2831853;
  vec2 p = vec2(p0.x, p0.y + 0.9 * sin(p0.x * 0.11 + bph));
  vec2 dpx = tdx / wL, dpy = tdy / wL;
  float bc = 0.099 * cos(p0.x * 0.11 + bph);
  dpx.y += bc * dpx.x; dpy.y += bc * dpy.x;
  vec2 spx = vec2(length(vec2(dpx.x, dpy.x)), length(vec2(dpx.y, dpy.y)));
  vec2 ctr, uv;
  pcThinR(p, asp, spx, 0.0, rnd, ctr, own, rndN, uv);
  // (the stroke's own edge before the taper below: a stroke of the finer layer that has thinned away hands back these, so
  // only its pixel-wide edge reaches into the coarser stroke under it -- E-W2 found the taper's whole outline of every
  // invisible thinned stroke punched into the coarse strokes as white jagged bits, in the band where the octaves hand over)
  float ownP = own; vec3 rndNP = rndN, rndO = rnd;
  pri = fract(rndO.x * 7.13 + rndO.z * 3.71);
  // where its centre lies on the water: pcThinR's own sway of the rows undone, then the bend above
  float yc = ctr.y;
  for (int k = 0; k < 4; k++) yc = ctr.y - 0.27 * sin(1.7 * yc + 0.9 * sin(0.21 * ctr.x));
  yc -= 0.9 * sin(ctr.x * 0.11 + bph);
  vec2 v = (vec2(ctr.x, yc) - p0) * wL;
  vec2 dv = d * v.x + n * v.y;
  // (its centre in this cell or within mC of it: see pcWStrokes)
  vec2 fc = (ch + dv) / C + pcWWob(ch + dv, C) + 0.5 - cell;
  nOn = 1.0;
  #ifdef PC_WSEA
  // (the sea's pointed strokes, their turn and the rows beside: compiled in only with the sea on the new paint, ?wsea >= 1;
  // unused with the sea on v37's paint, the default: the look director's phone list, 30 Nov)
  if (gWLens > 0.0) {
    // (a stroke whose centre lies outside the cell is not the cell's -- but the cell's strokes of the rows beside it, or
    // past its column's end, may be, and their edges may reach into the pixel: so it is a gap in the cell's picture, as a
    // thinned stroke is, and the picture is still worked out, unless it lies so far out that no stroke a row or a column
    // over can be the cell's. It was the whole cell dropped at the pixel: past the edge of the cell's last stroke the
    // neighbouring pixel lost that stroke's share, a hard edge with a whole stroke on each side, 23 percent of the far
    // sea's hard edges after b3a0bd7, F's 1 km.)
    bool un = any(lessThan(fc, -mC)) || any(greaterThan(fc, 1.0 + mC));
    vec2 m2 = mC + (1.6 * asp * wL * abs(d) + 1.5 * wL * abs(n)) / C;
    if (un && (any(lessThan(fc, -m2)) || any(greaterThan(fc, 1.0 + m2)))) return 0.0;
    // (whether this stroke of the finer layer has thinned away: as below)
    bool th = un || (fine && rndO.z < smoothstep(0.15, 0.85, oc.x + dot(oc.yz, dv)));
    // (a pixel measured across the rows as pcThinR sways them, sq: the sway squeezes a row to two thirds of its width
    // and widens it to half as much again, and an edge across the rows measured by the unswayed spx.y was blended over
    // two thirds of a pixel to nearly two -- part of E-W2's hard edges on the far sea, 30 Nov)
    float aS = 1.7 * p.y + 0.9 * sin(0.21 * p.x), cS = 0.27 * cos(aS);
    vec2 gqx = vec2(dpx.x, dpy.x), gqy = vec2(dpx.y, dpy.y) * (1.0 + 1.7 * cS) + gqx * (0.189 * cS * cos(0.21 * p.x));
    float sq = max(length(gqy), 1e-6);
    vec2 q = p; q.y += 0.27 * sin(aS);
    float row = floor(q.y), y = uv.y, hs = 0.5 * sq;
    // EACH STROKE TURNED A LITTLE ABOUT ITS OWN MIDDLE (gWTurn: the most, on the screen; by the stroke's own number). Its
    // middle line leaves the row's: a shear across the row as it runs, which is a turn for a few degrees. The screen's
    // degrees are turned into the row's by how much more the rows are squeezed on the screen than the strokes' length
    // (spx). A stroke is a row thick, and only its own row and the rows beside it are asked here, so it may not reach past
    // the middle of the row beside it: half a row at its full body, a whole row at its points. The turn is held under
    // that, so a long stroke turns less than a short one (on the screen, about half a row over half its length: some 4
    // degrees for a stroke fifteen times as long as it is wide, the full turn for one six times).
    float sMax = 0.85 * min(0.5 / max(0.5 * asp - 1.3, 0.05), 2.0 / asp);
    float kT = min(gWTurn * spx.y / max(spx.x, 1e-6), sMax);
    float sO = (fract(rndO.y * 5.31 + rndO.x * 2.17) - 0.5) * 2.0 * kT;
    // (the stroke's thickness across its row, 1 along its body, to its point at each end over 1.3 widths, BUT NEVER UNDER A
    // PIXEL WHERE THE POINT LIES ON THE ROW'S MIDDLE: drawn in to nothing, the last pixel and a third of each point was
    // thinner than a pixel, and the row above's stroke and the row below's met in a step across the middle there -- the look
    // director's few stepped corners that crawl. A point turned off the middle fades out as thin as it is instead: held at
    // a pixel, each turned point ended in a dot.)
    float mO = sO * (uv.x - 0.5) * asp;      // (its middle line, across the row from the row's)
    float hl = max(mix(1.0, clamp(min(uv.x, 1.0 - uv.x) * asp / 1.3, 0.0, 1.0), gWLens), sq * clamp(1.5 - abs(mO) / sq, 0.0, 1.0));
    float aLo = 0.5 + mO - 0.5 * hl, aHi = aLo + hl;
    // (its own column's two ends, as pcThinR cuts it: asked only within a pixel of an edge of its row or column)
    float lnO = (pcHash3(vec2(row, 7.31)).z - 0.5) * 2.6, isx = asp / max(length(gqx + lnO * gqy), 1e-6);
    vec4 cO = pcWRowCol(q, row, asp);
    float eL = (cO.x - cO.z) * isx, eR = (cO.w - cO.x) * isx, cOy = cO.y, cOz = cO.z, cOw = cO.w;
    float rch = kT * asp * 0.5 + sq;      // (how far into this row a stroke of the row beside can reach)
    // (deep: away from its taper too, where its band at the pixel's place along it stands for its edges)
    if (!th && y - hs > aLo + 0.05 && y + hs < aHi - 0.05 && min(eL, eR) >= 0.5 && min(uv.x, 1.0 - uv.x) * asp > 1.8 && y - hs > rch && y + hs < 1.0 - rch) {
      own = 1.0; rndN = rndO;      // (deep in its own stroke, and nothing else reaches the pixel)
    } else {
      // THE PIXEL AS ONE PICTURE OF THREE ROWS (E-W2 and the look director's hard-stepped edges on the far sea, 30 Nov):
      // this row's stroke and the strokes of the rows above and below at this point, each a band across the rows, laid
      // one over another by their numbers where they overlap, and where a turn or a point leaves a gap between two, each
      // drawn out to the gap's middle. The stroke at the pixel's centre and the one across the nearest change, blended
      // over a whole pixel; or across the nearer end of the centre stroke's column, the next stroke of its row. Every
      // pixel of two rows that meet sees the same bands, so an edge is blended on both its sides. It was: the row beside
      // laid over only past its own row's edge (a stroke that ended at its row's edge was cut there on this side, while
      // this row's turned stroke ran on), the gap filled by the row beside on the pixel's side of the row's middle, and
      // the row beside's column ends not blended at all -- 33 to 41 percent of the far sea's hard edges had a whole stroke
      // on each side and no pixel between.
      vec3 body = vec3(0.5, 0.99, 0.99);
      float rFine = fine ? 1.0 : 0.0;
      vec3 idO = th ? body : rndO, cnO = body;
      if (min(eL, eR) < 0.5) cnO = pcWNext(row, cOy, cOz, cOw, eL < eR, asp, rFine, oc, d, n, wL, p0, bph, ch, C, cell, mC);
      vec3 idA, cnA, idB, cnB; float loA, hiA, prA, eXA, loB, hiB, prB, eXB;
      pcWBeside(q, row, 1.0, y, asp, kT, sq, gqx, gqy, rFine, oc, d, n, wL, p0, bph, ch, C, cell, mC, loA, hiA, idA, prA, eXA, cnA);
      pcWBeside(q, row, -1.0, y, asp, kT, sq, gqx, gqy, rFine, oc, d, n, wL, p0, bph, ch, C, cell, mC, loB, hiB, idB, prB, eXB, cnB);
      float dudyO = lnO / (asp * max(cOw - cOz, 1e-4));
      aLo = pcWEdge(0.0, -1.0, uv.x, dudyO, y, sO, asp, sq); aHi = pcWEdge(0.0, 1.0, uv.x, dudyO, y, sO, asp, sq);
      vec3 lo = vec3(aLo, loA, loB), hi = vec3(aHi, hiA, hiB), pr = vec3(th ? -1.0 : pri, prA, prB);
      int L0 = pcWBandAt(y, lo, hi, pr), L1 = L0;
      float dz = 9.0;
      // (the places it may change: each band's two edges, and the middle of the gap between any two)
      for (int i = 0; i < 12; i++) {
        int a = i < 6 ? i % 3 : (i - 6) / 2, b = i < 6 ? a : (a + 1 + (i - 6) % 2) % 3;
        float z = i < 3 ? lo[a] : (i < 6 ? hi[a] : 0.5 * (hi[a] + lo[b]));
        float e = abs(z - y);
        if (e < hs && e < dz) { int l = pcWBandAt(z < y ? z - 1e-4 : z + 1e-4, lo, hi, pr); if (l != L0) { dz = e; L1 = l; } }
      }
      float eX0 = L0 == 0 ? min(eL, eR) : (L0 == 1 ? eXA : eXB);
      vec3 s1 = L0 == 0 ? idO : (L0 == 1 ? idA : idB), s2 = s1;
      float w1 = 1.0;
      if (eX0 < 0.5 && eX0 < dz / sq) { s2 = L0 == 0 ? cnO : (L0 == 1 ? cnA : cnB); w1 = 0.5 + eX0; }
      else if (dz < hs) { s2 = L1 == 0 ? idO : (L1 == 1 ? idA : idB); w1 = 0.5 + dz / sq; }
      gWFOn = 1.0; gWFr = s1; gWFrN = s2; gWFo = w1;
      own = w1; rndN = s2;
    }
    // (2: no stroke of its own here, thinned or not the cell's, but the picture of the rows round it in gWFr...)
    if (th) { rnd = rndO; own = ownP; rndN = rndNP; nOn = 0.0; return 2.0; }
    return 1.0;
  }
  #endif
  if (any(lessThan(fc, -mC)) || any(greaterThan(fc, 1.0 + mC))) { gWFOn = 0.0; return 0.0; }
  if (fine) {
    nOn = rndN.z < smoothstep(0.15, 0.85, oc.x) ? 0.0 : 1.0;
    // (how far toward the next octave at the stroke's centre: the pixel's, carried along the water by its smooth rate.
    // It was carried by the screen derivatives, which are one value over each square of four pixels; over a stroke
    // twenty widths long the small differences from one square to the next grew larger than the fade, and a long
    // stroke was there in one square and gone in the next: a row of dots, the look director's "faint dotted grain")
    if (rndO.z < smoothstep(0.15, 0.85, oc.x + dot(oc.yz, dv))) { gWFOn = 0.0; rnd = rndO; own = ownP; rndN = rndNP; nOn = rndNP.z < smoothstep(0.15, 0.85, oc.x) ? 0.0 : 1.0; return 2.0; }
  }
  return 1.0;
}
#ifdef PC_WSEA
// THE SEA'S PILE OF STROKES AT A PIXEL, AS ONE PICTURE (E-W2 and the look director's hard-stepped edges on the far sea,
// 30 Nov). A layer's entries: each cell's stroke over the pixel and the stroke beside it in that cell's rows (the turn's
// care included: the row beside laid over, the two rows across a bare middle), each with how much of the pixel it holds
// (eW) and its place in the pile (eP). The stroke at the pixel's centre is the highest of those holding the centre; across
// the nearest edge is either a higher stroke holding part of the pixel, or, past the centre stroke's own edge, the
// highest of those holding the rest. So each edge is blended over a whole pixel on both its sides, whichever cell its two
// strokes are from. It was the highest cell's stroke alone, blended toward the next cell's: past the edge of a stroke laid
// over another cell's, the pixel went wholly to that cell's stroke, and the edge had only its inner half-pixel (measured:
// 67 to 74 percent of edges with no pixel between, where one stroke has 39 percent); and a turned stroke was cut where it
// crossed its row wherever two cells met. Returns 0 where nothing was found under the centre stroke.
float pcWPile(vec3 eS[6], float eW[6], float eP[6], int ne, out vec3 sL, out vec3 sN, out float w) {
  int iL = -1;
  for (int i = 0; i < 6; i++) { if (i >= ne) break; if (eW[i] > 0.5 && (iL < 0 || eP[i] > eP[iL])) iL = i; }
  if (iL < 0) { iL = 0; for (int i = 1; i < 6; i++) { if (i >= ne) break; if (eW[i] > eW[iL]) iL = i; } }
  float wL = eW[iL]; sL = eS[iL];
  int iH = -1, iB = -1;
  for (int i = 0; i < 6; i++) {
    if (i >= ne) break;
    if (i == iL) continue;
    if (eP[i] > eP[iL] && eW[i] > 0.0 && (iH < 0 || eW[i] > eW[iH])) iH = i;
    if (eW[i] >= 1.0 - wL - 0.01 && (iB < 0 || eP[i] > eP[iB])) iB = i;
  }
  if (iH >= 0 && eW[iH] > 1.0 - wL) { sN = eS[iH]; w = 1.0 - eW[iH]; return 1.0; }
  if (iB >= 0) { sN = eS[iB]; w = wL; return 1.0; }
  sN = sL; w = wL; return 0.0;
}
#endif
// The water's stroke at a pixel. ch, wdx, wdy: the water's chart and its screen derivatives (chunks.js pcGroundChart,
// pcGroundChartD from a position measured from the eye); d: the way the strokes run here (chart, unit); spd: how fast
// they run (m/s); w0: the finer octave's stroke width (pcStrokeOct4's x); asp: length over width; oc: (pcStrokeOct4's
// w - z, and how fast its w changes along the chart, a metre of it: from the way the eye looks, not a derivative --
// pcWOctRate). Out as pcThinLayer's: the top stroke's numbers, the numbers of the stroke
// that has the rest of the pixel at its edge, how much of the pixel is its own. Returns 0 where no stroke is real (a
// gap where two cells meet): the numbers are then the middle ones, and the water's own body shows.
float pcWStrokes(vec2 ch, vec2 wdx, vec2 wdy, vec2 d, float spd, float w0, float asp, vec3 oc, out vec3 rnd, out vec3 rndN, out float own) {
  vec2 n = vec2(-d.y, d.x);
  vec2 tdx = vec2(dot(wdx, d), dot(wdx, n)), tdy = vec2(dot(wdy, d), dot(wdy, n));
  rnd = vec3(0.5, 0.99, 0.99); rndN = rnd; own = 1.0;
  // (a stroke of the finer layer that has thinned away here, but whose neighbour's edge reaches the pixel)
  float edgeF = -1.0, ownE = 0.0;
  vec3 rE = rnd;
  #ifdef PC_WSEA
  // (the sea: its strokes piled as one picture, pcWPile; a finer stroke whose edge has nothing of its own layer under it
  // waits for the coarser layer's stroke at the pixel, which is what shows past that edge -- it was blended toward the
  // water's middle numbers, a colour seen nowhere beside it: 70 to 91 percent of those edges had no pixel between)
  bool sea = gWLens > 0.0, fDef = false;
  vec3 fR = rnd; float fO = 1.0;
  #endif
  for (int L = 0; L < 2; L++) {
    bool fine = L == 0;
    if (fine && oc.x > 0.93) continue;      // (every stroke of the finer octave has gone)
    float wL = fine ? w0 : 2.0 * w0, C = pcWCellC(wL, asp);
    vec2 f = ch / C + pcWWob(ch, C) + 0.5, cA = floor(f), fr = f - cA;
    // (half a stroke's reach along each axis of the chart, in cells: half its length along d, a row and its sway
    // across. A cell's strokes are the strokes whose centres lie in it OR WITHIN THAT OF ITS EDGE: so every stroke over
    // a pixel of a cell is that cell's, and nowhere is a pixel left with no stroke -- with the centre alone, a quarter
    // of the pixels along every cell's edge had none, and the water's own body showed there as a lattice of pale lines
    // (the first stills, E4). Two cells' strokes overlap along their edge instead, laid one over another by their
    // numbers, as strokes are; none is cut. A pixel asks the cell across an edge when a stroke of that cell can reach
    // it: twice the half reach, with a margin for the wavering edge.)
    vec2 mC = (0.82 * asp * wL * abs(d) + 1.8 * wL * abs(n)) / C;
    vec2 reach = mC * 2.3;
    vec2 nearE = min(fr, 1.0 - fr);
    vec2 side = vec2(fr.x < 0.5 ? -1.0 : 1.0, fr.y < 0.5 ? -1.0 : 1.0);
    float best = -1.0, second = -1.0;
    vec3 rb = rnd, rNb = rnd, r2b = rnd; float ob = 1.0, nb = 1.0;
    float tOn = 0.0, tO = 1.0; vec3 tR = rnd, tRN = rnd;      // (the top stroke's turn-care numbers: gWFOn)
    #ifdef PC_WSEA
    vec3 eS[6]; float eW[6], eP[6]; int ne = 0;
    #endif
    for (int k = 0; k < 3; k++) {
      vec2 cell = cA;
      if (k == 1) { if (nearE.x >= reach.x) continue; cell.x += side.x; }
      if (k == 2) { if (nearE.y >= reach.y) continue; cell.y += side.y; }
      vec3 r, rN; float o, pr, no;
      float got = pcWCand(ch, cell, C, mC, d, n, tdx, tdy, wdx, wdy, wL, asp, spd, oc, fine, r, rN, o, pr, no);
      if (got > 0.5 && got < 1.5) {
        if (pr > best) { second = best; r2b = rb; best = pr; rb = r; rNb = rN; ob = o; nb = no; tOn = gWFOn; tR = gWFr; tRN = gWFrN; tO = gWFo; }
        else if (pr > second) { second = pr; r2b = r; }
      }
      #ifdef PC_WSEA
      // (each cell's own picture of the pixel, pcWCand's three rows -- of a thinned stroke too, whose neighbours' edges may
      // reach in -- as two entries; the water's middle numbers stand for no stroke)
      if (sea && got > 0.5 && (gWFOn > 0.5 || got < 1.5)) {
        bool fo = gWFOn > 0.5;
        vec3 s1 = fo ? gWFr : r, s2 = fo ? gWFrN : r; float w1 = fo ? gWFo : 1.0;
        if (!(s1.x == 0.5 && s1.y == 0.99)) { eS[ne] = s1; eW[ne] = w1; eP[ne] = fract(s1.x * 7.13 + s1.z * 3.71); ne++; }
        if (w1 < 1.0 && !(s2.x == 0.5 && s2.y == 0.99)) { eS[ne] = s2; eW[ne] = 1.0 - w1; eP[ne] = fract(s2.x * 7.13 + s2.z * 3.71); ne++; }
      }
      #endif
      // (a thinned stroke whose neighbour is there and reaches into the pixel: that neighbour has the pixel's edge)
      if (fine && got > 1.5 && no > 0.5 && o < 0.999 && pr > edgeF) { edgeF = pr; rE = rN; ownE = 1.0 - o; }
    }
    #ifdef PC_WSEA
    if (sea) {
      vec3 sL, sN; float w;
      float under = ne > 0 ? pcWPile(eS, eW, eP, ne, sL, sN, w) : -1.0;
      if (fine) {
        if (under > 0.5 || (under > -0.5 && w > 0.999)) { rnd = sL; rndN = sN; own = w; return 1.0; }
        if (under > -0.5) { fR = sL; fO = w; fDef = true; }
      } else {
        vec3 cL = under > -0.5 ? sL : vec3(0.5, 0.99, 0.99);
        if (fDef) { rnd = fR; rndN = cL; own = fO; return 1.0; }
        if (under > -0.5) { rnd = sL; rndN = under > 0.5 ? sN : vec3(0.5, 0.99, 0.99); own = w; return 1.0; }
      }
      continue;
    }
    #endif
    if (fine) {
      // THE EDGE OF A FINER STROKE OVER THE COARSER LAYER IS DRAWN AS SUCH (the look director, 24 Nov: stair-stepped
      // stroke edges on the sea). Where a stroke of the finer layer has thinned away the coarser one shows; the edge of
      // the finer stroke beside it was blended toward that thinned neighbour, which is not there, so it was a hard edge
      // in steps of a pixel. It is now blended toward the water's body (the middle numbers), which most of the coarser
      // strokes are: asking the coarser layer itself there tripled the new paint's cost at the bank (measured).
      // (and where two cells' strokes lie over one another, the edge of the top one is blended toward the one under it, not
      // toward its own neighbour, which may not be drawn there: a thin sliver of a stroke between two of another cell's
      // was otherwise caught or missed by each pixel's centre, a dotted line)
      if (best >= 0.0 && second < 0.0 && tOn > 0.5) { rnd = tR; rndN = tRN; own = tO; return 1.0; }
      if (best >= 0.0) { rnd = rb; rndN = second >= 0.0 ? r2b : (nb > 0.5 ? rNb : vec3(0.5, 0.99, 0.99)); own = ob; return 1.0; }
    } else {
      // (and where the pixel's own finer stroke has thinned away but its neighbour's edge reaches in, that edge is drawn
      // over the coarser stroke, which this pixel asks for anyway)
      if (edgeF >= 0.0) { rnd = rE; rndN = best >= 0.0 ? rb : rE; own = ownE; return 1.0; }
      if (best >= 0.0 && second < 0.0 && tOn > 0.5) { rnd = tR; rndN = tRN; own = tO; return 1.0; }
      if (best >= 0.0) { rnd = rb; rndN = second >= 0.0 ? r2b : rNb; own = ob; return 1.0; }
    }
  }
  return 0.0;
}
// How fast pcStrokeOct4's w changes along the water's chart, a metre of it (the oc.yz of pcWStrokes): its w is the
// log2 of the distance, and the distance grows along the water the way the eye looks across it (toEye: from the place to
// the eye, unit; up: the place's up). Smooth over the water: no screen derivative.
vec2 pcWOctRate(vec3 body, vec3 toEye, vec3 up, float dist, float R) {
  vec3 tg = -(toEye - up * dot(toEye, up));
  return pcGroundChartD(body, tg, R) / (max(dist, 0.05) * 0.6931472);
}
// The saturation of a colour taken in above s0, k of what is over it kept, at the same value (the new colour: WATER_FRAG).
vec3 pcWSatKnee(vec3 c, float s0, float k) {
  float V = max(max(c.r, c.g), c.b), m = min(min(c.r, c.g), c.b);
  float S = V > 1e-4 ? (V - m) / V : 0.0;
  if (S <= s0) return c;
  return vec3(V) - (vec3(V) - c) * ((s0 + (S - s0) * k) / S);
}
// RAIN ON WATER (lane W3, ?wpaint=2 step 5): rings, each a thin crisp broken circle, growing and fading in about a third
// of a second, from three grids of hashed cells in the water's own chart (no texture). How many by the rain rate AT THIS
// POINT (mm/h: the weather's rain cells, pcRainCells, or the rate at the eye where there are none), so the edge of a
// shower can be seen crossing a lake. Returns 0..1, how much of a ring's stroke covers the pixel.
float pcRainRings(vec2 ch, float rate, float t, float pxM) {
  if (rate < 0.2) return 0.0;
  float share = clamp(rate / 15.0, 0.0, 1.0);          // (a downpour of 15 mm/h rings every cell's drop)
  float cov = 0.0;
  for (int g = 0; g < 3; g++) {
    float C = 0.9 + 0.55 * float(g);                     // cell (m)
    vec2 q = ch / C + vec2(17.3, 5.1) * float(g);
    vec2 cell = floor(q), f = q - cell;
    vec3 h = pcHash3(cell + 0.37 * float(g));
    float per = 0.9 + 0.8 * h.z;                          // s between drops in this cell
    float ph = fract(t / per + h.x);
    if (h.y > share) continue;
    float life = 0.33 / per;
    if (ph > life) continue;
    float a = ph / life;                                  // 0..1 through the ring's life
    vec2 c = vec2(0.25 + 0.5 * h.x, 0.25 + 0.5 * h.y);
    float r = (0.04 + 0.28 * a) * (0.7 + 0.6 * h.z) / C;  // radius in cells
    float d = abs(length(f - c) - r) * C;                 // m from the ring's line
    float w = max(0.02, 2.2 * pxM);                        // two pixels wide at least: a ring finer than that was lost
    float ring = 1.0 - smoothstep(w * 0.5, w, d);
    // broken: a ring is three or four arcs
    vec2 dv = f - c; float an = atan(dv.y, dv.x);
    // (a small young ring is whole: broken into arcs it was a ring of dots)
    ring *= mix(1.0, step(0.35, fract(an * 0.6366 + h.z * 3.0)), smoothstep(0.10, 0.22, r * C));
    cov = max(cov, ring * (1.0 - a));
  }
  return cov;
}
`;

// THE FAR WATER (WATER-DESIGN 5.6, FARVIEW FV5), for a ground that draws water too thin for the water's own mesh (group
// C's far ground: a coarse patch keeps its water only at level 5 or over 8 % of the patch, and surface.js draws a river
// into the far wash as wide as the samples lie apart). So that a river looks the same where it passes from the water's
// mesh to the ground's far colour, the ground lays this over its own paint by the share of the sample that is water.
// Interface (kept stable; included under PC_OIL by whoever draws far water; needs chunks.js pcDensity, pcOilSunC):
//   vec3 pcWaterFarC(vec3 own, vec3 skyRefl, float shine)        the far water's own paint
//   vec3 pcWaterFar(vec3 ground, vec3 own, vec3 skyRefl, float shine, float frac)   laid over the ground by frac
// own: the liquid's wash there (the body's liquid colour); skyRefl: the sky mirrored there (uSkyHorizon to uSkyZenith by
// the reflected ray's height, NOT whitened: the new paint's rule); shine: the sun's path there, 0..1 (pcWaterShine);
// frac: 0..1. The same recipe the water mesh's new paint lays from the air: its body laid heavy as a deep water's,
// two fifths of the sky in it, the sun's broken light on the path.
export const WATERCHUNK_FAR_GLSL = /* glsl */`
// the sun's path on far water: the reflected ray against the sun, the lobe widened as the water mesh's is from a kilometre
float pcWaterShine(vec3 up, vec3 toEye, vec3 sunDir) {
  return pow(max(dot(reflect(-normalize(toEye), up), sunDir), 0.0), 22.0) * 0.45 * max(uDayness, uMoon) * (1.0 - uWx.x);
}
vec3 pcWaterFarC(vec3 own, vec3 skyRefl, float shine) {
  vec3 c = mix(pcDensity(own, 2.15) * vec3(0.80, 0.95, 1.06), skyRefl, 0.40);
  return mix(c, min(mix(pcOilSunC(), vec3(1.0), 0.35) * 1.06, vec3(1.0)), clamp(shine, 0.0, 1.0));
}
vec3 pcWaterFar(vec3 ground, vec3 own, vec3 skyRefl, float shine, float frac) {
  return mix(ground, pcWaterFarC(own, skyRefl, shine), clamp(frac, 0.0, 1.0));
}
`;
