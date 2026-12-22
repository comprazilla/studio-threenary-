#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
cd provas
painel(){
 local dest=$1 w=$2 cols=$3
 shift 3
 local args=()
 while (( $# )); do
   args+=( '(' "$1" -set label "$2" ')' )
   shift 2
 done
 magick montage "${args[@]}" -font "$(fc-match -f '%{file}' sans)" -pointsize 21 -background '#171b26' -fill '#f6ede0' -geometry "${w}x+3+10" -tile "${cols}x" "$dest"
}
for f in corpo corpo45 corpo90 corpo180 base argila; do
 magick "$f.png" -gravity center -crop 528x1080+0+0 +repage "$f-vista.jpg"
done
painel vistas.jpg 342 4 corpo-vista.jpg 'Frente' corpo45-vista.jpg 'Três quartos' corpo90-vista.jpg 'Perfil' corpo180-vista.jpg 'Costas'
painel detalhes.jpg 366 4 maos.png 'Dorso' maos45.png 'Polegar' maos180.png 'Palma' maosoposto.png 'Outra mão' pes.png 'Dedos' pes45.png 'Três quartos' pes90.png 'Arco e calcanhar' pesoposto.png 'Outro pé'
painel expressoes.jpg 385 4 semcabelo.png 'Sem cabelo' face.png 'Repouso' fala.png 'Vogal A' fala45.png 'Três quartos'
painel camadas.jpg 360 3 argila-vista.jpg 'Relevo' base-vista.jpg 'Top e shorts' corpo-vista.jpg 'Com cabelo'
magick montage ../../sora-manequim/vistas.jpg vistas.jpg ../../sora-manequim/rosto.jpg expressoes.jpg ../../sora-manequim/expressoes.jpg detalhes.jpg -tile 2x -geometry 680x395+2+2 -background '#181a24' comparativo-sora.jpg
