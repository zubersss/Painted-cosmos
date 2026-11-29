#!/bin/bash
# Count a dumped fragment program the way the ground's investigation did (docs/lead/2026-11-28-ground-on-adreno.md):
# preprocess (cpp -P), compile to SPIR-V (glslang), optimise (spirv-opt -O: everything inlined, loops kept), count the
# instructions. Needs glslangValidator, spirv-opt, spirv-dis and cpp (on Debian/Ubuntu: apt-get install glslang-tools
# spirv-tools cpp).
#
# Usage: tools/shadercount/count.sh <dump.frag.glsl> [PC_PART ...]
#   prints the whole program, the program without each optional part, and without all of them;
#   the parts default to the ground guard's list: PC_FARWATER PC_ROCKF PC_BLOOMF PC_SEASONG PC_CANOPY
#   (a part the dump does not define is skipped). Then checks the dump compiles as WebGL 2 text (ESSL 3.00).
# instr = instructions after inlining; loops = loops left; fnvars = function-local variables left after optimising.
set -u
D=$1; shift
PARTS=${*:-PC_FARWATER PC_ROCKF PC_BLOOMF PC_SEASONG PC_CANOPY}
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
cnt() { # $1 label, stdin: preprocessed text
  { echo "#version 310 es"; grep -v "^#version" | sed "s/\baverage(/pcx_average(/g"; } > "$W/a.glsl"
  if ! glslangValidator -G --auto-map-locations --auto-map-bindings -S frag -o "$W/a.spv" "$W/a.glsl" > "$W/a.log" 2>&1; then
    printf '%-28s FAIL %s\n' "$1" "$(grep -m2 ERROR "$W/a.log" | tr '\n' ' ')"; return; fi
  spirv-opt -O "$W/a.spv" -o "$W/b.spv" 2>>"$W/a.log"
  spirv-dis "$W/b.spv" > "$W/b.txt"
  printf '%-28s instr=%-6s loops=%-3s fnvars=%s\n' "$1" "$(grep -cE '^\s*(%[A-Za-z0-9_]+ = )?Op' "$W/b.txt")" \
    "$(grep -c OpLoopMerge "$W/b.txt")" "$(grep -c 'OpVariable %_ptr_Function' "$W/b.txt")"
}
present=""; for p in $PARTS; do grep -qE "^#define $p( |$)" "$D" && present="$present $p"; done
cpp -P "$D" 2>/dev/null | cnt "whole"
for p in $present; do grep -vE "^#define $p( |$)" "$D" | cpp -P 2>/dev/null | cnt "without $p"; done
pat=$(echo $present | sed 's/ /|/g'); [ -n "$pat" ] && grep -vE "^#define ($pat)( |$)" "$D" | cpp -P 2>/dev/null | cnt "without all of them"
sed "s/\baverage(/pcx_average(/g" "$D" > "$W/raw.frag"
glslangValidator -S frag "$W/raw.frag" > "$W/raw.log" 2>&1 && echo "as WebGL 2 text (ESSL 3.00): compiles" || { echo "as WebGL 2 text (ESSL 3.00): FAILS"; grep -m5 ERROR "$W/raw.log"; }
