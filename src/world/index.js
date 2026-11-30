// Painted Cosmos: the worlds. OWNER: PAINTER.
// Contract (docs/BRIEF.md section 4 + docs/COORDINATOR.md C1-C6, C11):
//   createWorld(scene) -> { bodies, sun, update(dt, cameraPos, activeBodyId),
//     sampleSurface(bodyId, unitDir), getVistas(bodyId), setTime(bodyId, hours),
//     getSpawn(bodyId), setVistaFound(bodyId, vistaId, found) }
// Additive: busy (pending build jobs), setBuildBudget(ms), getLighting(), getBiomes(bodyId),
//   findBiome(bodyId, biomeId), bodyUniforms(bodyId).
import * as THREE from 'three';
import { SEASON, stepSeason } from '../data/season.js';
import { BODIES, BODY_IDS, SUN } from '../data/bodies.js';
import { getLook } from '../data/looks.js';
import { NearGround } from './nearground.js';
import { getSurface, sampleSurfacePure, getVistasPure, getStandPure, makeSample, NOLQ } from './surface.js';
import { PlanetTerrain } from './terrain.js';
import { sampleObstaclesPure } from './obstacles.js';
import { makeSky, makeSkyUniforms, makeSkyGlaze } from './sky.js';
import { Flora } from './flora.js';
import { makeRing, makeCloudShell } from './orbit.js';
import { isArrival } from './arrival.js';
import { G, GLAZES, MOTION, makeBodyUniforms, SHEET, WX, PHYSW, QUALITY, FRAME_HOOKS, skyNow, syncPhysFlora, syncPhysWater , SHADOW, LOOK, OIL, syncBurnt, CLOUDSHADOW } from '../render/shared.js';
import { makeLeafFall } from './leaffall.js';
import { makeTimeFx } from './timefx.js';
import { makeKitMaterial, biomeInks, KIT_INK, KIT_PALETTE, FIRE_MATS } from '../render/kitmat.js';
import { MODE } from '../data/mode.js';
import { faunaKinds, faunaShapes, faunaLives } from '../data/looks/common.js';
import { defaultBodyUniforms, makeWashMaterial, makeNearMaterial, syncFireGlow } from '../render/materials.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
const _up = new THREE.Vector3(), _east = new THREE.Vector3(), _north = new THREE.Vector3(), _sunTrue = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0), _hup = new THREE.Vector3();

// the wash that, laid with k more pigment (the density model), comes out as c
function undens(c, k) { return k < 1e-4 ? c : (-(1 - k) + Math.sqrt((1 - k) * (1 - k) + 4 * k * Math.min(1, Math.max(0, c)))) / (2 * k); }
function lerp3(out, a, b, t) { out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }

// chunks.js pcFogAmount reads the eye's "height" from the AIR'S OWN REACH, not from the altitude:
// `pcHigh = clamp((1/uFog.x - 200) / 400)`. post.js's lit air (SHADOW.air in castShade below) must agree with the
// ground's air to the number, so those two numbers are written out here too.
// THE SAME TWO NUMBERS STAND IN TWO PLACES AND NEITHER MAY BE CHANGED ALONE (since 2026-11-24, L0):
//     src/render/chunks.js AIR_SRC  pcFogAmount -- the ground, the water, the far trees, AND the plants' vertex-shader
//                                   pcFogAmountV, which is made from the same text (AIR_FN); until 2026-11-24 that was
//                                   a hand copy in materials.js, and it had drifted once, 2026-11-22
//     here                          SHADOW.air  -- the light in the air, post.js OIL_FRAG
// 2026-11-23: the reading's fix for the hilltop fault (the far land vanishing between 40 and 90 m of height)
// raises the 400 to 2400. It is a change in all THREE, in one breath, or a tree stands in a different air from
// the ground under it and the lit air says one thing while the air itself says another.
// (chunks.js:687 and :696, pcStrokeOct, read the same reach with their own divisor of 1300 to lay broader strokes
//  from the ship. That is a different question -- how wide a mark is -- and is not part of that change.)
const AIR_HIGH_0 = 200, AIR_HIGH_W = 2400;

// WATER THAT RUNS DOWNHILL AND POOLS (?flow=1; world/drainage.js, the owner 23 Nov). main.js builds the field
// for the world the game starts on, before the first terrain patch; this is for a world the eye arrives at
// later. ensureDrainage builds once and then returns in 0.007 ms, so asking every frame is free.
// Not one byte of drainage.js is fetched without the flag.
let DRAIN = null;
if (typeof location !== 'undefined' && /[?&]flow=[^0&]/.test(location.search)) import('./drainage.js').then((m) => { DRAIN = m; }).catch(() => {});
// THE WATER'S PARTS (world/waterhooks.js; docs/lead/WATER-DESIGN.md): fetched only behind a water switch (data/mode.js
// MODE.water.on), and on first use, because MODE is set in main.js's own body after this module has run (the animals' lesson).
let WATERH = null, waterAsked = false;

// THE ANIMALS (?beasts=N with ?look=oil; the owner, 23 Nov). The three modules are fetched only behind the
// flag, exactly as the powers are, and a body gets its own crowd the first time the eye is on it.
// MODE.beasts IS NOT SET YET when this module's body runs: main.js and gallery.js set it in their own bodies,
// which run after every static import of theirs. (MEASURED 2026-11-23: asked here, the flag was 0 and not one
// animal was ever fetched, in a page whose address said beasts=1.) So the fetch is started on first use.
let BEASTMOD = null, beastsAsked = false;
function askBeasts() {
  if (beastsAsked) return; beastsAsked = true;
  Promise.all([import('./beasts.js'), import('../render/beastmat.js'), import('../physics/fauna.js')])
    .then(([B, M, F]) => { BEASTMOD = { B, M, F }; }).catch((e) => { console.warn('beasts: not loaded', e); });
}

export function createWorld(scene) {
  const bodies = new Map();
  const state = new Map();
  const skyU = makeSkyUniforms();
  const sky = makeSky(skyU);
  scene.add(sky);
  // stars and pulse streaks: laid over the brushed sky as a glaze
  const skyGlaze = makeSkyGlaze(skyU);
  scene.add(skyGlaze);
  GLAZES.push(skyGlaze);
  let glazeWhy = '';

  // (the oil look: leaves falling through the air of an autumn wood, leaffall.js)
  const leafFall = LOOK.oil ? makeLeafFall(null) : null;
  if (leafFall) scene.add(leafFall.mesh);
  // (the powers, space and time: the bubble of a stopped place, and the rip torn open in it.
  //  Behind BOTH flags, as the fire's own paint is, so the game without the powers holds not one instruction of
  //  it and the watercolour game cannot see it at all. world/timefx.js.)
  const timeFx = LOOK.oil && MODE.powers ? makeTimeFx(null) : null;
  // (NOT a glaze: the bubble is laid in MARKS with gaps between them, in the scene pass, the same path the leaves
  //  in the air take -- see world/timefx.js. It was built as a glaze first and was invisible for it.)
  if (timeFx) { scene.add(timeFx.mesh); scene.add(timeFx.rip); }
  // (group D, design-weather 2579208, T2: a storm's rain shafts and its lightning, world/storms.js, behind ?rainshaft=1 /
  //  ?bolts=1 (or ?wx2=1); the oil look only. Its switches live in physics/wx2.js, and BOTH modules are fetched only
  //  when the address names one of those switches -- so on a branch or a game without them nothing is ever asked
  //  for, and the game without the switches loads nothing new. D's patch imported wx2.js at the top, which would have
  //  stopped the world loading wherever wx2.js is not yet merged: the look director's one change to it.)
  let storms = null;
  // (the new weather is the default: fetched in the oil look unless the address says ?weather=old; physics/wx2.js says
  //  whether the shafts and the bolts are on, and a program that does not compile switches itself off: wxguard.js)
  if (LOOK.oil && typeof location !== 'undefined' && !/[?&]weather=old(&|$)/.test(location.search || '')) {
    import('../physics/wx2.js').then(({ WX2 }) => (WX2.rainshaft || WX2.bolts ? import('./storms.js').then((m) => {
      storms = m.makeStorms(null, { shafts: WX2.rainshaft, bolts: WX2.bolts }); scene.add(storms.shafts); scene.add(storms.bolts);
    }) : null)).catch((e) => console.warn('storms.js: ' + e.message));
  }

  const sun = new THREE.Object3D();
  sun.name = 'pc-sun';
  sun.position.set(0, 0, 0);
  scene.add(sun);

  for (const id of BODY_IDS) {
    const root = new THREE.Group();
    root.name = 'body-' + id;
    scene.add(root);
    bodies.set(id, root);
    const bu = makeBodyUniforms();
    // (the oil look: how this world's ground is laid, a look's `oil.ground`: 'flow' (long strokes that run with the land) for worlds of ice, 'snow' (short broad strokes in the colours of ice and snow) for a world of snow)
    { const lk = getLook(id); if (lk && lk.oil) { if (lk.oil.ground === 'flow') bu.uGroundK.value.x = 1; if (lk.oil.ground === 'snow') { bu.uGroundK.value.x = 1; bu.uGroundK.value.z = 1; } if (lk.oil.grass != null) bu.uGroundK.value.y = lk.oil.grass; if (lk.oil.leaves != null) bu.uGroundK.value.w = lk.oil.leaves; } }
    bu.uBodyR.value = BODIES[id].radius;
    const look = getLook(id);
    if (id !== 'earth') { const hu = look.hue || [[1.0, 0.94, 0.86], [0.92, 0.93, 1.0]]; bu.uHueA.value.fromArray(hu[0]); bu.uHueB.value.fromArray(hu[1]); }
    const st = {
      id, root, bu, look, body: BODIES[id], clouds: null, cloudR: 0,
      terrain: new PlanetTerrain(id, root, bu, skyU),
      flora: null,
      forcedTime: null,
      camLocal: new THREE.Vector3(0, BODIES[id].radius * 4, 0),
      // WHERE THE EYE IS GOING, and how fast (worked out from the eye's own motion: see the lead below)
      camWas: null, camVel: new THREE.Vector3(), lead: new THREE.Vector3(),
      found: new Set(), ring: null, dab: null, farTier: 2, dabFade: 0,
      // how far the limb thins into the world's haze when seen from space: a world with little or no air keeps its
      // own wash to the edge (a pale rim on a dark ball reads as glass), looks.js `limb` says otherwise
      limbK: look.limb != null ? look.limb : Math.max(0, Math.min(1, (BODIES[id].atmosphereHeight || 0) / 700)),
    };
    // (a great pale marking laid on the globe from orbit: looks `heart` { over: biome id, size }; materials.js TERRAIN_FRAG)
    if (look.heart) { const S = getSurface(id), bi = S.biomes.findIndex((b) => b.id === look.heart.over), s0 = S.sites.find((x) => x.b === bi); if (s0) st.bu.uHeart.value.set(s0.x, s0.y, s0.z, look.heart.size || 0.4); }
    if (look.flora) st.flora = new Flora(id, root, bu);
    if (look.rings) { st.ring = makeRing(bu, BODIES[id].radius, look.rings); root.add(st.ring); }
    if (look.cloud > 0.05 && BODIES[id].atmosphereHeight > 0) {
      // seen from outside, the deck hugs the planet
      st.cloudR = BODIES[id].radius + ((look.deck && look.deck.height) || Math.min(BODIES[id].atmosphereHeight * 0.22, BODIES[id].radius * 0.045) + 60);
      // a great storm stands over the first site of the biome that names it
      let stormDir = null;
      if (look.deck && look.deck.storm) { const S = getSurface(id), bi = S.biomes.findIndex((b) => b.id === look.deck.storm.over), s0 = S.sites.find((x) => x.b === bi); if (s0) stormDir = s0; }
      st.clouds = makeCloudShell(bu, st.cloudR, look, stormDir);
      st.clouds.material.uniforms.uLimbCos.value = Math.sqrt(Math.max(0, 1 - (BODIES[id].radius / st.cloudR) ** 2));
      root.add(st.clouds);
    }
    state.set(id, st);
  }

  // ---- THE ANIMALS ---------------------------------------------------------------------------------------
  // One crowd (the drawing: world/beasts.js + render/beastmat.js) and one ledger of lives (the routines:
  // physics/fauna.js) a body, built the first time the eye is on that body and never rebuilt. The three
  // modules are already in hand by then (beastsReady, at the top of this file); if they are not, or the body
  // names no animals, nothing is made and nothing is drawn.
  // THE ORDER IS THE CONTRACT: faunaKinds hands each kind its `sp`, and the routines' rows and the crowd's
  // bodies both come off that one array in that one order, so an animal's number means the same thing on both
  // sides. data/looks/common.js says so in as many words.
  function makeBeasts(st) {
    if (st.beasts !== undefined) return;             // (null once tried and declined: try once, not every frame)
    if (!BEASTMOD) return;
    st.beasts = null;
    const kinds = faunaKinds(st.look, MODE.beasts);
    if (!kinds.length) return;
    const { B, M, F } = BEASTMOD;
    const shapes = faunaShapes(kinds).map((k) => Object.assign({ name: k.id }, k));
    const grav = st.body.gravity || 9.0;
    st.beasts = new B.Beasts({
      group: st.root, species: shapes, fov: 58,
      makeMaterial: (kind, info) => M.makeBeastMaterial(st.bu, Object.assign({}, info, {
        name: info.row && (info.row.name || info.row.id), gravity: grav,
      })),
      // how a near mesh's shadow twin is built, handed in so render/shadow.js never imports the creatures
      makeShadowMaterial: M.makeBeastShadowMaterial,
    });
    st.fauna = F.makeFauna({ rows: faunaLives(kinds), seed: 1 });
    // the one scratch sample and the one ground probe the routines ask thousands of times a second
    const _s = makeSample(0);
    st.faunaCtx = {
      bodyId: null, R: st.body.radius, g: grav, t: 0, day01: 0.5, day: st.body.dayLength || 1500, eye: null,
      groundAt(id, px, py, pz, o) {
        const S = getSurface(id), il = 1 / (Math.hypot(px, py, pz) || 1);
        S.sample(px * il, py * il, pz * il, _s, true);
        o.r = S.R + _s.h; o.lq = _s.lq === NOLQ ? F.NOLIQ : S.R + _s.lq;
        o.trees = _s.trees; o.under = _s.under; o.glade = _s.glade; o.canopy = _s.canopy; o.rock = _s.rock;
      },
    };
  }

  // A far world as a dab: one ball in the wash it shows from afar (its cloud deck, or the mean
  // of its grounds), lit by its own sun.
  function makeDab(st) {
    const d = st.look.deck, c = [0, 0, 0];
    if (d && d.a && d.b) { for (let k = 0; k < 3; k++) c[k] = d.a[k] * 0.55 + d.b[k] * 0.45; }
    else { const S = getSurface(st.id); for (const p of S.pal) for (let k = 0; k < 3; k++) c[k] += p.mid[k] / S.pal.length; }
    const m = makeWashMaterial({ bodyUniforms: st.bu, wet: 0.55, dry: 0, scale: st.body.radius * 0.9, id: 1 });
    m.uniforms.uColor.value.set(c[0], c[1], c[2]);
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(st.body.radius * 1.03, 3), m);      // (a little over the world: it covers it while both are drawn)
    mesh.name = 'dab-' + st.id; mesh.visible = false;
    st.root.add(mesh);
    return mesh;
  }

  let budgetMs = 5;
  // THE LOOK-AHEAD while flying (the owner, 2026-11-18). LEAD_T: how many seconds ahead of the eye the world is
  // built for. LEAD_MAX: the farthest that point may ever be, so that a very fast ship cannot ask for ground half a
  // world away. LEAD_MIN: the speed under which there is no lead at all (a walker is 4 m/s and a sprint 9, so this
  // is well clear of anything on foot). LEAD_SMOOTH: how long the speed takes to follow a change, so that a turn
  // does not whip the lead about. LEAD_CAP: a speed above this is a jump between worlds, a teleport or an arrival,
  // not travel, and is thrown away.
  // (THE BUILDING SHARE IS NOT RAISED WITH SPEED. It was, by up to three times, and the world's own budget test
  //  caught it at once: arriving on a world the camera moves a long way in one frame, the speed reads enormous, and
  //  a frame that should spend 5 ms spent 12.4. The slice is there to protect the frame and must not be spent to
  //  cover for arriving late. Being EARLIER is the fix, and that is all the lead is: the same work, in a better
  //  order. If the owner's phone still shows the world arriving after the ship, the measurement will say so and the
  //  share is raised then, deliberately, with a number from the device.)
  // (?lead=: how many seconds ahead, so a before-and-after pair can be measured without touching the code.
  //  0 is the world exactly as it was, building only for where the eye already is. PC_LEAD does the same for the
  //  harnesses, which have no address to read.)
  const LEAD_T = (() => {
    let v = 2.6;
    try { const q = new URLSearchParams(location.search).get('lead'); if (q != null && isFinite(+q)) v = Math.max(0, Math.min(8, +q)); } catch { /* no address */ }
    try { if (typeof process !== 'undefined' && process.env && process.env.PC_LEAD != null && isFinite(+process.env.PC_LEAD)) v = Math.max(0, Math.min(8, +process.env.PC_LEAD)); } catch { /* not node */ }
    return v;
  })();
  // (2026-11-22, THE OWNER: "I want things far away to be loaded in before I even get there".) LEAD_MIN was 14
  // m/s -- a flying speed -- so a player ON FOOT had no look-ahead at all and the world was built round where
  // they already stood, evenly in every direction, half of it behind them. It is 1.2 m/s now, which is a slow
  // walk, and the lead is never SHORTER than LEAD_NEAR metres, because 2.6 seconds at walking pace is ten metres
  // and ten metres is nothing. The work is the same work: it is the ORDER that changes, and what is in front is
  // built before what is behind.
  const LEAD_MAX = 900, LEAD_MIN = 1.2, LEAD_NEAR = 55, LEAD_SMOOTH = 0.35, LEAD_CAP = 400;
  // `?skystroke=` : how strongly EVERY world's sky is laid in brush strokes, over whatever its own look asks for
  // (0 none, 1 as the ice worlds have it). null: each world's own. For looking at it; the worlds' own numbers are
  // in data/looks/<world>.js.
  const SKY_STROKE = (() => {
    try { const q = new URLSearchParams(location.search).get('skystroke'); if (q != null && isFinite(+q)) return Math.max(0, Math.min(1.5, +q)); } catch { /* no address */ }
    return null;
  })();
  // `?mtnair=` : THE GROUND'S AIR MEASURED FROM THE LAND UNDER THE EYE, not from the body's base radius. 1 on,
  // 0 the air exactly as it was. See world.update (air01) for what it does and what it was measured to do.
  // THE OIL LOOK ONLY, because it is the oil look's own peaks that stand above the air: MEASURED over the real
  // surface in node, Earth's oil ground reaches 948 m with 13.5 % of it above the 440 m where its ground air
  // starts to open; the watercolour game's reaches 502 m with 0.29 % above it. The watercolour is the live game
  // and its share of this fault is a thirtieth of the oil look's, so it is left exactly as it is.
  const MTN_AIR = (() => {
    if (!LOOK.oil) return 0;
    try { const q = new URLSearchParams(location.search).get('mtnair'); if (q != null && isFinite(+q)) return +q ? 1 : 0; } catch { /* no address */ }
    try { if (typeof process !== 'undefined' && process.env && process.env.PC_MTNAIR != null && isFinite(+process.env.PC_MTNAIR)) return +process.env.PC_MTNAIR ? 1 : 0; } catch { /* not node */ }
    return 1;
  })();
  // THE SKY'S CEILING (2026-11-24, the weather group's design, docs/lead/WEATHER-DESIGN.md 4.2 A1 and 8.4 T1, built by
  // the look director). The owner flies up to a mile, and the sky turned to space -- black with stars -- between 440 m
  // and 920 m above the land on Earth (`space01`, 0.55 to 1.15 of the 800 m atmosphere): from a mile up it was night at
  // noon over a sunlit land. In the oil look the SKY now reads its own number, `skySpace01`: the eye's height above the
  // land, starting to go at SKYCEIL[0] and gone at SKYCEIL[1], which for Earth is 2,800 m and 6,000 m; every other
  // world with air keeps the same proportion of its own atmosphere (2,800 / 800 = 3.5 of it, 7.5 at the top) until its
  // own `weather.ceiling` row says otherwise (the weather group writes those, Earth first). What reads it: the sky
  // (`uAtmo.x`: its stars, its space, its gold), the aurora, the night key and the moon on the land, the dusk and night
  // grade, the far air under a closed sky and a ringed world's ring painted in its sky. What does NOT: the weather
  // (`air`, PHYSICS' numbers near the ground), the ground's own air (`air01`, the far-view group's and the look
  // director's L5, held), the limb seen from orbit and the leaves in the air. So the land and the sky now go to space
  // on different heights; that is said, and looked at, in docs/lead/LOOK-BUILD.md (T1).
  // `?skyceil=a,b` sets the two heights in metres for every world (for looking); `?skyceil=0` is the sky exactly as it
  // was. The watercolour game never reads it.
  const SKYCEIL = (() => {
    if (!LOOK.oil) return null;
    try {
      const q = new URLSearchParams(location.search).get('skyceil');
      if (q === '0') return null;
      if (q) { const p = q.split(',').map(Number); if (p.length === 2 && p.every(isFinite) && p[1] > p[0] && p[0] >= 0) return { given: p }; }
      if (q === '1') return { k: [3.5, 7.5] };
    } catch { /* no address */ }
    return LOOK.lightNew ? { k: [3.5, 7.5] } : null;      // (on; off with ?light=old: render/shared.js, the look director's switch)
  })();
  function skyCeiling(body, look) {
    if (SKYCEIL.given) return SKYCEIL.given;
    const c = look && look.weather && look.weather.ceiling;
    if (c && c.length === 2 && c[1] > c[0]) return c;
    const a = Math.max(1, body.atmosphereHeight || 1);
    return [a * SKYCEIL.k[0], a * SKYCEIL.k[1]];
  }
  // THE AIR'S TOP (2026-11-24: T1 reworked after the coordinator's review, with the far-view design's FV1 folded in, so
  // there is ONE change to where the air ends; docs/lead/FARVIEW-DESIGN.md FV1, docs/lead/LOOK-BUILD.md).
  // T1's ceiling was a fixed 3.5 to 7.5 of a world's atmosphere. It is now read off WHAT THE EYE SEES OF ITS WORLD:
  // the dip of the horizon below level, acos(R / (R + h)), with h the eye's height over the land under it. On the
  // ground the dip is nothing and the world is a floor; as the eye climbs the horizon falls away and the world
  // closes into a ball, and that -- not a height -- is when a painter's sky gives way to space. The sky stays a day
  // sky to a dip of 52 degrees and is space by 66 (Earth, 4 km across: 2.5 km and 6.0 km, which is T1's 2.8 and 6.0
  // brought a little lower; at the owner's mile the dip is 44 degrees, a day sky). A world's `weather.ceiling` row
  // and `?skyceil=a,b` still name heights outright.
  // And where a look turns it on (`oil.airTop`, Earth first: the far-view design checked Earth only) the same dip
  // carries FV1's four numbers: the ground's own air (`air01`, gone to space's clear air from a dip of 46 to 59
  // degrees, Earth 1.76 to 3.68 km, which is FV1's four times the old 440 to 920 m), the cloud deck seen from above
  // (it gathers with the sky's own turn to space instead of from 480 m, where it lay as paper cut-outs over the wood),
  // the relief's rounding toward the limb (from 0.6 radii up instead of 0.35), and the visibility, which keeps
  // growing above 160 m, 1.2 m for every metre up to 1,640 m more. Under 160 m none of FV1 changes anything at all:
  // every ramp reads 0 there exactly as before.
  // The sky's own bands are also laid from the TRUE horizon from the air (uSkyAir.z, sky.js): from a mile up the
  // horizon stands 44 degrees below level, and everything between it and level was one flat band of haze -- the
  // coordinator's flat grey-blue sky at 1 to 3 km. Now the zenith deepens to blue, the band low down is the pale
  // warm air, and the brush strokes run down to the limb. That turn is eased in from a dip of 10 to 17 degrees
  // (Earth 62 m to 180 m: the coordinator's ruling, so the sky over the wood is painted from 150 m too -- no view
  // between 62 m and 420 m had been approved by the owner); on foot, where the approved views are, nothing moves.
  // `?airtop=0` is T1 exactly as it was committed (fixed heights, no FV1, no remapped bands); the watercolour game
  // never reads any of it. (`?light=old` turns all of this, and T1's ceiling itself, off together: render/shared.js.)
  const AIRTOP = (() => { if (!LOOK.oil) return 0; try { const q = new URLSearchParams(location.search).get('airtop'); if (q != null && isFinite(+q)) return +q ? 1 : 0; } catch { /* no address */ } return LOOK.lightNew ? 1 : 0; })();      // (on; off with ?light=old)
  const DEG = 180 / Math.PI;
  const dipOf = (h, R) => (h > 0 ? Math.acos(R / (R + h)) * DEG : 0);
  const airTopOn = (look) => AIRTOP && look && look.oil && look.oil.airTop;
  // THE WEATHER GROUP'S HOOKS (WEATHER-DESIGN.md 8.4 T1 b-d): the 3D clouds (`src/world/clouds.js`, createClouds(scene),
  // update(dt, camL, root, sun, fields, uniforms), eyeInCloud01, renderShadow) and the weather field's textures
  // (`src/world/wxfield.js`, update(fields)). Neither file exists yet: they are group D's (W1) to write. So both are
  // fetched on first use, and only where `?clouds3d=` asks (default 0 until W1's first commit flips the default below,
  // one line, with the look director's leave): a module that is not there is never asked for, so no request fails.
  // (THE CLOUDS' FLIP, with the weather group's: the 3D clouds are the oil look's default; ?clouds3d=0 the opt-out, and
  //  ?weather=old, the old weather, takes them out with the rest)
  const CLOUDS3D = (() => { if (!LOOK.oil) return 0; try { const a = new URLSearchParams(location.search), q = a.get('clouds3d'); if (q != null && isFinite(+q)) return Math.max(0, +q); if (a.get('weather') === 'old') return 0; } catch { /* no address */ return 0; } return 1; })();
  const WXHOOK = { asked: false, clouds: null, wxfield: null };
  function askWeatherModules() {
    if (WXHOOK.asked || !CLOUDS3D) return; WXHOOK.asked = true;
    import('./clouds.js').then((m) => { if (m && m.createClouds) WXHOOK.clouds = m.createClouds(scene); }).catch((e) => console.warn('clouds.js: ' + e.message));
    import('./wxfield.js').then((m) => { if (m && m.createWxField) WXHOOK.wxfield = m.createWxField(); else if (m && m.update) WXHOOK.wxfield = m; }).catch((e) => console.warn('wxfield.js: ' + e.message));
  }
  // The wash clock (s): what washes in, eases and grows runs on it. It follows the game's own frame time
  // while the game's clock runs (a test that steps the clock sees what a player sees at that pace) and the
  // wall's when the game's clock stands (so a held picture still settles).
  let washNow = 1, washWall = 0;
  // An arrival: the eye is somewhere it was not a frame ago (a first frame low over a world, a leap of
  // more than 60 m). Streaming has nothing to ease from there, so the picture is held as bare paper
  // while the land is laid under it at full speed, and then comes up out of the paper as one
  // (SHEET.laid, post.js). `busy` stays above 0 until it has.
  const veil = { on: false, lift: -1, wall: 0, frames: 0, calm: 0 };
  const VEIL_LIFT = 1.3;      // seconds the picture takes to come up
  const _camL = new THREE.Vector3();
  const prof = { terrain: 0 };
  let physics = null;
  let lastActive = null;
  const lighting = { bodyId: null, sunElevation: 1, hours: 12, dayness: 1, altitude: 0, space01: 0, skySpace01: 0 };
  const _storm = new THREE.Vector3(), _dust = new THREE.Vector3(), _pale = new THREE.Vector3(), _white = new THREE.Vector3(1, 1, 1);
  const _fogC = new THREE.Vector3();
  const dustOf = new Map();   // body -> { biomeId: the pigment its dust carries (the mid ground wash) }
  function dustColour(st, weights, out) {
    let m = dustOf.get(st.id);
    if (!m) { m = {}; const S = getSurface(st.id); S.biomes.forEach((b, i) => { m[b.id] = S.pal[i].mid; }); dustOf.set(st.id, m); }
    let r = 0, g = 0, b = 0, w = 0;
    for (const id in weights) { const c = m[id], k = weights[id]; if (c && k) { r += c[0] * k; g += c[1] * k; b += c[2] * k; w += k; } }
    return w > 0 ? out.set(r / w, g / w, b / w) : out.set(0.9, 0.8, 0.66);
  }
  // PHYSICS' draw kits (rain, snow, dust, rings, prints) with the painter's materials. They are
  // built when PHYSICS is handed over and brought up to date just before each frame is painted.
  let kits = null, kitsWanted = true, kitsP = null;
  // Fresh snow. PHYSICS' `snow` also counts the standing cover of cold places (it is 1 on the
  // alpine meadow in fair weather); that cover is already in each biome's painting (snow
  // peaks, frost fields). What the weather adds is what has fallen lately: it gathers while
  // snow falls and is gone a few minutes after, never more than PHYSICS says lies there.
  let freshSnow = 0;
  const inksOf = new Map();   // body -> { biomeId: 16 inks }
  function kitInks(st, weights) {
    let m = inksOf.get(st.id);
    if (!m) { m = {}; const S = getSurface(st.id); S.biomes.forEach((b, i) => { m[b.id] = biomeInks(S.pal[i], b.liquid && b.liquid.color); }); inksOf.set(st.id, m); }
    for (let i = 0; i < 16; i++) {
      let r = 0, g = 0, b = 0, w = 0;
      for (const id in weights) { const c = m[id] && m[id][i], k = weights[id]; if (c && k) { r += c[0] * k; g += c[1] * k; b += c[2] * k; w += k; } }
      if (w > 0) KIT_PALETTE[i].set(r / w, g / w, b / w);
    }
  }
  // (the powers, move water) The parted channel, for the water's vertex program (shared.js uPwChanA, uPwChanB): where
  // it begins FROM THE EYE and the way it runs, in the body's axes, read from the physics' list of the explorer's wind
  // (a shape of kind 5: physics/powers.js KIND.part). One channel is drawn: the first in the list.
  function setParted(st) {
    const A = G.uPwChanA.value, W = physics && physics.winds;
    A.w = 0;
    if (!W) return;
    for (let i = 0; i < W.count; i++) {
      const s = W[i];
      if (s.kind !== 5 || s.bodyId !== st.id || !(s.len > 0.02)) continue;
      A.set(s.px - st.camLocal.x, s.py - st.camLocal.y, s.pz - st.camLocal.z, s.radius);
      G.uPwChanB.value.set(s.dx, s.dy, s.dz, s.len);
      return;
    }
  }
  function buildKits() {
    if (!physics || !kitsWanted || kits) return;
    const P = physics;
    kitsP = import('../physics/three/index.js').then((K) => {
      if (physics !== P || kits) return;
      // the painter's draw table: PHYSICS' set for this pipeline (marks no smaller than three
      // internal pixels survive the brush), rain a little broader and longer: a few strokes
      const D = K.DRAW_PAINTED, draw = {};
      for (const k in D) draw[k] = { ...D[k] };
      // (PAINTER 16: rain is many long thin strokes, all one way, as a painter lifts it out with the edge of a damp brush.
      // It was 6.5 cm by a metre and never under 5 px wide: at 20 m a stroke 5 px by 13, and the expander draws one in
      // six of what it has to widen, so a 23 mm/h thunderstorm showed some thirty stubby rectangles, none of which read.
      // A broad nominal width with a cap in pixels keeps every stroke about 2.6 px wide at any distance and nothing is
      // thinned away; twice the exposure and the length; the glaze is laid after the brush, so thin strokes survive)
      draw.rain = { ...D.rain, width: 0.25, exposure: 0.26, minPx: 2.4, maxPx: 2.8, maxLen: 2.4, share: 0.5, vary: 0.35 };      // (the share drawn follows how hard it rains; vary: each drop its own number, for its stroke's length and breaks)
      draw.snow = { ...D.snow, size: 0.07, minPx: 3.5, maxPx: 6.5, varySize: 0.5 };
      // (leaves in a gust were a handful of one-pixel specks: thin tumbling marks a hand long, never under 10 px;
      // spray a short fleck, half as long as the rain's stroke)
      // (inked: the powers' pale strokes of air, physics/three/kits.js. fire*/smoke*: a TONGUE and a PUFF are laid
      //  wider and longer than a strand of air -- at the strand's own width a tongue was 8 cm across and 80 cm
      //  long, a blade of grass, and a burning bank was a field of them: seen 2026-11-22, three/expand.js.)
      draw.leaves = { ...D.leaves, size: 0.27, minPx: 10, inked: MODE.powers, ...(MODE.powers ? { wisp: 0.11, wispMin: 0.8, wispMax: 2.4, wispWide: 0.3,
        fireMat: FIRE_MATS.flame, fireWide: 1.5, fireLong: 1.25, smokeMat: FIRE_MATS.smoke, smokeWide: 2.2, smokeLong: 1.1 } : null) };
      // (spray as flecks of 4 px was a glitter over the surf: a soft pale blot half a metre wide, never under 14 px,
      // so that the drops off a crest run together into a wisp, and a storm's spray is told from its rain)
      draw.spray = { ...D.spray, width: 0.5, exposure: 0.05, maxLen: 1.0, minPx: 14 };
      kits = K.createPhysicsKits(P, { makeMaterial: (kind, info) => makeKitMaterial(kind, info, { shapeGlsl: K.SHAPE_GLSL }), weather: { draw } });
      for (const o of kits.objects) if (o.material && o.material.userData.pcGlaze && !GLAZES.includes(o)) GLAZES.push(o);
    }).catch((e) => console.warn('weather kits not available: ' + e.message));
  }
  // one pixel of the scene pass at one metre (the near strokes are never thinner than the brush)
  let nearPixel = 0.002;
  FRAME_HOOKS.push((camera, info) => { if (camera.isPerspectiveCamera && info.internalHeight) nearPixel = 2 * Math.tan(camera.fov * Math.PI / 360) / info.internalHeight; });
  // the sky's glaze: the pulse drive's streaks run out from where the ship is heading (the
  // ship's model says when the drive is on; at a full cruise in space a faint set of drags)
  const _fq = new THREE.Quaternion();
  let glazeT = -1;
  FRAME_HOOKS.push((camera) => {
    const u = skyGlaze.material.uniforms, now = G.uTime.value, dt = glazeT < 0 ? 0 : Math.min(0.1, Math.max(0, now - glazeT));
    glazeT = now;
    const on = MOTION.pulse && performance.now() - MOTION.pulseAt < 600 ? 1 : 0;
    if (MOTION.given != null) MOTION.pulse01 = MOTION.given;      // (the game says how far the drive has spooled)
    else {
      MOTION.pulse01 += (on - MOTION.pulse01) * (dt > 0 ? 1 - Math.exp(-dt / 0.45) : 1);
      if (MOTION.pulse01 < 0.002 && !on) MOTION.pulse01 = 0;
    }
    const cruise = THREE.MathUtils.smoothstep(MOTION.speed01, 0.85, 1.0) * MOTION.space01 * 0.16;
    const S = Math.max(MOTION.pulse01, cruise);
    u.uStreak.value.set(S, now * 0.9, nearPixel, 0);
    let ship = null;
    if (S > 0.003) for (const o of scene.children) if (o.userData && o.userData.pcCaster === 'ship' && o.visible) { ship = o; break; }
    if (ship) u.uTravel.value.set(0, 0, -1).applyQuaternion(ship.getWorldQuaternion(_fq));
    else camera.getWorldDirection(u.uTravel.value);
    // (nothing to lay by day on the ground: the object sits the frame out)
    skyGlaze.visible = S > 0.003 || skyU.uAtmo.value.x > 0.001 || skyU.uAtmo.value.y < 0.999;
    glazeWhy = `S ${S.toFixed(3)} space ${skyU.uAtmo.value.x.toFixed(3)} day ${skyU.uAtmo.value.y.toFixed(4)} pulse ${MOTION.pulse01.toFixed(3)} speed ${MOTION.speed01.toFixed(2)}`;
  });
  FRAME_HOOKS.push((camera, info) => {
    if (!kits) return;
    const id = physics && physics.here && physics.here.bodyId, root = id && bodies.get(id);
    if (root && id === lastActive) kits.update(root, camera, info.internalHeight);
    else for (const o of kits.objects) o.visible = false;
  });
  const tmpKey = { zenith: new THREE.Vector3(), horizon: new THREE.Vector3(), haze: new THREE.Vector3(), glaze: new THREE.Vector3(), light: new THREE.Vector3(), grade: new THREE.Vector3(), cloudShade: new THREE.Vector3() };

  function blendKeys(look, wDay, wDawn, wDusk, wNight) {
    const s = look.sky;
    for (const f of Object.keys(tmpKey)) {
      // (the oil look may give a world its own night: the look's oil.night, key by key)
      const a = s.day[f], b = s.dawn[f], c = s.dusk[f], d = (LOOK.oil && look.oil && look.oil.night && look.oil.night[f]) || s.night[f];
      tmpKey[f].set(
        a[0] * wDay + b[0] * wDawn + c[0] * wDusk + d[0] * wNight,
        a[1] * wDay + b[1] * wDawn + c[1] * wDusk + d[1] * wNight,
        a[2] * wDay + b[2] * wDawn + c[2] * wDusk + d[2] * wNight);
    }
  }

  function sunForHours(st, hours, out) {
    // local frame at the camera
    _up.copy(st.camLocal).normalize();
    _east.crossVectors(Y, _up);
    if (_east.lengthSq() < 1e-6) _east.set(1, 0, 0);
    _east.normalize();
    _north.crossVectors(_up, _east);
    const H = ((hours - 12) / 24) * Math.PI * 2;
    const tilt = 0.56 * (_up.y >= 0 ? 1 : -1);
    out.copy(_up).multiplyScalar(Math.cos(H) * Math.cos(tilt))
      .addScaledVector(_north, -Math.cos(H) * Math.sin(tilt))
      .addScaledVector(_east, -Math.sin(H));
    return out.normalize();
  }

  let frameNo = 0, lastWall = 0, wallDt = 16, fixedSlice = false;
  const SKY_KEYS = ['cloud', 'overcast', 'haze', 'fog', 'dust', 'wet', 'snow', 'rain', 'snowfall', 'storm', 'fresh'];
  const skyEase = { on: false, body: null, v: {} };
  function update(dt, cameraPos, activeBodyId) {
    frameNo++;
    if (warm && ++warmFrames > 30) dropWarm();      // (the prewarm's compile has long been made)
    const nowW = performance.now();
    const washStep = dt > 0 ? Math.min(dt, 0.1) : washWall ? Math.min(0.1, Math.max(0.02, (nowW - washWall) / 1000)) : 0;
    washNow += washStep;
    washWall = nowW;
    // the frame time, smoothed over about twenty frames: one long frame changes nothing
    wallDt += ((lastWall ? Math.min(1000, nowW - lastWall) : 16) - wallDt) * 0.05; lastWall = nowW;
    const active = activeBodyId && state.has(activeBodyId) ? state.get(activeBodyId) : null;
    // (?flow=1: the drainage field for a world the eye has arrived at. It is built once -- 79 ms on Earth, at
    //  the moment the arrival veil is up -- and every call after that returns the same field in 0.007 ms.)
    if (DRAIN && active) DRAIN.ensureDrainage(active.id);
    if (MODE.water && MODE.water.on && !waterAsked) { waterAsked = true; import('./waterhooks.js').then((m) => { WATERH = m; }).catch(() => {}); }
    if (WATERH && active) WATERH.ensureWater(active.id);      // (before any patch of a world the eye has just reached is built)
    // PHYSICS' flora field for the body it is running on (it has already updated this frame)
    syncPhysFlora(physics && physics.fields && active && (!physics.here || !physics.here.bodyId || physics.here.bodyId === active.id) ? physics.fields.flora : null);
    const physHere = physics && physics.fields && active && (!physics.here || !physics.here.bodyId || physics.here.bodyId === active.id);
    syncPhysWater(physHere ? physics.fields.water : null);
    PHYSW.uWaveLod.value = QUALITY.level === 0 ? 0.6 : 1;
    // A far world that cannot be seen is not drawn: one wholly under the horizon of the world we
    // stand on, or behind its closed sky (it used to be submitted all the same: Neptune behind
    // the thunderstorm at the Earth spawn was 24 k triangles and 13 draw calls of nothing).
    let hzn = -1, closedSky = false, farVeil = 0;
    if (active) {
      // (R1 W2.3: the root's own world matrix, and its parents'; not every mesh under it, which the renderer brings up to
      // date itself before it draws: two forced walks of the whole tree a frame were a quarter of world.update)
      active.root.updateWorldMatrix(true, false);
      _camL.copy(cameraPos); active.root.worldToLocal(_camL);
      if (!active.camPrev) active.camPrev = new THREE.Vector3(1e9, 0, 0);
      // (arrival.js: a leap the frame before does not explain; a fast ship at a low frame rate is not an arrival)
      const seenLast = active.seenFrame === frameNo - 1, leap = active.camPrev.distanceTo(_camL);
      if (_camL.length() - active.body.radius < 2500 && isArrival(leap, active.leapPrev || 0, seenLast)) {
        veil.on = true; veil.lift = -1; veil.wall = nowW; veil.frames = 0; veil.calm = 0;
      }
      active.leapPrev = seenLast ? leap : 0;
      active.camPrev.copy(_camL); active.seenFrame = frameNo;
      active.root.getWorldPosition(_hup);
      _hup.subVectors(cameraPos, _hup);
      const cr = _hup.length();
      if (cr > 1) {
        _hup.divideScalar(cr);
        hzn = Math.PI / 2 + Math.acos(Math.min(1, (active.body.radius * 0.92) / cr));    // (the lowest ground there could be)
        // (a far world is veiled by the cloud in front of it: `farVeil` runs to 1 as the sky closes
        // or the storm cloud comes over, and only then is the world left out)
        farVeil = lastActive === active.id ? THREE.MathUtils.smoothstep(Math.max(skyU.uWxSky.value.x, skyU.uWxSky.value.y) * (1 - skyU.uAtmo.value.x), 0.06, 0.6) : 0;
        closedSky = farVeil > 0.985;
      }
    }
    for (const st of state.values()) {
      const root = st.root;
      root.updateWorldMatrix(true, false);
      // tier 2: the world itself; 1: a dab (one small washed ball: what a brush makes of a disc a
      // few pixels across, where the terrain was 14 k to 25 k triangles); 0: nothing
      let tier = 2;
      if (st !== active) {
        root.getWorldPosition(_v).sub(cameraPos);
        const dist = Math.max(1, _v.length()), rpx = st.body.radius / dist / nearPixel;
        // (between 8 and 12 px across the ball thins away over the world itself: no swap in one frame)
        tier = rpx < 1.3 ? 0 : rpx < 8 ? 1 : 2;
        st.dabFade = rpx < 12 ? 1 - THREE.MathUtils.smoothstep(rpx, 8, 12) : 0;
        if (hzn > 0 && tier) {
          const reach = st.body.radius * (st.ring ? 2.6 : 1.12) + (st.body.atmosphereHeight || 0);
          const fromUp = Math.acos(Math.max(-1, Math.min(1, _v.dot(_hup) / dist)));
          if (closedSky || fromUp - Math.asin(Math.min(1, reach / dist)) > hzn) tier = 0;
        }
      }
      st.farTier = tier;
      const seen = tier === 2;
      st.terrain.group.visible = seen;
      if (st.ring) st.ring.visible = tier > 0 && !(st === active && lighting.bodyId === st.id && (lighting.skySpace01 != null ? lighting.skySpace01 : lighting.space01) < 0.55);
      const dabOn = st !== active && tier > 0 && st.dabFade > 0.004;
      if (dabOn && !st.dab) st.dab = makeDab(st);
      if (st.dab) { st.dab.visible = dabOn; if (dabOn) st.dab.material.uniforms.uFade.value = st.dabFade; }
      root.getWorldQuaternion(_q);
      // camera in body-local coordinates
      st.camLocal.copy(cameraPos);
      root.worldToLocal(st.camLocal);
      // THE LEAD: a point LEAD_T seconds ahead of the eye along its own travel (the owner, 2026-11-18: "I want
      // things to be there before you get there even if your flying fast"). It is worked out HERE, from where the
      // eye was last frame, because nothing else in the world is told the ship's speed; it is smoothed over about a
      // third of a second so that a turn does not whip it about, and it is capped so that it can never ask for the
      // far side of a world. Under LEAD_MIN metres a second -- walking, standing, drifting -- there is no lead at
      // all and every decision below is the one it always was. The lead decides only WHAT IS BUILT AND WHEN, never
      // what is drawn or how: uCamLocal, the tiers, every range and every shader still see the eye itself.
      if (st.camWas) {
        const idt = dt > 1e-4 ? 1 / dt : 0;
        _v.copy(st.camLocal).sub(st.camWas).multiplyScalar(idt);
        if (_v.lengthSq() > LEAD_CAP * LEAD_CAP) _v.set(0, 0, 0);   // a jump between worlds, a teleport, an arrival: not travel
        const k = Math.min(1, dt / LEAD_SMOOTH);
        st.camVel.lerp(_v, k);
      } else st.camWas = new THREE.Vector3();
      st.camWas.copy(st.camLocal);
      const spd = st.camVel.length();
      st.leadOn = LEAD_T > 0 && spd > LEAD_MIN;
      if (st.leadOn) st.lead.copy(st.camVel).multiplyScalar(Math.min(Math.max(LEAD_T, LEAD_NEAR / spd), LEAD_MAX / spd)).add(st.camLocal);
      if (MODE.powers && st === active) setParted(st);      // (the powers, move water)
      // (the powers, fire: which few of the record's scorch marks the ground paints, for the world the eye is on.
      //  Once a frame, before the ground is drawn, exactly as the water's channel above.)
      if (MODE.powers && MODE.oil && st === active) syncBurnt(st.id, st.camLocal);
      // (the powers, fire: and where a fire is burning NOW, for the warm light it throws on the ground, the plants
      //  and the grass round it - beside the scorch above, once a frame, before the ground is drawn. With nothing
      //  alight it is one comparison.)
      if (MODE.powers && MODE.oil && st === active) syncFireGlow(physics && physics.particles && physics.particles.system ? physics.particles.system.fires : null, st.id, st.camLocal);
      // (from orbit the limb closes on the mean sphere: chunks.js pcRound. Full relief to a third of a radius up, a quarter
      // of it from 0.8 radii (at a third Earth's alpine range still stood off the limb as a bump); about the sea's level where the world has one, so a coast stays a coast)
      { const R = st.body.radius, r0 = st.body.atmosphereHeight > 0 && airTopOn(st.look) ? 0.6 : 0.35;      // (FV1: from 0.6 radii where the look turns the air's top on)
        st.bu.uRound.value.set(0.75 * THREE.MathUtils.smoothstep(st.camLocal.length() - R, R * r0, R * 0.8), R + (st.look.seaLevel || 0)); }
      // sun direction
      const bu = st.bu;
      if (st.forcedTime != null) {
        sunForHours(st, st.forcedTime, bu.uSunDirL.value);
        bu.uSunDirW.value.copy(bu.uSunDirL.value).applyQuaternion(_q);
      } else {
        root.getWorldPosition(_v);
        sun.getWorldPosition(_v2);
        bu.uSunDirW.value.copy(_v2.sub(_v)).normalize();
        bu.uSunDirL.value.copy(bu.uSunDirW.value).applyQuaternion(_q.clone().invert());
      }
      const isActive = st === active;
      if (st.clouds) {
        // the deck gathers as you leave the atmosphere and thins away as you come down through it
        // (FV1, where the look turns the air's top on: the deck gathers with the sky's own turn to space, a dip of 52 to
        // 66 degrees, not from 480 m, where it lay over the wood as paper cut-outs below the eye)
        const a01 = st.body.atmosphereHeight > 0 && airTopOn(st.look)
          ? THREE.MathUtils.smoothstep(dipOf(st.camLocal.length() - st.body.radius, st.body.radius), 52, 66)
          : THREE.MathUtils.smoothstep(st.camLocal.length() - st.body.radius, st.body.atmosphereHeight * 0.6, st.body.atmosphereHeight * 1.6);
        st.clouds.visible = seen && a01 > 0.02;
        const cu = st.clouds.material.uniforms.uCloud.value;
        // banded worlds close into a full deck seen from outside
        cu.x = (st.look.bands ? 1 : st.look.cloud) * a01; cu.y = Math.max(900, st.body.atmosphereHeight * 3.2);
      }
      st.terrain.detail = isActive;
      // THE TURN OF THE YEAR (the owner, 2026-11-19: the forest's leaves must go from summer to autumn). The year
      // moves on the world being played, and every world's plants are told where it stands -- so a wood left behind
      // and come back to has gone on turning, as it should have. setSeason does nothing at all unless the season
      // has moved, and nothing ever on a world whose look gives its plants only one dress.
      if (st.flora) st.flora.setSeason(isActive ? stepSeason(dt) : SEASON.t);
      if (isActive && LOOK.oil) OIL.uLookG.value.y = (LOOK.treeVar || 0) * (1 - Math.min(1, Math.max(0, SEASON.t)));      // (each summer tree its own green: chunks.js pcSummerTree)
      // One shared time slice per frame. When terrain and flora both have work they take
      // turns at going first, so no frame pays for a full slice of each.
      // (when frames are already very slow, as in software rendering, building is given a
      // share of the frame instead of a fixed few milliseconds, or nothing would ever settle)
      const tb = performance.now(), slice = (wallDt > 80 && !fixedSlice ? Math.max(budgetMs, Math.min(220, wallDt * 0.3)) : budgetMs) * 0.8;
      if (st.flora && !st.flora.groundReady) st.flora.groundReady = (f, u, v) => veil.on || st.terrain.settledAt(f, u, v);
      const lead = isActive && st.leadOn ? st.lead : null;
      const sliceF = slice;
      if (isActive && st.flora && (frameNo & 1) && st.flora.queue.length > 0 && st.terrain.busy > 0) {
        st.flora.update(st.camLocal, true, sliceF, washNow, lead);
        st.terrain.update(st.camLocal, Math.max(0, sliceF - (performance.now() - tb)), washNow, veil.on, lead);
      } else {
        st.terrain.update(st.camLocal, isActive ? sliceF : 0, washNow, veil.on, lead);
        if (isActive) { const tt = performance.now() - tb; if (tt > prof.terrain) prof.terrain = tt; }
        if (st.flora) st.flora.update(st.camLocal, isActive, isActive ? Math.max(0, sliceF - (performance.now() - tb)) : 0, washNow, lead);
      }
      if (!isActive) {
        if (st.near) st.near.update(st.camLocal, false);
        // far bodies: plain daylight; seen through the air of the world we stand on they are
        // veiled by its sky (a pale disc by day, as the moon is), clear at night and from space
        // (the re-fix, below the edge of the air: the veil follows the sky's own two washes there (sky.js: the day's sky
        // run out toward paper, the indigo of space coming down from the zenith). A far world whose ground is still the
        // thin pale sky keeps the day's veil, into that pale wash; it clears as the indigo comes down over it. The veil
        // was thinned by the altitude alone and into the blue of the ground's sky: at 600 m over the Earth a far world
        // was a dark grey dot on a paper-pale sky. On the ground and in space nothing changes.)
        let skyVeil = 0, thinK = 0;
        if (active && lastActive === active.id) {
          const spA = skyU.uAtmo.value.x, day = skyU.uAtmo.value.y;
          let inSp = spA >= 0.999 ? 1 : 0;
          if (spA > 0.001 && spA < 0.999) {
            root.getWorldPosition(_v2).sub(cameraPos);
            const eB = hzn > 0 ? _v2.dot(_hup) / Math.max(1, _v2.length()) : 1;
            // (the sky's edge, sky.js spEdge, taken a little higher: the edge wanders by a fifth, and a world shown clear must lie on indigo)
            const spEdge = THREE.MathUtils.lerp(1.30, -0.60, THREE.MathUtils.smoothstep(spA, 0.04, 1.0));
            inSp = Math.max(THREE.MathUtils.smoothstep(eB, spEdge + 0.10, spEdge + 0.36), THREE.MathUtils.smoothstep(spA, 0.8, 0.999));      // (and no step as the air ends)
            thinK = THREE.MathUtils.smoothstep(spA, 0, 0.8) * 0.80 * day * (1 - inSp);
          }
          // (and as that sky pales the same share of the world's own wash would stand darker against it: a little more veil,
          // so the mark is never stronger than it is from the ground. Measured at quality 0, the darkest of the dab against
          // its sky, in 255ths: 27 from the ground, 34 at 600 m without this)
          skyVeil = (1 - inSp) * day * 0.72 + 0.15 * thinK;
        }
        if (skyVeil > 0.01 || farVeil > 0.01) {
          bu.uFog.value.set(1, 6, Math.max(skyVeil, farVeil), st.limbK);
          bu.uHaze.value.copy(skyU.uSkyZenith.value).lerp(skyU.uSkyHorizon.value, 0.45);
          if (thinK > 0.001) { const h = bu.uHaze.value; h.x += (0.985 - h.x) * thinK; h.y += (0.98 - h.y) * thinK; h.z += (0.965 - h.z) * thinK; }
          // (behind a storm cloud it is lost into the cloud's own wash, not into the pale sky)
          if (farVeil > 0.01) bu.uHaze.value.lerp(skyU.uStormWash.value, Math.min(1, skyU.uWxSky.value.y * 1.25) * farVeil * 0.85);
        }
        else bu.uFog.value.set(1e-7, 6, 0, st.limbK);
        bu.uDayness.value = 1; bu.uMoon.value = 0; bu.uWx.value.set(0, 0, 0, 0); bu.uStorm.value = 0; bu.uHazeUp.value.w = 0;
      }
    }
    if (active) {
      const st = active, bu = st.bu, look = st.look, body = st.body;
      const camR = st.camLocal.length();
      _up.copy(st.camLocal).normalize();
      const here = sampleSurfacePure(st.id, _up.x, _up.y, _up.z);
      const ground = here.radius;
      // the near ground: one layer of strokes round the eye (built on first use, in what is left of the slice)
      if (!st.near) {
        st.near = new NearGround(st.id, st.root, bu);
        // (strokes come last: when the ground under the eye has settled and what stands on it has been laid)
        st.near.groundReady = (f, u, v) => veil.on || (st.terrain.settledAt(f, u, v) && !(st.flora && (st.flora.held.length || washNow - st.flora.lastRelease < 0.3)));
      }
      st.near.update(st.camLocal, true, camR - ground, Math.max(0.6, wallDt > 80 && !fixedSlice ? Math.min(110, wallDt * 0.15) : budgetMs * 0.25), washStep, nearPixel);
      // the held picture: it comes up when nothing is left to lay (or, on a machine too slow for that, after 20 s and 240 frames)
      if (veil.on) {
        veil.frames++;
        if (veil.lift < 0) {
          const left = st.terrain.busy + (st.flora ? st.flora.queue.length + st.flora.held.length : 0) + st.near.pending;
          veil.calm = left === 0 ? veil.calm + 1 : 0;
          if (veil.calm >= 2 || (nowW - veil.wall > 20000 && veil.frames > 240)) veil.lift = washNow;
          SHEET.laid = 0;
        } else {
          SHEET.laid = Math.min(1, (washNow - veil.lift) / VEIL_LIFT);
          if (SHEET.laid >= 1) veil.on = false;
        }
      } else SHEET.laid = 1;     // (in slow frames a share of the frame, like the terrain)
      // some biomes are mistier than others: blend the visibility by what is under the camera
      // and some lie in a lasting twilight (a ring's shadow, a storm wall, a crater that never sees the sun)
      let mist = 0, twi = 0, aur = 0, bank = 0, fall = 0;
      for (const b of look.biomes) {
        const w = here.biomeWeights[b.id];
        if (!w) continue;
        aur += w * (b.aurora || 0);
        fall += w * (b.autumn ? 1 : 0);
        bank += w * (b.bank != null ? b.bank : (look.bank || 0));      // (PAINTER 19: a thick fog lies in banks, chunks.js pcFogBank)
        let m = b.mist || 1;
        // fog lying in the low ground: thick below its level, clear above it
        if (b.t && b.t.fog) m *= 0.2 + 0.8 * THREE.MathUtils.smoothstep(camR - body.radius, b.t.fog[0] - b.t.fog[1] * 0.5, b.t.fog[0] + b.t.fog[1]);
        mist += w * m; twi += w * (b.twilight || 0);
      }
      mist = mist || 1;
      const alt = camR - ground;
      const atmH = Math.max(1, body.atmosphereHeight || 1);
      // HOW FAR TOWARD SPACE THE EYE IS. This was measured from SEA LEVEL (camR - body.radius) while the
      // ground's own air, since v34, is measured from THE LAND UNDER THE EYE. MEASURED 2026-11-23 in the
      // gallery, 420 m over the alpine meadow at noon with the sun 48 degrees up: the eye stood 830 m over the
      // datum on a 410 m range, so the SKY read 0.909 of the way to space -- black, with stars -- while the
      // GROUND read thick air and 2,600 m of visibility. A sunlit landscape under a midday starfield.
      // Earth's peaks were doubled to 968 m on the 19th and her air is 800 m, so a range stands clean through
      // the sky; that is the real cause and it is older than this change, but until v34 the ground went dark
      // with the sky and the two at least agreed. With the mountain air on, the sky now reads the same height
      // the ground does. ?mtnair=0 gives back exactly the old pair.
      const spaceH = MTN_AIR ? alt : camR - body.radius;
      // (FV1, where the look turns the air's top on: space by the horizon's dip, as the ground's air below -- AIRTOP above)
      const dip = dipOf(alt, body.radius), fv1 = body.atmosphereHeight > 0 && airTopOn(look);
      const space01 = body.atmosphereHeight > 0 ? (fv1 ? THREE.MathUtils.smoothstep(dip, 46, 59) : THREE.MathUtils.smoothstep(spaceH, atmH * 0.55, atmH * 1.15)) : 1;
      // (the SKY's own number in the oil look: SKYCEIL above. Where it is off, or on an airless world, it is space01.)
      const skySpace01 = SKYCEIL && body.atmosphereHeight > 0 ? (() => {
        if (AIRTOP && !SKYCEIL.given && !(look.weather && look.weather.ceiling)) return THREE.MathUtils.smoothstep(dip, 52, 66);
        const c = skyCeiling(body, look); return THREE.MathUtils.smoothstep(alt, c[0], c[1]);
      })() : space01;
      // (the sky's bands from the true horizon: its dot(view, up), eased in from a dip of 10 to 17 degrees; sky.js)
      if (skyU.uSkyAir) {
        const hk = body.atmosphereHeight > 0 ? THREE.MathUtils.smoothstep(dip, 10, 17) : 0;      // (Earth 62 m to 180 m)
        skyU.uSkyAir.value.z = AIRTOP ? -Math.sin(dip / DEG) * hk : 0;
        skyU.uSkyAir.value.w = LOOK.oil ? hk : 0;      // (the golden hour's painted rings come in with the same height: sky.js)
      }
      // (high up a dark stroke takes less of the air, chunks.js pcAtmosV: from a dip of 27 to 35 degrees, Earth about 500 m
      //  to 900 m, only where the air's top is on; ?airdark=0 off)
      if (LOOK.oil) OIL.uLookG.value.w = AIRTOP && fv1 ? (LOOK.airDark || 0) * THREE.MathUtils.smoothstep(dip, 27, 35) : 0;
      const e = bu.uSunDirL.value.dot(_up);
      _east.crossVectors(Y, _up).normalize();
      const am = bu.uSunDirL.value.dot(_east) > 0;
      let wNight = 1 - THREE.MathUtils.smoothstep(e, -0.24, -0.03);
      // (the night's own light, PAINTER 16: under an air, with the sun down, the moon is the light: chunks.js pcLevel)
      const moon = wNight * (1 - skySpace01);      // (the night's light on the land goes to space with the sky, T1)
      let wDay = THREE.MathUtils.smoothstep(e, 0.06, 0.42);
      const wTwi = Math.max(0, 1 - wNight - wDay);
      const lost = wDay * twi;
      // (PAINTER 13, ARTPASS wish 4: a lasting twilight is cool: the day it loses goes to the rose dawn key and the night's
      // cool light more than to the gold dusk; 78 % of it went to the dusk key, and a ring's shadow at noon turned
      // grey-brown, a crystal garden's glaze one flat ultramarine)
      wDay -= lost; wNight += lost * 0.24;
      blendKeys(look, wDay, (am ? wTwi : 0) + lost * 0.40, (am ? 0 : wTwi) + lost * 0.36, wNight);
      const dayness = 1 - wNight;
      // (the night key's two numbers for this world, L1: a look's oil.night.v and .c, else 0.60 and 0.45, or 0.85 and
      // 0.20 where the world has a night key of its own -- Neptune's teal night, which the owner liked as it was)
      if (LOOK.oil) { const on = look.oil && look.oil.night, nv = on && on.v != null ? on.v : on ? 0.85 : 0.60, nc = on && on.c != null ? on.c : on ? 0.20 : 0.45; OIL.uLookN.value.x = nv; OIL.uLookN.value.y = nc; }      // (z, w: shared.js)
      // ---- weather in the picture (PHYSICS' sky numbers; they belong to the air near the ground)
      // the sky numbers are eased over about two seconds before anything is painted from them
      // (PHYSICS' may move by 8 to 15 % a second: a wash must not jump). A forced sky, a first
      // frame, a frozen clock and a change of body are taken as they are; lightning is never eased.
      const skRaw = skyNow(physics, st.id), air = 1 - space01;
      let sk = skRaw;
      if (skRaw && !WX.forced) {
        const snap = !skyEase.on || skyEase.body !== st.id || !(dt > 0), k = snap ? 1 : 1 - Math.exp(-Math.min(dt, 0.25) / 0.9);
        for (const key of SKY_KEYS) { const v = +skRaw[key] || 0; skyEase.v[key] = snap ? v : skyEase.v[key] + (v - skyEase.v[key]) * k; }
        skyEase.v.flash = skRaw.flash || 0; skyEase.on = true; skyEase.body = st.id;
        sk = skyEase.v;
      } else skyEase.on = false;
      // (PHYSICS closes the sky itself where rain or snow falls: nothing is added here)
      const oc = sk ? sk.overcast * air : 0, storm = sk ? sk.storm * air : 0;
      const hazeK = sk ? Math.min(1, Math.max(0.04, sk.haze / 0.8)) : 1;          // fair weather (0.8 and up) is my clear day
      const lostV = sk ? 1 - hazeK : 0;                                           // how much of the view the weather has taken
      const dustW = sk ? Math.min(1, sk.dust * (0.25 + 1.5 * lostV)) * air : 0, fogW = sk ? Math.min(1, sk.fog * (0.2 + 1.2 * lostV)) * air : 0;
      const veilR = sk ? sk.rain * air : 0, veilS = sk ? sk.snowfall * air : 0;
      // this world's storm pigment: its cloud shadow laid dense and glazed with indigo
      const cs = tmpKey.cloudShade, dn = (c) => c - (c - c * c) * 1.25;
      // (Payne's grey on the cool worlds; on the warm ones it stays sepia: orange mixed with indigo is mud)
      const warm = Math.min(1, Math.max(0, (cs.x - cs.z) * 3));
      _storm.set(dn(cs.x) * 0.80, dn(cs.y) * 0.84, dn(cs.z) * 0.93).lerp(_pale.set(0.38, 0.45, 0.53).multiplyScalar(0.45 + 0.55 * dayness), 0.68 - 0.46 * warm);
      // overcast: a cool even light; a storm deepens the glaze (indigo, not grey)
      // (the ground loses its sun as the storm cloud comes over, before PHYSICS' overcast has closed)
      const sunless = Math.min(1, Math.max(oc, storm * 1.5));
      tmpKey.light.lerp(_pale.set(0.94, 0.955, 0.99), sunless * 0.85);
      bu.uStorm.value = Math.min(1, Math.max(storm * 1.3, (sk ? sk.snowfall * air : 0) * 0.8)) * 0.9 * dayness;      // (and a snowfield under falling snow is in shadow: blue-grey, the flakes white on it)
      // (the oil look: a storm the 3D clouds hold over the eye counts as one, even where the physics key is lighter --
      //  world.clouds.overhead01 x overheadStorm01, group D's read-only numbers, 0 with the deck off or failed; and
      //  under a storm the land's light steps down, chunks.js pcLevel. ?stormsky=0 and ?stormlight=0 take them out.)
      if (LOOK.oil) {
        const wc = WXHOOK.clouds, ov = LOOK.stormSky && wc ? Math.min(1, (+wc.overhead01 || 0) * (+wc.overheadStorm01 || 0)) : 0;
        if (ov > 0) bu.uStorm.value = Math.max(bu.uStorm.value, Math.min(1, ov * 1.3) * 0.9 * dayness);
        OIL.uLookS.value.x = LOOK.stormLight || 0;
      }
      tmpKey.glaze.multiply(_pale.set(1 - 0.10 * storm, 1 - 0.08 * storm, 1 - 0.02 * storm));
      // the far washes: lost into the pale band under the cloud, into grey water, into the ground's own dust
      tmpKey.zenith.lerp(_pale.copy(_storm).lerp(_white, 0.16), oc * 0.92);
      tmpKey.horizon.lerp(_pale.copy(_storm).lerp(_white, 0.66), oc * 0.9);
      tmpKey.haze.lerp(_pale.copy(_storm).lerp(_white, 0.74), oc * 0.9);
      // (a mist is white only under a light sky: in the rain of a thunderstorm the air the far land is lost into is the
      // storm's own grey, and a headland gone to white there stood against the dark sky as a pale slab with ruled edges.
      // The low sky takes the same mist, so that the far land runs into the sky behind it)
      _fogC.set(0.955, 0.96, 0.965).lerp(_pale.copy(_storm).lerp(_white, 0.48), Math.min(1, storm * oc) * 0.85);
      // (PAINTER 17: under the moon a mist is the palest thing on the land, paper coming forward: it takes more of the
      // far washes by night than by day, where the day's own haze is already pale)
      { const fk = fogW * (0.7 + 0.3 * (1 - dayness)); tmpKey.haze.lerp(_fogC, fk); tmpKey.horizon.lerp(_fogC, fk); }
      // (falling snow: the air is a blue-grey veil, so that the flakes, bare paper, have a ground to be seen against)
      tmpKey.haze.lerp(_pale.set(0.76, 0.81, 0.89), veilS * 0.62);
      if (dustW > 0.003) {
        dustColour(st, here.biomeWeights, _dust);
        tmpKey.haze.lerp(_pale.copy(_dust).lerp(_white, 0.30), dustW * 0.92);
        tmpKey.horizon.lerp(_pale.copy(_dust).lerp(_white, 0.22), dustW * 0.9);
        tmpKey.zenith.lerp(_pale.copy(_dust).multiplyScalar(0.94), dustW * 0.8);
        tmpKey.light.lerp(_pale.copy(_dust).lerp(_white, 0.55), dustW * 0.6);
        _storm.lerp(_pale.copy(_dust).multiplyScalar(0.74), dustW * 0.9);
      }
      // a misty biome pales its own sky: the air over a wetland or a honey-mist valley is full of water, and the blue
      // of the world's clear day is seen through it as a pale wash running down into the mist (ARTPASS wish 5: the
      // misty wetland stood under Earth's clear blue sky with its cumulus; sky keys are per body)
      const mistK = Math.min(0.8, Math.max(0, (1 - mist) * 1.3)) * air;
      if (mistK > 0.003) {
        tmpKey.zenith.lerp(_pale.copy(tmpKey.haze).lerp(tmpKey.zenith, 0.2), mistK);
        tmpKey.horizon.lerp(_pale.copy(tmpKey.haze).lerp(_white, 0.25), mistK * 0.8);
        tmpKey.cloudShade.lerp(tmpKey.haze, mistK * 0.6);
      }
      // night: the sheet lays the night's key over everything (far more pigment in every wash:
      // post.js). The sky's own washes are laid that much lighter here, so that they land on
      // the values the look gives them.
      // (a wet night under a closed sky is dark enough by its own washes: the key is eased there)
      const nightK = (1 - dayness) * (1 - skySpace01) * (1 - 0.30 * oc);
      SHEET.night = nightK; SHEET.nightNear = look.nightNear || 0;   // (PAINTER 19 re-fix: Mars only; post.js)
      if (nightK > 0.003) { const k = 0.40 * nightK; for (const c of [tmpKey.zenith, tmpKey.horizon, tmpKey.haze, _storm, tmpKey.cloudShade]) { c.x = undens(c.x, k); c.y = undens(c.y, k); c.z = undens(c.z, k); } }
      bu.uGlaze.value.copy(tmpKey.glaze);
      if (LOOK.oil && CLOUDSHADOW.uCloudShadowK.value > 0) {      // (the clouds' shadow glaze takes the shade's own hue: post.js, T3)
        const ka = OIL.uOilA.value.w, kg = tmpKey.glaze, c = CLOUDSHADOW.uCloudShadowC.value;
        c.set(Math.pow(kg.x, ka), Math.pow(kg.y, ka) * OIL.uOilD.value.z, Math.pow(kg.z, ka));
        c.multiplyScalar(1 / Math.max(0.3 * c.x + 0.5 * c.y + 0.2 * c.z, 1e-3)).lerp(_white, 0.4);
      }
      bu.uLight.value.copy(tmpKey.light);
      bu.uHaze.value.copy(tmpKey.haze);
      // (under a closed sky the far air takes the sky's own wash high in the view: see pcHazeAt)
      // (what stands behind a far cliff there is the cloud's heavy mass, not the thin wash between clouds:
      // the storm pigment at about the density the sky lays it, sky.js `mass`)
      { const dk = 0.7 + 0.9 * storm - 1, up = (c) => c - (c - c * c) * dk;
        bu.uHazeUp.value.set(up(_storm.x), up(_storm.y), up(_storm.z), oc * 0.92 * (1 - skySpace01)); }
      bu.uUpW.value.copy(_hup);
      bu.uDayness.value = dayness;
      if (lastActive && st.id !== lastActive) freshSnow = 0;
      freshSnow = Math.min(1, Math.max(0, freshSnow + dt * (veilS > 0.02 ? veilS / 22 : -1 / 300)));
      // (PHYSICS' twelfth number, `fresh`, is the cover of fresh snow alone: that is what is
      // laid over the painted ground; the older model above stands in where it is not given)
      const snowC = sk ? (skRaw.fresh != null ? sk.fresh : WX.forced ? sk.snow : Math.min(sk.snow, freshSnow)) * air : 0;
      bu.uWx.value.set(Math.min(1, sunless + dustW * 0.6), sk ? sk.wet * air : 0, snowC, Math.max(veilR, veilS));
      skyU.uWxSky.value.set(Math.min(1, oc + dustW * 0.5), storm, veilR, veilS);
      // (a dust storm thickens the near air itself: the explorer at the eye's distance is a third lost in it, the ground at
      // the feet a sixth, half at 10 m; the stacked bands of the far washes left everything inside 20 m clear)
      // (and inside a cloud the near air is the cloud's: the 3D clouds' eyeInCloud01, WEATHER-DESIGN 8.4 T1 d)
      G.uAirNear.value.set(Math.max(0.70 * dustW * (1 - space01), WXHOOK.clouds ? +WXHOOK.clouds.eyeInCloud01 || 0 : 0), 8);
      G.uAirless.value = body.atmosphereHeight > 0 ? 0 : 1;
      skyU.uStormWash.value.copy(_storm);
      WX.key = (storm * 0.34 + oc * 0.14 + dustW * 0.10) * dayness; WX.flash = sk ? sk.flash * air : 0;
      // inks for the kits: each ground material in this place's own washes; rain is the sky's wet wash
      if (kits) {
        kitInks(st, here.biomeWeights);
        KIT_INK.rain.copy(tmpKey.haze).lerp(_storm, 0.6);     // a middle value: darker than the light sky, lighter than the wood
        KIT_INK.dust.copy(KIT_PALETTE[5]); KIT_INK.sand.copy(KIT_PALETTE[4]);
      }
      const v0 = look.visibility[0], v1 = look.visibility[1];
      // (an airless world is "in space" for its sky at any height, but its land still goes back in paler bands, as a
      // painter lays a far plain: the look's visibility holds near the ground and gives way to space's clear air as the
      // eye rises. It was 40 km on the ground: the Moon's horizon stood as a crisp ruled line of boulders; ARTPASS wish 6)
      // THE GROUND'S AIR IS MEASURED FROM THE LAND UNDER THE EYE, NOT FROM THE DATUM (2026-11-23; `?mtnair=0` is
      // exactly what it was, and the watercolour game is untouched -- see MTN_AIR above).
      // `space01` is the eye's height over the body's BASE radius. The ground's air read it, so where the LAND
      // itself stands high the painter's model called the land's own surface "space" and opened the 40 km term
      // below it: a range a mile off was then painted at FULL strength, a flat cut-out frieze with no aerial
      // perspective at all. (This is the "sugar icing" the earlier note chased with colour and never caught: the
      // peaks were doubled on 2026-11-19 -- looks/earth.js amp 470 -> 920, the oil look only -- and nobody raised
      // the sky over them.)
      // MEASURED in node over the real oil surface: 13.5 % of Earth's oil ground, and 21.9 % of Pluto's, stands
      // above the height where its own ground air begins to open (Earth 440 m of a highest 948; Pluto 66 m of
      // 277). Standing on the highest ground by the alpine stand, 848 m, the land a mile off kept 98 % of its own
      // paint; from 300 m over the meadow, 94 %. AFTER: 23 % and 21 %, which is what the wood keeps at the same
      // height, so the peaks sit BEHIND the near ridges instead of being pasted on at the same key.
      // `alt` (above) is already the eye's height over the land under it, which is what the thickness of the air
      // one looks through actually depends on, so the GROUND's air reads that. bodies.js atmosphereHeight is NOT
      // touched: it is a PHYSICS contract (air density, weather, wind). The sky, the limb (uFog.w), the aurora,
      // the night key, the dust and the leaf fall all keep the old `space01`, so the blast radius of this is the
      // ground's air and nothing else.
      // (An airless world's land already went by `alt`, which is why that branch is unchanged.)
      // (FV1, where the look turns it on: the ground's air goes to space by the horizon's dip, 46 to 59 degrees -- see
      // AIRTOP above -- and the visibility keeps growing over 160 m, 1.2 m a metre, to 1,640 m more)
      const air01 = body.atmosphereHeight > 0 ? (fv1 ? THREE.MathUtils.smoothstep(dip, 46, 59) : MTN_AIR ? THREE.MathUtils.smoothstep(alt, atmH * 0.55, atmH * 1.15) : space01)
        : THREE.MathUtils.smoothstep(alt, 250, 2500);
      const vis = (v0 * mist + (v1 - v0 * mist) * THREE.MathUtils.smoothstep(alt, 6, 160) + (fv1 ? Math.min(1640, Math.max(0, alt - 160) * 1.2) : 0)) * (hazeK + (1 - hazeK) * air01) + 40000 * air01;
      // (L5, the air from the air: 0 on foot, 1 once the air's reach is the air's -- the same reach the shaders read as
      // pcHigh, (vis - 200) / 2400, taken from 0.25 to 0.80 of it, so the views on foot do not move; chunks.js)
      OIL.uLookN.value.w = LOOK.oil ? (LOOK.airFar || 0) * THREE.MathUtils.smoothstep(Math.min(1, Math.max(0, (vis - AIR_HIGH_0) / AIR_HIGH_W)), 0.25, 0.80) : 0;
      bu.uFog.value.set(1 / vis, LOOK.oil ? LOOK.oilBands : 6, 1 - air01 * 0.9, space01 * st.limbK);      // (the oil look lays the air in ten bands, not six: shared.js LOOK.oilBands, `?bands=`. The watercolour's six are untouched.)
      if (bu.uFogBank) bu.uFogBank.value.set(bank * (1 - air01), look.bankSize || 150);
      // sky
      skyU.uSunDirL.value.copy(bu.uSunDirL.value);
      skyU.uCamL.value.copy(st.camLocal);
      skyU.uSkyZenith.value.copy(tmpKey.zenith);
      if (skyU.uAurora) skyU.uAurora.value.x = aur * (1 - skySpace01);
      OIL.uAuroraK.value = aur * (1 - skySpace01);
      // (leaves in the air of an autumn wood, while the eye is among the trees: none from the ship above them)
      if (leafFall) leafFall.update(cameraPos, active.root, _camL, bu, fall * (1 - space01) * (1 - THREE.MathUtils.smoothstep(camR - (here.radius || body.radius), 18, 40)));
      // (the powers, space and time: the bubble of a stopped place, and the rip torn open in
      //  time. The list is the player's own, handed to the physics on the frame and kept on its particle system
      //  beside the fires -- world/timefx.js, physics/times.js.)
      if (timeFx) {
        const psys = physics && physics.particles && physics.particles.system ? physics.particles.system : null;
        timeFx.update(cameraPos, active.root, _camL, bu, psys ? psys.times : null, active.id, psys ? psys.rips : null);
      }
      if (storms) storms.update(cameraPos, active.root, _camL, bu, physics, active.id);
      skyU.uSkyHorizon.value.copy(tmpKey.horizon);
      skyU.uHaze.value.copy(tmpKey.haze);
      skyU.uCloudShade.value.copy(tmpKey.cloudShade);
      // cloud cover: the world's own share in fair weather, closing in as the weather says
      const cover = sk ? look.cloud * 0.8 + (Math.max(look.cloud, 0.82) - look.cloud * 0.8) * THREE.MathUtils.smoothstep(Math.max(sk.cloud * air, dustW * 0.8), 0.12, 0.9) : look.cloud;
      skyU.uCloud.value.set(body.radius + atmH * 0.55, cover, Math.max(900, atmH * 3.2), 0.0006);
      skyU.uAtmo.value.set(skySpace01, dayness, 0.042, body.radius);
      // (the weather group's hooks, T1 b and c: fetched on first use where ?clouds3d= asks; nothing at all otherwise)
      if (CLOUDS3D) {
        askWeatherModules();
        if (WXHOOK.wxfield && WXHOOK.wxfield.update) WXHOOK.wxfield.update(physics ? physics.fields : null);
        if (WXHOOK.clouds && WXHOOK.clouds.update) WXHOOK.clouds.update(dt, st.camLocal, active.root, bu.uSunDirL.value, physics ? physics.fields : null, skyU);
      }
      // a ringed world's rings are laid into the sky's wash while one stands under them; the ring's geometry takes over in space
      { const rg = st.look.rings; if (rg) { skyU.uRingS.value.set(body.radius * rg.inner, body.radius * rg.outer, 1 - THREE.MathUtils.smoothstep(skySpace01, 0.55, 0.9), 0); skyU.uRingC.value.fromArray(rg.color); } else skyU.uRingS.value.z = 0; }
      // (and a banded world's belts, a cloud sea's far reach: looks.js `skyBelts` [belts, wander, strength], `seaDeck` [top (m), strength, heads])
      { const sb = st.look.skyBelts, sd = st.look.seaDeck; if (sb) skyU.uBelt.value.set(sb[0], sb[1], sb[2], 0); else skyU.uBelt.value.z = 0; if (sd) skyU.uSeaC.value.set(sd[0], sd[1], sd[2] == null ? 1 : sd[2], 0); else skyU.uSeaC.value.y = 0; }
      // AND HOW STRONGLY THIS WORLD'S SKY IS LAID IN BRUSH STROKES (looks.js `skyStrokes`, 0..1; the oil look only,
      // world/sky.js pcSkyStrokes). The ice worlds have no weather and no cloud, so without this their sky is a
      // smooth wall of colour; `?skystroke=` overrides it anywhere, for looking.
      { const ss = SKY_STROKE != null ? SKY_STROKE : (LOOK.oil ? st.look.skyStrokes || 0 : 0); skyU.uSkyOil.value.w = ss; }
      st.root.getWorldQuaternion(_q);
      skyU.uBodyInv.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(_q.invert()));
      SHEET.grade.copy(tmpKey.grade).lerp(new THREE.Vector3(1, 1, 1), skySpace01);
      SHEET.valid = true;
      // the moon stands where the sun is not: from the middle of twilight on, every painted thing of this world is
      // handed its direction in the sun's place (the sky keeps the sun; the hours are told from the sun)
      _sunTrue.copy(bu.uSunDirL.value);
      bu.uMoon.value = moon;
      // (a painter's moon, not an almanac's: opposite the sun and lifted well up the sky, 50 degrees and more, so that in
      // the first hour of the night, when the true anti-solar point is on the horizon, the open ground is already the
      // light and the figure's hat and shoulders catch it)
      if (moon > 0.5) {
        bu.uSunDirL.value.negate().addScaledVector(_up, 1.2).normalize();
        st.root.getWorldQuaternion(_q);
        bu.uSunDirW.value.copy(bu.uSunDirL.value).applyQuaternion(_q);
      }
      // objects painted with the default wash (explorer, ship, stand-ins) share this light
      const du = defaultBodyUniforms();
      for (const k of Object.keys(bu)) { const a = du[k].value, b = bu[k].value; if (a && a.copy) a.copy(b); else du[k].value = b; }
      lighting.bodyId = st.id; lighting.sunElevation = e; lighting.dayness = dayness; lighting.altitude = alt; lighting.space01 = space01; lighting.skySpace01 = skySpace01;
      lighting.hours = (12 + Math.atan2(-_sunTrue.dot(_east), e) * 12 / Math.PI + 24) % 24;
      // ---- THE ANIMALS' OWN FRAME -------------------------------------------------------------------
      // The lives are stepped FIRST and the crowd is written from them in the same frame: an animal is born
      // on faunaCtx.t and washes in against that same clock, so the two must not be a frame apart.
      // The crowd is written after the flora, which has already placed itself from this camera.
      if (MODE.beasts && LOOK.oil) {
        askBeasts();
        if (BEASTMOD) makeBeasts(st);
        if (st.beasts && st.fauna) {
          const fc = st.faunaCtx;
          // (THE PLANET'S radius, not the ground's at the eye: fauna.js turns a unit direction into a place
          //  with it, so the ground's own radius here would move every animal on the world.)
          fc.bodyId = st.id; fc.R = body.radius; fc.g = body.gravity || 9.0;
          fc.t += Math.min(0.1, Math.max(0, dt)); fc.day01 = lighting.hours / 24; fc.day = body.dayLength || 1500;
          fc.eye = _camL;
          BEASTMOD.F.stepFauna(st.fauna, dt, fc);
          st.beasts.update(dt, _camL, st.fauna.agents, fc.t);
          // the kills are read and cleared, or the list fills and fauna.lostKills counts what was missed.
          // (Nothing keeps a carcass yet: that is the next stage, and the crows wait on it.)
          if (st.fauna.kills.count) BEASTMOD.F.clearKills(st.fauna);
        }
      }
      // ---- THE WATER'S OWN FRAME (falls, puddles, the water's uniforms: world/waterhooks.js; nothing without a switch) ----
      if (WATERH) WATERH.frame(st, dt, _camL, lighting, physics);
    } else {
      // deep space: no atmosphere anywhere
      skyU.uAtmo.value.set(1, 1, 0.03, 1);
      if (skyU.uSkyAir) { skyU.uSkyAir.value.z = 0; skyU.uSkyAir.value.w = 0; }      // (no world under the eye: no horizon to lay the bands from)
      if (LOOK.oil) OIL.uLookG.value.w = 0;      // (and no dip: the air as it is)
      OIL.uLookN.value.w = 0;
      skyU.uCloud.value.y = 0; skyU.uWxSky.value.set(0, 0, 0, 0); WX.key = 0; WX.flash = 0;
      sun.getWorldPosition(_v2);
      skyU.uSunDirL.value.copy(_v2.sub(cameraPos)).normalize();
      skyU.uBodyInv.value.identity();
      skyU.uCamL.value.set(0, 1, 0);
      SHEET.grade.set(1, 1, 1); SHEET.valid = true; SHEET.night = 0; SHEET.nightNear = 0; SHEET.laid = 1; veil.on = false;
      G.uAirNear.value.x = 0;
      const du = defaultBodyUniforms();
      du.uSunDirW.value.copy(skyU.uSunDirL.value); du.uFog.value.set(1e-7, 6, 0, 0); du.uMoon.value = 0;
      lighting.bodyId = null; lighting.space01 = 1; lighting.skySpace01 = 1;
    }
    castShade(active, cameraPos);
    lastActive = active ? active.id : null;
  }

  // The explorer and the ship stand on the land: each lays a soft shade on the ground, thrown
  // away from the sun (a pool right under them when the sky is closed), fading as they rise.
  // They are found in the scene by userData.pcCaster (src/art/models.js); nothing to wire.
  const _cp = new THREE.Vector3(), _cu = new THREE.Vector3(), _ct = new THREE.Vector3(), _ca = new THREE.Vector3(), _cq = new THREE.Quaternion();
  function castShade(active, cameraPos) {
    const K = G.uCastK.value, U = G.uCast.value;
    K.set(0, 0);
    SHADOW.root = null; SHADOW.strength = 0;
    OIL.uLamp.value.w = 0; OIL.uLampF.value.w = 0;
    if (!active) return;
    // (by night the moon throws the shade: uSunDirL is then the moon's direction; nothing is thrown in the middle of twilight)
    const moon = active.bu.uMoon.value, mk = Math.abs(2 * moon - 1);
    const sunL = active.bu.uSunDirL.value, ov = active.bu.uWx.value.x, day = moon > 0.5 ? mk * 0.8 : active.bu.uDayness.value * mk;
    // (the oil look's shadow map, render/shadow.js: thrown by the same light, none under a closed sky or from space)
    SHADOW.root = active.root; SHADOW.sunDirL.copy(sunL);
    { // (the eye's height over the land: the shadow map's square lies on the land under the eye, render/shadow.js)
      _cp.copy(cameraPos); active.root.worldToLocal(_cp);
      const rc = _cp.length();
      if (rc > 1) { _cu.copy(_cp).divideScalar(rc); const sp = sampleSurfacePure(active.id, _cu.x, _cu.y, _cu.z); SHADOW.alt = Math.max(0, rc - Math.max(sp.radius, sp.liquidRadius || 0)); } else SHADOW.alt = 0;
    }
    SHADOW.strength = (1 - ov) * day * (1 - Math.min(1, (active.bu.uFog.value.w || 0) * 4));
    // (the light in the air, post.js OIL_FRAG: the air's density on the ground as chunks.js pcFogAmount has it, the lit
    // air the light's own colour, gold through the look's golden hours; by the sun only, and strongest when it is low)
    {
      const fx = active.bu.uFog.value.x, reach = 1 / Math.max(fx, 1e-6), k4 = OIL.uOilC.value.w;
      const hiA = Math.min(1, Math.max(0, (reach - AIR_HIGH_0) / AIR_HIGH_W)), lw = OIL.uLookN.value.w;      // (lw: L5's air from the air)
      SHADOW.air = fx * (k4 + ((2.4 - k4) * (1 - lw) + (1.4 - k4) * lw) * hiA);      // (the twin of chunks.js pcFogAmount; see AIR_HIGH_* at the top of this file)
      const se = active.bu.uSunDirW.value.dot(active.bu.uUpW.value);
      const lowSun = 1 - THREE.MathUtils.smoothstep(se, 0.48, 0.86);
      // (how far this world takes the golden hours: a look's oil.gold; all the way on Earth, a third elsewhere)
      const lk = getLook(active.id), goldK = lk && lk.oil && lk.oil.gold != null ? lk.oil.gold : 0.33;
      OIL.uOilG.value.w = goldK;
      const gold = lowSun * active.bu.uDayness.value * (1 - moon) * (1 - ov) * goldK;
      const L = active.bu.uLight.value;
      OIL.uShaftC.value.set(L.x * L.x, L.y * L.y, L.z * L.z).lerp(_ct.set(1.0, 0.82, 0.50), 0.75 * gold);
      // (?shaftlow=1, the phone's candidate, 30 Nov: the light in the air only while the sun is low, fading out as it climbs
      // past about 30 degrees and gone from about 60: the shafts were weakest at a high sun anyway, and where this is 0 the
      // post pass skips its whole march on a uniform. Off: as it was.)
      SHADOW.shaft = moon > 0.5 ? 0 : LOOK.shaftLow ? lowSun : (0.55 + 0.45 * lowSun);
    }
    for (const o of scene.children) {
      const kind = o.userData && o.userData.pcCaster;
      if (!kind || !o.visible) continue;
      const i = kind === 'ship' ? 1 : 0;
      _cp.copy(o.position); active.root.worldToLocal(_cp);
      const r = _cp.length();
      if (!(r > 1)) continue;
      if (i === 0 && o.userData.lamp) {
        // (the wanderer's lantern, the oil look: its pool of light by night, chunks.js pcLamp; it comes on through dusk)
        const lp = o.userData.lamp;
        _ct.set(lp[0], lp[1], lp[2]); o.updateWorldMatrix(true, false); o.localToWorld(_ct); active.root.worldToLocal(_ct);
        OIL.uLamp.value.set(_ct.x, _ct.y, _ct.z, THREE.MathUtils.smoothstep(1 - active.bu.uDayness.value, 0.25, 0.8));
        // (and where the wanderer stands: by the lantern's light it throws a shadow of its own, away from the lantern)
        OIL.uLampF.value.set(_cp.x, _cp.y, _cp.z, 1);
      }
      _cu.copy(_cp).divideScalar(r);
      const ground = sampleSurfacePure(active.id, _cu.x, _cu.y, _cu.z).radius, h = Math.max(0, r - ground);
      if (h > 60) continue;
      // where the sun throws the shade, and how far (nothing is thrown under a closed sky or at night)
      const e = sunL.dot(_cu), thrown = (1 - ov) * THREE.MathUtils.smoothstep(e, 0.03, 0.2) * day;
      _ct.copy(sunL).addScaledVector(_cu, -e).multiplyScalar(-1);
      if (_ct.lengthSq() < 1e-6) _ct.set(1, 0, 0).addScaledVector(_cu, -_cu.x);
      _ct.normalize();
      const cot = Math.min(2.2, Math.sqrt(Math.max(0, 1 - e * e)) / Math.max(0.12, e));
      if (i === 0) {
        const len = 1.7 * cot * thrown;
        U[0].set(0, 0, 0, 0.34 + len * 0.5 + h * 0.05);
        _ca.copy(_cu).multiplyScalar(ground).addScaledVector(_ct, len * 0.5 + h * cot * thrown);
        U[0].x = _ca.x; U[0].y = _ca.y; U[0].z = _ca.z;
        U[1].set(_ct.x, _ct.y, _ct.z, 0.33 + h * 0.05);
        K.x = (0.62 + 0.3 * thrown) * (1 - THREE.MathUtils.smoothstep(h, 0.5, 9));
      } else {
        // the ship: a broad oval along its keel
        active.root.getWorldQuaternion(_cq).invert();
        _ca.set(0, 0, -1).applyQuaternion(o.quaternion).applyQuaternion(_cq);
        _ca.addScaledVector(_cu, -_ca.dot(_cu));
        if (_ca.lengthSq() < 1e-6) _ca.copy(_ct);
        _ca.normalize();
        U[3].set(_ca.x, _ca.y, _ca.z, 2.5 + h * 0.08);
        _ca.copy(_cu).multiplyScalar(ground).addScaledVector(_ct, (1.2 + h) * cot * thrown);
        U[2].set(_ca.x, _ca.y, _ca.z, 4.7 + h * 0.08);
        K.y = (0.75 + 0.25 * thrown) * (1 - THREE.MathUtils.smoothstep(h, 3, 40));
      }
    }
  }

  // The prewarm (PILOT's P3, docs/lead/HARDENING.md A2): everything the game may draw later is made now
  // and put where a compile of the scene finds it, so that no shader is built mid-game (on ANGLE-D3D11 each
  // build stalls a frame for 0.1 to 1 s): every far world's dab, every world's flora washes (materials and
  // kits only: no cell is built), PHYSICS' draw kits. What has no object in the scene yet is given a tiny
  // one in an invisible group (never drawn, so never seen), which leaves the scene some frames later; the
  // materials stay, and with them their programs. Call it, then compile the scene (see the painter's prewarm).
  let warm = null, warmFrames = 0, warmNear = null;
  function dropWarm() {
    if (!warm) return;
    scene.remove(warm);
    for (const o of warm.children.slice()) { warm.remove(o); if (o.userData.pcWarm && o.dispose) o.dispose(); }
    warm.userData.geo.dispose();
    warm = null;
  }
  async function prewarm() {
    if (kitsP) { try { await kitsP; } catch { /* the kits say why */ } }
    for (const st of state.values()) if (!st.dab) st.dab = makeDab(st);
    dropWarm();
    warm = new THREE.Group(); warm.name = 'pc-warm'; warm.visible = false; warmFrames = 0;
    // (a program follows the material's defines and sides, the kind of object, and which attributes the geometry
    // has: each wash is put on a geometry it is drawn on. The terrain and the water of every world are in the
    // scene from the start, and so are the sky, the glaze, the rings and the cloud decks)
    const geo = warm.userData.geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const add = (m, g, inst) => { const o = inst ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); if (inst) o.count = 0; o.frustumCulled = false; o.userData.pcWarm = true; warm.add(o); };
    for (const st of state.values()) if (st.flora) for (const [m, g] of st.flora.warmSet()) add(m, g, true);
    // the near ground's strokes (one program for every world; their geometry has positions only): made here only
    // if no world has drawn them yet
    if (![...state.values()].some((st) => st.near)) add(warmNear || (warmNear = makeNearMaterial(state.get('earth').bu)), geo, false);
    // the kits that have not been drawn yet are in no group (each joins the world it is drawn on)
    if (kits) for (const o of kits.objects) if (!o.parent) warm.add(o);
    scene.add(warm);
    return true;
  }

  function busy() {
    let n = 0;
    // (the ground easing into a finer look counts on the world one stands on: a frame taken at 0 shows nothing half arrived)
    if (veil.on) n++;
    for (const st of state.values()) { n += st.terrain.busy + (st.terrain.easing && st.terrain.detail && st.id === lastActive ? 1 : 0); if (st.flora) n += st.flora.busy; if (st.near) n += st.near.busy; }
    return n;
  }

  return {
    bodies, sun, update,
    sampleSurface(bodyId, unitDir) { return sampleSurfacePure(bodyId, unitDir.x, unitDir.y, unitDir.z); },
    getVistas(bodyId) { return getVistasPure(bodyId); },
    setTime(bodyId, hours) { const st = state.get(bodyId); if (st) st.forcedTime = (hours == null ? null : +hours); },
    // (additive: yaw and pitch, radians, yaw from local north toward east: the way to face on arrival, where the world has a view to show)
    getSpawn(bodyId) { const s = getSurface(bodyId).getSpawn(); const r = { unitDir: { x: s.x, y: s.y, z: s.z } }; if (s.yaw != null) { r.yaw = s.yaw; r.pitch = s.pitch || 0; } return r; },
    setVistaFound(bodyId, vistaId, found) { const st = state.get(bodyId); if (st) { if (found) st.found.add(vistaId); else st.found.delete(vistaId); } },
    // additive
    get busy() { return busy(); },
    // (PILOT's P3) make everything the game may draw later and put it where a compile of the scene finds it;
    // then compile the scene (painter.prewarm(scene, camera) does it as the scene pass draws). Resolves true.
    prewarm,
    // { fixed: true } pins the slice (no larger share of slow frames): for checking the 5 ms budget in software GL
    setBuildBudget(ms, opts) { budgetMs = Math.max(0.5, +ms || 5); fixedSlice = !!(opts && opts.fixed); },
    getLighting() { return lighting; },
    // (the 3D clouds, once group D's clouds.js is fetched: render/index.js asks it for its shadow map, WEATHER-DESIGN 8.4 T5)
    get clouds() { return WXHOOK.clouds; },
    getBiomes(bodyId) { return getLook(bodyId).biomes.map((b) => ({ id: b.id, name: b.name })); },
    // a place to arrive at in a biome: level, dry, and showing what the biome is whichever
    // way one faces (src/art/easels.js, STANDS), with the best way to face (yaw from local
    // north toward east, radians); else the painter's easel; else the biome's first site
    findBiome(bodyId, biomeId) { return getStandPure(bodyId, biomeId); },
    get _near() { const st = state.get(lastActive || 'earth'); return st && st.near; },
    get _glaze() { return glazeWhy; },
    get _flora() { const st = state.get(lastActive || 'earth'); return st && st.flora; },
    get _prof() { return Object.assign({}, prof, this._flora ? this._flora.prof : {}); },
    _profReset() { prof.terrain = 0; const fl = this._flora; if (fl) { const p = fl.prof; p.wanted = p.build = p.retier = 0; } },
    bodyUniforms(bodyId) { const st = state.get(bodyId); return st ? st.bu : null; },
    // Trunks and boulders within `radius` metres of a point (not part of sampleSurface):
    // -> [{ unitDir, radius, height, kind }]
    sampleObstacles(bodyId, unitDir, radius) { return sampleObstaclesPure(bodyId, unitDir.x, unitDir.y, unitDir.z, radius); },
    // PHYSICS hook (COORDINATOR C14): the motion source for flora and weather. Stored now, read
    // by the flora and weather drawing as those fields arrive.
    // (opts.kits === false: no rain, snow, dust or prints are drawn)
    setPhysics(p, opts) { physics = p || null; if (opts && opts.kits === false) kitsWanted = false; if (kits && !physics) { kits.dispose(); kits = null; } buildKits(); },
    get kits() { return kits; },
    // how much freshly fallen snow lies in the picture, 0..1 (set it for a still frame)
    get freshSnow() { return freshSnow; },
    setFreshSnow(x) { freshSnow = Math.min(1, Math.max(0, +x || 0)); },
    // Force the weather in the picture (gallery, tests): PHYSICS' eleven sky numbers, or null
    // to go back to what PHYSICS (or PILOT's setMood.sky) says.
    setWeather(sky) { WX.forced = sky ? Object.assign({ cloud: 0, overcast: 0, haze: 1, fog: 0, dust: 0, wet: 0, snow: 0, rain: 0, snowfall: 0, storm: 0, flash: 0 }, sky) : null; },
    getStats(p, r) {
      const st = state.get(lastActive);
      if (!st) return null;
      // (the plants as well as the ground: a world can keep every patch of its ground and still have the WOOD
      //  arrive late, which is what a player sees. world/flora.js standing(), walked only when asked.)
      const f = st.flora ? st.flora.standing(p, r) : { cells: 0, meshes: 0 };
      // the animals, when they are on: how many lives are being stepped, how many are drawn with their own body
      // and how many as one of the far crowd, what that costs in draws, and how long each side took this frame.
      const bz = st.beasts ? st.beasts.prof : null, fa = st.fauna ? st.fauna.prof : null;
      return { patches: st.terrain.patchCount, visible: st.terrain.visible.length, queue: st.terrain.busy,
        cells: f.cells, meshes: f.meshes, floraQueue: st.flora ? st.flora.busy : 0,
        lives: st.fauna ? st.fauna.n0 : 0, beastNear: bz ? bz.near : 0, beastFar: bz ? bz.far : 0,
        beastDraws: bz ? bz.draws : 0, beastOver: bz ? bz.over : 0,
        beastMs: bz ? +bz.ms.toFixed(3) : 0, faunaMs: fa ? +fa.ms.toFixed(3) : 0 };
    },
    sky,
  };
}
