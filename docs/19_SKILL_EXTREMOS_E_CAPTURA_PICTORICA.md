# 19 — Skill & Pipeline Oficial: Mãos/Pés Padrão Solo, 4 Modos de Pintura 3D e Gate de Entrega

> **Quando usar (OBRIGATÓRIO em todo personagem 3D com mãos e/ou pés visíveis):**
> Sempre que criar, reconstruir ou refinar um personagem no `space-painted-2.5.3d` / **Female Base Studio**, siga este pipeline inteiro **sem esperar o usuário pedir de novo** para arrumar pés, mãos, costuras de tornozelo/pulso, modos de pintura ou conferência final.
>
> **Pré-requisito inegociável:** cumprir `docs/00_REGRA_UNICA_ANTI_BURLA_E_ENGINES.md` — 100% 3D procedural real 360°, zero primitivas prontas, zero anéis trigonométricos empilhados, zero UV-sphere, zero recorte/balão 2D, zero reuso escondido de `1650v`.

---

## 1. Fluxo Completo (Ordem Obrigatória)

1. **Passo 0 — Anti-Burla Inicial**
   - Executar `node scripts/verify-no-burla.mjs` e `node space-painted-2.5.3d/scripts/verify-no-burla.mjs`.
2. **Etapa A — Corpo, Rosto e Roupa**
   - Manter estações de corte de `braco` (pulso) e `perna` (canela inferior, ex.: `y = 1590`) **salvas e exatas** para o encaixe das extremidades.
3. **Etapa B — Mãos Padrão Solo (`mao-teste`)**
   - Obrigatório sempre que as mãos estiverem visíveis (ver §2).
4. **Etapa C — Pés Descalços Padrão Solo (`pe-teste`)**
   - Obrigatório sempre que os pés/artelhos estiverem visíveis (ver §3).
5. **Etapa D — Captura Pictórica nos 4 Modos (`kuwahara`, `fortiche`, `gotas`, `procedural`)**
   - Gerar **todos os 4 modos** juntos, com proteções anti-costura e anti-sangramento de fundo/piso (ver §4).
6. **Etapa E — Empacotamento Binário 100% 3D**
   - Empacotar malhas + 4 paletas em binário `10B/vértice` com **zero PNG/JPEG/`<img>`/`data:image`** dentro do HTML final.
   - Espelhar em `public/assets/<id>/<Nome>.html`.
7. **Etapa F — Gate Automatizado + Auditoria Visual Obrigatória (Antes de Entregar)**
   - Rodar `npm run verify:character -- <id>` (executa `space-painted-2.5.3d/experiments/pipeline/verificar-entrega.mjs`).
   - Abrir e inspecionar visualmente **todas** as folhas de prova geradas (ver §6) **antes** de responder ao usuário.
   - Se **qualquer** item do checklist visual falhar: corrigir na origem, regenerar e re-auditar **antes** de entregar.

---

## 2. Contrato de Mãos (Padrão `mao-teste` -> 3D Completo)

Referência viva aprovada:
- Solo: `space-painted-2.5.3d/experiments/mao-teste/` (`mao-livre.mjs`, `anatomia-mao.mjs`, `rig-mao.mjs`, `paleta-mao.mjs`)
- Integrada: `space-painted-2.5.3d/experiments/aventureira-3d/extremos.mjs`

**Regras obrigatórias:**
1. **Malha fechada com equador único compartilhado** (palma + dorso unidos no mesmo contorno lateral, zero vinco/costura e zero triângulo invertido).
2. **Punho embutido sob manga/faixa:** a base de `mao.palma` começa recuada dentro da faixa/manga (ex.: `y = -38 mm`), afinada para não vazar lateralmente, e recebe `wristAO` suave (`y = -8..14 mm`) para nascer com sombra de contato real.
3. **Orientação que separa os 4 dedos:** nunca deixar os dedos alinhados de perfil em silhueta fina. Girar a palma/dorso de modo que os 4 dedos fiquem visivelmente abertos lado a lado (ex.: `rawPalmW = vNorm([0.75, -0.20, -0.63])` em `makeHandMapper`).
4. **Relevo anatômico real:** eminência tenar, hipotenar, côncavo palmar, almofadas distais, pregas palmares, tendões extensores, nós MCP, estilóide ulnar e veias dorsais sutis.
5. **Comissuras obrigatórias:**
   - **3 comissuras interdigitais (`mao.web1..3`)** entre indicador/médio/anelar/mindinho.
   - **1ª comissura / ponte tenar contínua (`mao.tenar`)** ligando a raiz do polegar à palma (acompanha o morph `fechar`).
6. **5 dedos com raiz profunda (`-13 mm` polegar, `-11.5 mm` dedos):** curva relaxada natural, relevo PIP/DIP, dobras articulares, leito ungueal côncavo e **unha 3D squoval separada** (`mao.dedo*.unha`) com cor clara/lúnula.
7. **Morph `fechar` hierárquico (punho real):** rotação encadeada por junta em torno de `d.rad` — polegar opositor (`[38°, 34°, 50°]`) e dedos (`[72°, 80°, 56°]`). **Proibido** fechar dedos só transladando vértices.

---

## 3. Contrato de Pés Descalços (Padrão `pe-teste` -> 3D Completo)

Referência viva aprovada:
- Solo: `space-painted-2.5.3d/experiments/pe-teste/` (`pe-livre.mjs`, `anatomia-pe.mjs`, `paleta-pe.mjs`)
- Integrada: `space-painted-2.5.3d/experiments/aventureira-3d/extremos.mjs`

**Regras obrigatórias (sempre que os pés ou dedos estiverem visíveis):**
1. **Canela distal + tornozelo (`pe.tornozelo`) sem degrau geométrico:**
   - Incluir maléolo medial **mais alto**, maléolo lateral **mais baixo**, tendão de Aquiles e fossas retromaleolares.
   - **Terminar exatamente na mesma altura `y` do fim de `perna`** (ex.: `yTopPe = (SOLE_Y - 1589.6) / sy`), sem sobrepor uma "saia" extra por cima da perna.
   - Misturar (`legBlend`) a seção superior diretamente para a **equação elíptica exata** de `perna` em `corpo.mjs`.
2. **Sem degrau de cor no tornozelo (Procedural):**
   - No topo de `pe.tornozelo`, misturar com `legBlend` a cor exata produzida por `paintBodySkin` na base de `perna` (mesmos sinais de `X` lateral/medial e `Z` frente/costas).
3. **Corpo do pé (`pe.arco`) assentado em `SOLE_Y`:**
   - Equador único compartilhado (`calcanhar -> arco medial longitudinal alto -> dorso -> antepé`), almofadas do calcanhar e metatarso tocando o plano `SOLE_Y`, tendões extensores e relevo metatarsal.
4. **4 comissuras interdigitais (`pe.web1..4`)** entre os 5 artelhos.
5. **5 artelhos em curva egípcia:**
   - **Dedão/hálux (`pe.dedo1`) com 2 falanges** e leve afastamento natural.
   - **Artelhos 2..5 com 3 falanges**, curvatura suave apoiada no chão (`SOLE_Y`).
   - Cada artelho com leito côncavo e **unha 3D squoval separada** (`pe.dedo*.unha`).

---

## 4. Pipeline Padrão dos 4 Modos de Pintura 3D (`captura_pictorica.mjs`)

Todo personagem entregue deve suportar ao vivo os **4 modos** no palco 3D a partir de uma única geometria binária:

| Modo | Método | Uso Principal |
| :--- | :--- | :--- |
| **`kuwahara`** | De-Lighting + **Kuwahara Anisotrópico** (tensor de estrutura via Sobel; pincel fino em rosto/extremos e cremoso no corpo/roupa) | Acabamento a óleo/pintura sedosa mais fiel às folhas |
| **`fortiche`** | De-Lighting + **Manchas/Superpixels SLIC** com borda sutil de pincel chato em contrastes fortes | Visual estilizado *Arcane / Fortiche* em planos de guache |
| **`gotas`** | **Nuvem de Gotas de Tinta 3D** em 3 resoluções (`ultra` olhos/lábios, `fine` rosto/cinto/mãos, `coarse` corpo/roupa) | Pigmento espacial 3D puro (zero pixel 2D congelado) |
| **`procedural`** | Pintura 100% matemática via `paintBodySkin`, paletas de tecido/metal e AO anatômico | Referência limpa de iluminação e validação de forma |

### Guardas Anti-Costura e Anti-Sangramento (Obrigatórias)
1. **Continuidade Canela ↔ Tornozelo ↔ Pé:**
   - Em `sampleZoneProjected`, `perna` inferior (ex.: `y >= 1460`) e `pe` **DEVEM** usar a mesma mistura contínua `front + profile` (`legRamp` crescendo até `1.0` na junção) — nunca deixar `perna` só na frente enquanto `pe` mistura perfil.
2. **Proteção contra fundo/piso escuro (`darkFloor`):**
   - Ao amostrar bordas da canela inferior, dedo mindinho e arco medial, se a luminância cair abaixo do limiar escuro (`lum < 160`, fade total abaixo de `92`), misturar de volta para pele limpa amostrada no centro do membro/pé na folha frontal.
   - Em pés, limitar `ySamp = Math.min(y, SOLE_Y - 8)` para não pescar sombra preta do chão.
3. **Proteção de unhas, olhos e pálpebras:**
   - `.unha` mistura com a cor procedural (`0.58` nas mãos, `0.68` nos pés) para manter lúnula/brilho mesmo nos modos pictóricos.
   - `cabeca.face` sob os globos oculares recebe tom de pele de pálpebra fechada para nunca revelar "segundo olho" ao piscar.
   - `cabeca.boca` e `cabeca.cilio*` preservam a cor procedural nítida.

---

## 5. Gate Automatizado & Provas Visuais Obrigatórias (Antes de Entregar)

Execute **um único comando** a partir da raiz do repositório:

```bash
npm run verify:character -- aventureira-3d
```

*(Para outro personagem, troque `aventureira-3d` pelo `<id>` em `space-painted-2.5.3d/experiments/<id>/`.)*

O script `space-painted-2.5.3d/experiments/pipeline/verificar-entrega.mjs` garante automaticamente:
1. `verify-no-burla.mjs` (raiz e `space-painted-2.5.3d`) sem violações;
2. Execução completa de `audit_full.mjs`, `provar_extremos_modos.mjs`, `comparar_modos.mjs`, `gerar.mjs` e `provar_movimento.mjs` (quando presentes na pasta do personagem);
3. Verificação real do HTML gerado: **0** ocorrências de `data:image/` e **0** `<img` embutidos;
4. Conferência de existência/tamanho de todas as provas em `provas/`.

### Checklist Visual Obrigatório (Abrir PNGs com `view_file` ANTES de responder)

| Prova | O que conferir obrigatoriamente | Critério de Reprovação (voltar e corrigir) |
| :--- | :--- | :--- |
| **`provas/05-extremos-modos.png`** | Mão frente (4 modos), palma, dorso, punho fechado (3 modos); Pés frente (4 modos), perfil, 3/4, arco medial e costas/calcanhar | Dedos colados em bloco; punho aberto; sombra/mancha escura no mindinho ou arco medial; faixa horizontal no tornozelo; unha invisível ou derretida |
| **`provas/05-extremos.png`** | Close procedural da mão aberta/fechada e pés frente/perfil lado a lado com `REF` | Degrau de cor ou raio no encontro `perna` ↔ `pe.tornozelo`; dedos do pé flutuando acima do chão |
| **`provas/09-comparacao-modos.png`** | Rosto, 3/4, traje e corpo inteiro nos 4 modos lado a lado com `REF` | Cor lavada/errada; perda de expressão nos olhos/boca; costura nas costas do cinto/túnica |
| **`provas/08-movimento.png`** | Repouso, `ANDAR 3/4`, `BRACOS E DEDOS`, `FALAR`, `PISCAR` | Membro rasgando; segundo olho ao piscar; boca deformada; pé torcido |

> **Regra de fechamento:** após qualquer correção visual e nova passagem de `npm run verify:character -- <id>`, **re-inspecionar** as provas atualizadas e rodar `compile_applet` + `lint_applet` juntos antes de encerrar.

---

## 6. Receita Rápida para Novos Personagens

1. Copiar `extremos.mjs`, `captura_pictorica.mjs`, `provar_extremos_modos.mjs`, `comparar_modos.mjs` e `gerar.mjs` de `space-painted-2.5.3d/experiments/aventureira-3d/` como molde técnico.
2. Ajustar **apenas** os marcos/âncoras anatômicas do novo personagem:
   - Mãos: `sScale`, `wrist`, `eDirW`, `rawPalmW` em `makeHandMapper`.
   - Pés: `SOLE_Y`, `sx/sy/sz`, `zShift`, centro `x` do pé, `yTopPe` e seção `cxSh/rxSh/zcSh/zfSh/zbSh` batendo com o fim de `perna` em `corpo.mjs`.
   - Captura: `FRONT_X`, `PROF_U`, janelas `isFaceFeatureZone` / `isDetailZone`, limiar `y` de `perna` inferior (`y >= ...`) e `ySamp` máximo do pé (`SOLE_Y - 8`).
3. Executar `npm run verify:character -- <id>`.
4. Abrir e aprovar visualmente `05-extremos-modos.png`, `05-extremos.png`, `09-comparacao-modos.png` e `08-movimento.png`.
