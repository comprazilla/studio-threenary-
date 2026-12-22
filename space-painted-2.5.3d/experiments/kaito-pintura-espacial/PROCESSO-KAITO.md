# Kaito · Repintura sem imagem

Abra Kaito.html diretamente num navegador com WebGL 2. A terceira versão conserva as medidas da guia e os volumes ajustados ao personagem. Nenhuma imagem entra na geração ou na exibição. O viewer.html e os módulos antigos ficam como histórico.

## Pintura

- rosto-livre.mjs constrói a cabeça e as órbitas. pele.mjs desenha as sombras, as sobrancelhas, o nariz, as pálpebras e os lábios. iris.mjs calcula a cor de cada gota do olho conforme o olhar. expressao.mjs move as pálpebras e abre a boca sobre uma camada de dentes, língua e sombra.
- penteado.mjs traça a implantação, o topete assimétrico e a risca lateral em três conjuntos de curvas. paleta.mjs define a cor comum do rosto e do pescoço. traje-livre.mjs e pontas-livres.mjs pintam corpo, mãos, roupa e calçados.
- gravar.mjs compacta posição, pigmento e espaçamento por camada. O visualizador exporta os pontos visíveis na pose atual em PLY. Não há esqueleto corporal.

## Camadas de roupa

A opção **Roupa original** mostra o traje da versão procedural anterior e a pele exposta. **Só recorte original** isola os pontos da camisa, da calça e dos tênis. O recorte usa os limites de cada peça na superfície 3D.

**Só manequim** mostra a base contínua pintada sob as peças. O volume coberto é uma aproximação que acompanha a silhueta do traje, inclusive nos pés.

**Novo traje no manequim** exibe essa base com três camadas próprias. A nova camisa tem a borda da manga mais curta, ajuste de gola, relevo no tecido e dobra interna na barra. A calça acompanha a nova barra e os tênis recebem uma faixa na sola. **Só novo traje** isola as três peças. As cores editáveis afetam apenas esse conjunto. A exportação PLY segue a seleção visível e preserva a cor aplicada.

O teste compara o recorte original antes e depois de mudar a cor da nova camisa. A prancha 05 mostra o recorte, o manequim, a pintura isolada e o resultado vestido.

## Reprodução

Na pasta do estudo com as dependências do projeto instaladas, execute

```sh
node gravar.mjs
bash verificar-sem-imagem.sh
node provas.mjs
```

A verificação monta uma cópia temporária com os módulos necessários e sem imagens e compara os HTML byte a byte. O teste visual requer Chromium e grava as vistas em provas/. Defina CHROMIUM para usar outro caminho do navegador.

Apenas para montar a comparação **depois** de gerar o personagem, execute `bash pranchas.sh` com ImageMagick e a referência original. A prancha 03 usa o PNG na primeira coluna. As demais vistas são capturas do visualizador.
