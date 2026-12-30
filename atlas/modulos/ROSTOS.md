# Atlas 02 · Rostos

Rostos.html é o comparador autônomo para navegadores com WebGL 2. Atlas.html contém também as mãos e os pés. Selecione o grupo e alterne o cabelo na mesma câmera. Clique no número para isolar uma cabeça. Use o botão direito para deslocar, o esquerdo para girar e a roda para aproximar.

## Biblioteca

Na pasta cabecas há dois arquivos por identidade. O sufixo -base indica a cabeça sem penteado. Sobrancelhas e barba são parte da pintura. A versão completa inclui o grupo Cabelo. O GLB usa metros com escala local de 0,001 sobre as peças construídas em milímetros. Y é vertical e +Z aponta para a frente. A origem é o centro do crânio na altura dos olhos. Os modelos têm pescoço curto, sem encaixe automático no corpo. A geometria das orelhas, do pescoço e do cabelo é separada. Não há esqueleto, simulação capilar ou garantia de ausência de interseções.

A boca, os olhos, as sobrancelhas e os quatro estados de expressão usam pintura procedural 2D na superfície esculpida. Não há globos oculares móveis, cavidade oral ou blendshapes. Em argila e malha aparecem os volumes de base. O botão Baixar GLB grava o estado estático visível, incluindo as três cabeças se o comparador estiver aberto. A biblioteca foi exportada na pose neutra.

## Código e testes

Os seis designs são autorais. heads.js contém as medidas, a superfície por seções e o relevo facial. portrait.js desenha os traços sobre a textura da pele. hair.js constrói as mechas e a cobertura do crânio. Os perfis são interpretações estilizadas. O cabelo de Selene passa da borda inferior do pescoço.

Com Node.js, execute npm ci e node rostos.mjs. Para atualizar também o Atlas completo, na pasta do Atlas 01 execute node build.mjs e depois node integrar.mjs. Os testes usam Python, Playwright e Chromium em /usr/bin/chromium. Execute python prova.py 0000 1000 0100 1100 0001 1001 0102 1102 0111 1111 export. Os quatro primeiros dígitos são os índices de grupo, ausência de cabelo, material e enquadramento. As capturas ficam em /tmp. O argumento export gera os doze GLBs. Execute python validar_rostos.py para verificar a correspondência dos pares.

## Revisão de cabelo

As curvas de direção dos penteados orientam fitas com crista de posição variável e dois gumes. pincel.js constrói uma textura de pinceladas poligonais em 16 regiões, com paleta própria para cada cabelo. As mechas recebem coordenadas UV da raiz até a ponta. O contraste principal fica na textura. A luz ambiente e as luzes direcionais continuam ativas. O processo adapta a construção em fitas da primeira Cobre. A pintura aqui é procedural e acompanha cada mecha. Os controles e a pintura dos rostos permanecem os mesmos.
