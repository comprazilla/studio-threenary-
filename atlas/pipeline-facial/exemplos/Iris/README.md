# Íris • estudo de cabeça e cabelo

Abra Iris.html em um navegador com WebGL 2. O arquivo funciona offline. Arraste para orbitar, use a roda para aproximar e passe o ponteiro sobre o desenho para movimentar o cabelo. Comprimento enquadra as mechas longas no ângulo atual. Clique em Frente para retornar. Cabelo oculta a peruca. Argila, Planos e Malha isolam a anatomia. Movimento gira a cabeça com a base do pescoço presa.

## Construção

- A prancha sem cabelo define o contorno, a profundidade e a posição das orelhas humanas. medidas.py registra coordenadas marcadas manualmente e a transformação para o espaço da malha. O arquivo ficha/DNA.json começa vazio de geometria.
- contornos.py e refinar.py constroem a superfície. ajustes.py distribui a suavização e ajustar.py aproxima as pálpebras do traçado e gera as expressões. ajuste.json mede a distância para as linhas marcadas, não a semelhança global.
- tinta.js define a pintura da pele. facial.js controla os olhos. app.js aplica pesos graduais à malha contínua entre cabeça e pescoço.
- A segunda prancha guia a risca, o contorno assimétrico e a extensão das ondas. cabelo.js desenha os caminhos em 3D. peruca.js cria a rede na superfície da cabeça e pinta faixas curvas com raízes fixas. Coroa, franja e pontas reagem em velocidades diferentes. Os cruzamentos de faixas são intencionais. O sistema não simula colisões.
- A distribuição das mechas de costas, a coroa vista de cima e as partes ocultas atrás dos ombros foram inferidas. A base do pescoço é um recorte de estudo. Não há tronco.

## Arquivos e reprodução

Iris.glb inclui a pele, ossos, texturas, olhos e alvos de deformação. O controle pelo mouse e a simulação de retorno rodam no HTML. No editor 3D, anime os alvos Lateral e Vertical de cada camada.

Para reconstruir em Linux com Python 3.12, Node.js e Chromium em /usr/bin/chromium, instale as dependências e execute os testes dentro da pasta extraída.

```sh
python -m pip install -r requirements.txt
npm ci
npm test
```

test.py usa um navegador local para capturar as vistas, movimentar as mechas, exportar e reabrir o GLB. verificar.py compara posições e pesos, procura interseções na pele em repouso, rotação e piscada e verifica a ancoragem dos alvos de cabelo.

## Revisão dos olhos e do nariz

Em perfil.py, globo define o centro, os três raios e a inclinação. A nova inclinação aproxima a direção da pupila do eixo frontal. ajustar.py recalcula o encaixe e os alvos de piscada. A tabela curvaNasal registra alturas e profundidades estimadas manualmente a partir da vista lateral. O ajuste distribui a mudança pela ponta e preserva as asas. Compare antes2.jpg e vista2.png no mesmo enquadramento. As vistas posteriores do cabelo seguem inferidas. O balanço pelo mouse funciona no HTML. No GLB há alvos de deformação para o cabelo.

## Olhar côncavo

O modo Câmera acompanha o observador durante a órbita e o movimento da cabeça, até o limite de rotação dos olhos. F ou o botão Olhar alterna entre Câmera e Mouse. O GLB mantém os alvos de olhar. O rastreamento roda no visualizador. O arraste continua controlando a câmera. Os controles Olhar e Altura em Expressões passam ao modo manual. O GLB conserva a concavidade e os quatro alvos de direção de cada olho. O acompanhamento do ponteiro roda no HTML.

A superfície central em facial.js recua sob as pálpebras. O verificador lê as posições do GLB para conferir a curvatura. O teste orbita.py usa o envelope convexo externo para estimar a folga da pele, excluindo a linha de contato.
