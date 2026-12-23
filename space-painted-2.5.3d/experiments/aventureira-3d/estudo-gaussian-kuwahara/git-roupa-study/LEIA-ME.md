# Aventureira — roupa original, rig atual
Entrada: **Aventureira-rig-movimentos.html**, versão com ombros corrigidos, pele integral, identidade restaurada e caminhada CMU.

Fonte conferida: https://github.com/comprazilla/studio-threenary-/tree/ad4c68bab22ad484ccd1d6d8ee5d4879d8e04173/space-painted-2.5.3d/experiments/aventureira-3d

- `roupa.mjs`: gera shorts, painel frontal esquerdo, painel frontal direito envelope, dois painéis traseiros e aba bege separada. Extraí somente esses nove elementos 3D; a geometria foi gerada pelo próprio código procedural do projeto, sem substituir a personagem.
- `palco.js`, função `pesos`: a transição quadril/coxa usa `smooth(y,935,1055)*smooth(abs(x)+max(0,y-1020),0,56)`. Túnica segue tronco/peito, cintos seguem quadril/tronco, faixas seguem cotovelo/pulso. Apliquei a regra aos componentes atuais e preservei a túnica com suas camadas independentes.
- O Git oculta o tronco e a coxa-base quando a roupa está vestida. Nesta integração os shorts antigos permanecem como forro fechado; somente a pele completamente coberta internamente é desativada durante o uso dos shorts e retorna imediatamente ao retirar a peça.
- A caminhada real e IK do pacote anterior são mantidas. Para o agachamento profundo, que não fazia parte de `animate()` do Git, adicionei transição contínua entre coxas no centro e folga corretiva da saia. Não há solver físico de tecido completo.
- Comparação de vídeo usa os mesmos tempos, ângulos e movimentos em ambas as versões, sem alteração do rosto.

## Reproduzir
Coloque este diretório ao lado de `rig-aventureira/` do pacote anterior. O HTML de entrada deve estar em `rig-aventureira/Aventureira-rig-movimentos.html`. A pasta `repo/` contém o checkout do commit acima (não distribuído neste zip). Rode `node git-roupa-study/generate-git-garments.mjs` para gerar os nove elementos, ou use o JSON incluído; depois rode `python git-roupa-study/build-git-drape.py`. O HTML resultante funciona offline. Os testes de movimento e controle usam Playwright/Chromium, ajuste o caminho do executável conforme necessário.
