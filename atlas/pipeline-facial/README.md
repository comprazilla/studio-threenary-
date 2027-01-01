# Atlas · do retrato ao estudo facial 3D

**Primeiro passo** · Leia [como decidir a topologia](ESCOLHA.md). Use orientar antes de preencher a geometria.

Este pipeline é para o agente que recebe a referência. O usuário pode mandar só a imagem e o pedido. O agente identifica o escopo, mede a arte, registra as inferências, roda o processo e revisa o resultado. O objetivo é conseguir reconhecer a pessoa com a barba, o cabelo e a pintura desligados.

## [Sol · três versões do rosto ao cabelo pintado](../pipeline-facial/exemplos/Sol/)

[Visor v1.2](../pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.html) · [GLB](../pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.glb) · [Como construir o cabelo](../CABELO.md) · [Ajuste facial](../pipeline-facial/AJUSTE.md)

![Sol de cima e de frente](../pipeline-facial/exemplos/Sol/v1.2/Coroa.jpg)

## Instrução curta para outra sessão

> Leia o README e o CADERNO deste pacote. Crie uma pasta nova com fluxo.py iniciar. Comece a cabeça vazia. Leia a referência atual antes de abrir exemplos. Preencha as medidas, planos e cores por conta própria. Use rodar para produzir a primeira prova. Confira em argila a frente, três quartos, perfil, nuca e pescoço em movimento. Corrija os volumes antes de finalizar a pintura. Compare com outra identidade, reabra o GLB e entregue a prancha, o HTML, as fontes e as limitações. Não transfira traços de outro personagem para preencher lacunas. Use o Atlas para as demais partes somente quando solicitadas.

## Duas passagens da mesma referência

![À esquerda o estudo assistido, à direita o acabamento do Cinza](Passagens.jpg)

À esquerda, o motor usa os contornos, cores e volumes informados e estima parâmetros secundários. À direita, a mesma identidade recebe refinamentos de órbita, dobra nasal, pigmento por região e barba. As duas receitas estão no ZIP. Elas demonstram etapas do mesmo caso, sem pretensão de comprovar generalização.

## Instalação única

Abra um terminal na pasta deste arquivo. Ambiente testado em Linux, Python 3.12 ou superior e Node 24. Use um ambiente Python isolado. Com Chromium no PATH, a última linha é dispensável.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
python -m playwright install chromium
```

## [Elfa de olhos azuis](exemplos/Elfa/)

A Elfa é uma segunda aplicação da rota de contornos. Sua receita própria preserva o desenho das pálpebras e as seções alongadas das orelhas. [Ver inspeção](provas/Elfa.jpg).

## Reproduzir as provas

```bash
python fluxo.py rodar exemplos/Leitura
python fluxo.py gerar exemplos/Cinza
python fluxo.py rodar exemplos/Violeta
python fluxo.py rodar exemplos/Elfa
```

Cada execução gera uma pasta própria em `versoes/`. O caminho sai no terminal. Abra primeiro `Inspecao.jpg`, depois o HTML offline. Confirme no relatório que a etapa técnica terminou. Uma versão interrompida pode conter arquivos parciais. A pasta sem relatório final não está validada.

## Produzir outra identidade

1. Rode `python fluxo.py iniciar estudos/Nova --imagem retrato.png`. Use identificador sem espaços ou acentos. A pasta precisa ser nova. Se a imagem estiver apenas na conversa, omita o argumento de imagem e registre a leitura manual. A ferramenta opcional gera grade, cópia local e DoG por diferença de gaussianas. O filtro destaca também linhas de cabelo, luz e acessórios. Identifique os limites anatômicos olhando a imagem original.
2. Preencha decisao e rode `python fluxo.py orientar estudos/Nova`. Para contornos, siga [o guia próprio](CONTORNOS.md). Os passos seguintes de preenchimento e assistência são para anéis. Preencha `estudos/Nova/DNA.json` seguindo o [caderno de construção](CADERNO.md). A etapa artística pede a posição das feições, as seções de volume, os relevos e a paleta. A ficha começa vazia de propósito. Guarde as hipóteses no campo inferido.
3. Rode `python fluxo.py rodar estudos/Nova`. O assistente calcula a abertura na íris, a posição do canto externo, os primeiros relevos das pálpebras, sulcos, lábios, dobras da orelha, pesos e escala, onde os campos estiverem vazios. Gera geometria, pintura-base, HTML, GLB, imagens e relatório. O DNA resolvido fica na versão. O original permanece intacto.
4. Para revisar números antes de renderizar, use `python fluxo.py assistir estudos/Nova`. Isso substitui só proposta.json. Transfira para DNA.json os valores que deseja fixar. Um parâmetro preenchido deixa de acompanhar alterações dos marcos. Para recalculá-lo, esvazie esse campo. Com a ficha completa, `validar` faz a checagem de entrada e `gerar` usa os números sem o assistente.
5. Para comparar, acrescente `--controle caminho/para/outra/forma.json` ao comando rodar ou gerar. O comparador usa as coordenadas de outra identidade só após formar a malha nova. Bloqueia coincidência de pontos após centralização e escala uniforme. Uma pequena mudança já pode escapar. Compare visualmente, sobretudo nariz, olhos e nuca.
6. Inspecione e refaça a região problemática. Se a primeira prova passar, pinte as sombras e luzes específicas. Um módulo pigmento.js próprio substitui a pintura automática. Apenas scripts de confiança devem ser executados. Para uma barba, forneça também barba.js e ative barba no DNA. A barba do Cinza tem limites de implantação exclusivos dele.

## O que conta como concluído

- **Entrada** registrada com origem, leituras, inferências e paleta. O operador visual é o agente. Não há reconhecimento automático de personagem a partir de um PNG.
- **Geometria** fechada, orientada, com topologia esférica e pele contínua. O teste procura interseções internas por arestas em repouso e em duas poses. Não cobre toda possível colisão ou contato coplanar, nem os pelos.
- **Exportação** com reabertura pelo Three.js e verificação independente dos índices posicionais e pesos do GLB deste exportador. Costuras UV podem duplicar índices com mesma posição e pesos. O visualizador usa dois ossos e demonstra o giro. O GLB sai em repouso, sem clipe, fala ou rig facial.
- **Arte** avaliada por alguém que viu a referência. O relatório permanece com revisão artística pendente por padrão. Anote em revisao.md a vista examinada, o problema observado, a mudança e o que ficou incerto. Não conceda aprovação automaticamente.

## Fora do estudo facial

O corpo paramétrico, o rig completo e as roupas continuam no Atlas. Para integrar uma face aprovada, use o mapa em atlas/.agents/skills/atlas-personagens/references/ferramentas.md. Remova a tampa cervical e a cabeça provisória, alinhe escala e borda, compartilhe índices e pesos na junção, valide giro e reabra a exportação. Acompanhe as expressões separadamente. O GLB de estudo, por si, ainda não realiza essa integração.

## Testes locais

Execute `python testes.py` para conferir a recusa da ficha vazia, o cálculo independente do vão ocular e da inclinação, a resposta a uma mudança de marco, a preservação da escala manual e a rejeição da borda de orelha aberta. Os quatro comandos de reprodução acima exercitam o processamento completo.

A pasta provas contém as pranchas e os relatórios desta execução. A reconstrução completa usou a receita autoral da personagem e coincidiu byte por byte com a malha, a imagem de frente e o GLB originais neste ambiente. Versões diferentes de renderizador podem mudar o binário. A reprodução assistida usa medidas da mesma personagem sem os módulos de acabamento.

## Ajuste facial 1.1

Leia [AJUSTE.md](AJUSTE.md) para marcos 2D, comparação de identidade, controles de olhos e expressões e provas após a exportação.
