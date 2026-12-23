# Aventureira — acabamento integral da pele
Entrada: **Aventureira-identidade-restaurada.html** (última versão, com identidade facial recuperada).

O novo passe de pintura espacial usa os pigmentos medidos no rosto e no braço frontal, amostras originais do volume Kuwahara, normais da malha em repouso e depósitos anatômicos suaves, ancorados em XYZ. As regiões que estavam chapadas recebem variação tonal nativa; mãos/pés recebem microgranulação anti-alias e sombreamento pigmentário, com os pigmentos de unhas preservados. A pintura permanece presa ao corpo durante o rig. Não se introduziu PNG, troca de geometria, alteração do rosto ou roupa.

O controle **Pintura integral da pele** permite A/B com o corpo anterior. As transições de punho/tornozelo e ombros foram calibradas para reduzir os contornos, sem remodelar as articulações. Eventuais degraus da geometria antiga não são eliminados por pintura.

Para reconstruir: coloque esta pasta ao lado do HTML de entrada e rode `python body-paint/build.py skin-runtime.js`. O arquivo resultante é autônomo; o script de auditoria usa Chromium e Playwright (adapte o caminho do executável).
