# Nara · Cartógrafa da guilda

Abra Nara.html em um navegador com WebGL 2. Funciona offline. Arraste para girar, use o botão direito para deslocar e a roda para aproximar. O botão Treino revela a base com roupa simples. Cachos e Malha são independentes.

O GLB inclui caminhada no lugar e aceno. A expressão selecionada fica gravada como textura estática ao exportar. A troca de expressão é feita no HTML. A blusa e as duas mangas no HTML usam a integração de molas, amortecimento e retenção do Atlas adaptada a moldes próprios em milímetros. O GLB leva os pesos e os clipes esqueléticos. O movimento secundário do tecido fica no HTML. As outras peças usam pesos do esqueleto e podem ocorrer interseções. As vistas laterais e traseira foram interpretadas a partir da frente.

## Reconstruir

Na pasta atlas, use Node.js 22 e execute `npm ci` e `npm run build`. O HTML incorpora o gerador compartilhado de bases/body.js, o encaixe dos módulos e o perfil Ametista. O arquivo bases/dna/Nara.json guarda as proporções artísticas e os ajustes adicionais do perfil. O build exclui os bancos de outros personagens. Recompile para incorporar mudanças nos arquivos compartilhados.

Use DNA · Atlas para editar ombros, tórax, cintura e quadril. Ao soltar o controle, o Atlas recalcula a forma e as articulações. A roupa recebe uma interpolação dos deslocamentos da superfície corporal. Essa aproximação não resolve colisões. Restaurar Nara repõe o perfil do arquivo. Os ajustes da sessão podem ser exportados em GLB. Para definir novos valores iniciais, edite ajustes no JSON e recompile.

Execute `python prova.py` na pasta nara para comparar os três estados da personagem em /tmp/provaN0.png, /tmp/provaN1.png e /tmp/provaN2.png. model.js transforma as proporções, constrói as peças e define as poses. rosto.js desenha a textura facial. view.js controla o visualizador e gera os clipes do GLB.

Teste opcional em Linux com Python, Playwright e Chromium em /usr/bin/chromium. Execute `python test.py save` para salvar as vistas em /tmp e exportar o GLB da roupa de aventura.

O cabelo usa coordenadas polares para posicionar as raízes sobre o crânio e curvas para conduzir os cachos. O volume acompanha o osso Head. Não há simulação independente dos fios. Para rever o penteado em vários ângulos, execute `python cabelo.py`. As capturas ficam em /tmp/NaraCachos0.png até /tmp/NaraCachos6.png.

## Mangas

Escolha Manga larga ou Manga curta no seletor de câmera. A barra termina em um retorno de 3 mm. O raio interno da manga larga é 109 mm e o da curta é 75 mm antes de aplicar as pregas. O braço atravessa a abertura. Cada uma tem uma malha própria, com a parte superior presa ao tórax e ao braço e a barra livre em relação ao antebraço.

tecido.js adapta a etapa de movimento de bases/tecido.js. Os anéis do molde de Nara substituem o recorte UV da Brasa. O parâmetro ima vale 96 na blusa. Execute python mangas.py para medir o movimento em 64 amostras e salvar as vistas em /tmp/arm*.png.
