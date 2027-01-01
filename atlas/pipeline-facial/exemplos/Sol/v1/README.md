# Sol · estudo facial

Abra Sol.html offline com WebGL2. Arraste para girar. Cabelo alterna o corte e controla a inclusão das mechas no download GLB. O brinco acompanha a cabeça. Movimento testa os dois ossos no visualizador. Os GLBs estão em repouso, sem clipes. Olhos e boca são estáticos.

## Construção
As três pranchas foram lidas visualmente. A primeira fornece os traços, a segunda informa o cabelo de perfil e a última revela a calota frontal. A metade modelada foi espelhada. Pontas das orelhas e olhos ficaram nivelados, com um brinco no lado direito da imagem. A nuca, o verso das orelhas e as transições em três quartos são estimativas. A escala física é aproximada.

medidas.py registra as curvas específicas desta elfa. forma.py converte os traços em relevos com profundidade, triangula com restrições, integra orelhas e pescoço e refina a superfície. tinta.js pinta o atlas UV. cabelo.js produz as mechas e o brinco. A textura e os recortes UV podem duplicar índices no GLB. verificar.py compara posições e pesos dos vértices coincidentes com a superfície conectada original e testa a pele em repouso e em dois giros. O teste exclui acessórios e cabelo.

## Conferência do perfil
Profundidade máxima por corte horizontal em unidades internas, antes e depois do refinamento. As metas foram marcadas à mão, com as alturas alinhadas entre as vistas. Esse teste mede a conservação dos marcos, sem estimar erro global de semelhança.

| Região | Y | Meta Z | Malha Z |
|---|---:|---:|---:|
| Testa |349|222|221,89|
| Raiz nasal |410|202|199,50|
| Ponta nasal |484|238|236,71|
| Lábio superior |532|210|209,84|
| Lábio inferior |555|201|199,90|
| Queixo |598|175|172,58|

## Reprodução
Use Python 3.11+, Node 20+, npm e Chromium no PATH (comando chromium). Execute de dentro da pasta.

    python -m pip install -r requirements.txt
    npm ci
    npm test
