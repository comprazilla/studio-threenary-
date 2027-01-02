# Revisão Visual · ElfaLoira (Cabeça Careca)

## Referência e Escopo
- **Entrada:** Prancha ortográfica 8K frente + perfil carecas (`public/assets/aistudio/elfa-cabeca-careca-8k_6b07b359.png`).
- **Escopo solicitado:** Apenas a cabeça careca no Pipeline Facial (antes do cabelo e corpo da folha vertical).
- **Rota decidida (`ESCOLHA.md`):** `contornos` (`contornos-secionais`), por exigir bordas contínuas de pálpebra amendoada ascendente e orelhas élficas longas e pontiagudas por seções.

## Passagens de Revisão (Argila → Pintura → GLB)
1. **Passagem 1 (Argila + Pintura base):**
   - Frente em argila validou proporção do crânio, olhos, nariz, lábios, queixo, pescoço e orelhas longas.
   - **Problemas observados:** leve degrau no topo-traseiro do crânio no perfil (elipsoide polar deslocado em Z), pequeno vinco submandibular na junção mandíbula-pescoço, olhos ~15% menos abertos verticalmente que a referência e costura vertical visível na têmpora entre a ilha frontal (`m=0`) e a ilha craniana (`m=2`).
2. **Passagem 2 (Correção de crânio, olhos e costura UV):**
   - Recalibrado o centro do domo polar (`z=+18`, raio `214`) e a curva occipital em `DNA.json` + `escultura.py`; crânio ficou totalmente liso e contínuo no perfil.
   - Ampliada a abertura ocular (`palpebraSuperior` até `y=387`, `palpebraInferior` até `y=427`) e a íris âmbar (`r=22.8`).
   - Aplicado fade automático para a cor base ao longo de todo o contorno externo da face em `tinta.js`: costura temporal/perfil eliminada por completo.
3. **Passagem 3 (Expressão das sobrancelhas, transição cervical e acabamento):**
   - Abaixado ligeiramente o arco das sobrancelhas (`y=359..383`) para devolver a expressão serena da referência, suavizada a sombra subnasal, enriquecido o rubor pêssego-coral nas maçãs e nos lábios e refinada a transição mandíbula-pescoço em argila.
4. **Passagens 4 e 5 (Refinamento em close no rosto — boca, olhos, nariz e sobrancelhas):**
   - **Boca e batom:** reduzida a largura dos lábios (`x=±42.5`) e estreitado o volume central de cor pêssego-coral (`x=±34`), com cantos afinados e levemente erguidos em vez de batom largo.
   - **Olhos:** reposicionadas pálpebra superior e inferior para o formato amendoado da referência, ajustada a íris âmbar-cobre (`r=19.5`) com pupila mais expressiva sob a sombra da pálpebra superior, esclera marfim suave, esfumado siena-queimado e cílios alongados nos cantos externos.
   - **Nariz:** definidas as asas nasais arredondadas, narinas em gota suaves, ponto de luz quente na ponte e ponta e sombra subnasal controlada.
   - **Sobrancelhas:** redesenhadas em arco reto ascendente com traços finos de pelos em castanho-dourado e início interno esfumado.
5. **Passagem 6 (Arredondamento real do nariz em perfil e 3/4):**
   - Removido o pico pontudo da ponta nasal: recalibradas as pinceladas de profundidade (`DNA.json`) e adensados os vértices centrais da ponta (`y=476..499` em `escultura.py`) para formar uma ponta macia e arredondada em botão (`z≈241`) com ponte côncava suave e transição inferior natural, além de suavizar o vinco lateral na textura (`tinta.js`).
6. **Passagem 7 (Alinhamento exato do formato dos olhos por sobreposição 1:1):**
   - Recalibradas `palpebraSuperior`, `palpebraInferior` (`x=43..118`, arco superior mais cheio em `y=393` e canto externo mais compacto e elevado em `(118,400.5)`) e `iris` (`[77, 405.5, 18.8]`) diretamente sobre a referência 8K, acompanhadas pela rotação dos anéis palpebrais em `escultura.py`, dobra palpebral paralela e cílios superiores curvos ascendentes em `tinta.js`.
7. **Passagem 8 (Repintura 4K limpa — remoção total de traços duros):**
   - Elevada a textura facial para `4096x3072` e eliminados todos os traços duros artificiais em `tinta.js`: removidos os tracinhos paralelos dos cílios inferiores, o pente duro dos cílios superiores, as linhas laterais do nariz, o recorte rígido de estêncil das sobrancelhas, os raios mecânicos da íris e os polígonos recortados da orelha; tudo substituído por esfumado suave em camadas, leque denso de cílios afilados nos cantos externos, sobrancelhas orgânicas cheias fio a fio sem borda dura e íris âmbar vítrea.
8. **Passagem 9 (Cabelo pixie loiro champanhe em camadas — `cabelo.js`):**
   - Medida a silhueta completa do cabelo nas duas referências 8K (frente com cabelo + perfil do datasheet): risca assimétrica à direita do observador, coroa fofa elevada, franja diagonal em V entre as sobrancelhas, costeletas longas afiladas à frente das orelhas, volume occipital plumoso e nuca afunilada.
   - Construído em `cabelo.js` por mechas 3D volumétricas (faixas biseladas com crista suave sobre curvas `CatmullRomCurve3`) + núcleo base compacto derivado diretamente dos vértices reais do crânio (`forma.json`) e textura sedosa de fios loiro-champanhe (`1024x1024` + `bumpMap`), com proteção geométrica para zero colisão nas orelhas élficas.
   - Iterado em 5 rodadas visuais (fechamento completo da testa em 3/4 e têmporas acima das orelhas, substituição de escamas curtas na nuca por faixas contínuas desde a coroa, ajuste de luminosidade champanhe) e integrado ao visualizador com botão **Cabelo** (alternável em `Pintura`, `Argila` e `Planos`), giro cervical sincronizado e exportação no GLB.
9. **Passagem 10 (Volume cheio mais pintado e eliminação de espaços vazios — `cabelo.js`):**
   - Substituído o acabamento aberto por uma massa escultórica cheia (`VolumeBase`) com textura pintada direcional 2K (`2048x1024`) harmonizada na mesma família loiro-mel/dourado/champanhe das mechas externas, eliminando espaços em branco vazando pela silhueta em frente, 3/4, perfil e nuca.
   - Enriquecido o contraste pintado de cada mecha (bordas mel dourado, pinceladas largas de sub-mechas e brilho champanhe no arco) e adicionada sombra suave pintada (`SombraFranja`) na testa sob a franja (filha do grupo `Cabelo`, ocultada automaticamente ao alternar para careca).

10. **Passagem 11 (Adoção do motor de cabelo pintado do Atlas — `peruca.js` + `pincel.js`):**
   - Reescrito o cabelo pixie da `ElfaLoira` sobre o novo sistema nativo do Atlas (`atlas/CABELO.md`, `atlas/modulos/peruca.js` e `atlas/modulos/pincel.js`, no mesmo estilo gráfico pintado de Sol v1.2, Íris e Dália).
   - Substituído o material iluminado por faixas curvas largas com atlas de pinceladas poligonais de 16 azulejos em `MeshBasicMaterial` (preservando contraste de sombras mel-âmbar, meios-tons dourados cremosos e reflexos champanhe em todos os ângulos), sobre `RaizesRede` amostrada diretamente do crânio real (`forma.json`) e 4 camadas (`Cobertura`, `Coroa`, `Franja` e `Pontas`).
   - Adicionados botão **Topo** para inspeção direta da coroa e balanço leve por molas (`Lateral` e `Vertical`) ao mover o mouse ou girar a cabeça; corrigido o teto da cúpula acima do ápice real do crânio (`localY = 482..514`) para eliminar qualquer falha na coroa, suavizada a curva posterior em perfil/nuca e mantido o recorte limpo das orelhas élficas longas.

## Conferência Técnica Final
- **Malha base fechada:** `17.330` vértices, `34.656` triângulos, `Euler = 2`, volume fechado sem bordas abertas.
- **Interseções internas:** `0` em repouso e `0` em giro cervical (`±0.39 rad` em Y, `0.105 rad` em X).
- **GLB reaberto:** `9.276.332` bytes, `1` skin, `2` ossos (`Pescoço` e `Cabeça`), cabeça e `5` malhas de cabelo (`RaizesRede`, `Cobertura`, `Coroa`, `Franja`, `Pontas`) com alvos de morfe `Lateral` e `Vertical` preservados nas camadas `Coroa`, `Franja` e `Pontas`.
- **Pendência artística:** revisão final pelo usuário para aprovação do cabelo pintado antes de avançar para corpo e traje.
