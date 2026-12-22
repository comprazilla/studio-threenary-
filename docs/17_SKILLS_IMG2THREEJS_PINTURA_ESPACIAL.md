# 17 — Skills & Contrato de Fidelidade (`img2threejs` Adaptado para Pintura Espacial 3D)

> **Escopo:** Este documento incorpora ao **Female Base Studio** as skills de engenharia visual, matemática de curvas, física de materiais Three.js e auditoria automatizada estudadas do projeto `img2threejs`, **respeitando 100% o método oficial de Pintura Espacial 3D e a trava `scripts/verify-no-burla.mjs` (`docs/00`)**.

---

## 1. Fronteira Anti-Burla (O Que Foi Adotado vs. Rejeitado)

| Origem (`img2threejs`) | Status no Estúdio | Motivo |
| :--- | :---: | :--- |
| **Metodologia em 4 Estágios** (Intake -> Spec -> Build -> Review) | **ADOTADO** | Evita retrabalho cego e trava erros de proporção/cor antes da entrega |
| **Catmull-Rom Centrípeto (`α = 0.5`)** (Barry-Goldman) | **ADOTADO** | Reduz *overshoot* de curvas anatômicas/roupas de ~31 mm para ~6 mm em relação ao Catmull-Rom uniforme |
| **De-Lighting de Referência & CIE Lab `ΔE76`** | **ADOTADO** | Extrai pigmento real (albedo sem sombra/luz da foto) e mede fidelidade de cor por região |
| **Lei de Compensação de `sheen` no Three.js** | **ADOTADO** | Corrige o escurecimento oculto `1 - 0.157 * sheen * max3(sheenColor)` e a armadilha `sheenColor = #000000` |
| **Orçamento de Mechas de Cabelo Estilizado** | **ADOTADO** | Hierarquia clara: calota + 10–16 mechas primárias + franja separada + 8–20 fios secundários |
| **Auditoria "Divine Eye" (`npm run audit:fidelity`)** | **ADOTADO** | Gate automatizado com silhueta macro, `ΔE` por região crítica e microscópio em Rosto/Mãos |
| Lofts de anéis trigonométricos / SDF primitives / TRELLIS `img2glb` | **PROIBIDO** | Viola `docs/00` e é bloqueado imediatamente por `scripts/verify-no-burla.mjs` |

---

## 2. Skill 1 — Pipeline em 4 Estágios para Todo Personagem ou Revisão

Antes de escrever ou editar geometria/pigmento de qualquer personagem:

1. **Estágio 1 — Intake (Mapa da Referência):**
   - Identificar e registrar as zonas críticas da referência: **Rosto/Pele**, **Cabelo**, **Peça Superior**, **Peça Inferior**, **Calçado/Pés** e **Mãos**.
   - Amostrar cores **sempre em áreas iluminadas planas**, aplicando *de-lighting* (`delightSampleRgb` em `src/engine/studioFidelityToolkit.ts`) para não "assar" sombra roxa/cinza no albedo base.
2. **Estágio 2 — Spec (Contrato de Proporção e Orçamento):**
   - Travar alturas verticais em unidades do estúdio (`SOL_FLOOR`, ombro, cintura, quadril, joelho, tornozelo) e silhuetas de frente + perfil antes de gerar a malha.
   - Para cabelo 3D estilizado, respeitar o contrato `HAIR_STYLIZED_CONTRACT` (`src/engine/studioFidelityToolkit.ts`):
     - **Base craniana (calota)** colada ao crânio para zerar frestas de fundo;
     - **10 a 16 mechas primárias** com perfil afinado nas pontas;
     - **Franja em sub-grupo separado** para manter leitura limpa dos olhos/sobrancelhas;
     - **8 a 20 mechas finas secundárias** quebrando a rigidez da silhueta.
3. **Estágio 3 — Build (Curvas Centrípetas & Materiais Calibrados):**
   - Usar **Catmull-Rom Centrípeto (`α = 0.5`)** (`sampleCentripetalCurve2D`, `sampleCentripetalCurve3D`, `sampleCentripetalRailND`) em todo contorno anatômico, manga, barra de roupa, mecha de cabelo e spline de rig (`ariaPaintFlowRig.ts`).
   - Executar `node scripts/verify-no-burla.mjs` imediatamente após gerar ou alterar malhas.
4. **Estágio 4 — Review ("Divine Eye" em 4 Camadas):**
   - Executar `npm run audit:fidelity` contra o app ao vivo (`http://localhost:3000`).
   - Nenhum ajuste visual deve ser considerado pronto se qualquer zona crítica falhar no **AND gate** de fidelidade.

---

## 3. Skill 2 — Curvas Anatômicas Centrípetas (`α = 0.5`)

O Catmull-Rom **uniforme** assume espaçamento igual entre pontos de controle (`Δt = 1`). Em anatomia humana (nariz->bochecha, clavícula->ombro, alça->busto, pontas de cabelo), pontos densos misturados com vãos longos geram **laços, "barriga" e *overshoot*** de até ~31 mm.

O algoritmo **Barry-Goldman Centrípeto (`α = 0.5`)** pondera cada nó pela raiz quadrada da distância euclidiana (`t_{i+1} = t_i + max(1e-4, ||P_{i+1} - P_i||^{0.5})`):
- **Garantia matemática:** livre de cúspides e auto-interseções dentro de cada segmento;
- **Implementação oficial:** `src/engine/studioFidelityToolkit.ts` (`centripetalCatmullRom2D`, `sampleCentripetalCurve2D`, `sampleCentripetalCurve3D`, `sampleCentripetalRailND`) e espelhada em `scripts/generate-sol-pigment.mjs`.

---

## 4. Skill 3 — Física de Materiais no Three.js (Pele, Tecido e Cabelo)

Regras verificadas diretamente no código-fonte PBR do Three.js (`MeshPhysicalMaterial`):

1. **Armadilha do `sheenColor` padrão (`#000000`):**
   - No Three.js, ativar `sheen: 0.4` sem definir `sheenColor` produz **zero brilho** (multiplica por preto).
   - **Regra:** Sempre passar `sheenColor` explícito (ex.: branco quente para algodão, azul-claro para jeans, pêssego suave para pele).
2. **Lei de Conservação de Energia do `sheen`:**
   - Quando `sheen > 0`, o Three.js escurece o albedo difuso por:
     $$F_{\text{att}} = 1 - 0.157 \times \text{sheen} \times \max(R_{\text{sheen}}, G_{\text{sheen}}, B_{\text{sheen}})$$
   - **Regra:** Compensar a cor base com `compensateSheenThreeColor(targetColor, sheen, sheenColor)` (ou `compensateSheenAlbedoRgb`) para que regatas brancas, pele clara e tecidos não fiquem acinzentados/escuros em relação à folha de referência.
3. **Separação de Rugosidade entre Materiais Adjacentes:**
   - Manter contraste mínimo de rugosidade entre pele (`0.36–0.48`), algodão/jeans fosco (`0.78–0.88`), cabelo sedoso (`0.42–0.58`) e olhos brilhantes (`0.12–0.18`).

---

## 5. Skill 4 — Auditor Visual Automatizado "Divine Eye" (`npm run audit:fidelity`)

Inspirado na arquitetura de 4 camadas do `img2threejs/forge/stage4_review/`:

- **Comando:** `npm run audit:fidelity` (ou `node scripts/audit-divine-eye.mjs --strict` para falhar com exit code 1 em regressões).
- **Como funciona (zero dependências extras):**
  1. Abre o estúdio ao vivo em modo limpo (`/?tab=showroom`) via Playwright/Chromium headless.
  2. Aguarda a personagem **Sol** finalizar o carregamento e captura o frame renderizado direto do viewport WebGL.
  3. Carrega a folha oficial de referência (`/assets/aistudio/media-generation-...webp`) em um Canvas 2D offscreen dentro do próprio browser para análise pixel-a-pixel exata:
     - **Camada 1 (Macro Silhueta):** alinha caixas delimitadoras do foreground e mede **IoU de silhueta** + proporção de aspecto (`width/height`).
     - **Camada 2 (Fidelidade Cromática por Zona — CIE Lab `ΔE76`):** compara medianas de cor nas 5 zonas críticas (**Cabelo**, **Rosto/Pele**, **Regata Branca**, **Shorts Jeans**, **Pernas/Pele**).
     - **Camada 3 (Microscópio de Detalhes):** aciona automaticamente os botões de foco `Rosto` e `Mãos` no HUD, confirmando cobertura válida de pixels sem recorte/vazio.
     - **Camada 4 (Critical-Feature AND Gate):** cada zona crítica precisa passar individualmente — uma média global boa nunca mascara um rosto acinzentado ou roupa com cor errada.
