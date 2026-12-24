# Pipeline cumulativo Spatial Paint · personagens 3D

Complementa as regras e estudos existentes (`00`, `16` a `20`). Mantém motor e UI, sem misturar engines de produção. [Skill](../.agents/skills/spatial-paint-personagens/SKILL.md) · [pipeline operacional](../.agents/skills/spatial-paint-personagens/references/pipeline.md) · [29 travas](../.agents/skills/spatial-paint-personagens/references/qualidade.md) · [contrato dos gates](../.agents/skills/spatial-paint-personagens/references/gates.json).

- [Aventureira](../space-painted-2.5.3d/experiments/aventureira-3d/estudo-gaussian-kuwahara/README.md) (intacta).
- [Sora](../space-painted-2.5.3d/experiments/sora-estudo-recorte/README.md) (V6 recorte, óleo, rig, referência 2D e controle da primeira Sora).
- [Eliana](../space-painted-2.5.3d/experiments/eliana-estudo-3d/README.md) (folha renderizada, anatomia, pintura, agachamento, otimização, camadas casual e princesa).

## Fluxo e regra permanente
1. Ler as fontes e referência. Perfil e frontal alinhados, DoG/landmarks, medir abertura ocular separada da tinta.
2. Construir volume e verificar argila/malha, anatomia, crânio, ombro, mãos/pés e identidade antes de pintar.
3. Pintura 360°, roupa e cabelo separáveis; rig semântico adaptado à identidade, sete expressões nativas e movimentos de corpo.
4. Otimizar por região e medir geometria/peso/backend; testar giro, zoom, agachamento, elevação de braço, marcha e colisões.
5. Comparar referência e versão anterior, revisão independente e evidências vinculadas por SHA-256 ao arquivo inspecionado. Não aprovar com testes obsoletos. Correções entram no método e nos gates, não ficam só numa personagem.

```sh
python .agents/skills/spatial-paint-personagens/scripts/gates.py init manifest.json --mode full
python .agents/skills/spatial-paint-personagens/scripts/gates.py fingerprint arquivo.html
python .agents/skills/spatial-paint-personagens/scripts/gates.py check manifest.json
```
`eye_overlap.py` mede máscara visível contra contorno projetado; `kuwahara_3d.py` aplica filtro em vizinhança tangente. O kernel universal ainda precisa evoluir; reutilizar método, não geometria de outra identidade. Arquivos experimentais são checkpoints históricos, não substituição da engine.

## Verificação dos estudos
Pré-publicação: os dois HTML foram reproduzidos byte por byte a partir dos arquivos fonte. Sora SHA-256 `11517521c055d4ffe8fa42ab255cc7b50947f88a4ad083f863c36a69b9ddcd29`; Eliana SHA-256 `d23a504b034fac218d833c39f9d78acabc3ec7394d3d42c0dedf5960f4a69e98`. Os verificadores do Studio e Space Painted passaram na preparação original (33 e 453 fontes na árvore testada); são análise estática, não aprovação artística. Preservar Aventureira e todos os caminhos de produção.
