// Painted Cosmos: which look the game is drawn in, for modules that must stay free of three and of the page (the look
// data, the surface: they are also loaded in Node by the tests). OWNER: PAINTER.
// render/shared.js sets `oil` once, when it is loaded, from the address (`?look=oil`); everything else only reads it.
// `wanderer`: the new explorer (bare head, cloak, lantern; it flies by itself, no jetpack: the owner, 2026-11-15). For
// the prototype it comes with the oil look; read this, not `oil`, wherever the explorer's own behaviour is meant.
// `powers`: the elemental powers are on (main.js sets it from the address, ?powers=1, before anything is made; docs/POWERS.md).
// `calm`: a calmer forest floor to compare (render/shared.js sets it from ?floor=calm; data/looks/earth.js).
// `beasts`: THE ANIMALS (the owner, 2026-11-23: "at least 25 different animals in every biome ... animated, with
//   routines, hunting and hunted, fish and birds"). A NUMBER and not a yes-or-no, so the forty kinds can be let in a
//   handful at a time and the owner can be shown A and B of the same still:
//     0  off. No module of the creatures is imported at all, exactly as none of the powers is without ?powers=1.
//     1  THE FIVE, all within sight of where the explorer lands: red deer, red fox, brown hare, grey heron, brown
//        trout -- a herbivore, a hunter, the hunted, a bird, a fish, and two real hunts between them.
//     2  ... and the rest of the wood and the water: raven, boar, wolf, lynx, squirrel, marten, badger, tawny owl,
//        goshawk, kingfisher, teal, otter, beaver, frog, dragonfly, and the five swarms.
//     3  ... and the coast, the mountain and the canyon: the whole forty of data/looks/earth.js `fauna`.
//   Every kind carries its own `stage` saying which number lets it in, so raising the flag never moves an animal
//   that was already standing: it only adds more beside it.
//   THE CREATURES ARE AN OIL-LOOK FEATURE. Each biome's list of animals rides under its `oil.over` (so the live
//   watercolour game cannot see one) and overlayOil below is what lays those lists on, which it only does with the
//   oil look. So ?beasts=1 without ?look=oil finds no animals anywhere, which is the safe way round.
export const MODE = { oil: false, powers: false, calm: false, beasts: 0, water: null, get wanderer() { return this.oil; } };

// THE WATER (group E, docs/lead/WATER-DESIGN.md; the owner, 23-24 Nov: water that runs downhill, pools, rivers that reach the
// sea, lakes, waterfalls, fjords, and water that answers the player and the weather). Every part has its own switch in the
// address, read by waterFromSearch before anything is made (main.js, gallery.js), and none does anything without the oil
// look. `on` is true when any part that changes the WORLD is asked for (rivers, lakes, ponds, puddles, swell, falls,
// fjord): world/waterhooks.js then fetches and attaches those parts, with the drainage field they all stand on (so these
// imply ?flow=1). The paint and the player's parts (wpaint, wakes, splash) are read where they are used.
//   ?rivers=tree   rivers drawn from the drainage field's own flow tree (world/rivers.js); else today's _riversOil
//   ?lakes=1       lake beds in the basins the field fills          ?ponds=1    ponds in flat glades
//   ?puddles=1     puddles that come with rain and dry after it     ?swell=1    streams that rise after rain
//   ?falls=1       waterfalls where rivers meet cliffs              ?fjord=1    fjords at high river mouths
//   ?wpaint=1      the water's new strokes on rivers, ponds and lakes (the default on this branch; 0: v37's;  ?wakes=2  ring
//                  2: and its new colour, under review)                                       waves per pixel (1: v37's)
//   ?wsea=0        the same for the sea and the water at its level (0: v37's, the default; without it, as ?wpaint= says
//                  when that is given: ?wpaint=0 is v37's water everywhere, ?wpaint=2 the new paint everywhere)
//   ?splash=1      splashes going in, from footsteps, from a low flight
//   ?runoff=1      the water that comes and goes with the rain: runnels that run in a storm and dry after it, streams and
//                  ponds that rise and fall back (needs ?rivers=tree: the runnels come from the flow tree; world/waterstate.js)
//   ?bends=0       with ?rivers=tree: the wide rivers wander as the streams do, without their S-bends (for the A/B)
//   ?mount=1       with ?rivers=tree: MOUNTAIN STREAMS: torrents down the mountains' flanks into their valleys and on into
//                  the wood's rivers (world/mountain.js; the mountains' own flow, the drainage field as it is)
//   ?wcut=1        with ?look=oil: the water program's cuts (render/materials.js WCUT; 0, the default: v37's program)
//   ?seaonce=0     the water's programs read the sea map as they did, at every call (1, the default: read once; the very
//                  same picture, a smaller program -- render/materials.js SEA_ONCE_GLSL)
// A NUMBER or 0 for each: 0 is off.
// THE DEFAULT IN THE OIL LOOK (the owner, 24 Nov: "No do make it look different i give you access": what has passed review
// becomes the default; the coordinator's order): with ?look=oil and nothing said, the rivers of the flow tree (with their
// S-bends) and the lakes, ponds, puddles and fjord are ON, with the drainage field they stand on. Each part builds only on a
// world whose look asks for it (the rivers where there is a wood; world/hydro.js by the look's keys; world/waterhooks.js
// builds nothing on a world without a wood), so only Earth changes. To turn them off: ?rivers=old ?lakes=0 ?ponds=0
// ?puddles=0 ?fjord=0 ?falls=0 -- all six together are the oil look's ground water as it was. The FALLS are on too (the look
// director passed them with the water's paint's curtain fix, 24 Nov: they ship with water-paint, never before it). The
// watercolour game (no ?look=oil): every part of the ground off, exactly as it was. The water's paint: the new strokes on
// rivers and ponds (`wpaint` 1; the look director passed the split, 24 Nov, for the release after v39.3, on condition that
// lakes wider than about 150 m stay v37's like the sea), v37's on the sea (`wsea` 0) until the sea from the air passes;
// the player's (`wakes`, `splash`) are the paint lane's (above).
// (the object as it stands before waterFromSearch is asked -- a test, a module read on its own -- is the game with no water
//  part; the game and the gallery ask waterFromSearch before anything is made, and with ?look=oil it sets the defaults)
MODE.water = { on: false, rivers: 0, lakes: 0, ponds: 0, puddles: 0, swell: 0, falls: 0, fjord: 0, wpaint: 1, wsea: 0, wakes: 1, splash: 0, runoff: 0, bends: 1, mount: 0, farwater: 0, fwgold: 0, wcut: 0, benchw: 0, seaonce: 1 };
export function waterFromSearch(search) {
  const W = MODE.water;
  let q;
  try { q = new URLSearchParams(search || ''); } catch { return W; }
  const n = (k, d) => { if (!q.has(k)) return d; const v = q.get(k); if (v === 'tree') return 1; const x = parseInt(v, 10); return isFinite(x) ? x : d; };
  const oil = q.get('look') === 'oil', d = oil ? 1 : 0, rv = q.get('rivers');      // (the oil look's defaults: above)
  W.rivers = rv === 'tree' ? 1 : rv === 'old' || rv === '0' ? 0 : d;
  W.lakes = n('lakes', d); W.ponds = n('ponds', d); W.puddles = n('puddles', d); W.swell = n('swell', 0);
  W.falls = n('falls', d); W.fjord = n('fjord', d);
  // (24 Nov: the look director found the open sea from the air a checker of blocks at ?wpaint=1, and passed the strokes on rivers
  //  and ponds; the coordinator: the strokes the default there, the sea on v37's until its own fix passes)
  W.wpaint = n('wpaint', 1);
  W.wsea = q.has('wsea') ? n('wsea', 0) : q.has('wpaint') ? W.wpaint : 0;
  W.wakes = n('wakes', 1); W.splash = n('splash', 0); W.runoff = n('runoff', 0); W.bends = n('bends', 1); W.mount = n('mount', 0);
  // (the far view's water line: the rivers drawn into the far ground as a line from the signed distance to their centre, so
  //  that from 1 km up a river narrower than the ground's vertices lie apart still reads; a paint switch, it changes no
  //  ground. On by default in the oil look since the look director passed it, 24 Nov 18:22; ?farwater=0 the opt-out)
  W.farwater = n('farwater', d);
  // (the golden hour in the far water line, ?fwgold=1: the line takes the water's own gold toward a low sun, so the line and
  //  the lake beside it turn gold together; render/farground.js. Off until the look director has seen it)
  W.fwgold = n('fwgold', 0);
  // (THE WATER'S CUTS, ?wcut=1 with the oil look (the coordinator, 24 Nov 21:36: the owner's phone found the water the second
  //  largest cost, 5.3 ms at the brook's bank and at least 4.2 ms from 400 m): the water program's work cut where it shows
  //  nothing or nearly nothing -- render/materials.js WCUT. 0, the default: v37's water program to the letter)
  W.wcut = n('wcut', 0);
  // (the speed test's water table, ?bench=water: the far water line's data packed and its paint compiled in whatever the
  //  switch says, behind one uniform, so the table can ask it either way from how the run started; core/bench.js)
  W.farwaterBench = q.get('bench') === 'water' ? 1 : 0;
  // (THE SEA READ ONCE, the coordinator 30 Nov: E-W2 found the water's programs reading the sea map again at every call,
  //  PHYSICS read it once with the same sums, so it is on in every water material, in either look; ?seaonce=0 the old way)
  W.seaonce = n('seaonce', 1);
  // (the speed tests: the water's cuts compiled in behind one uniform, so a table can ask them either way from how the run
  //  started; core/bench.js)
  // (2 the water table, ?bench=water: the cuts and their pricing rows; 1 the foot table and the whole one, ?bench=foot or
  //  ?bench=1: the cuts alone, so the phone tier's rows are priced with the ground running -- the coordinator, 30 Nov)
  const bq = q.has('bench') ? (q.get('bench') || '1').toLowerCase() : '';
  W.benchw = bq === 'water' ? 2 : (bq === 'foot' || bq === '1') ? 1 : 0;
  W.on = !!(W.rivers || W.lakes || W.ponds || W.puddles || W.swell || W.falls || W.fjord || W.runoff || W.mount);
  return W;
}

// THE OIL LOOK'S OWN CONTENT, laid over the looks ONCE when the look is switched on (render/shared.js calls this; with
// the look off nothing is touched, so the default game's worlds are what they were). A look may name kinds of tall
// plant that exist only in the oil look (`flora.tallOil`: appended to `flora.tall`), and a biome may change any of
// its own fields for it (`oil.over`; in it `tallOil: [a, b]` names two of the look's oil-only kinds, as `tall` names
// two of its kinds). First use: the firs and bare trees of Neptune's snowfield (the owner, 2026-11-16).
// A look may also give some of its hand-placed sites another biome for the oil look (`oil.sites`: { index: biome id }):
// Earth's first site, where the explorer lands, is the AUTUMN wood in the oil look (the owner's references for the
// wood are all of autumn, and the first play of the look on a phone landed in the green wood: 2026-11-16).
export function overlayOil(LOOKS) {
  for (const id of Object.keys(LOOKS)) {
    const L = LOOKS[id];
    if (!L || L._oilLaid) continue;
    L._oilLaid = true;
    const base = L.flora && L.flora.tall ? L.flora.tall.length : 0;
    if (L.flora && L.flora.tallOil) L.flora.tall = (L.flora.tall || []).concat(L.flora.tallOil);
    if (L.oil && L.oil.sites && L.sites) for (const k of Object.keys(L.oil.sites)) if (L.sites[+k]) L.sites[+k] = [L.sites[+k][0], L.sites[+k][1], L.oil.sites[k]];
    for (const b of L.biomes || []) {
      const o = b.oil && b.oil.over;
      if (!o) continue;
      Object.assign(b, o);
      // (?floor=calm: a look's calmer variant of the same fields, for a side-by-side the owner chooses from)
      if (MODE.calm && b.oil.overCalm) Object.assign(b, b.oil.overCalm);
      if (o.tallOil) { b.tall = o.tallOil.map((k) => base + k); delete b.tallOil; }
    }
  }
}

