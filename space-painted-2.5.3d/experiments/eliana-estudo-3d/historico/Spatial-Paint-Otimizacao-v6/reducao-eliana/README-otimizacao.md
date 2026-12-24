# Eliana: redução de peso com preservação de qualidade

Base exata: Eliana-WebGPU.html (19.034.792 bytes; 1.122.084 triângulos; 563.976 vértices).
Candidato aprovado: Eliana-compacta-v5.html, entregue como Eliana-otimizada.html (2.245.037 bytes; 165.436 triângulos; 84.930 vértices).
Redução do arquivo: 88,21%. Triângulos: 85,26%; vértices: 84,94%. Buffers de geometria medidos no visor em torno de 8,27 MiB, antes 48,21 MiB. Não é uma medição de toda memória RAM nem VRAM.

## Referência do Git
studio-threenary- HEAD 6765d01d5199ea7e5d61712d6452159e6c5aff63, estudo Aventureira:
space-painted-2.5.3d/experiments/aventureira-3d/estudo-gaussian-kuwahara/historico/03-malha-rig/bind.py
Implementa QEM (vtkQuadricDecimation) com métrica de cor, pesos e transferência de vínculos. O mesmo princípio foi aplicado ao modelo com meshoptimizer 1.3.0 (simplifyWithAttributes, cor, normais, pesos, bordas e âncoras). Não há prova de que toda personagem possa cair 90% sem perda.

## Evolução e reprodução
A redução uniforme agressiva foi rejeitada. Preservamos pontos na face/sardas/lábios, mãos/palma/pontas dos dedos e pele imediatamente abaixo das barras, e costuras/pigmentos de roupa.
1. Extrair JSON do asset em Eliana-WebGPU.html.
2. node otimizar-corpo.mjs base.json corpo-protegido.json (meshoptimizer instalado em npm/node_modules).
3. node otimizar-roupa.mjs base.json roupa-pigmento.json (fração padrão 0.155; preserve bordas, espessura, cascas pareadas e alto gradiente da tinta).
4. python integrar.py corpo-protegido.json roupa-pigmento.json otimizado-protegido.json: remapeamento de pesos do skin/shorts e reconstrução dos vínculos tecido/pele após redução. Nunca reaproveitar IDs antigos.
5. python build.py Eliana-WebGPU.html otimizado-protegido.json otimizado-protegido-raw.html
6. python otimizar-features.py otimizado-protegido-raw.html otimizado-protegido-features.html
7. python compactar.py otimizado-protegido.json otimizado-protegido-features.html otimizado-protegido-pack.html: posições em 16 bits, erro geométrico de quantização no corpo até ~0,013 mm; índices de 16 bits exatos/delta; pesos compactados em 16 bits e re-normalizados; pigmento preservado. Não equivale a erro geométrico total de decimação.
8. python preservar-normais.py otimizado-protegido-pack.html Eliana-otimizada-v5.html: transfere normais suaves dos vértices originais retidos e as orienta pela deformação da geometria reduzida, pós-contato; preserva forma verdadeira, não altera colisão, paleta ou posições. Ajusta recorte da câmera da mão para não simular furo na borda.
9. python compactar-codigo.py Eliana-otimizada-v5.html Eliana-compacta-v5.html: compressão gzip sem perda do módulo JavaScript, decodifica localmente, HTML autônomo. O arquivo não compactado permite recuperação adicional.

## Validação
16 poses reais CPU e 4 poses WebGPU emulado, todas com zero pares de interseções nas três combinações pele–blusa, pele–shorts, blusa–shorts. WebGPU e fallback CPU funcionam; o HTML compacto abriu e executou a pose WebGPU e controles faciais.
Revisor independente reprovou primeiro candidato por suavização de sardas/palma, dedos facetados e marcas sob o short. V5 recuperou os detalhes importantes e passou em vistas frente/perfil do rosto, mão, roupa/¾ e agachamento. Microdiferenças normais de simplificação ainda existem; não afirmar equivalência bit a bit ou garantia universal de 90%. A revisão escolhida preserva melhor a qualidade em vez de forçar uma porcentagem.
