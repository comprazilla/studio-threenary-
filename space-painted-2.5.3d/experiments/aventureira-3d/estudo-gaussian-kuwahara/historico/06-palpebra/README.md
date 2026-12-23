# Pálpebra deslizante + olhar no alvo
A versão anterior comprimía a malha do olho, escondendo-a quando piscar=1.
Nesta versão, cada olho mantém a sua superfície côncava medida. A malha, a
abertura neutra e os dados de pintura da íris não são redimensionados no piscar.
A profundidade central da superfície está cerca de 5,2 px atrás da média dos
bordos superior e inferior (unidades da referência/face), antes da oclusão.

- A pálpebra superior e inferior são malhas próprias, com pigmentação da
  pele da Aventureira. Ambas percorrem a superfície em uma envoltória na
  frente do olho, encontrando-se com pequena sobreposição ao fechar.
- O olho continua geometricamente presente e visível para o renderizador;
  a oclusão é feita pela pele opaca das pálpebras. Não se usa escala,
  redução de vértices nem chave liga/desliga para o olho.
- A íris procedural recebe orientação independente. Modos: acompanha a
  câmera (padrão), alvo fixo no espaço (botão Fixar alvo atual), manual.
  Limites de movimento evitam que a íris atravesse a órbita.
- O controle Girar cabeça roda geometria, pálpebras e olhos em torno do
  pescoço. O cálculo do olhar transforma o alvo mundial em coordenadas
  locais do olho; a íris compensa a rotação. É um look-at controlado
  sobre a superfície rasa/concava, não uma esfera humana completa.
- As proporções medidas da última correção e o resto da personagem
  são mantidos. Argila e wireframe continuam ativos durante os movimentos.
- Teste registra deslocamento máximo dos vértices do olho igual a 0,
  malhas de pálpebra visíveis durante fechamento, e alvo fixo com
  deslocamento da câmera.

Reprodução: manter as fontes da repintura, correção de olhos e rig de malha
na mesma raiz. Executar python gaussian-palpebra-fixa/build.py, que incorpora
os dados existentes e o código paint-lids.js no HTML anterior. Prove.cjs usa
Playwright/Chromium local, adaptar caminho ao ambiente. O visualizador
entregue é autônomo offline.
