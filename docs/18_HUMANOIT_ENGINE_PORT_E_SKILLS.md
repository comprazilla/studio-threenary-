# 18 — Port Completo do Motor & Skills do Humanoit (MIT) para o Space Painted Studio

> **Fonte Aberta (MIT):** Estudo integral e portagem limpa dos módulos abertos de `azakhary/humanoit` (`src/` + `skills/`) adaptados para a arquitetura **100% procedural 3D** do **Space Painted / Female Base Studio** com conformidade estrita à `docs/00_REGRA_UNICA_ANTI_BURLA_E_ENGINES.md`.

---

## 1. O Que Foi Portado (Módulos Reais em `src/engine/humanoit/`)

| Módulo Portado | Origem no Humanoit (MIT) | Capacidades Entregues ao Estúdio |
| :--- | :--- | :--- |
| `src/engine/humanoit/humanoitMeshAndSmoothing.ts` | `src/math/mesh.js`, `src/head/fairing.js`, `src/head/smoothing.js`, `src/dynamics/refine.js`, `src/dynamics/traction.js` | Topologia soldada (`buildMeshTopology`), normais ponderadas por área, **subdivisão adaptativa sem T-junctions** (`subdivideConformingMask`), **fairing quadrático MLS no plano tangente** (`applyMlsQuadraticFairing` — suaviza ruído sem encolher nariz/queixo/lábios), passe de **guia normal anime** (`buildAnimeNormalGuidePass`) e **curvatura geodésica independente da câmera** (`buildGeodesicReliefPass`). |
| `src/engine/humanoit/humanoitSkinAndAnimeShader.ts` | `src/skin/spectrum.js`, `src/skin/diffusion.js`, `src/studio/anime-lighting.js`, `src/studio/anime-materials.js` | **Modelo espectral físico de pele** (Scott Prahl OMLC oxi/deoxi-hemoglobina 400–700 nm + eumelanina/feomelanina de Donner/Jensen + compressão logarítmica de croma), **LUT de difusão subsuperficial 6-Gaussianas** (`129×65` HalfFloat `createSkinDiffusionTexture`, d'Eon GPU Gems 3), e **Shader Anime Cel & Iluminação Direcional** (Azimute/Elevação da chave, Bandas Cel, Suavidade, Calor de sombra frio→rosa, Brilho especular, Peso do Traço/Ink e sombra do queixo na garganta). |
| `src/engine/humanoit/humanoitHairGrooming.ts` | `src/hair-studio/root-pigment.js`, `src/hair-studio/trim.js`, `src/hair-studio/sculpt.js`, `src/hair-studio/strand-light.js` | **Pigmentação óptica de raiz-a-ponta** em espaço logarítmico (`exp(mix(log(root), log(color), grow))`) com defasagem áurea (`0.618034`) por mecha, tingimento de mechas de destaque (`accent tint`), **corte reversível de comprimento** com variação orgânica de pontas, e **escultura/volume de mechas** (`spread`, `lift`, `cutHeight`) em tempo real sobre qualquer peruca 3D do estúdio. |
| `src/engine/humanoit/humanoitPatternClothing.ts` | `src/clothing/pattern-mesh.js`, `src/clothing/pattern-fit.js`, `src/clothing/pleat-physics.js`, `src/clothing/pattern-gathers.js`, `src/skirt/pleated-skirt.js` | **Triangulador 2D de moldes de costura** (Ear-Clipping + legalização Delaunay de arestas internas por soma de cotangentes preservando costuras), **envoltório anatômico por secções convexas em velocidade de arco constante** (zero tubos/primitivas!), **física de pregas (ângulo diedro + pesponto de bainha)** e simulação **PBD de caimento/drapeado** para gerar **Saia Pregueada (Knife-Pleat)**, **Saia Evasê (A-Line)** e **Xale Drapeado** com prévia interativa do molde 2D em SVG. |
| `src/engine/humanoit/humanoitGazeAndIK.ts` | `src/posing/gaze-target.js`, `src/posing/ik.js`, `src/dynamics/support-plane.js` | **Olhar Interativo que Segue o Cursor** (`computeCursorGazeTarget` com limites anatômicos `±40°` yaw e `-40°/+30°` pitch + acompanhamento sutil da cabeça), **IK analítico 2-ossos** com esfera de alcance (`solveTwoBoneReach`), **espelhamento axial de quatérnios em X** (`mirrorJointEulerAcrossX`) e **plano de apoio de chão** (`applyFloorSupportClearance`). |
| `src/components/HumanoitStudioPanel.tsx` | `src/studio/`, `src/skin/panel.js`, `src/hair-studio/`, `src/clothing/draft.js` | Painel modular na aba **Engine** do `ExperimentsStage` com controle ao vivo de **Olhar no Cursor**, **Shader Anime & Pele Espectral**, **Grooming de Cabelo (Cor, Raiz, Mechas, Volume, Corte)** e **Ateliê de Molde 2D (SVG + Drapeado 3D ao vivo)**. |

---

## 2. Síntese das 12 Skills do Humanoit Integradas ao Fluxo do Estúdio

1. **`humanoit-fitting` (Ajuste Multi-Vista)**: Sempre comparar vistas equivalentes (Frente vs. Frente, Perfil vs. Perfil, 3/4 vs. 3/4) mantendo o mesmo enquadramento e o mesmo pipeline de preenchimento antes de atribuir ganho à forma.
2. **`humanoit-stylization` (Realista vs. Anime)**: Separar proporções ilustradas, identidade facial nativa e sombreamento de cena; mudar o *fill* (Realista ↔ Anime) nunca altera a malha base.
3. **`humanoit-anime` (Calibração Anime & Oblíquo)**: Inspecionar ângulos oblíquos (`115°` e `150°`) para checar nuca, escápulas, curva lombar, junção queixo-pescoço e sombra projetada da mandíbula; isolar falhas ajustando um parâmetro por vez (`ink`, `bands`, `warmth`, `azimuth`).
4. **`humanoit-body` (Corpo & Contornos Locais)**: Estabelecer silhueta macro (altura da cabeça, largura de ombros, pelve, joelhos) separada da postura; validar superfícies ocultas (costas/perfil) em 360°.
5. **`humanoit-face` (Rosto & Landmarks)**: Preservar planos faciais reais e curvatura nasal/labial; nunca achatar rolo labial ou deixar degraus na transição mandíbula-pescoço.
6. **`humanoit-smoothing` (Suavização Sem Encolhimento)**: Preferir **fairing quadrático MLS no plano tangente** (que preserva volume e curvatura) em vez de média Laplaciana bruta; proteger bordas de pálpebras, abertura labial e costura do pescoço.
7. **`humanoit-hair` (Cabelo & Grooming)**: Ajustar silhueta e volume macro primeiro, depois linha da testa/coroa, então raiz óptica, mechas de destaque (`tint`) e variação orgânica nas pontas; respeitar colisão com orelhas e crânio.
8. **`humanoit-clothing` (Roupas por Molde 2D)**: Construir peças a partir de painéis 2D com costuras casadas por intervalo de arco, mantendo folga (*ease*) no comprimento de repouso para o drapeado distribuir dobras naturais sem vazamento de cor.
9. **`humanoit-hands` (Mãos & Dedos)**: Separar articulação individual das 5 falanges da folga braço-tronco; rejeitar cruzamento de dedos ou regressão da silhueta da mão.
10. **`humanoit-feet` (Pés & Contato com Chão)**: Ancorar solas no plano do piso (`Y = floor`) e aplicar mola/flexão realista de artelhos em ponta de pé sem afundar o calcanhar.
11. **`humanoit-tripo` (Referência Externa / Scan)**: Quando houver malha/scan de referência, usá-la apenas como alvo métrico e de proporção — nunca colar topologia bruta sem higienização e conformidade.
12. **`humanoit-wizard` (Orquestração Iterativa & Checkpoints)**: Salvar estados reversíveis antes de grandes transformações, verificar evidência visual em cada etapa e reportar com transparência qualquer vista mais fraca antes de encerrar.

---

## 3. Garantia Anti-Burla (`docs/00`)

Todos os módulos em `src/engine/humanoit/` foram escritos em TypeScript puro seguindo 100% as regras de `docs/00`:
- Zero primitivas geométricas (`SphereGeometry`, `CylinderGeometry`, `ConeGeometry`, `CapsuleGeometry`).
- Zero pilhas trigonométricas de tubos/anéis (`2*PI + sin/cos`) ou recortes 2D inflados.
- Verificado automaticamente por `node scripts/verify-no-burla.mjs` (`[ANTI-BURLA OK]`).
