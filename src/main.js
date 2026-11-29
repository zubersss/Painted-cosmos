// Painted Cosmos: boot. Creates the renderer and camera (COORDINATOR.md C7), loads Painter's
// modules or Pilot's stubs through src/core/providers.js, and runs the frame loop.
//
// URL parameters (all optional):
//   stub=1 | stub=render,world,art   force stubs        real=1 | real=...   try real modules
//   body=<id>  time=<hours>          where and when to start
//   clock=even                       no uneven clock (slow dusk and dawn, short night): for instruments
//   quality=<0|1|2>  pin the quality tier;  scale=<0.25..1>  where the resolution starts;
//   dynres=0   pin both (for screenshots). Without any of them: best tier, full resolution,
//   and the controller steps down only when the frame rate asks.
//   pointerlock=0                    drag to look instead of locking the pointer
//   card=0                           no start card (for captures)
//   stats=1                          show the frame read-out (also the ` key)
//   fresh=1                          forget the saved game       save=0   do not save
//   audio=0                          silence
//   preset=phone|tablet|desktop      the device preset (src/core/preset.js; chosen from the
//                                    pointer and the screen without it)   fullscreen=0   never ask
//   kits=0                           no weather marks (rain, snow, dust)   weather=fair   a clear sky, always
//   powers=1                         the elemental powers (wind): docs/POWERS.md; off without it, and then nothing of
//                                    them is loaded
//   bench=1                          a speed test on this device: the same view drawn ten ways, the table left on the
//                                    screen (src/core/bench.js); no start card, the resolution controller off
//   bench=trees | bench=air[,metres] the speed test's tree questions alone (on foot and from the air), or its air table
import * as THREE from 'three';
import { loadProviders } from './core/providers.js';
import { Game } from './core/game.js';
import { Input, keyLabels } from './core/input.js';
import { attachTouch } from './core/touch.js';
import { DynamicResolution, DYNRES } from './core/dynres.js';
import { createHud } from './ui/hud.js';
import { createMap } from './ui/map.js';
import { createBook } from './ui/book.js';
import { createAudio } from './audio/audio.js';
import { readSave, restore, clearSave, AutoSave } from './core/save.js';
import { SketchStore } from './core/sketches.js';
import { choosePreset, bufferSize, BASIC_GPU, MAX_PIXELS } from './core/preset.js';
import { attachPlatform } from './core/platform.js';
import { attachBench } from './core/bench.js';
import { BUILD } from './core/build.js';
import { MODE, waterFromSearch } from './data/mode.js';
import { seasonFromSearch } from './data/season.js';

// Every static import has loaded: index.html's watchdog stands down (hardening review P14).
window.__pcBooting = true;

const params = new URLSearchParams(location.search);
// (the elemental powers, ?powers=1: said to the modules that must know before they make anything; the powers' own code is
// loaded further down, and only then)
if (params.has('powers') && params.get('powers') !== '0') MODE.powers = true;
// (the animals, ?beasts=N: said to the look data before anything is made. 1 the five at the landing, 2 the rest
//  of the wood and the water, 3 the coast, the mountain and the canyon. data/mode.js, data/looks/earth.js.
//  It needs ?look=oil with it: a biome's list of animals rides under its oil overlay. Without the flag not one
//  module of the creatures is fetched, exactly as none of the powers is.)
if (params.has('beasts')) MODE.beasts = Math.max(0, Math.min(3, parseInt(params.get('beasts'), 10) || 0));
// (the water's parts, ?rivers=tree ?lakes= ?ponds= ?puddles= ?swell= ?falls= ?fjord= ?wpaint= ?wakes= ?splash=: data/mode.js,
//  docs/lead/WATER-DESIGN.md. Read before anything is made; with none of them the game is exactly as it was.)
waterFromSearch(location.search);
// (the turn of the year, ?season= and ?year=: data/season.js. Read here, before any world is made, because a world's
//  plants take their first colour from where the year stands.)
seasonFromSearch(location.search);
// The version on the screen (the oil look only; src/core/build.js). (v7 and v8 also asked the site for `build.txt` and
// fetched the page's files afresh when it named a newer version: that is a request at run time, which the brief's
// static rules forbid (tests/all.mjs staticRules); the full check found it after the merge, and it was taken out.)
if (params.get('look') === 'oil') {
  const tag = document.createElement('div');
  tag.id = 'pc-build';
  tag.textContent = BUILD;
  tag.style.cssText = 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:60;font:9px/1.2 system-ui,sans-serif;color:#fff;opacity:.6;text-shadow:0 0 2px #000,0 0 2px #000;pointer-events:none';
  const put = () => document.body && document.body.appendChild(tag);
  if (document.body) put(); else window.addEventListener('DOMContentLoaded', put);
}
// The device preset (W3.5, src/core/preset.js): the desktop draws at up to 1.5 device pixels per
// css pixel and 3.7 MP (the coordinator's ruling, 2026-11-11: about 2560x1440); a phone or a
// tablet at up to 1.25 (a tablet at most 1.6 MP), and a phone starts at tier 1.
// (the oil look only: is the graphics chip a basic built-in one? Asked of a throwaway context, before the game's own.)
function basicGpu() {
  if (params.get('look') !== 'oil') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const name = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    const lose = gl && gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return BASIC_GPU.test(name);
  } catch { return false; }
}
// (?best=1: every pixel the screen has, the full paint and the top tier at once. The pieces are still their own
// switches - ?dpr=, ?lite=, ?quality= - and each of those wins where both are given.)
const BEST_PIN = !!(params.get('best') && params.get('best') !== '0');
const PRESET = (() => {
  let coarse = false;
  try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { /* no media queries: the desktop */ }
  const scr = window.screen || {};
  return choosePreset({ coarse, touchPoints: navigator.maxTouchPoints || ('ontouchstart' in window ? 1 : 0),
    screenW: scr.width || window.innerWidth, screenH: scr.height || window.innerHeight, ask: params.get('preset') || (!coarse && basicGpu() ? 'laptop' : null) });
})();
// A phone held upright: the game waits under a slip that asks for it to be turned (W3.4). A
// tablet plays upright (its view keeps 60 degrees across: src/player/camera.js portraitFov).
const isUpright = () => PRESET.id === 'phone' && window.innerHeight > window.innerWidth;
// THE SHARPER PICTURE ON A TOUCH DEVICE (24 Nov, the owner's phone table v39.5: held at 60 by its own display at the size
// it is given -- 1028 x 480 stretched over 3086 x 1440, most of why it looks soft -- and still 42 to 52 a second drawn
// 1.5 times as sharp each way; the owner's standing word: "give the room to SHARPNESS"). REDONE for v39.7 (the
// coordinator, after this lane's finding that a phone in play climbs to TIER 2 within seconds and stays there: the
// owner has been playing at tier 2, and in the oil look a tier is reach and density). So a phone or a tablet in the oil
// look keeps everything it had -- tier 2 as its top, the ladder climbing only from the top of everything, from rung 0 --
// and the sharpening is ADDED ON TOP where frames allow, one rung (1.2 times as sharp each way), never instead of
// anything. What is new is the touch device's guard (core/dynres.js): the rung is given back first when the smoothed
// frame is over 21 ms for half a second, climbed only after 6 s under 18.6 ms (frames mostly at the display's sixty), so
// the sharpness stays only while the phone is smooth, and anywhere heavier it looks exactly as v39.5; a rung lost within a minute of
// being climbed ends the climbing until the next rest, so a borderline view settles instead of stepping up and down. The
// worst case is v39.5 exactly (tier 2, the size it was given). ?sharp=0: no ladder guard of its own, as before.
const SHARP_TOUCH = params.get('look') === 'oil' && (PRESET.id === 'phone' || PRESET.id === 'tablet') && params.get('sharp') !== '0';
const SHARP_TOUCH_RUNGS = 1;      // the most rungs it may climb to: one, 1.2 times as sharp each way (the coordinator: sharper AND smoother; the second rung modelled at 26 ms with over half its frames held twice)
// (the speed test asks its questions at the tier the device reaches in play: a phone or a tablet in the oil look climbs
//  to tier 2 within seconds of play, so its test starts there and prices tier 1 in a row of its own, core/bench.js)
const TOUCH_OIL = params.get('look') === 'oil' && (PRESET.id === 'phone' || PRESET.id === 'tablet');
let upright = false;
const canvas = document.getElementById('pc-canvas');
const loading = document.getElementById('pc-loading');

let debugNote = null;

// Plain words on the bare sheet when the game cannot run or has stopped (nothing painted:
// the painted UI may be what failed).
function say(text) {
  loading.classList.remove('pc-done');
  loading.textContent = text;
}

async function boot() {
  // No WebGL 2 at all (hardware acceleration off, a blocked driver, a virtual machine): say so
  // in a sentence rather than let three throw (hardening review P13).
  const gl = probeGL();
  if (!gl.webgl2) {
    say('Painted Cosmos needs WebGL 2: turn on hardware acceleration in the browser settings, or use a current Chrome, Edge, Firefox or Safari.');
    window.__pcNoGL = true;
    return;
  }
  const prov = await loadProviders(location.search);

  // Depth (COORDINATOR.md C7): reversed-Z where EXT_clip_control exists, logarithmic depth
  // otherwise. Asking three for both makes it warn, so ask for exactly the one that will work.
  const options = { ...prov.RENDERER_OPTIONS };
  if (options.reversedDepthBuffer && options.logarithmicDepthBuffer) {
    if (gl.clipControl) delete options.logarithmicDepthBuffer;
    else delete options.reversedDepthBuffer;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, ...options });
  // (?glerr=1: what the graphics chip refused, laid on the page for a phone that cannot show its console: core/glerr.js.
  //  The shader hook is set here, before the first compile; without the switch nothing of it runs or is fetched.)
  const GLERR = params.get('glerr') === '1' ? { shader: [] } : null;
  if (GLERR) {
    renderer.debug.onShaderError = (g, program, vs, fs) => {
      const src = g.getShaderSource(fs) || g.getShaderSource(vs) || '', m = src.match(/#define SHADER_NAME (.+)/);
      const f = { name: m ? m[1] : '?', prog: g.getProgramInfoLog(program), vs: g.getShaderInfoLog(vs), fs: g.getShaderInfoLog(fs) };
      GLERR.shader.push(f);
      console.error('glerr: program failed', f.name, f.prog, f.vs, f.fs);
    };
  }
  // A lost context (a driver reset, the browser taking WebGL away): three restores what it can
  // when the context comes back; until then the sheet says so, and if it never comes back the
  // player is told to reload, not left with a blank page and the sound playing on (P15).
  let lostTimer = 0;
  canvas.addEventListener('webglcontextlost', () => {
    say('the paper is being redrawn\u2026');
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => say('the graphics driver stopped: reload the page (your journey is saved)'), 5000);
    if (window.__pc && window.__pc.audio) window.__pc.audio.pause();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    loading.textContent = '';
    if (window.__pcReady) loading.classList.add('pc-done');
    if (window.__pc && window.__pc.audio && !document.hidden) window.__pc.audio.resume();
  });
  const scene = new THREE.Scene();
  if (GLERR) import('./core/glerr.js').then((m) => m.startGlErr(renderer, scene, GLERR)).catch((e) => console.error('glerr', e));
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 3e6);

  // WATER THAT RUNS DOWNHILL AND POOLS WHERE IT CANNOT FALL FURTHER (?flow=1; world/drainage.js, the owner,
  // 23 Nov). Not one byte of it is fetched without the flag. Awaited HERE because the field must land before
  // the first terrain patch is built: a patch built before it keeps the old levels and will not meet its
  // neighbours. ?pool=<metres> raises the pools (drainage.js DRAIN_DEF.bias; 0.8 by default).
  if (params.has('flow') && params.get('flow') !== '0') {
    try {
      const { ensureDrainage } = await import('./world/drainage.js');
      ensureDrainage(params.get('body') || 'earth', params.has('pool') ? { bias: +params.get('pool') } : undefined);
    } catch (e) { console.warn('flow: the drainage field did not build', e); }
  }
  // THE WATER'S PARTS for the first world (world/waterhooks.js), awaited here for the same reason: they change the ground and
  // the water, and must land before the first patch. Each brings the drainage field with it.
  if (MODE.water.on) {
    try {
      const WH = await import('./world/waterhooks.js');
      await WH.loadWater();
      WH.ensureWater(params.get('body') || 'earth');
    } catch (e) { console.warn('water: the parts did not load', e); }
  }
  const world = prov.createWorld(scene);
  const painter = prov.createPainter(renderer);
  // Painter's targets have half-float attachments: without float colour buffers every pass is an
  // incomplete framebuffer and the sheet stays dark under the HUD (hardening review gap 12, seen
  // in Chromium with both extensions hidden). Say so, unless the painter declares a fallback.
  if (!gl.floatTargets && prov.using.render === 'real' && painter.floatFallback !== true) {
    say('Painted Cosmos needs a graphics feature this browser or driver does not offer (float colour buffers in WebGL 2): try a current Chrome, Edge, Firefox or Safari, with hardware acceleration on.');
    window.__pcNoGL = true;
    return;
  }
  if (painter._attachWorld && world.isStub) painter._attachWorld(world);
  // Build the first view quickly while the loading sheet is up, then go back to a frame budget.
  if (world.setBuildBudget) world.setBuildBudget(40);
  const explorer = prov.createExplorer();
  const ship = prov.createShip();

  // PHYSICS (COORDINATOR.md C14): one instance, fed the world's sampleSurface; the world reads
  // its fields, the simulation steps the explorer and the ship through its models.
  let physics = null;
  if (prov.createPhysics) {
    try {
      // PHYSICS' default seed: chosen so that weather happens at the real Earth spawn
      // (a thunderstorm crosses late in the first morning).
      physics = prov.createPhysics({ sampleSurface: (bodyId, d) => world.sampleSurface(bodyId, d) });
      // The world draws PHYSICS' weather marks itself (rain, snow, dust, rings, prints);
      // ?kits=0 leaves them out, ?weather=fair holds a clear sky (comparable captures).
      if (world.setPhysics) world.setPhysics(physics, params.get('kits') === '0' ? { kits: false } : undefined);
    } catch (e) {
      physics = null;
      console.warn('[painted-cosmos] physics could not start (' + (e && e.message) + '); using the built-in movement.');
      prov.fallback.push('physics: ' + ((e && e.message) || e));
    }
  }
  prov.using.physics = physics ? 'real' : 'stub';
  if (params.get('weather') === 'fair' && world.setWeather) world.setWeather({});

  const hudRoot = document.getElementById('pc-hud');
  const hud = createHud(hudRoot);
  // Name the keys as this keyboard prints them, where the browser can say (Chromium; elsewhere
  // the QWERTY names stand, and the action keys work by their letter anyway: src/core/input.js).
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
      navigator.keyboard.getLayoutMap().then((m) => { const l = keyLabels(m); if (l) hud.setKeyLabels(l); }, () => {});
    }
  } catch { /* not in a frame, not here */ }
  const input = new Input(canvas, { pointerLock: params.get('pointerlock') !== '0' });
  // Fingers (src/core/touch.js): the stick, the look and the pinch on the picture, the touch
  // HUD's controls; shown only once a finger touches, or on a phone or a tablet from the start.
  const touch = attachTouch(input, canvas);
  hud.bindTouch(touch);
  // Resolution: the output is capped by the preset (resize, below); the controller
  // scales the scene inside that.
  const dyn = new DynamicResolution({
    enabled: params.get('dynres') !== '0' && !params.has('bench'),
    // (the oil look: the picture is never drawn much under its full size. Its strokes are sized in the picture's
    // pixels; halved and stretched over a phone's screen they were "blurry and blotchy" (the owner, 2026-11-16: at 28
    // pictures a second the controller, which asks for 60, had halved the picture and dropped to the low tier, and
    // still did not reach 60). On a phone or a tablet the controller asks for 30 pictures a second, not 60, and gives
    // up at most a sixth of the picture's size; on a desktop a fifth, still asking for 60. A slow device keeps a sharp
    // picture and loses pictures a second.)
    tuning: params.get('look') !== 'oil' ? undefined
      : PRESET.id === 'desktop' ? { minScale: 0.8 }
        : { minScale: 0.85, targetMs: 33.3, highMs: 37, lowMs: 27, panicMs: 62, tierUpMs: 22,
          // (sharpFailWithin and sharpGiveUp 1: a rung lost within a minute of being climbed -- or of the start -- ends
          //  the climbing until the next rest, so a borderline view settles on the lower rung instead of stepping up
          //  and down every few seconds, each step a hitch: the independent review of v39.6, core/dynres.js)
          ...(SHARP_TOUCH ? { sharpHighMs: 21, sharpLowMs: 18.6, sharpDownAfter: 0.5, sharpFailWithin: 60, sharpGiveUp: 1 } : {}) },
    // Start at the best picture (top tier, full resolution) and give some of it up only when
    // the measured frame time asks: under 30 fps the controller sheds load within a second or
    // two, and it climbs back by careful steps (src/core/dynres.js). ?quality=0|1|2 pins the
    // tier (the resolution still adapts); ?scale= chooses where the resolution starts;
    // ?dynres=0 pins both.
    scale: params.has('scale') ? Number(params.get('scale')) : 1,
    // (a phone starts a tier down: the preset; the controller may climb from there)
    quality: params.has('quality') ? Number(params.get('quality')) : BEST_PIN || (TOUCH_OIL && params.has('bench')) ? 2 : PRESET.tier,
    minQuality: params.has('quality') ? Number(params.get('quality')) : 0,
    maxQuality: params.has('quality') ? Number(params.get('quality')) : 2,
    // THE SHARPENING LADDER (the owner's speed table of 2026-11-19: their phone draws 1028 x 480 for a screen of
    // 3086 x 1440, holds 60 a second with room to spare, and looks soft). How many rungs this screen has in it is
    // worked out in resize() below, once the canvas has a size; 0 until then, which is the game as it was.
    // ?dpr= or ?best=1 is an instruction about sharpness, so the ladder stands aside; ?sharpen=0 turns it off.
    sharpMax: 0,
  });
  const storage = safeStorage();
  // (on a touch screen a sheet's corner presses its key, as the touch HUD's tabs do)
  const tap = (code) => touch.tap(code, performance.now() / 1000);
  const audio = createAudio({ enabled: params.get('audio') !== '0' });
  // (the sheets letter their lines for the hand on the game: src/core/words.js, game.wordMode)
  const wordMode = () => { try { return game.wordMode(); } catch { return 'keys'; } };
  const map = createMap(hudRoot, { onSelect: (id) => game.sim.setTarget(id), press: tap, mode: wordMode });
  const book = createBook(hudRoot, { press: tap, onTurn: () => audio.event('paper'), mode: wordMode });
  // Sound may start only inside a click, a tap or a key press (Safari for the whole session;
  // Chrome, where a gamepad is not a gesture): start it there, in the capture phase so that no
  // handler can swallow the event first. Idempotent; a running context ignores it.
  // (Esc and browser shortcuts are not gestures: where the browser can say, skip what is not one.)
  const wake = () => {
    if (audio.state === 'running') return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    audio.start(true);
  };
  for (const t of ['pointerdown', 'mousedown', 'keydown', 'touchend', 'click']) document.addEventListener(t, wake, { capture: true });
  // A hidden tab stops the frame loop: silence the mix rather than freeze it (src/audio/audio.js).
  // (and while a phone is held upright the game waits, silent: see tick)
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else if (!upright) audio.resume(); });
  // The sketchbook's pictures live beside the save (their own key); ?save=0 keeps them in memory.
  const sketches = new SketchStore(storage && params.get('save') !== '0' ? storage : null);
  if (params.get('fresh') === '1') sketches.clear();
  const game = new Game({
    renderer, scene, camera, world, painter, explorer, ship, input, hud, map, book, audio, params, physics, dyn, sketches,
    autosave: storage && params.get('save') !== '0' ? new AutoSave(storage) : null,
  });
  game.showStats = params.get('stats') === '1';
  // Continue where the last visit ended, unless asked for a fresh start (?fresh=1).
  if (storage && params.get('fresh') === '1') clearSave(storage);
  else if (storage && !params.has('body')) {
    const saved = readSave(storage);
    if (saved && restore(game.sim, saved)) {
      debugNote = 'continued from a save';
      hud.setSubtitle('your journey continues on ' + game.sim.bodyId.charAt(0).toUpperCase() + game.sim.bodyId.slice(1));
      // Views already found look found again.
      if (world.setVistaFound) for (const [b, ids] of Object.entries(saved.vistas || {})) for (const id of ids) world.setVistaFound(b, id, true);
    }
  }
  // Fill the near field (wind grid, terrain cache) behind the loading sheet, not in frame one.
  if (physics && physics.warmUp) {
    try { physics.warmUp({ bodyId: game.sim.bodyId, time: game.sim.t, focus: game.sim.ex.p }); } catch { /* optional */ }
  }

  // The drawing buffer: the window's pixels at up to the preset's device pixels per CSS pixel,
  // and at most its pixels (the desktop: 1.5 and 3.7 MP, about 2560x1440, the coordinator's
  // ruling on hardening review P7: a 1080p screen and a Retina laptop keep every pixel, a 4K
  // monitor draws about 1440p and the browser stretches it; a phone 1.25; a tablet 1.25 and
  // 1.6 MP). The paper composite runs at this size whatever the render scale.
  const depthMode = renderer.capabilities && renderer.capabilities.reversedDepthBuffer ? 'reversed'
    : renderer.capabilities && renderer.capabilities.logarithmicDepthBuffer ? 'logarithmic' : 'standard';
  let ctxAA = false;
  try { const a = renderer.getContext().getContextAttributes(); ctxAA = !!(a && a.antialias); } catch { /* none */ }
  // (the read-out's line about the device: the preset, the buffer, the anti-aliasing and the depth)
  // (PAINTER's W2.5: painter.info.aa is the scene pass's MSAA samples, 0 for none)
  const aaMode = () => {
    try {
      const m = typeof painter.aaMode === 'function' ? painter.aaMode() : painter.aaMode;
      if (m) return String(m);
      const n = painter.info && typeof painter.info.aa === 'number' ? painter.info.aa : null;
      if (n > 0) return `msaa ${n}x`;
    } catch { /* the painter cannot say */ }
    return ctxAA ? 'msaa (canvas)' : 'none';
  };
  // (?dpr=: how many picture pixels to one screen point, in place of the preset's own. See preset.js bufferSize.
  // 0 or absent leaves the preset alone, so the game is exactly as it was without it.
  // ?best=1 asks for every pixel the screen has, which is what the owner asked about on 2026-11-18: on their S23
  // Ultra that is 3086 x 1440, nine times the pixels the phone is given today. ?dpr= still wins where both are given.)
  const DPR_PIN = Math.max(0, Math.min(4, +params.get('dpr') || (BEST_PIN ? window.devicePixelRatio || 0 : 0)));
  game.device = { preset: PRESET.id, ratio: 1, deviceRatio: window.devicePixelRatio || 1, w: 0, h: 0, depth: depthMode, aa: aaMode, sharp: 0 };
  // THE SHARPENING LADDER'S CEILING, in picture pixels to the screen point. Never more than the screen itself has
  // (more picture pixels than points is waste), never past what this kind of device may hold as drawing targets
  // (the preset's own limit and MAX_PIXELS), and nothing at all where the player has asked for a sharpness or
  // turned it off. Worked out afresh on every resize, because turning a phone changes the box.
  // ?sharpen=0 turns the ladder off; ?sharpen=N stands it on rung N and does not climb (one rung is a quarter of a
  // picture pixel to the screen point), which is how a rung is judged by eye on a real device without waiting for
  // the ladder to find it. The ladder may still give a pinned rung back if the frames go wrong: that is a safety.
  const SHARP_PIN = params.has('sharpen') ? Math.max(0, Math.min(12, +params.get('sharpen') || 0)) : 0;
  const LADDER_OFF = params.get('sharpen') === '0' || DPR_PIN > 0;
  const ladderRungs = () => {
    if (LADDER_OFF) return 0;
    const css = Math.max(1, canvas.clientWidth * canvas.clientHeight);
    const ceil = Math.min(window.devicePixelRatio || 1, Math.sqrt(Math.min(PRESET.maxPixels, MAX_PIXELS) / css));
    const rungs = Math.max(0, Math.floor((ceil - PRESET.dpr) / DYNRES.sharpStep + 1e-6));
    return SHARP_PIN > 0 ? Math.min(SHARP_PIN, rungs) : rungs;
  };
  let curSharp = 0;              // the rung the ladder stands on now (dynres decides; this applies it)
  const dprNow = () => (DPR_PIN > 0 ? DPR_PIN : curSharp > 0 ? PRESET.dpr + DYNRES.sharpStep * curSharp : 0);
  // THE SPEED TEST HOLDS THE PICTURE'S SIZE while it asks its questions at a sharper one (core/bench.js). A phone
  // fires a resize for things that have nothing to do with the game -- the address bar sliding away as the panel is
  // scrolled is enough -- and that put the picture back to its own size in the middle of the owner's v27 table: the
  // last eight rows were measured at a size the test did not know it was at, and read 16.7 ms whatever was asked.
  let heldSize = null;
  game.holdPictureSize = (w, h) => { heldSize = w > 1 && h > 1 ? { w: w | 0, h: h | 0 } : null; if (heldSize) { camera.aspect = heldSize.w / heldSize.h; camera.updateProjectionMatrix(); painter.resize(heldSize.w, heldSize.h); } else resize(); };
  function resize() {
    if (heldSize) { camera.aspect = heldSize.w / heldSize.h; camera.updateProjectionMatrix(); painter.resize(heldSize.w, heldSize.h); return; }
    const b = bufferSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1, PRESET, dprNow());
    camera.aspect = b.w / b.h;
    camera.updateProjectionMatrix();
    painter.resize(b.w, b.h);
    dyn.sharpMax = ladderRungs();
    if (curSharp > dyn.sharpMax) { curSharp = dyn.sharpMax; dyn.sharp = curSharp; }
    Object.assign(game.device, { ratio: b.ratio, deviceRatio: window.devicePixelRatio || 1, w: b.w, h: b.h, sharp: curSharp });
    // a phone turned upright while the game waits: the picture under the slip is laid again
    if (isUpright() && window.__pcReady) { try { game.repaintFitted(); } catch { /* the next frame paints */ } }
  }
  window.addEventListener('resize', resize);
  resize();
  // Moving the window to a screen of another scale changes the device pixel ratio without a
  // resize event in some browsers (hardening review P12): watch for it, and re-arm each time.
  const watchDpr = () => {
    try {
      const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      mq.addEventListener('change', () => { resize(); watchDpr(); }, { once: true });
    } catch { /* an old browser: the resize event will have to do */ }
  };
  watchDpr();
  // (2026-11-18, the owner: "its kinda light and slow ... optimization needs to be done somewhere while keeping the
  // looks".) GIVING BACK SHARPNESS INSTEAD OF DRAWING SMALL AND STRETCHING. When the frames are slow the resolution
  // controller asks for a smaller picture. Its ordinary way of giving one is to draw the scene at a fraction of the
  // canvas and stretch it back up at the end - which the oil look must never do (its strokes are sized in the
  // picture's own pixels, and a picture at 0.8 of the canvas stretched over a phone's screen was "blurry and
  // blotchy": the owner, on their phone), AND WHICH BARELY SAVES ANYTHING AT A PINNED SHARPNESS, because the last
  // full-screen pass still costs every pixel of the big canvas.
  // So where the player has ASKED for a sharpness (?dpr=, ?best=1), the controller's cut is taken off THE CANVAS
  // ITSELF: the drawing buffer shrinks, every pass gets cheaper in proportion, one picture pixel is still one canvas
  // pixel, and the browser makes the one clean step up to the screen. It is never taken below what the phone was
  // given before this (the preset's own ratio), and it is rounded to quarter steps so the targets are not rebuilt
  // for every small wobble of the frame time.
  const applyDynScale = (sc, sharp = curSharp) => {
    // THE LADDER, where there is no asked-for sharpness: a rung is a quarter of a picture pixel to the screen
    // point, taken on THE CANVAS ITSELF -- never by the painter drawing small and stretching, which the oil look
    // must not do. Rung 0 is exactly the picture the device was given before this existed.
    if (!(DPR_PIN > 0)) {
      const want = Math.max(0, Math.min(dyn.sharpMax, sharp | 0));
      if (want !== curSharp || (want > 0 && !game.device.w)) {
        curSharp = want;
        const b = bufferSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1, PRESET, dprNow());
        if (b.w !== game.device.w || b.h !== game.device.h) {
          camera.aspect = b.w / b.h;
          camera.updateProjectionMatrix();
          painter.resize(b.w, b.h);
          Object.assign(game.device, { ratio: b.ratio, w: b.w, h: b.h, sharp: curSharp });
        } else game.device.sharp = curSharp;
      }
      if (painter.setRenderScale) painter.setRenderScale(sc);
      return;
    }
    // (2026-11-18, found by an independent reader and measured) THE FLOOR IS THE PIN, NOT THE PRESET. Written as
    // max(PRESET.dpr, ...) this RAISED an asked-for sharpness instead of holding it: ?dpr=1 on a 2x desktop took the
    // 1280x720 the player asked for straight up to 1920x1080 on the first frame, and ?dpr=0.75 on the basic-graphics
    // laptop went 1440x747 -> 1920x997. The player asked for a softer, faster picture and was given a sharper,
    // slower one, against this file's own promise that "?dpr= still wins". Worse, with the canvas pinned at the
    // preset's own ratio the frame controller could then shed NOTHING at all: at ?dpr=1 on a desktop it drew 2.07
    // megapixels at every rung of its ladder, where before it stepped 0.92 -> 0.59 -> 0.35 -> 0.23. A slow device
    // simply stayed slow. Whatever the canvas cannot take off is handed back to the painter's own render scale.
    const floor = Math.min(DPR_PIN, PRESET.dpr);
    const want = Math.max(floor, Math.round(DPR_PIN * sc * 4) / 4);
    const b = bufferSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1, PRESET, want);
    if (b.w !== game.device.w || b.h !== game.device.h) {
      camera.aspect = b.w / b.h;
      camera.updateProjectionMatrix();
      painter.resize(b.w, b.h);
      Object.assign(game.device, { ratio: b.ratio, w: b.w, h: b.h });
    }
    if (painter.setRenderScale) painter.setRenderScale(Math.min(1, (DPR_PIN * sc) / want));
  };
  if (SHARP_PIN > 0) dyn.sharp = Math.min(SHARP_PIN, dyn.sharpMax);
  applyDynScale(dyn.scale, dyn.sharp);
  painter.setQuality(dyn.quality);
  // PHYSICS' particle counts and sampling follow the tier too (hardening review P8): a tier
  // drop then sheds CPU as well as pixels, and the top tier gets its full storms.
  if (physics && physics.setQuality) physics.setQuality(dyn.quality);
  const showCard = params.get('card') !== '0' && !params.has('bench');
  hud.showStart(showCard);
  if (!showCard) { game.started = true; game.hintOn = false; }
  else {
    // The title card is the loading screen: it says what it is waiting for, on the bare sheet.
    loading.textContent = '';
    hud.setWaiting(true);
    hud.setStartStatus('preparing the paper\u2026', true);
    game.canStart = false;
  }

  const sim = game.sim;
  // The elemental powers (?powers=1; docs/POWERS.md): loaded only when asked for.
  if (params.has('powers') && params.get('powers') !== '0') {
    Promise.all([import('./core/powers.js'), import('./ui/powers.js'), import('./physics/powers.js')]).then(([core, ui, phys]) => {
      // (2026-11-23) A AND B OF THE NEWEST PHYSICS, from the address, so a pair of stills can be made of each:
      //   ?ripfeel=0   the tear as it first was: a flat plateau arriving everywhere at once, every cast alike
      //   ?powerfar=0  every grain of every power back inside the box round the PLAYER (a far tear loses its stream)
      //   ?timehold=0  the rain and the plants step as they did at v32 inside a stopped place
      if (phys && phys.POWERFX) {
        if (params.get('ripfeel') === '0') phys.POWERFX.rip = false;
        if (params.get('powerfar') === '0') phys.POWERFX.far = false;
      }
      if (prov.TIMEHOLD && params.get('timehold') === '0') { prov.TIMEHOLD.rain = false; prov.TIMEHOLD.plants = false; }
      const powers = new core.Powers();
      core.attachPowerInputs(powers, window);
      ui.attachPowersUi(powers, hudRoot);
      // (where a place on the world lies on the screen, for the aim mark of ui/powers.js: its spot in css pixels, how
      // many pixels a metre is there, and how flat a ring on the ground lies to the eye)
      const _pv = new THREE.Vector3(), _pu = new THREE.Vector3(), _pc = new THREE.Vector3();
      powers.project = (q) => {
        const root = world && world.bodies && world.bodies.get ? world.bodies.get(sim.bodyId) : null;
        if (!root) return null;
        _pv.set(q.x, q.y, q.z).applyQuaternion(root.quaternion).add(root.position);
        _pu.set(q.x, q.y, q.z).normalize().applyQuaternion(root.quaternion);
        _pc.copy(_pv).sub(camera.position);
        const flat = Math.abs(_pc.dot(_pu)) / (_pc.length() || 1);
        _pv.applyMatrix4(camera.matrixWorldInverse);
        if (_pv.z > -0.5) return null;
        const el = renderer.domElement, w = el.clientWidth || 1, h = el.clientHeight || 1, k = (h / 2) / (-_pv.z * Math.tan((camera.fov * Math.PI) / 360));
        return { x: w / 2 + _pv.x * k, y: h / 2 - _pv.y * k, k, flat: Math.min(1, Math.max(0.12, flat)) };
      };
      let fells = 0;
      powers.onCast = (id) => { if (!audio) return; audio.event(id); if (powers.fells !== fells) { fells = powers.fells; audio.event('timber'); } };
      sim.powers = powers;
    }).catch((e) => console.warn('powers: ' + ((e && e.message) || e)));
  }
  // ?clock=even: every world turns at its own even rate (the game's clock is uneven: slow dusks
  // and dawns, short nights; an instrument that sets an hour and lets the clock run wants it even).
  if (params.get('clock') === 'even') sim.unevenClock = false;
  // The platform (W3.4, src/core/platform.js): fullscreen and the sideways lock on the first
  // touch, the wake lock while playing by touch, the silent switch, iOS's Home Screen hint.
  const platform = attachPlatform({
    touch, started: () => game.started, storage, enabled: params.get('fullscreen') !== '0',
    notice: (text) => { game.uiNotice = text; game.uiNoticeUntil = performance.now() + 9000; },
  });
  const debug = {
    game, sim, world, painter, renderer, scene, camera, dyn, physics, map, book, audio, storage, sketches, touch, platform, using: prov.using, note: debugNote, gl,
    get powers() { return sim.powers || null; },   // (the elemental powers, for the harnesses and the lab: ?powers=1 only)
    info: () => ({ ...game.info(), using: prov.using, fallback: prov.fallback, fps: debug.fps, frames: game.frameCount, scale: dyn.scale, quality: dyn.quality, sharp: dyn.sharp, sharpMax: dyn.sharpMax, settled: worldSettled(world, game.frameCount),
      device: { ...game.device, aa: aaMode(), fov: +camera.fov.toFixed(2), aspect: +camera.aspect.toFixed(4) }, platform: { ...platform.state }, upright }),
    teleport: (o) => sim.teleport(o),
    aimAt: (id) => sim.aimAt(id),
    setTimeScale: (k) => { sim.timeScale = Math.max(0, Math.min(20, k)); },
    // Force lightning (setMood.sky.flash = 1) for `frames` frames: nobody has seen it yet.
    flash: (frames = 1) => { game.forceFlash = Math.max(1, frames | 0); },
    // Set the game clock (seconds): the weather is a function of it. The sun moves with it
    // (use setHour or teleport({ hour }) afterwards to choose the light).
    setClock: (t) => { sim.t = Math.max(0, +t || 0); },
    setHour: (h) => { sim.eph.setSunHour(sim.bodyId, sim.t, norm3(sim.ex.p), h); },
    // Resolves when the world has had nothing left to build for `frames` frames in a row.
    settle: (frames = 12) => new Promise((resolve) => {
      let n = 0;
      const f = () => { n = worldSettled(world, game.frameCount) ? n + 1 : 0; if (n >= frames) resolve(true); else requestAnimationFrame(f); };
      f();
    }),
    // A test drives the clock itself (tests/motion.mjs): hold() stops the frame loop, step(dt, n)
    // then runs n frames of exactly dt seconds each, whatever the machine's pace.
    hold: (on = true) => { held = !!on; },
    step: (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) game.frame(dt); return game.frameCount; },
    fps: 0,
    errors: [],
  };
  let held = false;
  window.__pc = debug;
  if (params.has('bench')) attachBench(debug);
  window.addEventListener('error', (e) => debug.errors.push(String(e.message)));

  let last = performance.now();
  let settledFrames = 0;
  const warm = { started: false, done: false, frame: 0 };
  debug.warm = warm;
  let judged = 0;
  let fpsAcc = 0, fpsN = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dtMs = now - last;
    last = now;
    if (dtMs <= 0 || held) return;
    // A phone held upright (W3.4): a slip asks for it to be turned sideways, and once the first view
    // is ready the game waits under it (no time passes, no sound); what the fingers did meanwhile
    // is dropped when it is turned back.
    const up = isUpright();
    if (up !== upright) {
      upright = up;
      hud.setUpright(up);
      if (up) audio.pause();
      else { if (!document.hidden) audio.resume(); dyn.rest(); judged = 0; input.take(0); }
    }
    if (up && window.__pcReady) return;
    game.frame(dtMs / 1000);
    platform.frame(now / 1000);
    // The controller judges frames only once the first view is on the paper (loading and the
    // first settle are not the machine's pace), and not the first second after that.
    if (window.__pcReady) judged += dtMs / 1000;
    const r = judged > 1 ? dyn.frame(dtMs) : { changed: false };
    if (r.changed) {
      applyDynScale(r.scale, r.sharp);
      painter.setQuality(r.quality);
      if (physics && physics.setQuality) physics.setQuality(r.quality);
    }
    fpsAcc += dtMs; fpsN++;
    if (fpsAcc > 500) { debug.fps = Math.round((1000 * fpsN) / fpsAcc * 10) / 10; fpsAcc = 0; fpsN = 0; }
    // "Ready" = a complete frame is on screen: the terrain around the camera has settled
    // (or, for a world that cannot say, a generous number of frames has passed).
    if (!window.__pcReady) {
      const settled = worldSettled(world, game.frameCount);
      settledFrames = settled ? settledFrames + 1 : 0;
      const firstView = settledFrames >= 2 || game.frameCount > 900;
      // Then, still behind the card, every shader the journey will need is compiled (a compile
      // in mid-game stalls the frame for 0.1 to 1 s on Windows' ANGLE and trips the resolution
      // controller): see prewarm() below.
      if (firstView && !warm.started) {
        warm.started = true;
        if (showCard) hud.setStartStatus('mixing the colours\u2026', true);
        prewarm({ world, painter, renderer, scene, camera }).then((r) => { Object.assign(warm, r); }, (e) => { warm.error = String((e && e.message) || e); })
          .then(() => { warm.done = true; warm.frame = game.frameCount; });
      }
      // Ready once warm and the view is whole again (the warm step may have built more), or a
      // generous number of frames after it.
      if (warm.done && (settledFrames >= 2 || game.frameCount > warm.frame + 300)) {
        window.__pcReady = true;
        dyn.rest();
        loading.classList.add('pc-done');
        hud.setWaiting(false);
        hud.setStartStatus('{click} to begin');
        game.canStart = true;
        if (world.setBuildBudget) world.setBuildBudget(5);
      }
    }
  }
  requestAnimationFrame(tick);
}

// Compile every shader the game will draw before the first frame counts (hardening review P3).
// PAINTER's hooks, when they exist (A2): world.prewarm() makes what is otherwise made late (every
// world's dabs and flora washes, the weather kits) and puts it where a compile of the scene finds
// it; painter.prewarm(scene, camera) compiles the scene as its scene pass draws it (into its own
// target) and lays each post-process pass once. Without the painter's hook, three compiles every
// material in the scene graph here, visible or not, with a render target bound: the scene is
// drawn into Painter's targets, and three keys a program by the bound target's colour space, so
// a compile for the screen would be compiled again at its first real draw. Then each program is
// asked for its uniforms, which waits for its link here, behind the card (without
// KHR_parallel_shader_compile the compile returns at once while the GPU process is still
// linking). A safety net of 90 s keeps a driver that never reports completion from holding the
// card. Resolves to what it did, for the read-out (window.__pc.warm).
async function prewarm({ world, painter, renderer, scene, camera }) {
  const t0 = performance.now();
  const programs = () => (renderer.info && renderer.info.programs ? renderer.info.programs.length : 0);
  const p0 = programs();
  const steps = [];
  const work = (async () => {
    if (typeof world.prewarm === 'function') { await world.prewarm(); steps.push('world'); }
    if (typeof painter.prewarm === 'function') { await painter.prewarm(scene, camera); steps.push('painter'); }
    else if (typeof renderer.compileAsync === 'function') {
      const rt = new THREE.WebGLRenderTarget(2, 2);
      const prev = renderer.getRenderTarget();
      let done;
      try { renderer.setRenderTarget(rt); done = renderer.compileAsync(scene, camera); }
      finally { renderer.setRenderTarget(prev); }
      await done;
      rt.dispose();
      steps.push('scene');
    }
    try { for (const p of renderer.info.programs || []) if (p && p.getUniforms) p.getUniforms(); } catch { /* the draw will tell */ }
    steps.push('linked');
  })();
  let timer = null;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), 90000); });
  const how = await Promise.race([work.then(() => 'done'), late]);
  clearTimeout(timer);
  return { how, steps, ms: Math.round(performance.now() - t0), programs: programs() - p0 };
}

// Has the world finished building what the camera can see? The stub says so through
// isSettled(); Painter's world exposes `busy` (pending build jobs); anything else gets time.
function worldSettled(world, frames) {
  if (typeof world.isSettled === 'function') return world.isSettled();
  if (typeof world.busy === 'number') return world.busy === 0 && frames > 3;
  return frames > 90;
}

// localStorage, or null where it is blocked (private windows, sandboxed frames): never throws.
function safeStorage() {
  try {
    const s = window.localStorage;
    const k = 'painted-cosmos.probe';
    s.setItem(k, '1'); s.removeItem(k);
    return s;
  } catch { return null; }
}

// What this browser's WebGL can do, from one throwaway context: WebGL 2 at all, EXT_clip_control
// (reversed depth), and float colour buffers (Painter's targets are half-float).
function probeGL() {
  const out = { webgl2: false, clipControl: false, floatTargets: false };
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return out;
    out.webgl2 = true;
    out.clipControl = !!gl.getExtension('EXT_clip_control');
    out.floatTargets = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  } catch { /* out says what was found */ }
  return out;
}

function norm3(p) {
  const l = Math.hypot(p.x, p.y, p.z) || 1;
  return { x: p.x / l, y: p.y / l, z: p.z / l };
}

boot().catch((e) => {
  console.error('[painted-cosmos] could not start:', e);
  say('the paper tore: ' + (e && e.message ? e.message : e));
});
