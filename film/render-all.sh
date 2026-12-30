#!/usr/bin/env bash
# Renders all 919 frames with N parallel browsers (resumable: finished frames are skipped).
set -u; cd "$(dirname "$0")/.."; N=${1:-3}; T=919; S=$(( (T + N - 1) / N ))
for ((i = 0; i < N; i++)); do a=$((i * S)); b=$((a + S - 1)); ((b > T - 1)) && b=$((T - 1)); node film/render.mjs --frames $a-$b > out/render-$i.log 2>&1 & done; wait
ls out/film/*.jpg | wc -l
