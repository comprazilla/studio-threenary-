# Atlas • Rainha Elfa 01

Estudo de cabeça, maquiagem e peruca. Para apenas ver, abra Rainha.html com WebGL. Arraste para girar, use botão direito para mover e roda para zoom. Comprimento enquadra as pontas. Cabelo oculta também os enfeites. Desative cabelo e ligue Argila para conferir a base. Foco compensa parte do giro horizontal por deslocamento da pintura das íris. Mouse responde à posição horizontal do ponteiro. O efeito é limitado. A visão de perfil usa o olhar neutro ao clicar em Perfil.

## Dot • reproduzir esta identidade

Em Linux com Python 3.12, Node, npm e Chromium em /usr/bin/chromium, instale uma vez na pasta das fontes.

```sh
python3 -m pip install numpy scipy trimesh networkx playwright pillow
npm install --no-save three@0.179.1 esbuild
bash reproduzir.sh
```

Depois basta repetir o último comando. O processo parte de medições e curvas da Rainha, sem ler uma cabeça pronta. Gera forma.json, Rainha.html, Rainha.glb, capturas e controle.json. Não sobrescreva a versão aprovada ao experimentar mudanças. Use outra pasta. Para validar apenas um GLB desta mesma receita, rode python3 verificar.py Rainha.glb. Não aplique estes números a outra identidade.

## O que fica travado

1. A prancha frontal e lateral sem cabelo define a anatomia. As coordenadas vieram de leitura manual, sem acesso aos pixels originais. Em dados.py, x vale X frontal menos 604, y cresce para baixo e z vale 1530 menos X de perfil. A ficha DNA registra hipóteses. O contorno frontal é quase simétrico, a testa arredondada, o queixo estreito com retorno curto. A rota por anéis foi escolhida porque o contorno da maquiagem pode cruzar a malha. forma.py cria a superfície e costura as orelhas na própria borda do crânio. Os olhos recebem relevo parcial contínuo. A superfície central fica atrás da corda entre os cantos. A lateral da asa nasal muda de direção antes da narina. A boca conserva o sulco de contato.
2. tinta.js é independente da escultura. A íris verde fica recortada pela abertura pintada. A ponta do delineado ultrapassa o canto, as sobrancelhas seguem um arco castanho dourado. O lábio superior tem duas alturas e o inferior um reflexo claro. Corrija o pigmento neste arquivo se a argila já está boa. Nunca aumente o globo para abrir o delineado.
3. A vista vestida orienta a risca central, a franja assimétrica, os comprimentos e o ramo. cabelo.js define as trajetórias. peruca.js deriva a rede do couro cabeludo e pinta faixas abertas com cor longitudinal em quatro camadas. Nunca substitua as faixas por tubos sólidos. Cada faixa tem 25 seções de sete pontos, os sete primeiros cortes ficam imóveis. As três camadas móveis usam alvos Lateral e Vertical. O teste aplica impulso e exige repouso. O GLB conserva os alvos e dois ossos. O controlador de molas e o deslocamento das íris rodam no HTML. O olhar exportado é neutro.
4. verificar.py reprova desvios em amostras de cor do GLB, profundidade, continuidade da pele, pesos, ponta das orelhas, estrutura das faixas e pesos de movimento. Falhas param o comando. Ajuste o arquivo responsável e gere de novo. Não reduza os critérios só para o comando passar.
5. Compare frente.jpg, rosto.jpg, tres.jpg, lado.jpg, nuca.jpg, coroa.jpg, inteiro.jpg, argila.jpg, giro.jpg e glb.jpg. Examine a linha do maxilar, o encontro da orelha, a projeção do nariz, a largura visível da íris e as interseções das mechas com os adornos. O teste não detecta todas as colisões ou semelhança artística. A região temporal e as dobras das orelhas são simplificadas. Topo e costas foram inferidos. O pescoço é provisório. A fala, as piscadas e o encaixe corporal ficam fora deste estudo.
