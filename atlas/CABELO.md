# Cabelo pintado no Atlas

[Comparar as três versões da Sol](pipeline-facial/exemplos/Sol/) · [Motor de faixas](modulos/peruca.js) · [Traços da Sol](pipeline-facial/exemplos/Sol/v1.2/cabelo.js) · [Interação](pipeline-facial/exemplos/Sol/v1.2/app.js)

![Coroa e frente após a revisão](pipeline-facial/exemplos/Sol/v1.2/Coroa.jpg)

## 1. Preparar a implantação

Congele o rosto já conferido. Guarde uma captura sem cabelo e uma cópia da malha. Marque risca, linha da testa, costeletas, espaços em torno das orelhas e limite da nuca. Registre quais vistas são inferidas. Escolha de novo esses pontos e a paleta para cada personagem.

Em `peruca(D, boundary)`, D contém vértices v, faces f e materiais m. A Sol usa x lateral, y para baixo e z para frente. O motor transforma cada ponto em (x, 490 − y, z) no espaço local do osso da cabeça. Para outro rig, substitua 490 pela altura do pivô e adapte a escala. Confira os índices dos materiais de pele, 0 e 2 na Sol. Exclua olhos, orelhas e acessórios.

A função boundary recebe o ângulo absoluto em radianos da testa até a nuca e devolve a altura da linha do cabelo. A origem usada pela Sol é z = −16. Para uma implantação assimétrica, preserve o sinal do ângulo e trace os dois lados. A rede copia os triângulos selecionados e desloca cada ponto na normal da pele. A opacidade cai na borda. Uma placa lisa aparecendo entre mechas indica falta de cobertura.

## 2. Desenhar por camadas

Cada chamada `brush(pontos, largura, normal, camada, luz, curvatura)` percorre uma curva Catmull-Rom da raiz à ponta. A largura é a meia largura máxima. O vetor normal orienta a face pintada. Com null, a direção é radial e o centro deve acompanhar o crânio. Curvatura determina o relevo transversal. Comece com faixas largas e pouco relevo.

| Camada | Uso | Movimento |
|---|---|---|
| 0 | Cobertura contínua sob a risca, laterais e nuca | Fixa |
| 1 | Massas principais e coroa | Curto e mais firme |
| 2 | Franja e contorno dos olhos | Intermediário |
| 3 | Pontas livres, costeletas e nuca | Mais amplo |

Desenhe a cobertura primeiro. Gire a câmera até enxergar a cabeça de cima. Cubra o centro com arcos que saem da risca e passam sob a franja. Na Sol, a altura das faixas superiores acompanha uma cúpula calibrada para o crânio. Recalibre raios e altura ao trocar a cabeça. Varie largura, comprimento e direção nas laterais para quebrar fileiras. Preserve espaço para a orelha em ambos os perfis.

## 3. Pintar o volume

Em [pincel.js](modulos/pincel.js), escolha a paleta de pigmento. Em pintura(), ajuste também as cores dos gradientes, sombras, bordas e luz. A Sol usa pigment(4) e tons de mel. O atlas UV tem 16 áreas. Distribua o claro em planos largos, reserve o contraste mais forte para a sobreposição e adicione poucos filetes na silhueta. O material sem iluminação conserva as cores pintadas quando a luz do rosto muda. Se o cabelo parecer tubular, reduza o relevo e o sombreado simétrico antes de aumentar o número de mechas.

## 4. Ligar o movimento

Chame finish() após construir as faixas e adicione o grupo ao pivô da cabeça. Encaminhe os deslocamentos do ponteiro para impulso(dx, dy). A cada quadro, chame tick(tempoEmMilissegundos) e redesenhe quando retornar true. Limpe a posição anterior ao sair da área. Chame parar() antes de exportar.

O primeiro quarto de cada faixa fica ancorado. O peso cresce ao quadrado até a ponta. A rigidez da Sol é 185, 122 e 80 nas camadas móveis, respectivamente. Se a franja atravessar o olho, reduza o deslocamento e ajuste a trajetória de repouso. O sistema não resolve colisões fio a fio.

## 5. Conferir e exportar

- Compare a frente sem cabelo com a malha aprovada. Inspecione a linha de implantação de perto.
- Registre frente, três quartos, perfis, nuca e **topo**. Procure pele exposta, placas da rede, quinas na coroa e pontas atravessando as orelhas.
- Passe o mouse em sentidos opostos e espere parar. Confira raízes, retorno ao repouso e expressão com a cabeça girando.
- Abra o GLB novamente. Cada região móvel deve preservar Lateral e Vertical. O visualizador implementa as molas. Para outra engine, conecte os alvos ao controlador local.
- Execute [test.py](pipeline-facial/exemplos/Sol/v1.2/test.py) e [verificar.py](pipeline-facial/exemplos/Sol/v1.2/verificar.py) a partir da versão. O primeiro captura a coroa, o segundo verifica os pesos das raízes e os alvos exportados. A cobertura exige inspeção visual.
