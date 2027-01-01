# Sol v1.1

Abra Sol-v1.1.html e expanda Expressões. O botão Neutro restaura os controles. Cabelo alterna as mechas e determina a versão exportada. A versão original permanece disponível na pasta da v1.

A v1.1 reconstrói a malha a partir das curvas da própria Sol sem a expansão fixa. A pele tem 34.560 triângulos e dois ossos. Os olhos são elipsoides inclinados com quatro alvos de olhar por olho. Há cinco morfes na pele. O GLB abre neutro e contém os morfes, sem clipes de animação. Sorriso, sobrancelhas e lábios são máscaras localizadas. Não há cavidade oral ou fala articulada. O corte de cabelo segue o da v1.

Para reproduzir com Python 3.12, Chromium no PATH e Node 20 ou superior

    python -m pip install -r requirements.txt
    npm ci
    npm test

O comando recalcula o ajuste sem o controle externo. A comparação original com Violeta usou fluxo.py ajustar e --identidade. A pasta ficha contém a leitura inicial. medidas.py registra as medidas específicas e inferências. As versões do módulo ajustar.py e facial.js distribuídas aqui acompanham o Atlas 1.1.
