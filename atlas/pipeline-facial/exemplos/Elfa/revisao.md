# Revisão Visual · Elfa (Olhos Azuis · Cabelo Pintado)

- **Cabeca base:** reutilizada de `atlas/pipeline-facial/exemplos/Elfa/Elfa.glb` (intacto, com 2 ossos `Pescoço` e `Cabeça` e orelhas élficas laterais originais).
- **Referência de cabelo:** nenhuma imagem da Elfa de olhos azuis com cabelo foi encontrada no repositório; o visual prata-lavanda perolado foi desenhado para harmonizar com a sobrancelha `#bfafbf` e a íris azul `#075cbd`.
- **Motor:** sistema de cabelo pintado do Atlas (`peruca.js` + `pincel.js`), com `RaizesRede` amostrada da superfície real do crânio, `Cobertura`, `Coroa`, `Franja` e `Pontas` em `MeshBasicMaterial` (atlas poligonal de 16 azulejos).
- **Passagem 1:** construção completa em camadas (franja cortina aberta deixando olhos e sobrancelhas livres, mechas finas à frente das orelhas, nuca em camadas até a base do pescoço e coroa fechada em vista `Topo`), botão **Cabelo** e botão **Topo**, além de balanço leve por molas (`Lateral` e `Vertical`).
- **Passagem 2:** suavizado o contraste dos filetes laterais para um brilho prata mais sedoso, arredondada a curva posterior da coroa em `Nuca` e curvadas para baixo as faixas laterais atrás das orelhas para eliminar pontas projetadas no perfil e 3/4.
- **GLB verificado:** `6.538.176` bytes, `magic: glTF`, `1` skin, `2` ossos (`Pescoço` e `Cabeça`), alvos de morfe `Lateral` e `Vertical` preservados em `Coroa`, `Franja` e `Pontas`, `0` erros no console e reabertura fiel.
- **Pendência artística:** aguardando aprovação do usuário (ou envio de imagem de referência de cabelo para adaptar corte e cor).
