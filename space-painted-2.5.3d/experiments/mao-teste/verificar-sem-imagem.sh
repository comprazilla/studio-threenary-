#!/usr/bin/env bash
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/mao-teste" "$work/maya-identidade"
for f in paleta-mao.mjs anatomia-mao.mjs mao-livre.mjs rig-mao.mjs estudio.mjs estudio.html gravar.mjs; do
  cp "$dir/$f" "$work/mao-teste/$f"
done
cp "$dir/../maya-identidade/contour.js" "$work/maya-identidade/contour.js"
node "$work/mao-teste/gravar.mjs"
cmp -s "$dir/Mao.html" "$work/mao-teste/Mao.html"
echo "Geração 100% sem imagens idêntica ao HTML entregue (byte a byte)"
