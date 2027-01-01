# Atlas facial 1.1 • ajuste de contornos e expressão

O modo é opcional. A rota de anéis e os estudos históricos seguem disponíveis. Use a ficha vazia de ESCOLHA.md. Meça cada identidade antes de abrir estudos anteriores. Deixe a pintura de cabelo, traje e alterações de corpo fora da prova facial, salvo pedido explícito.

## 1. Preparar as vistas

Recorte uma face por imagem. Alinhe altura, inclinação e eixo central. Registre quais lados são inferidos. Use os contornos e marcos manuais para desenhar a frente e registrar pares de altura e profundidade no perfil. Defina a escala uma única vez e congele a câmera durante a comparação.

Marcos auxiliares opcionais, em ambientes separados se necessário

    python marcos.py frente.png leitura --mediapipe face_landmarker.task
    python marcos.py render.png diferencas --mediapipe face_landmarker.task --referencia frente.png
    python marcos.py frente.png leitura_gnm --gnm

O primeiro detector requer mediapipe e o [arquivo Face Landmarker](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task). Para GNM, instale [GNM Prediction](https://github.com/google/GNM/tree/main/gnm/prediction) com seus pesos. A opção --gnm usa o preditor de coordenadas 2D com pesos remotos e precisa de rede no primeiro uso. Para comparar duas imagens via GNM, passe --referencia e --ancoras com ao menos três índices não colineares do próprio detector. Não misture as numerações. A imagem de saída mostra os pontos em azul e deslocamentos em laranja. Descarte detecções que escapam dos cantos ou confundem cílios com oclusão. Nunca substitua um crânio, orelhas fantásticas ou uma vista oculta por uma média estatística. O detector não escreve no DNA.

## 2. Montar a ficha sem transferir identidade

Na rota de contornos, adicione um objeto ajuste ao DNA se o estudo precisar de globos e piscada. Mantenha a malha bruta fechada, espelhada, em coordenadas x lateral, y para baixo e z para frente. Atribua m=0 à pele frontal e m=1 à ilha ocular até a borda compartilhada. A função tex.uv deve mapear m=1 para uma ilha com espaço para todo o globo. Desenhe as íris nessa ilha. Retire expansões fixas de ajustes.py.

| Campo em ajuste | Como medir |
|---|---|
| fonte | Origem, unidades, inferências, incerteza e alinhamento |
| globo | Lista de sete números cx, cy, cz, rx, ry, rz e inclinação dz/dx no lado positivo. Estime cz pela projeção da córnea menos rz. Confira cobertura dos dois cantos |
| cortes | Pares [y,z] da silhueta anterior do perfil. Inclua testa, raiz, ponta nasal, lábios e queixo. Omita alturas em que uma parte diferente domina a projeção |
| expressoes | Objeto opcional. Cada nome define [x,y,raioX,raioY,dx,dy,dz] para uma máscara bilateral da pele. Confira a região de influência separadamente |

Aberturas anatômicas adicionais, interior de boca e assimetria estrutural exigem outra construção. A opção de globo remove apenas o tampão ocular depois da subdivisão e preserva a continuidade cervical. O restante da pele continua conectado. Olhos são duas peças independentes.

## 3. Gerar e inspecionar

    python fluxo.py rodar estudos/Nova --identidade estudos/Outra/DNA.json

Para uma escultura externa já refinada, coloque bruta.json e DNA.json na pasta de trabalho versionada e execute

    python fluxo.py ajustar estudos/Nova --identidade estudos/Outra/DNA.json

O comando ajustar substitui forma.json e ajuste.json nessa pasta. Preserve o original em outra versão. O visualizador precisa do motor atualizado, incluindo facial.js. A comparação opcional --identidade requer outro DNA de contornos. --controle continua reservado à malha de controle na geração completa.

O ajuste testa escala, posição e inclinação da abertura, retém reduções de distância média dos vértices à polilinha e ajusta a profundidade local pelos cortes. O erro do perfil é assinado. Inspecione a maior discrepância e a projeção das íris em três quartos. Os erros medem os pontos de construção, sem validação independente de semelhança. A assinatura compara seis proporções declaradas. Uma diferença abaixo de 0,003 da altura aciona revisão, sem forçar diferenças artificiais.

## 4. Revisão por etapa

1. Confira a argila frontal, perfil e três quartos. Se o maxilar, nariz ou órbita falhar, corrija os traços do DNA. Regere a base apenas se os traços mudarem.
2. Confira direção do olhar, abertura neutra, meio fechamento, piscada e sorriso. Se a esclera atravessar a têmpora, revise os raios e a inclinação. Se o vinco atravessar os cílios, confira máscara, relevo e pigmento.
3. Verifique a transição cabeça e pescoço sem gola em movimento. Reabra o GLB. O verificador confere posições, pesos, morfes e interseções internas da pele em repouso, giro e três níveis de piscada. Ele não testa todas as combinações nem colisões entre malhas distintas.
4. Compare o render com a referência e uma versão anterior sob a mesma câmera. Registre aprovação ou pendências em revisao.md. Somente avance ao traje quando estiver no escopo e o rosto passar.

Testes do motor em ambiente com as dependências de requirements.txt

    python -m unittest testes teste_ajuste

A prova específica da Sol é executada quando encontra bruta.json na pasta de trabalho da Sol ou em exemplos/Sol/v1.1. O adaptador GNM requer validação em ambiente com Prediction.
