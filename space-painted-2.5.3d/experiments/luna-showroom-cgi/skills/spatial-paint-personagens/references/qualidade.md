# Registro cumulativo de erros e critérios de aprovação

**Não entregue como personagem final enquanto qualquer trava aplicável falhar.** Use `gates.json` como contrato da execução. Para correção local, as outras regiões não devem mudar e exigem ao menos smoke/neutral/controle. Se experimentar um método, identificar saída como teste, limitar escopo e declarar falhas. Um checklist preenchido sem evidência não vale.

| Trava | Falha que não deve voltar | Como verificar / corrigir |
|---|---|---|
| REF | Imagem errada, personagem confundido, cabeça/corpo de outra identidade, teste do zero usando pronta | Compare fonte/ID e medidas; leia código e checkpoint correto antes de executar; criação usa método, não modelo pronto. |
| CAP | Supor que 2D é a causa ou que render 3D fornece todos os ângulos; usar Gaussian já pronto | Captura nova dos mesmos inputs; 150 landmarks por vista quando suportado, DoG/contorno, informação ocluída declarada; comparação controlada. |
| SCALE | Cabeça desproporcional, crânio inflado, pescoço incorreto ou perfil sem relação com referência | Escala comum, lateral primeiro/frontal segundo; relação topo–queixo e corpo/piso; corrigir perfil real, não diminuir toda cabeça. |
| FACE | Nariz contornando tudo, boca/mandíbula/papa inchada após corrigir uma marca, amassados | Argila, perfil e ¾; esculpir localmente nariz/narinas e queixo; preservar boca e identidade. Ver também pescoço e maxilar. |
| EYE | Olho esticado, globo deformado para encaixar, íris genérica, branco exagerado, delineado confundido com abertura | Segmentar abertura/íris/tinta individualmente, perfil de profundidade, overlay da máscara renderizada, recorte com cantos/curvas, olhos invariantes; não aceitar IoU como arte completa. |
| LID | Pálpebra amassa olho, branco/íris vazam, fechamento fica irregular, linha grossa quadrada | Meio/fim dos blinks L/R isolados, globo não deforma; cílios afunilados, linha contínua, sem oclusão indevida de franja. |
| EAR | Orelha volumosa, lobos amassados, sem concha ou deslocada | Argila frente/perfil/¾ e volume/posição do desenho; concha/helix, ligação ao crânio. |
| JAW-NECK | Linha branca/escura, marca ou emenda na nuca e pescoço, queixo inchado | Argila e tinta em perfil, baixo do queixo e giro; linha de maxilar sobe à orelha e linha sob queixo é distinta; correção local. |
| BODY | Personagem mais cheinha/sem curvas do desenho, pele costurada, formas repetitivas | Proporção frontal/perfil/dorsal; volumes suaves, corpo único e forma coerente, sem copiar outro personagem. |
| SHOULDER | Ombro pontudo, degrau, braço levantando muita pele do busto | Testar A, V, braços elevados e abaixamento; clavícula/escápula/ombro suportam movimento; pesos excluem busto. |
| HAND | Mão achatada, dedos tubulares, faltantes, polegar errado, sem unhas/palma | Ambos lados, cinco dedos separados, polegar, palma/dorso, falanges e unhas; abrir e fechar; detalhe não apenas mancha. |
| FOOT | Pés deformados, calcanhar para fora, dedos colados ou sem dedos/unhas, arco errado | Frente/perfil/arco/calcanhar/sola, cinco dedos quando visíveis, tornozelo e apoio; teste caminhada/agachar. |
| MESH | Nevoeiro, listras, máscara/chapas cruzadas, malha amassada, fios inúteis | Argila/wireframe, giro 360°, malha contínua, sem duplicatas/espigões/auto-interseção. Gaussian não equivale a malha. |
| PAINT | Máscara frontal, perda de qualidade no zoom, diferenças bruscas de tinta/cor/brilho | Pintura real integral 360°, pele frente/trás mesma linguagem, detalhes em zoom; tom calibrado com fonte, sem fotografia colada. |
| PAINT-EDGE | Áreas cinzas braços/pés, linhas de contorno, costuras brancas/pescoço | Checar dentro/fora braço, laterais dos pés, dorso e nuca, face/pele; tirar cabelo e roupa e testar em todas as vistas. |
| HAIR | Cabelo capacete, franja invade olhos ou corta silhueta, mechas rígidas | Cabelo separado e removível, cabeça correta careca; giro e zoom: volume, mechas, raiz, pontas, colisão em movimento. |
| CLOTH | Roupa está dentro do corpo nas costas/busto, roupa genérica/outra camiseta inventada, roupa projetada | Camada vestível, base separada, offset positivo, aberturas e espessura, costuras/dobras pintadas no tecido; comparação ao traje original. |
| CLOTH-DYN | Roupa enrijecida, barra triangular ou entra na pele no movimento | Teste de colisão e visual ao elevar braços, caminhar/agachar; elasticidade, camada acompanha pose; detectar atravessamentos. |
| RIG | Rig inadaptável, personagem deformado para encaixar no rig, ossos sem dedos | Contrato de nomes e landmarks, pesos normalizados, hierarquia, regiões independentes; adapte rig à forma, nativo. |
| EXP | Expressões básicas que têm de ser refeitas em cada personagem; rosto deformado/salto | Sete expressões nativas, clipe contínuo ~10s, independentes, retorno neutro; olhos/boca/nariz, smile e tristeza. |
| WALK | Caminhada travada/robótica, pés deslizando, braços/torso em bloco | Várias passadas, contato real, balanço, COM e joelhos flexíveis; retarget mocap e teste em ¾/perfil; não fingir com loop de imagem. |
| SQUAT | Meia pose rígida, degrau do quadril/coxa, pontas triangulares na entreperna, pé levantado | Agachamento coerente e profundo, pés apoiados, tornozelo/joelho, braços e tronco; ver vestido/shorts em perfil e argila. |
| COLL | Interseções de roupa/cabelo e corpo ou autointerseção | Amostrar clipes, contar e localizar encontros críticos; repetir depois de otimização/correção. Zero pares não prova arte. |
| REGRESS | Regressão após otimizar, mudar pintura, corrigir nariz/quadril ou olho | A/B na mesma altura, pose, iluminação/ângulo; regiões intocadas verificadas por comparação de posições, bytes/pesos, e visual; preservar benchmark. |
| PERF | Peso inútil, muitos polígonos, dizer GPU sem ser ou comparar splats vs triângulos | Contagem real por representação/peça, MB, FPS e backend real; teste antes/depois com mesma qualidade, sem prometer 90%. |
| VIEW | Entregar UI vazia, só prints ou três vistas impossíveis de zoom | HTML/visor interativo funcionando com orbit/zoom, argila, mesh, roupa/cabelo e poses; sem erros JS; comparativos separados, concisos. |
| AUDIT | Passar erro óbvio ao usuário, aceitar métrica falsa ou só analisar prints | Uma auditoria independente com inputs, modelo e controle; corrigir apontamento e rodar novamente. Se indisponível, dizer que não foi feita. |
| REPRO | Recomeçar mesmo erro por perda dos arquivos, zip incompleto | Fonte, dependências, entradas, etapas/scripts executáveis, parâmetros, testes, resultados, versões, README/manifesto; conferir execução pelo entrypoint. |
| LEARN | Fazer outro personagem com problema idêntico; correção só no artefato | Registrar defeito + causa + alteração de método + teste/verificação; integrar fonte reutilizável, atualizar skill e documentação quando solicitado. |

## Ordem do ciclo
1. Execute etapas até o estado atual poder ser inspecionado.
2. Marque gates, evidências e falhas; para cada falha anote região, vista/pose, hipótese, diferença frente à referência e correção.
3. Corrija a fonte (não o screenshot), reexecute a etapa afetada, reabra o visor e as poses que podem regredir. Compare byte/forma quando possível. Audite novamente e pare de modificar regiões aprovadas.
4. Se o resultado não atinge qualidade de referência ou piso da primeira Sora, diga exatamente a diferença; não faça o usuário repetir erros já detectáveis. Não chame um teste parcial de finalizada. Se houver limitação real, entregue o teste rotulado e a pendência específica; não esconda defeito atrás de contagem de vértices.

## Evidência vinculada à versão
Para cada entrega, `artifact_path` deve apontar ao arquivo real auditado no pacote e `artifact_sha256` deve ser seu hash. `gates.py fingerprint arquivo` calcula o hash; cada prova tem `path`, `kind`, `finding`, `sha256` e `artifact_sha256` da saída inspecionada. Se recompilar, gerar novas provas ou repetir verificações e vinculá-las explicitamente; o helper rejeita hashes divergentes. A verificação reduz uso acidental de prova antiga, não prova que quem escreveu a conclusão foi realmente independente.
No personagem careca por design, o gate HAIR passa somente quando comprovar ausência correta de cabelo e crânio/nuca limpos contra a referência; não inventar peruca. Para peças sem roupa visível conforme escopo adequado, validar camada de base e inventário compatíveis em vez de criar traje não solicitado. Registrar aberturas esperadas por peça (ex.: regata gola + cavas + barra; shorts cintura + duas pernas; vestido gola + mangas se houver + barra); confirmar loops/limites e espessura. Para colisões dinâmicas, amostrar pelo menos início, intermediários (25%, 50%, 75%) e extrema/fim de cada movimento quando possível; aumentar amostragem em regiões de risco.


## Gate showroom acrescentado (Luna CGI)
Consulte [refino de showroom](showroom.md). Antes de roupa, exigir punhos e tornozelos sem degrau, dedos individuais bem separados, placas de unha com volume, rig real por dedo dos pés, continuidade maxilar/pescoço e albedo da nuca/garganta sem sombra fixa. Modo anime e CGI devem alternar sobre a mesma geometria, não sobre imagens ou cópias de identidade. Faça teste estrutural e visual; reprovar "showroom final" se houver falhas evidentes.
