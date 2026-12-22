#!/usr/bin/env bash
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/rosto-anime-teste"
for f in paleta-anime.mjs anatomia-anime.mjs rosto-anime-livre.mjs rig-anime.mjs contour-anime.js estudio.mjs estudio.html gravar.mjs; do
  cp "$dir/$f" "$work/rosto-anime-teste/$f"
done
node "$work/rosto-anime-teste/gravar.mjs"
cmp -s "$dir/RostoAnime.html" "$work/rosto-anime-teste/RostoAnime.html"
echo "Geração anime 100% sem imagens idêntica ao HTML entregue (byte a byte)"
