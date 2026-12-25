# Luna CGI Showroom · Spatial Paint

Estudo independente no mesmo universo artístico de Aventureira, Sora e Eliana. O resultado preserva a captura CGI de Luna; permite alternar entre pigmentação CGI e anime em uma única malha, com rig de 65 ossos.

## Abrir a personagem

Baixe e abra **[Luna-Showroom-Teste.html](Luna-Showroom-Teste.html)** no navegador (HTML independente/offline, WebGL2). Os controles incluem CGI, Anime 2D, argila, wireframe, manequim anatômico, roupas/cabelo/calçado, 7 expressões, caminhada/agachamento/braços e controle individual de cada dedo do pé. O arquivo já contém o asset comprimido e suas referências. Não requer alterar a UI do Studio.

[Comparação CGI × Anime](Luna-CGI-Anime-Comparacao.jpg) · [Pipeline reproduzível](PIPELINE-SHOWROOM.md) · [Skill](skills/spatial-paint-personagens/SKILL.md) · [Resultados de QA](pipeline-study.json).

## Resultado efetivamente validado

- 278.086 gaussianas da captura original; preservada por hash SHA-256.
- Malha contínua da pele: 90.221 vértices e 180.438 triângulos; 0 bordas abertas e 0 arestas não manifold.
- 65 ossos (45 anteriores + 20 digitais dos pés); dez dedos dos pés flexionados individualmente no visor; zero deslocamento medido nos vértices dominantes dos outros dedos.
- 20 unhas esculpidas fechadas, material CGI/anime, calçado sobre a anatomia; pés inferidos porque a referência mostrava tênis.
- 583.492 triângulos totais incluindo roupas, cabelo e detalhes. WebGL2/GPU; não afirmar redução topológica ou WebGPU. HTML com quantização de entrega de erro posicional máximo de 0,048 mm.
- Testes offline e auditoria visual: avanço de showroom, ainda não acabamento artístico absoluto (cabelo, orelhas, axilas e calçado podem melhorar).

## Reproduzir

O HTML contém a personagem final validada. Os arrays brutos da captura e o checkpoint intermediário original ficam no estudo privado; não foram publicados. O código a seguir permite repetir o processo a partir das folhas autorizadas. Os hashes e métricas registram a execução original, e a reprodução pode variar com a versão das bibliotecas. A geometria Showroom, mãos, pés, unhas, maquiagem, materiais e rig são obtidos pelo código.

```sh
python -m pip install -r requirements.txt
npm ci
npx playwright install chromium
python capture/reconstruct_luna.py
python src/solid_luna.py
cp results/body.npz results/body-original.npz
python showroom-feet/showroom_feet.py
python src/finalize.py
python src/eye_identity.py
python skills/spatial-paint-personagens/scripts/verify_asset.py results/asset.json --showroom --capture capture/splats.npy --out results/showroom-qa.json
npm run bundle
python build.py
cp Luna-CGI-Identidade.html Luna-Showroom-Teste.html
npm run inspect
python finish-showroom.py
npm test
```

Os scripts utilizam as referências incluídas em `front/`, `side/` e `hair/`. As provas de execução estão em `proof-showroom/`; os frames mostram as vistas reais do personagem. O script de build preserva o arquivo de precisão completa em JSON gerado localmente. Este diretório é isolado; não altera `src/` ou a UI do aplicativo Studio existente.
