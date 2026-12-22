#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
mkdir "$tmp/gerador" "$tmp/maya-identidade"
ln -s "$(realpath ../../../node_modules)" "$tmp/node_modules"
cp ../maya-identidade/contour.js "$tmp/maya-identidade/"
cp gravar.mjs estudio.html estudio.mjs expressao.mjs rig-corpo.mjs iris.mjs pele.mjs rosto-livre.mjs cabelo-livre.mjs traje-livre.mjs pontas-livres.mjs paleta.mjs "$tmp/gerador/"
node "$tmp/gerador/gravar.mjs"
cmp "$tmp/gerador/Personagem.html" Personagem.html
echo "Geração 100% sem imagens idêntica ao HTML entregue (byte a byte)"
node -e "require('node:fs').rmSync(process.argv[1],{recursive:true})" "$tmp"
