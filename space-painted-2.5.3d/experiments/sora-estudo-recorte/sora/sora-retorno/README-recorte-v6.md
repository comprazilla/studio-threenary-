# Sora V6 — recorte ocular por pigmento detectado
Problema da V5: o contorno externo da tinta preta foi confundido com a abertura ocular. Branco e íris acabavam mais alongados do que na Sora 2D. V6 separa esses elementos.

## Medição
- A folha original é a entrada. `measure-eyes.py` classifica cada coluna de pixels por pigmento claro neutro e dourado, distinguindo a tinta escura. Remove ruído JPEG e subdivide o contorno de cada olho. Não espelha nem usa elipse genérica.
- Abertura medida: esquerda x151–219 (68 px), direita x294–361 (67 px); V5 usava 78 e 81 px, respectivamente. A asa de tinta é uma camada diferente.
- `eye-measure.json` guarda os traços finais: abertura, margens de tinta, envelope superior e a asa. `refine-trace.py` e `smooth-ink.py` regularizam ruído sem esticar a abertura; dois cílios finos são geometrias próprias. O JSON final contém também o taper de extremidade na tinta para evitar truncamento grosso pelo cabelo.
- `recorte-real.py` volta à geometria de órbita pré-V5 e escava apenas dentro do novo contorno, preserva todos os demais vértices/cores do corpo e roupa da V5. A pintura Kuwahara integral e alternância com pigmento calibrado não foram modificadas.
- A profundidade do olho segue a curva medida no perfil, sem max de profundidade por vértice do globo; a pálpebra fecha sobre ele. Contorno frontal separado do volume e das expressões.

## Verificação
- `measure-mask.cjs` abre o HTML de verdade, solicita diagnóstico que pinta as duas superfícies oculares verdes e todas as demais pretas mantendo teste de profundidade, projeta a abertura alvo para a mesma câmera. A porcentagem IoU mede máscara renderizada versus contorno frontal medido, NÃO similaridade artística do rosto inteiro.
- `render-measured.cjs` testa frente / ¾ / perfil / costas, mãos/pés, expressões e poses e retorno neutro. `measured-eye-invariant.cjs` verifica que olho continua com a mesma geometria quando muda a expressão. Não confundir renderização WebGL GPU com cálculo do rig da CPU.
- Auditor independente confirmou recorte mais próximo, linha de cílios refinada sem o bloco angular de tentativa inicial, piscadas independentes sem branco vazando; ainda diferença fina na espessura da asa e sobreposição da franja em ¾. Não é alegação de identidade completa.

## Reproduzir
1. Usar os arquivos V4 `Sora-face-data.json` e V5 `Sora-oil-data.json` nesta pasta; o traço final em `eye-measure.json` é a calibração persistente.
2. Rodar `python recorte-real.py`. Compilar `viewer-measured.mjs` com three 0.188.0 e esbuild 0.28.2: `npx esbuild viewer-measured.mjs --bundle --minify --format=esm --outfile=viewer-measured.js`.
3. Rodar `python pack-measured.py` para produzir HTML offline na raiz do pacote (usa Sora-rosto-reconstruido.html como template). Testar pelo Chromium/Playwright, adaptando caminhos do runtime.
