# 20 — Estudo Aventureira: captura Gaussian, pigmento volumétrico, malha e movimento

## Objetivo e escopo

Testar uma rota alternativa à construção PCHIP/CubicSpline da Aventureira existente: capturar depósitos de aparência diretamente de duas folhas, construir uma superfície que aceite repintura integral e deformação, então aproveitar o rig e as roupas do Studio. O objetivo é manter a identidade, reduzir trabalho de escultura e conservar a possibilidade de editar a personagem.

**Nada neste estudo altera a UI do Studio.** Arquivos, dados e HTML autônomo ficam em [experiments/aventureira-3d/estudo-gaussian-kuwahara](../space-painted-2.5.3d/experiments/aventureira-3d/estudo-gaussian-kuwahara/README.md). A versão original da personagem e seus componentes não são substituídos.

## Rota estudada e distinções

### 1. Captura direta e separação de camadas

- Duas referências 1080×1920 (frontal e perfil), mesmas folhas versionadas da Aventureira, alinhadas no topo, sola, eixo frontal e sentido do perfil. O Gaussian inicial usa as máscaras, depósitos anisotrópicos e pigmentos observados, sem carregar a Aventureira 3D pronta.
- O teste inicial produziu **241.429 gaussianas**. Trata-se de inicialização de splats baseada em contornos e pixels, não de um otimizador 3DGS treinado com muitas câmeras.
- A frente reproduz mais informação observada; nuca, áreas cobertas, costas e oclusões são estimadas. O estudo não transforma automaticamente duas imagens em uma malha fiel em todos os ângulos.
- A aparência vestida e o manequim são camadas distintas. A roupa original é separada da pele para permitir trocas, movimento de braços/pernas e manutenção do corpo inteiro.

### 2. Superfície, identidade e rig facial

- A malha foi extraída da superfície dos depósitos, com simplificação e ligação dos vértices aos depósitos semânticos. Os olhos, pálpebras, boca, cavidade oral e dentes foram tratados separadamente. Argila, wireframe e pintura exibem a mesma superfície, não uma substituição pelo PNG de referência.
- O rig facial usa sete ações preservadas: susto, sorriso, piscar esquerdo, piscar direito, bico, contração nasal e tristeza. O movimento da pálpebra não deve esmagar a íris. A expressão deve mover a superfície, não alternar para uma imagem.
- A experiência mostrou que reconstruir a mandíbula para remover uma linha de junção alterava a identidade. Esse caminho foi descartado. Na versão selecionada, a cabeça, boca e região submentoniana originais foram restauradas. A marca foi suavizada por uma intervenção de pigmento localizada, baseada em pontos medidos na superfície original. As imagens de argila da versão original e restaurada foram idênticas na comparação do mesmo ângulo.

### 3. RBF, volume opaco e Kuwahara

- Reamostrar a captura com RBF melhorou o zoom facial. O atlas de fatias 2D e a mistura por cobertura alfa criaram contornos indesejados em braços, costas e pescoço. A experiência seguinte utilizou um campo RGB opaco em uma textura WebGL2 3D real, com extensão das lacunas. A análise visual ainda é necessária em diferentes GPUs.
- A versão RBF densa testada contém 11.648.910 amostras de volume. A comparação Kuwahara usa 3.495.240 amostras, filtro generalized Kuwahara em oito octantes e preservação de contornos. No teste, os buffers de pele (corpo + rosto) passaram de 60.751.416 para 20.272.416 bytes (aprox. 57,9 para 19,3 MiB). Estes números são **apenas os buffers medidos**, não memória total ou garantia de FPS. O benchmark arquivado não estabelece que Kuwahara sempre renda mais FPS; o tempo de renderização medido foi semelhante.
- A cor integral final amostra o campo volumétrico, e acrescenta pigmentação espacial procedimental em XYZ de repouso, com transições anatômicas suaves e granulação antialias. O braço observado e o rosto informam a paleta; costas, laterais, mãos e pés recebem gradação para evitar a aparência chapada. O rosto não é remodelado para igualar a pintura.
- O acabamento não é uma textura fotométrica de pele 4K. A microgranulação tem resolução procedimental; os dados capturados continuam limitados pelas vistas e pelo campo de origem.

### 4. Roupa, cabelo e rig nativo

- Cabeça, cabelo, olhos, mãos/pés e vestuário continuam separados em regiões 3D, com pintura/argila/wireframe. O cabelo segue a cabeça. A roupa possui camadas removíveis.
- A correção final do ombro elimina picos do contorno por deslocamento local e relaxamento de uma vizinhança restrita. As demais regiões, pesos originais e atributos de pigmento da região são preservados nessa etapa; os pesos de movimento são revisados depois.
- A caminhada usa a captura 08_03 da CMU Graphics Lab via gbionics/cmu-fbx, leituras das posições/direções articulares feitas no Blender apenas como importador de dados. Não carrega o corpo do FBX. Um ciclo de 32 intervalos a 30 fps foi retargetado para o esqueleto da Aventureira. O rig complementa a captura com cinemática inversa e restrições de contato da sola.
- Braços e agachamento são curvas procedurais contínuas. O quadril recua/abaixa e o tronco inclina no agachamento. O esqueleto usa os pivôs medidos do corpo; a pintura permanece presa ao espaço de repouso.
- O teste de apoio verificou contato no chão sem afastamento nas amostras plantadas de caminhada e no agachamento. Isso é um teste amostral dos movimentos registrados, não uma garantia para toda animação futura.
- Para melhorar a saia, o experimento consulta a roupa original em `aventureira-3d/roupa.mjs` e a regra de pesos em `palco.js` (commit base ad4c68bab22ad484ccd1d6d8ee5d4879d8e04173). Os nove elementos de shorts e saia provêm da geometria procedural do projeto, não de outra personagem. O peso quadril/coxa depende da altura e da largura local; o centro tem transição contínua entre as duas coxas. Túnica, faixas e cintura mantêm suas camadas com pesos ajustados ao tronco/cotovelo/pulso. Uma folga corretiva para o agachamento profundo foi acrescentada. O corpo sob o shorts sólido é ocultado de forma reversível, e não apagado da malha.
- A física de tecido completa continua aberta. A roupa pode formar dobras/atravessamentos em poses fora das testadas.

## Verificação, reprodução e passagem de bastão

No diretório do estudo: `python build-study.py --verify`. O HTML recompilado deve ter o mesmo módulo descompactado e os mesmos blocos embutidos que o publicado. A validação normaliza apenas os bytes de compressão gzip, não o código ou os dados da personagem. O pipeline registra hashes e checkpoints. As fontes das etapas exploratórias estão arquivadas com sua procedência; nem todos os intermediários anteriores ao checkpoint Kuwahara foram preservados, portanto a rota inicial não é certificada como reconstrução de ponta a ponta em uma só execução.

Provas versionadas: comparação identidade sem cabelo, pintura integral do corpo, ombros, ciclo de caminhada e vídeo da comparação do traje anterior com os painéis do Git. A avaliação visual deve ser repetida na frente, 3/4, perfil, costas, argila e zoom. O critério não é apenas o código passar: rosto, corpo, mãos, pés, roupa e movimento devem conservar a identidade e aparência de personagem.

### Regra de evolução

1. Fixar a referência e preservar o checkpoint aprovado antes de modificar a malha.
2. Separar problema geométrico de problema de cor, de iluminação ou de peso. Corrigir somente a causa comprovada.
3. A pintura deve acompanhar a superfície. Nunca substituir a personagem por um render plano, ocultar uma região exposta ou copiar outra malha para obter uma comparação aparentemente melhor.
4. Testar corpo completo, extremidades, sete expressões e movimento. Não entregar como pronto se houver falha visual óbvia; informar o que não foi verificado.
5. Guardar fontes, manifestos, hashes e provas. Não alterar a UI para acomodar um experimento.

**Atribuição:** dados de movimento obtidos da CMU Graphics Lab Motion Capture Database (https://mocap.cs.cmu.edu/, NSF EIA-0196217), distribuídos em https://huggingface.co/datasets/gbionics/cmu-fbx. As condições de uso constam na fonte. Apenas dados de movimento foram reaproveitados nessa etapa.
