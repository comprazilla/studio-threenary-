#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
font=$(fc-match -f '%{file}' sans)
painel() {
 local dest=$1 w=$2
 shift 2
 local args=()
 while (( $# )); do
   args+=( '(' "$1" -set label "$2" ')' )
   shift 2
 done
 magick montage "${args[@]}" -font "$font" -pointsize 19 -background '#191922' -fill white -geometry "${w}x+3+9" -tile 4x "$dest"
}
ref=$(mktemp --suffix=.png)
trap 'unlink "$ref"' EXIT
magick kaito-2d.png -crop 278x304+373+70 +repage -resize 396x "$ref"
painel 03-comparacao.png 396 "$ref" 'Desenho original' provas/frente.png '3D  ·  Frente' provas/tres-quartos.png '3D  ·  Três quartos' provas/perfil.png '3D  ·  Perfil'
painel 04-vistas.jpg 370 provas/corpo0.png 'Frente' provas/corpo1.png 'Três quartos' provas/corpo2.png 'Perfil' provas/corpo3.png 'Costas' provas/piscar.png 'Piscar' provas/olhar.png 'Olhar e sorriso' provas/fala.png 'Articulação' provas/roupa.png 'Roupa isolada'
painel 05-camadas.jpg 400 provas/recorte.png "Recorte original" provas/manequim.png "Manequim" provas/traje.png "Nova pintura" provas/corpo0.png "Conjunto"
