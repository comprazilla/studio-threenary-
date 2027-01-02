# Revisão — Estudo Facial Veterano (v10)

## Decisão de rota (`decisao.py`)
- **Rota selecionada:** `contornos` (`Preservar a borda da pálpebra ou os traçados que precisam coincidir com arestas.`)
- **Evidências na imagem original do usuário (`referencia-barba.png`):**
  - Olhos horizontais estreitos e encovados sob pálpebra superior reta e baixa (`66px × 15px`, razão `4.4:1`), imediatamente abaixo de sobrancelhas espessas e angulosas.
  - Nariz longo e largo com dorso plano retangular, asas recortadas (`x = 34`) e ponta firme sobre subnasal recuado.
  - Laterais temporais verticais retas (`x = 135..136`) sob cúpula craniana ampla, descendo em planos retos pelas maçãs até gônio definido (`x = 112`) e queixo masculino firme.

## O que foi inferido (não visível na vista frontal)
- Perfil completo 90°, vista ¾ e nuca (alinhados aos marcos verticais exatos da referência frontal original enviada pelo usuário).
- Anatomia de queixo, mandíbula e lábio superior sob a barba (validada em argila limpa e na alternância pelo botão `Barba`).
- Pescoço nu muscular sem gola de couro, com proporção compacta coerente à cabeça.

## Estilo Cinza aplicado à barba e pintura (v10)
- **Barba 3D (`barba.js`):** substituída a casca texturizada pelo exato sistema do estudo **Cinza** — mechas 3D afiladas de seção triangular (5 anéis por mecha) enraizadas diretamente nos triângulos da superfície de repouso, com gradiente de cor por vértice (raízes carvão-grafite para pontas prata-brancas), queixo masculino arredondado e aparado, bigode cheio contínuo sobre o lábio inferior exposto e sombreamento direcional nas 3 faces de cada mecha.
- **Pintura pictórica (`tinta.js`):** substituídos os filtros borrados (`blur`) pelo padrão pictórico do **Cinza** — planos anatômicos orgânicos com hachuras direcionais (`brush`) sobre veladuras (`glaze`), 2.200 pinceladas a óleo seguindo os planos da face e transição automática para a cor base ao longo do contorno para emenda invisível no perfil.

## Validação técnica e visual
- **Malha fechada (`forma.json`):** `10.018` vértices, `20.032` faces, `isVolume = true`, característica de Euler `= 2`, `0` arestas abertas, `0` arestas não-manifold, menor área `0.1937`.
- **Autointerseções (Möller triângulo-triângulo):** `0` em repouso e `0` em movimento (`Giro`).
- **Rig e GLB reaberto (`Veterano.glb`):** `6331.0 KB`, `1` skin com vértices e pesos compartilhados entre cabeça e pescoço (`hasJoints = true`), deformação limpa em argila (`Movimento`) e reabertura fiel (`Reaberto`).
- **Status artístico:** `arte: "pendente"` (aguarda aprovação visual final do usuário).

## Limites do rig
- Estudo isolado de cabeça e pescoço com 2 juntas (`Pescoco` e `Cabeca`) para validação de giro e inclinação de pescoço sem gola.
- Não possui rig facial de expressão (pálpebras, mandíbula articulada, blendshapes ou controle ocular) nem corpo/ombros completos.
