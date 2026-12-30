# Atlas · Estudo 01

Abra Atlas.html em um navegador atual com WebGL 2 e DecompressionStream. Não exige rede. Alterne Pés / Mãos e o grupo. FE identifica o lado esquerdo feminino da personagem. MD identifica o lado direito masculino do personagem. As três peças de cada grupo aparecem na mesma escala. Clique no número para ampliar. Use o botão direito para deslocar, a roda para aproximar e o esquerdo para girar. Para baixar só um GLB, amplie a peça antes de clicar em Baixar GLB.

## Variações

1. Pé egípcio com hálux mais longo. Mão alongada de abertura pequena.
2. Pé grego com segundo dedo mais longo. Mão com maior abertura e polegar afastado.
3. Pé romano com três pontas próximas no comprimento e arco baixo. Mão de palma larga com dedos proporcionalmente curtos.

Os grupos são escolhas de direção artística. As medidas são inventadas e podem ser recombinadas. Os tons em paint() são independentes da forma. Unhas, linhas e planos de cor são pintura por vértice. As unhas não são malhas soltas.

## Integração

Cada GLB contém uma superfície fechada em metros e um nó no centro do punho ou do tornozelo. Eixo Y para cima. Pé aponta para +Z. Mão aponta para +Y, palma voltada para +Z. O campo extras.eixos do nó contém cinco listas de pontos-guia em metros locais na ordem de extras.dedos. As guias incluem pontos de construção. Não representam um esqueleto anatômico calibrado.

São cinco morph targets de posição independentes, com pesos de 0 a 1. Na mão a ordem é indicador, médio, anelar, mínimo e polegar. No pé vai do hálux ao mínimo. O visor recalcula as normais dos alvos. Em outros motores, recalcule as normais após deformar. Para unir ao corpo, remova a tampa do segmento, faça a ponte dos anéis e transfira os pesos do punho ou tornozelo. As peças não têm encaixe automático, colisão, IK nem rig ósseo. O movimento exemplifica flexão parcial das mãos e elevação dos dedos dos pés. A interpolação linear pode encurtar dedos nas poses intermediárias.

## Reproduzir

Use Python 3 com numpy, scipy e scikit-image. Execute OPENBLAS_NUM_THREADS=1 python gerar.py. Para uma peça use, por exemplo, python gerar.py Pe-FE1. Edite feet e hands para variar medidas individuais. O gerador usa campos de distância, seções interpoladas e Marching Cubes. Os pesos de deformação são suavizados na conectividade da superfície.

Execute python audit.py para testar conectividade, duas faces por aresta, característica de Euler, orientação global, valores finitos e deslocamento dos alvos. checks.txt registra contagens, dimensões em mm e arestas máximas. Execute npm ci e node build.mjs para recriar Atlas.html. Para capturas instale Playwright e Chromium em /usr/bin/chromium e rode python test.py 0000 0100 1001 1102 1010x. Cada código indica parte, grupo, material e câmera a partir de zero. O sufixo x aciona 90% da flexão. As capturas vão para /tmp.
