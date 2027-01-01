# Sol v1.2 • cabelo pintado

Abra Sol-v1.2.html offline. Passe o mouse com alguma velocidade sobre a cena e pare para ver o retorno das mechas. Arraste para girar. O botão Movimento gira a cabeça e transmite impulso às pontas. Cabelo alterna a peruca. Expressões conserva os controles faciais da versão anterior.

A superfície e os morfes do rosto são os mesmos de Sol v1.1. O perfil e a frente seguem as pranchas loiras. A disposição posterior e a direção das mechas na nuca são interpretações.

## Camadas

- peruca.js extrai uma rede dos triângulos de pele e desloca as raízes ao longo das normais. A opacidade diminui na margem. A linha de implantação é específica da Sol.
- pincel.js fornece a pintura de base do Atlas. As pinceladas largas, planos de luz, filetes e sombras são aplicados em ilhas de textura sobre faixas curvas abertas.
- cabelo.js define trajetórias no espaço da cabeça, larguras e direções. A cobertura permanece fixa. Coroa, franja e pontas têm molas e amortecimento próprios. Cada faixa móvel tem o primeiro quarto ancorado.
- app.js alimenta as molas com os deslocamentos do ponteiro e o giro automático.

O GLB guarda as camadas com os alvos de deformação Lateral e Vertical em repouso. A interação com o mouse roda no HTML. A animação é aproximada e não simula colisão fio a fio. Pode haver sobreposição nos movimentos extremos.

## Reproduzir

Use Node, Python 3, Chromium no PATH e as dependências de requirements.txt. Execute npm ci e npm test. A malha de entrada forma.json vem diretamente da v1.1. O teste gera o HTML e as vistas, simula mouse, confere repouso, exporta, reabre o GLB e testa a pele.

## Revisão da coroa

Use Topo para inspecionar a cobertura de cima. A risca e a direção das mechas superiores foram inferidas da franja e do perfil. A camada fixa cobre a rede, e as faixas da coroa se abrem em arcos com as raízes ancoradas. test.py registra Topo.png antes das vistas laterais.
