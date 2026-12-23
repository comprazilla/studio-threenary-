# Aventureira — guarda-roupa volumétrico em camadas
A geometria é nova e construída a partir das medidas da captura/corpo vigente (unidade Lg e cortes de torso). Nenhuma imagem PNG foi projetada sobre a roupa. São superfícies trianguladas, coloridas por pigmentos no vértice e microtrama procedimental em coordenadas de repouso 3D.
Camadas independentes: camisa interna, colete, faixa diagonal bege, faixa escura, cintos de couro/fivela/ponteira, saia interior, dois painéis de saia, shorts, bolsa, faixas de pulso. Cada vértice é ligado à função N9 do rig corporal existente. Peças originais genéricas de camiseta/shorts são ocultadas realmente e seu recorte de pele desativado, não pintadas sobre o modelo.
```
python generate.py
python build.py <input-html> <output-html>
node prove.cjs
```
build.py injeta garments.json e garments.js no módulo existente sem alterar o conteúdo prévio. O seletor 'Roupa original · 10 camadas' permite desligar independentemente cada camada; os controles principais Camisa/Shorts mantêm a função geral. O JSON usa coordenadas de referência quantizadas em 0.1 pixel, cores RGB8 e índices uint16, comprimidos gzip.
Limitações: a roupa é ligada diretamente ao rig e possui dobras geométricas estáticas; não implementa solver de tecido dinâmico/colisão física para poses extremas. A visualização é uma reconstrução estilizada da referência, não reprodução fotométrica do tecido.
