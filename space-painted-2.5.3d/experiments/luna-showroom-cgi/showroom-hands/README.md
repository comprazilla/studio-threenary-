# Módulo anatômico das mãos — showroom

## Contrato de entrada/saída

**Não usa malha pronta de outra personagem.** A entrada é o corpo da própria personagem e as duas mãos reconstruídas são derivadas de seus próprios contornos medidos e landmarks anatômicos. No estudo Luna, a frente é medida de cada lado; profundidade vem dos marcos do perfil. A geometria 3D é uma superfície contínua esculpida, não uma foto colada.

- `replace_hands(v, f, metadata, front_path=None)` → `v, f, hand_landmarks` no mesmo sistema de coordenadas do corpo (x=frente−580; y baixo; z=perfil−560). Use depois da anatomia base e antes das normais/pigmento/rig; não aplique o redimensionamento antigo nas mãos novas. 
- `hand_regions(v, hand_landmarks, region)` atualiza a propriedade semântica da mão/dedo usando os eixos reconstruídos.
- `add_hand_nails(sv,f,hand_landmarks,WI,WW,add,pack)` gera dez placas reais fechadas com relevo, raios no triângulo final e pesos dos vértices reais. A cor pode ser refinada com o material do personagem.

## Método

1. Medir o contorno de pele RGB da referência frontal em ambas as mãos, remover máscara dos acessórios do pulso e interpolar a faixa anatômica sob o relógio/pulseira. A medida de contorno não é textura.
2. Definir palma, polegar e as 3 falanges de cada um dos cinco dedos usando landmarks por curva (15 segmentos por lado), com espessura elíptica individual, elevação tenar/hipotenar e arredondamento proximal/distal. Só a junção proximal recebe blend; nunca unir dedos nas pontas.
3. Formar volume implícito com o contorno assinado em XY, centro e profundidade em Z; esculpir pads e pregas rasas reais. Reconstruir por superfície de volume, simplificar somente o detalhe suficiente. Suavizar transições profundidade/proximidade e Taubin sem perder silhueta.
4. Costurar a mão na secção anterior do pulso da personagem, pareando loops topológicos; distribuir deslocamento suave no antebraço. O restante do corpo permanece intacto.
5. Atribuir osso por segmento e pesos nas transições; não pintar controles de articulação numa imagem. Cada placa de unha usa interseções reais com a superfície final, camada de espessura convexa com borda e cutícula; trasladar/deformar com a falange.
6. Teste obrigatório: argila frontal, lateral, dorsal, três-quartos e articulação dos dedos. Verificar 5 dedos separados e contorno, palma sem balão, polegar distinto, punho sem degrau, sem projeção das unhas. A topologia/rig são gates adicionais, não substituem revisão estética.

## Resultado Luna v2 (módulo isolado)

- 7174 e 7181 vértices adicionados às mãos, 14169 e 14187 triângulos de superfície recém-criada, além das costuras.
- Corpo de teste anterior à nova reconstrução dos pés: 88265 vértices, 176526 triângulos.
- Zero arestas de fronteira e zero não-manifold.
- Dez placas ungueais; cada uma 794 vértices e 1584 triângulos (fechadas). Zero raios sem interseção após ajuste; a assimetria da referência exige deslocamento localizado de algumas placas.
- Tempo do estágio medido ~6.24s no computador do teste.
- Provas isoladas: `palm.jpg`, `quarter.jpg`, `profile.jpg`, `dorsal.jpg`. A borda serrilhada no topo dessas provas é o recorte deliberado do antebraço para inspeção isolada, **não** uma abertura na malha do corpo. 
- A expressão e animação final dependem da integração ao rig e devem ser testadas no personagem completo.
