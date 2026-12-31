# Mapa do projeto

No GitHub, bases e nara ficam dentro de atlas/. Os módulos de cabeça, cabelo e pintura ficam em atlas/modulos/. Os caminhos da tabela seguem o espaço de criação original. Os estudos externos, a Eira e bases/cobre.js são referências de desenvolvimento que podem faltar no checkout. Em outro checkout, procure os arquivos por nome e confirme suas exportações. O pacote da skill não contém a engine. Adapte o conjunto existente antes de criar outro sistema. Registre qual módulo foi realmente importado, qual foi adaptado e o que está indisponível.

| Trabalho | Fontes de desenvolvimento | Decisão por personagem |
|---|---|---|
| Gerar corpo | bases/body.js, bases/personagem.js, bases/dna, bases/encaixe.js | Criar perfil e proporções. mannequin gera e fit recalcula. field transfere deslocamentos para peças. Conferir a escala em metros e milímetros. |
| Mãos e pés | bases/partes/conjunto.js, bases/partes/perfis.js, atlas/pecas | Variar perfil, escala e junção. Verificar esquerda e direita, palma e dorso, calcanhar e apoio. |
| Cabeça | atlas/heads.js, atlas/portrait.js, arqueira/identidade.js | Usar o gerador com novo contorno e pigmentos. A função medir da Eira fornece pontos locais. Ajustar a calibração do queixo de 103 mm e o encaixe a cada caso. |
| Pintura e cabelo | atlas/pincel.js, atlas/hair.js, arqueira/tinta.js, arqueira/pele.js, arqueira/modelo.js | Reaproveitar pincéis, coordenadas de repouso e construção de mechas. Criar paleta, linhas, direções e sombreado próprios. As coordenadas da pele da Eira precisam de remapeamento em outro corpo. |
| Traje | bases/tecido.js, nara/tecido.js, nara/model.js, arqueira/model.js | Reusar rotinas de moldes e fixação. Escolher desenho conforme referência. Conferir retenção, colisões e barra livre. |
| Movimento | bases/cobre.js, arqueira/model.js, arqueira/view.js, aurea-ombros | Recalibrar as zonas de relevo em torno dos olhos e boca. Partir dos clipes existentes. Não presumir que os corretivos do estudo já estão ativos. |
| Inspeção | arqueira/prova.py, arqueira/cena.py, arqueira/verificar.py, arqueira/pacote.py | Usar medidas e câmera do caso. A diferença de gaussianas evidencia contornos. Os pontos são uma entrada separada. |
| Controles artísticos | cobre, cobre2, brasa, aurea4, sora-luz | Usar para comparação de acabamento, sem transplantar a identidade. |

Para o formato de pontos da Eira, registre centro entre olhos, queixo, nariz, boca, larguraBoca e dois olhos em ordem de tela. Cada olho contém iris, sobrancelha e contorno de quatro pontos na ordem canto interno, pálpebra superior, canto externo e pálpebra inferior. Use pares [x,y] em pixels com origem superior esquerda. Guarde também o contorno facial e amostras de cor na ficha artística. Não faça espelhamento automático da assimetria.
