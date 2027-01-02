# Sol v1.2 • cabelo pintado

Abra Sol-v1.2.html offline. Passe o mouse com alguma velocidade sobre a cena e pare para ver o retorno das mechas. Arraste para girar. O botão Movimento gira a cabeça e transmite impulso às pontas. Cabelo alterna a peruca. Expressões conserva os controles faciais da versão anterior.

A superfície anterior vem da Sol v1.1. A revisão de perfil reconstrói as pálpebras, o globo e a curva nasal. O perfil e a frente seguem as pranchas loiras. A disposição posterior e a direção das mechas na nuca são interpretações.

## Camadas

- peruca.js extrai uma rede dos triângulos de pele e desloca as raízes ao longo das normais. A opacidade diminui na margem. A linha de implantação é específica da Sol.
- pincel.js fornece a pintura de base do Atlas. As pinceladas largas, planos de luz, filetes e sombras são aplicados em ilhas de textura sobre faixas curvas abertas.
- cabelo.js define trajetórias no espaço da cabeça, larguras e direções. A cobertura permanece fixa. Coroa, franja e pontas têm molas e amortecimento próprios. Cada faixa móvel tem o primeiro quarto ancorado.
- app.js alimenta as molas com os deslocamentos do ponteiro e o giro automático.

O GLB guarda as camadas com os alvos de deformação Lateral e Vertical em repouso. A interação com o mouse roda no HTML. A animação é aproximada e não simula colisão fio a fio. Pode haver sobreposição nos movimentos extremos.

## Reproduzir

Use Node, Python 3, Chromium no PATH e as dependências de requirements.txt. Execute npm ci e npm test. A malha de entrada bruta.json vem da v1.1. perfil.py aplica as medidas corrigidas à ficha anterior. O teste gera o HTML e as vistas, simula mouse, confere repouso, exporta, reabre o GLB e testa a pele.

## Revisão da coroa

Use Topo para inspecionar a cobertura de cima. A risca e a direção das mechas superiores foram inferidas da franja e do perfil. A camada fixa cobre a rede, e as faixas da coroa se abrem em arcos com as raízes ancoradas. test.py registra Topo.png antes das vistas laterais.

## Revisão dos olhos e do nariz

Em perfil.py, globo define o centro, os três raios e a inclinação. A nova inclinação aproxima a direção da pupila do eixo frontal. ajustar.py recalcula o encaixe e os alvos de piscada. A tabela curvaNasal registra alturas e profundidades estimadas manualmente a partir da vista lateral. O ajuste distribui a mudança pela ponta e preserva as asas. Compare antes2.jpg e vista2.png no mesmo enquadramento. As vistas posteriores do cabelo seguem inferidas. O balanço pelo mouse funciona no HTML. No GLB há alvos de deformação para o cabelo.

## Olhar côncavo

O modo Câmera acompanha o observador durante a órbita e o movimento da cabeça, até o limite de rotação dos olhos. F ou o botão Olhar alterna entre Câmera e Mouse. O GLB mantém os alvos de olhar. O rastreamento roda no visualizador. O arraste continua controlando a câmera. Os controles Olhar e Altura em Expressões passam ao modo manual. O GLB conserva a concavidade e os quatro alvos de direção de cada olho. O acompanhamento do ponteiro roda no HTML.

A superfície central em facial.js recua sob as pálpebras. O verificador lê as posições do GLB para conferir a curvatura. O teste orbita.py usa o envelope convexo externo para estimar a folga da pele, excluindo a linha de contato.
