# Aventureira — identidade restaurada
A base é Aventureira-Kuwahara-rosto-corrigido, a versão anterior às alterações na mandíbula, acrescida do cabelo e das camadas de roupa do processo já entregue. Não se usa a malha reconstruída e afinada que mudou a identidade.

A geometria original da cabeça e da união do pescoço, índices, poses e pigmentos do rosto são preservados. A única alteração visual é uma interpolação localizada de pigmentos na faixa da marca. Para ela, anchors.py mede os pontos da própria superfície original dos dois lados da marca, e local-pigment.js interpola os pigmentos existentes. Não há projeção de imagem adicional nem escultura de queixo/submento.

Para reconstruir, use o pacote anterior e a versão Kuwahara-rosto-corrigido, aplique as roupas com gaussian-aventureira-roupa-final/build.py e acrescente hair-runtime.js ao módulo compactado. Salve essa versão como original.html nesta pasta. Rode anchors.py e build-pigment.py. O JSON medido já está incluído.
