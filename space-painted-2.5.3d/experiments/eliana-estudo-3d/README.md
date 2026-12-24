# Eliana · folha 3D, pintura integral, rig, otimização, casual e princesa

Estudo isolado ao lado da Aventureira e Sora; não altera assets ou UI existentes.

- [Visor Eliana-casual-e-princesa.html](Eliana-casual-e-princesa.html): baixar e abrir, alternar Casual/Princesa, cabelo, coroa e roupa; modos técnicos, zoom e rig preservados.
- [Fonte da princesa e instruções](eliana-princesa/README.md), [módulo de vestido](eliana-princesa/vestido.js), [cabelo](eliana-hair/hair-runtime-refinado.js), [colisões registradas](eliana-princesa/colisoes-v7-bounds.json), [fonte e provas das etapas anteriores](historico/), [checkpoints originais](checkpoints/).
- [Pipeline e skill](../../../.agents/skills/spatial-paint-personagens/SKILL.md) · [documentação geral](../../../docs/21_PIPELINE_CUMULATIVO_PERSONAGENS.md).

## Reproduzir a versão final
A partir da raiz do estudo:
```sh
python eliana-princesa/integrar.py eliana-princesa/integrado-v7.html eliana-hair/hair-runtime-refinado.js eliana-princesa/vestido.js
python reducao-eliana/compactar-codigo.py eliana-princesa/integrado-v7.html Eliana-casual-e-princesa.html
```
A base otimizada `reducao-eliana/Eliana-otimizada-v5.html` e as referências permanecem incluídas. O traje princesa foi construído proceduralmente (não captura Gaussian). Para etapas anteriores, extraia o checkpoint na estrutura original; se dividido, concatene `cat nome.zip.part-* > nome.zip`. Os scripts históricos registram o ambiente da execução; adaptar caminhos locais quando necessário.

## Resultados e limites
O estudo de agachamento V8 corrigiu degrau do quadril/coxa e rigidez de roupa com flexão plausível ~107°, pés estacionários e zero interseções nas interfaces medidas em 11 poses. Não equivale a simulação física completa. Redução do HTML base de 19.034.792 a 2.245.037 bytes (88,21%) com simplificação por região e proteção de pigmentos; não garantia universal de 90% sem perda. WebGPU foi testado via SwiftShader, não placa física. A variante princesa tem 2.270.640 bytes e 379.744 triângulos incluindo variantes escondidas; ainda há interseções de corpete/mangas apontadas no relatório. O estudo não representa aprovação de todas as 29 travas.
