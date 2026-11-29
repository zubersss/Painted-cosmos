# Counting a painted program's size

The owner's phone (Adreno 740) refused the ground's fragment program once it grew past roughly 19k instructions
(docs/lead/2026-11-28-ground-on-adreno.md). Since then every change to the ground's shader text is measured in
instructions as well as seen in stills. These two tools do it without a GPU. No browser is needed to count, only to dump.

## 1. Dump the exact text (one browser; not while a still renders)

    node tools/shadercount/dump.mjs <tree> out.frag.glsl [pagePathAndQuery]

`<tree>` is the checkout to measure. The default page is the alpine range from high up in the oil look, which compiles
every part of the ground. It takes the text three.js hands the GPU at the first frame, so it does not wait for the
software GPU to compile (about a minute, not ten). It keeps the longest `pc-terrain` fragment text and prints each
program's `PC_` parts. `--name pc-water` (or `pc-near`, `pc-sky`) dumps another program.

## 2. Count it

    tools/shadercount/count.sh out.frag.glsl

This prints the whole program, the program without each of the ground guard's parts (PC_FARWATER, PC_ROCKF, PC_BLOOMF,
PC_SEASONG, PC_CANOPY), and without all of them. Then it checks the text compiles as WebGL 2 (ESSL 3.00). Name other
parts after the file to count those instead. It takes about 6 seconds.

It needs `glslangValidator`, `spirv-opt`, `spirv-dis` and `cpp`. They are on the cloud machine; elsewhere
`apt-get install glslang-tools spirv-tools cpp`.

## Reference numbers (instructions after inlining)

| Build | Whole | Without canopy | Without rock | Without both and the rest |
| --- | --- | --- | --- | --- |
| v38 (last ground on the phone) | about 9,500 | | | |
| v39.5 | 19,160 | (not counted this way) | (not counted this way) | 11,544 |
| v39.5.4 (the slimmed ground) | 15,924 | 13,962 | 13,734 | 11,544 |
| v39.6 (held; far flower drifts on) | 18,351 | 16,504 | 16,101 | 11,544 |
| v39.7 (held) | 18,455 | 16,608 | 16,206 | 11,649 |

v39.6 without PC_BLOOMF alone (the far flower drifts) is 15,962: the drifts cost 2,389, more than the slimmed canopy
or rock. On Adreno the guard ahead leaves them out too.

The phone builds "without both" today, and draws it. Whether it takes the whole program is what the owner's
`canopy=1` link answers. Until it does, a change that grows the ground should say by how much, and keep it small.
