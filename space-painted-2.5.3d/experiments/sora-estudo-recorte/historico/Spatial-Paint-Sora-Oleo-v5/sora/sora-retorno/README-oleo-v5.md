# Sora V5 | olhos com identidade fixa e pintura a óleo espacial
Entrada real: Sora-rosto-reconstruido.html / Sora-face-data.json (V4). A primeira Sora e a folha 2D são controles artísticos, não malha substituta.

## Regra permanente: olho primeiro, órbita depois
- Medir cada uma das duas aberturas na folha frontal e verificar o volume em perfil. Não esticar a íris ou a abertura para encaixar no rosto.
- Criar superfície ocular independente de pálpebras e corpo. Escavar a órbita localmente (51 vértices sofreram recuo superior a 0,05 unidades da escala de captura). Não elevar seus pontos para seguir uma máscara de pele.
- A íris mantém pigmento âmbar, contorno oval, pupila marrom e brilho alto; delineado superior afunilado e asa externa seguem o desenho. A pálpebra passa à frente do olho no fechamento.
- Teste automatizado obrigatório: geometria ocular idêntica em blink L/R, surpresa, sorriso, olhar, bico, contração do nariz e tristeza. Verificar visualmente o fechamento de cada olho, ¾ e perfil; comparar com a primeira Sora.

## Óleo nativo Kuwahara (não pós-processamento de imagem)
- Calibrar as cores pelas folhas frontal e dorsal. Pele corporal mediana RGB 240/212/193 antes, aproximadamente 251/224/203 após; regata 45/72/145 → 55/92/177; shorts 45/67/84 → 56/80/105; cabelo 61/59/96 → 80/78/116 (valores medidos antes de iluminação, variam ligeiramente com pigmento regional).
- Executar quatro quadrantes Kuwahara sobre os 36 vizinhos 3D tangenciais de cada vértice, rejeitando normais incompatíveis e outros materiais, com média ponderada por variância baixa. Aplicar a todos os seis meshes, inclusive orelhas, cabelo e roupas separadas. Olhos e lábios são pigmentos procedurais próprios, não borrados pelo filtro. A pintura fica armazenada na geometria, não recalculada por quadro.
- O visor permite alternar entre pigmento calibrado e óleo na mesma geometria. Roupas, rig, corpo fora da órbita e pesos foram preservados.

## Reproduzir
1. Rode `python oil-paint.py` com os dados V4 e as folhas na pasta inputs.
2. `viewer-oil.mjs` é a fonte final; inclui correção do piscar/oclusão. Compile com three 0.188.0 e esbuild 0.28.2: `npx esbuild viewer-oil.mjs --bundle --minify --format=esm --outfile=viewer-oil.js`.
3. `python pack-oil.py` incorpora a geometria e os dois conjuntos de pigmentos no HTML offline V4.
4. `render-test.cjs` e `eye-invariant.cjs` documentam os testes, entradas e saídas reais. Configure caminho do Playwright/Chromium conforme ambiente. Teste final: zero erros JS, retorno neutro exato do corpo e olhos invariantes nos oito controles; alternância de tinta não altera geometria.

## Auditoria
Melhoria incremental em olhos/paleta, sem regressão crítica pelo auditor independente. Ainda não iguala a primeira Sora no acabamento da franja (sobreposição em ¾), refinamento de nariz e detalhes anatômicos de mãos/pés. Não apresentar como equivalência artística completa.
