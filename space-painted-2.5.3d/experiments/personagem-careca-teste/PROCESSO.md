# Personagem Careca — Pintura Espacial 3D (Somente Folha Frontal)

Construção 100% procedural em gotas de tinta 3D (`THREE.Points`) + contorno ortográfico (`contour.js`), seguindo exatamente o pipeline dos experimentos `kaito-pintura-espacial` e `landmarker-bruto/Luna-processo-completo`, usando **apenas a folha frontal (`01-frente-careca.jpg`)** como referência de medição (sem perfil, sem 3/4 e sem nenhuma imagem embutida no HTML final).

## Arquivos Entregues

- **Visualizador 3D pronto (offline, zero PNG)**:
  - `space-painted-2.5.3d/experiments/personagem-careca-teste/Personagem.html`
  - Espelhado também em `public/assets/personagem-careca-teste/Personagem.html`
- **Pranchas de prova visual**:
  - `00-marcos-medidos.png` — medição de marcos sobre a folha frontal
  - `01-vistas-corpo.jpg` — comparação Referência vs 3D Frente, ¾, Perfil, Costas e Argila
  - `02-rosto-expressoes.jpg` — crânio careca 360°, piscar, olhar + sorriso, vogais A e O
  - `03-camadas.jpg` — roupa original, só manequim, só recorte original, só novo traje, repintado ao vivo e gotas
- **Referências guardadas na pasta para fases futuras**:
  - `01-frente-careca.jpg` (única folha medida nesta etapa)
  - `02-perfil-careca.jpg` (referência de perfil guardada para comparação/fase seguinte)
  - `03-tres-quartos-cabelo.jpg` (referência futura de cabelo)

## Como Reproduzir e Verificar

```bash
node space-painted-2.5.3d/experiments/personagem-careca-teste/gravar.mjs
bash space-painted-2.5.3d/experiments/personagem-careca-teste/verificar-sem-imagem.sh
node space-painted-2.5.3d/experiments/personagem-careca-teste/provas.mjs
```
