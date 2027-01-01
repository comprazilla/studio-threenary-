# Sol • da escultura ao cabelo em movimento

Baixe o HTML da versão escolhida e abra em um navegador com WebGL2. Os visores funcionam offline. Para inspecionar a geometria em outro editor, baixe o GLB.

![Sol vista de cima, de frente e de perfil](v1.2/Sol-v1.2.jpg)

| Versão e fontes | Visor | GLB | O que observar |
|---|---|---|---|
| [v1](v1/) | [Sol.html](v1/Sol.html) | [Rosto](v1/Sol.glb) · [Com cabelo](v1/Sol-Cabelo.glb) | Órbitas fechadas e cabelo em mechas de seção elíptica |
| [v1.1](v1.1/) | [Sol-v1.1.html](v1.1/Sol-v1.1.html) | [Rosto](v1.1/Sol-v1.1.glb) · [Com cabelo](v1.1/Sol-v1.1-Cabelo.glb) | Olhar, piscadas e expressões em repouso e em movimento |
| [v1.2](v1.2/) | [Sol-v1.2.html](v1.2/Sol-v1.2.html) | [Cabelo e rosto](v1.2/Sol-v1.2.glb) | Cobertura pintada, balanço independente e coroa corrigida |

## v1 • referência e perfil

A frente sem cabelo definiu a largura do crânio e a implantação das orelhas. A vista lateral orientou a projeção do nariz, dos lábios e do queixo. A metade traçada foi espelhada. A pele tem 35.520 triângulos, pescoço contínuo e dois ossos. A superfície ocular ainda faz parte da pele. Confira a [prova em argila](v1/Prova.jpg).

## v1.1 • onde o ajuste faz diferença

O [ajuste facial do Atlas](../../AJUSTE.md) procura a menor distância média da borda às linhas das pálpebras. Na Sol, o erro foi de 1,0154 unidade na malha bruta, 0,3333 na v1 com compensação fixa e 0,2905 na v1.1. São medidas sobre traços manuais usados na construção. A [auditoria](v1.1/ajuste.json) também registra os seis cortes do perfil e as proporções comparadas com Violeta. A largura relativa dos olhos foi próxima e a referência justificou preservá-la.

A pele passou a ter 34.560 triângulos após separar as duas superfícies oculares. Abra **Expressões** e teste as pálpebras individualmente. As máscaras de sorriso e lábios ainda não articulam uma cavidade oral. A dobra fechada pode ficar acentuada. O MediaPipe mediu os renders. O adaptador GNM permanece experimental.

![Primeira linha com v1, v1.1 e olhar lateral. Segunda linha com meia piscada, fechamento e sorriso](v1.1/Comparacao.jpg)

## v1.2 • volume pintado e coroa

A mesma malha facial da v1.1 recebeu uma rede ajustada à pele, faixas curvas com pigmento e três regiões móveis. O primeiro passe deixou a rede à mostra no alto da cabeça. A revisão acrescentou uma camada fixa sob as mechas que partem da risca e incluiu o botão **Topo** no teste. O topo e a nuca foram inferidos das vistas disponíveis.

Passe o mouse, pare e observe as pontas. Desative **Cabelo** para conferir a identidade. O GLB inclui os alvos de deformação. O HTML aplica os impulsos e o amortecimento.

[Pipeline de cabelo completo](../../../CABELO.md) · [Vista superior](v1.2/Topo.png) · [Reabertura do GLB](v1.2/Reaberto.png)

## Reprodução

Em cada diretório, instale as dependências com `python -m pip install -r requirements.txt` e `npm ci`. Use Python 3.12, Node 20 ou superior e Chromium no PATH. Execute `npm test` em uma cópia de trabalho, pois o teste regenera os arquivos. As duas primeiras versões constroem a malha. A v1.2 já contém forma.json para isolar o trabalho de cabelo. A comparação externa em ajuste.json é uma prova da revisão publicada e pode ser refeita com o comando ajustar do Atlas e o DNA de Violeta.
