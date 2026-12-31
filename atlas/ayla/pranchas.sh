#!/bin/bash
set -eu
montage auditoria/{rosto,frente,tres-quartos}.png -tile 3x1 -geometry 620x+1+1 -quality 96 Ayla.jpg
montage auditoria/{rosto,olhar,sorriso,piscada}.png -tile 2x2 -geometry 520x+1+1 -quality 96 Expressoes.jpg
montage auditoria/{base,perfil,costas,aceno,passo}.png -tile 5x1 -geometry 440x+1+1 -quality 96 Movimento.jpg
