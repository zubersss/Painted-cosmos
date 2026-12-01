v39.6 is the first release after the ground came back on the owner's phone. It adds the far flower drifts and the outer undergrowth fix as defaults. It also adds the far trees' early-out and the near trees drawn after the ground, two speed changes that leave the picture the same. It carries v39.5.3's guard ahead and v39.5.4's slimmed ground, and slims the ground further, so its whole program is smaller than v39.5.4's even with the drifts.

## What a player sees (each change has its own way back)
- **The far flower drifts (FV6)**: the meadows' flowers carried out into the far view as painted drifts. The look director passed them. Opt-out: `?bloomfar=0`.
- **The outer undergrowth from its own cells (`u2cells`)**: a correctness fix the look director passed. Ferns, bushes, flowers and boulders 17-182 m from the eye now stand where they are seen, so no invisible bush or rock blocks the explorer. Opt-out: `?u2cells=0`.
- **The noon lit rock plane in two values**: the look director's ruling, inside `?rockfield`. With the sun over about 33 degrees, a front-lit mountain still shows its form. About 0.5 % of pixels change at noon; at 16.8 h nothing changes.

## Faster, same picture
- **Far trees not drawn skip their work**: out of range, behind the eye or outside the view. That skips 28-48 % of the far trees' vertex work at the look director's three views. Measured identical (max 1/255).
- **Near trees drawn after the ground**: the owner's v39.5 phone table read -0.8 ms. Both are opaque and depth-tested, so the order changes only what is shaded. Opt-out: `?treeorder=0`.

## Off, waiting for their own pass
- The glades (`?glades=1`).
- The far shadows' fixes (`?farshadow=1`) and their length dial (`?farshlen=`).
- The smallest far crown (`?impminpx=`).
- The denser near ground (`?dense=1`).
- The undergrowth with a body (`?under=1`).

## Speed test rows
- `?bench=water`: the new water paint against v37's at the bank, the shore and the first view, and the far water line from 1 km.
- Rows for the trees lane and the flora lane.

## On the owner's phone (Adreno)
- The guard ahead leaves out the far flower drifts (PC_BLOOMF) along with the painted canopy, as cheaper settings until the phone's speed table prices them. The rock faces stay in (v39.5.5).
- `?canopy=` or `?rockfield=` in the address hands the choice back to the guard after a refusal, as before.

## Held back for v39.7
- The sharper picture on a touch device (trees-near 0c0a198), reverted here.
- The far crowns' pixel thresholds in 480-line units (trees-far f898935), reverted here as the look director asked.

## Checks
- Carried onto v39.5.7 (the speed release's switches and rows, the read-once sea map). Against v39.6's own earlier stills, 0 pixels over 2/255 on foot and at the high river frame. The ground program compiles as WebGL 2 in four forms: default 15,784; the foot test's cuts 15,815; ?sunonce 15,492; all three 15,523.
- The suites pass on the head: 328 game tests, 133 world tests, 452 physics tests.
- Watercolour against v39.5.3: 0 pixels over 2/255.
- Oil with the same switches off against v39.5.3: 0 pixels.
- The defaults opened on foot and from the high river frame: the meadow's plants and the far drifts as passed.
- Carrying v39.5.4, against v39.6's own earlier stills, all 0 pixels over 2/255:
  - on foot;
  - the high river frame;
  - the alpine range at noon, which checks the one hand-merged function, `pcRockPlanes`.
- As if on the phone (the chip's name made to read Adreno 740 under OpenGL ES): PC_BLOOMF, PC_ROCKF and PC_CANOPY left out ahead, and the ground drawn.
- Boots: `/`, `/?look=oil` and an emulated phone, with no console errors, each showing the new version.
- The ground's program (tools/shadercount on r2): 15,784 instructions whole, under v39.5.4's 15,924 with the far drifts in. The drifts first cost 2,389; the far-view lane's exact rewrite (one tint and one tone shared by the drift's and the crown's dab) brought them to 438, and 0 pixels changed: on foot, the high river frame, the alpine range at noon and the wood from 200 m. On Adreno the guard ahead still builds 11,544 (no canopy, rock faces or drifts) until the owner's test says the phone takes more.
- Not seen on the phone: only the owner's phone can say.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01R5Bri1TV3HBTyuxNZZuhNw
