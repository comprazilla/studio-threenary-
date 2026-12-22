#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
temp=$(mktemp -d)
trap 'python3 -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$temp"' EXIT
mkdir "$temp"/{assets,ana-integral,ana-frente-unica,maya-identidade}
ln -s "$(realpath ../../node_modules)" "$temp/node_modules"
cp ../assets/ana-integral.webp "$temp/assets/"
cp *.py montar.mjs ver.mjs ana.template "$temp/ana-integral/"
cp ../ana-frente-unica/{olhos,boca}.mjs "$temp/ana-frente-unica/"
cp ../maya-identidade/contour.js "$temp/maya-identidade/"
python3 -B "$temp/ana-integral/gerar.py"
cmp "$temp/ana-integral/Ana.html" Ana.html
echo 'Resultado idêntico sem cabeça, curvas ou pintura pré-geradas.'
