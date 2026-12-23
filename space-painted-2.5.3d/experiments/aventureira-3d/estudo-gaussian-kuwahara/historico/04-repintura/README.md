# Aventureira — repintura espacial da captura gaussiana
A versão anterior perdia qualidade porque reduzia triângulos e interpolava os
pigmentos semânticos no mesmo buffer de cor. Íris e pálpebra acabavam misturadas.

Nesta versão:
- Corpo inteiro: campos de superfície construídos das seções dos próprios
  depósitos gaussianos (pescoço, tronco, braços, coxas e pernas). União e
  extração de superfície, sem usar malha pronta de outro personagem.
- Camiseta e shorts: campos extraídos independentemente, abertura preservada
  por suporte dos depósitos, borda relaxada. Podem ser desligados.
- Pele: pigmento espacial novo, com amostragem de referência apenas nos
  pontos onde a pele estava de fato exposta, iluminação pintada, paleta unificada.
- Rosto: atlas de pigmentos angulares calculado no espaço do crânio da
  Aventureira, 1152×768. Os pigmentos da referência e dos depósitos são
  reamostrados no espaço da superfície. Não é a imagem de referência
  renderizada como plano, nem um PNG deixado no rosto. A pintura é independente
  da densidade de triângulos, acompanha os vértices do rosto quando se move.
- Olhos: duas superfícies próprias curvas, pintadas por funções de cor
  (esclera, íris, pupila, raios, sombra e reflexos), com cílios/pálpebras
  triangulados. A abertura se contrai no piscar e a direção do olhar
  movimenta o pigmento da íris dentro do contorno.
- A cavidade da boca e o rig anterior são preservados. A argila integral
  e o wireframe exibem as superfícies, com Gaussianos visíveis desligados.
- Não é uma retopologia de produção: ainda há junções simplificadas
  (crânio–pescoço, mãos/pés), orelha e perfil precisam de aprimoramento.
  Aberturas de roupa não têm simulação física. A órbita tem uma superfície
  separada sobre a pele limpa; não é ainda um globo com socket interno completo.

## Reproduzir
Manter os pacotes anteriores da Aventureira (funcional e rig de malha).
Dependências Python: numpy, scipy, vtk, Pillow. 
```
python gaussian-repintura/body.py
python gaussian-repintura/face.py
python gaussian-repintura/build.py
```
Para montar sem processar de novo, usar face-paint.json e body.json incluídos.
O HTML anterior deve estar em gaussian-rig-malha/Aventureira-malha-facial-animada.html.
O HTML novo é offline; todos os pigmentos e dados são incorporados. O arquivo
prove.cjs verifica a visibilidade da malha, Gaussianos ocultos, vistas de
frente, costas, perfil, argila, wireframe, olhar, piscar e surpresa.

Contagem da prova: 171.184 triângulos no corpo e vestuário, antes das regiões
da face, extremidades e olhos. A densidade é alta e ainda precisa ser
otimizada; a prova é a nitidez da repintura, não o orçamento final de polígonos.
