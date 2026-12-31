# Procedimento de trabalho

O agente executa o processo. Ao usuário basta indicar uma personagem e suas referências ou descrever a ideia. As instruções atuais delimitam o escopo. A skill também se aplica a correções localizadas, sem obrigar a gerar um GLB completo para um estudo parcial.

## Inicialização

Na raiz do projeto, use Python 3.10 ou posterior. A conferência estrutural usa a biblioteca padrão. As capturas usam Playwright para Python, Pillow e Chromium. O exemplo usa o shell Bash.

```bash
S=atlas/.agents/skills/atlas-personagens/scripts
python "$S/pipeline.py" iniciar nova --nome Nova
```

Preencha nova/ficha.json com origem, estilo, diferenças visíveis, partes preservadas e hipóteses. Aponte anterior_glb para uma identidade diferente do mesmo pipeline, por exemplo ../atlas/nara/Nara.glb. Caminhos da ficha são relativos à ficha. Para correções, compare também a versão anterior da mesma personagem visualmente. Não a trate como outra identidade. Registre por escrito se a referência pede a mesma anatomia.

## Montagem e inspeção

1. Use o mapa de ferramentas. Meça a referência antes de escolher as proporções. Salve referencia.json e o DNA corporal. Para prompt, documente os pontos escolhidos como direção de arte. Guarde vistas frontais da referência e do render sem distorcer a proporção. Alinhe por translação, rotação e escala uniforme. Confira silhueta, linhas das pálpebras, nariz, boca, mandíbula e paleta, com e sem mechas. Compare a largura de ombros, cintura e quadril em unidades de cabeça. Um retrato sem corpo deixa as medidas corporais inferidas.
2. Compile a partir das fontes locais, normalmente com node build.mjs na pasta da personagem, e exporte o GLB neutro pelo visualizador. Confira o exportado em leitor independente. O script de captura não cria personagens, não executa o build e não exporta o GLB.
3. Nos visualizadores compatíveis com a Eira 03, execute os comandos abaixo. O parâmetro `--comparar caminho/para/outra/referencia.json` é opcional e aceita outro arquivo de pontos da mesma convenção. Repita o parâmetro para múltiplos perfis e use a mesma lista ao fechar.

```bash
python "$S/capturar.py" nova/Nova.html nova/auditoria
python "$S/pipeline.py" conferir nova
```

O HTML offline deve expor window.test com view, pose, draw, expression e sceneAt, além dos botões hair, look, mesh e clay. Confira os índices de câmera e ação em capturar.py. Para outro visualizador, adapte o contrato. O verificador de GLB espera nomes do Atlas, 79 ossos, Caminhar e Acenar. Não declare aprovação para outro formato sem um adaptador testado.

4. Abra prancha.jpg e cada PNG de auditoria. As 19 capturas são amostras. Confira também a transição contínua e as poses críticas que o personagem suportar, como braço elevado, agachamento, abertura dos dedos e salto. Confira punhos, mãos e pés dos dois lados. Na cena Cobre procure deformação no sorriso, esclera com cor de pele, deslizamento da íris e mudança no retorno. Confira os dois perfis e o dorso em giro livre. Verifique o ajuste de DNA, o arraste direito e a alternância dos materiais. Registre testes indisponíveis.
5. Examine relatorio.json. A comparação numérica usa malhas locais em milímetros nomeadas Atlas · e Rosto com mesma ordem de vértices. O corpo usa os pontos abaixo de 1400 mm no referencial de montagem da Eira para excluir a cabeça. Adapte o corte para outra escala, idade ou postura. Mesmo número de vértices não assegura correspondência. A distância entre marcações mede as entradas. Nenhuma dessas medidas demonstra semelhança artística. Proximidade exige conferir a referência e justificar a decisão, sem deformar um modelo só para passar no teste.
6. Para cada item de revisao.json, preencha quadro com o nome de um PNG sem extensão e observacao com achado concreto, comparação e decisão. Use estado conferido apenas depois da inspeção satisfatória. Para defeito, deixe pendente, corrija na fonte, recompile e capture novamente. Registre uma falha recorrente no teste correspondente. Repetir a conferência com entradas modificadas arquiva a revisão anterior e exige nova inspeção.

```bash
python "$S/pipeline.py" fechar nova
```

A etapa fechar recusa itens pendentes. Não preencha aprovações em bloco. Guarde as fontes e as evidências junto da versão. A conferência de hashes detecta trocas de artefatos, mas não prova que um GLB foi exportado daquele HTML. Declare diferenças e limitações. Para entrega parcial, explicite a cobertura.

Os alertas de proximidade de 3 mm no corpo e 1 mm no rosto são heurísticas iniciais para este exportador. Igualdade até 0,001 mm interrompe a comparação entre identidades. Se o usuário pediu a mesma base exata, registre a exceção na ficha e não use esse modelo como comparador de identidades diferentes.

Consulte [o exemplo de marcações da Eira](exemplo-eira.json) para o formato dos dados. Marque cada nova referência do zero.
