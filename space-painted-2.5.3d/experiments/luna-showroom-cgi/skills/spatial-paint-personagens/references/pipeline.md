# Pipeline operacional cumulativo

## 0 — Identidade, caso e controle
Registre personagem, referência e origem, versão anterior aprovada, escopo (full/patch/study), hipótese se houver, método, autorização de fonte e destino. Use a referência entregue pelo usuário e leia os códigos anteriores antes de alterar. A mesma personagem conserva identidade, medidas, paleta e traje quando não foi solicitada mudança. Teste de método novo: independente do exemplar pronto, com mesmo input, mesmo regime de comparação, sem copiar sua geometria. Melhoria localizada: mantenha o resto intacto; use checksum/índices/pesos para provar isso. O benchmark artístico da primeira Sora não é um molde a ser clonado.

## 1 — Captura e especificação (saída: medidas + mapas + proveniência)
- Fotograma front/side/back/¾, preferencialmente ortográficos e mesma pose/escala. A pose V da folha não é pose A do modelo; registre ângulos e transforme rig, não confunda diferença de pose com erro anatômico.
- Loomis: no perfil trace crânio, nuca, maxilar, pescoço, nariz, lábios, queixo, eixo do corpo, quadril, joelhos, calcanhar/arco; frontal traz largura/altura/posição dos olhos, mandíbula, cintura, membros; dorsal confere volume, escápula e silhueta. Alinhe topo–queixo–nariz–boca–olho–piso. Cabeça nua separada de peruca; não detectar franja como crânio. Use landmarks + DoG, no mínimo 150 pontos por vista conforme pedido, com qualidade e origem registradas. Se um detector falhar em anime, anote e trace/valide contorno diretamente; não invente pontos, resultados ou precisão. Trate profundidade estimada como hipótese nas áreas ocultas. Se houver vídeo autorizado, mantenha a série temporal, não escolha quadros sem preservar movimento.
- Grave `measurements.json` com unidade/eixos, câmera, escala, coordenadas, nomes semânticos dos pontos, incerteza, contornos e paleta por material. Exporte máscara de pele/cabelo/olho/íris/líner/roupa; guarde referência original para comparar. Trabalhe região por região, comparando visualmente.
- Gaussian: representar centros, covariâncias, opacidades e cor/pigmentos, com projeção consistente; dois ângulos não observam todo volume. Utilize como guia da superfície/identidade/paleta ou aparência sobre base, não substitua dedos, boca, camada e rig por splats estáticos. Se testado, produza a captura real e demonstre giro. Separar input A/B de output e documentar lacunas.

## 2 — Volume e malha (saída: argila, wireframe)
O perfil define profundidade, frontal largura. Combine os campos/deposições, não cruze chapas frontais/laterais. Preencher volume e extrair malha coesa, corrigindo dobras de roupa no manequim sem reconstruir partes ocultas como certeza. Use kernel SDF/Surface Nets, RBF ou deposição de pigmentos quando apropriado. Mesma identidade, sem esticar olhos, sem primitives genéricas repetidas, sem esferas sobrepostas ou múltiplos fios inúteis. O código deve seguir `verify-no-burla` real do repositório caso exista; não contorne por nomes falsos. Proteger bordas de pálpebras/boca/dedos e deformação. O estilo anime não justifica anatomia caricatural acidental.
- Renderizar corpo argila em frente, ¾, perfil, costas, mãos (dorso, palma, polegar), pés (frente, perfil, sola/arco/calcanhar). Procure auto-interseção, achatamento, degraus, emendas, espigões, ruído, topologia e contorno ruins. Corrigir geometria na fonte, não maquiar com tinta.
- Para personagem existente, snapshot de geometria antes/depois das regiões que não devem mudar e contagem de vértices afetados. Sem alterar cabeça global quando apenas maxilar ou crânio precisam de correção.
- Roupa é uma camada com aberturas e espessura externamente ao corpo. Guarde original e reconstrução; ver referência de roupas.

## 3 — Pintura e aparência (saída: mapa de pigmentos 360°)
Tirar amostras de paleta real por região e iluminação. Construir tinta física/procedural 3D no modelo; calibrar cor da pele em todos os lados, mantendo sombras e o estilo original, sem borrar. Aplicar material sobre geometria consolidada, comparar KUWAHARA/RBF/guache só com mesmo corpo, mesma luz e ângulo, medir peso por representação e precisão. A pele não pode parecer um decal frontal; toque os contornos e veja zoom. Pinte olho/íris/cílios/boca/unhas separadamente. Cabelo com mechas e silhueta de todos os ângulos; roupa com volumes, costura e textura própria. Renderizar pintura e argila alternáveis.
 
## 4 — Animação e deformação (saída: rig semântico + clips)
Esqueleto semântico comum, mapping por medidas; rig facial nativo, controles universais e curvas contínuas. Ver rig.md. O personagem precisa andar, levantar braços, fechar mãos, agachar-se e voltar à mesma forma neutra; demonstrar em perfil/¾ com roupa, argila e wireframe quando necessário. Prender a roupa aos volumes de maneira elástica, testar colisões, preservar articulações. Teste de olhos rígidos separado do movimento da pálpebra. Mostre exatamente o modo/teste solicitado, sem simular vídeo/imagem deformando uma máscara.

## 5 — Otimização, auditoria e entrega (saída: relatório reproduzível)
- Verificar no visor de fato (offline local ou execução online verificável): sem erros, não uma captura vazia. Usar rotação e zoom reais, vistas separadamente; uma prancha A/B adicional ajuda, mas não substitui o visor. Exiba triângulos/vértices, bytes, backend real, estatística de FPS se medido. 
- `manifest.json`: gates com provas e status. Capturas e comparativos na mesma escala, iluminação e pose; preservar originais. Detalhe qualquer área não observada. Não use métricas diferentes como se fossem comparáveis: Gaussian-points vs polígonos; MB total HTML híbrido vs corpo original. 
- Repetir testes após otimização e todo ajuste, não apenas antes. O auditor visual independente deve receber referência, saída, controle anterior e liberdade de rejeitar. Repetir o ciclo; se um gate crítico falha, corrigir e renderizar de novo. Se houver bloqueio real, registrar o que foi tentado e entregar como teste parcial apenas se fizer sentido.
- Entregáveis: HTML interativo com corpo/rosto/mãos/pés, rotação, zoom, tinta/argila/malha, roupas/cabelo, controles e métrica. Arquivos GLB/PLY/formatos só se úteis e distinguir o que é animado. Package ZIP quando pedido com referências autorizadas, código, dependências/pins, scripts, parâmetros, pipeline, README, testes/logs, material final, relatório de limitações. Para Sora V4–V6, utilizar as fontes recuperáveis citadas nos estudos, não reconstituir a partir de print.
- Não mexer na UI ou main do Git sem pedido. Se solicitado subir estudo, branch/commit focado na pasta personagem, documentação, pipeline e dados; comparar diff e testes; preservar UI. Não propagar mudanças especulativas nem fazer push sem autorização.

## Contrato mínimo de dados para uma engine portátil
Ao criar nova identidade, não coloque números da Sora no kernel. Separe `measurements.json` (parâmetros do personagem), `character-config.json` (materiais e objetos), `rig-map.json` (mapeamento semântico) e `pipeline.json` (etapas/integridade/versões). Exemplo de estrutura:
```json
{
  "schema": 1, "character": "id-distinto", "unit": "m",
  "axes": {"up": "+Y", "forward": "+Z", "floor": 0},
  "views": {"front": {"source":"front.jpg","camera":"orthographic","pixelToWorld":0.001,"landmarks":[],"contours":{}},"side":{"source":"side.jpg","camera":"orthographic","pixelToWorld":0.001,"landmarks":[],"contours":{}}},
  "landmark3d": {"eye.L.inner": [0,0,0], "eye.R.inner":[0,0,0]},
  "occlusions": [], "palette": {}, "regions": {}, "provenance": {}
}
```
As coordenadas zero são **placeholders de schema**, não medidas reais. Para cada landmark registre posição, origem/vista, confiança, método, visibilidade; para contornos use polyline ordenada com escala e lado. Aplique frame transforma pixel→world; mantenha parâmetros por personagem sem hardcode no kernel. `rig-map.json`: nomes semânticos universais, posição de descanso, parent, bind/inverse bind, pesos com soma 1, controle normalizado e medidas/âncoras do personagem. `pipeline.json`: versão/fonte, entrada e hash, ferramenta/versão, configuração, artefato e hash por etapa, comandos, métricas e status. Usar código real existente para criar/adaptar o driver; V6 é exemplo de recorte parametrizado de uma identidade, não reconstrutor universal completo. Uma alteração da engine só vira default depois de um segundo personagem independente passar as travas.

