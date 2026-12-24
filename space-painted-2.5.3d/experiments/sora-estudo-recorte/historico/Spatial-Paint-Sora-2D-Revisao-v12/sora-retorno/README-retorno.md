# Sora 2D — revisão acumulativa após Eliana
Partiu da própria reconstrução independente Sora-cranio-reconstruido (580.046 gaussianas das quatro folhas 2D), não de malha/face/rig copiados da Eliana. A etapa V12 é a melhor revisão desta rodada, ainda sem equivalência artística integral à referência ou à Eliana.

## O que mudou e por quê
- A antiga pele mantinha a geometria recortada do short; regularização anatômica local das seções de pelve/coxa e tornozelo/pé, cabeça e pescoço sem mudar escala facial global.
- Punhos abertos e emendados por anéis reais, skin-body único sem arestas abertas antes do QEM; revisão de normais e pigmentos de unhas. Mãos/pés ainda abaixo da escultura da Eliana.
- Roupa independente recortada a partir da nova pele como molde; duas cascas pareadas com espessura e bordas. Regata com quatro aberturas (cavas, gola e barra); shorts com três (cós e duas pernas). Pigmentos XYZ de tecido, costuras, bolso, fecho, passadores e vincos. O short recupera divisão de barras; corpo separado em argila.
- Repaint integral da pele frente/costas/ laterais, cabelo com sulcos esculpidos e pigmentos a partir do guia de mechas, bordas suavizadas, sem colar uma imagem em movimento. Ainda há diferenças no contorno da franja, orelha e anatomia dos dedos.
- Rig próprio: pesos distribuídos sobre a topologia da Sora, marcha, IK com pés plantados e agachamento; correção da falha observada no modo agachar (aplicar rotação do tronco igualmente em braço/mão, evitar contaminação pela perna); sete expressões, olhos e lábios ajustados à superfície.
- V1–V5 reprovadas por colisões, recortes de roupa e espinhos na mão. V9 corrigiu as principais regressões de rig, V11/V12 refinam contato, boca e franja. QEM preservou detalhes e a correspondência das cascas; quantização de posição máxima ~0,014 mm; índices exatos. 222.452 triângulos, 114.807 vértices, aproximadamente 2,68 MB. Rig CPU/JS, render em WebGL2; não alegar compute WebGPU.
- Auditoria de triângulos independente por BVH/SAT em 7 poses amostradas. Shorts zero em todas; top zero em seis, dez pares residuais no agachamento máximo. A auditoria visual independente não considera a qualidade artística equivalente à Eliana. Não é evidência de que referências 2D sejam intrinsecamente inferiores (personagens, estilo e método diferentes).
 
## Reprodução
Executar dentro deste diretório: Python (numpy/scipy/Pillow), Node (esbuild/three e meshoptimizer). O módulo otimizar.mjs referencia meshoptimizer na pasta ../reducao-eliana/npm/node_modules, ajustar instalação se necessário.
1. python corrigir.py (usa spatial-data-lite.json da própria Sora)
2. python refazer-top.py
3. python refinar-final.py
4. node otimizar.mjs Sora-revisada-final.json Sora-otimizada-final2.json
5. python bind.py Sora-otimizada-final2.json
6. python compactar.py; python face-surface.py; python suavizar-franja.py
7. python montar.py; npx esbuild viewer-revisado.mjs --bundle --minify --format=esm --outfile=viewer-revisado.js; python empacotar-viewer.py Sora-v12.html
8. Rodar poses.cjs, auditar.cjs e teste-final.cjs com navegador Chromium e compilador collision.cpp.
 
A comparação é qualitativa e funcional, não uma medida de fidelidade facial exata. Os defeitos artísticos remanescentes são explicitamente documentados.
