# Aventureira — estudo Gaussian, Kuwahara espacial e rig corporal

**Entrada independente do Studio.** Este experimento não substitui a Aventureira3D existente, não altera o palco da aplicação, as rotas, os componentes React, os assets públicos nem a UI do Studio.

## Abrir e testar

Abra [Aventureira-roupa-git.html](Aventureira-roupa-git.html) no navegador com WebGL2. O arquivo é autônomo (não precisa baixar modelos ou módulos durante a execução). Use pintura/argila/wireframe, o controle de alternância da pintura integral, as camadas do traje e o seletor de ações. Há caminhada com captura CMU, braços, agachamento, pés, mãos e sete expressões faciais. Em movimento, o controle **Ossos** mostra as juntas que dirigem a superfície; **Deslocar** habilita a translação da caminhada e **Piso** auxilia na avaliação de contato.

O vídeo [comparação de roupa](provas/Aventureira-comparacao-movimento-roupa.mp4) usa os mesmos movimentos e câmeras antes e depois da integração dos painéis do Git.

## Reconstruir com os arquivos versionados

Python 3.10+ (biblioteca padrão):

```bash
python build-study.py --verify
```

A saída fica em `build/Aventureira-roupa-git.html`, ignorada pelo Git. `--verify` compara a fonte descompactada e todos os blocos de dados com o HTML publicado. O resultado pode ter bytes gzip diferentes, mas o conteúdo normalizado deve ser idêntico. O teste **passou** na preparação deste commit. O HTML existente no diretório não é sobrescrito pelo comando padrão.

Para verificar interatividade com Chromium: instale Playwright/Chromium no ambiente de teste (`npm install --no-save playwright && npx playwright install chromium`) e rode `node git-roupa-study/controls-check.cjs`. Se necessário, configure `CHROMIUM_EXECUTABLE` para um executável Chromium já instalado.

## Estrutura

| Caminho | Função |
|---|---|
| `inputs/` | Checkpoint exato Kuwahara anterior à intervenção de identidade, comprimido. |
| `historico/` | Fontes das etapas de captura, camadas, extração, olhos, RBF e Kuwahara. |
| `stages/` | Roupa e cabelo gerados separadamente; correção local da marca, sem remodelar o rosto. |
| `body-paint/` | Pintura integral ancorada ao espaço de repouso. |
| `rig-aventureira/` | Ombros, retarget CMU, cinemática inversa, ossos e vinculação de roupa. |
| `git-roupa-study/` | Shorts e painéis de saia gerados por `roupa.mjs`, regra de pesos de `palco.js`, adaptadores e testes. |
| `provas/` | Comparações visuais e vídeos de execução. |
| `pipeline.json` | Ordem executável, proveniência, versões, medidas e hashes dos artefatos. |

O build reproduz o resultado **a partir do checkpoint de pele Kuwahara**. Os scripts históricos registram as tentativas anteriores; alguns dependiam de intermediários da sessão de pesquisa que não estão todos neste repositório. Não se afirma que a captura inicial até o resultado possa ser regenerada em um único comando sem esses intermediários.

## Limitações e próximas correções

- A captura inicial usa somente duas vistas: costas e oclusões são inferidas, não escaneadas. Não é treinamento de 3DGS multivista.
- O modelo tem malha e rig funcionais, mas não retopologia de produção. Mãos, pés, piscadas e expressões ainda podem ser aperfeiçoados.
- As roupas são itens separados, com pesos e folgas corretivas, não um solver físico de tecido completo. A pele totalmente coberta pelos shorts é ocultada de maneira reversível; a malha continua disponível quando a peça é retirada.
- A aparência do rosto foi preservada; não usar o refinamento de relevo/mandíbula rejeitado como base. Não mascarar erros com recortes, imagem plana ou troca de personagem.

O estudo técnico detalhado está em [docs/20_ESTUDO_AVENTUREIRA_GAUSSIAN_KUWAHARA.md](../../../../docs/20_ESTUDO_AVENTUREIRA_GAUSSIAN_KUWAHARA.md).

**Movimento:** dados da Carnegie Mellon University Graphics Lab Motion Capture Database, captura 08_03, obtida via [gbionics/cmu-fbx](https://huggingface.co/datasets/gbionics/cmu-fbx). Banco criado com financiamento NSF EIA-0196217. Apenas movimento foi importado; nenhuma malha pronta da personagem foi utilizada nessa etapa. As condições da CMU estão em https://mocap.cs.cmu.edu/.
