# Sora · estudo independente — reconstrução 2D, pintura a óleo e recorte ocular V6

Preserva a Sora original da pintura espacial (`../sora-final`, `../sora-manequim`) e a UI do Studio. Não substitui a engine original nem a identidade. É um estudo incremental, não certificação artística integral.

- [Visor Sora-recorte-ocular.html](Sora-recorte-ocular.html): baixar e abrir em navegador WebGL2; corpo, rosto, mãos, pés, argila/malha/tinta, roupas, cabelo, controles de pose e sete expressões.
- [Comparação ocular](Sora-medicao-olhos.jpg), [traçado da referência](eye-contour-overlay.png), [fonte e passo a passo V6](sora/sora-retorno/README-recorte-v6.md), [medição persistente](sora/sora-retorno/eye-measure.json), [dados e código](sora/sora-retorno/), [histórico de fontes e provas](historico/), [checkpoints originais](checkpoints/).
- [Pipeline e skill](../../../.agents/skills/spatial-paint-personagens/SKILL.md) · [documentação geral](../../../docs/21_PIPELINE_CUMULATIVO_PERSONAGENS.md).

## Reproduzir V6
Instalar Python (numpy, scipy, Pillow) e Node. A partir de `sora/sora-retorno`, executar `python recorte-real.py`, instalar o package.json/lock, `npx esbuild viewer-measured.mjs --bundle --minify --format=esm --outfile=viewer-measured.js` e `python pack-measured.py`. A base V4 `Sora-rosto-reconstruido.html` permanece no diretório raiz. O traço final medido não é intercambiável entre personagens. Os testes históricos usam caminhos do Chromium/Playwright da instalação original; ajustar localmente. Para etapas anteriores, consultar histórico ou extrair o checkpoint correspondente em sua estrutura original. Quando um checkpoint estiver dividido em partes, concatene pela ordem numérica: `cat nome.zip.part-* > nome.zip`.

## Resultados e limites
O recorte V5 confundia abertura e delineado; V6 segmenta branco/íris e tinta, mede lados separados, constrói a órbita local e conserva o globo. A máscara frontal teve 97,4% de IoU de abertura contra contorno projetado (não fidelidade facial completa), oito controles sem deformação do globo, retorno neutro e zero erros JS no teste registrado. Preservou pintura integral a óleo e corpo anterior fora da órbita. Auditoria independente reconheceu melhoria, com franja e espessura de cílios ainda diferentes e perfil de nariz a refinar. A primeira Sora segue piso artístico. Híbrido Gaussian não pode justificar regressão.
