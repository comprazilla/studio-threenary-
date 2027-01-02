# Elin · teste de reprodução do Atlas

![Repouso, vogais, perfil, movimento e GLB reaberto](Fala.jpg)

## Tarefa para o Dot

Reconstrua o busto da atendente da guilda apenas pelos fontes. Use uma cópia de trabalho limpa. Deixe Elin.html e Elin-fala.glb do repositório apenas para comparação. Informe os comandos executados, as diferenças visuais e qualquer etapa que não conseguiu verificar. Não altere a identidade para fazer o teste passar.

No diretório atlas/elin, com Node 24 e npm, execute

```sh
npm ci
npm run build
sha256sum Elin.html
```

O HTML esperado tem SHA-256 `1cd5deeb97c8b5a6202b491718c0d2f680feb54d448adeb0fccfcdfdc20dd50d`. O build concatena main.js e viewer.in em app.js e empacota tudo com index.in. Use as dependências locais deste diretório. A versão de Three.js usada aqui é 0.179.1.

## Teste da fala e exportação

Use Python 3 com Playwright e Chromium. Em Linux, o teste procura chromium no PATH ou usa CHROMIUM com o caminho do executável. Sem navegador de sistema, instale o Chromium do Playwright.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 fala.py check
python3 fala.py export
```

check gera capturas, exporta em memória e reabre o GLB. export também grava Elin-fala.glb. Confira o objeto Rosto, os controles jawOpen, mouthPucker e mouthStretch e o clipe Saudacao de 2,59 s. Compare voz6.jpg em repouso, voz0.jpg em A, voz2.jpg em O, voz4.jpg em I, voz3.jpg de perfil, voz1.jpg em argila, giro.jpg e fala-glb.jpg com a prancha acima. Inspecione a continuidade sob o queixo até a garganta, o contato dos lábios em repouso e possíveis dentes atravessando os lábios. Registre falhas mesmo quando o teste automático passar.

No navegador, abra Elin.html e clique em Falar. A síntese depende da voz pt-BR disponível no dispositivo. A animação segue tempos manuais para “Olá! Bem-vindo à guilda.” O GLB não inclui áudio. A função window.articular(abertura, arredondamento, largura) aceita valores de 0 a 1.

## Como a forma foi construída

1. DNA.json documenta a leitura manual e as regiões inferidas. pontos.js contém os contornos efetivamente consumidos. A frente usa x relativo a 663 e o perfil usa profundidade relativa a 1380. As pranchas originais não estão incluídas.
2. Em main.js, face e pt interpolam as seções e aplicam o relevo. A mandíbula continua até o pescoço com vértices compartilhados e pesos progressivos. Confira em três quartos se a mudança de seção abaixo do nariz criou um vinco.
3. A linha de contato labial se divide em dois arcos ligados nas comissuras. A cavidade, a arcada e a deformação foram inferidas. Não há língua independente. As posições relativas dos três controles ficam na mesma malha facial.
4. peruca.js e pincel.js constroem o cabelo. viewer.in controla a câmera, o olhar, a fala e o exportador.

Este teste mede a reprodução pelos fontes. Para testar outra identidade, trace novamente frente, perfil, olhos, nariz, lábios e mandíbula e recalcule os parâmetros específicos em main.js. Editar apenas DNA.json não recria a personagem. O modelo atual não automatiza a medição da referência nem a escultura localizada.
