# Aventureira — refinamento da captura
Teste A/B sobre Aventureira-palpebra-olhar-fixo.html. Não troca a face, as roupas, a geometria, o rig nem a origem do pigmento. Reamostra o campo de pigmento já presente no rest-space do rosto: 1152×768 → 2304×1536; 4× mais amostras. O campo mantém as coordenadas presas à superfície deformável, incluindo pálpebras. O refinamento conserva a paleta da captura, usa RBF local com uma barreira de cor nas bordas, contraste seletivo e fusão da transição na têmpora. A textura de pigmento é regenerada, guardada como RGB diferencial comprimido sem perdas no HTML; não se adiciona uma fotografia de rosto. Esta técnica não recupera detalhes que a captura de origem nunca registrou, nem corrige defeitos do relevo ou a iluminação já incorporada à captura.
## Reproduzir
Com as pastas originais irmãs gaussian-palpebra-fixa e gaussian-olhos-correcao (arquivos Aventureira-palpebra-olhar-fixo.html e face-corrected.json), executar:
`python refine.py && python build.py`
Offline, no HTML, selecione Pigmentos → Captura anterior / RBF HD e use a roda para zoom. 
`prove.cjs` usa Playwright + Chromium para comparar vistas e confirmar geometria dos olhos imutável. `board.py` gera a prancha a partir dessas capturas de tela.
