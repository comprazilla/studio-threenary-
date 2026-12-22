# Luna · o processo que preservou a personagem

**Este é o ZIP do processo.** O ZIP anterior só guardava as peças de roupa. Aqui estão a entrada original, a virada que recuperou a semelhança, as etapas que levaram ao modelo final, os scripts e a entrega que abre offline.

## O ponto que tu vinha pedindo

**Usar a pintura original para decidir o rosto e aproveitar o volume que já funcionava. Não gerar um rosto com Landmarker para depois inventar um corpo e tentar pintar por cima.**

Isso ficou evidente quando, no meio dos testes de personagem do zero, tu apontou que o corpo já existia e que o rosto certo também estava ali: em `frente.png` e na pintura `2D-v2`. O teste voltou para a **mesma Luna**: corpo, roupa e coque ficaram no lugar. O que mudou primeiro foram os encaixes do rosto. Os cantos dos olhos, as curvas das pálpebras, as sobrancelhas, o formato dos lábios e o queixo passaram a seguir a tua arte. Os marcos do Landmarker ajudaram a localizar e conectar as regiões; **a pintura passou a mandar na forma dos traços**. O perfil e a nuca continuaram apoiados no volume já construído.

A primeira prova ainda transferia pigmento do PNG para a superfície 3D. **Ela mostrou onde estavam a semelhança e o encaixe, não que o trabalho sem PNG já estava pronto.** Quando tu apontou que o PNG ainda estava lá, ele saiu de verdade: os traços viraram pigmentos calculados sobre a superfície, as íris passaram a ser pintadas nas superfícies dos olhos e a boca ganhou abertura e interior. A pele do rosto, do pescoço e do corpo passou a partir da mesma cor de base, com sombras e tons por região.

É esse o aprendizado: **pintura → encaixe dos traços no volume → gotas/pigmentos → função**. A roupa vem como camada separada: guarda a original e pinta a duplicata. Não foi uma técnica nova que criou uma Luna do nada. Foi parar de descartar o que a tua arte e o teu modelo já tinham resolvido.

## Onde olhar primeiro

1. Abre `04-comparacoes/Luna-rosto-original-comparacao.jpg` para ver a pintura, o rosto anterior e a primeira transferência no mesmo corpo.
2. Compara com `Luna-sem-PNG-vistas.jpg` e `Luna-expressoes.jpg` para ver o que mudou quando a imagem saiu e a geometria passou a atuar.
3. Abre `03-entrega/Luna-manequim-e-roupa.html` em um navegador com WebGL. Gira o modelo. Em **Camadas da Luna**, alterna entre **Só manequim**, **Só roupa**, **Roupa original** e **Com pintura**. Em **Expressões da Luna**, testa piscar, olhar e **Articular frase** (sem áudio).
4. Para continuar no Codex, dá a ele este arquivo e `PROCESSO-PARA-CODEX.md`. O ZIP já inclui as entradas e o código para não depender do histórico do chat.

## O que vem no pacote

| Pasta | Conteúdo |
|---|---|
| `01-insumos` | O HTML de entrada com a construção original, a prancha frontal, a primeira pintura, a pintura 2D-v2 extraída do HTML e os dados de apoio. O PNG fica aqui como referência histórica; não está no HTML final. |
| `02-processo` | Mapa dos marcos corrigidos, coordenadas do encaixe original, scripts de cada etapa e um único comando para reproduzir. |
| `03-entrega` | Visualizador final com pintura, olhos, boca e camadas; e o ZIP com a roupa original em PLY. |
| `04-comparacoes` | Capturas dos momentos decisivos. As comparações são visuais, não um percentual de semelhança. |

O HTML não precisa de internet nem de instalar nada para abrir. Os scripts são para reproduzir e modificar o processo.
