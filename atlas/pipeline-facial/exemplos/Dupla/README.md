# Caio e Rui • teste paralelo do Atlas
Cada pasta é independente. Com Node, Python 3.12 e Chromium em /usr/bin/chromium, rode dentro de cada pasta em Linux

    python -m pip install -r requirements.txt
    npm ci
    npm test

No diretório pai, execute python medir.py e python comparar.py depois dos dois testes. Os arquivos HTML individuais usam WebGL 2 offline. O comparador intercala capturas, sem precisar de WebGL.

Os pontos foram lidos à mão nas pranchas e registrados em medidas.py. A malha começa vazia em contornos.py. O perfil do Caio foi alinhado verticalmente à frente. A parte de trás, a coroa e a profundidade dos olhos entre as vistas são aproximações. A pele e o pescoço formam uma superfície contínua com pesos compartilhados. O HTML simula o balanço. No GLB, anime os alvos Lateral e Vertical das mechas. A faixa acompanha a cabeça. Não há simulação de colisão entre faixas.

## Interpretação

No sistema comum de 0,66 unidade por pixel, medir.py secciona os triângulos da face, excluindo orelhas e pescoço. Em y=515, Caio mede 223,45 e Rui 251,97. A ponta nasal ocorre em y=443 e y=428. A projeção relativa a y=360 é próxima, 37,60 e 35,86. A mandíbula e a altura da ponta distinguem melhor os rostos. O erro da borda em ajuste.json é relativo ao traçado manual.

O fluxo compartilha o gerador, o rig e a lógica das faixas. Cada rosto exigiu marcações próprias e escolhas de pintura. A distribuição das pontas, as costeletas, as sombras das órbitas e a cobertura da nuca precisam de inspeção visual. As duas construções passaram pela mesma rota de contornos. O teste não avalia o motor de anéis, a integração corporal ou o ganho de velocidade contra execução em série.

## Revisão dos perfis

As superfícies dos olhos agora usam inclinações laterais de −0,245 e −0,26. A borda das pálpebras e o fechamento seguem a nova profundidade. A frente conserva as coordenadas das íris. A curvaNasal em medidas.py registra profundidades interpoladas do dorso até a base. A revisão diminuiu a projeção da ponta cerca de oito unidades em ambos. Valores estimados manualmente. O arquivo piscar.py captura os testes complementares após npm test. As fotos anteriores em cada pasta servem para comparação.
