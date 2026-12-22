# Luna · Loomis em pintura espacial

[Abrir o visualizador 3D offline](viewer.html) · [Pintura frontal](luna-continuacao-2d-v2.png) · [Máscara de origem](pintura.png)

[Antes e depois do alinhamento](alinhamento.png) · [Vistas e inspeção das gotas](luna-vistas.jpg)

O estudo abre em 3D. Use Rosto e Perfil para conferir a inclinação. Arraste para girar, use a roda para aproximar e escolha um ângulo para recentralizar. Prancha 2D mantém a pintura original e a construção em linhas.

- `alinhar.mjs` nivela os centros das pálpebras e compara a inclinação entre sobrancelha e queixo com o perfil estimado de Loomis. A correção inicial de 19,2° é ajustada localmente nas têmporas, pálpebras e mandíbula. Ela ocorre antes das gotas e das guias 3D. Os dados brutos ficam intactos. Na comparação, a coluna esquerda mostra a captura anterior e a direita mostra a correção.
- `silhueta.mjs`, `extremos.mjs` e `coque.mjs` traçam o corpo, as extremidades e o cabelo em XYZ. Os pigmentos frontais vêm da pintura da Luna. Os volumes laterais, as costas e as regiões ocultas foram estimados. A escala convencionada é 1,70 m para 1.380 px.
- `luna3d.mjs` reúne os depósitos coloridos e as peças dos olhos e do interior da boca. Gotas mostra uma em cada 17 amostras. O estudo é estático, com junções por sobreposição e sem rig. Os controles da experiência corporal anterior não estão ativos.
- `guias3d.mjs` desenha os eixos, os terços e as articulações no espaço. `loomis.mjs` mantém as marcações manuais em 2D.

Na raiz do projeto, execute `node experiments/landmarker-bruto/montar.mjs` para atualizar o HTML offline e `node experiments/landmarker-bruto/checar-luna.mjs` para testar o visualizador no Chromium.

## Histórico do teste 3D com Sora · suspenso

O teste anterior ficou separado em `montar-estudo-anterior.mjs`. Os arquivos de inspeção 3D abaixo pertencem a essa etapa.

## Corpo e cabeça adaptáveis

[Prévia do editor](corpo.png). **Corpo** enquadra a personagem vestida. **Cabeça** aproxima a junção com o pescoço. **Máscara** isola a captura original com ou sem pintura. Os oito controles ficam em memória por personagem até recarregar. Restaurar afeta apenas a seleção atual.

### Pintura espacial

**Sora** abre o estudo Índigo em repouso. O editor incorpora os 840.608 registros XYZ, RGB e espaçamento de `../sora-manequim/pigment.bin`. O leitor, os traços do rosto, as íris, os pincéis de roupa e cabelo e o passe de contorno vêm dos módulos originais de Sora e Maya. As folhas JPG são amostradas para obter pigmentos da roupa e do cabelo. Não há imagem projetada sobre o corpo.

**Ver gotas** mostra [uma amostra de 1 em 13 depósitos](gotas.png), com diâmetro reduzido e sem contorno. Desative para recuperar a densidade completa. O contador considera a pele disponível após ocultar os pontos cobertos pela roupa. Os detalhes faciais, mãos, pés, cabelo e roupa conservam os triângulos coloridos da receita Índigo. **Wireframe** marca as peças trianguladas e a guia da máscara adaptada.

**Luna e Ana** compartilham a base corporal, roupa e penteado da Sora. A máscara e os 36 segmentos da junção craniana guiam novas pinceladas em `gotas.mjs`. Cada passada interpola a posição no espaço, recolhe o pigmento em repouso e registra o diâmetro. Os olhos e o interior da boca são peças independentes. A largura relativa do rosto orienta a constituição inicial. É uma escolha artística. A captura facial não fornece medidas reais do corpo.

**Máscara** abre o diagnóstico anterior do Landmarker, inclusive para Sora. Em **Corpo** e **Cabeça**, a Sora usa seu rosto original. **Cabelo** alterna a visibilidade das mechas.

Os controles partem sempre do repouso. Proporção jovem reduz a estatura corporal dentro da estilização adulta. Roupa e gotas acompanham os mesmos ajustes. O editor é um estudo sem rig. As peças sobrepostas podem se cruzar em ajustes extremos. Os OBJ abaixo contêm apenas a captura facial.

## Dados da máscara

[Comparação em 3D](prancha.png) · [Bordas sobre a referência](bordas.png) · [Coordenadas e triângulos](dados.json)

O teste usa as referências sem cabelo. Os recortes de Sora e Ana foram definidos à mão em medir.py. Luna usa as imagens inteiras. Cada vista passa separadamente pelo detector em modo imagem, com limiar de detecção 0,3. Nenhum ponto recebeu ajuste manual, DoG ou pintura.

As três frentes retornaram 478 pontos. A triangulação padrão do MediaPipe liga 468 deles em 852 triângulos. As bordas abertas têm 36 vértices no contorno externo, 16 em cada olho e 20 na abertura da boca. Os dez pontos das íris ficam separados. Em bordas.png, o ciano marca as bordas e o rosa indica os centros estimados das íris.

| Referência | Frente | Perfil independente |
| --- | --- | --- |
| [Sora](Sora.obj) | A borda inferior corta as íris. A boca fica abaixo do traço. | Sem detecção neste recorte |
| [Luna](Luna.obj) | Centros próximos às pupilas. As aberturas deixam parte dos olhos de fora. | 478 pontos. O olho oculto é projetado junto ao nariz e a borda do rosto cruza o olho visível. |
| [Ana](Ana.obj) | A linha da boca acompanha a divisão dos lábios. Os cantos externos dos olhos ficam curtos. | Sem detecção neste recorte |

Os giros de 40° e 90° usam apenas a frente, com câmera ortográfica e enquadramento próprio por personagem. A última coluna mostra a referência lateral independente. O giro de 40° ainda precisa de comparação com uma referência em ¾.

O JSON guarda os pontos normalizados de cada recorte e as caixas em pixels (esquerda, topo, direita, base). Nos OBJ frontais, X = (x − 0,5) × largura, Y = (0,5 − y) × altura e Z = −z × largura. A profundidade é relativa e a escala depende da imagem. Alguns leitores de OBJ ignoram os pontos isolados das íris. Consulte a [convenção do MediaPipe](https://mediapipe.readthedocs.io/en/latest/solutions/face_mesh.html).

## Reprodução

Execute na raiz de space-painted-3d com o ambiente local de MediaPipe e Chromium. SPATIAL_FACE_MODEL permite indicar outro arquivo de modelo e CHROMIUM permite indicar o executável. Para refazer apenas as pranchas com os dados salvos, execute só o segundo comando.

```sh
../"teste com landmaker"/.venv_mp/bin/python -B experiments/landmarker-bruto/medir.py
node experiments/landmarker-bruto/conferir.mjs
```

Para reproduzir exclusivamente o estudo anterior, execute `node experiments/landmarker-bruto/montar-estudo-anterior.mjs`.

## Pintura livre sobre a captura

[Prévia da Luna](pintura.png). O visualizador começa com o corpo inteiro pintado. Para isolar o rosto, escolha **Máscara**. **Ver bruto** retira os materiais e as superfícies dos olhos e da boca. **Wireframe** mostra a triangulação facial original em ambos os modos.

O estudo usa os 468 vértices conectados de cada frente sem deslocá-los. A cor é gerada em coordenadas locais em acabamento.mjs e segue os índices dos marcos da própria face. A suavização afeta as normais de iluminação. As superfícies dos olhos em eyes.mjs encontram as bordas das pálpebras. Uma faixa escura ocupa a abertura dos lábios. As peças são independentes e a máscara permanece aberta no contorno. A paleta e as íris jade são escolhas artísticas comuns às três personagens. As pranchas PNG ficam na seção de comparação.

Os OBJ continuam brutos. Para testar as trocas e gerar a prévia com Chromium, rode `node experiments/landmarker-bruto/revisar.mjs` após montar o HTML.
