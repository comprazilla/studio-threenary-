# Revisão — Soraia (Estudo Facial Maduro · ~60 anos)

- **Identidade:** Mulher madura de cerca de 60 anos criada 100% do zero pela rota `contornos` (sem imagem de referência, `arte: "pendente"`).
- **Anatomia e Argila (`Argila`):** Rosto retangular-oval alongado (`y=98..608`), testa alta com arcada supraciliar marcada, maçãs altas com leve cova submalar, discreta plenitude nas laterais do maxilar (jowl) e submento cheio suave (`y=614`), olhos estreitos fundos encapuzados (`y=396..415`), nariz aquilino longo com leve giba dorsal (`y=448`) e ponta cheia levemente caída (`y=478..488`), sulcos nasolabiais esculpidos na própria malha e orelhas humanas maiores totalmente livres assentadas rentes ao crânio.
- **Topologia:** Malha fechada (`Base: V=828 E=2478 F=1652 Euler=2 bnd=0 nonm=0`; `Subdiv2: V=13218 E=39648 F=26432 Euler=2 bnd=0 nonm=0`, `minArea=0.2888`).
- **Pintura (`3072×2304`):** Pele mogno-ébano quente e luminosa com subtom âmbar, acabamento fosco artesanal, marcas de idade suaves em fita contínua (testa, glabela, pálpebra encapuzada, olheira, pés de galinha, nasolabial, marionete, linhas verticais labiais e pescoço), sobrancelhas espessas grisalho-chumbo com fios prateados recortados no contorno, olhos castanho-ônix profundos e nariz bronze-mogno coeso sob luz normal e invertida (zero efeito esbranquiçado).
- **Cabelo (`coque-coroa alto trançado grisalho`):** Construído exclusivamente com faixas curvas `CatmullRomCurve3` em paleta sal-e-pimenta (zero esferas/cones/torus), com coroa e nuca 100% vedadas em vista `Topo` e `Nuca`, expondo toda a testa, têmporas, nuca e orelhas.
- **Verificações visuais realizadas:**
  - `rear_zoom_clay`, `rear_side_clay`, `ear_side_clay`: orelhas livres sem pele grudada ou puxão sob a orelha.
  - `nose_front_paint`, `nose_front_flip`, `nose_q34_paint`, `nose_prof_paint`: nariz coeso sem desbotamento sob ambas as luzes.
  - `hair_front`, `hair_q34`, `hair_prof`, `hair_nuca`, `hair_topo`, `reopened_q34`: coroa fechada sem frestas, raízes escuras sem faixa clara, GLB (`6.728.540` bytes) reaberto com sucesso.
- **Limites do rig:** Rig cervical de 2 ossos (`Pescoco` e `Cabeca`), pesos compartilhados sem costura aberta e alvos de morfe `Lateral`/`Vertical` nas camadas do coque; olhos e lábios permanecem estáticos.
