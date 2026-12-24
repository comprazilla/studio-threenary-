# Eliana: da inspeção à correção do método

A versão anterior foi reprovada por deformação do ombro, roupa em movimento, orelha/face, mãos, acabamento do corpo e calçados. O novo fluxo corrigiu o modelo, descartando tentativas que passavam testes de colisão mas não passavam a revisão visual.

## Código de correção reusável (ordem aplicada)
Os scripts recebem JSON de entrada e saída, sem modificar o modelo original.
1. corrigir-face.py: suavização local de faixas de argila/orelha, preservação de marcos/íris/pigmentos e atlas facial.
2. corrigir-maos.py: polimento de punho, articulações e unhas; preservação da topologia e pesos existentes.
3. corrigir-pintura-sapatos.py: pigmentação espacial do dorso e acabamento dos tênis.
4. corrigir-rig.py: pesos contínuos na região conectada do ombro, suavização regional, correspondência de tecido ao redor da pele.
5. ajuste-ombro-perfil.py: correção local da silhueta das costas/ombro na geometria, mesma transformação em pele e roupa.
6. rig-shorts-anatomico.py: três regiões de influência harmônicas (pelve, coxa E, coxa D), cintura presa à pelve e as duas barras rígidas no espaço local da coxa. A forma da roupa não é corrigida por apagar a pele.
7. rig-pele-pernas.py: pesos comuns na pele sob o short; resolve a causa da divergência geométrica entre tecido e pele.
8. correcoes/waist-v1.py + refinar-cos.py: ajuste da sobreposição da blusa externa ao cós, deslocamento pareado da casca interna/externa, teste por interseção de triângulos. Executar a versão waist-v1.py, não a variante posterior que encurtava a blusa.
9. construir-revisao.py: implementação do visor/rig (mantém controles anteriores). A versão final não usa offsets de poses específicas no short. ShortsRigWeights e skinLegWeights são novas entradas. Compile collision-detalhado.cpp com g++ -O3 -std=c++17 no binário /tmp/eliana-intersection-detail antes de refinar-cos.py.

## Verificação e aprendizado
- Na etapa anterior, 350 pares de triângulos da blusa cruzavam a pele em elevação máxima, 2.563 pares do shorts ao agachar. A V3 com zero colisões foi REPROVADA pelo auditor: as barras haviam virado pontas achatadas. Correção pontual de contato não equivale a deformação correta.
- A V6 substitui essa correção por pesos harmônicos de coxas/pelve, com o mesmo campo na pele; a circunferência de cada barra muda menos de 0,00003% nas poses amostradas. Não usa offsets baked de agachamento. O auditor independente verificou 50/100% do agachamento e braço elevado, aprovando a resolução desses bloqueios críticos.
- V7: adicionalmente, distância entre blusa e shorts corrigida; o teste agora contempla pele–blusa, pele–shorts e blusa–shorts. Em repouso, elevar 100%, agachar 50/100% e marcha fase 2, zero pares de interseção/contato em todos os três testes.
- Testes da superfície: collision.cpp, export_poses.cjs, cuff-regressao.py. A detecção é por amostras discretas de triângulos reais, não certificação de simulação contínua ou contenção de volume.
- Revisor independente confirmou preservação de identidade, melhorias em orelhas/faixas de argila/punhos/dedos, movimento dos olhos e controles; retorno facial pixel a pixel exatamente neutro no teste V3, com a mesma parte facial mantida em V7.
- Ainda existem ressalvas de acabamento: pintura dorsal menos rica que a frontal, mãos/tênis estilizados, caimento mais rígido que tecido simulado. Rig é deformação por fórmulas e campos de pesos, não armature exportável. O arquivo é revisão funcional corrigida, não certificação de produção final.

### Resultado completo V7
Com o HTML final de SHA-256 0919265e066739dab0621fb28d1f7272e2cc57bfcc750041cddb6a558358febe, exportamos 16 estados: repouso, quatro elevações dos braços, oito agachamentos (12,5% a 100%) e três fases de marcha. **Zero pares de triângulos intersectando/tocando nas três combinações pele–blusa, pele–shorts e blusa–shorts em todos os estados**. A auditoria independente reabriu V7 em seis vistas/poses, não observou a aba exagerada ou rasgos, e aprovou a correção local do cós. Ainda há caimento mais rígido que uma simulação física e detalhes artísticos passíveis de refinamento. Não é evidência de colisão contínua em qualquer pose arbitrária.
