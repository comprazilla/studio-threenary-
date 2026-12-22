#!/usr/bin/env bash
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/rosto-teste" "$work/maya-identidade"
for f in paleta-rosto.mjs anatomia-rosto.mjs rosto-livre.mjs rig-rosto.mjs estudio.mjs estudio.html gravar.mjs; do
  cp "$dir/$f" "$work/rosto-teste/$f"
done
cp "$dir/../maya-identidade/contour.js" "$work/maya-identidade/contour.js"
node "$work/rosto-teste/gravar.mjs"
cmp -s "$dir/Rosto.html" "$work/rosto-teste/Rosto.html"
echo "Geração 100% sem imagens idêntica ao HTML entregue (byte a byte)"
