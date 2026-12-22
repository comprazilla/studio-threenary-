# Pipeline para outro modelo: personagem pintado em 3D no Blender

**Como usar:** anexa este Markdown e o último `.blend` ao modelo que tem acesso ao teu Blender. Para retomar a Luna, manda `retrato-iris-concavas-olhar.blend`. Se o modelo for começar do zero, manda as duas referências (frente e perfil). Vídeo é opcional: use frames como referência, não como textura final. Não é preciso mandar o HTML, o repositório do Studio nem o histórico da conversa.

## Instruções ao modelo executor

Execute no Blender e entregue um arquivo editável. Priorize a aparência da pintura. A malha sustenta o desenho, não substitui o desenho. Não volte a esculpir o busto todo, não faça nuvem de gotas, não faça cartão plano que gira com a câmera e não recomece etapas já concluídas. Use Python do Blender quando isso economizar trabalho, mas confira o resultado no render. A automação não decide se o personagem ficou parecido.

Se o pedido for só retomar ou corrigir uma parte, faça apenas essa parte e seus testes. Preserve as decisões aprovadas, os controles e as texturas. Escreva a saída com outro nome, sem sobrescrever a entrada.

**Mapa da cena atual da Luna:** a malha base é `Retrato · superfície única com tinta`. As coleções `04 · Olhos e pálpebras locais` e `05 · Lábios e cavidade` guardam as peças móveis. O objeto `Controle de rosto · piscar e abrir boca` reúne as propriedades. Antes de trocar uma peça, confira suas chaves de forma, drivers e material: mudar a textura não exige apagar a geometria ou a animação.

## 0. Identificar de onde partir

- **`.blend` final com olhos e boca:** abra, confirme que as texturas estão embutidas e teste `piscar`, `abrir_boca`, `segue_camera` e `olhar_lado`. Vá direto à correção solicitada.
- **`.blend` com cabeça já pintada, mas sem movimento:** não refaça as UVs ou a pintura se funcionarem nas vistas. Pule para a etapa 4.
- **`.blend` com a pintura plana de frente e de perfil:** reaproveite as camadas e comece na etapa 2.
- **Só imagens ou vídeo:** comece na etapa 1. Do vídeo, escolha frames nítidos da mesma expressão e com pouca perspectiva; dê preferência à frente, ao perfil e a uma terceira vista de conferência. Se só houver uma vista, reconstrua a outra como interpretação e sinalize isso; não chame de captura fiel.

Antes da primeira alteração, renderize a versão existente de frente, em três quartos e de perfil. Guarde esses quadros com a câmera e a escala registradas: são o controle do antes/depois.

## 1. Usar as imagens de fundo e pintar por cima

1. Importe frente e perfil como imagens-guia em coleções separadas. Use câmeras ortográficas. Ponha as referências na mesma escala e registre topo do crânio, queixo, altura dos olhos, ponta do nariz, boca e base do pescoço. Se dois marcos não coincidirem, escolha quais preservar e anote a diferença. Não force uma deformação global para acertar tudo.
2. Na vista de cada guia, desenhe por cima usando curvas Bézier preenchidas ou camadas de pintura editáveis: silhueta, cor-base, sombras, luz, sobrancelhas, pálpebras/cílios, íris, lábios e linhas do rosto. Na Luna, o desenho editável inicial foi feito com Béziers, não com Grease Pencil. 
3. Desligue os guias e renderize a arte limpa. A arte precisa funcionar sozinha: olho e boca no lugar, sem copiar o fundo e sem esconder erros de silhueta com detalhes.

**Saída:** pintura frontal e lateral isoladas, com guias desligáveis e marcos registrados. Não avance se a aparência já estiver errada no 2D.

## 2. Construir um suporte 3D mínimo

1. Trabalhe com a mesma origem e altura das duas vistas. Para uma base nova, faça seções horizontais: tire a largura da silhueta frontal e a profundidade dos contornos dianteiro e traseiro do perfil. Interpole suavemente entre seções. Use mais resolução onde a forma muda rápido, como nariz, queixo e encontro com o pescoço. Feche a superfície e confira as normais.
2. Valide o volume alternando frente, perfil e três quartos com as câmeras registradas. Corrija a forma antes de adicionar olhos ou lábios móveis. Não tente reproduzir sombras da pintura subindo e baixando a malha.
3. Se a cabeça parecer alongada como no primeiro giro da Luna, ajuste só a parte alta com uma transição gradual a partir da testa. Trave os vértices abaixo da faixa de ajuste e compare o perfil antes/depois no mesmo enquadramento. Não escale a cabeça inteira: isso arrasta olhos e boca.

**Saída:** malha contínua de cabeça e pescoço que segue os contornos. Nuca e lado não visto entram como interpretação, não como informação extraída da imagem.

## 3. Fazer a pintura virar uma textura do objeto

1. Abra UVs estáveis; envie as duas pinturas para a mesma textura UV. Projete cada pintura com a sua câmera registrada, só nas faces visíveis e compatíveis com aquela vista. Use a pintura frontal para os traços do rosto e a lateral para o contorno, a orelha e as zonas laterais.
2. Misture onde as duas projeções se encontram. Use pesos suaves por orientação da superfície e visibilidade; retoque à mão onde houver sobrancelha duplicada, risco na têmpora ou manchas de transição. Complete as áreas sem cobertura com a mesma paleta. Não troque a textura com base na posição da câmera de render.
3. Empacote os mapas no `.blend`. Use um material de pigmento sem brilho forte (no teste, a cor foi apresentada com material de emissão para não repintar as sombras com a iluminação). Gire a câmera em volta do busto. A cor deve ficar no mesmo ponto da malha, inclusive em três quartos e na nuca.

**Saída:** um busto pintado que se sustenta em giro. Preserve uma cópia desta versão antes de remover qualquer traço da textura para mexer no rosto.

## 4. Dar movimento só às partes necessárias

**Olhos e piscada.** Use os cantos dos olhos já pintados para delimitar a abertura. Encaixe uma pequena superfície curva no vão e use a mesma pintura no repouso. Modele as duas pálpebras como faixas seguindo os contornos; interpole suas bordas até uma linha comum de fechamento. Faça a linha dos cílios acompanhar a borda móvel. Separe a tinta que precisa se mover da pele estática na área afetada. Recolha a superfície do olho atrás das pálpebras quando fechar, se houver interseção. Controle com `piscar`, de 0 a 1.

**Boca.** Demarque a linha pintada entre os lábios. Faça superfícies pequenas para lábio superior e inferior; anime as bordas internas sem mover os cantos mais do que o necessário. Recue apenas a região sob a abertura para que a malha da cara não tampe a boca. Coloque a cavidade escura e, se for útil, uma faixa discreta de dentes atrás do lábio superior. Use `abrir_boca`, de 0 a 1.

**Regra:** ao separar alguma pintura da pele, limpe apenas a área que aquela peça cobre e preserve uma cópia da textura anterior. Teste olhos abertos/fechados e boca fechada/aberta de frente e a três quartos. O repouso deve se parecer com o desenho aprovado.

## 5. Esculpir a íris côncava e fazer o olhar acompanhar

1. Separe três elementos: branco do olho, pigmento da íris com transparência própria e máscara fixa da abertura. Preencha no branco só onde estava a íris. Preserve a cor azul, a pupila e os brilhos da pintura; complete com a mesma paleta a parte da íris antes escondida sob o cílio.
2. Crie uma depressão rasa **na área da íris**, não um furo, nem uma bolha no globo todo. Diminua o relevo perto das pálpebras para não atravessar a pele. Use um mapa UV próprio para a íris, de modo que a textura se desloque atrás da máscara. Não mova o branco nem os cílios com ela.
3. Faça o relevo acompanhar o pigmento. Uma implementação no Blender é criar chaves de forma para posições esquerda/centro/direita e intermediárias. Use o mesmo valor de desvio nos drivers da textura e da geometria, interpolando entre as chaves vizinhas.
4. Calcule o desvio a partir da posição da câmera **no espaço local da cabeça**. Num busto que olha para `-Y`, o ângulo horizontal é `atan2(x, -y)`; confira o sinal em cada lado. Limite o desvio antes que o olhar force o canto do olho. Na Luna, a calibração foi de até 28 px na referência de 1600 px, com a câmera testada a ±32°. Não copie esses números para outro rosto sem recalibrar. Mantenha `segue_camera` (0 desliga, 1 liga) e `olhar_lado` (correção manual de -1 a 1) separados da piscada. O acompanhamento é da câmera da cena, não do giro livre da viewport.
5. Faça um A/B: em cada lado de três quartos, renderize **a mesma câmera** com o acompanhamento desligado e ligado. Deve mudar a direção das pupilas, não o contorno das pálpebras nem a pose da cabeça. Repita a piscada; não pode sobrar pupila visível com o olho fechado.

**Importante:** a concavidade dá profundidade; o acompanhamento vem do controle. Não prometa olhar para o observador numa volta de 360°. O limite natural do olhar faz parte do resultado.

## 6. Conferir e entregar

- Abra de novo o `.blend` salvo e confirme que as texturas funcionam sem os arquivos originais ao lado. Teste os controles separadamente. Na versão atual da Luna, os quadros 1, 31, 64 e 98 mostram frente, um lado, o outro lado e piscada. Se refizer a timeline, informe os novos quadros.
- Entregue o `.blend` editável e uma prova visual: frente, três quartos para os dois lados, perfil, piscada e boca aberta se ela foi alterada. Para mudança de olhar, entregue o A/B com enquadramento constante e, se puder renderizar, um giro curto.
- Registre em poucas linhas o que mudou, o que foi reaproveitado e o que não foi verificado. Se não puder abrir o Blender, não diga que executou ou renderizou. Identifique o bloqueio e preserve a última etapa utilizável.

**Escopo deste pipeline:** busto pintado, não personagem de corpo inteiro, rig de produção, captura automática de vídeo ou implementação no Studio.
