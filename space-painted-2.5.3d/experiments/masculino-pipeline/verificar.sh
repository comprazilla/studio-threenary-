#!/bin/bash
# Reconstrói MasculinoPipeline.html em diretório temporário limpo a partir das 2 folhas oficiais
# e compara byte a byte com a entrega final (prova de determinismo total e zero dependência oculta).
set -euo pipefail
cd "$(dirname "$0")"

temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT

mkdir -p "$temp/assets" "$temp/masculino-pipeline"
ln -s "$(cd ../../.. && pwd)/node_modules" "$temp/node_modules"
cp ../assets/masculino_folha1.jpg ../assets/masculino_folha2.jpg "$temp/assets/"
cp capturar.mjs math-pchip.mjs corpo.mjs cabeca.mjs maos.mjs pes.mjs traje.mjs rig.mjs contour.js estudio.mjs estudio.html gerar.mjs "$temp/masculino-pipeline/"

(
  cd "$temp/masculino-pipeline"
  node capturar.mjs >/dev/null
  node gerar.mjs
)

cmp "$temp/masculino-pipeline/MasculinoPipeline.html" MasculinoPipeline.html
echo "OK · MasculinoPipeline.html reproduzido byte a byte em diretório temporário limpo."
