# Showroom: anatomia fina, materiais e movimento

Este gate segue a captura aprovada, não a substitui. O resultado precisa parecer um personagem 3D inteiro, incluso em argila; pele, vestuário e luz são camadas separadas.

## Antes de aparência e vestuário

- Compare na mesma escala frente, perfil, ¾, costas, close de mãos, pés e face. Nunca diminua cabeça ou estique olho para corrigir contorno. Use a captura aprovada sem reprocessá-la; em "do zero", recapture a referência e reutilize apenas o kernel.
- Reconstrua o pescoço desde a união com o maxilar. Uma ponta no pescoço perto de y426 em Luna foi uma regressão de dois ajustes concorrentes. Trate a seção do pescoço separada da mandíbula quando ambas cruzam a mesma linha; alinhe uma curva contínua a partir do perfil e confira argila. Para manchas queimadas: não colar sombra permanente. Reconstitua albedo intrínseco da bochecha/ombro com transição suave por toda a nuca, deixe iluminação dinâmica gerar contraste.
- Mãos: crie um volume contínuo, com cinco dedos distinguíveis, polegar oponível, palma estreita com volumes tenares discretos, juntas de fato articuláveis, transição do punho/antebraço. Unhas têm placa curva, espessura, borda livre, cutícula e vínculo com falange distal; não mancha rosa nem objeto flutuante. Fechar a mão tem de manter os dedos separados. Não usar uma mão pronta de outro personagem.
- Pés: primeiro anatomia, depois calçado. Pés ocultos são inferidos. Reconstruir dedos separados realmente em volume, arco medial, calcanhar, peito do pé, maléolos e união limpa com tornozelo. Cinco unhas esculpidas por pé, dois ossos por dedo (proximal e distal), com travas de peso por dedo e controle individual. Partir de seção real da canela, conectar loops de maneira contínua, validar malha sem borda aberta nem aresta não manifold. Sapato parte do envelope anatômico, suavizar biqueira globalmente, garantir folga para cada dedo; não copiar cada saliência como um calçado dedo-a-dedo.
- Rosto: recorte ocular medido separadamente da íris e cílios. Azul vivo com anel limbal, fibras radiais, gradiente, pupila e glint variável com luz; sem modificar tamanho da abertura. Pálpebra passa por E/D sem amassar globo. Batom deve ser pigmento e relevo local suave, bordas integradas à pele, sem linha preta fake.
- Corpo: ombro arredondado, braço/cotovelo/antebraço separados por anatomia e não por tubo ou emenda; corrigir busto em duas formas suaves com centro, cintura-quadril/virilha sem retas de roupa. Manter pele uniforme sem imagem projetada.

## Variações de pintura

A versão CGI guarda a própria paleta/calibração. O modo anime 2D é opcional, com segundo pigmento de vértice e luz cel de transições suaves em normais transformadas pelo rig, preservando contorno, dimensões, rig e olhos. Não trocar personagem, não fotografar a renderização e não usar filtro de tela. Compare com a Sora de referência artística, teste frente, perfil, rotação de luz e expressões. Recarregar CGI deve restabelecer o mesmo RGB por vértice.

## Checagens de entrega (nenhum PASS automático de estética)

1. Auditabilidade real: mantenha hash da captura, body original, módulos de anatomia, rig, pigmentos, referência, manifest e saída.
2. Topologia: malha da pele fechada (0 bordas abertas, 0 não manifold); 10 unhas de mão e 10 de pé em volumes separados fechados. Índices de rig válidos, somas de pesos normalizadas; 20 ossos nos dedos dos pés (2 × 5 × 2), efeito individual medido; unha presa à falange. Verifique deformação de cada dedo sem arrastar outro, imagem de aspeto e repouso.
3. No visor, alternar manequim, roupas, calçado, cabelo, CGI e anime. Zoom em peças; controle geral e individual dos dedos dos pés em descalço. Checar malha/argila/tinta, caminhada, agachamento e braço elevado, sete expressões e piscar.
4. Conferir luz dinâmica para distinguir material de sombra fixa; pintura não pode queimar o pescoço nem mudar de cor na nuca. Medir triângulos/peso/backend, não declarar WebGPU por usar WebGL2.
5. Antes de entregar, comparar visualmente com a melhor versão anterior. Se algum defeito persiste, reportar limite preciso e não declarar "showroom pronto". Resultado de teste é distinto de produto final aceito.

## Reuso técnico

No estudo Luna CGI Showroom, os módulos `showroom-feet` e `showroom-hands` geram regiões novas sem mudar o restante da malha. Os auxiliares `src/showroom_neck.py`, `showroom-face/patch_face.py` e `src/patch_showroom_viewer.py` implementam pescoço/albedo, íris/batom e modo anime/rig. Leia o manifesto e os limites de cada execução. Eles são exemplos de algoritmo, não malhas prontas para copiar para outra identidade.

Os kernels concretos também acompanham esta skill em [scripts/showroom](../scripts/showroom/). As tabelas em pixels e os pontos dos dedos dos módulos Luna são **dados específicos desse estudo**, não um molde universal. Em novo personagem, medir e adaptar os parâmetros às suas próprias folhas, registrar a transformação para unidade/pose, testar a saída. Estes módulos demonstram costura, volumes regionais, raycasts para placa de unha, rig e contenção de calçado; não devem ser executados cegamente em um asset com contrato diferente.
