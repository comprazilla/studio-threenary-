#!/usr/bin/env bash
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/pe-teste" "$work/maya-identidade"
for f in paleta-pe.mjs anatomia-pe.mjs pe-livre.mjs rig-pe.mjs estudio.mjs estudio.html gravar.mjs; do
  cp "$dir/$f" "$work/pe-teste/$f"
done
cp "$dir/../maya-identidade/contour.js" "$work/maya-identidade/contour.js"
node "$work/pe-teste/gravar.mjs"
cmp -s "$dir/Pe.html" "$work/pe-teste/Pe.html"
echo "Geração 100% sem imagens idêntica ao HTML entregue (byte a byte)"
