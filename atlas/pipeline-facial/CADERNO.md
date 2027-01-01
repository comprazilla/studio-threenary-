Para decidir a técnica leia [ESCOLHA.md](ESCOLHA.md). Os parâmetros das seções 2 e 3 são exclusivos de anéis.

# Caderno de construção · identidade antes do acabamento

## 1. Ler a imagem sem herdar a última cabeça

Descreva cinco traços que precisariam continuar reconhecíveis em uma escultura sem cor. No Cinza, a testa cresce acima das órbitas, o olho é pequeno dentro de uma sombra profunda, a narina sobe em diagonal, a maçã forma uma quina sobre uma bochecha vazada e a boca atravessa um maxilar largo. Essas decisões pertencem a essa referência.

Registre de onde veio cada medida. Separe o que está visível, o que outra vista confirma e o que foi inferido. Se houver só a frente, estime duas profundidades possíveis no perfil da ponte, da ponta, dos lábios, do queixo e do occipital. Verifique qual hipótese sustenta a imagem de três quartos. Não use o perfil anterior para decidir às cegas.

### Coordenadas comuns

- Retifique a rotação da vista com a linha das íris. Use uma única escala para os dois eixos. Em uma prancha, considere só o retrato em análise.
- Escolha o eixo X₀ da linha média e o Y₀ do topo sem cabelo. Com altura H entre topo e queixo em pixels, escolha s para manter o rosto dentro da área de pintura. Uma partida prática é s = mínimo de 520/H e 184/semilargura máxima sem orelhas.
- Use x = (X − X₀) × s e y = 64 + (Y − Y₀) × s. Z cresce para o observador. Registre a conversão em origem. Para o Cinza foi mantida a escala original com x = X − 1333 e y = Y.
- O motor espelha a metade à direita da tela. Compare os dois lados antes de escolher os pontos. Registre assimetrias de cor no pigmento.js. Assimetrias estruturais grandes, focinhos com aberturas e perfis com saliências sobrepostas pedem outro mapeamento ou outra topologia.
- A região frontal usa U = 198 + x. A orelha usa 295 + |x|. A nuca usa 770 − 0,79z. V utiliza y invertido. Esses valores são divididos por 1024. Inspecione se as regiões pintadas se cruzam, em especial com orelhas grandes. Ajuste as ilhas e os pincéis juntos se preciso.

## 2. Ficha mínima para rodar o assistente

Preencha os campos desta lista no DNA.json de uma pasta nova. O exemplo exemplos/Leitura/DNA.json mostra o formato preenchido. O comando rodar completa os campos técnicos vazios da seção 3. Não copie o arquivo do exemplo para criar outra identidade.

| Campo | Como preencher |
|---|---|
| nome, origem, inferido | Identificador simples, texto com fonte e escala, lista de regiões e hipóteses. |
| frente.iris | [x, y, raio]. Estime o círculo inteiro mesmo com a borda superior oculta. |
| frente.olho | Pares [x,y] desde o canto interno pela pálpebra superior até o externo, voltando pela inferior. Marque os dois lados da vertical da íris. Exclua delineador e sombra. |
| frente.narina | Polígono de uma abertura escura. Observe a direção, a largura da asa e o intervalo entre as aberturas. |
| frente.boca, centro, inferior | Três linhas do eixo até o mesmo canto, respectivamente borda superior, contato entre os lábios e borda inferior. A meia largura vem de centro. |
| frente.orelha | Contorno 2D do pavilhão usado na pintura. Desenhe também o relevo 3D na seção seguinte. |
| cores | pele, luz, sombra, boca, iris, esclera em hexadecimal de seis dígitos com #. Para obter uma cor vazia, adicione em amostras o nome e [X,Y] na imagem original. O assistente usa a mediana de 3 × 3 pixels. |
| pintura | Lista opcional de pinceladas bilaterais [cor, lista de pontos, opacidade, inclinação, número de traços]. Use polígonos com pelo menos três pontos. |
| barba | false por padrão. true exige um módulo local que exporta barba(D) e retorna um objeto Three.js em coordenadas do pivô. |

### Volumes em profundidade

Todos os campos abaixo ficam em profundidade. Desenhe as seções de cima para baixo. Um plano que muda a silhueta, projeta sombra ou precisa se mover merece geometria. Uma mudança de pigmento dentro de um plano pode ficar no material.

| Campo | Estrutura e decisão |
|---|---|
| aneis | Cada linha contém [y, meia largura, z central, z lateral, z posterior]. Comece com [y do topo, 0, z do topo, z do topo, z do topo]. Termine na face inferior do queixo, ainda com largura positiva. Y crescente. |
| perfil | Pares [y, z da face sob o nariz] delimitam sua extensão. A diferença até o z central dos anéis projeta o dorso. Fora desse intervalo o anel define a face sozinho. |
| largura | Pares [y, raio horizontal do dorso]. Use medidas distintas na raiz, na ponta e na base. Não inclua toda a sombra lateral nessa largura. |
| pinceladas | [x, y, raio x, raio y, deslocamento z]. Valores positivos levantam, negativos escavam. Desenhe a arcada, a cavidade orbital, a pálpebra, o malar, a depressão da bochecha, o sulco e o queixo de acordo com esta arte. |
| nuca | [y de início, limite posterior em z, expoente de transição]. Compare a curva atrás da orelha com o espaço necessário para o pescoço. |
| mandibula | [y de início da elevação posterior, intensidade, y de início da queda lateral, extensão vertical, queda]. Para uma seção de ângulo a, a elevação vale max(0,y−início) × intensidade × (1−cos a)/2. A queda lateral vale max(0,y−início da queda) × queda × sen a/extensão. |
| pescoco | Pelo menos três linhas [y frontal, raio x, z frontal, z posterior, elevação]. A primeira dobra sob o queixo, a seguinte encontra a garganta e as demais descem até y=780. O dorso sobe duas vezes a elevação. Confira seções em perfil para evitar que atravessem a mandíbula. |
| orelha.linhas | [primeiro, último] índices de anéis da raiz da orelha, contando a primeira linha abaixo do topo como 0. |
| orelha.borda | [estação, x, y, z] com estações de 0 a 36. Siga da raiz superior pela ponta, hélice, lóbulo e trago. Repita em 36 as coordenadas da estação 0. O motor redistribui a borda pelo perímetro da abertura. |
| orelha.centro | [x,y,z] da concha. O centro precisa ficar dentro da borda observada de frente. |

**Distribuição dos polígonos.** Use anéis mais próximos nas alturas da arcada, pálpebras, narinas, junção dos lábios e queixo. Deixe intervalos maiores nas áreas tranquilas. Um raio de pincel menor que o espaçamento entre amostras pode desaparecer. Insira uma seção no pico antes de aumentar o deslocamento. Se adicionar um anel acima da orelha, recalcule os índices da raiz. A resolução transversal deste motor é de 68 pontos antes de um refinamento Loop. Altere o algoritmo de amostragem para geometrias que exijam outra distribuição.

## 3. Ler e ajustar a proposta

Use assistir para inspecionar ou rodar para gerar. Os números propostos são pontos de partida. Como conferência, no Cinza o vão na vertical da íris mede 14,28 unidades, o desnível dos cantos é 6, a largura ocular é 54 e o diâmetro da íris é 24. Uma íris parcialmente escondida pode ter diâmetro maior do que o vão. Não abra o olho para caber o círculo.

| Ajuste | Valores em ordem |
|---|---|
| expoentes | distribuição angular, potência frontal, potência da seção nasal |
| sulco | y inicial, y final, profundidade, x de referência, inclinação, y de referência, raio x, centro y, raio y |
| labios | y inicial, meia largura, lista de [relevo, y, inclinação, raio vertical] |
| orelha.dobras | pares [escala ao redor do centro, avanço z] da borda para dentro |
| acabamento.mascara | limiar de z e distância de transição da máscara frontal |
| acabamento.orbita | centro x, centro y, raio x, raio y, inclinação, avanço central, relevo da borda e profundidade da dobra |
| acabamento.narina | x, inclinação, y de referência, raio x, centro y, raio y, profundidade |
| acabamento.boca | y de contato, curvatura quadrática, raio y, meia largura, profundidade |
| acabamento.queixo | centro x, raio x, centro y, raio y, deslocamento lateral |
| acabamento.suavizar | início y, transição y, limite z, transição z, fim y, transição final, iterações na junção cervical |
| rig, na raiz | y do pivô, início da influência cervical, variação por z positivo, fim, metros por unidade. O assistente estima 21 cm do topo ao queixo. Substitua pela escala do corpo real. |
| sombra, na raiz | intensidade, início y, variação por z positivo, fim y para escurecimento cervical |

Ao mover uma feição altere também as pinceladas associadas, os anéis de suporte e as linhas pintadas. Um módulo artístico pode conter coordenadas próprias. O assistente não ajusta código autoral automaticamente.

## 4. Passagem de arte

1. Abra FrontalArgila, Argila, Planos e Nuca. Cubra as orelhas na comparação com outro rosto. Verifique a relação testa–olhos, o avanço nasal, a distância entre nariz e lábio, o ângulo mandibular e o espaço atrás da cabeça.
2. No modo Pintura, confira a leitura a uma distância de retrato. Comece pelas massas de luz, sombra e luz refletida. Oriente as marcas menores segundo os planos. Vire a luz para detectar uma sombra pintada que contradiz o relevo. Inspecione a têmpora em três quartos.
3. Para pintar por região, use motor/pigmento.js como interface. A função pintar recebe c, o contexto Canvas, R, os marcos, col, a paleta, e os pincéis brush, poly, dot, line e glaze. brush aplica uma mancha recortada com traços direcionais. glaze espalha cor com transição suave. Proteja o branco do olho com recorte antes de pintar a íris. Use save e restore ao espelhar. Nunca sobreponha uma foto inteira para compensar planos ausentes.
4. Adicione acessórios só depois da leitura sem eles. Na barba, amostre cada raiz com três pesos não negativos de soma 1, use direção e comprimento por região e confira se a implantação acompanha o osso da cabeça.
5. Em movimento sem gola, procure degrau, pinçamento ou mudança brusca de cor. Reabra o GLB. Compare os dois perfis e a frente com as mesmas câmera e escala. O teste automático cobre duas poses, não todos os extremos.

## 5. Diagnóstico rápido

| Sintoma | Verificação e correção |
|---|---|
| Parece a personagem anterior | Remova cor e acessórios. Compare larguras em várias alturas e profundidade do nariz. Revise os números medidos, sem inventar diferenças para passar no teste. |
| Olho saltado ou arregalado | Meça o vão sobre a íris, a inclinação e o recuo da órbita separadamente. Ajuste a cavidade antes do avanço central. |
| Mancha preta ao lado do nariz | Confira o sulco em argila, o recorte da narina e a orientação UV. Remova sombra duplicada. |
| Perfil genérico | Refaça os z centrais e posteriores em testa, nariz, lábios, queixo e nuca. Registre que é inferência. |
| Orelha atravessa o rosto | Confira a ordem da borda e reduza o recuo das dobras antes de mexer na face. |
| Linha cervical | Inspecione arestas, normais, pesos, UV e sombra separadamente. Teste sem barba com luz invertida. |
| Silhueta correta, identidade errada | Alinhe topo e queixo com escala uniforme. Revise a relação entre marcos internos. A largura do crânio sozinha pouco diz sobre a expressão. |
