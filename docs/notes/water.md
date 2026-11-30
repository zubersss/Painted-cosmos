# WATER notes (group E: everything wet on the ground)

The design is `docs/lead/WATER-DESIGN.md` (read it first). This file is the hand-over: what is built, on which branch,
what is next. Kept current after every step; the container can restart.

## Hand-over (READ THIS FIRST; kept current)

**30 Nov 23:50, PAUSED (the coordinator: the owner has paused all work).** Nothing running, everything pushed: design-water
2bf41ce, water-phone fce6519 (= 5c83f2b's content), water-seaonce 1b305b4 (live as v39.5.7). Passed to W3, E-W2 and D.
Resume only when the coordinator says so. Open when work resumes: the owner's ?bench=foot table (then ?wcut=1 / tier-0
defaults if the coordinator says), W3's storm runnel (then the dry/storm stills), C's meres follow-up, W3's lace cut answer,
the banding recheck at the confluence when W3's flow texture lands.

**Branch `design-water`** (the water branch; the coordinator merges it, never this session). Cut from `look-proto` = live
`main` at v37. The coordinator's GO (24 Nov): lane 0 first, push, tell the coordinator; then build W1 RIVERS here; two
other sessions build the other lanes. Every step: behind a switch, the three suites green, A/B stills opened (bank, 150 m,
1 km), the phone cost derived with its speed-test row, stills to the LOOK DIRECTOR (session_01R5Brhzz2JPPF6Ecz6XRQHx) for
review before a step is called done, a short message to the coordinator (session_01R5Bri1TV3HBTyuxNZZuhNw) after each.
The weather group lands the rain field (its section 9.3: `fields.rain` at 32 a face, mm/h, 2 Hz, `rainAt`,
`rainBetween`, a GPU channel `pcRainAt`): use theirs for rain (the design's `uRainCells[8]` and `rainAt` are replaced).

**30 Nov 05:20, WATER-PHONE (the coordinator's packaging for the speed release):** branch water-phone from look-proto
dc353fa (v39.5.5): 571ea3d (?wcut, bits 1 2 4 64 128, their plumbing, the rows in ?bench=foot and ?bench=water; 0 px over
2/255 against v39.5.5 at the high-river frame, each checkout with its own lab) and 5c83f2b (F's 256, 512, 1024). Suites 328
/ 127 / 449. (30 Nov 15:00 e3b38cd and 8e1298d, the sea read once under bit 2048: reverted at 16:00; the sea read once
ships from water-seaonce on v39.5.6, which already holds 571ea3d and 5c83f2b.) The release set if ?bench=foot shows the water heavy: ?wcut=1 for everyone, ?wcut=1927 on tier 0, 64 in reserve.
Anything new for the phone goes on BOTH design-water and water-phone.
E-W2 (30 Nov 03:00, 04:17): the water at ?wsea=1 is 8,494 instructions (v37's 4,591); its six sea-only parts 304 together,
none worth dropping on the phone (E-W2's judgement); the phone's lever for the new sea is the sea on v37's paint (uWSea 0).
Its row 'shore view: the sea on v37's paint' (offered with ?wsea=1) is on water-sea a1872d1, waterhooks.js only.
E-W2 (30 Nov 14:12): F PASSED the new sea (?wsea=1 with ?farconwater=0, water-sea a6d6b55; the default program unchanged);
the default proposal (the owner's side-by-side, the phone row, 9,022 against 7,826 instructions, the motion check) waits
for the owner's foot table. Asked E-W2 next (measurement only): whether the water program's four sea-map reads are shared
by the compiler, and what one shared read would save (for PHYSICS, if it does not). RESULT (14:17, water-bodies 221aa4c):
36 sea-map reads a water pixel (runup 12, waves 12, local sea 8, the waves' way 4), NOT shared by spirv-opt; read once,
12 reads and 341 instructions fewer in every water program (v37's 4,591 to 4,250, 7.4 %). PROPOSED to D (PHYSICS, the
file's owner): a once-a-pixel pcPhysSeaAt and variants of the four taking its results; the water's main wires to them
behind a switch with a ?bench=foot row and an identical-picture still, when D's functions exist.
**30 Nov, THE SEA READ ONCE (?seaonce, ON by default; the define PC_SEA_ONCE; the coordinator 14:29):** E-W2 found the
water's programs reading the sea map again at every call (36 reads a pixel, 44 a vertex); D wrote pcPhysSeaRead and five
twins (pcPhysWaterDR, pcPhysWaterLongR, pcPhysWaterRunupR, pcPhysSeaLocalR, pcPhysSeaDirR) from the same templates as
the originals (design-weather 9a9fc91, a patch for v39.5.6). render/materials.js SEA_ONCE_GLSL: each stage's main reads
the sea once at its top (the vertex before vBody moves) and five macros pick the twins under the define, the originals
without it. Every water material defines it unless ?seaonce=0 (data/mode.js W.seaonce, either look). The foot and water
tables have a row at the bank and 400 m up that builds the programs the other way from how the run started ('program').
THE SHIPPING BRANCH: water-seaonce, from look-proto 5d1a371 (v39.5.6): 35924ff (D's patch, unchanged) and 1b305b4 (the
wiring). design-water carries the same since 30 Nov 16:00 (it first had a fragment-only version under bit 2048 of ?wcut,
f5154c7: replaced; water-phone's 8e1298d and e3b38cd reverted, the release took v39.5.6 instead).
CHECKED: with ?seaonce=0 the preprocessed vertex and fragment programs (dumped from the high-river frame) are byte for
byte v39.5.6's. COUNTED (r2 tools/shadercount, the high-river frame): fragment 4,588 to 4,199 (texture reads 58 to 34),
vertex 1,687 to 1,259 (reads 44 to 12); all compile as WebGL 2. Earlier on design-water (stream view) the shipped
?wpaint=1 program went 6,535 to 6,145.
SEEN (design-water's own lab, the stream view, ?physics=1&wtime=200&pre=30, the 9 mm sea with its map; the page's clock
frozen so a frame repeats: performance.now held, frames grabbed until two in a row match; fragment only at that time): the
define flipped on and off in one page, the drawn water material checked to be on the read-once program. CALM: 0 pixels
differ, on and off. ROUGH (1.8 m forced into the uniforms before each draw, to exercise the sea's numbers; a test, not a
look): 15 px at 2 levels, where two frames of the same build differ by 5 to 20 px at 2 to 3. Sheet: water-cuts/seaonce-ab.jpg.
E-W2 COUNTED IT INDEPENDENTLY (16:02): the same numbers to the instruction; with ?wsea=1 (the new sea, on a scratch copy of
water-sea with this diff) fragment 9,022 to 8,632 and vertex 1,753 to 1,325: the same saving. Merging water-sea later meets
three small conflicts in materials.js (the vDep line, the pcWCut(32) line, the define line in makeWaterMaterial). F PASSED
the calm/rough sheet (15:21: 'take it for the phone, and for the desktop too').
THE PROOF (one lab at a time, each checkout its own; clock frozen, frames grabbed until two in a row match; scripts in the
session scratch, not committed). With ?physics=1&wtime=200&pre=30 (sea map live at the high-river frame; at the shore the
map is off and the sea 0 m, the physics held at a zero step after the move): v39.5.6 against water-seaonce 13,696 px over
2/255 at the high-river frame, all over the water's strokes and some clouds; BUT two loads of water-seaonce itself differ
by 14,585 (max 110): with physics on, page loads do not repeat. DECIDING TEST, one water-seaonce page, read-once switched
off and on in place (the drawn material checked on each program): high-river 0 px over 2/255 (2,549 at 1-2 levels, as two
settled frames of one build differ), the shore 3 px at 1 level. THE SAME CHANGE, NO CHANGE OF PICTURE.
WITHOUT PHYSICS (the form that repeats across loads), v39.5.6's lab against water-seaonce's: the high-river frame 0 px
differ at all; the shore view 43 px at 1-2 levels, 0 over 2/255 (the drawn water on the read-once program, checked).
PROVED. Sheet: water-cuts/seaonce-proof-v3956.jpg (top the high-river frame, bottom the shore; left v39.5.6, right
water-seaonce). Head for the coordinator: water-seaonce 1b305b4. LIVE as v39.5.7 (30 Nov 18:14, pull request #53,
b7d8ffe; the coordinator's gate: high river and on foot 0 px against v39.5.6). The owner's foot table will price it.

**30 Nov 02:00, THE PHONE (the coordinator):** the whole slimmed ground links and draws on v39.5.4 but frames are
"horribly slow" (the owner): the controller at its floor, tier 0 scale 0.85. The coordinator asked for ?bench=foot with
?canopy=1 (its water rows price the water with the ground running). UNTIL IT IS IN: NO NEW DEFAULT THAT ADDS PER-PIXEL WORK.
?wcut is READY (a one-line default, data/mode.js W.wcut); asked the coordinator whether to hold the far line's gold (a
dozen operations on far-line pixels at the golden hour) until then; offered a stronger tier-0 cut (the march halved
everywhere on the phone, or skipped past 60 m) behind its own bit and row once the foot table says where the water's time
goes. Passed to W3 and E-W2 (their paint's extras stay behind their switches).

**STATE (29 Nov, 21:40), NEWEST FIRST.** design-water HEAD b88a90a and after (pushed). v39.7 (branch v397) carries d7d3fc0.
- WAITING ON THE OWNER'S PHONE: ?bench=water, 34 rows (all run headless, none failed): the new paint against v37's at the
  bank, the shore and the first view; ?wcut's three cuts (F PASSED ?wcut=1 as the default IF the phone shows a saving),
  all three, and the pricing rows (flat colour, no march, no waves) at the bank and from 400 m; the far line from 1 km.
  Then: flip ?wcut=1 to the default (mode.js W.wcut) if the rows show a saving; say what the pricing rows point at next.
- 3773788: c.capOnly only with ?runoff (the puddles' leak into C's dry bed: it WAS the v39.7 gate's 37 px, the
  coordinator's re-render; merged into v397 as ad8ac026);
  rivers.js currentAt for W3's one way a stroke cell (W3 writes aFlowC behind wpaint >= 1; ruling sent 29 Nov);
  ?fwgold=1 the far line's golden hour (built, compiles; needs a better still before F).
- RUNOFF: SEEN ON v39.7 (29c3f74, water-runoff/v397-runnel-dry-storm.jpg). F (21:03): DRY PASS (the empty gully, the
  damp darker bed, no blue ghost); STORM HOLD THE DEFAULT: a lit tan path, not water -- for W3: darker than the bank (V
  0.30-0.36, S about 0.30, hue 34-38), it must move (strokes along the flow, a few long thin cool-grey light streaks about
  +0.15 over the body, the rain rings), a broken edge (no ruled lines, no outline). THEN THIS SESSION: the same pair again
  (dry / storm, eye 2.5 m; the place in the section below) and one from about 10 m, on a v397-or-later checkout with its
  own lab.
- THE RUNNEL'S RULED EDGE (W3, 30 Nov: a flat-bottomed strip, the water more than 10 cm deep to a straight wall, so the
  paint has no band to break): fixed IN THE CARVE (rivers.js, ?runoff=1 only), as the water lead chose over tapering the
  depth in the mesher (the ground and the water then tell the same story, dry or wet): runnelWaver 0.8 (the width +-30 %
  along it over some 7 m), runnelBank 0.35 (the bank meets the water at 1.5 x 0.35 where it was 3.0 / 2), runnel 3.5 (was 2,
  so the widths hold). MEASURED over 120 runnels: widths p10 0.8, p50 1.9, p90 2.6 m (were 1.1, 1.8, 2.2); the water's last
  0.10 m of depth to its edge over p50 0.16 m, p90 0.44 (were 0.10, 0.30). runoff.test.mjs holds p50 >= 0.12. NOT SEEN yet:
  W3 renders the storm runnel with it after merging design-water.
- THE GOLD on the far line: F ruled soften, lighten, then default: MADE and SEEN (toward the sun the line +0.06 in value,
  half the warm shift; away from it nothing moves), DEFAULT in the oil look, ?fwgold=0 the opt-out.
- C's ?meres=1 (the misty wetland's pools as fewer, larger meres, 29 Nov): AGREED, C makes it (surface.js _generic is C's).
  Nothing of the water's depends on the wetland's pattern (drainage reads waterBaseAt, the large-scale height only; rivers
  and hydro act in the wood only; the far line reads the rivers; W3's sea byte is by level). Told C to watch the contract
  test's ship stand, the wetland's stations, and PHYSICS' fetch table (misty_wetland 40 m). C's A/B (farview fcf2331,
  docs/shots/painter/farview/meres/): EDGES fine (bank, 420 m, 1 km). The dark diagonal strokes on the wide meres from
  420 m are v37's paint (farview is v39.5, wpaint 0): to be judged with W3's paint (v39.7's default). ONE WATER FROM A
  MILE (F's wish): the wetland's liquid is paler and more mirror (looks/earth.js misty_wetland [0.74, 0.82, 0.84] refl
  0.9) than the woods' ([0.68, 0.78, 0.84] refl 0.72), so from the air the meres take the pale sky; proposed to C: under
  ?meres=1 the wetland takes the woods' liquid. F AGREED (23:59): judge the strokes with W3's paint; under ?meres=1 the
  wetland takes the woods' liquid (refl 0.72); if it loses its misty pale character on foot, keep that in the mist and the
  reeds, not in a different water. C WROTE IT (30 Nov 00:11, farview): under ?meres=1 the wetland takes the woods' liquid
  in surface.js's two liquid reads (the far colour, and qr/qg/qb/qk for the water mesh); off unchanged to the bit; a fifth
  of the water stays in small reed pools (F's note). Left alone: world/index.js biomeInks (the near kits' bed ink, about
  0.03 in red: not worth it). Waiting on C's A/B with wpaint=1 (bank, 1 km, the green wood's river in frame).
- W3's FLOW TEXTURE (one way a stroke cell) is BUILT on water-paint (2b6e774, e4e37ce): render/waterflow.js, 128 x 12 m
  texels round the eye from currentAt, the five conditions met (from 400 m it changes 0 px: the river takes the pixel's own
  way up there anyway); its confluence A/B is with F. ?bench=water now runs a lane's rows for view '400' too (W3's 'river
  strokes the pixel's own way'). Tests in Node: set MODE.oil again after loadWater (render/shared.js reads the address).

**STATE (24 Nov, 18:45), the short of it.** THE WATER IS LIVE in v39.3 (look-proto 87053ed; merged here 48f1809). Before that, v39.2 shipped WITHOUT the water (the coordinator pulled it at its gate for two
faults, both now answered); the water goes into v39.3 with the weather. design-water HEAD 792d1f1 = v39.2 (look-proto c7d8d9e)
merged in (df7c3ba: the ground sample 25 floats, the water's still at 23, the far view's snow at 24; W3's runoff cap and swell
to take 25, 26; THE LAYOUT FOR THE WATER LANES IS THIS SESSION'S, the coordinator's word) plus:
- THE FIRST VIEW (05aa102): keep r 3 and Earth's oil.face [100, -6.9] (surface.js getSpawn reads a look's oil.face for the
  landing it already picks): in the game, the river beside the explorer into the distance, the ship on the left, 8.5 % water
  plus 2.8 % churn against v39.1's 6.4 % (first-view-3.jpg).
- FROM THE AIR (792d1f1, "THE WATER FROM THE AIR" below): the old high frame has little water because the rivers run
  elsewhere; the added gate frame at the landing's river (cam=high&yaw=145.6&pitch=-13.4) shows it and a lake; 150 m and
  400 m read; at 1 km the 19 m river is lost in the far ground itself. v39.3 TOOK 792d1f1 (the water ships with the weather).
- THE FAR WATER LINE (a1f12fd, then e01eea8 the lake's own colour by the angle; C agreed; F PASSED 18:22): DEFAULT in the oil
  look (?farwater=0 opts out); waiting for the coordinator's next batch. The ground-sample layout is now CS 30 (27-29 the line's).
- Earlier today, all on this branch: W1 rivers with S-bends and point bars (the trees stand back from the bars, F passed);
  mountain streams behind ?mount=1 (F: the white water is W3's paint, queued); THE DEFAULT FLIP in the oil look (rivers of the
  tree, lakes, ponds, puddles, fjord, falls on; ?wpaint 0); the speed test's falls view, ?bench=water; the landing's river
  (oil.springs, oil.keep, the save's nudge); RUNOFF behind ?runoff=1 (the hydrograph on the weather's clock, streams falling
  within the hour; runnels 1-2 m, F passed; c.capOnly for C's dry bed; still OFF until W3's muddy colour and C's dry bed).
- ORDER (the coordinator): W3 splits rivers and ponds from the sea (done, 05bfe0a on water-paint), E-W2 and W3 fix the sea,
  then the mountain streams (W3's white water; nothing of this session's blocks them).
OPEN: F's sand-bar colour (C, after the cliff); the runnel's mud colour (W3); the far water line (asked). The lead's sessions:
coordinator session_01R5Bri1TV3HBTyuxNZZuhNw, F session_01R5Brhzz2JPPF6Ecz6XRQHx, E-W2 session_01R5Bri2xowNiwS1SnP3VG3f,
E-W3/W4 session_01R5Bri2fSASVVvyrSG11UGF, C session_01R5Bri2AMBsFiRcxvUUZMvu, A1 (far trees) session_01R5Bri1GA9riShvfh4TrjW4,
D (weather) session_01R5Bri2bBgFSfCmxpKKuURT (src/physics/index.js is now the water's).

### LANE 0 (built and pushed 24 Nov, commit b5924da): the hooks, the switches, the speed test's water views

- `src/data/mode.js`: `MODE.water` and `waterFromSearch(search)`: `?rivers=tree ?lakes= ?ponds= ?puddles= ?swell= ?falls=
  ?fjord= ?wpaint= ?wakes= ?splash=`. `MODE.water.on` = any part that changes the world (rivers, lakes, ponds, puddles,
  swell, falls, fjord). Read in `main.js` (after the beasts line) and `art/gallery.js` (after the flow block).
- `src/world/waterhooks.js` (new): `loadWater()` (fetches drainage.js, rivers.js, hydro.js, falls.js as asked; nothing
  without a switch or without the oil look), `ensureWater(bodyId)` (drainage, then `attachRivers(S, drain)`, then
  `attachHydro(S, drain, S.rivers)`; once a world), `frame(st, dt, camL, lighting)` (steps `WATER_PARTS`),
  `WATER_BENCH` (rows a lane adds for the speed test's water views, from its own file).
- Stubs that fix each lane's contract (their headers say it exactly): `src/world/rivers.js` (W1), `src/world/hydro.js`
  and `src/world/falls.js` (W2).
- `src/world/surface.js`, EXACTLY these hooks (each does nothing while the part is null):
  1. constructor: `this.rivers = null; this.hydro = null;` (after `this.drain = null;`);
  2. `makeSample`: four fields `still, bank, cap, swell`;
  3. `_base`, right after `c.L = this._bigL(x, y, z);`: `if (this.rivers) { c.s = this.rivers.sample(this, c); return; }`;
  4. `_forest`, right after the water level (`} else b.lq = L - 0.4;`) and before `if (!full) return;`: one line that fills
     a scratch `H` with the parts of `b.h` and calls `this.hydro.forest(this, c, b, H)` if `this.hydro`;
  5. the coast branch of `_generic`, right before `h = hh + C.n3(x * R / 9 ...`: `let lqC = NaN; if (this.hydro) { hh =
     this.hydro.coast(this, c, hh, T); lqC = c.lqC; }`, and right after `lq = this.sea == null ? 0 : this.sea;`:
     `if (lqC === lqC) lq = lqC;`;
  6. `sample`: `c.still = c.bank = c.cap = c.swell = 0; c.lvR = NaN; c.turbW = NaN; c.fspdW = 0` beside `c.fu = 0; c.fv = 0;`,
     and `o.still = c.still; ...` beside `o.fu = c.fu; o.fv = c.fv;` (written EVERY time: the v37 rule);
  7. (added 24 Nov for E-W2) right after the drainage block that sets `o.turb` and `o.fspd`: `if (c.turbW === c.turbW)
     { o.turb = c.turbW; o.fspd = c.fspdW; }` -- a water part that owns the water there (a mouth cut, a pond, a fall) MAY set
     c.turbW (0..1) and c.fspdW (m/s); without it E-W2's 380 m cut through the coast's berm painted white end to end;
  8. (W1) in `_forest` right after the water level: `if (c.lvR === c.lvR) b.lq = c.lvR;` (the rivers' own level).
- FOUND BY E-W2 (24 Nov): the flat 26 m shelf and sheer wall at Earth's coast (stills w10, w11 of the design) are sample()'s
  BERM (a water group's ground lifted where its weight falls under 0.55-0.78), not the coast recipe; W2 cuts through it with
  lane 0's hooks only.
- `src/world/index.js`: a `let WATERH` beside `DRAIN`; two lines after `DRAIN.ensureDrainage` (fetch the hooks on first
  use when `MODE.water.on`; `WATERH.ensureWater(active.id)`), one line after the animals' block (`WATERH.frame(...)`).
- `src/core/bench.js`: THE WATER VIEWS. The speed test's own view (the landing) has 0.0 % water, so two places on Earth
  are held for the water's rows: the BANK (the nearest water to E1, found at run time so it follows ?rivers=tree; two
  metres back, looking the way the water runs longest) and the SHORE (E9, at the waterline); the run waits for the
  arrival veil after a move. Rows: `as set,
  bank view`, `bank view: no water drawn`, then any `WATER_BENCH` rows for the bank; the same for the shore; then the old
  `as set` row goes back to the landing. A water view's "as set" is left out of the agreement check.
- MEASURED: bit-identical with every water switch off: the old surface (HEAD) and the new on 40,000 samples in each of
  four settings (watercolour/oil x without/with the drainage), every field of the old sample object: 0 differ.
  Test: `src/world/waterhooks.test.mjs` (switches, nothing attached without a switch, the hooks asked only when attached,
  the fields written every time, the frame).

### W1 RIVERS (built 24 Nov, this session; behind ?rivers=tree) -- REVIEWED BY F: PASS

F (look director), 24 Nov, on ab-150m, ab-1km, ab-bank, ab-main150, ab-coast150, B-game-landing: "B is one river system
where A was scraps; the brook at the landing sits right." Its one open point (the far water near V 0.8 against the rules'
0.45-0.70; hue from the sky's zenith, not grey) is the paint's: forwarded to E-W3/W4 (session_01R5Bri2fSASVVvyrSG11UGF).
The other water sessions: E-W2 bodies (lakes, ponds, puddles, falls, fjords), session_01R5Bri2xowNiwS1SnP3VG3f, branch
water-bodies; E-W3/W4 paint and player (with FV5 and the night key), session_01R5Bri2fSASVVvyrSG11UGF, branch water-paint.
This session is the water group's lead: it answers their questions on the design and their seams.

- `src/world/drainage.js`: `keepTree` keeps `to`, a float `accF`, the routing order `ordR`; `rough` (2.5 m at 450 m) is laid on
  the base field for a SECOND flood used only for the routing (`lvlR`), so the levels (`lvl`, the lakes, the staircase) stay
  v34's exactly. `ensureDrainage` asks for both when `MODE.water.rivers` and the oil look are on.
- `src/world/rivers.js`: `buildRivers(S, D, opts)` / `attachRivers(S, drain)`; `RIVER_DEF` holds every number. Read its header.
  The level: `P = min(max(lvl, ter - cutMax), P upstream)` down the tree. The sample grades `c.L` toward `P + depth` within
  55..220 m of a river and sets `c.lvR = c.L - depth` (the lake's level blended in where the field fills a basin), which
  `_forest` uses in place of the staircase. Twigs (`_sf3`) are kept, masked by a slow noise, ending at the tree's rivers by
  the side of the nearest segment. The noise side streams (`_sf2`) are NOT used in tree mode: the tree's own streams are the
  tributaries.
- Earth's look: `oil.springs: [{ at: 'landing', up: 4, acc: 30 }]` keeps a brook by the landing.
- MEASURED: 267 reaches (246 joins, 9 sea, 12 edge), 21 mouths, 13 lakes, 10,383 segments, 1.6 MB; sample 1.49 us against
  2.29 us (today's rivers, same run), the river part 0.55 us; BUILD, COLD, ON A QUIET MACHINE (three fresh processes, the
  first build as the game makes it): drainage 54-55 ms (two floods 25) + rivers 90-92 ms (the index 62-66) = 143-147 ms,
  inside the design's 150 ms (the 160-175 ms first reported were measured while test suites ran alongside). Game: landing
  view water 6.8 % (was 0.0), bank view 20.9 % (the search finds the new brook at 8 m).
- PHONE COST, DERIVED (14 ns a water pixel, 32 ns a ground pixel, design section 2): landing view +0.33 ms of water (23,540 px;
  range 0.19-0.66), which replaces 0.75 ms of ground if the phone skips hidden ground; bank view 1.0 ms (today's 0.9). Script:
  patch building a third cheaper. Load about 0.4 s on the phone (assumed 2.5x this machine). Bench: there is no runtime
  switch for the rivers (the ground is built from them), so the phone compares TWO RUNS, with and without ?rivers=tree: the
  as-set rows and the bank and shore views' no-water rows.
- Stills: `docs/shots/painter/water-w1/` (A today | B tree, at the bank, 150 m over the landing, 150 m over the new main river,
  1 km, the coast; the tree maps; the game's landing and bank views).
- AFTER THE PUSH (polish): the index packed flat (no per-node arrays: the same network to the pixel); the seam at the
  exact/coarse switch (100 m) closed -- the coarse field undercut 100 m at 0.97 % of samples past it, by up to 37 m, which
  would dip the hills along a line; now the two meet at 100 m and the river's level eases across the last 25 m. Test 7
  walks out from the rivers and holds the ground's steps over 1 m to today's along the same lines (9,455 steps over 0.25 m
  against today's 17,411; at the switch line no more than today's).
- NOT DONE (said plainly): the drop to the sea at each mouth (W2's mouth cut and fall: the wood stands at least 12 m over the
  sea everywhere on Earth); grey from the air (W3); basins flood only along channels (W2's lake beds).
- TRIED AND REFUSED: the index built from a full window of the grid round each chunk (face arithmetic, no walk): 200 ms
  against the walk's 65; the walk stays.
- NEXT for W1: (done: the S-bends, below); the main river by the
  landing is now a brook (a spring with a larger catchment would bring a wider one past it: one number in Earth's look).

### RUNOFF (data side built 24 Nov, this session; ?runoff=1 with ?rivers=tree): the owner's own ask

"how the water collects and drifts into ponds or into runways into the rivers and oceans". The DATA is this session's, the
DRAWING the water-paint lane's (E-W3/W4): the contract below was sent to it before building.
- `src/data/mode.js`: `?runoff=1` (`MODE.water.runoff`; counts as a part that changes the world).
- `src/world/rivers.js` (under runoff): the twigs are RUNNELS: about four in five of them run (half without runoff), and
  they reach 160 m from a stream (110 without); `c.cap = 0.6` m on a runnel, and on the heads of the tree's smallest streams
  (catchment under 40 nodes, eased from 24); the water level there is the FULL one. `c.swell` (how much water rises after
  rain) is now also 0.6 of a lake's basin.
- `src/world/waterstate.js` (new): `WATERSTATE = { wet, rise, mud, rain, from }`, a hydrograph at the eye stepped once a
  frame (a WATER_PART): from the weather's rain field when the physics has it (`physics.fields.rain.rainBetween` over the
  last 30 min and 3 h, asked twice a second), else from the ground's wetness (the world's `uWx.y`). `RUNOFF` holds the
  numbers, all on THE WORLD'S CLOCK (an hour of weather is a game minute, WEATHER.timeScale 60; mended 24 Nov, see the A/B
  below): runnels run at about 1 mm in ten minutes, up in 60 s, down in 300 s; streams from the last half hour's rain and
  0.15 of the three hours' before it, 63 % of 0.4 m for 6 mm, up in 300 s, down in 1,200 s; mud 0.7 of the rise. The rain
  field is asked over 10, 30 and 180 GAME seconds (the world's 10 min, 30 min, 3 h).
- `src/world/waterhooks.js`: loads waterstate.js when `?runoff=1`; the frame's ctx now carries `physics` (world/index.js
  passes it).
- THE PAINT'S SIDE (E-W3/W4): `depthNow = vDepth - (1 - WATERSTATE.wet) * cap`, discard where none is left; the water lifted
  by `WATERSTATE.rise * swell`; a swollen river browner by `mud`. Until that lands ?runoff=1 shows only the longer, denser
  twigs, all the time.
- SEEN (a Node map of the surface, not the renderer): `docs/shots/painter/water-runoff/map-runoff-storm-dry-3km.jpg`, the
  runnels (cyan) running at full wet and gone in the dry.
- Test: `src/world/runoff.test.mjs` (the switch; the hydrograph's timings; the part reading the rain field when there is
  one, the wetness when not, not every frame; the data: runnels carry cap, rivers swell, the landing dry).
- THE A/B IN A STORM AND AFTER (24 Nov, 13:10-13:25, this session; W3's paint d18ca49 merged onto 7f3ad70 in a SCRATCH
  worktree only, nothing of it pushed here). Gallery, oil, quality 1, 936x372, `?rivers=tree`, A `runoff=0`, B `runoff=1`.
  WATERSTATE was PINNED to the hydrograph's own output (stepRunoff, 1 s steps, a storm of 30 mm/h for 20 min, then dry),
  not timed live: STORM = minute 15 (wet 0.97, rise 0.089 m, mud 0.155) under `&wx=rain`; AFTER = minute 60 (wet 0.26,
  rise 0.157 m, mud 0.275) under `&wx=after`. Stills `docs/shots/painter/water-runoff/`: `ab-near.jpg` (eye 2.5 m, 9 m from
  the runnel 40 m north of the landing), `ab-150m.jpg`, `after-150m-crop-ab.jpg`, `near-dry-vs-storm.jpg` (the same frame,
  state pinned dry vs storm). SEEN: in the storm the runnel runs full (a stream about 4 m wide in its gully); an hour after,
  a thin ribbon down its middle; pinned dry, the gully bare. Without the switch that runnel is not there at all (the ground
  is not carved). Within 300 m of the landing: 1,064 wet cells (3 m) without, 1,163 with, 139 of them water only in the wet
  (and 40 heads of small streams become wet-only). From 150 m the runnels are under the trees; the river: same water area
  in the storm (17,087 vs 16,881 water-blue pixels), a hint warmer; an hour after it reads GREYER, not brown (mud 0.28).
  PROBLEMS FOUND: (1) THE DRY GULLY KEEPS A RIVER BED'S BLUE: its sample's second colour is (0.45, 0.63, 0.84), the bed's
  colour under water, so the dry runnel reads as a ghost of painted water (`near-dry-vs-storm.jpg`, top). Where all the
  water is cap water (cap >= depth) the bed wants the dry bed's colours: C's recipe, asked. (2) THE STREAMS STAYED UP FOR
  THREE HOURS: the rise's target came from the rain of the last 3 h, so after a 20 min storm it held until the rain left
  that window, then fell over 30 min. FIXED (the coordinator, 13:27): the target is now the last half hour's rain and 0.15
  of the older (quick and slow flow). AND A WORSE FAULT FOUND IN FIXING IT: the hydrograph ran on GAME seconds while the
  weather runs 60 times faster (the game's day is 25 min; physics/weather.js WEATHER.timeScale; cloudfield.js rainBetween
  lays a game second of 6 mm/h as 0.1 mm), so its "last half hour" was 30 hours of weather. Now every time in it is the
  world's: a frame's game seconds times RUNOFF.clock (60, held equal to WEATHER.timeScale by the test), the rain field asked
  over 10, 30 and 180 game seconds (also far cheaper: 2, 6 and 36 quadrature steps, where the old 10,800 s window took
  2,160). A storm of 30 mm/h for 20 min, the hydrograph's own output (runoff.test.mjs asserts it): runnels 0.6 at 3 min,
  full at 10, 0.10 twenty minutes after the storm; streams peak 0.32 m eleven minutes after it, 0.13 an hour after it,
  0.09 at 3 h, 0.003 at 4 h 20; a 20 mm soaking over 3 h still gives 0.25 m as before. In the game: runnels within seconds
  of a heavy shower and gone about twenty seconds after it; streams falling over the next minute or so. Also mended: the
  rate at the eye is fields.rain.now (it read the per-texel array). The A/B stills were taken with the state pinned, so
  they stand.
- AFTER F'S REVIEW (13:27: keep it OFF; three things before it is shown): (a) WIDTH, done here: a runnel's bed and water are
  `RIVER_DEF.runnel` = 2 times narrower than the twig it replaces, its banks as steep (only under ?runoff=1). MEASURED
  (rain-only water, 8-direction transects at 120-400 runnel points within 1.5 km of the landing): wet width p10 2.0, p50
  3.0, p90 3.5 m before; p10 1.2, p50 1.9, p90 2.2 after. The few wider (to 6.7 m) are rain-only water in a small lake
  basin and the head of a small stream, not runnels. SEEN: `runnel-narrow-ab.jpg` (the storm and an hour after, before |
  after; trees now stand nearer the narrower runnel). (b) THE DRY BED: C asked for a flag; written in surface.js `_forest`
  (rivers.js cannot know the bed, the recipe makes it): `c.capOnly` 1 where ALL the water is rain-only (cap >= lq - h),
  reset every sample; C gives such a bed the dry bed's colours after the coast cliff. Measured: 255 of 317 runnel points;
  the rest are hollows a runnel crosses, deeper than its cap, which keep a pool in the dry (natural). Of all the cap water
  in the wood, 429 of 557 points are also wet without runoff: the heads of small streams, which by design keep part of
  their water in the dry. KNOWN, small, not fixed: where a runnel's mouth meets a river, the river's shallow margin within
  the runnel's own zone loses up to 0.6 m in the dry (a notch a runnel wide). (c) COLOUR, muddy storm water: W3's paint
  (`WATER_FRAG` PC_RUNOFF's mud line), driven by RUNOFF.mudK; F's target hue 35-40, S 0.30-0.40, V 0.45-0.55 in the storm
  light, the churned edge a step lighter, not white. Tests: runoff.test.mjs (runnels 1-2 m, capOnly exactly where the cap
  holds all the water). (3) The swollen river's brown is too weak to
  read from 150 m (F's call). For W3: after v39.2 C's snow takes patchgen slot 24, where water-paint packs the runoff's cap
  (24, 25): they move to 25, 26 on water-paint's merge.

### THE DEFAULT FLIP (24 Nov, this session; the owner via the coordinator: reviewed work becomes the default tonight)

`src/data/mode.js` waterFromSearch: with `?look=oil` and nothing said, `rivers` (the tree, with its S-bends), `lakes`,
`ponds`, `puddles` and `fjord` are 1; opt-outs `?rivers=old` (or `0`), `?lakes=0`, `?ponds=0`, `?puddles=0`, `?fjord=0` (all
five: the oil look as it was). `falls` stays 0 until the water's paint lands the curtain (then `W.falls = n('falls', 1)`).
The watercolour game (no `?look=oil`): every part 0, as it was. Merged first: `origin/water-bodies` 7c4daa6 (W2's parts
build only where the look asks: 221040b).
- `src/world/waterhooks.js` ensureWater builds NOTHING on a world without a wood (the drainage field alone changes a world's
  white water and pools): `?flow=1` still builds the field anywhere, as it did.
- `src/core/save.js` (PILOT's file, the coordinator's word: "if needed, lift or nudge to dry ground on load"): a place saved
  on dry ground that stands in shallow water NOW comes back on the nearest dry ground within 24 m; one saved swimming still
  swims.
- THE FOUR CHECKS, measured: (1) the landing dry, its brook 32 m off with every default part on (rivers.test: under 60 m);
  (2) 800 places on the old brook's banks within 400 m of the landing: 11 stand in water now (up to 0.56 m, none deep
  enough to swim); loaded through the real Sim and restore, all 11 come back on dry ground, moved 1.5-3 m; nobody can load
  inside a bank (restore sets the explorer on the ground as it is now: it always did); (3) the speed test's bank view finds
  water 12.5 m from its spot with a long run of it (the old: 2 m); (4) every other world: the same samples, bit for bit,
  under the default address (`?look=oil`), with no drainage, rivers or hydro built; Earth alone changes.
- `src/world/waterhooks.test.mjs` test 1 now holds the defaults and their opt-outs.
- HELD BY THE COORDINATOR (11:26): THE LANDING LOST ITS RIVER (the owner's approved first view is a wide stream under the
  maples; on the default it was a 5.5 m brook, and from 150 m no river by the landing). Cure, in Earth's look
  (`data/looks/earth.js` oil): `springs: [{ at: 'landing', up: 16, acc: 1100, ramp: 10 }]` -- catchment added sixteen nodes up
  the tree from the landing, growing over ten (`ramp`, new in rivers.js), so the river widens down to the landing -- and
  `keep: [{ at: 'landing', r: 12 }]` (new in rivers.js): the river bends round the landing, its water's edge at least 12 m
  off (a nearer point of the curve carried out along the line from the landing, eased). MEASURED: the river by the landing
  18.8 m wide, its centre line 22 m and its water's edge 16 m from the landing, the landing dry; the bank view finds water
  12.5 m off; 28 of the 800 old bank places stand in water now (up to 1.24 m) and the save's nudge, widened to 24 m, brings
  all 28 back on dry ground (moved up to 13.5 m).

- THE OWNER'S FIRST VIEW IN THE GAME (24 Nov 14:00-14:47; the coordinator held v39.2 on it). The gallery's cam=trees lost
  the river, so the GAME page was opened on a fresh start (/?look=oil&fresh=1&save=0, 1280x720, the camera as the game
  places it). v39.1 (main 038b885): the stream beside the explorer on the left, 6.4 % of the frame water. The v39.2 candidate
  (2d40220): the river behind the ship on the right, 1.8 %: LESS, against the coordinator's ruling. Why: the game faces the
  camera toward the ship, which it parks on the flattest dry ground 16 m off (sim.js spawnOn), and keep r 12 had moved the
  river and so the ship. FIX (earth.js oil + one optional field in surface.js getSpawn): `keep` r 3 (the water 6.5 m from
  the landing, still dry) and `oil.face: [100, -6.9]`, the first view's yaw and pitch at the landing the world already
  chooses (same spot, same ground, no pad; only with MODE.oil; the watercolour game's spawn has no yaw: 0 of 1,568,000
  values differ). The facing was chosen by counting the water in the camera's view at every facing for keep 12, 8, 5, 3
  and 2 (a ray count from 5 m behind the explorer, +-44 degrees): 46 at keep 3 and yaw 100, about 41 for v39.1, 22 for the
  candidate; the ship's likely berth stays in frame on the left. SEEN in the game: `first-view-fix-game.jpg` (the river from
  beside the explorer into the distance on the right, a riffle, the ship on the left, a meadow of yellow flowers): 8.5 %
  water-blue and 2.8 % white churn, against 6.4 % for v39.1; the three side by side `first-view-3.jpg`.

### 29 Nov: THE v39.7 GATE'S SPECKS, AND ONE WAY A CELL FOR W3

- THE COORDINATOR'S NOTE (v39.7 gate, 29 Nov): with ?glades=0&wpaint=0&stalk=0 against v39.6 the high-river frame
  (cam=high&yaw=145.6&pitch=-13.4, 15.4 h) differs by 37 px, a few 2-px specks of water at the far left. TRACED: the water's
  program and the ground's, every optional define off, are the same between v396 and v397 (a script preprocessed both;
  W3's edits there are numerically the same: an unused variable, wsp * 1.2 named once, braces); ?wcut is compiled only
  with ?wcut or ?bench=water; WATER_MATS and benchWPaint only register the speed test's rows. FOUND, a real leak and this
  session's own: surface.js c.capOnly ("all of the water here is rain-only", for C's dry bed) was said to be 0 without
  ?runoff, but the PUDDLES (?puddles=1, on by default) set c.cap too, so it was 1 at every puddle, and C's recipe
  (farview 8aba44c, in v39.7) acts on it: near a river its bed is damp earth, and on a far patch -- where the river's band
  is widened by the patch's footing, `this.foot` -- a puddle tens of metres from a river took the damp bed's colour for the
  far blue line. FIXED: c.capOnly only with ?runoff=1 (merged into v397 as ad8ac026). IT WAS THE 37 PX: the coordinator's
  re-render at the gate's own frame (936x372): v39.7 with the fix against v39.6, 0 px over 2 levels; v39.7 before against
  after the fix, exactly the 37 px (max 63) at x 38-76, y 285-304 -- a small pool at the far left, a flat pale green in
  v39.6 and light blue before the fix. v39.7 fully proved (every visible change has its own switch).
  A FLAWED RENDER, WITHDRAWN: I first reported "the leak is not the 37 px" from two renders that were BOTH served from
  this checkout (tools/lab.mjs serves the checkout ITS OWN SCRIPT lives in, not the folder it is started from: run a
  worktree's own `node tools/lab.mjs` from inside it). Corrected to the coordinator the same evening; the true A/B on a
  v397 checkout with its own lab is below when it lands. The same mistake spoiled my first "v39.7 runnel" stills (they
  were design-water, which has no PC_RUNOFF paint: the runnel full and clear blue in the dry). (My 1024x480 renders
  could not have shown it anyway: both were the same code.)
- currentAt(x, y, z, out), world/rivers.js (for W3, who asked which: the averaged current of the patch's own vertices, or
  the river's own): the river of the tree's own way downstream at any place, blended where two meet exactly as sample()
  does, in the tangent plane. So the mesher can find each water vertex's stroke cell (the paint's cell is a function of
  the place, chunks.js pcGroundChart) and ask the current at its CENTRE: the same answer on every patch and at every level
  (an average over a patch's own vertices would differ across a patch's edge and pop with the level), truer at a meeting.
  TESTED (rivers.test.mjs): the same way as the sample at 4595 of 4595 river points, 104 of them round the landing's
  meeting of waters.

- THE RUNOFF ON v39.7 (ad8ac02, a v397 checkout with its own lab; W3's runoff paint and C's dry bed both in it), SEEN:
  a rain-only runnel 155 m east of the landing (found by script: cap 0.6, all its water rain-only; the old near view's
  stream is permanent since the landing's spring), eye 2.5 m, the hydrograph pinned (water-runoff/v397-runnel-dry-storm.jpg).
  DRY (fair, wet 0): an empty gully, its bed dark damp earth, no water and no blue ghost -- right. STORM (rain, wet 0.97,
  rise 0.09 m, mud 0.15): the runnel full of muddy water, the strip H 28 S 0.47 V 0.42 (V 0.26-0.50 across its strokes);
  the look director's target was H about 37, S 0.35, V about 0.5 -- a little redder, stronger and darker. MY READING: in
  the storm it reads more as a flat brown path than as running water (its strokes are faint, no light on it): for F and
  W3. Checked in the page: PC_RUNOFF compiled in every water material, uRunoff the hydrograph's own, the near patches
  carry aWater2 with their rain-only depth. From 150 m the runnels are under the trees either way.

### THE WATER'S CUTS, ?wcut= (24 Nov 21:40-; the coordinator: the owner's phone tables, v39.5)

The owner's phone (r2 docs/lead/bench/2026-11-24-v39.5-owner-phone.md, every row at 2.25x the pixels): the brook's bank is
the slowest view of all, 32.0 ms, and 'no water drawn' saves 5.3 ms there; from 400 m it saves at least 4.2 ms (at the
cap). The water is the second largest cost after the far trees. The coordinator: look for a cut in the water's fragment
work, mostly from the air; give each cut a row and a still for F. Split with W3: W3 cuts its new paint (PC_WPAINT, the +29 %
at a bank); this session cuts v37's program, the one live today.

WHAT THE v37 WATER PROGRAM DOES PER PIXEL (render/materials.js WATER_FRAG, read through): about 13 noise lookups (4 of them
the lava's and the cloud sea's, worked out for every water and mixed in by a weight of 0); PHYSICS' sea map read in four
places (the waves, the swash, the local sea, the waves' way: 24-36 texel reads if the compiler does not share them -- it may,
unknown); the four wave trains (16 sines and cosines) and the swash; the reflection's march, 12 steps each a projection and
a lookup -- from the air it meets nothing, so all 12 run on every water pixel and it ends where it started 239 m up the
screen; the foam, surf and far-sea strokes (4 more lookups, plus loops on a running sea); the oil look's strokes (1-2 layers).

THE CUTS (bits of one uniform, uWCut; compiled in with ?wcut= or ?bench=water, else v37's program to the letter):
- 1 LAVA WORK SKIPPED: where the liquid is neither lava nor a sea of cloud (vLiqP 0, all of Earth), the block that mixes them
  in by a weight of 0 is left out: 4 lookups and their arithmetic. 0 to the last bit there.
- 2 CALM FOAM SKIPPED: where the local sea is under 2 cm and breaks nowhere (sea.x <= 0.02, sea.w 0), rough is 0 and every
  white (crests, caps, white horses, surf, swash, far-sea strokes, streaks) is 0 to the last bit: left out, 3-4 lookups. The
  far sea's two screen widths are taken before the branch, where the whole pixel square works them out.
- 4 FAR REFLECTION MARCH HALVED: beyond 150 m, with the eye 60 m and more above the water (F's caution, 22:44: from the
  ground a far bank's trees found a step later could step as the eye moves; from the air the march meets nothing), only
  the odd steps. Its t is the same number at each step, and a ray that meets
  nothing ends at the same last step (on the screen: step 12; off it: the step before it left, as a line leaves the screen
  once): the same answer. Where the ray meets something (a bank's trees from far off) it is found at the next odd step.
- ?wcut=1 all three; any other number its own sum of bits.
- F's PHONE LIST (30 Nov 02:00: name what could be cheaper on the phone alone, with costs): the shipped water program
  (wpaint=1) is 6,535 instructions, 8 loops (r2 tools/shadercount; each part dropped by folding its switch to a constant,
  design-water's tree): the per-pixel waves 698; the sea's white (foam, surf, far-sea, streaks) 513 (far-sea swell strokes
  156 with 6 reads in a 2-step loop; gale streaks 85); the reflection march 139 static but 12 loop steps of projection and
  read on every water pixel from the air; the churn's lace 1,170 and 3 loops (W3's); the flat colour 636. SENT to F with
  judgements: 128 the phone's march (built); 64 a reserve; the far-sea strokes past ~300 m and the gale streaks
  droppable on the phone; the waves per pixel past ~150 m on calm water a candidate (the largest, the riskiest; not built);
  the lace past ~30 m for W3.
- THE PHONE TIER'S TWO (30 Nov, the coordinator: the phone at its floor; candidates for tier 0, rows in ?bench=foot too):
  64 the reflection's march in half its steps everywhere; 128 beyond 60 m only the march's last step (pcReflectLast: one
  projection and one lookup for twelve; the same answer where the ray meets nothing, as from the air; a far bank's trees
  are not found; a ray that leaves the screen first takes nothing). Compiled in only with them asked (PC_WCUT_TIER:
  ?wcut with 64 or 128, e.g. ?wcut=199 all five, or any speed test). ?bench=foot and the whole table now compile the cuts
  (data/mode.js benchw 1: not the pricing rows, which are the water table's, benchw 2), so the foot table carries the bank's
  and 400 m's cut rows: each of the three, all three, and the two tier rows on top of the three.
  COUNTED (r2 tools/shadercount): no cuts 4,588; ?wcut=1 4,687 (+99); ?wcut=199 4,812 (+224); ?bench=foot 4,812;
  ?bench=water 4,926. All compile as WebGL 2 text.
  SEEN (gallery, the same page, uWCut 7 against 7+64 and 7+128; noise between two identical frames 0-4 px over 12 levels;
  water-cuts/wcut-tier0-ab.jpg): 64, halved everywhere: first view 7,208 px over 12 levels (2,783 over 24), 10 m over the
  confluence 32,433 (11,149) -- the near reflections found at coarser steps; from 400 m 0 (cut 4 halves it there already).
  128, the last step past 60 m: first view 812 (200), 10 m 6 (0), 400 m 1,548 (452). At the sheet's size neither reads
  as a change of picture; 64 moves the near reflections' pattern most, and only the phone in motion can say if it steps.
- F's THREE MORE FOR THE PHONE (30 Nov 02:52, F said yes to build): 256 the far sea's swell strokes faded out from 260 to
  340 m (the fog keeps the far sea's own share: farSeaF); 512 no gale streaks; 1024 past 150 m on calm water (the local
  sea under 2 cm) no per-pixel waves and no swash (the sea asked first, seaT; the paint's own two noise ripples still break
  the mirror). All in PC_WCUT_TIER; the foot and water tables have a row for each on top of the three, and 'tier-0 set'
  (the three, 128, 256, 512, 1024 = ?wcut=1927). COUNTED: ?wcut=1927 5,057; ?bench=water 5,137; ?wcut=1 still 4,687.
  CAUTION LEARNED: in the gallery without physics the sea's height is 0 (uPhysWaterSea 0): no waves, so cut 2 and 1024
  are exact there trivially -- my first checks of cut 2 (24 Nov) proved only that it breaks nothing on waveless water. With
  ?physics=1&wtime=200&pre=30 (no ?wx, which forces the wind to nothing) the sea is 9 mm with a sea map: calm, cut 2 and
  1024 acting. SEEN there (frames drift between grabs with the physics running, so each against its own drift): 40 m over
  the lake 1024 changes 4,646 px over 12 levels against a drift of 501 -- the strokes shift, the far water keeps its
  broken strokes, not glassy (water-cuts/wcut-1024-lake-40m-ab.jpg); low over the lake and at the shore everything is inside
  the drift. 256 and 512 cannot show in that weather (the far-sea strokes need a sea over 3 cm, the streaks a gale): they
  only ever drop work there, and change nothing here. F PASSED all three for the phone rows (05:15): 1024 keeps the far
  lake's broken strokes, the noise ripples are the stand-in asked for; 256 and 512 accepted unseen. If the owner ever sees
  a far reflection go flat on the phone, 1024 is the first suspect.
- PROGRAM SIZE (29 Nov, after v396's merge; r2 tools/shadercount, instructions after inlining): the water program 4,588
  without the cuts (v37's), 4,687 with ?wcut=1 (the three cuts: +99), 4,806 with ?bench=water (the cuts and the three
  pricing rows: +218). The pricing rows compile in only with ?bench=water (PC_WCUT_PRICE), so a ?wcut=1 default carries +99.
THE ROWS THAT ONLY PRICE A PART (never candidates): 8 the water one flat colour (all of its paint), 16 no reflection march,
32 no waves per pixel. They say where the water's time goes, so the next cut, if one is needed, goes at the right part.
?bench=water: at the brook's bank and from 400 m (the air table's own place: the landing, 45 degrees down) each cut, all
three and the three pricing rows; at the landing's first view all three and the flat colour.

SEEN (d7d3fc0; gallery 936x372, autumn_woodland 15.4 h, the same page with uWCut 0 then 7; water-cuts/wcut-ab.jpg, the
2x crop wcut-400-crop-2x.jpg, the map of changes wcut-400-diffmap.jpg): from 400 m (350 m north of the landing, 400 m up,
facing south 42 degrees down over its river into the lake) 219 of 348192 pixels change by more than 24
levels (0.06 %), every one from cut 4 (cut 4 alone: 220; cuts 1 and 2 alone: 0, and the pixels changed at all in the water,
1105, are the noise between two identical frames, 1033). Not visible at 2x. First view: 0 over 24; 10 m over the
confluence: 1. WITHOUT THE SWITCH the water program is v37's text exactly after the preprocessor (a script expanded
PC_WCUT out of the new WATER_FRAG and compared it with the old: identical).
SOFTWARE TIMING CANNOT PRICE THESE: at 400 m with the far trees hidden a frame is 3.1-3.8 s in software, and even the
flat colour is inside that spread; the water is about 6 % of that frame's pixels. Only the phone's rows price them.
(The last frame's copy for the reflections, post.js finish mKeep at half size, is kept every frame once a world has shown
water, drawn or not: it is not in 'no water drawn' and no row of the water's prices it.)
RUN HERE WITH THE CUTS' ROWS (d7d3fc0, headless, `/index.html?look=oil&fresh=1&save=0&bench=water`, 23:17-00:05): all 34
rows ran, none failed, none drew nothing: 1 as set; 2-11 bank (as set, no water drawn, new water paint, the three cuts,
all three, flat colour, no reflection march, no waves per pixel); 12-14 shore; 15-19 first view (as set, no water drawn,
new water paint, all three, flat colour); 20-22 falls; 23-31 400 m (as set, no water drawn, the three cuts, all three,
the three pricing rows); 32-34 1 km and down. The times are one software frame each: nothing to read in them.
FALLS (E-W2, 21:38): their own two materials, built within 1500 m, already priced by 'falls view: no falls'; the lakes,
ponds, tarns and the fjord are the shared water program; puddles are the ground's paint. Nothing more needed from E-W2.

### ?bench=water FOR v39.6's DECISION (24 Nov 20:45-, the coordinator: one phone run decides the water paint's default)

- THREE WATER VIEWS now: the brook's BANK, the sea SHORE, and the landing's FIRST VIEW (core/bench.js WV.first: the spawn,
  facing the oil look's own first view, read from the world's getSpawn: oil.face). Each with its own "as set" row.
- THE NEW PAINT, ASKED THE OTHER WAY FROM HOW THE RUN STARTED (render/waterchunk.js benchWPaint, registered in the oil look
  whatever ?wpaint says): started with the new paint (?wpaint=1 or 2): the row is "v37 water paint" (the uniform uWPaint to
  0, as W3 made it). Started with v37's (?wpaint=0, the default): the row is "new water paint": it compiles PC_WPAINT into
  every water material (WATER_MATS, from materials.js makeWaterMaterial) with uWPaint 1 and takes it out after; three.js keeps
  both programs, so only the first swap compiles, and the row is timed after the table's own settling wait.
- THE FAR WATER LINE FROM 1 KM: an "as set" 1 km up over the landing's river (800 m north of it, facing south into the lake,
  48 degrees down), the row "no far water line" (started with the line, the default) or "far water line" (started with
  ?farwater=0), by one uniform (render/farground.js FARWATER_U.uFarWaterOn: pcFarWaterLay returns at once when 0), then down
  again. With ?bench=water the line's data is packed and its paint compiled in either way (data/mode.js benchw), so a
  run started with ?farwater=0 can ask it too; HONEST: that run's "as set" carries the packed data and the gated code.
- RUN HERE (headless, software drawing, `/index.html?look=oil&fresh=1&save=0&bench=water`, 21:00-21:30): all 16 rows ran,
  none failed, none drew nothing: 1 as set; 2-4 bank (as set, no water drawn, new water paint); 5-7 shore (the same);
  8-10 first view (the same); 11-13 falls (as set, no water drawn, no falls); 14 as set 1 km up, 15 no far water line,
  16 as set down from 1 km. After the table every water material was back to v37's program (PC_WPAINT unset on all 10)
  and the line's uniform back to 1. THE TIMES MEAN NOTHING HERE (one 4-10 s frame each, NOT SETTLED): only the owner's
  phone prices them. Off the speed test nothing is new: no ?bench=water, no packed line data with ?farwater=0, the water
  materials' programs as before; with the line on (the default) its paint has one uniform test more, laid the same.
- FOR W3: the row compiles the new paint at level 1 (the strokes, uWPaint 1). If v39.6's candidate is level 2, it is the
  one number in `compileWPaint(1)` in benchWPaint. Once the default flips to 1 or 2, the same rows ask v37's paint instead,
  with nothing to change.

### THE CONFLUENCE BY THE LANDING (24 Nov 19:20-19:55; the coordinator's PRIORITY, live in v39.3)

Another lane's still from 10 m up at the landing (design-flora 8aa970d, a7-aw10-before-after-v39.3-merge.jpg) showed zig-zag
staircase seams and straight polygon lines across the water and a broad white band. CAUSE (measured; mine, not the paint): the
landing's river and a tributary meet just south of the landing, and each point took the level and the current of its NEAREST
segment, which switches along a line between the two: the water stepped 0.35 to 0.45 m within half a metre there (22.65 against
22.30) and the current flipped by more than 60 degrees at 17 points of a 60 x 40 m map. The mesh drew the step as a staircase;
patchgen's churn read the fall as white water. FIX (rivers.js RIVER_DEF.blend = 8 m, `_blend`): in a river and on its banks
(its half width and 3 blend) the level and the current are blended over the segments within 3 blend of the nearest, weighted
exp(-extra / blend). MEASURED there: the largest level step 3 cm a metre (under the churn's 3.5 %), no step over 5 cm, the
current's jumps 17 to 2; over a 6 km box random water pairs 1 m apart are unchanged elsewhere (13 steps over 5 cm, before and
after: they are not confluences). The sample costs about 9 % more near the landing (1.57 to 1.71 us). SEEN
(`docs/shots/painter/water-default/confluence-step-before-after.jpg`, B's view and near the first view): the white band, the
staircase and the straight lines GONE; HONEST: the strokes now follow a current that curves through the confluence, so they
swirl and marble there, and a faint line of fine hatching remains along where the seam was: for the look director.
- F (19:52): keep the level blend; the swirl NOT acceptable (marbled paper). MADE (14772ce): the current blended over 1.5 m only
  (RIVER_DEF.blendDir), the level still over 8 m (the step stays gone: 3 cm a metre at most). SEEN (`confluence-current-short-
  turn.jpg`: v39.3 | both over 8 m | current over 1.5 m, B's view and near the first view): the tributary's strokes long and
  nearly straight again to where the rivers meet; some curved banding and fine hatching remain on the main river by the meeting,
  as v39.3's own frame shows on that bending reach. CAUSE of that (read in WATER_FRAG, v37's strokes, the default): a current
  turns the stroke chart at each pixel about the middle of a 26 m cell, so where a river bends a point 13 m from the middle
  shifts metres for a few degrees and the strokes bunch: ONE DIRECTION PER STROKE needs the paint (W3's), asked.
- F PASSED it (20:07): ship it as the live fault's fix (14772ce). TO CHECK LATER: when W3's new river paint (one direction per
  stroke, its own chart) becomes the default (planned v39.6), look again at this same view: the banding on bending reaches
  should go with it.

### THE WATER FROM THE AIR (24 Nov 14:50-16:15, this session; the coordinator held the water out of v39.2 for it)

The gate's high frame (gallery cam=high at the landing, 420 m up, looking north-north-east and down 29 degrees, 936x372)
showed NO water with the water branch (`docs/shots/painter/water-air/gate-high-as-it-was-no-water.jpg`; ?canopy=0 the same).
- THE MAIN CAUSE IS WHERE THE WATER IS, not a layer: over the ground in that frame (280 m to the horizon) the surface itself is
  water at 14.0 % in v39.1 (the old oil rivers' dense net of wide channels and pools) and 0.31 % here. Round the landing there
  is as much water or more (within 1 km 8.2 % against 7.7 %, 3 km 14.5 % against 11.3 %, 6 km 21.2 % against 15.8 %, with the
  lakes): the rivers of the tree run elsewhere, the landing's south of the landing. RULING (the coordinator): keep the old
  frame and ADD one at the landing's river; no denser rivers for a frame. THE ADDED FRAME: gallery.html?body=earth&biome=
  autumn_woodland&time=15.4&cam=high&yaw=145.6&pitch=-13.4&t=0&ui=0&quality=1&look=oil (cam=high's place, facing south, 42
  degrees down). SEEN: `gate-high-at-the-river.jpg`, the landing's river winding into a big lake.
- THE FAR TREES: every impostor is one of placeTrees' trees, none in water (A1 checked). SEEN over the landing's river,
  impostors against ?fartree=old (`impostors-vs-oldfar-150-400-1km.jpg`): 150 m reads either way; 400 m reads, thinner with
  the impostors; 1 km the river is hidden (the lake reads). Tried: the wood standing back from a big river's water's edge
  (full from 6 m, then from 12 m): no gain at 1 km (`bank-trees-tried-400-1km.jpg`), so NOT KEPT (the picture is the last
  commit's to the sample: 0 of 60,000 differ). c.bankD (metres past a river's edge) stays written in rivers.js, unread.
- AT 1 KM THE RIVER IS LOST IN THE GROUND ITSELF: with no trees and no painted canopy (`1km-bare-ground-no-trees-no-canopy.jpg`)
  it is a faint broken line; a 19 m river falls between the far ground's vertices and under its brush. The fix proposed (not
  built): pack the signed distance to the water's edge at each vertex (patchgen, the layout is this session's) and let the
  far ground's paint (C's farground.js) draw a river-coloured line where the interpolated distance crosses zero: a line that
  survives any vertex spacing. W3's notes already name "the far water byte for C".
- WHY 1 KM LOST IT, exactly: patchgen drops a patch's water when it covers under 8 % of the patch below level 5 ("thin water is
  left to the terrain's far colour"), and the far colour's own widening (surface.js, S.foot) makes a river as wide as the
  samples lie apart, at part strength: a faint broken band 50 to 100 m wide.
- BUILT, ?farwater=1 (the coordinator, 16:14: after v39.3 took 792d1f1; C agreed, 16:22), off by default, the oil look only:
  rivers.js writes c.rsd (the signed distance to the nearest river's centre line, its sign the segment's side) and c.rhw (that
  river's half width), every call; surface.js hands them out as o.rsd, o.rhw while the rivers are attached (the context reset
  each sample). patchgen.js: THE LAYOUT, CS 30: 23 still, 24 snow, 25 and 26 W3's runoff (reserved), 27 the signed distance,
  28 its size, 29 the half width; packed only with the switch into aFarW (+ aFarWP for the morph: x 0.5 + sd / 96 m, y size
  over 48 m, z half width over 24 m); terrain.js binds them. render/farground.js (at C's place: FARWATER_VERT_DECL / _MAIN /
  _FRAG, inside #ifdef PC_FARWATER): pcFarWaterLay lays the river over the ground's finished paint at each pixel, as wide as
  the interpolated distance says, in water's tone from above (the haze with 0.3 white, as the water's own paint takes the
  sky), only past 250 m (fading in to 500 m), and only where the size says a river is near both vertices (two rivers'
  distances of opposite sign would cross zero between them). materials.js: the includes and one line before the haze.
  TRIED AND NOT KEPT (C's first wish): the water's wash in the dabs at their centres and between them, with crowns and fallen
  leaves gated off a river dab: from 1 km the river is about 7 px, narrower than a dab, and lost again
  (`farwater-in-dabs-tried-1km.jpg`). SEEN (`farwater-ab-400-1km-1600.jpg`, same frames A | B): 400 m unchanged (the water's
  own mesh holds the river there); 1 km the landing's river a continuous line from near the eye into the lake, and two other
  rivers; 1.6 km the rivers winding lines. HONEST: the line is a plain pale stroke, lighter than the lake's painted water and
  without its strokes: the look director's call. Test: src/world/farwater.test.mjs (nothing packed without the switch; with
  it, coarse patches over the landing carry vertices inside the river, and they are wet). Switches off: 0 of 1,688,000 values
  differ, both looks; the ground's program is compiled without any of it.
- F's REVIEW (17:33): keep it, the right fix. Changes asked and MADE: (1) the lake's own hue, a step darker than the land (its
  value set to 0.70 of the paint it lies on; the hue the sky's tone pulled halfway to the lakes' blue, since the air greys it:
  the sky's tone alone at 0.82 read grey-green and was lost in the wood, SEEN 17:45); (2) a crisp edge (about a pixel) and the
  width breathing (the packed half width now the river's with its pools, and +-18 % along it over about 100 m); (3) near the
  eye it narrows to nothing from 500 m to 250 m, no cross-fade. SEEN (`farwater-F-notes-1km-1600.jpg`, before | after): 1 km a
  continuous darker blue-grey line into the lake; 1.6 km FAINT in the haze (value 0.59 against the land's 0.74 at 1 km, the
  air greying it to saturation 0.07), where the pale line read more. Asked F to choose the value for the far end.
- F's SECOND WORD (17:58): darker loses it; water far off MIRRORS THE SKY. Made: the line is the lake's own colour by the angle,
  the water's own paint's sky (v37's WATER_FRAG: horizon to zenith along the reflected ray, three tenths of white, the liquid's
  wash and the mirror's share; terrain.js binds the sky's uSkyZenith and uSkyHorizon with the switch), a step deeper and bluer
  as the lake's strokes average, and looking nearly straight down the water's body (darker than the land). MEASURED in the
  same frames (the purest line pixels against the lake's water): 1 km line hue 208 S 0.20 V 0.75, lake 206 0.17 0.71; 1.6 km
  line 210 0.17 0.72, lake 222 0.15 0.72. SEEN (`farwater-lake-colour-1km-1600.jpg`, darker | the lake's colour): 1 km a blue
  line into the lake in the lake's own colour; 1.6 km subtler, a winding line of the same blue. Not yet: the gold toward a low sun.
- F PASSED it (18:22): "right on"; DEFAULT in the oil look since then (mode.js W.farwater = n('farwater', d); ?farwater=0 the
  opt-out; the watercolour game off). The gold toward a low sun comes after: take the sky along the reflected ray at a golden
  hour as the water's mirror does (look director cbf7f41's wash and glow in the water's skyc), so line and lake turn together.
- THE GOLD (24 Nov 23:20, ?fwgold=1, off by default; render/farground.js pcFarWaterLay PC_FWGOLD): the water's own
  two steps, in the same order: the sky's wash toward (0.92, 0.80, 0.58) by pcGold, strongest low down, and the glow by the
  reflected ray's angle to the sun (pow 3, 0.60), before the three tenths of white; uLookG.x (the golden hour's sky) gates it
  as it gates the water's. One uniform, FARWATER_U.uFarWaterGold, for the A/B in one page. RENDERED (compiles), 16.6 h,
  the sun 17.7 degrees up: from 1 km facing south 570 px move a few levels warmer (R +3, B -7), 3 by more than 24 -- the
  line is two or three pixels wide there and mostly the mirror's share is small after the liquid's tint; the 'toward the
  sun' still at 24 degrees down was mostly sky on this small planet. SEEN (29 Nov), 17.3 h, the sun 8.9 degrees up, the
  weather frozen, 600 m from the landing on the far side from the sun, looking toward it (water-air/farwater-gold-800m-
  ab.jpg, with 3x crops): from 800 m, 465 px change by more than 24 levels, the line's pixels R +12 G +8 B -6 -- the line
  goes from a cool grey-lavender to a warm pale cream, nearer the lake beside it (itself a pale cream-grey at this hour),
  and with less contrast against the warm wood. From 300 m only 13 px (the line starts at 250 m). Sent to F to rule.
- F's RULING (21:24): soften it and lighten it, then make it the default: half the warm shift; toward the sun only a step
  of value (+0.06-0.08, under the lake's own light strokes); away from the sun the line as it was. MADE (pcFarWaterLay):
  both warm mixes at half weight and times `side` (smoothstep(-0.2, 0.7) of the eye's way against the sun: 0 looking
  away), and fwLift = 0.08 * side * pcGold() added to the mirror's colour (0.07 first: the line's median value +0.055).
  SEEN (water-air/farwater-gold2-800m-toward-away.jpg, 17.3 h, sun 8.9 degrees up, weather frozen): toward the sun the
  line's value p50 0.71 -> 0.77, p90 0.80 -> 0.84 (the lake's own light strokes p90 0.87), its warm gap R-B +6 where it was
  +18; a lighter cream-grey thread that holds against the wood; looking away from the sun 1 px of 348192 over 12 levels.
  DEFAULT in the oil look since (F's ruling), ?fwgold=0 the opt-out; sent to F with the stills. F PASSED it (22:47).
  ITS COST IN THE GROUND'S PROGRAM (the coordinator asked; r2 tools/shadercount, the default alpine page, instructions
  after inlining): whole 19,234 with the gold, 19,173 with ?fwgold=0: the gold is +61; the whole far line (PC_FARWATER
  with it) +186. (design-water has not taken v39.5.4's slimmed ground, so its whole is ~19.2k, not v39.6's 15.8k: the
  difference is what counts.)
  v39.3 (look-proto 87053ed, the water live) merged in (48f1809): C's flower drifts from the air (aBloom, ?bloomfar) beside the
  line's aFarW; with both on 14 of the 16 attributes. Its 3D clouds now cover much of the 1 km views: later A/Bs with &wx=fair.

### THE SPEED TEST'S FALLS VIEW AND ?bench=water (24 Nov, this session; lane 0, the coordinator's order)

`src/core/bench.js`: a water part may PLACE its own view: a WATER_BENCH row with `place(S)` returning { dir, yaw (degrees),
pitch (radians) } or null (E-W2's `fallsView`, in the sea 60 m before the widest fall). The view is asked once, of Earth's
surface as built; a part that is not loaded adds no row, and a place that finds nothing (null: no falls on the world) adds
no view. The views loop as bank, shore, then every placed view. `?bench=water` runs the water's views only (the landing's
as-set row, then each view's as-set, no-water and part rows): short, for a phone and for a headless check.
- CHECKED HEADLESS (the game, `?look=oil&falls=1&bench=water`): all 8 rows ran -- the landing, the bank (as set, no water),
  the shore (as set, no water), the FALLS view (as set 431k triangles, no water 352k, no falls 429k) -- and the explorer
  went back to the landing; no errors. The view itself, opened in the gallery at the place it gives:
  `docs/shots/painter/water-default/bench-falls-view.jpg` (from the sea, the widest fall's sheet in the cliff).
- `c.barZone` (world/rivers.js, written every call): the bar and 6 m beyond, for the wood's trees to stand back from it (F's
  bar notes). READ NOW (24 Nov, C's yes): surface.js `_forest`, the trees `(1 - max(bar, barZone))`, only when the rivers
  of the tree are attached. MEASURED: 0.18 % of points within 2 km of the landing change their tree density, nothing else
  (height, colour) changes; with the water switches off 0 of 1,568,000 values differ in both looks. SEEN:
  `docs/shots/painter/water-sbends/bars-trees-ab.jpg` (40 m up: at the landing's river the small trees and shrubs that stood
  on the bar are gone; a second bar had none). The bar's colour still reads close to the autumn floor: C's sand (ochre-cream)
  and the bar's under are queued after the coast cliff; pebbles are nearground.js's owner's. Test: rivers.test.mjs.

### S-BENDS ON THE BIG RIVERS (built 24 Nov, this session; part of ?rivers=tree, ?bends=0 for the A side)

The coordinator's order (3a): the references' long S-bends on the big rivers. All in `src/world/rivers.js` (and one switch,
`?bends=0`, in `src/data/mode.js`).
- A RIVER IS NOW ONE CURVE through its junctions: the STEMS (from a source down through every junction where it drains the
  most, to where it joins a bigger river, the sea, the wood's edge or an outlet), drawn rivers first, tributaries after.
  Before, each reach was a curve of its own held still at every junction, so no bend could run through one. `net.reaches`
  is kept as before (the tests' and the hydro lane's account; each reach now says `thin` if the thinning at a wood's edge
  reached back into it).
- THE BENDS: wide rivers (full width 8 to 16 m and over, `bendW`) swing in the SINE-GENERATED CURVE of real meanders
  (Langbein and Leopold; tabled once in `sbTable`, `sbend(phase, omega)`), wavelength `bendLam` = 16 widths (the field ratio is
  10-14; at 12 the maps read as a wiggle from the air), swing angle `bendOmega` 1.25 rad varied 0.8-1.35x along the river,
  bends early or late by `bendJit`; the bend's radius is about 0.2 of the wavelength (3 widths); the swing about a quarter
  wavelength each way (+-100 m on a 26 m river). The phase runs along the whole stem. Streams keep W1's wander (now a noise
  along the stem's own phase, so it too runs through junctions). The wide rivers' nodes are smoothed 6 passes more
  (`bendSmooth`), so the bends are theirs and not the grid's turns.
- A TRIBUTARY meets the bent river at the NEAREST point of its curve to the old junction (searched 60 points either way),
  its last stretch carried there over max(60 m, 2.5x the carry); carried to where the junction itself went, short ones
  folded back on themselves (turns of 120-133 degrees, found by a scan of every joined pair of segments; now none over 45).
  A tributary keeps its OWN width to the junction (it used to flare to the main river's width over its last 98 m).
- POINT BARS: every segment carries the turn at both ends (`sK`, widths over the bend's radius, signed; smoothed over 50 m);
  on rivers of the bars (kM >= 2.2) a bar of sand lies on the inside of each bend, `2.2 hw` wide at a bend of radius
  3 widths, standing a bank up from the water and flat (s 4.5-7: 0.2-0.6 m over the water), with a short scarp behind it
  back to the land's own lie (so two rivers' grounds still meet: without it the ground behind a bar stepped where the nearest
  river changed). The noise bars stay where they are wider.
- THE CURVE is sampled at 6 m along the S-bends (12 m elsewhere) and THINNED to what it needs: no point further than `sag`
  (0.25 m) from a segment, none longer than `segMax` (24 m), every node and change of reach kept. 10,423 segments (A side
  8,284; before today 10,383). Before the thinning, 12 m samples stretched to 60 m segments across the bends (sags to 3.5 m).
- FIXED ON THE WAY (a W1 fault, there since the first push): the index walked CHUNKS of eight consecutive segments, and a chunk
  could run from one river's end into the next river anywhere on the world; the walk round its middle missed the far ones.
  Measured by brute force on 4,000 points within 90 m of a river: 128 of 3,761 (3.4 %) had their nearest segment missing from
  their node's list, by up to 65 m (a river's water or channel missing there). Now a chunk is segments that join, end to
  start: 0 of 3,787.
- BUILD (cold, fresh processes, same machine, same hour, against HEAD): HEAD drainage 57-60 + rivers 100-112 = 159-171 ms;
  now drainage 56-60 + rivers 98-125 = 157-167 ms (one outlier 201). The S-bends cost about 25 ms; paid for by `len3` in place
  of `Math.hypot` in the build and the index (the index 47-54 ms, was 64-73), the slow noises asked on a coarse grid, the turn
  asked once a point. The machine is slower this hour than when W1's 143-147 ms was measured: HEAD itself reads 159-171 now.
- SEEN (Node maps of the surface): the river south of the landing winds in S-bends with bars inside them; tributaries meet
  it; the contours run through the bars without steps (`docs/shots/painter/water-sbends/map-ab-*.jpg`). SEEN (the gallery,
  A `?bends=0` | B, `ab-*.jpg` there): 150 m over the river south of the landing (A straight, B one long S with its
  tributary meeting it); 1 km (B winds into the distance in S-bends); 35 m over a bend (B's bar a pale crescent between the
  trees and the water); on the bar at 1.7 m (pale ground, pebbles and thin grass, the river beside: it reads as a pebbly
  bank more than as sand). The bars do not show from 150 m (the water's paint and the trees hide them).
- Test changes (`src/world/rivers.test.mjs`): test 3 skips reaches the edge thinning reached into (`thin`); test 4 takes its
  river inland (a reach ending in a junction, not thinned: at the sea the mouth is W2's, and the widest segment there was a
  river thinning into a meadow).

### MOUNTAIN STREAMS (built 24 Nov, this session; ?mount=1 with ?rivers=tree)

The coordinator's order (3c). Plan sent to the coordinator before touching surface.js. Files: `src/world/mountain.js` (new),
`src/world/rivers.js`, `src/world/drainage.js` (one kept array), `src/world/waterhooks.js`, `src/data/mode.js`, and ONE hook in
`src/world/surface.js` (the alpine branch of `_generic`, plus `this.mount = null` in the constructor).
- WHAT WAS THERE: Earth's alpine meadow (a sixth of the world, peaks to 890 m, mountains 1-3 km north of the landing) had no
  water: its recipe carries no liquid (group -1) and the drainage field reads it as a wall 30 m over the wood's base.
- FIRST TRY, REFUSED (measured): the field over the mountains' own height. Their terrain is ridges round closed valleys: the
  flood filled a quarter of the mountain's nodes, p90 by 160 m, up to 488 m; a stream's path out climbed over saddles, so
  either lakes hundreds of metres deep or gorges as deep (a 70 m trench with 42-degree walls in the first map); and the
  basins reached into the wood at the mountains' feet as sheets of water. Pruning the climbing streams left almost none.
- WHAT IS BUILT: the field is untouched (W1's levels, lakes and routing exactly; it only keeps the mountains' share of each
  node, `D.share`, from the weights it asks anyway). `rivers.js` gives the mountains a LOCAL flow: each node over half
  mountain drains down its steepest slope on the mountain's own large-scale height (`mountain.js alpineMacro`, the alpine
  recipe's sums without the noises under 60 m; `mountBaseAt` blends it with the wood's base at the edges), into the valley
  floors, where a torrent ends (thinning away as at a wood's edge: 107 pits) or runs off the mountain into the wood's own
  tree. The hybrid tree's catchments and order (peeled from the sources) replace the field's for the build. A stream starts
  at `mountA1` = 6 nodes on the mountain (the mountain's flow runs into a hundred small valleys of about forty nodes each;
  at the wood's 24 there were 57 stream nodes in all); `mountW` 5 m wide at most; `mountWander` 0.7 of the wood's wander.
- THE WATER'S LEVEL on a mountain stream (`sM` 1 marks its segments) is NOT the nodes': between two 98 m nodes a crag rises
  and falls tens of metres, and a level drawn straight between them stood up to 275 m under the slope and 46 m over it. At
  build, each end of each mountain segment (24 m at most) takes the mountain's large-scale height (`mountBaseAt`), 0.5 m
  under it (`mountSink`), and the level runs down the stream as a running minimum: it NEVER RISES (taking the slope's height
  as it came, the water rose along 28 % of the mountain's segments, by up to 149 m in one: the test caught it). Where the
  slope rises across the stream it cuts a gorge, at most `mountCut` = 10 m; where a crag stands higher than that, the stretch
  runs DRY (`sM` 2: no water, no gully, a torrent under scree) and the stream comes out below at the slope's level.
  MEASURED: 40.7 km wet, 3.2 km dry (7 %); the land over the water at a wet segment's middle p1 -5.1, p10 -0.9, p50 0.5,
  p90 3.3, p99 11.2, max 37 m (perched where the slope dips between two ends: a low bank keeps it in). White water from
  the level's fall along a segment (turbW from 0.05 to 0.22 m a metre).
- THE GULLY: a shallow trough under the water, walls at 0.9 (42 degrees) up to the slope, a 3 m bank where the slope lies
  lower, a bed of stones, no trees within 5 m, no water over the snow line + 30 m (the gully stays). Nothing beyond 30 m.
- BUILD (rivers): about 157-165 ms with ?mount=1 against about 110-125 without (the mountain's own flow about 20 ms: the
  mountain's height at 6,000 nodes 11, steepest slopes 5.5, the order 3; the levels at the segments' ends about 7; the rest
  the 2,700 more segments). The sample is no dearer (the hook reads the segment's level). Without ?mount the network and
  20,000 samples hash the same as the S-bends commit; switches off, 0 differ.
- NOT DONE (said plainly): tarns in the mountain hollows (lakes are W2's: under ?mount=1 the field is unchanged, so W2 has
  nothing new to read; a tarn would need the alpine hook to be handed the hollow); the torrents are short and straight on
  the 98 m grid (a finer grid for the mountains would cost about 130 ms); the streams do not branch much.
- SEEN (the gallery, A ?rivers=tree | B &mount=1, `docs/shots/painter/water-mount/`): 150 m over a mountain valley (A no
  water; B a torrent down the flank, white where steep, joining a stream across the meadow); at a stream's bank (B a white
  cascade on the slope and the stream across the meadow: the white is one flat even white, no strokes: the paint's, W3);
  1 km toward the mountains (the streams, 5 m wide, do not show at 2 km: A and B alike). The map `map-ab-valley.jpg`.
- Test: `src/world/mountain.test.mjs` (the switch and the groups; streams on the mountains, narrow, their water never rising,
  dry stretches under 15 %; water in every wet gully under the snow line, white water, the snow rule asked directly; the
  landing as without the switch).

### W2 THE BODIES OF WATER (branch `water-bodies`, session_01R5Bri2xowNiwS1SnP3VG3f; READ THIS to pick W2 up)

Branch `water-bodies` = lane 0 + look-proto v37.1 + `origin/design-water` (W1's rivers, merged 24 Nov for `net.mouths` and
`net.lakes`). Files W2 owns: `src/world/hydro.js`, `src/world/falls.js`, `src/render/fallmat.js`, their tests, the look keys
`oil.lakeK`, `oil.ponds`, `oil.puddles`, `oil.fjords`, and its speed-test rows through `WATER_BENCH`.

- **STEP 1 + 2 (built 24 Nov): `src/world/hydro.js` and `src/world/hydro.test.mjs`.** Every number is in `HYDRO_DEF`.
  - LAKES (`?lakes=1`, `lakeCarve`): in a filled basin the wood's relief over the base level shrinks by `lakeK` (0.78) as the
    fill goes from lakeMin to 1.6 lakeMin, and the bed is let down up to 1.4 m more. MEASURED (Node, Earth, the wood's basins'
    points, 25 a node): wet 20.6 % -> 71.8 %; the four big basins 71 to 86 % (islands remain); lake 11 (780 m from the landing)
    14 -> 53 %; lakes dead level; the landing in no basin, its ground and water unchanged, the nearest water to it still 10 m.
  - THE MOUTH CUT (`?falls=1`): TRACED: the "26 m shelf and sheer wall" at a mouth are surface.js sample()'s BERM over the
    wood-sea blend (the coast recipe there is open sea at -11 to -22 m), and the wall is where the wood's weight falls under
    0.0015. A corridor runs from 18 m up the river's end, turning down the wood's weight, to that wall (found at load by
    walking the unchanged surface, the lip bisected to 0.1 m). In it the wood's b.lq and the coast's c.lqC carry the cut's
    level (so sample() merges the groups and no berm fires) and both recipes return the same bed and banks; the banks rise to
    the shelf measured beside each station at load. MEASURED at Earth's main mouth (E6/E7): water 20.80 m at the river's
    end, 19.59 m at the lip 383 m on, bed 1.2 m under it, banks to 24-25.6 m, then the sea floor at -22.1 m: a 19.5 m fall.
    9 falls on Earth (of 21 mouths: 10 cross a biome the hooks cannot cut, 2 end on land). `S.hydro.falls` lists them.
  - FJORDS (`?fjord=1`, rivers at least 8 m wide): the corridor and the river's own last reach at the sea's level, 40-90 m
    wide, floor 12 m down, steep walls; the river falls into its head. Built and mapped only (`map-fjord13-B.jpg`); not seen.
  - PONDS (`?ponds=1`, a biome's or the world's `oil.ponds` = the chance a 120 m cell holds one): only on low ground (the
    wood's hills under 9 m), no basin, 22 m from running water, rim spread under 1.4 m, 80 m from a clearing; level 0.22 m
    under the lowest of eight rim points (held in: tested at 1.3 radii); bent-ellipse outline 6-22 m. Earth at 0.3: 102.
  - PUDDLES (`?puddles=1`, `oil.puddles`): `c.cap` (m at full wetness, at most 0.12) in the 15 m relief's hollows on slopes
    under 3 %. MEASURED near the landing: 2.6 % of dry ground, mean 3 cm. Drawn by W3's mesher and `uWet` (not built here).
  - LOAD (here): cuts 45 ms, ponds 25-30 ms (both at load, once a world).
- **LANDED (lane 0 on design-water, merged into water-bodies 24 Nov):** `c.turbW` / `c.fspdW` in surface.js sample(): a
  water part sets its own churn and speed. MEASURED in the main cut after the merge: turb 0 all along, 0.41 at the lip
  (was 0.26-0.47 all along from the drainage field's slope across the coast blend).
- Maps (Node, data drawn top down, not the renderer): `docs/shots/painter/water-w2/` (A today | B with the parts).
- Scratch tools (not committed, in the session's scratchpad): `map.mjs` (top-down PNG of sample()), `cutprof.mjs` (a cut's
  long profile and cross sections against the bare surface), `lakes2.mjs`, `ponds.mjs`, `puddles.mjs`, `mouths.mjs`.
- **STEP 3 (built 24 Nov, commit 0aa7cb7): THE WATERFALL.** `src/world/falls.js` draws `S.hydro.falls` within 1.5 km: the
  sheet along the jet's real path (leaves the lip at sqrt(g d) over the hard lip, 2.7 m/s at the main mouth, a parabola;
  its top edge follows the wall's line, which hydro.js measures across the cut), the plunge pool (a disc of milk and lace
  on the sea), the spray (dabs from the foot and off the lower sheet). Detail by distance; two draws. `src/render/fallmat.js`
  paints the sheet in pcThinLayer strokes on its own chart (down the fall in time of flight), whole strokes left out
  where it thins; the pool's strokes run out from the foot; spray dabs never under 3 px. SEEN (A ?rivers=tree | B
  +falls=1, gallery): from the sea at 68 m, 150 m up and 400 m up the fall reads as a white fall at the end of the cut;
  phone and top tier alike (`falls-AB-grid.jpg`). MEASURED: the layer is 5.9 % of the picture at 68 m, 1.2 % at 150 m;
  DERIVED 0.29 ms and 0.06 ms on the phone (1.2 ms close under it; budget 1.5). Test `src/world/falls.test.mjs`.
- **STEP 4 (commit f832ff2):** Earth's look keys `oil.lakeK 0.78`, `oil.ponds 0.25` (82 ponds), `oil.puddles 1`,
  `oil.fjords { every: 2, len, width, depth, minW: 8 }` (mouth 8 drowned, the main mouth stays a fall). `fallsView(S)` on
  the WATER_BENCH row as `place` for a falls view in core/bench.js (asked of its owner, exact lines sent).
- **OPEN ASKS (sent to the coordinator):** W3's
  mesher must skip a water cell whose corners' levels differ by more than 2 m and half the cell (else a flat blue
  curtain stands behind every fall); bench.js's falls view; C: the berm's ruled, striped wall and the cut's banks in leaf
  paint (o.bank is written for whoever paints it).
- **AFTER (24 Nov, a950282):** the plunge pool's strokes run straight out from the cliff (a polar chart drew a starburst from
  above); the hooks share one 120 m cell lookup and mark the cells near a cut at load. MEASURED (noisy here, about 0.15 us):
  every part on adds about 0.1-0.2 us to a wood sample, lakes alone nothing measurable. lookstats, 68 m view A | B: V>0.90
  13.3 -> 11.7 %, satL 0.44 -> 0.32, S(V<0.3) 0.43. Lakes, ponds and the fjord SEEN (`lakes-AB-grid.jpg`, `fjord-*.jpg`):
  basin 6 becomes one open lake reaching the mountains' foot (86 % wet): the owner should see it before it is a default.
  The game boots with every water switch (`game-landing-allwater-B.jpg`).
- Camera places for the falls views: `fallsView(S)` and the scratch `fallcams.mjs` (sea60, sea150, air400, bank, E7, close25,
  pool); the lakes' in the scratch `lshots.sh` (E4, E5, lake 11, ponds); the fjord's in `fjcams.mjs`.
- **THE REVIEW OF 24 NOV (688c2b6).** F: PASS for the falls, three notes, all done (the curtain is W3's; a broken lip;
  few whites near V 0.92, the body milk and pale blue). The coordinator: LAKES SIT IN THE WOOD, the largest about a
  kilometre across: each basin drowns only its deepest core, at most `lakeArea` 0.75 km2 (`_buildLakes`, per node
  `lakeF0`); basin 6 now 0.76 km2 of its 5.6, lake 11 whole with its island (`lakes-cores-AB-E4-E5-L11.jpg`). The sheet in
  ropes with slate gaps painted (not cut out), widening and fraying, a 1.6 m run and a 0.35 m brink at the lip, a spray
  cloud of small pale dabs (`falls-ropes-68m-29m-B1-scratchcurtainfix.jpg`, taken with W3's curtain lines in a scratch
  copy only). The fjord: the wide mouth nearest the landing stays a fall. `c.cap` / `c.swell` by the max rule (runnels).
  RULE from F: do not show the owner the 68 m falls view until W3's curtain lines land.
- **DEFAULTS (the coordinator, 24 Nov, with the owner's leave):** the coordinator ACCEPTED the lake cores and the reworked
  falls. Lakes, ponds, puddles and the fjord become the default on Earth in the oil look with E's rivers flip; `?x=0` opts
  out. W2's side is landed (221040b): a part is built only on a world whose look asks for it (`oil.lakeK`, `oil.fjords`,
  `oil.ponds`, `oil.puddles`); with every switch on only Earth changes (test). The flip itself is E's, in data/mode.js
  (exact lines sent: `n('lakes', 1)` etc., falls staying `n('falls', 0)`). THE FALLS FLIP (`n('falls', 1)`) IS HELD until
  W3's curtain lines land and F has seen the falls without the curtain.
- **F's second look: PASS** (688c2b6); its one note (smaller, fewer spray dabs near the eye) done in 55293a2.
- **MOUNTAIN TARNS (67dd740, ?mount=1 with the lakes; the coordinator's next job):** `_buildTarns` finds the hollows of
  mountain.js `alpineMacro` (E's, imported read only) where 15+ nodes drain in by steepest descent, 350 m apart, below the
  snow; round each it floods the REAL ground on 13 x 13 points 18 m apart, stopping before a spill, 0.038 km2 or 7 m. Mask:
  1 basin, 2 the ring beside it (water where the ground is under the level: the shore is the land's contour), 3 the rim
  (raised to level + 0.15 where it dips). `hydro.alpine(S, c, h)` is the hook; it is called ONLY once E lands one line in
  mountain.js prepareMountain (asked 11:15; the exact line is in my message to E; my test wraps the hook itself). 24 tarns
  on Earth, 41-55 ms at load. Seen (with the line in a scratch copy only): `tarns-AB-floor-150m-400m-scratchhook.jpg`.
- **E's DEFAULT FLIP is in (4873c6a, merged):** with ?look=oil, rivers=tree, lakes, ponds, puddles and fjord default on
  (?rivers=old, ?lakes=0 ... to opt out); falls stays off. E commits the held falls flip when W2 sends the word.
- **E's mountain line is in (597ab63, merged 4fdf9bf):** prepareMountain's alpine hook now calls `hydro.alpine`, so the
  tarns need no scratch copy any more. SEEN with the real hook, in the gallery (`?look=oil&flow=1&mount=1`, 24 tarns
  reported by the page, no console problems): `tarns-real-hook.jpg` (valley floor 1.7 m, 150 m, 400 m; the same views as
  the scratch A/B, and they match it). The shore is crisp against meadow and trees, the water flat and level, nothing on a
  slope. Not good yet, said plainly: at 150 m the surface reads as long grey-blue bands (the shared still-water strokes, as
  on the lakes), more like ribbed metal than a still tarn; for F to judge. Not yet looked at in the game itself (only the
  gallery, which uses the same surface code).
- **F on the tarns: PASS** to keep behind the switch (shores crisp at all three distances; no change to the tarn code). The ribbed
  bands are the shared still-water strokes: F and the coordinator have given them to water-paint (step 3), the tarns as a test
  case.
- **IN THE GAME (not only the gallery):** `/?body=earth&look=oil&mount=1&card=0&time=15.4&quality=1` booted in the lab in about
  4 minutes; the page reports 24 tarns, lakes on, no errors. The explorer placed 7 m from the south shore of the tarn at
  [-0.014061, 0.899892, 0.435885] (shore found 42 to 45 m south of its middle), facing north: `tarn-in-game-shore.jpg`. SEEN:
  the water lies at the back of the meadow where it should, the shore crisp against the grass; the strokes on it are choppy,
  the same shared still-water strokes as above. (c.swell, which the tarn sets to 0.4, is how far water rises after rain,
  not waves.)
- **PUDDLES BESIDE A WIDE RIVER (110b43e, for E's landing river 784184b, which made the puddle test read 7.73 %):** on a
  river's flat floor a hollow must be deeper (capFloor 0.12 m times (1 - rise) squared) and none lies within capBank 4 to 10 m
  of the water's edge. Measured in 288 m squares beside Earth's six widest rivers (half width 13 m): 5 to 9 % of the dry
  ground before, 1.0 to 2.7 % now; round the landing 3.3 to 1.2 %; the wood's uplands unchanged. The test holds the widest
  river's square under 4 % too. NOT run on top of E's commit by me (E runs it after the merge). E's own suggestion, no puddle
  within 30 m of any stream, was measured by E and works, but would take most of the wood's puddles (the streams are dense).
- **E's LANDING RIVER (c229268, in design-water 01ec60c with 110b43e; merged here d5b4437, suites 325 / 96 / 416):** round
  the landing puddles on 1.39 % of the dry ground (7.73 % with the old rule); hydro, falls and tarns 18 of 18. Of the nine
  falls eight are the same; the main one is 26.0 m wide (was 25.6), its lip 0.2 m over, the same 19.5 m drop: the landing's
  river now carries more water to it. The 22 mouths are the same, so is the fjord's choice; ponds 84 to 85.
- **THE FALLS WITHOUT THE CURTAIN (W3's fix, water-paint 7889acf, merged in a SCRATCH copy only with design-water):** SEEN
  at phone settings, 68 m from the sea, 150 m, 400 m: `falls-nocurtain-68m-150m-400m-P1.jpg`, and the fall at 150 m before
  and after: `falls-curtain-before-after-150m.jpg`. The blue strips beside the sheet are gone; the sheet meets the cliff
  faces. Not mine but seen: the sheet reads paler and greyer than at F's PASS (its milk takes the water's wash, which W3's
  new colour changed); asked F whether to raise the whites (fallmat.js, mine). Sent to F; when F passes, the falls line to E.
  (The scratch merge of design-water and water-paint conflicts in data/mode.js and data/looks/earth.js, two lines each:
  water-paint's wpaint default 1 against E's switches test, and earth.js oil needs E's keys and W3's airTop; told the
  coordinator.)
- **F: the curtain-free falls PASS.** THE FALLS FLIP SENT TO E: `W.falls = n('falls', d)` in data/mode.js waterFromSearch (the
  oil look's default like the lakes; `?falls=0` opts out), with the dependency said plainly: the curtain fix is on
  water-paint, so the flip ships with or after water-paint 7889acf, never on design-water alone. The top tier seen too:
  `falls-nocurtain-68m-150m-400m-T2.jpg` (no curtain).
- **THE FALL'S OWN WATER (ef3e182, F's note):** the sheet, the pool's milk and the spray no longer take the river's wash (W3's
  deeper blue made the sheet grey and flat): FALL_CHUNK's FALL_WHITE / FALL_MILK / FALL_PALE, a few whites mostly on the
  ropes, the milk body, the pale blue under it; only the lip's glass and the outflow keep the river's colour. SEEN at phone
  settings (scratch copy): lit whites V 0.91, the body's median 0.88 (0.87 before) with clear steps. F's literal numbers
  (milk 0.75 0.80 0.83) tried: the body went grey, median 0.83; both in `falls-ownmilk-ABC.jpg`; F to choose (three numbers).
- **F: the fall's own water PASS** (the committed, lighter set; F's literal numbers read grey). Nothing more on the falls until
  W3's sea fix lands.
- **THE SEA'S CHECKER FROM THE AIR (F's note 3, given to W2 by the coordinator; branch `water-sea`, 9525b16, cut from
  water-paint 46b7657; W3 told the lines; W3 owns waterchunk.js, untouched):** cause: at ?wpaint=1 still water kept v37's
  three steps in near equal shares (one very deep) on short square-ended strokes; off Earth's coast the crests run toward the
  coast, so from offshore the strokes foreshorten into squares, and two cells' and two octaves' overlaps read as a checker.
  Fix in render/materials.js only (two places in PC_WPAINT): still water's strokes 10 long, kept long on the screen (up to 3x
  against the foreshortening); far still water at wpaint 1 fewer light and deep strokes in closer steps. SEEN 150 m, 400 m,
  1 km at phone settings (`sea-air-150m-400m-1km-wpaint0-wpaint1-fix.jpg` on water-sea): no checker, spread 0.26 at 150 m
  (0.40 before). ?wpaint=0 unchanged (0 to 2 pixels of 518400 by at most 2 of 255). NOT GOOD YET: where the crests run
  toward the eye the near sea reads as long streaks, not v37's swell; option rendered (far still water across the view; turns
  with the camera, a seam between near and far): F to choose.
- **F on the sea (13:00):** the checker PASSES (keep the spread 0.26); across-the-view REFUSED (it would swim); the body a
  step deeper: done on water-sea 079fcf3 (median 0.66 / 0.66 / 0.65 at 150 m / 400 m / 1 km, spread 0.26 at 150 m). The
  crests' direction checked in the page: the strokes are along the crests; the crests run toward this coast because the wind
  does (gallery ?physics=1: uPhysWaterDir -0.996, 0.091; the sea map off, uPhysSeaGrid.w 0); in the game physics' warp, which
  turns crests toward a shore, covers 17 x 16 m round the player only. Turning them along the coast within ~300 m of land
  needs a shore direction per sea vertex from the mesher (patchgen, a new two-byte attribute in terrain.js, read in
  WATER_FRAG): asked the coordinator who does it.
- design-water a877068 (the falls flip, with water-paint and its curtain fix) merged here (1dbc5ee); E's one line in
  hydro.test kept (every part switched off for 'no part asked for'). Suites 325 / 107 / 445.
- **THE SEA'S SHORE AND CHOP (the coordinator gave it to W2, F's design; branch `water-sea`, da7baa7, a merge of W3's
  water-paint 05bfe0a; all behind ?wsea=1, the default sea v37):** world/shore.js (new, with shore.test.mjs): the way toward
  land times its nearness (by the share of rings at 120 / 250 / 450 m on land) and the narrowest crossing (land each side,
  read to 700 m), on a 160 m lattice of the cube faces, measured once a node, read bilinearly from the nodes that ARE sea.
  patchgen (only with ?wsea >= 1, sea found by W3's aTurb.z byte) hands it to the water mesh as aShore, four bytes, bound in
  terrain.js; no ground-sample slot. WATER_FRAG: the wind's waves turned toward land by the nearness (left alone when they run
  out to sea), the strokes along the turned crests; the fetch (the crossing over how squarely the wind crosses it) under
  900 m (fully 300 m) makes the strokes short chop, 3.5 widths, fewer light ones. The deeper far body (079fcf3) is the sea's
  only (vOpen), so ponds and lakes keep water-paint's values. SEEN at phone settings with ?physics=1
  (`sea-shore-chop-strait150-strait400-coast150-coast400-v37-off-on.jpg` on water-sea): the falls strait short broken chop;
  facing a coast with the wind along it the strokes bend along the coast. PROVEN: the default against water-paint 05bfe0a's
  own files, at most 74 of 518400 pixels by 6 of 255. Cost: a sea node 0.1 ms in the browser, about 2,800 over three views,
  once a world. NOT RIGHT YET: end-on up the strait the chop still lines up toward the horizon; the bent strokes may read as
  current lines round headlands. With F. Slots: W3 go ahead, C agreed, B no reply. (Commit 521202e said "agreed" before the
  replies came: left as it is.) Heads-up passed on: water-paint's runoff slots 24-25 against C's snow at 24 in v39.2.
- C (far view) paints the coast's wall (?rockfield=1); agreed: no geometry change within 30 m of any fall, and C runs
  hydro.test and falls.test on its merge.
- **F on da7baa7: NOT YET** (keep ?wsea off): (a) the radial line-up read as planks; (b) the shore's curl as current lines
  and whirlpools; also the new sea flatter in value than v37 (sparkle) and cool under a gold sky (shared with F). Done on
  water-sea 9ec9b3a: (a) the sea's crest turned toward the eye's sideways axis by how grazing the eye looks (smoothstep
  0.35 .. 0.85 of 1 - |forward . up|), from the EYE'S forward, one value a frame (per pixel it sheared every cell's rows);
  so at a grazing look the strokes turn as the eye turns -- told F plainly, only the owner's device can judge it moving;
  chop 3 widths. (b) the turn at most 35 degrees, within ~120 m of land (near 1 / 0.3 / 0 / 0), none from stacks (share
  0.2 .. 0.5). The sea-only lines where vOpen >= 0.75 (wpL always the sea there). SEEN: the strait's chop across the view,
  the coast in level bands (`sea-foreshortened-...-v37-before-now.jpg`, `sea-strait150-crop-v37-before-now.jpg` on
  water-sea). PROVEN: default against water-paint 05bfe0a's files, at most 28 of 518400 pixels by 2 of 255.
- **F on 9ec9b3a: (a) and (b) ACCEPTED.** FIRST THING TO CHECK IN MOTION ON THE OWNER'S DEVICE (F's order): at a grazing
  look the sea's strokes turn as the eye turns (yaw), because the foreshortening takes the eye's forward for the whole frame.
  If it swims, the fallback is the crests alone (kG = 0 in WATER_FRAG; the strait then reads as planks again).
- **THE SEA'S SPARKLE (water-sea ca13cff; W3's 6fcd2ed merged on top, 25e5cde):** far still sea only (so): whole light
  strokes, more and brighter toward the sun's side (15-22 %, to value 0.88, capped 0.90), whole dark troughs (16 %, to 0.42).
  MEASURED value p5 / p95 / sd: strait 150 m 0.42 / 0.88 / 0.118 (v37 0.151), coast 150 m 0.41 / 0.88 / 0.127 (v37
  0.151); 400 m still short (0.105 and 0.089 against 0.138 and 0.117). The POINTED DASH ENDS are W3's (waterchunk.js, all
  water at the new paint); F's full sheet and the strait crop go when they land. F passes ?wsea for the coordinator's
  default decision only if it then reads at least as well as v37 in all four rows.
- **400 m sparkle (water-sea b053b4b):** the light and dark shares grow 8 points each from 200 to 600 m out; strait / coast
  400 m spread 0.120 / 0.108 (p95 0.85); F: on target. **The sun path in gold (cba04ab, F's note):** the sea's light strokes
  toward the sun take pcOilSunC by the square of the sun's side (a path, not half the sea), cap 0.90. SEEN at 18.3 h facing
  the low sun (`sea-sunpath-1818-white-then-gold.jpg` on water-sea): gold dashes down the strait, where white read as floes.
  F now owns the sky's gold on the water generally (look-director cbf7f41, ?goldsky).
- The lab (tools/lab.mjs serve) hit the machine's two-hour limit twice; later stills come from tools/shot.mjs one-offs with
  the scratch helper and sunview.js (scratch only).
- **LAKE WIDTHS for the paint (5377ec9, W3's ask; F's condition: lakes wider than ~150 m take the sea's level, ponds keep
  the strokes):** _buildLakes keeps each basin's id per node (lakeComp, halo too) and its core's width, the narrow axis of
  the ellipse of the core's area and shape (2 sqrt(A r / pi)); S.hydro.lakeWidthAt(x, y, z) answers it at load (0 where no
  lake: ponds, tarns, puddles). Not a sample field: surface.js untouched. Earth: 13 lakes, 212 to 958 m, 12 over 150 m.
  Suites 325 / 108 / 445 (the commit message says 107: written before the run).
- F accepted the gold sun path; for the full sheet: W3's pointed ends to cure the square slabs; and at golden hour the sea's
  troughs toward violet by pcGold() -- W3 chose option (b), mine, after W3's golden-hour wash change lands.
- NEXT: W3's push (pointed ends, pcWCellC(wL, asp), wLow, gWLens around the pcWStrokes call: merge with care at my aspW /
  lenF / kG lines), the violet troughs, then the full sheet, the strait crop and the 18.3 h sun view to F; after the
  branches meet (the coordinator's call): the pool's pcThinLayer to W3's
  pcWStrokes, pcFallMilk and the FALL_ colours into waterchunk.js.
- Camera places for the falls views: `fallsView(S)` and the scratch `fallcams.mjs` (sea60, sea150, air400, bank, E7).

## Stations and tools

- THE LAB SERVES ITS OWN CHECKOUT: `node /abs/path/tools/lab.mjs serve` serves the tree that lab.mjs is in, whatever the
  current folder. To render another branch, make a worktree and run THAT worktree's `node tools/lab.mjs` from inside it
  (29 Nov: four renders were spoiled this way before it was seen).

The stations E0..E12 are in the design's appendix B; the camera helper for the gallery in appendix A (`window.__off`,
`window.__goto`, put into the page with `tools/lab.mjs eval`). On this machine the gallery loads in about 30 s and a frame
takes 5 to 30 s.
