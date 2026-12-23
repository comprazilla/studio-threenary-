# Aventureira · Gaussian direto (experimento independente)
## Origem
Duas folhas PNG originais do projeto público comprazilla/studio-threenary-, sem carregar o HTML anterior, a malha, as medidas prontas, o rig ou os pigmentos desse personagem. Os SHA-256 das duas imagens estão em meta.json; as referências são as mesmas do procedimento publicado.
## Construção
1. masks.py: segmentação das silhuetas via GrabCut, cor de fundo e conectividade.
2. gerar_splats.py: lê as silhuetas por altura, infere seções transversais a partir das duas vistas e separa regiões oclusas (orelhas, braços/pernas e pescoço). Amostra diretamente centros de Gaussianas; nunca cria faces, índices triangulares, UVs, caixas de malha ou converte a Aventureira anterior. As tangentes e normais das amostras orientam três eixos de covariância, com escalas adaptadas ao passo de amostragem e opacidade. Cores vêm das folhas com máscara erodida contra contaminação de fundo e mistura orientada por visibilidade.
3. pack.py: exporta PLY no layout usual 3DGS (centros XYZ, f_dc RGB, opacidade logit, log das 3 escalas, quaternion WXYZ) e payload compacto para HTML.
4. viewer.mjs: renderer Spark 2.4.0 real, PackedSplats (16 bytes por splat interno), total conforme meta.json. Nenhuma imagem é utilizada no HTML como textura/placa; só dados gaussianos.
## Limitações
É uma inicialização direta (não treinamento/otimização diferenciável de 3DGS a partir de vídeo). Apenas duas projeções deixam costas e regiões oclusas subdeterminadas. Pela natureza do teste a personagem está careca como as folhas, sem rig, sem roupa substituível, sem boca/olhos funcionais. A identidade e os detalhes visíveis na frente são bem preservados pela transferência cromática, mas perfil, orelhas, mãos/pés, volume de roupa e costas precisam de refinamento; não é uma personagem final aprovada. Para comparar criação de verdade com o projeto anterior, não converter sua geometria.
## Reproduzir
Python 3.12: pip install numpy scipy pillow opencv-python-headless
Dentro desta pasta: python masks.py; python gerar_splats.py; python pack.py. npm ci; ./node_modules/.bin/esbuild viewer.mjs --bundle --format=esm --minify --outfile=viewer.js; python montar-html.py.
A prova usa Playwright + Chromium e WebGL: NODE_PATH=/caminho/node_modules node provar-final.cjs (Playwright disponível para Node). A execução offline do HTML precisa de navegador com WebGL 2 e suporte a Workers, gzip DecompressionStream. A velocidade depende do hardware; SwiftShader de teste é software, não um benchmark de GPU de usuário.
