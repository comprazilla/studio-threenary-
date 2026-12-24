# Sora — reconstrução de identidade facial (V4)
Entrada: Sora 2D revisada V12, quatro folhas/captura própria preservadas. O usuário apontou que a identidade do rosto se perdeu. A folha frontal e perfil de rosto foi usada como medida, não como textura sobre uma máscara. A geometria compacta do corpo, índices, roupa e pesos do rig são literalmente os mesmos. Um patch localizado de 8.288 vértices craniofaciais (delta quantizado a 0,002 mm) deixa 41.710 vértices de pele de corpo inalterados; a cor corporal abaixo do pescoço também permanece idêntica.

## Alterações
- Inversão do remapeamento vertical acumulado que comprimia a distância olho–queixo; alinhamento à escala frontal/perfil original, sem reduzir ou crescer globalmente o corpo.
- Contorno da mandíbula ajustado pelas medidas da bochecha e queixo na folha; perfil ajustado a partir do contorno de pele segmentado do desenho. Suavização local de nariz, boca e queixo preservando marcos.
- Olhos independentes traçados individualmente do desenho, com íris oval em mel/âmbar, pupila alongada marrom, pigmento escuro da borda e reflexo superior. Pálpebras sobre a superfície ocular; sete expressões preservadas.
- Boca e detalhe do nariz seguem a superfície reconformada (grade de profundidade calculada da pele real). Linha do sorriso separada apenas em repouso, abertura de boca mantém as demais peças.
- Concha/helix da orelha recebe relevo e pigmento localizado. Franja realocada pela silhueta e máscara do desenho, central varrida à esquerda, sem projetar a foto.
- Auditado em frente/perfil/¾, pose neutra, expressões e poses. Auditor independente reconheceu a melhora frente e proporção, sem regressão grande, com limitações de perfil nariz/queixo e acabamento da franja/orelha. Não equivale à perfeição 2D.

## Reproduzir (mesmo diretório do estudo anterior)
A partir de sora-retorno/Sora-compact-data.json e sora-retorno/viewer-revisado.mjs (V12):
  python refazer-rosto.py
  python refazer-viewer.py
  node_modules/.bin/esbuild viewer-rosto.mjs --bundle --minify --format=esm --outfile=viewer-rosto.js
Empacotar: template-revisado.html + Sora-face-data.json + módulo viewer-rosto.js comprimido gzip; arquivo final Sora-rosto-v4.html.
Testes: auditar.cjs, teste-final.cjs, poses.cjs, resultado teste-rosto-final.log e rig-rosto-final-collisions.json.
Pose max agachamento conserva os 10 pares residuais top/pele já presentes na V12; shorts zero em sete poses, não altera roupa. GPU compute não introduzido neste estudo. 
