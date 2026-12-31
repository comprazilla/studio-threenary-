# Ayla · Sentinela do bosque

Abra Ayla.html offline em um navegador com WebGL 2. Arraste para girar, botão direito para deslocar, roda para aproximar. Rosto aproxima a cabeça. Em Expressão escolha Cena da Cobre para oito segundos em ciclo. É possível combinar as expressões com caminhada ou aceno. Treino revela a base esportiva. O botão DNA altera quatro medidas. Os modos de argila, malha, equipamento e cabelo são independentes.

## Construção

O perfil em corpo.json usa o gerador Atlas sobre Ametista. A montagem adapta as rotinas da Eira para uma nova cabeça e corpo. A prancha frontal foi marcada manualmente em referencia.json. identidade.js compensa a inclinação dos olhos. dna.json, tinta.js e modelo.js definem o crânio, a pintura facial, as tranças, a franja e o rabo de cavalo. pele.js adapta a pintura corporal. model.js contém os moldes, a decoração e os pesos. O perfil, a anatomia sob o uniforme e a vista traseira foram interpretados. A cabeça prende ao osso Head com sobreposição no pescoço. O cabelo acompanha a cabeça. O arco e a aljava estão às costas, sem animação de disparo.

A blusa e as mangas têm molas no HTML. As outras camadas seguem os pesos do rig. Poses extremas e alterações das proporções podem causar interseções. A visão de treino usa pintura esportiva. O GLB contém caminhada e aceno, com a expressão congelada no momento da exportação. A cena facial é executada no HTML.

![Ayla](Ayla.jpg)

[Baixar HTML](https://github.com/comprazilla/studio-threenary-/raw/main/atlas/ayla/Ayla.html) · [GLB](Ayla.glb) · [Fontes portáteis](Ayla-Fontes.zip) · [Expressões](Expressoes.jpg) · [Movimento](Movimento.jpg) · [Auditoria](auditoria/prancha.jpg)

## Reproduzir pelo Git

Na pasta atlas, use Node 22, rode `npm ci` e `npm run ayla`. Os módulos compatíveis com as expressões da Cobre em runtime são usados somente no build da Ayla. Os outros dados e módulos vêm do Atlas compartilhado. O ZIP contém uma cópia autônoma do projeto original e suas próprias instruções.

Rode os comandos abaixo em atlas para verificar o GLB e os 19 quadros registrados. A ficha do repositório usa os pontos da Eira. A comparação 3D original está em [comparacao-eira.json](comparacao-eira.json). Para repeti-la é preciso obter o GLB da Eira separadamente. A silhueta corporal foi comparada visualmente porque a contagem de vértices úteis difere.

```sh
node ayla/validar.mjs
S=.agents/skills/atlas-personagens
python "$S/scripts/pipeline.py" fechar ayla --comparar "$S/references/exemplo-eira.json"
```

Para novas capturas instale as dependências em scripts/requirements.txt da skill e Chromium. Execute capturar.py com o HTML e outra pasta de saída para preservar os quadros auditados. Em ayla, teste.py reexporta o GLB e substitui o arquivo local. Alterações dos artefatos exigem nova revisão.
