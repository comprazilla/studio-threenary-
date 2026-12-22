# Continuar a Luna sem voltar a zero

## Instrução de partida

A tarefa foi recuperar a identidade da Luna no **corpo da própria Luna**, não produzir uma personagem nova nem copiar o corpo da Sora. Usa `01-insumos/viewer.html` como entrada reproduzível e `03-entrega/Luna-manequim-e-roupa.html` como referência do resultado. Em mudanças de rosto, trava o corpo, o coque, a roupa e a câmera para o A/B. Para um personagem realmente novo, reutiliza o **método**, não essa malha ou esses números.

## Fluxo comprovado neste caso

| Etapa | Implementação | O que verificar |
|---|---|---|
| 01. Recuperar o rosto da arte | `preparar.py` extrai a pintura 2D-v2 do SVG no HTML. `transferir.py` usa a posição de origem (`metapos.json`) e marcos colocados manualmente na pintura (`mapa-marcos-luna.json`). Os alvos entram por uma deformação local XY de placa fina, com contornos preservados e profundidade Z mantida nesta etapa. Os pigmentos da frente são amostrados nos depósitos da superfície. | Olhos, nariz, boca e queixo na mesma posição percebida na arte. Sem mudar o corpo: na primeira comparação renderizada, a área conferida abaixo do pescoço ficou idêntica. Não é uma foto plana atravessada sobre a cabeça. Ainda usa PNG como entrada de pigmento. |
| 02. Unificar as transições | `pintar.py` mede a distância à emenda da face e usa fundo cromático comum para têmporas, orelhas, crânio e pescoço. A imagem frontal perde peso perto da borda. | Em ¾, não deve aparecer a faixa clara da projeção junto ao cabelo nem um olho deslocado para a têmpora. |
| 03. Repintar o conjunto | `repintar.py` calcula pigmentos de cabelo, roupa, punhos, mãos, unhas e sapatos. Recolore sem trocar o volume; revê punho e antebraço para evitar troca brusca de cor. | É uma etapa intermediária. Ainda usa amostras do PNG no rosto e em partes da roupa. Não chamar este estágio de “sem PNG”. |
| 04. Remover o PNG | `pintura-procedural.py` elimina imagens embutidas e a leitura de pixels da referência. Os traços são pinceladas calculadas a partir das curvas do rosto, compostas sobre uma base comum de pele. Os olhos têm superfícies próprias com íris procedurais; os lábios ganham relevo e pigmento. Tecido, debrum e volumes da pele são pintados por posição. | Frontais e perfis devem renderizar mesmo offline, sem imagem no HTML. Ver no close como pálpebra, íris, lábios e queixo permanecem no lugar. |
| 05. Dar função ao rosto | `animar.py` amarra gotas à deformação das pálpebras e dos lábios. As superfícies dos olhos fecham com a pálpebra, as íris mudam de posição sem deslocar a cabeça e a cavidade da boca acompanha os lábios. | Pisca junto e separado, olhar em X/Y, abertura, vogais e articulação em ¾/perfil. A demonstração não tem áudio nem é sincronização automática de fala. |
| 06. Separar as camadas | `separar.py` identifica os pontos de pele, blusa, calça e sapatos a partir das classes existentes. Cria a base de prova e uma camada de roupa original com os pigmentos preservados. A cópia de trabalho compartilha as posições, mas tem seu próprio conjunto de cores. Pequenas mudanças de cor não refazem a pessoa. | Alterar a blusa não muda a calça, os sapatos ou a cópia original. **Usar cores originais** restaura os pigmentos. O backup PLY tem as três partes e não carrega a pele ou o rig. |

### Onde mexer

- **Marcos e desenho**: `transferir.py`, bloco de `pts(...)`. O mapa guardado documenta os pontos; o script carrega a lista editável. Conversão usada: `x_img = 508 + 76*x_local`, `y_img = 240 − 76*y_local`. Não reaplica isso a uma imagem nova sem alinhar as escalas e a pose.
- **Forma e pigmentos no HTML**: `Vc` (crânio, mandíbula e orelhas), `Hc` / `Gc` (preparo da face e superfícies dos olhos), `Wc` (gotas na superfície), `lunaPele` (mesma base de pele) e `nh` / `Zc` (corpo e extremidades). Os símbolos vêm do HTML empacotado; os scripts preservam essas fronteiras para cada alteração ficar verificável.
- **Expressões**: `lunaWeights`, `lunaInterior`, `lunaVowels` e `poseLuna`. Começa testando a pose neutra antes de mover as partes.
- **Roupa**: `lunaBuildLayers`, `lunaRepaint`, `lunaOriginalPLY`. O PLY exportado é uma nuvem de pontos em metros com `piece=1` blusa, `2` calça, `3` sapatos. Não é GLB nem malha triangulada. Os pontos cobertos da base de prova são inferidos a partir do volume existente: não são um scan do corpo sob a roupa.

## Reproduzir

Testado com Python 3.12. Node é opcional e, se estiver no PATH, também valida a sintaxe dos scripts JS gerados.

```sh
python -m pip install -r 02-processo/requisitos.txt
python 02-processo/reproduzir.py
```

Isso gera seis HTMLs numerados em `reproduzido/` e confere que o último é igual ao entregue. Também verifica que as três saídas finais não contêm PNG e que o backup tem **811.910 pontos** com as três peças. As imagens intermediárias geradas pelo alinhamento ficam em uma pasta temporária. Para conferir o visual de verdade, abre a saída 06 e checa **frente, ¾, perfil e costas**, faz a Luna piscar, abre e fecha a boca e alterna as camadas. A versão entregue foi testada dessa forma, inclusive alterando uma cor sem mexer na original e baixando o PLY pelo HTML.

## Não repetir o desvio

- Não usar a malha bruta do Landmarker como resposta artística. Ele localiza; a imagem decide onde termina a pálpebra, onde começa a boca e como sobe o contorno sob o queixo.
- Não confundir silhueta, luz e geometria. Ver o modelo sem pintura e depois pintado. Se a mandíbula desce onde a referência sobe, corrige o contorno em vez de esconder com sombra.
- O perfil, a nuca e as regiões por baixo da roupa não foram medidos por um scan completo. Havendo referência lateral real, compara na mesma escala e valida a linha do queixo ao pescoço antes de aplicar mais volume. Não faz duas placas atravessadas parecerem uma cabeça.
- DoG pode ajudar a ler contornos e cílios; **não foi o que destravou esta versão**. Aqui, o que mudou a semelhança foi retornar à arte certa e encaixá-la no volume certo, sem jogar fora a anatomia que já existia.
- Para considerar outra personagem pronta, usa a Sora como piso, não como base para clonar. Se o novo caso piora em ¾, no perfil ou na articulação, volta à primeira etapa em que a comparação saiu do trilho.
