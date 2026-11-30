// Painted Cosmos: the shape and ground colour of every body (pure JS, no three). OWNER: PAINTER.
//
// getSurface(bodyId).sample(x, y, z, out, full) is THE definition of a planet: a pure,
// deterministic function of the body-local unit direction. The terrain mesher, the flora
// placer and world.sampleSurface all call it, so what you walk on is what you see.
//
// out.h   ground height in metres above the body's base radius
// out.lq  liquid surface height above the base radius (NOLQ when there is none nearby)
// out.w   Float32Array of biome weights (index = position in look.biomes), out.top = heaviest
// full === true also fills the painter's fields: wash colour, wash parameters, flora fields.

import { BODIES } from '../data/bodies.js';
import { LOOKS, pig, dilute, mixc } from '../data/looks.js';
import { MODE } from '../data/mode.js';
import { makeNoise, hashString, hash3i, smoothstep, clamp } from './noise.js';
import { dirToFace } from './cubesphere.js';
import { EASELS, STANDS } from '../art/easels.js';
import { bloomTint } from './bloom.js';

// THE GLADES (FV, the far view, the look director's second audit finding 1, C's part; PASSED and ON by default, ?glades=0 the
// old woods): the oil look's woods open in WHOLE GLADES of grass between the stands, with a short ragged edge, instead of
// thinning softly, the stands a little closer, never by the landing (forest recipe). Off in Node (no address: the tests).
const GLADES = (() => { try { const v = new URLSearchParams(location.search).get('glades'); return v !== '0' && v !== 'false'; } catch (e) { return false; } })();
// THE MERES (the far view, with the look director and the water's lead; ?meres=1, OFF by default): the misty wetland's
// water gathered into a few large meres instead of a lace of small pools, the same share of water (wetland recipe in
// _generic). In Node it is off unless PC_MERES=1 is set (for the tests that must run with it on).
let MERES = (() => { try { return new URLSearchParams(location.search).get('meres') === '1'; } catch (e) { try { return process.env.PC_MERES === '1'; } catch (e2) { return false; } } })();
export function setMeres(v) { MERES = !!v; }      // (tests only)
// THE MARSH IN FIELDS (the look director's step (C) for the far land; with ?meres=1, OFF by default): the misty wetland's
// land between the meres laid in a few larger fields of two tones one value step apart, reed ochre and wet olive, with
// crisp ragged edges, in the near wash and the far colour alike (wetland recipe in _generic). Off in Node unless asked.
// (ONE SWITCH WITH THE MERES, the look director after v2: ?meres=1 lays the fields too; ?marshfields=0 or =1 overrides it
// for a pair)
let MARSH_FIELDS = (() => { try { const v = new URLSearchParams(location.search).get('marshfields'); return v == null ? MERES : v === '1'; } catch (e) { try { return process.env.PC_MARSHFIELDS != null ? process.env.PC_MARSHFIELDS === '1' : MERES; } catch (e2) { return false; } } })();
export function setMarshFields(v) { MARSH_FIELDS = !!v; }      // (tests only)
const MARSH_OCHRE = dilute(mixc(pig('yellowOchre'), pig('oliveGreen'), 0.4), 0.30), MARSH_OLIVE = dilute(mixc(pig('oliveGreen'), pig('viridian'), 0.25), 0.10);

const _cf = {};

const NOT = {};
export const SNOW = [0.97, 0.98, 1.0];
const CHAR = [0.16, 0.14, 0.19];     // cooled lava: indigo and sepia, the darkest wash of a lava plain
const EMBER = [0.98, 0.55, 0.24];    // the glow of lava on its banks: cadmium orange run thin

export const NOLQ = -1e9;
const SAND_OIL = [0.93, 0.88, 0.66];      // (the oil look's sand bars, where a look's palette names no sand)
const D2R = Math.PI / 180;

export function makeSample(nBiomes) {
  return {
    h: 0, lq: NOLQ, top: 0, w: new Float32Array(nBiomes || 8),
    r: 1, g: 1, b: 1,            // ground wash (transmittance over paper)
    r2: 1, g2: 1, b2: 1,         // what this ground reads as from far away (canopy, water)
    dry: 0, wet: 0, canopy: 0, aux: 0,
    qr: 0.6, qg: 0.74, qb: 0.8, qk: 0.85, qglow: 0, qcloud: 0,   // liquid look: colour, mirror, glow, cloud
    trees: 0, birch: 0, under: 0, rock: 0, s: 1e9, glade: 0, strata: 0, lip: 0,
    still: 0, bank: 0, cap: 0, swell: 0,   // the water's (world/waterhooks.js): written by sample() EVERY time, 0 with no water part attached
  };
}

// scratch result of one biome recipe
function makeB() {
  return { h: 0, lq: NOLQ, r: 1, g: 1, b: 1, r2: 1, g2: 1, b2: 1, dry: 0.2, wet: 0.2, canopy: 0, aux: 0, trees: 0, birch: 0, under: 0, rock: 0, s: 1e9, glade: 0, strata: 0, lip: 0 };
}

function mix3(o, c, t) { o.r += (c[0] - o.r) * t; o.g += (c[1] - o.g) * t; o.b += (c[2] - o.b) * t; }
function set3(o, c) { o.r = c[0]; o.g = c[1]; o.b = c[2]; }

class Surface {
  constructor(bodyId) {
    const body = BODIES[bodyId];
    const look = LOOKS[bodyId];
    if (!body || !look) throw new Error('unknown body: ' + bodyId);
    this.id = bodyId;
    this.R = body.radius;
    this.look = look;
    this.biomes = look.biomes;
    this.nB = this.biomes.length;
    const seed = hashString(look.seed);
    this.seed = seed;
    this.nA = makeNoise(seed);
    this.nBn = makeNoise(seed ^ 0x9e3779b9);
    this.nC = makeNoise(seed ^ 0x51f15e77);
    this.sea = look.seaLevel;
    // liquid groups: 0 stream network, 1 sea (water or cloud), 2 pools, 3 flowing lava and the like
    this.lqGroup = this.biomes.map((b) => (b.terrain === 'forest' ? 0 : (b.terrain === 'coast' || b.terrain === 'islands') ? 1
      : (b.terrain === 'wetland' || b.terrain === 'sinkholes' || (b.t && (b.t.pools || b.t.ponds))) ? 2 : (b.terrain === 'riverbed' && b.t && b.t.wet) ? 3 : -1));
    const leafy = { broadleaf: 1, conifer: 1, fungus: 1, kelp: 1 };
    const tallKits = (look.flora && look.flora.tall) || [];
    this.shade = this.biomes.map((b) => (b.tall && tallKits[b.tall[0]] && leafy[tallKits[b.tall[0]].kit] ? 1 : 0));
    this.liq = this.biomes.map((b) => Object.assign({ color: [0.62, 0.74, 0.80], refl: 0.85, glow: 0, cloud: 0 }, b.liquid || {}));
    // (THE MERES' WATER, ?meres=1, the water's lead: the wetland's liquid was paler and more of a mirror than the woods', so
    // from the air the meres took the pale sky while the rivers stayed blue; with the meres the wetland takes the woods'
    // own water (the autumn wood's), so meres, rivers and lakes read as one water. Read where the liquid is read, below)
    this._wetI = this.biomes.findIndex((b) => b.terrain === 'wetland');      // (?marshfields: the wetland, if the world has one)
    this.liqM = this.liq.map((L, i) => this.biomes[i].terrain === 'wetland' ? Object.assign({}, L, { color: [0.68, 0.78, 0.84], refl: 0.72 }) : L);
    this._gw = new Float64Array(4); this._gl = new Float64Array(4);
    this.hasFlora = this.biomes.some((b) => (b.tall && b.tall.length) || b.hang);
    this.hangs = this.biomes.some((b) => b.hang);
    this.smallSum = this.biomes.map((b) => (b.small ? Object.values(b.small).reduce((x, y) => x + y, 0) : 0));
    this.tallH = this.biomes.map((b) => (b.tall ? 1.45 * Math.max(...b.tall.map((i) => (tallKits[i] && tallKits[i].obs ? tallKits[i].obs[1] : 10))) : 0));
    this._buildSites();
    this._prepPalettes();
    this.clearings = [];   // [{x,y,z, r}] flora-free glades (spawn)
    // (PAINTER 14: an easel may ask for room round it, a sixth number in metres: a vista whose frame had a trunk a metre
    // from the lens, a wall over an eighth of the picture)
    for (const e of Object.values(EASELS[bodyId] || {})) if (e[5] > 0) { const k = 1 / Math.hypot(e[0], e[1], e[2]); this.clearings.push({ x: e[0] * k, y: e[1] * k, z: e[2] * k, r: e[5] }); }
    this.pads = [];        // [{x,y,z, r, r2, h}] levelled places (a first landing chosen by eye)
    this._b = makeB();
    this._ctx = { x: 0, y: 0, z: 0, baseReady: false, L: 0, s: 1e9, dr: null };
    this._wtmp = new Float32Array(this.sites.length);
    this._spawn = null;
    // WHERE THE WATER RUNS (the owner, 23 Nov: water should "go down hill and pool in areas it can't find
    // go downhill any further"). Null until world/drainage.js attaches a solved field; nothing of it is
    // imported or built without its switch, so with the switch off every level below is what it always was.
    this.drain = null;
    // THE WATER'S PARTS (docs/lead/WATER-DESIGN.md; world/waterhooks.js attaches them behind their switches, after the drainage
    // field and before the first patch): `rivers` answers the distance to the nearest water in _base (world/rivers.js),
    // `hydro` lakes, ponds and puddles in _forest and a river's mouth in the coast (world/hydro.js). Both null: the game as it was.
    this.rivers = null;
    this.hydro = null;
    this.mount = null;    // ?mount=1: the alpine recipe's mountain streams (world/mountain.js prepareMountain). Null: as it was.
    this._dw = null;      // scratch biome weights for waterBaseAt (made on first use: only drainage asks)
  }

  _buildSites() {
    const look = this.look;
    const sites = [];
    if (look.sites) {
      for (const [lat, lon, id] of look.sites) {
        const cl = Math.cos(lat * D2R);
        sites.push({ x: cl * Math.sin(lon * D2R), y: Math.sin(lat * D2R), z: cl * Math.cos(lon * D2R), b: this.biomes.findIndex((b) => b.id === id) });
      }
    } else {
      // jittered Fibonacci sphere, biomes dealt round-robin from a seeded start
      const n = Math.max(12, this.nB * 4);
      const ga = Math.PI * (3 - Math.sqrt(5));
      let k = this.seed % this.nB;
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n;
        const r = Math.sqrt(1 - y * y);
        const a = i * ga + (this.seed % 628) * 0.01;
        sites.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, b: (k + i * 3 + ((i * 7) % this.nB)) % this.nB });
      }
      // make sure every biome owns at least two sites
      for (let b = 0; b < this.nB; b++) {
        let c = 0; for (const s of sites) if (s.b === b) c++;
        for (let i = 0; c < 2 && i < sites.length; i++) {
          let cnt = 0; for (const s of sites) if (s.b === sites[i].b) cnt++;
          if (cnt > 2) { sites[i].b = b; c++; }
        }
      }
    }
    this.sites = sites;
  }

  _prepPalettes() {
    // Wash colours each recipe blends between, prepared once.
    this.pal = this.biomes.map((bi) => {
      const g = bi.ground.map((n) => pig(n));
      const P = {};
      for (const n of bi.pigments) P[n] = pig(n);
      P.accent = pig(bi.accent);
      const dl = bi.t && bi.t.dil != null ? bi.t.dil : 0.36;
      const p = { low: dilute(g[0], dl + 0.02), mid: dilute(g[1], dl - 0.02), high: dilute(g[2], dl), P };
      if (bi.terrain === 'forest') {
        if (bi.autumn) {
          p.grassLight = dilute(mixc(pig('quinGold'), pig('oliveGreen'), 0.35), 0.5);
          p.grassMid = dilute(mixc(pig('oliveGreen'), pig('quinGold'), 0.3), 0.3);
          p.moss = dilute(mixc(pig('oliveGreen'), pig('rawUmber'), 0.4), 0.25);
          p.litter = dilute(mixc(pig('cadOrange'), pig('burntSienna'), 0.5), 0.35);
        } else {
          p.grassLight = dilute(mixc(pig('sapGreen'), pig('quinGold'), 0.36), 0.42);
          p.grassMid = dilute(mixc(pig('sapGreen'), pig('quinGold'), 0.10), 0.22);
          p.moss = dilute(mixc(pig('hookersGreen'), pig('sapGreen'), 0.45), 0.26);
          p.litter = dilute(mixc(pig('burntSienna'), pig('rawUmber'), 0.45), 0.40);
        }
        p.mud = dilute(mixc(pig('rawUmber'), pig('sapGreen'), 0.25), 0.40);
        p.bed = dilute(mixc(pig('quinGold'), pig('rawUmber'), 0.55), 0.40);
        p.rock = dilute(mixc(pig('ultramarine'), pig('burntSienna'), 0.5), 0.62);
        if (bi.autumn) {
          p.canopyA = dilute(mixc(pig('quinGold'), pig('cadOrange'), 0.35), 0.22);
          p.canopyB = dilute(mixc(pig('burntSienna'), pig('oliveGreen'), 0.4), 0.18);
        } else {
          p.canopyA = dilute(mixc(pig('sapGreen'), pig('quinGold'), 0.18), 0.22);
          p.canopyB = dilute(mixc(pig('hookersGreen'), pig('ultramarine'), 0.22), 0.20);
        }
      }
      // (the oil look: a biome may give any of these outright, its `oil.pal`: the owner's "colours that pop"; data/mode.js)
      if (MODE.oil && bi.oil && bi.oil.pal) for (const k of Object.keys(bi.oil.pal)) p[k] = bi.oil.pal[k];
      if (MODE.oil && MODE.calm && bi.oil && bi.oil.palCalm) for (const k of Object.keys(bi.oil.palCalm)) p[k] = bi.oil.palCalm[k];
      return p;
    });
  }

  // ---- biome field -------------------------------------------------------------------------
  // Smooth, warped Voronoi over the sites. Weights are written into w (per biome), returns top.
  biomeWeights(x, y, z, w) {
    const R = this.R, n = this.nBn.n3;
    const f1 = R / 1500, f2 = R / 420, f3 = R / 130;
    const a1 = 1050 / R * 0.2, a2 = 420 / R * 0.2, a3 = 130 / R * 0.2;
    let wx = x + a1 * n(x * f1 + 11.5, y * f1, z * f1) + a2 * n(x * f2, y * f2 + 3.3, z * f2) + a3 * n(x * f3 + 1.0, y * f3, z * f3);
    let wy = y + a1 * n(x * f1, y * f1 + 27.1, z * f1) + a2 * n(x * f2 + 9.1, y * f2, z * f2) + a3 * n(x * f3, y * f3 + 5.0, z * f3);
    let wz = z + a1 * n(x * f1, y * f1, z * f1 - 14.9) + a2 * n(x * f2, y * f2, z * f2 + 6.7) + a3 * n(x * f3, y * f3, z * f3 - 8.0);
    const il = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz);
    wx *= il; wy *= il; wz *= il;
    const sites = this.sites, ns = sites.length, d = this._wtmp;
    let dmin = 1e9;
    for (let i = 0; i < ns; i++) {
      const s = sites[i];
      const dot = wx * s.x + wy * s.y + wz * s.z;
      const di = Math.sqrt(Math.max(0, 2 - 2 * dot));   // chord length ~ angle
      d[i] = di; if (di < dmin) dmin = di;
    }
    const bw = 280 / R;   // blend band about 280 m wide
    const nb = this.nB;
    for (let i = 0; i < nb; i++) w[i] = 0;
    let sum = 0;
    for (let i = 0; i < ns; i++) {
      const t = 1 - (d[i] - dmin) / bw;
      if (t > 0) { const ww = t * t; w[sites[i].b] += ww; sum += ww; }
    }
    let top = 0, tw = -1;
    for (let i = 0; i < nb; i++) { w[i] /= sum; if (w[i] > tw) { tw = w[i]; top = i; } }
    return top;
  }

  // ---- shared fields ------------------------------------------------------------------------
  // The wood's base level: one noise at 1,900 m, amplitude 12 m. It is what the wood's valley floor and
  // (until the drainage field) the water's surface both stood on, so world/drainage.js needs it by name.
  _bigL(x, y, z) {
    const f0 = this.R / 1900;
    return 24 + 12 * this.nA.n3(x * f0 + 3.1, y * f0 - 1.7, z * f0 + 8.2);
  }

  // Where the water runs at this point, read ONCE per sample and only for the samples that want it: a
  // wood's level, and the few samples that lie in a channel and need to know which way is downstream.
  // Asking for it in _base instead cost every coast, canyon and alpine sample a lookup for nothing.
  _drain(c) {
    if (c.dr || !this.drain) return c.dr;
    c.dr = this.drain.at(c.x, c.y, c.z, this._dr || (this._dr = this.drain.out()));
    return c.dr;
  }

  _base(c) {
    if (c.baseReady) return;
    c.baseReady = true;
    const R = this.R, x = c.x, y = c.y, z = c.z;
    c.L = this._bigL(x, y, z);
    // (THE WATER, ?rivers=tree: the rivers drawn from the drainage field's own flow tree answer the whole of this -- c.s, and
    //  c.pool, c.bar, c.fu, c.fv as _riversOil sets them -- in place of the noise lines below. world/rivers.js.)
    if (this.rivers) { c.s = this.rivers.sample(this, c); return; }
    // the stream network: the zero contour of a warped noise field. s is the distance in
    // metres from the nearest stream centre line (true distance near the stream, where the
    // field is divided by its gradient; a looser pseudo distance far away).
    const cf = this._sf(x, y, z);
    const K = 640 / 1.25;
    if (MODE.oil && this.look.oil && this.look.oil.rivers) { c.s = this._riversOil(c, this._sfO(x, y, z), 2100 / 1.25); return; }
    let s = Math.abs(cf) * K;
    if (s < 95) {
      let ux, uy, uz;
      if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
      const l = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= l; uy *= l; uz *= l;
      const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
      const e = 2.0, eR = e / R;
      const c1 = this._sf(x + ux * eR, y + uy * eR, z + uz * eR), c2 = this._sf(x + vx * eR, y + vy * eR, z + vz * eR);
      const g = Math.sqrt((c1 - cf) * (c1 - cf) + (c2 - cf) * (c2 - cf)) / e;
      const st = Math.abs(cf) / Math.max(g, 0.42 / K);
      s = st + (s - st) * smoothstep(55, 95, s);
    }
    c.s = s;
  }

  // THE OIL LOOK'S RIVERS (the owner, 2026-11-16: "the river could use more tributaries make it split off into many
  // with diverting paths that connect and run off into there own rivers like real life"). The default game's stream is
  // one line of even width. Here the same line is a RIVER SYSTEM, and the land is shaped by the distance to its
  // nearest water exactly as before (the recipes read c.s), so banks, beds, trees and colours follow by themselves:
  //   - the main channel wanders off its line to one side for a stretch and a second channel keeps the line: the river
  //     SPLITS round an island and REJOINS (islands up to some fifteen metres across, a hundred long);
  //   - a third channel leaves the second and swings wide, up to some forty metres more, before it comes back: a long
  //     island of wood between two arms;
  //   - the main channel WIDENS into pools (up to six times its width) and narrows again;
  //   - SIDE STREAMS: the lines of a second, finer field. Each runs from one river to the next and ends where it meets
  //     one (on either side of a river the lines are taken at a different level of the field, so no line crosses a
  //     river: every meeting is a fork), narrower than the river, in a narrower valley of its own.
  // Returns the distance to the nearest water, in the terms the recipes expect: under the nominal half width (2.5 m)
  // inside a channel, whatever the channel's own width; beyond it, metres from the water's edge (a side stream's
  // valley counted 2.2 times as far, so the hills close in on it sooner).
  _riversOil(c, cf, K) {
    const R = this.R, x = c.x, y = c.y, z = c.z, nA = this.nA.n3, nC = this.nC.n3, W = 2.5;
    let ux, uy, uz;
    if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
    const l = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= l; uy *= l; uz *= l;
    const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
    const e = 2.0, eR = e / R;
    // how far the main line is, with its side (true distance near it: the field over its slope)
    const raw = Math.abs(cf) * K;
    let a = raw;
    // (the fields' slopes along the two tangent axes, kept for the current's direction: THE WATER FLOWS, the owner,
    // 2026-11-16: "the rivers should be moving with the flow of the current same for the art of it". A river runs along
    // its line, always the same way round; a side stream and a twig run along theirs TOWARD the river.)
    let gu = 0, gv = 0, hu = 0, hv = 0, ku = 0, kv = 0, win = 0;
    if (raw < 190) {
      const c1 = this._sfO(x + ux * eR, y + uy * eR, z + uz * eR), c2 = this._sfO(x + vx * eR, y + vy * eR, z + vz * eR);
      gu = (c1 - cf) / e; gv = (c2 - cf) / e;
      const g = Math.sqrt((c1 - cf) * (c1 - cf) + (c2 - cf) * (c2 - cf)) / e;
      const st = Math.abs(cf) / Math.max(g, 0.42 / K);
      a = st + (raw - st) * smoothstep(130, 190, raw);
    }
    const sd = cf < 0 ? -a : a;
    let best = 1e9, bar = 0, deep = 0;
    // a channel `si` metres away, `k` times the nominal width, its valley `g` times as narrow
    const lay = (si, k, g, who) => {
      const w = k * W;
      // (a narrow channel is the nominal one scaled down; a wide one keeps true metres at its edges, so its shore is as
      // even as the brook's: scaled, the shore's small wobble grew with the width and a pool's edge was a ragged fringe)
      let d = si < w ? (k <= 1 ? si / k : Math.max(0, si - (w - W))) : W + (si - w) * g;
      if (k < 0.3) d += (1 - smoothstep(0.02, 0.3, k)) * 260;
      if (d < best) { best = d; bar = 0; win = who || 0; if (si < w) deep = Math.min(1, Math.max(0, (k - 1) / 3)); }
    };
    // THE RIVER (second form, after the owner's two sheets of rivers from the air, 2026-11-16: one WIDE river in long
    // bends, far wider than what joins it; pale SAND BARS along it; arms round islands; tributaries that fork like a
    // tree and thin away to nothing). Its width changes slowly along its course, eleven to twenty-two metres, and more
    // in a pool.
    if (a < 175) {
      const near = 1 - smoothstep(125, 175, a);
      const fb = R / 230, fc = R / 520, fp = R / 310, fk = R / 700, fs = R / 270;
      const n1 = nC(x * fb + 71.3, y * fb - 9.1, z * fb + 4.7), n3 = nA(x * fc - 33.1, y * fc + 17.9, z * fc + 61.2);
      const pool = smoothstep(0.30, 0.62, nA(x * fp + 9.9, y * fp + 55.5, z * fp - 27.3)) * near;
      const kM = 2.2 + 2.2 * (0.5 + 0.5 * nA(x * fk + 3.3, y * fk - 41.7, z * fk + 12.9)) + 4.5 * pool;      // the river's half width over the nominal 2.5 m
      const reach = 50 + 7 * kM;
      const p1 = Math.max(0, n1 - 0.14) * reach * near, p2 = Math.max(0, -n1 - 0.14) * reach * near, p3 = Math.max(0, n3 - 0.08) * 95 * near;
      // the river itself, with a SAND BAR on one side for a stretch (which side, and how wide, by a slow field): low
      // level ground from the water's edge, the bank proper beyond it
      const u = sd - p1, si = Math.abs(u), w = kM * W;
      const ns = nA(x * fs - 19.4, y * fs + 7.1, z * fs + 88.2);
      const barW = Math.max(0, Math.abs(ns) - 0.12) * 46 * near;
      if (barW > 0.5 && si > w && (u > 0) === (ns > 0)) {
        const out = si - w, d = W + Math.min(out, barW) * 0.2 + Math.max(0, out - barW);
        if (d < best) { best = d; win = 0; bar = (1 - smoothstep(barW * 0.75, barW, out)) * smoothstep(0, 1.2, out); }
      } else lay(si, kM, 1);
      // a second arm keeps the line while the river is off it (an island), a third swings wide and comes back
      lay(Math.abs(sd + p2), 0.9 + 0.12 * kM, 1);
      if (p3 > 0.01) lay(Math.abs(sd + p2 + p3), 0.7, 1.3);
    } else lay(a, 3.3, 1);
    // TRIBUTARIES, AS TREES. First the side streams: the lines of a second, finer field; on either side of a river they
    // are taken at a different level of it, so that every one ENDS at the river (a fork, never a crossing). Thick where
    // they join it and thinner with every hundred metres from it, to a thread, and to nothing far from any river.
    const K2 = 330 / 1.25, t0 = this._sf2(x, y, z), lv = cf > 0 ? 0 : 0.22, tf = t0 - lv;
    let ts = Math.abs(tf) * K2;
    const kT = 0.30 + 0.75 * (1 - smoothstep(30, 900, a));
    if (ts < 70) {
      const t1 = this._sf2(x + ux * eR, y + uy * eR, z + uz * eR), t2 = this._sf2(x + vx * eR, y + vy * eR, z + vz * eR);
      hu = (t1 - t0) / e; hv = (t2 - t0) / e;
      const g2 = Math.sqrt((t1 - t0) * (t1 - t0) + (t2 - t0) * (t2 - t0)) / e;
      const tt = Math.abs(tf) / Math.max(g2, 0.42 / K2);
      ts = tt + (ts - tt) * smoothstep(45, 70, ts);
    }
    const parent = Math.min(a, ts);      // how far the nearest river or side stream is (before the twigs)
    lay(ts, kT, 2.2, 1);
    // Then their TWIGS: the lines of a third field, finer still, taken at a level that changes across every river and
    // every side stream, so each ends where it meets one; a twig is a metre or two across where it joins and gone within
    // a hundred metres of its parent.
    if (parent < 150) {
      const K3 = 150 / 1.25, q0 = this._sf3(x, y, z), qf = q0 - (cf > 0 ? 0 : 0.17) - (tf > 0 ? 0 : 0.09);
      let qs = Math.abs(qf) * K3;
      if (qs < 45) {
        const q1 = this._sf3(x + ux * eR, y + uy * eR, z + uz * eR), q2 = this._sf3(x + vx * eR, y + vy * eR, z + vz * eR);
        ku = (q1 - q0) / e; kv = (q2 - q0) / e;
        const g3 = Math.sqrt((q1 - q0) * (q1 - q0) + (q2 - q0) * (q2 - q0)) / e;
        const qt = Math.abs(qf) / Math.max(g3, 0.42 / K3);
        qs = qt + (qs - qt) * smoothstep(28, 45, qs);
        lay(qs, 0.52 * (1 - smoothstep(12, 115, parent)), 3.0, 2);
      }
    }
    c.pool = deep; c.bar = bar;
    // the current where there is water or nearly (in the two tangent axes of this place, as patchgen hands it to the
    // water's mesh): along the winning channel's own line
    c.fu = 0; c.fv = 0;
    if (best < W + 3) {
      let du = win === 0 ? gu : win === 1 ? hu : ku, dv = win === 0 ? gv : win === 1 ? hv : kv;
      if (win !== 0 && gu === 0 && gv === 0) {
        const c1 = this._sfO(x + ux * eR, y + uy * eR, z + uz * eR), c2 = this._sfO(x + vx * eR, y + vy * eR, z + vz * eR);
        gu = (c1 - cf) / e; gv = (c2 - cf) / e;
      }
      const dl = Math.hypot(du, dv);
      if (dl > 1e-12) {
        let fu = -dv / dl, fv = du / dl;
        // (a tributary runs toward the river: the way along its line on which the river's field falls toward zero)
        if (win !== 0 && (fu * gu + fv * gv) * (cf > 0 ? 1 : -1) > 0) { fu = -fu; fv = -fv; }
        // WHICH WAY IS DOWNSTREAM. The line above only knows the channel's own line, and took one way round
        // it for the whole world; measured over 400 wet points on Earth it agreed with the water's own
        // downhill 0.059 of the way (1 would be downhill, 0 no relation) and 124 of the 400 ran uphill by
        // more than 60 degrees. The drainage field knows which way the land falls, so the direction stays
        // ALONG the channel -- the dashes must run with the river, not across it -- and only its sign is
        // taken from the fall. In a dead-level pool there is no fall to read and the old way round stands.
        if (this.drain) {
          const dr = this.drain.flow(this._drain(c));
          if (dr.fall > 2e-4) {
            const du2 = dr.fx * ux + dr.fy * uy + dr.fz * uz, dv2 = dr.fx * vx + dr.fy * vy + dr.fz * vz;
            if (fu * du2 + fv * dv2 < 0) { fu = -fu; fv = -fv; }
          }
        }
        c.fu = fu; c.fv = fv;
      }
    }
    return best;
  }

  // (the oil look's RIVER: the zero line of a field four times as broad as the default stream's, so that it is one long
  // river winding across the land and not a ring round every rise; bent into S-bends some four hundred metres long.
  // `oil.riverAt`: a look may move the field so that the river passes where it is wanted, by the first landing.)
  _sfO(x, y, z) {
    const R = this.R, fw = R / 420, f1 = R / 2100, o = this._rivO || (this._rivO = (this.look.oil && this.look.oil.riverAt) || [40.5, -12.3, 5.5]);
    const wa = this.nBn.n3(x * fw + 5.5, y * fw + 31.0, z * fw) * 0.085;
    const wb = this.nBn.n3(x * fw, y * fw + 19.2, z * fw - 4.4) * 0.085;
    return this.nA.n3(x * f1 + wa + o[0], y * f1 + wb + o[1], z * f1 - wa * 0.6 + o[2]);
  }

  _sf3(x, y, z) {
    const R = this.R, fw = R / 70, f1 = R / 150;
    const wa = this.nBn.n3(x * fw + 41.5, y * fw - 12.2, z * fw + 3.0) * 0.20;
    const wb = this.nBn.n3(x * fw - 7.1, y * fw + 26.6, z * fw - 19.4) * 0.20;
    return this.nA.n3(x * f1 + wa + 57.5, y * f1 + wb - 33.3, z * f1 - wa * 0.6 + 71.5);
  }

  _sf2(x, y, z) {
    const R = this.R, fw = R / 150, f1 = R / 330;
    const wa = this.nBn.n3(x * fw - 8.5, y * fw + 2.2, z * fw + 31.0) * 0.22;
    const wb = this.nBn.n3(x * fw + 14.1, y * fw - 6.6, z * fw + 9.4) * 0.22;
    return this.nA.n3(x * f1 + wa - 17.5, y * f1 + wb + 63.3, z * f1 - wa * 0.6 - 28.5);
  }

  _sf(x, y, z) {
    const R = this.R, fw = R / 230, f1 = R / 640;
    const wa = this.nBn.n3(x * fw + 5.5, y * fw, z * fw) * 0.20;
    const wb = this.nBn.n3(x * fw, y * fw + 19.2, z * fw - 4.4) * 0.20;
    return this.nA.n3(x * f1 + wa + 40.5, y * f1 + wb - 12.3, z * f1 - wa * 0.6 + 5.5);
  }

  // ---- biome recipes ------------------------------------------------------------------------
  _forest(c, b, bi, pal, full) {
    this._base(c);
    const R = this.R, x = c.x, y = c.y, z = c.z, nA = this.nA.n3, nC = this.nC.n3;
    const L = c.L;
    let s = c.s;
    if (s < 26) {
      const fb1 = R / 8.5, fb2 = R / 2.7;
      const wob = nC(x * fb1 + 14.0, y * fb1 - 3.0, z * fb1 + 6.0) * 1.25 + nC(x * fb2 - 7.0, y * fb2 + 11.0, z * fb2) * 0.5;
      s = Math.max(0, s + wob * smoothstep(0.4, 3.0, s) * (1 - smoothstep(14, 26, s)));
    }
    const fs = R / 160;
    const w0 = 2.5 + 0.9 * nC(x * fs + 2.2, y * fs, z * fs - 7.7);
    let hb;
    // (the oil look's rivers: a pool is deeper than the brook, up to waist deep in its middle; c.pool from _riversOil)
    if (s < w0) { const t = s / w0; hb = -0.4 - (0.55 + (c.pool ? 0.7 * c.pool : 0)) * (1 - t * t); }
    else hb = -0.4 + 1.05 * smoothstep(w0, w0 + 4.0, s) + 0.55 * smoothstep(w0 + 3, w0 + 15, s);
    const rise = smoothstep(w0 + 2, 95, s);
    const f1 = R / 350, f2 = R / 98, f3 = R / 15.5, f4 = R / 3.4;
    const hill = Math.max(0, 0.5 + 0.55 * nA(x * f1 + 7.7, y * f1 + 1.1, z * f1 - 3.3));
    const mid = nA(x * f2 - 5.1, y * f2 + 8.8, z * f2 + 2.4);
    const sm = nC(x * f3, y * f3 + 4.2, z * f3) * 0.42 * smoothstep(w0 * 0.6, w0 + 6, s);
    const mi = nC(x * f4 + 1.7, y * f4, z * f4 + 9.9) * 0.085 * (0.3 + 0.7 * smoothstep(0, w0 + 2, s));
    const fr = R / 58;
    const rk = smoothstep(0.40, 0.60, nC(x * fr + 31.0, y * fr - 8.0, z * fr + 2.0)) * smoothstep(14, 42, s);
    let rockBump = 0;
    if (rk > 0) { const f5 = R / 6.8; rockBump = rk * (1.9 + 1.5 * Math.abs(nC(x * f5, y * f5, z * f5 + 13.0))); }
    b.h = L + hb + (hill * 24 + mid * 4.5) * rise + sm + mi + rockBump;
    // WHERE THE WATER STANDS. Was `L - 0.4`: the base level itself, so the water climbed every hill the
    // channel crossed (measured 2026-11-23 on Earth: 18.2 m of climb and 988 uphill steps in 10 km of one
    // channel). Now it is the drainage field's own standing level (world/drainage.js): DEAD LEVEL over a
    // filled basin, which is what makes a pond read as water, and a staircase of level reaches and lips
    // down a slope. Inside the channel the level is never below the bed, so the shallow run between two
    // pools stays wet and fast instead of going dry: that is the riffle, and it is why a reach reads as
    // deep at its foot and bright over stones at its head.
    if (this.drain) {
      const dr = this._drain(c);
      const pl = this.drain.poolLevel(dr.level, dr.fill, L);
      // the lift is taken off the channel's DEEPEST bed, and off L alone, not off the bed under this
      // point: a sheet laid over the local bed would have followed hb's own parabola and tilted up
      // toward each bank by half a metre, and the widened pools (c.pool) would have made it wander
      // along the course as well. Standing 0.25 m over the brook's deepest line means a riffle is a
      // narrow thread of water down the middle of a wider stony bed, which is what a low reach looks
      // like; a pool covers the whole channel and more.
      b.lq = pl + Math.max(0, L - 0.70 - pl) * (1 - smoothstep(w0, w0 + 2.5, s));
    } else b.lq = L - 0.4;
    // (THE WATER, ?rivers=tree: the level the rivers' own part gave in _base, which runs downhill all along a river and is the
    //  lake's level in a basin; NaN, and so nothing, unless that part is attached. world/rivers.js.)
    if (c.lvR === c.lvR) b.lq = c.lvR;
    // (THE WATER, ?lakes= ?ponds= ?puddles=: a basin's hills lowered under its lake, a pond carved, a hollow's puddle. It is
    //  handed the parts b.h was made of, so it can make b.h again, and may set b.lq, c.still, c.bank, c.cap. world/hydro.js.)
    if (this.hydro) { const H = this._hyd || (this._hyd = {}); H.L = L; H.hb = hb; H.hill = hill * 24 + mid * 4.5; H.rise = rise; H.sm = sm; H.mi = mi; H.rock = rockBump; H.s = s; H.w0 = w0; this.hydro.forest(this, c, b, H); }
    // (?runoff=1, the water group's lead: the water here is RAIN-ONLY -- all of its depth is the runoff's cap (world/rivers.js
    //  runnels and stream heads, hydro.js), so in the dry the bed is bare and wants the dry bed's colours: c.capOnly 1, else
    //  0, written every call; c.cap is 0 without the switch. For C's recipe, 24 Nov)
    c.capOnly = c.cap > 0 && c.cap >= b.lq - b.h ? 1 : 0;
    if (!full) return;
    const fg = R / 125, fp = R / 270, fv = R / 26;
    // (the oil look may open a wood: the biome's oil.glade = [from, to] in place of 0.24, 0.62: more and wider glades of
    // grass between the stands, as the owner's references of a forest from the air have)
    const gl = MODE.oil && bi.oil && bi.oil.glade ? bi.oil.glade : null;
    const gn = nA(x * fg + 61.0, y * fg + 3.0, z * fg - 17.0);
    let glade = smoothstep(gl ? gl[0] : 0.24, gl ? gl[1] : 0.62, gn);
    // (WHOLE GLADES, ?glades=1: from the air a glade that thinned over the whole width of the noise's step read as a wood
    // a little thinner, never as an opening -- "there are no glades", the look director's second audit at 150 m; the
    // references show "between the stands, glades of yellow-green grass". The same glades, about the middle of the old
    // step, but open WHOLE: no tree in them, the edge a short step ragged by a finer field.)
    const gWhole = GLADES && MODE.oil;
    // (THE LANDING KEEPS ITS WOOD, the look director: the first view is the one the owner knows best, so within about 120 m
    // of the landing the glades stay as they were, opening whole from 180 m. The landing is the look's own fixed spot where
    // it has one, else the found landing, once known.)
    let kS = 0;
    if (gWhole) {
      let sp = this._gladeSp || (this._gladeSp = (() => { const f = this.look.spawn; if (!f) return null; const k = 1 / Math.hypot(f[0], f[1], f[2]); return { x: f[0] * k, y: f[1] * k, z: f[2] * k }; })());
      if (!sp) {
        // (the landing found here once if no one has asked yet: the ground may be built before the game asks for it. The
        // search's own samples see the glades as they were, so it finds the landing it always found)
        if (!this._spawn && !this._gladeBusy) { this._gladeBusy = true; try { this.getSpawn(); } finally { this._gladeBusy = false; } }
        sp = this._gladeBusy ? null : this._spawn;
      }
      // (until the landing is known the glades are as they were: the landing search itself scores places by the glade, and
      // with whole glades it chose a spot 50 m away, SEEN; Earth has no fixed landing in its look)
      kS = sp ? smoothstep(120, 180, Math.hypot(x - sp.x, y - sp.y, z - sp.z) * R) : 0;
      const gm = 0.5 * ((gl ? gl[0] : 0.24) + (gl ? gl[1] : 0.62));
      const gw = smoothstep(gm - 0.035, gm + 0.035, gn + 0.06 * nC(x * fv * 0.6 + 9.0, y * fv * 0.6 - 5.0, z * fv * 0.6 + 2.0));
      glade += (gw - glade) * kS;
    }
    const pz = smoothstep(-0.12, 0.34, nA(x * fp - 23.0, y * fp + 41.0, z * fp + 9.0) + (b.h - L) * 0.018 - 0.1) * smoothstep(7, 30, s);
    const v1 = nC(x * fv - 3.0, y * fv, z * fv + 21.0);
    set3(b, pal.grassMid);
    mix3(b, pal.grassLight, clamp(glade * 0.8 + v1 * 0.4 + 0.1, 0, 1));
    mix3(b, pal.litter, clamp(pz * (1 - glade * 0.85) * (0.72 + v1 * 0.3), 0, 1));
    mix3(b, pal.moss, smoothstep(15, 4.5, s) * 0.55 * (1 - glade * 0.5));
    mix3(b, pal.mud, smoothstep(w0 + 1.0, w0 + 0.1, s) * 0.8);
    // (the oil look's rivers: a sand bar is pale sand, bare; c.bar from _riversOil)
    const bar = c.bar || 0;
    if (bar > 0) mix3(b, pal.sand || SAND_OIL, bar * 0.92);
    // (a RAIN-ONLY runnel's bed, ?runoff=1 (c.capOnly, E's flag): damp earth a step darker than the floor beside it, with
    // litter, not a river bed's under-water colours: in the dry the runnel read as a ghost of painted water, E's still on
    // design-water; the look director's wish, damp and a step darker. Under its rain the water hides it either way.)
    const capO = c.capOnly ? 1 : 0;
    if (capO) {
      const kb = smoothstep(w0 + 0.35, w0 - 0.5, s), lt = pal.litter;
      b.r += ((b.r + (lt[0] - b.r) * 0.35) * 0.80 - b.r) * kb; b.g += ((b.g + (lt[1] - b.g) * 0.35) * 0.78 - b.g) * kb; b.b += ((b.b + (lt[2] - b.b) * 0.35) * 0.76 - b.b) * kb;
    } else mix3(b, pal.bed, smoothstep(w0 + 0.35, w0 - 0.5, s));
    mix3(b, pal.rock, rk * 0.92);
    const bedm = smoothstep(w0 + 0.6, w0 - 0.3, s);
    b.dry = clamp(0.34 + 0.5 * rk + 0.3 * glade - bedm * 0.4, 0, 1);
    b.wet = clamp(0.18 + 0.5 * bedm, 0, 1);
    const open = smoothstep(w0 + 0.6, w0 + 3.6, s);
    // (the rivers of the tree's point bars: the trees stand back from the bar and 6 m beyond it, so their crowns do not hide
    //  it from the air -- F, 24 Nov; c.barZone, world/rivers.js, written every call there and read only when it is attached)
    const bz = this.rivers ? c.barZone || 0 : 0;
    // (and THE STANDS CLOSE UP outside the glades, the look director: trees gathered into stands overlap, so the wood lost a
    // sixth of its darks from the air though it lost few trees (under V 0.3, 51.5 to 45.1 per cent at 150 m); a share up to
    // 1.12 there, about count-neutral (the placer's and the far stand's keep both scale by it; 1.25 gave back the darks but a
    // fifth more far trees, the phone's largest cost: the look director chose 1.12), glades mode only, never by the landing)
    const tW = gWhole ? 0.82 + 0.18 * kS : 0.82, tS = gWhole ? 1 + 0.12 * kS : 1;
    b.trees = clamp((1 - tW * glade) * tS * (1 - rk) * open * (1 - Math.max(bar, bz)), 0, 1.25);
    b.canopy = clamp(b.trees * 1.05 + (1 - open) * 0.35, 0, 1);
    b.birch = clamp(0.74 - pz * 0.72 + 0.3 * (1 - smoothstep(6, 18, s)), 0.06, 1);
    // (the oil look may set a wood's mix of kinds: the biome's oil.tallMix. A number: the share of the first kind, everywhere.
    // A pair [a, d]: a on broadleaf ground, a - d on conifer ground, so the second kind stands in GROUPS among the first
    // and never as a whole stand: dark conifers among the autumn crowns, the owner's references of 2026-11-16)
    if (MODE.oil && bi.oil && bi.oil.tallMix != null) { const tm = bi.oil.tallMix; b.birch = typeof tm === 'number' ? tm : clamp(tm[0] - pz * tm[1], 0.04, 1.5); }
    b.under = clamp((0.45 + 0.55 * glade) * (1 - rk * 0.7) * smoothstep(w0 + 0.1, w0 + 1.2, s) * (1 - 0.85 * bar), 0, 1);
    b.rock = rk; b.s = s; b.glade = glade; b.aux = 0; b.strata = 0; b.lip = 0; b.snowK = 0;
    // far colour: the canopy seen from outside (pines cooler and darker), streams as pale lines
    const cz = clamp(b.trees * 1.15, 0, 1);
    const ca = pal.canopyA, cb = pal.canopyB, k = clamp(pz * 1.1, 0, 1), dv = 1 + v1 * 0.25;
    b.r2 = b.r + ((ca[0] + (cb[0] - ca[0]) * k) * dv - b.r) * cz;
    b.g2 = b.g + ((ca[1] + (cb[1] - ca[1]) * k) * dv - b.g) * cz;
    b.b2 = b.b + ((ca[2] + (cb[2] - ca[2]) * k) * dv - b.b) * cz;
    // (the oil look's rivers show from the air: drawn into the far colour as wide as the samples lie apart, patchgen.js
    // S.foot, and in the blue of water seen from above, where the default game's stream is a thin pale line)
    if (MODE.oil && this.look.oil && this.look.oil.rivers) {
      const sd0 = pal.sand || SAND_OIL;
      b.r2 += (sd0[0] - b.r2) * bar * 0.9; b.g2 += (sd0[1] - b.g2) * bar * 0.9; b.b2 += (sd0[2] - b.b2) * bar * 0.9;
      const wl = smoothstep(w0 + 1.2 + (this.foot || 0) * 0.8, w0 - 0.6, s) * 0.92;
      // (a rain-only runnel is not drawn as water from the air either: its line is the damp bed's own colour, ?runoff=1)
      if (capO) { b.r2 += (b.r - b.r2) * wl; b.g2 += (b.g - b.g2) * wl; b.b2 += (b.b - b.b2) * wl; }
      else { b.r2 += (0.42 - b.r2) * wl; b.g2 += (0.62 - b.g2) * wl; b.b2 += (0.86 - b.b2) * wl; }
    } else {
      const wl = smoothstep(w0 + 1.2, w0 - 0.6, s);
      b.r2 += (0.80 - b.r2) * wl; b.g2 += (0.87 - b.g2) * wl; b.b2 += (0.93 - b.b2) * wl;
    }
  }

  // Impact craters, scattered on a grid of cells laid over each face of the cube-sphere (one
  // crater a cell, most cells; anywhere in its cell, so nothing lines up). Returns a height
  // offset: a bowl with a flat floor and a steep inner wall, a raised rim, a gentle apron.
  _craters(x, y, z, cell, depth, rimH, keep) {
    dirToFace(x, y, z, _cf);
    const n = Math.max(2, Math.round(this.R * 1.5708 / cell));
    const fu = (_cf.u + 1) * 0.5 * n, fv = (_cf.v + 1) * 0.5 * n;
    const bx = Math.floor(fu - 0.5), by = Math.floor(fv - 0.5);     // the 2 x 2 cells whose craters can reach this point
    const sd = (this.seed ^ Math.imul(cell | 0, 7919)) | 0, f = _cf.face;
    const kp = keep == null ? 0.72 : keep;
    let out = 0, wob = 2;
    this._rim = 0;                                                   // how nearly this point sits on a rim crest (read by the caller)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const ix = bx + i, iy = by + j;
      if (ix < 0 || iy < 0 || ix >= n || iy >= n) continue;
      const h4 = hash3i(ix, iy, f, sd);
      if (h4 > kp) continue;
      const rr = 0.12 + 0.17 * (h4 / kp), reach = rr * 1.75;
      let cx = ix + hash3i(ix, iy, f + 7, sd), cy = iy + hash3i(ix, iy, f + 13, sd);
      cx = cx < reach ? reach : cx > n - reach ? n - reach : cx;     // whole craters only: none cut by the edge of a face
      cy = cy < reach ? reach : cy > n - reach ? n - reach : cy;
      const dx = fu - cx, dy = fv - cy;
      let d = Math.sqrt(dx * dx + dy * dy) / rr;
      if (d > 1.75) continue;
      if (wob === 2) wob = this.nC.n3(x * this.R / (cell * 0.16) + 3.0, y * this.R / (cell * 0.16), z * this.R / (cell * 0.16) - 5.0) * 0.09;
      d *= 1 + wob;                                                  // a lumpy outline, never a circle
      const bowl = d < 1 ? -(1 - Math.pow(d, 2.6)) : 0;
      // (the crest is rounded on both sides: a rim one can stand on)
      const rim = d < 1 ? Math.exp(-(1 - d) * (1 - d) / 0.012) : Math.exp(-Math.pow((d - 1) * 3.0, 1.6)) * (1 - smoothstep(1.45, 1.75, d));
      out += (bowl * depth + rim * rimH) * (rr / 0.29);
      if (rr > 0.2 && d > 0.9 && d < 1.12 && rim > this._rim) this._rim = rim;
    }
    return out;
  }

  // Small tables of rock standing alone (sea stacks, islets of a sky-archipelago): one per
  // cell of a 3D grid. Returns 0..1: a flat top with a cliff all round, scaled per stack.
  _stacks(X, Y, Z, cell, keep, tiers) {
    const px = X / cell, py = Y / cell, pz = Z / cell;
    const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz), sd = this.seed | 0;
    const h4 = hash3i(ix, iy, iz, sd ^ 911);
    if (h4 > keep) return 0;
    const cx = ix + 0.28 + 0.44 * hash3i(ix, iy, iz, sd ^ 5), cy = iy + 0.28 + 0.44 * hash3i(ix, iy, iz, sd ^ 71), cz = iz + 0.28 + 0.44 * hash3i(ix, iy, iz, sd ^ 173);
    const rr = 0.10 + 0.16 * hash3i(ix, iy, iz, sd ^ 37);
    const dx = px - cx, dy = py - cy, dz = pz - cz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / rr;
    if (d > 1.25) return 0;
    // a lumpy outline, never a circle
    const wob = this.nC.n3(X / (cell * 0.11) + 3.0, Y / (cell * 0.11), Z / (cell * 0.11) - 5.0) * 0.16;
    // (PAINTER 12: a crown a little rounded and a skirt of fallen rock at the foot: a stack stood as a table with sheer
    // sides, and in a gale under a dark sky it read as a black slab with ruled vertical edges)
    const skirt = (1 - smoothstep(0.86, 1.22, d + wob * 0.5)) * 0.20;
    if (!tiers) {
      const body = (1 - smoothstep(0.68, 0.97, d + wob)) * (0.90 + 0.10 * (1 - Math.min(1, d * d)));
      return Math.max(body, skirt) * (0.45 + 0.55 * (h4 / keep));
    }
    // (PAINTER 13, sea stacks: steps, each narrower than the one under it with its own ragged rim, the crown off the middle,
    // a ledge between each and the next, the crown's top broken into knuckles. One body with a rounded crown stood in
    // Neptune's gale as a single smooth block with flat sides. Faces for the shade: _stF)
    const g1 = hash3i(ix, iy, iz, sd ^ 401), g2 = hash3i(ix, iy, iz, sd ^ 503), g3 = hash3i(ix, iy, iz, sd ^ 617);
    const ox = (g1 - 0.5) * 0.26, oy = (g2 - 0.5) * 0.26, oz = (g3 - 0.5) * 0.26;
    const ex = dx / rr - ox, ey = dy / rr - oy, ez = dz / rr - oz, dc = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const c2 = cell * 0.09, c3 = cell * 0.07, c4 = cell * 0.065;
    const w2 = this.nC.n3(X / c2 + 11.0, Y / c2, Z / c2 - 6.0) * 0.13, w3 = this.nC.n3(X / c3 - 4.0, Y / c3 + 8.0, Z / c3) * 0.13;
    // (four steps, PAINTER 13 second try: a low ledge at the foot, a lower and an upper drum each a little narrower, a
    // crown off the middle: a tall stack with stepped sides; three steps spread over the radius made a rounded haystack)
    // (each step a fifth of the radius in from the one below: a ledge two or three metres wide reads from the shore, a
    // metre-wide one was lost in the terrain's cells and the stack stood as one wall again)
    const e1 = 1 - smoothstep(0.92, 0.99, d + wob);
    const e2 = 1 - smoothstep(0.84, 0.93, d * 0.7 + dc * 0.3 + w2);
    const e3 = 1 - smoothstep(0.62, 0.73, d * 0.4 + dc * 0.6 + w3);
    const e4 = 1 - smoothstep(0.40, 0.53, dc + w2 * 0.6 - w3 * 0.4);
    const f1 = 0.14 + 0.08 * g2, f2 = 0.44 + 0.10 * g3, f3 = 0.76 + 0.08 * g1;   // the ledges' heights, a stack's own
    const knuck = 0.92 + 0.12 * this.nC.n3(X / c4 + 2.0, Y / c4 - 1.0, Z / c4 + 7.0);   // the crown's top, broken
    // (each tread falls a little toward its edge: ledges, not shelves)
    const body = e1 * (f1 - 0.04 * d) + e1 * e2 * (f2 - f1 - 0.03 * d) + e2 * e3 * (f3 - f2 - 0.03 * dc) + e3 * e4 * (knuck - f3);
    this._stF = clamp(Math.max(e2 * (1 - e2), e3 * (1 - e3), e4 * (1 - e4), e1 * (1 - e1)) * 4, 0, 1);
    // (PAINTER 14: the treads of the ledges, where rain and spray dry first: laid lighter, so a stack keeps its steps in values
    // under a storm's key, when its drums and faces run together)
    this._stT = clamp(e1 * (1 - e2) + e2 * (1 - e3) + e3 * (1 - e4) - this._stF * 0.9, 0, 1);
    return Math.max(body, skirt) * (0.45 + 0.55 * (h4 / keep));
  }

  // The coast's open reach (looks `t.open: { a, b, r: [r0, r1], depth }`): the distance (m) from the point to the
  // great circle segment a-b (its nearest point projected back onto the sphere), and the sea floor pressed down to
  // about `depth` m within r0 of it, eased back to the land's own height by r1. Where the land was already deeper
  // nothing changes. The floor is not level (a broad swell of the bed), so the reach shoals and deepens as a sea does.
  _open(x, y, z, hh, o) {
    const a = o.a, b = o.b, R = this.R;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
    let t = ((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bb || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    let qx = a[0] + bx * t, qy = a[1] + by * t, qz = a[2] + bz * t; const ql = 1 / Math.hypot(qx, qy, qz); qx *= ql; qy *= ql; qz *= ql;
    const d = Math.sqrt(Math.max(0, 2 - 2 * (x * qx + y * qy + z * qz))) * R;
    if (d >= o.r[1]) return hh;
    const m = 1 - smoothstep(o.r[0], o.r[1], d);
    const fl = -o.depth * (1 + 0.22 * this.nA.n3(x * R / 420 + 3.0, y * R / 420 - 8.0, z * R / 420 + 1.0));
    return hh > fl ? hh + (fl - hh) * m : hh;
  }

  _generic(c, b, bi, pal, full, bidx) {
    const R = this.R, x = c.x, y = c.y, z = c.z, A = this.nA, C = this.nC;
    const X = x * R, Y = y * R, Z = z * R;
    const T = bi.t || NOT, k = bi.terrain;
    let h = 0, t = 0.5, dry = 0.4, wet = 0.2, lq = NOLQ, grow = 1, bed = 0;
    let shade = 0, snow = 0, veil = 0, lip = 0, meadow = 1, ember = 0, char = 0, crk = 0, crown = 0;
    if (k === 'alpine') {
      // meadows fill the valley floors; the peaks stand up sharply behind them
      const wl = T.wl || 1000, amp = T.amp || 480;
      const rd = A.ridged(X / wl + 4.0, Y / wl, Z / wl - 2.0, 4, 2.1, 0.5);
      const up = smoothstep(0.14, 0.60, rd);
      const pk = 0.42 + 0.58 * smoothstep(-0.35, 0.45, A.n3(X / (wl * 1.6) + 9.0, Y / (wl * 1.6), Z / (wl * 1.6) + 3.0));
      const crag = A.ridged(X / (wl * 0.19) + 2.0, Y / (wl * 0.19) - 6.0, Z / (wl * 0.19), 2, 2.0, 0.5);
      const m = A.n3(X / 260, Y / 260 + 7.0, Z / 260);
      const rise = Math.pow(up, 1.7) * (0.30 + 0.70 * rd) * pk;
      h = 42 + m * 7 * (1 - up) + rise * amp + (crag - 0.4) * amp * 0.10 * up + C.n3(X / 22, Y / 22, Z / 22) * 0.7 * (0.4 + up) + C.n3(X / 5, Y / 5, Z / 5) * 0.08;
      // (PAINTER 12: on the flanks, above the meadow floors, rock teeth and drifts of 2 to 4 m along the small ridges,
      // so a near slope's crest is broken against the sky: under fresh snow it stood as one ruled diagonal)
      const flank = smoothstep(0.25, 0.50, up);
      if (flank > 0) { const tooth = A.ridged(X / 13 + 5.0, Y / 13 - 3.0, Z / 13 + 1.0, 2, 2.1, 0.5); h += flank * Math.max(0, tooth - 0.60) * 8.0; }
      t = clamp(up * 0.55 + rise * 0.6, 0, 1); dry = 0.3 + 0.5 * t; wet = 0.15;
      grow = (1 - smoothstep(95, 170, h)) * smoothstep(0.05, 0.3, up);
      meadow = 1 - smoothstep(0.25, 0.6, up);
      const sl = T.snow || 190;
      snow = smoothstep(sl, sl + 60, h + (crag - 0.5) * 90 + C.n3(X / 60, Y / 60, Z / 60) * 30);
      shade = up * (1 - snow) * 0.18;
      // (THE WATER, ?mount=1: the mountain stream nearest the point -- its gully cut into the slope, its bed, its water's level
      //  -- and a tarn's still water; nothing unless that part is attached. world/mountain.js.)
      if (this.mount) { h = this.mount.alpine(this, c, h, T); if (c.lqA === c.lqA) lq = c.lqA; bed = Math.max(bed, c.bedA); grow *= c.growA; meadow *= 1 - c.bedA; wet = Math.max(wet, c.wetA); }
    } else if (k === 'coast') {
      const f = R / 780;
      const n = A.fbm(x * f - 9.0, y * f + 2.0, z * f + 14.0, 4, 2.0, 0.5);
      let hh = n * 70 - 9;
      // (`t.open`: open water laid over the coast, a reach of sea along a line from a to b (unit directions) r[0] m
      // either side, its floor `depth` m down, shoaling to the land over r[0]..r[1]: a storm coast that faces kilometres
      // of open sea toward the storm wind, the surf raised over real fetch, COORDINATOR ruling 2026-11-12)
      if (T.open) hh = this._open(x, y, z, hh, T.open);
      const cl = T.cliff || 44;
      let face = 0;
      if (hh > 0.9) {
        // (the cliff in profile, PAINTER 12: a skirt of talus, the face, a ledge across it in places, and a rounded
        // shoulder; a narrow headland's top falls toward its tip. It was one step 3.3 m of the land's rise wide: a wall
        // a few metres across in plan with a level lip, so a headland ended in a ruled vertical edge, and seen from
        // afar the terrain's cells combed the face into even vertical stripes)
        // (PAINTER 13: the face is one even ramp with a ledge, not two steep lifts with a flat between them, and no lip
        // is taken off a narrow headland: the two lifts and the 0.78 lip left land that rose only 2 to 4 m before its
        // cliff on the ledge, up to 25 m lower than before PAINTER 12 (Earth's easel view lost its near hill). An even
        // ramp gets as high as the old single step over the same land at a gentler steepest slope, and the 17 m wobble
        // of the cliff line is halved: that wobble against the narrow face is what combed it into gullies (stripes).
        // Measured round Earth's easel view: old - new height p90 21 -> 4.6 m, max 25 -> 11 m; gully index (|d2h/dt2|
        // along the contour on faces) 1.57 before PAINTER 12, 0.96 after, 0.89 now)
        const q = hh + C.n3(x * R / 60, y * R / 60 + 5.0, z * R / 60) * 2.5 + C.n3(X / 17, Y / 17, Z / 17 - 4.0) * 0.3;
        const tq = clamp((q - 0.9) / 4.4, 0, 1);
        const ledge = smoothstep(-0.1, 0.35, C.n3(X / 70 + 9.0, Y / 70, Z / 70 - 2.0));
        const tal = smoothstep(0.0, 0.14, tq), u = clamp((tq - 0.05) / 0.65, 0, 1);
        // (the ledge: the ramp eases over a band near mid-face, the slope it lost spread over the rest (8 % steeper there))
        const lc = 0.14 * ledge, lm = 0.45 + 0.08 * C.n3(X / 90 - 3.0, Y / 90 + 6.0, Z / 90);
        const ramp = u * (1 + lc) - lc * smoothstep(lm - 0.12, lm + 0.12, u);
        const cu = tal * 0.07 + 0.85 * ramp + 0.08 * smoothstep(0.64, 1.0, tq);
        face = clamp(Math.min(u, 1 - u) * 5 + tal * (1 - tal) * 1.2, 0, 1);
        // (crags: knuckles and notches of a few metres laid on the face itself, never on the beach or the top, so a
        // headland's end seen from the sea is a broken edge; PHYSICS' float strips showed it ruler-straight)
        const crag = C.n3(X / 23 + 6.0, Y / 23 - 2.0, Z / 23 + 4.0) * 0.6 + C.n3(X / 10.5 - 3.0, Y / 10.5 + 9.0, Z / 10.5) * 0.4;
        // (and the cliff rises out of the shore, never off it: where the wobble was high at the waterline the land stepped
        // up 10 to 20 m within a metre, a vertical step the terrain's cells combed into stripes and that stood as a ruled
        // edge seen from the sea; the rise is let in over the first 2 m of the land's own height. Where the wobble is low
        // the beach is kept: the cliff starts behind it, where q passes the shore)
        const gate = smoothstep(0.9, 2.9, hh);
        hh += (cu * cl + cl * 0.09 * crag * Math.sin(Math.PI * u)) * gate + C.n3(x * R / 40, y * R / 40, z * R / 40) * 3.0 * smoothstep(6, 20, hh);
      } else if (hh > -30 && hh < -1.5) {
        // stacks: stumps of the old cliff left standing in the shallows
        this._stF = 0; this._stT = 0;
        const st = this._stacks(X, Y, Z, T.stackCell || 95, T.stacks == null ? 0.45 : T.stacks, true);
        if (st > 0) { const near = smoothstep(-30, -16, hh) * (1 - smoothstep(-6, -1.5, hh)); hh += st * near * (cl * 0.9 - hh); face = Math.max(face, this._stF * near); crown = st * near; }
      }
      // (THE WATER, ?falls= ?fjord=: a river's mouth cut through the shelf to the cliff's lip, a fjord drowned up a river's last
      //  reach. It sets c.lqC, the level of river water standing in that cut, NaN where there is none. world/hydro.js.)
      let lqC = NaN;
      if (this.hydro) { hh = this.hydro.coast(this, c, hh, T); lqC = c.lqC; }
      h = hh + C.n3(x * R / 9, y * R / 9 + 2.0, z * R / 9) * 0.25 + (C.n3(x * R / 37 + 4.0, y * R / 37, z * R / 37) * 2.6 + C.n3(x * R / 11 - 2.0, y * R / 11, z * R / 11 + 6.0) * 0.9 + C.n3(x * R / 3.7 + 8.0, y * R / 3.7, z * R / 3.7) * 0.4) * (1 - smoothstep(3, 16, Math.abs(hh)));
      t = clamp((h + 2) / 34, 0, 1); dry = 0.25 + 0.5 * t; wet = h < 1 ? 0.6 : 0.2;
      lq = this.sea == null ? 0 : this.sea;
      if (lqC === lqC) lq = lqC;
      grow = bi.tallWet ? (1 - smoothstep(-14, -3, h)) * smoothstep(-34, -20, h) * 1.0 + smoothstep(-3, 0, h) * 0 : smoothstep(cl * 0.7, cl * 0.9, h);
      meadow = smoothstep(cl * 0.5, cl * 0.8, h);
      bed = 1 - smoothstep(-0.5, 2.5, h);
      shade = face * 0.12;
      // (a stack in values, PAINTER 13: its foot dark where the sea wets it, its drums laid heavier and lighter in drifts,
      // its crown dry and pale; one even wash read as a single smooth block)
      if (crown > 0) {
        const stk = crown;
        shade += stk * (0.34 * (1 - smoothstep(1.5, 9, h)) + 0.14 * Math.max(0, C.n3(X / 7.3 + 2.0, Y / 7.3 + 3.0, Z / 7.3)));
        crown = stk * smoothstep(cl * 0.35, cl * 0.75, h) * (0.40 + 0.16 * C.n3(X / 5.1, Y / 5.1 - 4.0, Z / 5.1 + 1.0));
        crown = Math.max(crown, stk * this._stT * smoothstep(3, 8, h) * 0.5);
      }
    } else if (k === 'canyon') {
      // a plateau cut by a wandering network of gorges: flat dry floor, walls in steps, benches
      const wl = T.wl || 620, amp = T.amp || 190;
      const wa = C.n3(X / 190 + 3.0, Y / 190, Z / 190) * 0.20, wb = C.n3(X / 190, Y / 190 + 9.0, Z / 190 - 4.0) * 0.20;
      const cut = Math.abs(A.n3(X / wl - 3.0 + wa, Y / wl + wb, Z / wl + 9.0 - wa));
      const fw = (T.floor || 0.05) * (1 + 0.5 * A.n3(X / 330 + 7.0, Y / 330, Z / 330));
      const rag = C.n3(X / 47, Y / 47 + 2.0, Z / 47) * 0.05 + C.n3(X / 13, Y / 13, Z / 13 + 5.0) * 0.012;
      const tw = clamp((cut - fw) / (T.wall || 0.19) + rag, 0, 1.3);
      const ns = T.steps || 3;
      const q = Math.min(tw, 0.9999) * ns, fl = Math.floor(q), fr = q - fl;
      const riser = smoothstep(0.10, 0.50, fr) * 0.88 + smoothstep(0.42, 0.80, fr) * 0.12;
      const prof = (fl + riser) / ns;
      const D = amp * (0.78 + 0.22 * A.n3(X / 900 + 1.0, Y / 900, Z / 900));
      const top = smoothstep(1.0, 1.25, tw);
      const pn = A.fbm(X / 420 + 11.0, Y / 420, Z / 420 - 6.0, 3, 2.0, 0.5);
      const bu = smoothstep(0.30, 0.335, pn + rag * 0.4) * top;        // a butte left standing on the plateau
      h = 24 + D * prof + (pn * 9 + bu * D * 0.30) * top + C.n3(X / 30, Y / 30, Z / 30) * 1.2 * (0.25 + 0.75 * prof) + C.n3(X / 5, Y / 5, Z / 5) * 0.10;
      const face = Math.max(riser * (1 - riser), bu * (1 - bu)) * 4;
      t = clamp(0.08 + smoothstep(0.0, 0.25, tw) * 0.42 + prof * 0.22 + top * 0.2 + bu * 0.1, 0, 1); dry = 0.6; wet = 0.1;
      grow = 1 - clamp(face * 1.6, 0, 1);
      shade = face * 0.14;
      bed = (1 - smoothstep(0.0, 0.12, tw)) * 0.8;
      meadow = 1 - clamp(face * 2, 0, 1);
    } else if (k === 'mesa') {
      // flat-topped tables with cliffs all round and a skirt of talus, standing on a plain
      const wl = T.wl || 520, amp = T.amp || 300;
      const n = A.fbm(X / wl + 21.0, Y / wl - 5.0, Z / wl, 3, 2.0, 0.5);
      const rag = C.n3(X / 52, Y / 52, Z / 52 + 3.0) * 0.035 + C.n3(X / 15, Y / 15 + 7.0, Z / 15) * 0.010;
      const thr = T.thr == null ? 0.06 : T.thr;
      const m1 = smoothstep(thr, thr + 0.035, n + rag) * 0.88 + smoothstep(thr + 0.025, thr + 0.11, n + rag) * 0.12;
      const m2 = smoothstep(thr + 0.20, thr + 0.23, n + rag * 0.8);
      const apron = smoothstep(thr - 0.16, thr, n + rag);
      h = 26 + apron * apron * amp * 0.10 + m1 * amp * 0.62 + m2 * amp * 0.28
        + A.n3(X / 900, Y / 900 + 4.0, Z / 900) * 14 + C.n3(X / 34, Y / 34, Z / 34) * 1.3 * (0.4 + m1) + C.n3(X / 6, Y / 6, Z / 6) * 0.10;
      const face = Math.max(m1 * (1 - m1), m2 * (1 - m2)) * 4;
      t = clamp(0.12 + apron * 0.2 + m1 * 0.4 + m2 * 0.28, 0, 1); dry = 0.6; wet = 0.1;
      grow = 1 - clamp(face * 1.6, 0, 1);
      shade = face * 0.10;
      meadow = 1 - clamp(face * 2, 0, 1);
    } else if (k === 'terraced') {
      // broad level treads, each ending in a cliff down to the next
      const wl = T.wl || 820, amp = T.amp || 110, steps = T.steps || 7;
      const n = A.fbm(X / wl + 21.0, Y / wl - 5.0, Z / wl, 3, 2.0, 0.5) * 0.5 + 0.5;
      const rag = (C.n3(X / 44, Y / 44 + 1.0, Z / 44) * 0.11 + C.n3(X / 12, Y / 12, Z / 12 - 3.0) * 0.03) * (T.rag == null ? 1 : T.rag);
      const q = clamp(n, 0, 0.9999) * steps + rag, fl = Math.floor(q), fr = q - fl;
      const r0 = T.riser ? T.riser[0] : 0.76, r1 = T.riser ? T.riser[1] : 0.92;
      const riser = smoothstep(r0, r1, fr) * 0.90 + smoothstep(r1 - 0.02, Math.min(0.995, r1 + 0.06), fr) * 0.10;
      h = 30 + (fl + riser) / steps * amp + C.n3(X / 30, Y / 30, Z / 30) * 1.0 + C.n3(X / 5, Y / 5, Z / 5) * 0.10;
      const face = riser * (1 - riser) * 4;
      t = clamp((fl + riser) / steps * 0.85 + face * 0.15, 0, 1); dry = 0.6; wet = 0.1;
      grow = 1 - clamp(face * 1.8 + smoothstep(r0 - 0.04, r0, fr) * (1 - riser), 0, 1);
      meadow = 1 - clamp(face * 2, 0, 1);
      shade = face * 0.12 + (T.under || 0) * smoothstep(0.55, 0.80, riser) * (1 - smoothstep(0.93, 1.0, riser));   // a dark recess under the lip
      lip = smoothstep(r1 - 0.035, r1 - 0.01, fr) * (1 - smoothstep(r1 + 0.01, r1 + 0.03, fr));
      if (T.pools) {
        // a pool on every tread, held behind a raised rim at the tread's outer edge
        const lev = fl + (fr >= r1 ? 1 : 0);
        const rim = smoothstep(r1 - 0.06, r1, fr) * (1 - smoothstep(r1 + 0.02, r1 + 0.08, fr));
        const pool = smoothstep(-0.20, 0.10, C.n3(X / 58 + 3.0, Y / 58 - 7.0, Z / 58)) * (fr >= r1 ? smoothstep(r1 + 0.05, r1 + 0.10, fr) : 1 - smoothstep(r0 - 0.03, r0 + 0.02, fr));
        h += rim * 0.9 - pool * 1.9;
        lq = 30 + (lev / steps) * amp + 0.30;
        bed = pool; wet = 0.2 + 0.4 * pool;
        grow *= 1 - pool;
      }
    } else if (k === 'wall') {
      // one great escarpment: lowland, a skirt of talus, the wall in two lifts, the upland
      const wl = T.wl || 1500, amp = T.amp || 520;
      const n = A.fbm(X / wl - 6.0, Y / wl + 1.0, Z / wl, 3, 2.0, 0.5);
      const fold = A.ridged(X / 85 + 2.0, Y / 85, Z / 85 - 7.0, 2, 2.0, 0.5) * 0.05 + C.n3(X / 30, Y / 30, Z / 30) * 0.012;
      const e = n + fold - (T.thr || 0);
      const w1 = smoothstep(0.0, 0.07, e), w2 = smoothstep(0.19, 0.24, e), apron = smoothstep(-0.15, 0.0, e);
      h = 30 + apron * apron * amp * 0.09 + w1 * amp * 0.64 + w2 * amp * 0.20
        + A.n3(X / 700, Y / 700 + 3.0, Z / 700) * 12 + C.n3(X / 30, Y / 30, Z / 30) * 1.4 * (0.4 + w1) + C.n3(X / 5, Y / 5, Z / 5) * 0.10;
      const face = Math.max(w1 * (1 - w1), w2 * (1 - w2)) * 4;
      t = clamp(0.08 + apron * 0.22 + face * 0.30 + w1 * 0.25 + w2 * 0.25, 0, 1); dry = 0.6; wet = 0.12;
      grow = (1 - clamp(face * 1.8, 0, 1)) * (1 - w1 * 0.6);
      meadow = 1 - clamp(face * 2, 0, 1);
      shade = face * 0.10;
    } else if (k === 'spires') {
      // wind-carved fins: rows of narrow blades standing along the wind, notched into spires
      const wl = T.wl || 46, amp = T.amp || 12;
      const ax = T.axis || [0.62, 0.30, -0.72];
      const warp = A.n3(X / 170 + 2.0, Y / 170, Z / 170) * 0.9 + C.n3(X / 40, Y / 40, Z / 40) * 0.12;
      const u = (X * ax[0] + Y * ax[1] + Z * ax[2]) / wl + warp;
      const cu = Math.abs(u - Math.floor(u) - 0.5) * 2;
      const env = smoothstep(-0.20, 0.30, A.n3(X / 150 + 7.0, Y / 150, Z / 150 - 3.0));
      const fin = Math.pow(Math.max(0, 1 - cu / (T.fin || 0.55)), 1.6);
      const sp = 0.5 + 0.5 * C.n3(X / 17 + 1.0, Y / 17, Z / 17);
      const hgt = fin * env * (0.30 + 0.70 * sp * sp * 1.6);
      h = 22 + A.n3(X / 800, Y / 800, Z / 800 + 5.0) * 16 + amp * Math.min(1.15, hgt) + C.n3(X / 9, Y / 9, Z / 9) * 0.25;
      t = clamp(0.15 + hgt * 0.8, 0, 1); dry = 0.5; wet = 0.15;
      grow = 0.25 + 0.75 * smoothstep(0.05, 0.45, hgt);      // the spires stand along the scoured ridges
      meadow = 1 - smoothstep(0.1, 0.4, hgt);
      shade = smoothstep(0.1, 0.5, hgt) * 0.22;
    } else if (k === 'wetland') {
      this._base(c);
      let m = A.fbm(x * R / 46 + 3.0, y * R / 46, z * R / 46 - 6.0, 3, 2.1, 0.5);
      // (THE MERES, ?meres=1, the oil look: from a mile the wetland was a lace of pale pools, 39 per cent of it in pools of
      // 20 to 50 m on this 46 m noise, painted into the far colour, SEEN by the look director and me (farview 5a37b52).
      // A field of about 300 m now carries the water and the 46 m noise only rags its edges and leaves a few small
      // pools: the same share of water (0.392 both ways over 30,000 points, MEASURED), the meres' length-weighted
      // median 264 m across (was 48), the longest about 1.1 km. The levels are as they were; a mere is up to 1.3 m deep)
      // (AND THE MARSH KEPT ON FOOT, the look director after the first pair: with all the water in meres the bank became a
      // lake shore, the willows under water. A fifth of the water stays as the old small reed pools among the land (the
      // old noise, its level lowered), the rest in meres: 0.392 in all, 0.078 of the land in small pools outside the
      // meres, MEASURED over the same 30,000 points)
      if (MERES && MODE.oil) m = Math.min(0.9 * A.fbm(X / 300 + 11.0, Y / 300 - 4.0, Z / 300 + 7.0, 2, 2.0, 0.5) + 0.2 * m + 0.0373, m + 0.1638);
      h = c.L * 0.1 + 1.1 + m * 1.9 + C.n3(x * R / 6, y * R / 6, z * R / 6) * 0.07;
      lq = c.L * 0.1 + 1.0;
      t = clamp(0.5 + m * 0.8, 0, 1); dry = 0.15; wet = 0.6;
      bed = 1 - smoothstep(lq - 0.2, lq + 0.5, h);
    } else if (k === 'dunes') {
      // transverse dunes: long sinuous crests across the wind, each a long back and a short
      // steep slip face; smaller dunes ride the big ones
      const wl = T.wl || 150, amp = T.amp || 13;
      const ax = T.axis || [0.36, 0.48, 0.80];
      const warp = A.n3(X / (wl * 2.6) + 4.0, Y / (wl * 2.6), Z / (wl * 2.6) - 1.0) * 0.55 + C.n3(X / (wl * 0.7), Y / (wl * 0.7) + 2.0, Z / (wl * 0.7)) * 0.10;
      const u = (X * ax[0] + Y * ax[1] + Z * ax[2]) / wl + warp;
      const sp = T.slip || 0.26;
      // one dune across its wavelength: 0 at the toe, 1 at the crest; lee = on the slip face
      let fu = u - Math.floor(u), p, lee = 0;
      if (fu < 1 - sp) { const s1 = fu / (1 - sp); p = s1 * s1 * (3 - 2 * s1) * 0.4 + s1 * 0.6; }
      else { const s2 = (fu - (1 - sp)) / sp; p = Math.pow(1 - s2, 1.6); lee = smoothstep(0.0, 0.05, s2) * (1 - smoothstep(0.7, 1.0, s2)); }
      // the dunes that ride it: a third of the size, the same wind
      const um = u * 2.9 + C.n3(X / (wl * 0.9) + 6.0, Y / (wl * 0.9), Z / (wl * 0.9)) * 0.9 + C.n3(X / (wl * 0.22), Y / (wl * 0.22) + 3.0, Z / (wl * 0.22)) * 0.16;
      let fm = um - Math.floor(um), pm, leem = 0;
      if (fm < 1 - sp) { const s1 = fm / (1 - sp); pm = s1 * s1 * (3 - 2 * s1) * 0.4 + s1 * 0.6; }
      else { const s2 = (fm - (1 - sp)) / sp; pm = Math.pow(1 - s2, 1.6); leem = smoothstep(0.0, 0.07, s2) * (1 - smoothstep(0.65, 1.0, s2)); }
      const am = 0.35 + 0.65 * smoothstep(-0.45, 0.35, A.n3(X / (wl * 3.1) + 9.0, Y / (wl * 3.1), Z / (wl * 3.1) + 2.0));
      const am2 = smoothstep(-0.25, 0.35, C.n3(X / (wl * 0.8) + 2.0, Y / (wl * 0.8) + 5.0, Z / (wl * 0.8)) + 0.25);
      const swell = A.n3(X / 700, Y / 700, Z / 700);
      const km = (T.ride == null ? 0.42 : T.ride) * am2 * (1 - lee) * (1 - smoothstep(0.45, 0.85, p));   // on the long backs only: the crest stays one clean line
      h = 24 + swell * (T.swell || 30) + amp * am * (0.75 + 0.5 * swell) * p + amp * km * pm + C.n3(X / 8, Y / 8, Z / 8) * 0.10;
      t = clamp(0.2 + 0.5 * p * am + 0.3 * pm * am2, 0, 1); dry = 0.16; wet = 0.25;
      shade = Math.max(lee * (0.35 + 0.65 * am), leem * am2 * 0.8) * (T.lee == null ? 0.5 : T.lee);
      lip = am > 0.75 && fu > 1 - sp - 0.035 && fu < 1 - sp + 0.004 ? 1 : 0;      // on the crest of a full-grown dune
      meadow = 1 - Math.max(lee, leem);
    } else if (k === 'ridged') {
      const wl = T.wl || 900, amp = T.amp || 260, f = R / wl;
      const rd = A.ridged(x * f - 6.0, y * f + 1.0, z * f, 4, 2.1, 0.5);
      // buttresses and gullies break the big faces
      h = 20 + rd * amp + A.ridged(x * f * 5.3 + 2.0, y * f * 5.3, z * f * 5.3 - 7.0, 2, 2.0, 0.5) * amp * 0.13 + C.n3(x * R / 25, y * R / 25, z * R / 25) * 1.6;
      t = rd; dry = 0.6; wet = 0.12;
      grow = 1 - smoothstep(0.35, 0.6, rd);
      meadow = grow;
    } else if (k === 'crater' || k === 'basin') {
      const big = this._craters(x, y, z, k === 'crater' ? (T.cell || 400) : 520, k === 'crater' ? 58 : 12, k === 'crater' ? 20 : 6, k === 'crater' ? 0.9 : 0.72);
      lip = this._rim;                                               // the rim of a large crater: where the easel goes
      const sml = this._craters(x, y, z, k === 'crater' ? 150 : 190, k === 'crater' ? 13 : 5, k === 'crater' ? 4.5 : 2.5);
      const tiny = this._craters(x, y, z, 47, k === 'crater' ? 3.4 : 1.6, k === 'crater' ? 1.3 : 0.7, 0.5);
      const cr = big + sml + tiny;
      h = 44 + cr + A.n3(x * R / 1300, y * R / 1300, z * R / 1300) * 26 + C.n3(x * R / 14, y * R / 14, z * R / 14) * 0.4;
      t = clamp(0.55 + cr * 0.035, 0, 1); dry = 0.55; wet = 0.12;
      grow = cr < -2 ? 0.2 : 1;
      // frost gathers where the sun never reaches: the floors of the bowls
      if (T.frost) snow = T.frost * (0.10 + 0.90 * smoothstep(-1.5, -12, cr)) * (0.7 + 0.3 * C.n3(X / 40, Y / 40, Z / 40));
      shade = smoothstep(1.0, 6.0, cr) * 0.25 + smoothstep(-3, -20, cr) * (T.frost ? 0 : 0.2);
    } else if (k === 'islands') {
      // tables of land standing in a sea (of water or of cloud): cliffs all round, a garden on top
      const wl = T.wl || 520, amp = T.amp || 150, cl = T.cliff || 80;
      const n = A.fbm(X / wl + 5.0, Y / wl - 7.0, Z / wl + 2.0, 3, 2.0, 0.5);
      const rag = C.n3(X / 55 - 6.0, Y / 55, Z / 55 + 2.0) * 0.03 + C.n3(X / 14, Y / 14 + 3.0, Z / 14) * 0.008;
      // (the last of the height is gained over a wider band: a rounded shoulder, not a knife edge)
      const isl = smoothstep(0.0, 0.05, n + rag) * 0.93 + smoothstep(0.035, 0.11, n + rag) * 0.07;
      let land = isl, tall = 1;
      if (isl < 1 && n > -0.42) { const st = this._stacks(X, Y, Z, T.stackCell || 170, T.stacks == null ? 0.6 : T.stacks); if (st > land) { land = Math.min(1, st * 2.2); tall = Math.max(isl, st * 0.9 + 0.1); } }
      const dome = Math.max(0, n) * amp * 0.5 * isl;
      h = -40 + land * (40 + cl * tall) + dome + C.n3(X / 18, Y / 18, Z / 18) * 0.6 * land + (C.n3(X / 37 + 4.0, Y / 37, Z / 37) * 3.2 + C.n3(X / 9 - 2.0, Y / 9, Z / 9 + 6.0) * 1.1) * land * (1 - land) * 4 + C.n3(X / 4, Y / 4 + 8.0, Z / 4) * 0.12;
      const face = land * (1 - land) * 4;
      t = clamp(0.25 + land * 0.35 + dome / amp, 0, 1); dry = 0.3; wet = 0.35;
      lq = this.sea == null ? 0 : this.sea;
      grow = smoothstep(cl * 0.75, cl * 0.95, h);
      meadow = grow;
      bed = 1 - smoothstep(-1, 4, h);
      shade = face * 0.10;
      // where the rock goes down into the cloud it is lost in it: the islands seem to float
      if (T.veil) veil = (1 - smoothstep(3, T.veil, h - lq + C.n3(X / 31, Y / 31 + 2.0, Z / 31) * T.veil * 0.35)) * smoothstep(-3, 2, h - lq);
    } else if (k === 'riverbed') {
      this._base(c);
      // (`flow`: the bed swells and narrows along its course: pools of lava between narrows)
      const s = c.s, amp = T.amp || 26, dp = T.bedD || 1.6;
      const w0 = (T.bedW || (T.wet ? 9 : 6.5)) * (T.flow ? 0.7 + T.flow * smoothstep(-0.3, 0.5, A.n3(x * R / 210 + 4.4, y * R / 210 - 2.2, z * R / 210 + 9.1)) : 1);
      const hb = s < w0 ? -1.2 - dp * (1 - (s / w0) * (s / w0)) : -1.2 + (dp * 0.6 + 1.0) * smoothstep(w0, w0 + 4 + dp * 1.5, s);
      const rise = smoothstep(w0 + 2, 110, s);
      const hill = Math.max(0, 0.5 + 0.55 * A.n3(x * R / 380 + 7.7, y * R / 380 + 1.1, z * R / 380 - 3.3));
      h = c.L + hb + hill * amp * rise + A.n3(x * R / 90, y * R / 90, z * R / 90) * 3 * rise + C.n3(x * R / 11, y * R / 11, z * R / 11) * 0.35 + C.n3(x * R / 3.1, y * R / 3.1, z * R / 3.1) * 0.06;
      const lqD = T.lqD == null ? 1.9 : T.lqD;      // how far below the plain the liquid stands (a lava river runs brim-full)
      if (T.wet) lq = c.L - lqD;
      bed = 1 - smoothstep(w0 - 0.5, w0 + 2.5, s);
      t = clamp(0.25 + rise * 0.8 - bed * 0.4, 0, 1); dry = 0.5; wet = 0.15;
      // things grow along the banks, where the water once ran
      grow = smoothstep(w0 + 0.5, w0 + 4, s) * (1 - smoothstep(22, 60, s) * 0.85);
      shade = smoothstep(w0 - 0.5, w0 + 1.5, s) * (1 - smoothstep(w0 + 1.5, w0 + 4 + dp, s)) * 0.3 * (T.wet ? 0 : 1);
      // the light of what flows: a warm glaze on the banks that dies away in a few strides, and
      // beside it the cooled levee, the darkest ground of the plain
      if (T.ember) { const se = w0 * Math.sqrt(Math.max(0, 1 - (lqD - 1.2) / dp)); ember = T.ember * (1 - smoothstep(se - 1, se + (T.emberR || 16), s)); char = smoothstep(se - 2, se + 1, s) * (1 - smoothstep(se + 6, se + 44, s)); crk = -char * smoothstep(-0.25, 0.35, C.n3(X / 23 + 7.0, Y / 23, Z / 23 - 3.0)); }
    } else if (k === 'sinkholes') {
      const amp = T.amp || 40;
      const cl = A.n3(x * R / 190 + 9.0, y * R / 190 - 4.0, z * R / 190 + 2.0);
      const pit = smoothstep(0.30, 0.52, cl);
      h = 26 + A.n3(x * R / 600, y * R / 600, z * R / 600 + 5.0) * 8 - pit * amp + C.n3(x * R / 16, y * R / 16, z * R / 16) * 0.5;
      lq = 26 - amp * 0.62;
      t = clamp(1 - pit, 0, 1); dry = 0.4; wet = 0.2 + 0.4 * pit;
      grow = 1 - smoothstep(0.02, 0.2, pit);
      bed = smoothstep(0.55, 0.9, pit);
      shade = pit * (1 - pit) * 4 * 0.25;
    } else if (k === 'flat') {
      const amp = T.amp || 9;
      h = 18 + A.n3(x * R / 700, y * R / 700 + 3.0, z * R / 700) * amp + C.n3(x * R / 40, y * R / 40, z * R / 40) * 0.6 + C.n3(x * R / 6, y * R / 6, z * R / 6) * 0.06 + (T.pits ? this._craters(x, y, z, 130, 7 * T.pits, 3 * T.pits) : 0);
      t = clamp(0.5 + A.n3(x * R / 180, y * R / 180, z * R / 180) * 0.9, 0, 1); dry = 0.3; wet = 0.3;
      if (T.ponds) {
        // meltwater ponds: round, shallow, scattered in groups
        const pd = smoothstep(0.34, 0.42, C.n3(X / 38 + 5.0, Y / 38, Z / 38 - 2.0) * 0.6 + A.n3(X / 210, Y / 210 + 4.0, Z / 210) * 0.5);
        h -= pd * 1.3;
        lq = 18 + A.n3(x * R / 700, y * R / 700 + 3.0, z * R / 700) * amp - 0.75;
        bed = pd; wet = 0.3 + 0.3 * pd;
      }
    } else { // rolling
      const wl = T.wl || 600, amp = T.amp || 70;
      h = 30 + A.fbm(x * R / wl + 1.0, y * R / wl, z * R / wl - 4.0, 4, 2.0, 0.5) * amp + C.n3(x * R / 12, y * R / 12, z * R / 12) * 0.3;
      t = clamp(0.5 + A.n3(x * R / 150, y * R / 150, z * R / 150) * 0.9, 0, 1); dry = 0.35; wet = 0.22;
    }
    b.h = h; b.lq = lq;
    if (!full) return;
    const v = C.n3(x * R / 33 + 12.0, y * R / 33, z * R / 33 - 5.0) * 0.25;
    let tt = clamp(t + v, 0, 1);
    if (tt < 0.5) { set3(b, pal.low); mix3(b, pal.mid, tt * 2); }
    else { set3(b, pal.mid); mix3(b, pal.high, tt * 2 - 1); }
    // a second and third wash laid in patches over the first (looks.js `t.patch`: lichen on
    // basalt, moss on an island's top, frost drifts on ice): the ground's own handwriting,
    // near (a few metres) and middle (tens of metres), before form and frost are laid in
    if (T.patch) {
      for (let q = 0; q < T.patch.length; q++) {
        const pt = T.patch[q], w = pt.wl, o = 3.7 + q * 11.3;
        const n = C.n3(X / w + o, Y / w - o, Z / w + 2.0 * o) + 0.45 * C.n3(X / (w * 0.29) - o, Y / (w * 0.29), Z / (w * 0.29) + o);
        // (on a table of land the patches are what grows on its top: the cliffs keep their rock)
        const kp = smoothstep(pt.thr, pt.thr + pt.soft, n) * pt.amt * (k === 'islands' ? grow : 1);
        if (kp > 0) mix3(b, pt.c, kp);
      }
    }
    // form laid in with a second, denser wash (cliff faces, slip faces, cut banks)
    if (shade > 0) { const kd = shade * 0.9, kg = Math.min(1, shade * 1.7); b.r -= (b.r - b.r * b.r) * kd; b.g -= (b.g - b.g * b.g) * kd; b.b -= (b.b - b.b * b.b) * kd * 0.6; b.r *= 1 - 0.26 * kg; b.g *= 1 - 0.28 * kg; b.b *= 1 - 0.08 * kg; }
    if (crown > 0) { b.r += (0.93 - b.r) * crown; b.g += (0.92 - b.g) * crown; b.b += (0.90 - b.b) * crown; }
    if (snow > 0) mix3(b, SNOW, clamp(snow, 0, 0.94));
    b.snowK = snow > 0 ? clamp(snow, 0, 0.94) : 0;      // (how much snow was laid over the wash: the far view's FV4 sheds it off steep faces, patchgen.js)
    if (T.frost && k !== 'crater' && k !== 'basin') mix3(b, SNOW, clamp(T.frost * (0.45 + v * 1.6 + 0.3 * tt), 0, 0.92));
    // (`t.bedC`, PAINTER 14: a bed laid in its own wash: the Moon's rilles are winding dark cuts, and with the plain's
    // palest wash in their beds they stood as pale shallow dips)
    if (bed > 0) { mix3(b, T.bedC || pal.low, bed * (T.bedC ? 0.8 : 0.6)); if (T.bedPale) { const kb = bed * T.bedPale; b.r += (0.97 - b.r) * kb; b.g += (0.95 - b.g) * kb; b.b += (0.93 - b.b) * kb; } }
    if (char > 0) { const kc = char * (0.5 + v * 1.6) * (T.char == null ? 0.55 : T.char); mix3(b, CHAR, clamp(kc, 0, 0.85)); }
    if (ember > 0) { const ke = clamp(ember * (0.8 + v * 0.8), 0, 0.9); mix3(b, EMBER, ke * 0.62); }
    if (T.dusk) { const d = T.dusk; b.r *= 1 - 0.30 * d; b.g *= 1 - 0.30 * d; b.b *= 1 - 0.12 * d; }
    // fog lying in the low ground: the wash thins toward paper below its level
    if (T.fog) { const fk = (1 - smoothstep(T.fog[0] - T.fog[1], T.fog[0] + T.fog[1], h + v * T.fog[1] * 2.5)) * 0.82; b.r += (0.99 - b.r) * fk; b.g += (0.975 - b.g) * fk; b.b += (0.93 - b.b) * fk; wet = wet + (1 - wet) * fk; }
    if (veil > 0) { b.r += (1 - b.r) * veil; b.g += (1 - b.g) * veil; b.b += (1 - b.b) * veil; wet = wet + (1 - wet) * veil; }
    b.r2 = b.r; b.g2 = b.g; b.b2 = b.b;
    // (`t.farC` [r, g, b, amount], PAINTER 14: what a biome reads as from far away, where that is not its near wash: from
    // orbit Mars was a pale peach disc with cream swirls (no rust, no dark markings), Mercury's obsidian a dark disc in a
    // bright rim. It shows beyond 120 to 420 m, so on the ground only on far hills)
    if (T.farC) { const fc = T.farC, ka = fc[3]; b.r2 += (fc[0] - b.r2) * ka; b.g2 += (fc[1] - b.g2) * ka; b.b2 += (fc[2] - b.b2) * ka; }
    if (lq !== NOLQ && h < lq) { const L = (MERES && MODE.oil ? this.liqM : this.liq)[bidx].color; b.r2 = L[0]; b.g2 = L[1]; b.b2 = L[2]; }
    b.dry = T.gloss ? 0.95 : dry; b.wet = wet;
    const dens = (bi.tallD || 0) * grow;
    b.trees = dens; b.birch = MODE.oil && bi.oil && bi.oil.tallMix != null ? bi.oil.tallMix : bi.tallMix == null ? 0.5 : bi.tallMix;      // (the oil look may shift a wood's mix of kinds: the biome's oil.tallMix)
    b.canopy = dens * 0.8 * this.shade[bidx];
    b.under = bi.small ? (lq !== NOLQ && h < lq ? 0 : meadow) : 0;
    b.rock = k === 'alpine' ? t : 0; b.s = c.baseReady ? c.s : 1e9; b.glade = 1; b.aux = crk || T.crack || 0;
    b.strata = T.strata || 0; b.lip = lip;
  }

  // ---- the surface --------------------------------------------------------------------------
  sample(x, y, z, o, full) {
    const w = o.w, nb = this.nB;
    const top = this.biomeWeights(x, y, z, w);
    o.top = top;
    const c = this._ctx; c.x = x; c.y = y; c.z = z; c.baseReady = false;
    c.fu = 0; c.fv = 0; c.dr = null;
    c.still = 0; c.bank = 0; c.cap = 0; c.capOnly = 0; c.swell = 0; c.lvR = NaN; c.turbW = NaN; c.fspdW = 0; c.rsd = 1e9; c.rhw = 0;
    const b = this._b;
    let h = 0;
    const gw = this._gw, gl = this._gl;
    gw[0] = gw[1] = gw[2] = gw[3] = 0; gl[0] = gl[1] = gl[2] = gl[3] = 0;
    let qw = 0, qr = 0, qg = 0, qb = 0, qk = 0, qglow = 0, qcloud = 0;
    if (full) { o.r = o.g = o.b = 0; o.r2 = o.g2 = o.b2 = 0; o.dry = o.wet = o.canopy = o.aux = 0; o.trees = o.birch = o.under = o.rock = 0; o.glade = 0; o.s = 1e9; o.strata = 0; o.lip = 0; o.canS = 0; o.canA = 0; o.snowK = 0; }
    for (let i = 0; i < nb; i++) {
      const wi = w[i];
      if (wi < 0.0015) continue;
      const bi = this.biomes[i];
      const lg = this.lqGroup[i];
      if (bi.terrain === 'forest') this._forest(c, b, bi, this.pal[i], full);
      else this._generic(c, b, bi, this.pal[i], full, i);
      h += wi * b.h;
      if (b.lq !== NOLQ && lg >= 0) {
        gw[lg] += wi; gl[lg] += wi * b.lq;
        if (full) { const L = (MERES && MODE.oil ? this.liqM : this.liq)[i]; qw += wi; qr += wi * L.color[0]; qg += wi * L.color[1]; qb += wi * L.color[2]; qk += wi * L.refl; qglow += wi * L.glow; qcloud += wi * L.cloud; }
      }
      if (full) {
        o.r += wi * b.r; o.g += wi * b.g; o.b += wi * b.b;
        o.r2 += wi * b.r2; o.g2 += wi * b.g2; o.b2 += wi * b.b2;
        o.dry += wi * b.dry; o.wet += wi * b.wet; o.canopy += wi * b.canopy; o.aux += wi * b.aux;
        // (the trees here, as two shares: those of woods whose far colour was painted in a SUMMER palette -- every wood but
        // one whose look says autumn: 1 -- and those painted in an AUTUMN one; for the far view's FV3, render/farground.js:
        // the first is turned to the trees' colour in autumn, the second in summer. Trees and not the canopy: the canopy
        // also counts a stream bank's shade, and the stream drawn blue into the far colour went turquoise)
        if (bi.autumn) o.canA += wi * (b.trees || 0); else o.canS += wi * (b.trees || 0);
        o.snowK += wi * (b.snowK || 0);
        o.rock += wi * b.rock; o.glade += wi * b.glade; o.strata += wi * b.strata;
        if (i === top) { o.trees = b.trees * smoothstep(0.5, 0.8, wi); o.birch = b.birch; o.under = b.under * smoothstep(0.5, 0.8, wi); o.s = b.s; o.lip = b.lip * smoothstep(0.5, 0.8, wi); }
      }
    }
    if (full && qw > 0) { o.qr = qr / qw; o.qg = qg / qw; o.qb = qb / qw; o.qk = qk / qw; o.qglow = qglow / qw; o.qcloud = qcloud / qw; }
    // Liquid keeps its true level and exists only well inside its own biome group. Toward the
    // edge of the group the ground is lifted into a low berm above the liquid, so it never
    // ends in a wall and never tilts.
    let lq = NOLQ;
    // TWO WATERS AT THE SAME LEVEL ARE ONE WATER (the owner, 23 Nov: water should reach the sea and the
    // lakes). The rule above counts each group on its own, so where a wood's stream meets a sea neither
    // holds 0.55 of the weight, both are bermed out, and a wall of land stands between two waters that
    // are at the same height. With the drainage field attached, a group whose level agrees with another's
    // within SAME metres is merged with it: their weights add, so the berm never fires and the water runs
    // through. Levels that genuinely disagree -- a lava river beside a water marsh -- keep the old wall.
    const SAME = 1.0;
    const glv = this._glv || (this._glv = new Float64Array(4));
    let nG = 0;
    for (let g = 0; g < 4; g++) if (gw[g] > 0) { glv[g] = gl[g] / gw[g]; nG++; }
    for (let g = 0; g < 4; g++) {
      if (gw[g] <= 0) continue;
      let wg = gw[g], lv = glv[g];
      if (nG > 1 && this.drain) {
        let sw = gw[g], sl = gl[g];
        for (let g2 = 0; g2 < 4; g2++) if (g2 !== g && gw[g2] > 0 && Math.abs(glv[g2] - lv) <= SAME) { sw += gw[g2]; sl += gl[g2]; }
        wg = sw; lv = sl / sw;
      }
      const k = smoothstep(0.55, 0.78, wg);
      if (k < 1) { const t = lv + 1.2, d = h - t; h += (1 - k) * (0.5 * (h + t + Math.sqrt(d * d + 0.36)) - h); }
      if (wg >= 0.55 && lv > lq) lq = lv;
    }
    // a first landing chosen by eye stands on a levelled place: the ground within its radius is drawn to the
    // spot's own height and eased back into the land round it (room for the ship wherever the view is best)
    if (this.pads.length) {
      for (const pd of this.pads) {
        const dx = x - pd.x, dy = y - pd.y, dz = z - pd.z;
        const d2 = (dx * dx + dy * dy + dz * dz) * this.R * this.R;
        if (d2 < pd.r2) { const k = 1 - smoothstep(pd.r, pd.r * 1.7, Math.sqrt(d2)); h += (pd.h - h) * k; }
      }
    }
    o.h = h;
    o.lq = lq;
    // (the oil look's rivers: the current where there is water, in this place's two tangent axes: _riversOil)
    o.fu = c.fu; o.fv = c.fv;
    // (the water's own fields: written EVERY time -- the sample object is shared by every call, docs/lead/WATER-DESIGN.md)
    o.still = c.still; o.bank = c.bank; o.cap = c.cap; o.swell = c.swell;
    if (this.rivers) { o.rsd = c.rsd; o.rhw = c.rhw; }   // (the far view's water line, world/rivers.js; only while the rivers are attached)
    // WHERE THE WATER FALLS, IT IS WHITE. (The owner, 23 Nov: waterfalls. The drainage field already knows how
    // steeply the water SURFACE drops here and how much country drains through, and patchgen.js was built with a
    // socket for exactly these two and nothing has ever filled it -- see its own note at :60.)
    //   o.turb  how aerated, 0 clear to 1 the foot of a fall. patchgen takes it as a FLOOR under the churn it
    //           measures off its own grid, so this can only ADD white, never take it away.
    //   o.fspd  how fast the water runs, m/s. It REPLACES patchgen's Manning estimate, which is only as good as
    //           the patch's spacing; the field's fall is the same number at every patch level.
    // A lip on this Earth falls about 0.17 m a metre against under 0.01 on a pool, so fall * 6 saturates at a
    // lip and is nothing on still water -- the drainage agent's own ready-made value. It is held to water that
    // really has a catchment, so a damp hollow does not foam.
    // THESE TWO ARE ALWAYS WRITTEN, never only when there is something to say. The sample object is made ONCE
    // and handed to every call (makeSample), so a field that is only SET when it is interesting keeps its last
    // interesting value for every point after it. MEASURED, and it is why this note exists: written the other
    // way, one lip's churn smeared across the whole planet and ONE HUNDRED PER CENT of wet points came back as
    // falling water -- the oceans would have gone white. The field itself was right all along: only 7.2 per cent
    // of wet points have any fall at all and the sea's median is exactly zero.
    o.turb = 0; o.fspd = 0;
    if (this.drain && lq !== NOLQ) {
      const dr = this.drain.flow(this._drain(c));
      const fall = dr.fall;
      if (fall > 0.012) {
        const through = this.drain.through(dr);
        const real = through > 3 ? 1 : through > 1 ? (through - 1) * 0.5 : 0;
        const t = Math.min(1, fall * 6) * real;
        if (t > 0) {
          o.turb = t;
          // a fall runs fast: the free-fall speed over the drop the field measured, held to the paint's own range
          o.fspd = Math.min(8, Math.sqrt(2 * 9.0 * Math.min(6, fall * 24)) * 0.55 + 0.6);
        }
      }
    }
    // (THE WATER: a water part that owns the water here -- a river's mouth cut, a pond, a fall -- MAY say how aerated it is and
    //  how fast it runs, c.turbW (0..1) and c.fspdW (m/s), in place of the drainage field's guess above; NaN, and so
    //  nothing, unless it does. Without it the 380 m cut through the coast's berm painted white from end to end.)
    if (c.turbW === c.turbW) { o.turb = c.turbW; o.fspd = c.fspdW; }
    if (full && this.clearings.length) {
      for (const cl of this.clearings) {
        const dx = x - cl.x, dy = y - cl.y, dz = z - cl.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * this.R;
        if (d < cl.r * 1.6) {
          const k = smoothstep(cl.r * 0.75, cl.r * 1.5, d);
          o.trees *= k; o.canopy *= 0.25 + 0.75 * k; o.glade = Math.max(o.glade, 1 - k);
        }
      }
    }
    // (the flora lane, the oil look only: a flower drift's colour in the ground, and the sward's own shade at its roots;
    // world/bloom.js. With the look off, ?bloom=0 and ?grass2=0, or no data, it returns at once and writes nothing.)
    if (full) bloomTint(this, o, x, y, z, top);
    // (THE MARSH IN FIELDS, ?marshfields=1, the oil look: from a mile the land between the wetland's pools was a busy
    // mosaic of small strokes in many pale tones, SEEN in the mile survey; the look director: a few larger fields with ONE
    // value step, crisp edges, no blur. A field of about 170 m, its edge ragged by a 45 m noise, chooses reed ochre or wet
    // olive, laid LAST, over the flower drifts' tint as well (laid before it, the drifts' red and ochre blotches and the
    // small pools hid the fields even in the flat wash, SEEN), on the land only, by the wetland's own weight here; the near
    // wash and the far colour alike)
    if (full && MARSH_FIELDS && MODE.oil && this._wetI >= 0 && o.w[this._wetI] > 0.0015 && !(o.lq !== NOLQ && o.lq > o.h)) {
      const R = this.R, X = x * R, Y = y * R, Z = z * R;
      const fn = this.nA.n3(X / 170 + 5.0, Y / 170 - 2.0, Z / 170 + 8.0) + 0.25 * this.nC.n3(X / 45 - 3.0, Y / 45 + 6.0, Z / 45);
      const fc = fn > 0 ? MARSH_OCHRE : MARSH_OLIVE, k = 0.85 * o.w[this._wetI];
      o.r += (fc[0] - o.r) * k; o.g += (fc[1] - o.g) * k; o.b += (fc[2] - o.b) * k;
      o.r2 += (fc[0] - o.r2) * k; o.g2 += (fc[1] - o.g2) * k; o.b2 += (fc[2] - o.b2) * k;
    }
    return o;
  }

  // The nearest dry, gentle ground of the same biome to a site (a vista must be a place a
  // walker can stand): rings outward to 240 m; the site itself if nothing better is found.
  standNear(site) {
    const o = this._so || (this._so = makeSample(this.nB)), R = this.R;
    let ux = -site.z, uy = 0, uz = site.x; let l = Math.hypot(ux, uy, uz) || 1; ux /= l; uz /= l;
    const vx = site.y * uz - site.z * uy, vy = site.z * ux - site.x * uz, vz = site.x * uy - site.y * ux;
    for (let r = 0; r <= 240; r += 12) {
      const na = r === 0 ? 1 : Math.round(r / 6);
      for (let a = 0; a < na; a++) {
        const an = a / na * Math.PI * 2 + r * 0.31, e = r / R;
        let x = site.x + (ux * Math.cos(an) + vx * Math.sin(an)) * e, y = site.y + (uy * Math.cos(an) + vy * Math.sin(an)) * e, z = site.z + (uz * Math.cos(an) + vz * Math.sin(an)) * e;
        l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l;
        this.sample(x, y, z, o, false);
        if (o.top !== site.b || o.w[site.b] < 0.85 || (o.lq !== NOLQ && o.lq > o.h - 0.4)) continue;
        const h0 = o.h, d = 4 / R;
        let rough = 0;
        for (let t = 0; t < 4 && rough < 1; t++) { const c = Math.cos(t * Math.PI / 2), sn = Math.sin(t * Math.PI / 2); rough = Math.max(rough, Math.abs(this.heightAt(x + (ux * c + vx * sn) * d, y + (uy * c + vy * sn) * d, z + (uz * c + vz * sn) * d) - h0)); }
        if (rough < 1.0) return [x, y, z];
      }
    }
    return [site.x, site.y, site.z];
  }

  heightAt(x, y, z) {
    const o = this._ho || (this._ho = makeSample(this.nB));
    this.sample(x, y, z, o, false);
    return o.h;
  }

  // THE HYDROLOGICAL BASE of a place: the level still water would stand at here if the land were smooth.
  // world/drainage.js solves its grid on this and on nothing else, and nothing else in the game reads it.
  //   - a wood (group 0) and standing pools (group 2): the wood's own base level, which is what the water
  //     stood on before the drainage field and what the valley floor is built on (`rise` in _forest
  //     smooths the hills away within 95 m of a channel, so near water the ground IS this level);
  //   - a sea (group 1): the sea's one level, so the sea is where a world's water pours out to;
  //   - ground with no liquid of its own: `divide` metres above the base, so the solve routes water round
  //     it instead of through it. 30 m by default, over the wood's own 24 m of hill.
  // Lava (group 3) is left out on purpose: it does not obey a water drainage.
  // Measured 2026-11-23: 0.613 us a call against 2.995 us for heightAt, and it is smooth at 1,900 m where
  // heightAt has 3.4 m detail that a 98 m grid would alias into 25 m steps of water level.
  waterBaseAt(x, y, z, w, divide) {
    const ww = w || this._dw || (this._dw = new Float32Array(this.nB));
    this.biomeWeights(x, y, z, ww);
    let w0 = 0, w1 = 0, w2 = 0;
    for (let i = 0; i < this.nB; i++) { const g = this.lqGroup[i]; if (g === 0) w0 += ww[i]; else if (g === 1) w1 += ww[i]; else if (g === 2) w2 += ww[i]; }
    const L = this._bigL(x, y, z);
    const wl = w0 + w1 + w2;
    const base = wl > 1e-6 ? ((w0 + w2) * L + w1 * this.sea) / wl : L;
    return base + (divide === undefined ? 30 : divide) * (1 - Math.min(1, wl));
  }

  // A good first landing spot: earth -> a clearing by the stream in the first forest site,
  // where the brook is narrow and the wood stands close around.
  // (the landing search is marked while it runs, so the glades it scores are the old ones whoever asked first: ?glades=1
  // opened whole glades into the search and the landing moved 50 m, SEEN)
  getSpawn() {
    if (this._spawn) return this._spawn;
    this._gladeBusy = true;
    try { return this._findSpawn(); } finally { this._gladeBusy = false; }
  }
  _findSpawn() {
    const s0 = this.sites[0];
    const o = makeSample(this.nB);
    // A first landing chosen by eye (looks.js `spawn`: [x, y, z, yaw, pitch in degrees]): the spot and the way to
    // face where the world's idea stands in the first view (a lava river with towers on its banks, the rim of a
    // sky island under the ring arc). Kept only while it still stands on dry, level ground with room for the ship.
    const fx = this.look.spawn;
    if (fx) {
      const k = 1 / Math.hypot(fx[0], fx[1], fx[2]), x = fx[0] * k, y = fx[1] * k, z = fx[2] * k;
      let ax = -z, ay = 0, az = x; const al = Math.hypot(ax, ay, az) || 1; ax /= al; az /= al;
      const bx = y * az - z * ay, by = z * ax - x * az, bz = x * ay - y * ax;
      this.sample(x, y, z, o, true);
      const h0 = o.h, top = o.top;
      let ok = !(o.lq !== NOLQ && o.lq > o.h - 0.5), drift = 0;
      for (let a = 0; a < 8 && ok; a++) {
        const ca = Math.cos(a * Math.PI / 4), sa = Math.sin(a * Math.PI / 4);
        for (const r of [6.5, 13]) {
          const e = r / this.R;
          this.sample(x + (ax * ca + bx * sa) * e, y + (ay * ca + by * sa) * e, z + (az * ca + bz * sa) * e, o, false);
          if (o.lq !== NOLQ && o.lq > o.h - 0.3) { ok = false; break; }
          drift = Math.max(drift, Math.abs(o.h - h0));
        }
      }
      // (the place is levelled, but only a place that is nearly level already: no shelf is cut into a hillside)
      if (ok && drift < 4.5) {
        this._spawn = { x, y, z, yaw: fx[3] * D2R, pitch: (fx[4] || 0) * D2R };
        this.pads.push({ x, y, z, r: 14, r2: (14 * 1.7) * (14 * 1.7), h: h0 });
        // (and a berth for the ship, 16 m off on a compass bearing, where PILOT looks for the flattest ground
        // beside the arrival: dead level, so the ship stands in the first view and not behind the easel)
        if (fx[6] != null) {
          let ex = z, ez = -x; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;                   // east
          const nx = y * ez, ny = z * ex - x * ez, nz = -y * ex;                                         // north = d x east
          const cb = Math.cos(fx[6] * D2R) * 16 / this.R, sb = Math.sin(fx[6] * D2R) * 16 / this.R;
          let qx = x + nx * cb + ex * sb, qy = y + ny * cb, qz = z + nz * cb + ez * sb; const ql = 1 / Math.hypot(qx, qy, qz);
          this.pads.push({ x: qx * ql, y: qy * ql, z: qz * ql, r: 5, r2: (5 * 1.7) * (5 * 1.7), h: h0 });
        }
        if (this.biomes[top].tall) this.clearings.push({ x, y, z, r: fx[5] || 15 });
        return this._spawn;
      }
    }
    // tangent frame at the site
    let ux = -s0.z, uy = 0, uz = s0.x; let l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    const vx = s0.y * uz - s0.z * uy, vy = s0.z * ux - s0.x * uz, vz = s0.x * uy - s0.y * ux;
    const isForest = this.biomes[s0.b].terrain === 'forest';
    const step = 6 / this.R, N = 46;
    const at = (i, j, out) => {
      let x = s0.x + (ux * i + vx * j) * step, y = s0.y + (uy * i + vy * j) * step, z = s0.z + (uz * i + vz * j) * step;
      const k = 1 / Math.hypot(x, y, z); out[0] = x * k; out[1] = y * k; out[2] = z * k; return out;
    };
    const p = [0, 0, 0], q = [0, 0, 0];
    const cands = [];
    for (let j = -N; j <= N; j++) {
      for (let i = -N; i <= N; i++) {
        at(i, j, p);
        this.sample(p[0], p[1], p[2], o, true);
        if (o.w[s0.b] < 0.97) continue;
        let cost;
        if (isForest) {
          if (o.rock > 0.05) continue;
          cost = Math.abs(o.s - 12) * 0.5 + Math.abs(o.glade - 0.25) * 5 + Math.hypot(i, j) * 0.02;
        } else {
          if (o.lq !== NOLQ && o.lq > o.h - 1) continue;
          cost = Math.hypot(i, j) * 0.05;
          // room for the ship: level and dry all round, out to 13 m
          const h0 = o.h;
          let steep = 0, wetNear = false;
          for (let a = 0; a < 8 && !wetNear; a++) {
            const ca = Math.cos(a * Math.PI / 4), sa = Math.sin(a * Math.PI / 4);
            for (const r of [6.5, 13]) {
              const e = r / this.R, qx = p[0] + (ux * ca + vx * sa) * e, qy = p[1] + (uy * ca + vy * sa) * e, qz = p[2] + (uz * ca + vz * sa) * e;
              this.sample(qx, qy, qz, o, false);
              if (o.lq !== NOLQ && o.lq > o.h - 0.3) { wetNear = true; break; }
              steep = Math.max(steep, Math.abs(o.h - h0) / r);
            }
          }
          if (wetNear) continue;
          cost += steep * 60;
        }
        // flatness: compare with neighbours 5 m away
        const e = 5 / this.R, x = p[0], y = p[1], z = p[2];
        const h1 = this.heightAt(x + ux * e, y + uy * e, z + uz * e), h2 = this.heightAt(x + vx * e, y + vy * e, z + vz * e);
        const h3 = this.heightAt(x - ux * e, y - uy * e, z - uz * e), h4 = this.heightAt(x - vx * e, y - vy * e, z - vz * e);
        cost += (Math.abs(h1 - h3) + Math.abs(h2 - h4)) * 1.2;
        cands.push({ i, j, cost });
      }
    }
    cands.sort((a, b) => a.cost - b.cost);
    let best = null, bestCost = 1e9;
    if (isForest) {
      // refine the best candidates: measure how wide the water really is beside each one
      for (let c = 0; c < Math.min(60, cands.length); c++) {
        const cd = cands[c];
        let wmin = 1e9;
        for (let a = 0; a < 16; a++) {
          const ca = Math.cos(a * Math.PI / 8), sa = Math.sin(a * Math.PI / 8);
          let first = -1, last = -1;
          for (let r = 1; r <= 40; r += 1) {
            at(cd.i + ca * r / 6, cd.j + sa * r / 6, q);
            this.sample(q[0], q[1], q[2], o, false);
            const wet = o.lq !== NOLQ && o.lq > o.h;
            if (wet) { if (first < 0) first = r; last = r; } else if (first >= 0) break;
          }
          if (first >= 0 && last < 40) { const w = last - first + 1; if (w < wmin) wmin = w; }
        }
        if (wmin > 100) continue;
        const cost = cd.cost + Math.abs(wmin - 5) * 0.8;
        if (cost < bestCost) { bestCost = cost; best = at(cd.i, cd.j, [0, 0, 0]); }
      }
    }
    if (!best && cands.length) best = at(cands[0].i, cands[0].j, [0, 0, 0]);
    if (!best) best = [s0.x, s0.y, s0.z];
    this._spawn = { x: best[0], y: best[1], z: best[2] };
    // (the oil look may give the first view's facing at the landing chosen here, without fixing the spot: a look's oil.face =
    //  [yaw from north toward east, pitch], degrees; the game's camera takes it as it takes a fixed spawn's)
    const fc = MODE.oil && this.look.oil && this.look.oil.face;
    if (fc) { this._spawn.yaw = fc[0] * D2R; this._spawn.pitch = (fc[1] || 0) * D2R; }
    if (isForest) this.clearings.push({ x: best[0], y: best[1], z: best[2], r: 11 });
    // (a stand of kelp or crystal is opened round the first landing too: the first view is not a wall a metre from the eye)
    else if (this.biomes[s0.b].tall) this.clearings.push({ x: best[0], y: best[1], z: best[2], r: 15 });
    return this._spawn;
  }
}

const cache = new Map();
export function getSurface(bodyId) {
  let s = cache.get(bodyId);
  if (!s) {
    s = new Surface(bodyId);
    cache.set(bodyId, s);
    s.getSpawn();   // fixes the spawn clearing before anything samples flora
  }
  return s;
}

// The public contract shape (see docs/COORDINATOR.md C1, C2).
const _o = new Map();
export function sampleSurfacePure(bodyId, dx, dy, dz) {
  const S = getSurface(bodyId);
  let o = _o.get(bodyId);
  if (!o) { o = makeSample(S.nB); _o.set(bodyId, o); }
  const il = 1 / Math.hypot(dx, dy, dz);
  const x = dx * il, y = dy * il, z = dz * il;
  S.sample(x, y, z, o, S.hasFlora);
  const R = S.R, h = o.h, lq = o.lq;
  // tallest thing likely to stand here (0 on open ground): tree tops, for flying over them
  const canopyHeight = S.hasFlora ? S.tallH[o.top] * smoothstep(0.03, 0.30, o.trees) : 0;
  const canopy01 = S.hasFlora ? clamp(o.canopy, 0, 1) : 0;   // closed-canopy fraction (0 in a glade)
  const weights = {};
  for (let i = 0; i < S.nB; i++) if (o.w[i] > 0.0005) weights[S.biomes[i].id] = o.w[i];
  const biomeId = S.biomes[o.top].id;
  // normal by central differences on two tangents, 0.4 m apart
  let ux, uy, uz;
  if (Math.abs(y) < 0.9) { ux = -z; uy = 0; uz = x; } else { ux = 0; uy = z; uz = -y; }
  let l = 1 / Math.hypot(ux, uy, uz); ux *= l; uy *= l; uz *= l;
  const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
  const e = 0.4, eR = e / R;
  const hu1 = S.heightAt(x + ux * eR, y + uy * eR, z + uz * eR), hu0 = S.heightAt(x - ux * eR, y - uy * eR, z - uz * eR);
  const hv1 = S.heightAt(x + vx * eR, y + vy * eR, z + vz * eR), hv0 = S.heightAt(x - vx * eR, y - vy * eR, z - vz * eR);
  const gu = (hu1 - hu0) / (2 * e), gv = (hv1 - hv0) / (2 * e);
  let nx = x - ux * gu - vx * gv, ny = y - uy * gu - vy * gv, nz = z - uz * gu - vz * gv;
  l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
  const cosS = clamp(nx * x + ny * y + nz * z, -1, 1);
  const radius = R + h;
  const liquidRadius = (lq !== NOLQ && lq > h) ? R + lq : 0;
  return {
    radius, normal: { x: nx, y: ny, z: nz }, biomeId, biomeWeights: weights,
    isLiquid: liquidRadius > radius, slope: Math.acos(cosS), liquidRadius, canopyHeight, canopy01,
  };
}

// The painter's spot for a biome: where its picture was painted from (src/art/easels.js), or
// its first site. -> { unitDir, yaw, pitch } (yaw from local north toward east, radians) | null
export function getEaselPure(bodyId, biomeId) {
  const S = getSurface(bodyId);
  const e = EASELS[bodyId] && EASELS[bodyId][biomeId];
  if (e) { const l = 1 / Math.hypot(e[0], e[1], e[2]); return { unitDir: { x: e[0] * l, y: e[1] * l, z: e[2] * l }, yaw: e[3] * D2R, pitch: e[4] * D2R }; }
  const bi = S.biomes.findIndex((b) => b.id === biomeId);
  const s0 = S.sites.find((x) => x.b === bi);
  return s0 ? { unitDir: { x: s0.x, y: s0.y, z: s0.z }, yaw: 0, pitch: 0 } : null;
}

// Where to arrive in a biome: its stand (a spot that shows the biome whichever way one
// faces), else its easel, else its first site. -> { unitDir, yaw, pitch } | null
// (a stand may name a pitch, its fifth number in degrees: the Moon's stands look up a little at Earth, PAINTER 13)
export function getStandPure(bodyId, biomeId) {
  const e = STANDS[bodyId] && STANDS[bodyId][biomeId];
  if (e) { const l = 1 / Math.hypot(e[0], e[1], e[2]); return { unitDir: { x: e[0] * l, y: e[1] * l, z: e[2] * l }, yaw: e[3] * D2R, pitch: (e[4] || 0) * D2R }; }
  return getEaselPure(bodyId, biomeId);
}

// The marked views of a body: first each biome's easel (the view its picture was painted
// from; yaw and pitch say which way the painter faced), then second sites.
export function getVistasPure(bodyId) {
  const S = getSurface(bodyId);
  const out = [];
  const seen = {};
  for (const bi of S.biomes) {
    const e = EASELS[bodyId] && EASELS[bodyId][bi.id];
    if (!e || out.length >= 8) continue;
    const v = getEaselPure(bodyId, bi.id);
    seen[bi.id] = 1;
    out.push({ id: bodyId + '-' + bi.id + '-1', name: bi.name, unitDir: v.unitDir, yaw: v.yaw, pitch: v.pitch });
  }
  for (let i = 0; i < S.sites.length && out.length < 8; i++) {
    const s = S.sites[i], bi = S.biomes[s.b];
    seen[bi.id] = (seen[bi.id] || 0) + 1;
    if (seen[bi.id] > 2) continue;
    if (seen[bi.id] === 1 || !(EASELS[bodyId] && EASELS[bodyId][bi.id]) || i > 0) {
      // a site of a biome whose easel is already listed counts as its second view
      if (EASELS[bodyId] && EASELS[bodyId][bi.id] && S.sites.findIndex((x) => x.b === s.b) === i) { seen[bi.id]--; continue; }
      const st = S.standNear(s);
      out.push({ id: bodyId + '-' + bi.id + '-' + seen[bi.id], name: bi.name + (seen[bi.id] > 1 ? ' II' : ''), unitDir: { x: st[0], y: st[1], z: st[2] } });
    }
  }
  return out;
}
