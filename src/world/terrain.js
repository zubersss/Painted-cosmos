// Painted Cosmos: cube-sphere quadtree terrain with geomorphing. OWNER: PAINTER.
// Patches are generated on demand in small time slices (never more than the frame's budget),
// coarse levels first; a node is only replaced by its children once all four exist, and every
// vertex slides between its own position and its place on the parent mesh, so detail arrives
// without popping.
import * as THREE from 'three';
import { getSurface } from './surface.js';
import { buildPatchData, beginPatch, stepPatch, patchIndices, PATCH_N } from './patchgen.js';
import { faceToDir, nodeSize, FACES } from './cubesphere.js';
import { makeTerrainMaterial, makeWaterMaterial } from '../render/materials.js';
import { QUALITY, LOOK, SCREEN } from '../render/shared.js';
import { syncCanopy } from '../render/farground.js';

// (?waterbound=0 puts the water's bounding sphere back to the whole patch's, for an A and a B of the draw calls.)
const WATER_BOUND = (() => {
  try { const q = new URLSearchParams(location.search).get('waterbound'); if (q != null) return +q ? 1 : 0; } catch { /* no address */ }
  return 1;
})();

// HOW BIG A PIECE OF WATER MUST BE ON THE PICTURE TO BE WORTH ITS OWN DRAW CALL, in pixels of the picture's
// height. MEASURED 2026-11-23 in the autumn wood, oil look: 41 of the frame's 232 draw calls were water, and
// the wood's water is a BROOK. A patch gets its own water surface as soon as one of its triangles is wet
// (patchgen.js:290), so a stream two metres across drags a draw call behind it over every patch it crosses, all
// the way to the horizon -- where it is a thread thinner than a pixel and nobody can see it. This is the same
// rule the animals are drawn by (world/beastkit.js distanceForPixels) and it is honest both ways: a SEA has a
// huge sphere and is kept at any distance, a far brook has a tiny one and goes.
// (?waterpx=0 draws every piece of water however small, which is what v34 did; raise it to drop water sooner.)
const WATER_PX = (() => {
  try { const q = new URLSearchParams(location.search).get('waterpx'); const v = +q; if (q != null && isFinite(v)) return Math.max(0, v); } catch { /* no address */ }
  return 2.5;
})();
const WATER_FOV_T = Math.tan(58 * Math.PI / 360);     // (the game's own vertical field on foot: core/game.js)

// THE SHORT UNIFORM LIST (24 Nov; measured by the far view, priced with A2). Every patch's onBeforeRender sets its four
// own uniforms and material.uniformsNeedUpdate, and three.js (setProgram) then re-sends the ground material's WHOLE
// uniform list for that patch: 59 uniforms on Earth's oil-look ground, of which only those four change from patch to
// patch. MEASURED in the lab: 4.7 microseconds a patch for the unchanged ones, 120 patch draws 150 m up, 0.6 ms a frame
// of main-thread time on a cloud processor (perhaps 1 to 2 ms on the phone: derived, not measured there). So from the
// SECOND patch of a render on, three is handed a SHORT LIST: the four per-patch values and the textures (a texture must
// be bound to its unit again at every draw: the units are global state, reset by three each draw). The first patch of
// every render call takes the full list, so whatever changed since the last frame is sent once, as before; a program
// three has rebuilt (a quality or look switch) gets its lists made again, keyed on the program itself, and three throws
// away a list of an old program on its own (getProgram sets uniformsList to null, and its getUniformList makes the full
// one). The uniforms' values in a GL program persist between draws, so what is not re-sent is still what was sent.
// ?uplist=0 (or UPLIST.on = false: the speed test's row) is the old way, every list whole.
const PATCH_U = new Set(['uOrigin', 'uAnchor', 'uCamLocal', 'uMorph']);
export const UPLIST = { on: (() => { try { const q = new URLSearchParams(location.search); return !(q.has('uplist') && q.get('uplist') === '0'); } catch (e) { return true; } })() };
const _SAMPLERS = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc4, 0x8dc5, 0x8dca, 0x8dcb, 0x8dcc, 0x8dcf, 0x8dd2, 0x8dd3, 0x8dd4, 0x8dd7]);
const _isSampler = (t) => _SAMPLERS.has(t);
const _isTex = (v) => !!(v && (v.isTexture || (Array.isArray(v) && v[0] && v[0].isTexture)));
// Which list three is to use for this patch's draw. st: the terrain's own record ({ prog, full, short, frame }).
export function pickUniformList(renderer, material, st) {
  const mp = renderer.properties.get(material);
  const prog = mp && mp.currentProgram;
  if (!prog || !mp.uniformsList) return;                       // (three's first draw of it makes its list itself)
  if (st.prog !== prog) {
    st.prog = prog;
    const U = mp.uniforms || material.uniforms;      // (three's own: for a ShaderMaterial the material's)
    st.full = prog.getUniforms().seq.filter((u) => u.id in U);  // (what three's seqWithValue makes)
    // (every sampler by its TYPE, not only one that holds a texture when this list is made: a sampler empty at that
    //  moment and filled later was left out for good, and the short list then numbered the texture units after it one
    //  lower than the full list had, so two samplers shared a unit. Which textures exist at the ground's first draw is
    //  a matter of timing, so it differs from device to device: the coordinator, 28 Nov, reading for the owner's phone.)
    st.short = st.full.filter((u) => PATCH_U.has(u.id) || _isTex(U[u.id].value) || _isSampler(u.type));
    st.frame = -1;
  }
  const f = renderer.info.render.frame;
  if (!UPLIST.on || f !== st.frame) { mp.uniformsList = st.full; st.frame = f; }
  else mp.uniformsList = st.short;
}

// The smallest ball this patch's WET vertices fit in, in the patch's own frame: the midpoint of their box, and
// the farthest vertex from it. A quarter of a metre is added because a wave lifts the surface above the mesh.
function waterSphere(pos, fallbackR) {
  const n = pos.length / 3;
  if (!n) return new THREE.Sphere(new THREE.Vector3(0, 0, 0), fallbackR);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
  let r2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = pos[i * 3] - cx, dy = pos[i * 3 + 1] - cy, dz = pos[i * 3 + 2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) r2 = d2;
  }
  return new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(r2) + 0.25);
}

const SPLIT_BY_QUALITY = [0.68, 1.12, 1.25];   // a node splits when the camera is nearer than this * its size
const MORPH_A = 0.76;       // morph band: [MORPH_A, MORPH_B] * the distance at which it merges
const MORPH_B = 0.98;
const ANCHOR = 64;          // stroke textures repeat with periods that divide this (metres)
const KEEP_FRAMES = 240;    // unused children are disposed after this many updates
const EASE_T = 0.3;         // seconds a patch that has taken over from its parent takes to slide from the parent's look to its own
const RELIEF_K = 1.6, RELIEF_MAX = 0.7;

let _sharedIndex = null;
function sharedIndex() {
  if (!_sharedIndex) _sharedIndex = new THREE.BufferAttribute(patchIndices(), 1);
  return _sharedIndex;
}

const _v = new THREE.Vector3();
const _dir = [0, 0, 0];

class Node {
  constructor(face, level, ix, iy, R) {
    this.face = face; this.level = level; this.ix = ix; this.iy = iy;
    this.children = null;
    this.mesh = null; this.water = null;
    this.ready = false; this.queued = false;
    this.size = nodeSize(R, level);
    // provisional bounds from the sphere; refined once the patch exists
    const span = 2 / (1 << level);
    faceToDir(face, -1 + (ix + 0.5) * span, -1 + (iy + 0.5) * span, _dir);
    this.center = new THREE.Vector3(_dir[0] * R, _dir[1] * R, _dir[2] * R);
    this.boundR = this.size * 0.9 + 60;
    this.u0 = -1 + ix * span; this.u1 = this.u0 + span; this.v0 = -1 + iy * span; this.v1 = this.v0 + span;
    this.avgR = R;
    this.lastUsed = 0;
    this.dist = 0;
    this.shown = -1e9;   // when it took over from its parent (the wash clock, s): it eases out of the parent's look from then
    this.seen = -9;      // the last update in which it was drawn
    this.handed = -9;    // the last update in which its children were drawn in its place
    this.boost = 1;      // steep ground is refined from further away (set once the patch exists)
    this.pBoost = 1;     // the parent's boost: sets where this patch has fully morphed into it
  }
}

export class PlanetTerrain {
  constructor(bodyId, root, bodyUniforms, skyUniforms, opts = {}) {
    this.bodyId = bodyId;
    this.root = root;
    this.S = getSurface(bodyId);
    this.R = this.S.R;
    // finest cells about 0.5 to 0.75 m: one more level on the big bodies, whose cliffs would
    // otherwise show a metre-wide sawtooth at the lip under one's feet
    this.maxLevel = opts.maxLevel != null ? opts.maxLevel : Math.max(4, Math.round(Math.log2((Math.PI * 0.5 * this.R) / (PATCH_N * 0.75))) + (this.S.look.fine ? 1 : 0));
    this.material = makeTerrainMaterial(bodyUniforms);
    // (the far view's water line, ?farwater=1, mirrors the sky as the water does: the sky's own zenith and horizon)
    if (this.material.defines && this.material.defines.PC_FARWATER && skyUniforms) { this.material.uniforms.uSkyZenith = skyUniforms.uSkyZenith; this.material.uniforms.uSkyHorizon = skyUniforms.uSkyHorizon; }
    this.waterMaterial = makeWaterMaterial(bodyUniforms, skyUniforms);
    this.group = new THREE.Group();
    this.group.name = 'terrain-' + bodyId;
    root.add(this.group);
    this.roots = [];
    for (let f = 0; f < 6; f++) this.roots.push(new Node(f, 0, 0, 0, this.R));
    this.queue = [];
    this.job = null; this.jobNode = null;
    this.frame = 0; this.now = 0; this.easing = false;
    this.camLocal = new THREE.Vector3(0, this.R * 3, 0);
    this.camDir = new THREE.Vector3(0, 1, 0);
    // where the eye is GOING (world/index.js works it out from the eye's own motion): see _nodeDist
    this.lead = new THREE.Vector3(0, this.R * 3, 0);
    this.leadDir = new THREE.Vector3(0, 1, 0);
    this.leadOn = false;
    this.visible = [];
    this.patchCount = 0;
    this.detail = true;        // false: only the six root patches (far bodies)
    this.splitK = 1.12;
    this.boostK = 1;
    this._upl = { prog: null, full: null, short: null, frame: -1 };      // (the short uniform list: pickUniformList)
    for (const n of this.roots) this._build(n);
  }

  get busy() { return this.queue.length + (this.job ? 1 : 0); }

  _build(node, data) {
    const d = data || buildPatchData(this.S, node.face, node.level, node.ix, node.iy);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3));
    g.setAttribute('aMorph', new THREE.BufferAttribute(d.morph, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(d.colors, 4, true));
    g.setAttribute('aColor2', new THREE.BufferAttribute(d.colors2, 4, true));
    g.setAttribute('aParams', new THREE.BufferAttribute(d.params, 4, true));
    g.setAttribute('aColorP', new THREE.BufferAttribute(d.colorsP, 4, true));
    g.setAttribute('aColor2P', new THREE.BufferAttribute(d.colors2P, 4, true));
    g.setAttribute('aParamsP', new THREE.BufferAttribute(d.paramsP, 4, true));
    g.setAttribute('aNormalP', new THREE.BufferAttribute(d.normalsP, 3));
    if (d.farw) { g.setAttribute('aFarW', new THREE.BufferAttribute(d.farw, 4, true)); g.setAttribute('aFarWP', new THREE.BufferAttribute(d.farwP, 4, true)); }   // (?farwater=1: patchgen.js)
    // (the flower drifts from the air, FV6(b), ?bloomfar=1: the cover and the palette index, patchgen.js; render/farground.js)
    if (d.bloom) { g.setAttribute('aBloom', new THREE.BufferAttribute(d.bloom, 4, true)); g.setAttribute('aBloomP', new THREE.BufferAttribute(d.bloomP, 4, true)); }
    g.setIndex(sharedIndex());
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), d.boundR);
    const mesh = new THREE.Mesh(g, this.material);
    // (the oil look: the ground is drawn AFTER the plants, the near strokes, the figures and the water, so that where
    // the graphics card can tell beforehand that a pixel of ground is hidden, its paint, the costliest, is not worked out)
    if (LOOK.oil) mesh.renderOrder = 5;
    mesh.position.set(d.origin[0], d.origin[1], d.origin[2]);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.visible = false;
    const origin = new THREE.Vector3(d.origin[0], d.origin[1], d.origin[2]);
    const anchor = new THREE.Vector3(((d.origin[0] % ANCHOR) + ANCHOR) % ANCHOR, ((d.origin[1] % ANCHOR) + ANCHOR) % ANCHOR, ((d.origin[2] % ANCHOR) + ANCHOR) % ANCHOR);
    const camRel = new THREE.Vector3();
    // level L merges into its parent at the parent's split distance
    const mergeUnit0 = node.level === 0 ? 1e12 : node.size * 2;
    const terrain = this;
    mesh.onBeforeRender = function (renderer, scene, camera, geometry, material) {
      const u = material.uniforms;
      u.uOrigin.value.copy(origin); u.uAnchor.value.copy(anchor);
      u.uCamLocal.value.copy(camRel.subVectors(terrain.camLocal, origin));
      const mergeUnit = mergeUnit0 * (1 + (node.pBoost - 1) * terrain.boostK);
      // (a patch that took over from its parent a moment ago still wears the parent's look and eases out of it)
      let worn = 0;
      if (node.level > 0) { const a = (terrain.now - node.shown) / EASE_T; if (a < 1) { const e = a < 0 ? 0 : a; worn = 1 - e * e * (3 - 2 * e); } }
      u.uMorph.value.set(mergeUnit * terrain.splitK * MORPH_A, mergeUnit * terrain.splitK * MORPH_B, worn);
      material.uniformsNeedUpdate = true;
      pickUniformList(renderer, material, terrain._upl);
    };
    this.group.add(mesh);
    node.mesh = mesh;
    if (d.water) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(d.water.positions, 3));
      wg.setAttribute('aDepth', new THREE.BufferAttribute(d.water.depth, 1));
      wg.setAttribute('aLiq', new THREE.BufferAttribute(d.water.liq, 4, true));
      wg.setAttribute('aLiqP', new THREE.BufferAttribute(d.water.liqP, 4, true));
      // (the oil look only: what the mesher measured of the water here -- x the current's own speed, y how
      // aerated it is. patchgen.js builds it only with MODE.oil, so there is nothing to attach in the
      // watercolour game, and the paint keeps its fixed dash rate and no churn where it is missing:
      // render/materials.js, aTurb)
      if (d.water.turb) wg.setAttribute('aTurb', new THREE.BufferAttribute(d.water.turb, 4, true));
      if (d.water.w2) wg.setAttribute('aWater2', new THREE.BufferAttribute(d.water.w2, 4, true));      // (the water's runoff, ?runoff=1: patchgen.js; the water paint lane)
      if (d.water.shore) wg.setAttribute('aShore', new THREE.BufferAttribute(d.water.shore, 4, true));   // (the shore's direction for the sea's strokes, ?wpaint >= 1: patchgen.js, world/shore.js; lane W2)
      wg.setIndex(new THREE.BufferAttribute(d.water.indices, 1));
      // THE WATER'S OWN BOUNDS, NOT THE PATCH'S. (MEASURED 2026-11-23 in the autumn wood: 41 of the frame's 232
      // draw calls were water, and the wood's water is a brook. A patch gets a water mesh as soon as ONE of its
      // triangles is wet -- patchgen.js:290 -- and the mesh was then given the WHOLE patch's bounding sphere, so
      // a twenty-metre sliver of stream could not be culled while any corner of its hundred-metre patch was on
      // the screen. Measuring the wet vertices themselves lets the frustum throw the sliver away.)
      wg.boundingSphere = WATER_BOUND ? waterSphere(d.water.positions, d.boundR)
        : new THREE.Sphere(new THREE.Vector3(0, 0, 0), d.boundR);
      const wm = new THREE.Mesh(wg, this.waterMaterial);
      wm.position.copy(mesh.position);
      wm.matrixAutoUpdate = false; wm.updateMatrix();
      wm.visible = false;
      wm.onBeforeRender = function (renderer, scene, camera, geometry, material) {
        const u = material.uniforms;
        u.uOrigin.value.copy(origin);
        u.uCamLocal.value.copy(camRel.subVectors(terrain.camLocal, origin));
        material.uniformsNeedUpdate = true;
      };
      this.group.add(wm);
      node.water = wm;
      // the water's own size, for the screen-size test in _place below (0 falls back to the whole patch)
      node.waterR = wg.boundingSphere ? wg.boundingSphere.radius : d.boundR;
      node.waterC = wg.boundingSphere ? wg.boundingSphere.center.clone() : null;
    }
    node.center.copy(origin);
    node.boundR = d.boundR;
    node.avgR = this.R + (d.minH + d.maxH) * 0.5;
    // cliffs cut across a coarse grid as a row of teeth: where a patch holds a lot of relief
    // for its size, its children are called for sooner
    node.boost = 1 + Math.min(RELIEF_MAX, Math.max(0, ((d.maxH - d.minH) / node.size - 0.10) * RELIEF_K));
    node.ready = true; node.queued = false;
    this.patchCount++;
  }

  _dispose(node) {
    if (node.children) { for (const c of node.children) this._dispose(c); node.children = null; }
    if (node.mesh) {
      this.group.remove(node.mesh);
      node.mesh.geometry.setIndex(null);
      node.mesh.geometry.dispose();
      node.mesh = null;
      this.patchCount--;
    }
    if (node.water) { this.group.remove(node.water); node.water.geometry.dispose(); node.water = null; }
    node.ready = false; node.queued = false;
  }

  _request(node) {
    if (node.ready || node.queued) return;
    node.queued = true;
    this.queue.push(node);
  }

  // Distance from the camera to the nearest point of a node: clamp the camera's position in
  // the face's (u, v) to the node's rectangle. Far tighter than a bounding sphere, which is
  // what keeps the patch count low.
  _distFrom(node, pos, dir) {
    const f = FACES[node.face], c = dir;
    const dn = c.x * f.n[0] + c.y * f.n[1] + c.z * f.n[2];
    if (dn > 0.2) {
      let u = Math.atan((c.x * f.u[0] + c.y * f.u[1] + c.z * f.u[2]) / dn) * (4 / Math.PI);
      let v = Math.atan((c.x * f.v[0] + c.y * f.v[1] + c.z * f.v[2]) / dn) * (4 / Math.PI);
      u = u < node.u0 ? node.u0 : u > node.u1 ? node.u1 : u;
      v = v < node.v0 ? node.v0 : v > node.v1 ? node.v1 : v;
      faceToDir(node.face, u, v, _dir);
      const r = node.avgR;
      const dx = pos.x - _dir[0] * r, dy = pos.y - _dir[1] * r, dz = pos.z - _dir[2] * r;
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    return Math.max(0, _v.copy(pos).sub(node.center).length() - node.boundR);
  }
  // HOW NEAR THIS GROUND IS -- to the eye, or to WHERE THE EYE IS GOING, whichever is nearer (the owner,
  // 2026-11-18: "I want things to be there before you get there even if your flying fast"). The ground splits to its
  // finer mesh when it is near, and at 170 m/s the ship arrived before the splitting did, so the land under it was
  // still the coarse form and grew its detail while the player watched. Reckoning the distance from a point a few
  // seconds ahead as well means the ground that is COMING splits now and is finished by the time the ship is over
  // it. Nothing of the picture changes: this decides only WHEN a patch is built, never how it is drawn, and with no
  // lead (standing still, walking, or a world that is not the one the eye is on) it is the one distance it was.
  _nodeDist(node) {
    const d = this._distFrom(node, this.camLocal, this.camDir);
    if (!this.leadOn) return d;
    const a = this._distFrom(node, this.lead, this.leadDir);
    return a < d ? a : d;
  }

  // Is the ground at a place (cube face, u, v) on the paper as it will stay: drawn at the level its distance
  // asks for, and in its own look? (What grows on it is laid only then: far ground settles first.)
  settledAt(face, u, v) {
    let n = this.roots[face];
    const fr = this.frame;
    for (;;) {
      if (n.seen === fr) return !n.split && this.now - n.shown >= EASE_T;
      if (!n.children) return false;
      n = n.children[(u >= (n.u0 + n.u1) * 0.5 ? 1 : 0) + (v >= (n.v0 + n.v1) * 0.5 ? 2 : 0)];
    }
  }

  // `ahead`: the node is not drawn yet (an ancestor is still easing into its own look); its children are
  // asked for all the same, so the ground is ready the moment it may be shown.

  // IS THIS PIECE OF WATER WORTH A DRAW CALL? Its own ball (not the patch's) measured on the picture the game is
  // really drawing. A sea's ball is hundreds of metres across and stays; a brook's is a few metres and goes once
  // it is thinner than WATER_PX pixels. The eye's distance is taken to the ball's centre, in the body's own axes.
  _waterWorthIt(n) {
    const r = n.waterR;
    if (!(r > 0)) return true;                       // (no measurement: draw it, as v34 did)
    let cx = n.center.x, cy = n.center.y, cz = n.center.z;
    if (n.waterC) { cx += n.waterC.x; cy += n.waterC.y; cz += n.waterC.z; }
    const dx = cx - this.camLocal.x, dy = cy - this.camLocal.y, dz = cz - this.camLocal.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < r * 2) return true;                      // standing in it or beside it
    const h = Math.max(1, SCREEN.outH || 720);
    const px = (h * 0.5) * (r * 2) / (Math.max(0.01, d) * WATER_FOV_T);
    return px >= WATER_PX;
  }

  _select(node, ahead) {
    node.lastUsed = this.frame;
    const d = this._nodeDist(node);
    node.dist = d;
    const split = this.detail && node.level < this.maxLevel && d < this.splitK * (1 + (node.boost - 1) * this.boostK) * node.size;
    node.split = split;
    if (split) {
      if (!node.children) {
        const l = node.level + 1, x = node.ix * 2, y = node.iy * 2;
        node.children = [new Node(node.face, l, x, y, this.R), new Node(node.face, l, x + 1, y, this.R), new Node(node.face, l, x, y + 1, this.R), new Node(node.face, l, x + 1, y + 1, this.R)];
        for (const c of node.children) { c.avgR = node.avgR; c.pBoost = node.boost; c.parent = node; }
      }
      let all = true;
      for (const c of node.children) { if (!c.ready) { all = false; c.dist = d; c.lastUsed = this.frame; this._request(c); } }
      if (all) {
        // children take over only from a parent that wears its own look: one that came a moment ago is
        // still sliding out of ITS parent's, and what the children would slide from is not on the paper yet
        // (`handed`: it gave way to its children in the last frame already)
        const settled = ahead ? false : this.instant || node.level === 0 || node.handed >= this.frame - 1 || (node.seen >= this.frame - 1 && this.now - node.shown >= EASE_T);
        if (settled) { node.handed = this.frame; for (const c of node.children) this._select(c, false); return; }
        for (const c of node.children) this._select(c, true);
      }
    } else if (node.children) {
      // keep finer patches around for a while, then let them go
      let stale = true;
      for (const c of node.children) if (this.frame - c.lastUsed < KEEP_FRAMES) stale = false;
      if (stale) { for (const c of node.children) this._dispose(c); node.children = null; }
    }
    if (node.ready && !ahead) this.visible.push(node);
  }

  // camLocal: camera position in this body's local frame. budgetMs: time allowed for building.
  // now: the wash clock (s); without it the ground does not ease (every patch is in its own look at once).
  // instant: nothing eases (the picture is held while the land is laid: an arrival).
  update(camLocal, budgetMs, now, instant, lead) {
    this.frame++;
    this.now = now == null ? this.now + 1e3 : now;
    this.instant = !!instant;
    this.splitK = SPLIT_BY_QUALITY[QUALITY.level] || 1.12;
    // (THE OIL LOOK ON A SMALL PICTURE: the ground's mesh was as fine on a phone's 480 lines as on a desktop's 1080: 615,000
    // triangles for a third of a million pixels, most of them smaller than a pixel, each one still shaded as a block of
    // four with the costliest shader in the game. A node splits a little later the lower the picture, never later than
    // the low tier's own rule. In steps of a twentieth, so that the mesh is not rebuilt as a window is dragged.)
    if (LOOK.oil) this.splitK = Math.max(SPLIT_BY_QUALITY[0], this.splitK * Math.min(1, Math.max(0.7, Math.round(SCREEN.outH / 1080 * 20) / 20 + 0.25)));
    this.boostK = QUALITY.level === 0 ? 0.15 : 1;     // the low tier spends little on cliffs
    // (the far view's painted canopy: the season's crowns into the ground's uniforms, render/farground.js; a few numbers)
    syncCanopy(this.material, this.S);
    this.camLocal.copy(camLocal);
    this.camDir.copy(camLocal).normalize();
    this.leadOn = !!lead;
    if (lead) { this.lead.copy(lead); this.leadDir.copy(lead).normalize(); }
    for (const n of this.visible) { n.mesh.visible = false; if (n.water) n.water.visible = false; }
    this.visible.length = 0;
    for (const r of this.roots) this._select(r, false);
    const fr = this.frame, vis = this.visible;
    // which of them are new on the paper, and from where: one that takes over from its parent (drawn in the
    // last frame) eases out of the parent's look; one that takes over from its own children is their look already
    for (const n of vis) n.fresh = n.seen < fr - 1;
    for (const n of vis) {
      if (n.fresh) n.shown = !this.instant && n.parent && n.parent.seen >= fr - 1 ? this.now : -1e9;
      else if (this.instant) n.shown = -1e9;
      n.mesh.visible = true;
      // (a piece of water is drawn only while it is worth a draw call on the picture: WATER_PX at the top)
      if (n.water) n.water.visible = WATER_PX <= 0 || this._waterWorthIt(n);
    }
    let easing = false;
    for (const n of vis) { n.seen = fr; if (this.now - n.shown < EASE_T) easing = true; }
    this.easing = easing;
    if (!this.detail && (this.queue.length || this.job)) {
      // not the body the camera is on: nothing is wanted beyond the six root patches
      for (const n of this.queue) n.queued = false;
      this.queue.length = 0;
      if (this.jobNode) this.jobNode.queued = false;
      this.job = null; this.jobNode = null;
    }
    if ((this.queue.length || this.job) && budgetMs > 0) {
      // drop requests that are no longer wanted, then build coarse and near first
      const q = this.queue;
      for (let i = q.length - 1; i >= 0; i--) {
        if (this.frame - q[i].lastUsed > 2) { q[i].queued = false; q.splice(i, 1); }
      }
      q.sort((a, b) => (b.level - a.level) || (b.dist - a.dist));   // pop() takes coarse, near
      // patches are resumable jobs: stop the moment the slice is used up
      const deadline = performance.now() + budgetMs;
      for (;;) {
        if (!this.job) {
          let n = null;
          while (q.length && !n) { n = q.pop(); if (n.ready) n = null; }
          if (!n) break;
          this.job = beginPatch(this.S, n.face, n.level, n.ix, n.iy);
          this.jobNode = n;
        }
        const data = stepPatch(this.job, deadline);
        if (!data) break;
        const n = this.jobNode;
        this.job = null; this.jobNode = null;
        if (this.frame - n.lastUsed <= 4) this._build(n, data); else n.queued = false;
        if (performance.now() >= deadline) break;
      }
    }
  }
}
