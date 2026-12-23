# Aventureira — rig corporal e ombros
Entrada: **Aventureira-pele-uniforme.html**. A geometria e o pigmento do rosto/corpo são os mesmos da versão anterior, com correção localizada do topo dos ombros.

## Movimento
- Caminhada retargetada da captura real 08_03, Carnegie Mellon University Graphics Lab, via [gbionics/cmu-fbx](https://huggingface.co/datasets/gbionics/cmu-fbx/blob/main/animations/08_03.fbx). O arquivo público foi lido pelo Blender somente para extrair direções articulares; nenhuma malha ou personagem foi importado no resultado. Dados usados nesta demonstração obtidos de [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/). Banco criado com financiamento NSF EIA-0196217. As condições de uso constam no site da CMU.
- Os braços, a oscilação do quadril e do tronco, a inclinação dos pés e a elevação do passo derivam do ciclo medido. IK de dois segmentos adapta ao comprimento original dos membros e mantém o contato durante a fase de apoio. 
- Agachamento procedural: quadril abaixa e recua, tronco inclina, braços equilibram, joelhos dobram e os pés se mantêm no piso. Gesto de braço e elevação de perna também têm curvas contínuas.
- A malha pintada é deformada pelos ossos. Os pigmentos são presos ao espaço de repouso de cada vértice (não a uma imagem voltada à câmera). Peso da articulação do ombro limitado ao deltoide, reduzindo puxão no busto.
- A roupa conserva as dez camadas e segue o rig: shorts vinculados ao corpo real; saia/painéis usam uma deformação contínua com folga corretiva. Ainda não é tecido com física/colisão completa, portanto dobras extremas podem interpenetrar.
- Os controles **Ossos**, **Deslocar** e **Piso** permitem examinar a animação. O controle de tempo permite pausar e arrastar. As sete expressões e controles de dedos continuam disponíveis.

## Reproduzir
Coloque a pasta ao lado do HTML anterior, copie-o para `rig-aventureira/base.html`. Os dados gerados estão no pacote; `python rig-aventureira/build-rig.py` recompila diretamente. Para reproduzir a captura, `blender -b -P rig-aventureira/extract-motion.py` e `python rig-aventureira/prepare-cycle.py`. Para reconstruir a ligação das roupas, rode `python rig-aventureira/garment-bind.py`.
O HTML final é autônomo. Testes com Chromium/Playwright; adapte o caminho do executável. Nenhum download é necessário para abrir o resultado.
