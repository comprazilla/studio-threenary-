# Atlas 03 · Corpo paramétrico

Use Corpo.html em um navegador com WebGL 2. Não há dependência de rede. As bases feminina e masculina usam a mesma ordem de vértices, nomes de ossos e parâmetros. Uma nova personagem pode ser descrita com um arquivo JSON de poucas linhas. Mudar de base mantém os ajustes. Restaurar recupera o padrão da base atual.

## Fluxo para agentes

1. Crie um JSON novo a partir de exemplos. Informe sexo, idade artística e altura em centímetros. Se a intenção for preservar a forma de uma personagem, parta do DNA completo dela. Em alterações locais, modifique só os campos pedidos.
2. Para exportar sem abrir a interface manualmente, instale Python 3, Playwright para Python e Chromium. A variável CHROMIUM pode apontar para o executável. Rode no diretório deste pacote.

```sh
python gerar.py exemplos/Feminina.json exemplos/Masculina.json -o saida
python gerar.py exemplos/Atleta.json --pose gesto.json -o teste
python verificar.py saida
```

A saída de cada entrada inclui DNA completo, captura e GLB em repouso. A pose é aplicada à captura. O nome do arquivo de entrada determina o nome de saída. Use pastas distintas para não sobrescrever versões.
3. Confira frente, perfil, costas e vista superior. Ative **Escala fixa** para comparar estaturas. Compare a dorsal antes e depois de elevar os braços, verifique ombro e axila em T e acima da cabeça, teste flexão dos dedos e observe se há interpenetrações. Salve o JSON e as vistas de revisão junto do GLB.
4. Para criar outra identidade use os controles do corpo antes de alterar a escultura. Rosto, cabelo, figurino e texturas finais são outras etapas. O crânio integra a superfície, portanto substituir uma cabeça sobrepondo outro objeto quebra o requisito de continuidade.

## Contrato de forma

```json
{"versao":1,"sexo":"F","idade":42,"altura":172,"arco":-24,"queda":8,"torax":14,"cintura":-10,"quadril":18,"volume":12}
```

| Campo | Interpretação |
|---|---|
| sexo | F ou M. Estaturas padrão 168 e 180 cm |
| idade | 4 a 90 anos. Guia artístico para relações cabeça/corpo, membros, tronco, pelve e postura. Não prevê altura nem anatomia clínica |
| altura | 70 a 225 cm. Escolha separadamente para cada idade |
| cabeca, pescoco | Escala da cabeça e espessura do pescoço |
| largura, arco, queda, postura | Largura dos ombros, projeção para frente, queda e inclinação do tronco. Arco negativo recua os ombros |
| torax, cintura, abdomen, volume | Caixa torácica, cintura, projeção abdominal e volume geral de tecidos |
| peito, separacao, nivel | Volume, afastamento e elevação peitoral. A influência cresce com a maturação do modelo |
| quadril, gluteos, elevacao | Largura da pelve, projeção e elevação dos glúteos |
| coxa, panturrilha, tornozelo, pe | Espessuras locais e tamanho do pé |
| braco, antebraco, punho, mao | Espessuras locais e tamanho da mão |

Os campos de forma, exceto idade, altura, sexo e versão, usam -100 a 100 com zero no centro. São intensidades artísticas, sem equivalência direta em centímetros. Evite combinar extremos sem conferir o resultado. A idade não é um simulador de envelhecimento facial. O traje é pintura sobre o corpo. Argila e malha revelam a superfície.

## API do navegador

```js
const dna = {...atlas.defaults('M'), idade: 64, altura: 173, queda: 16}
atlas.apply(dna, {abrir: 70})
atlas.setView(5)
atlas.skeleton(true)
atlas.pose({giro: 12, L: {abrir: 140, mao0: 30}, R: {pe0: 50}})
const dados = atlas.getDNA()
await atlas.saveGLB()
```

atlas.apply recebe um DNA absoluto e uma pose opcional. atlas.pose substitui a pose. L corresponde à esquerda anatômica e R à direita. Cada lado herda os campos globais. atlas.fields descreve os controles. Câmeras 0 a 7 seguem a ordem do seletor. atlas.surface aceita 0 para traje, 1 para argila e 2 para malha.

Use graus para abrir, frente, cotovelo, torcao, pulso, giro, flexao, olhar, perna, joelho, pe e apoio. Os nomes mao0 até mao4 vão do polegar ao mínimo e pe0 até pe4 do hálux ao mínimo. Use 0 a 100 nas mãos e -55 a 100 nos pés. dedos e artelhos controlam os grupos. O campo pe em pose indica rotação do tornozelo. Em DNA indica tamanho do pé.

## Geometria e rig

O campo de distância usa como ponto de partida o estudo Dante, com novas seções de tronco, pelve, braços e membros. Marching Cubes, solda central e simplificação produzem um corpo com 75.002 vértices e 150.000 triângulos. A malha tem um componente conectado, duas faces por aresta e característica de Euler 2. Os pesos, até quatro por vértice, são suavizados pela vizinhança da superfície. O modelo é triangular, sem retopologia manual de produção.

O arquivo GLB tem um SkinnedMesh, em metros, eixo Y para cima e frente em +Z. Há 79 ossos incluindo a raiz de transporte, 78 com influência direta. Os ossos acompanham a forma e recebem novas matrizes inversas de repouso. As falanges usam três ossos por dedo da mão e dois por dedo do pé. O rig é corporal com mandíbula de apoio, sem rig facial de expressão.

Os seis morph targets Lat_L, Lat_R, Shoulder_T_L, Shoulder_T_R, Shoulder_Up_L e Shoulder_Up_R são acionados pelo código de pose em body.js. Para outro motor, ligue seus pesos ao ângulo de abertura de cada braço. Use S(a,b,x) = smoothstep(a,b,x) em graus. Dorsal = S(15,129,x), T = S(0,75,x) × (1 − S(75,146,x)), elevação = S(75,146,x). O GLB inclui os alvos e o esqueleto. A lógica dos controles e as animações de teste pertencem ao visor. As poses usam cinemática direta. Não há colisões, IK, simulação muscular ou fixação dos pés no chão.

## Reconstrução

Para alterar a interface ou as fórmulas, use npm ci e node build.mjs. O rest.json inclui as coordenadas, índices, pesos e ossos. Para regenerá-lo desde a escultura, instale numpy, scipy e scikit-image. Execute em ordem python sculpt.py, node reduce.mjs, python bind.py e node build.mjs. Se mudar a escultura, revise os limites de região e os marcos do rig em bind.py e body.js.

python test.py cria capturas em /tmp. python controle.py exercita os intervalos dos controles e as falanges. python verificar.py modelos valida os arquivos exportados com NumPy e SciPy. Esses testes não garantem ausência de interseções em todas as combinações.

## Revisão 03.1 · Brasa

O seletor Brasa carrega o corpo de treino real a partir de brasa-origem.json, uma cópia do baked.json do estudo. O botão Original repõe a forma e preserva a pose de teste. Exemplo ajustado aplica exemplos/Brasa-Ajustada.json. Para comparar o perfil, mantenha a câmera Tórax · perfil ao alternar. Os três enquadramentos de tórax usam os índices 8, 9 e 10.

A base feminina agora combina três regiões de volume inspiradas nas seções da Brasa. Volume, afastamento e altura atuam sobre uma região contínua com influência reduzida no esterno e nas axilas. A base masculina mantém o perfil anterior.

Use atlas.apply({origem:'Brasa',sexo:'F',altura:174,idade:28}) ou python gerar.py exemplos/Brasa.json exemplos/Brasa-Ajustada.json. Os parâmetros da personagem são relativos à referência em repouso. Esta importação específica usa os marcos de importar.py para aplicar o deslocamento da base à topologia original. A posição neutra conserva os 38.742 vértices e as 77.492 faces. Quatro diagonais foram trocadas nas solas para eliminar faces colineares. O teste verificar.py compara coordenadas com a malha de origem. A característica de Euler da Brasa é -4, própria da malha recebida. A topologia é diferente da base comum.

A transferência usa os 79 ossos do Atlas, com ajuste de pivôs e pesos. A pintura adapta os pigmentos faciais e corporais do estudo em uma textura com o traje de treino redesenhado. A parte de trás usa uma aproximação. O penteado, os acessórios, a roupa de aventura, o shader de expressão e os clipes da versão original ficam no estudo de origem. Esta versão não carrega GLBs arbitrários.

Para reconstruir a importação, rode python importar.py e node build.mjs. O arquivo brasa.json já está incluído. Execute python testar_importacao.py para conferir os 26 controles. A prancha Comparacao.jpg usa as mesmas alterações nos dois corpos. Na esquerda, volume -68, afastamento -37 e altura +27. No centro, valores neutros. Na direita, volume +70, afastamento +36 e altura -30.

## Biblioteca de partes

Em Corpo.html, abra Identidades do Atlas. Cada opção combina uma cabeça, uma mão e um pé. Íris, Selene e Dália correspondem a FE1, FE2 e FE3. Raul, Ivo e Caio correspondem a MD1, MD2 e MD3. A seleção carrega o DNA individual correspondente e conserva a pose. Cabelo alterna o penteado. Use as câmeras Rosto, Mão e Pé. Os controles de rig aplicam rotação no pescoço, flexão nos punhos e tornozelos e controle individual dos dedos. O arquivo DNA registra kit de 0 a 5 e cabelo. A Brasa continua separada.

A superfície principal inclui rosto, pescoço, mãos e pés unidos por triângulos. Orelhas e cabelo ficam no osso Head. O rosto vem dos geradores originais de Atlas 02, com pintura neutra. As extremidades vêm dos GLBs do Atlas 01, simplificadas e espelhadas. O rig usa os eixos dos dedos como guias e substitui os morphs de flexão das peças. O método ainda pode produzir vincos e interseções em poses extremas. As seis combinações são pré-processadas. Não há seleção independente ou importação externa na interface.

O banco incorporado permite reconstruir com npm ci e node build.mjs. Para refazer o banco em Linux, instale numpy, scipy e fast-simplification. Coloque os doze GLBs originais em ../atlas/pecas. Execute node extrair.mjs, python juntar.py 0 1 2 3 4 5, python validar_partes.py, node biblioteca.mjs e node build.mjs. Para reproduzir as provas com Chromium e Playwright, execute python conferir_partes.py 0 1 2 3 4 5.

## Proporções por identidade

Cada opção do menu Identidades do Atlas carrega o perfil definido em partes/perfis.js. As medidas são escolhas artísticas editáveis. Restaurar volta ao perfil da personagem selecionada. Um duplo clique no nome do controle repõe só aquela medida. Para recuperar ajustes pessoais use DNA ↓ e DNA ↑.

O controle Comprimento das pernas desloca o quadril e redistribui a altura entre tronco, coxas e pernas. Comprimento do pescoço muda a distância entre cabeça e ombros. Ambos mantêm a estatura selecionada. Os sete anéis intermediários acompanham o crânio e as clavículas. O rig usa as novas posições de repouso.

Os arquivos em exemplos com os nomes dos personagens guardam os seis perfis. Para recriar as comparações, execute python perfis.py e bash pranchas_perfis.sh. As pranchas Importacoes.jpg e Movimento.jpg documentam o teste anterior à individualização dos corpos.

## Ateliê de roupa pintada · primeira versão da Brasa

Atelie.html abre a Brasa diretamente. Corpo.html oferece os mesmos controles ao selecionar Brasa. Treino e Exploradora carregam cortes iniciais. Ajuste barra, comprimento da blusa, largura das alças, formato e profundidade do decote. Original e Exemplo ajustado conservam o corte e a pose. Restaurar volta ao treino. O botão Ruivo alterna o cabelo.

O campo roupa do DNA guarda aventura, v e ruivo como booleanos e barra, blusa, alca e gola de 0 a 100. O GLB incorpora a pintura escolhida em repouso. Para continuar alterando os cortes no Atlas, salve o DNA.

A pintura usa dois materiais com coordenadas da malha de repouso da Brasa, um para a frente e outro para as costas. A textura acompanha os mesmos vértices que recebem pesos e corretivos, sem recálculo da pintura durante a pose. Alterar o corte redesenha os dois mapas. As pinceladas anatômicas vêm de pigmento.mjs e o cabelo usa a geometria de cabelo.mjs da Brasa adaptada em ruivo.js. A versão Exploradora usa uma releitura justa com cinto, braceletes e perneiras pintados. Não há peças soltas nem simulação de tecido. Esta modelagem de roupa é específica da Brasa. O teste python prova_roupa.py glb confere a exportação da Exploradora e gera as vistas de comparação.

## Ateliê atual · Tecido separado

Abra Atelie.html e clique em Pular. Compare os trajes com a mesma regulagem. Só roupa esconde o corpo e o cabelo. Folga ajusta a distância de repouso em milímetros. Ímã no busto controla a resistência ao deslizamento no peito. A barra tem mais liberdade e as alças e o cós são regiões de apoio. No DNA da Brasa as chaves são roupa.ima e roupa.folga.

O recorte em tecido.js usa a transparência das pinturas, interpola atributos na borda e cria Brasa_Tecido com pesos e corretivos do corpo. A base conserva um forro de treino. A resposta inercial usa molas amortecidas, deslocamento tangencial limitado, suavização entre vizinhos e afastamento na direção da normal. Recebe o movimento dos pontos da malha deformada pelo esqueleto. O simulador desconhece a fase do pulo. O indicador mede o maior deslizamento local nos vértices das regiões indicadas, sem contar a folga ou o deslocamento do corpo inteiro.

É uma aproximação para roupa justa. Não há colisão global, autocolisão ou simulação de peças largas. Em poses extremas pode haver interseções. O GLB exporta a roupa separada com rig em repouso. A dinâmica, os controles e o pulo são do HTML. As seis outras identidades continuam no sistema anterior.

Com o navegador Chromium e Playwright, python prova_tecido.py testa o corte, a pose e a exportação. bash filme.sh gera uma comparação dos dois trajes e teste-pulo.txt. Cada linha numérica contém grupo (0 treino, 1 exploradora), ímã em porcentagem, máximos de busto e barra em mm no ciclo de 135 passos de 1/60 segundo. O vídeo mostra a regulagem de 87%.

## Peças independentes · Brasa

Em Atelie.html selecione Exploradora. Tudo exibe o conjunto completo. Só corpo exibe a base com seu forro pintado. Para inspecionar a geometria sem pintura, combine Só corpo com Argila ou Malha. O botão Ruivo alterna o cabelo. Só roupa oculta corpo e cabelo. Os botões com marca de seleção alternam as peças individualmente. A coluna da direita isola uma única peça.

O traje Exploradora possui quatro malhas de tecido com recortes, pesos e simulações próprios. Brasa_Blusa inclui o detalhe do decote, Brasa_Calca inclui as perneiras, Brasa_Cinto inclui a fivela e Brasa_Braceletes reúne os dois lados. As peças compartilham os ossos da Brasa. O modo Treino usa duas malhas, top e shorts. Os modos de isolamento servem ao visor. O GLB exporta o conjunto em repouso e permite ocultar cada malha no programa de destino. O controle de ímã e a simulação continuam no HTML.

Execute python prova_pecas.py para testar os modos de visibilidade e conferir os nós do GLB. O arquivo atual é modelos/Brasa-Pecas.glb. As versões Brasa-Tecido e Brasa-Exploradora são estudos anteriores.

## Revisão do volume da Brasa

O ajuste de perfil é aplicado em body.js antes do cálculo das normais e do recorte das peças. Preserva os dados de origem em brasa.json. A forma padrão no visor já inclui o ajuste. A blusa em tecido.js faz uma transição suavizada na região central usando os vértices vizinhos, mantendo os mesmos pontos de fixação no corpo. A prancha Busto.jpg compara o top anterior, o top revisado e a Exploradora revisada. O GLB atualizado é modelos/Brasa-Pecas.glb.

## Definição independente do volume

Definição do busto ajusta a curvatura em torno do ponto anterior da Brasa. Em 0% recupera o perfil da versão anterior. Em 85% aplica o perfil revisado. O valor é salvo em definicao no DNA. Em Definicao.jpg, a coluna esquerda mostra a versão anterior e a direita a revisão, com estatura e volume iguais. O script testar_definicao.py confere a projeção máxima e conta os vértices a até 2 mm dela.

### OrFenn · teste de importação

[Female Base Model](https://sketchfab.com/3d-models/female-base-model-ef175d2fa49b466ba2f5c89e860c5242) de [OrFenn Schuller](https://sketchfab.com/orfenn-schuller), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original em female_base_model.glb. A adaptação em modelos/OrFenn.glb inclui escala de 1,74 m, solda por posição, subdivisão linear, rig Atlas com pesos estimados e traje Exploradora. Mantenha os créditos ao redistribuir.

OrFenn.html inicia no teste. No Atelie.html escolha OrFenn e use Só corpo para comparar com Brasa. Em Comparar-OrFenn.jpg a primeira linha é Brasa e a segunda é OrFenn, com a mesma câmera. A malha original tem órbitas abertas. Não há olhos, expressões nem validação individual dos dedos. O ajuste do molde de roupa e das articulações é específico desta base. Para reproduzir, rode python glb_base.py, node build.mjs e python prova_base.py com NumPy, SciPy, dependências npm, Playwright e Chromium.

### Brasa · reconstrução local do busto

Em Atelie.html, abra Tronco e ajuste Volume peitoral. A cada ajuste, a superfície é recalculada a partir da Brasa em repouso. O cálculo utiliza uma aproximação curva da caixa torácica, redistribui os vértices em largura e altura e redimensiona o relevo local em oito passos. A conectividade, os pesos e as coordenadas de roupa são mantidos. A calibração é específica da Brasa.

Execute `node validar_rebuild.cjs > medidas-brasa.txt` e depois `python cortes_brasa.py` para reproduzir a validação e o gráfico. As colunas registram volume, afastamento, altura peitoral, profundidade máxima em mm, menor razão de área em relação à neutra e contagem de normais geométricas com rotação de 90 graus ou mais. O teste cobre a região anterior do tronco adulto em repouso. Não mede colisões durante a animação. A prancha Rebuild-Brasa.jpg mostra o mínimo anterior, seguido por -100, -50, 0, +50 e +100 após a revisão.

### Acervo e ajuste por medidas

Em Atelie.html ou Corpo.html, selecione uma personagem em Comparar personagens. Original usa a superfície corporal do estudo com rig Atlas estimado. DNA carrega apenas valores sobre o manequim comum. Os dois botões voltam aos respectivos valores iniciais. Salve o DNA antes de trocar se precisar guardar uma edição. Para comparar, use Só corpo e Argila. A opção Feminina possui definição, volume, altura e afastamento e também as camadas de tecido. As opções do acervo feminino usam o molde comum com escala adaptada. O Dante usa o tecido de treino pintado.

As origens são Ametista X, Áurea IV, Lyra, Elara, Silva e Dante. O ajuste estima alturas assumindo uma unidade de desenho por milímetro. Medidas.csv lista as faixas e dimensões derivadas dos pontos em repouso. O erro médio é a média das diferenças absolutas de 22 medidas, excluindo a estatura usada como escala. Não é distância por vértice. Os valores de frente e costas são coordenadas Z. As alturas de gancho e dedos são distâncias verticais a partir do topo. A cabeça das elfas foi medida na faixa superior para evitar as orelhas. Os perfis não transferem rosto, orelhas, cabelo, pintura nem acessórios.

Extremidades.zip contém quatro recortes OBJ por personagem, Y para cima, em escala de referência de 1740 mm. L e R são os lados da personagem. Cada JSON guarda correspondência com o acervo, ossos, índices e pesos. Para voltar à escala do estudo, multiplique os vértices por altura em cm dividida por 174. As coordenadas source dos ossos seguem o Atlas em mm, Y descendente desde 1753. As bordas de conexão são abertas. A solda futura precisa compatibilizar os anéis do punho ou tornozelo e conferir os pesos em movimento.

Para regenerar o acervo a partir dos diretórios de estudos vizinhos, rode python acervo.py, python ajustar.py e node build.mjs. O arquivo acervo.json já contém os dados necessários para compilar sem os estudos vizinhos. Para reproduzir a prancha, rode python prova_acervo.py e python galeria.py. O teste de tronco usa a topologia revista de rest.json. Depois de refazer rest.json pelo bind, rode python retopologia.py. O script ajusta as diagonais de dois pares de triângulos da malha comum. A Ametista tem marcações de mão próprias. Os pesos e rotações finas dos dedos ainda são aproximações.

### Ametista modular • Atlas com cinco peças de origem

Ametista.html abre a montagem sem carregar os seis corpos de acervo. Atelie.html permite comparar também com a malha Ametista X inteira. Em ambos, DNA inicial e DNA refinado usam a mesma cabeça, as mesmas mãos e os mesmos pés. Ajuste regional controla quanto do refinamento aplicar em cada área. Os demais controles continuam editáveis. O GLB inclui o esqueleto e o traje de treino. A transferência cobre a geometria do manequim. Olhos, cabelo, expressão facial e a pintura da personagem não fazem parte dos cinco módulos.

O corpo comum parte do perfil de 22 medidas. refinar.py aplica guias manuais e ajusta duas camadas de funções radiais de suporte compacto contra o corpo da Ametista. Os 792 pontos de controle do campo pertencem ao DNA. As peças são referenciadas por modulos e precisam do catálogo incorporado ao visor. O ajuste depende do estudo original na preparação. O visor usa a malha padrão do Atlas, os recortes de origem e o mapa de ligação, sem precisar reconstruir as cinco peças pelo DNA.

modulos.py separa os anéis e gera uma faixa triangulada entre cada par com custo mínimo acumulado. Suaviza as transições e mistura pesos. A montagem contém 37.938 vértices do corpo e 11.763 vértices dos módulos. A origem e a escala das peças acompanham as junções conforme a forma muda. O gerador de ligações está calibrado para a Ametista X. Outras identidades exigem seus próprios planos de corte e mapa de ossos. A montagem atual não oferece troca arbitrária de peças em tempo real.

Para reproduzir a montagem com o diretório vizinho ametista10, rode python refinar.py, python modulos.py e node build.mjs. Para reconstruir só os visores, os JSON estão prontos. Para validar rode python prova_modular.py Ametista, python prova_modular.py Atelie, python prova_glb.py, python avaliar.py e python prancha_modular.py. O script modulos.py grava também o mapeamento temporário necessário aos testes. A sobreposição é a interseção dividida pela união das projeções binárias em repouso, em escala de 1 pixel por mm, com os cortes do corpo definidos em avaliar.py. É uma estimativa de silhueta e não avalia a qualidade da superfície interna nem a animação.
