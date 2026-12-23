# Aventureira — expressão facial na malha extraída
Este teste é diferente do anterior: não desliga mais a superfície quando a expressão é selecionada.
1. Parte da superfície extraída dos depósitos na versão anterior, não de uma cabeça genérica.
2. Reduz a geometria com erro quadrático de posição e atributo de cor. Cabeça 35.998 triângulos; total das regiões 69.598 antes de adicionar a cavidade oral. O restante do corpo ainda é gaussiano.
3. Liga cada vértice da superfície a cinco depósitos semânticos vizinhos da mesma Aventureira, com pesos contínuos, preservando os dois lados da boca.
4. O rig facial universal avalia as curvas GNM, e o deslocamento resultante é transferido aos vértices da malha. A abertura da boca revela superfícies trianguladas independentes de cavidade, dentes e língua, com corte local na linha da boca. A pálpebra cobre a região da íris durante o piscar; ainda não é uma topologia de produção.
5. Pintura, argila e wireframe são três materiais do mesmo BufferGeometry animado. O rosto gaussiano fica invisível quando a malha está selecionada. As mãos e os pés também recebem os deslocamentos e acompanham os ossos, sem troca automática para gaussianos dessas regiões.
6. A auditoria mede a quantidade de vértices realmente deslocados, o estado de visibilidade da malha e do Gaussian original, o estado do wireframe e da cavidade.

## Reproduzir
Na mesma raiz dos pacotes anteriores, materializar Aventureira-teste-pintura.html, gaussian-funcional e gaussian-pintura/solids.json (o último pode ser extraído do elemento paintData do HTML anterior).
Com Python + numpy/scipy/vtk:
```
python gaussian-rig-malha/bind.py
python gaussian-rig-malha/patch.py
```
O pacote inclui bound.json para montagem sem refazer a vinculação. O patch conserva a versão exata do bundle offline anterior e injeta o adaptador documentado em anim.js. Não instala nem requer bibliotecas externas no navegador. prove.cjs usa Playwright e Chromium; ajustar o caminho do executável em outro ambiente.
Limitações: não é retopologia de produção, ainda há irregularidades no relevo e a pálpebra requer refinamento. O teste não prova que o corpo inteiro está convertido em malha.
