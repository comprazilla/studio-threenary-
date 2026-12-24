# Spatial Paint — protocolo de evolução contínua

23/12/2026 • revisão 1 • projeto Studio/Spatial Paint

**A unidade de evolução é o método e seu código, não a troca de personagem.** Uma correção recorrente vira uma etapa padrão da construção, um teste de regressão e um critério de entrega. Uma nova personagem é reconstruída a partir das suas próprias referências, não de um rosto/corpo reaproveitado. Reusar o algoritmo validado não significa reusar a identidade.

## O que falhou no processo anterior
- Na Sora já existia um relatório de auditoria com estado explicitamente bloqueado e avisos de proporção/cabeça/pescoço. O mecanismo não estava ligado à decisão de entrega.
- Na Eliana, o teste anterior à entrega confirmava botões de camada, zoom e ausência de erros JavaScript. Isso não certificava o caimento. O teste de folga aproximada verificava vértices em repouso; não detectava necessariamente interseções no meio de um triângulo ou entre duas poses.
- Não confundir passar um teste técnico com qualidade artística. A referência original e a última versão visualmente aprovada são as âncoras. Uma entrega anterior não é aprovação do usuário.

## Ciclo obrigatório
1. **Recuperar código e a última revisão exata.** Ler o pipeline anterior, histórico de defeitos e testes antes de gerar. Registrar hashes da referência, versão do método, arquivo de origem e diferença do código. Se o computador perder arquivos, recuperar o checkpoint; nunca começar por uma versão antiga silenciosamente.
2. **Construir com os procedimentos já aprendidos.** Perfil primeiro (Loomis, contornos, marcos); frente à mesma escala; olhos, orelhas, nariz e queixo regionalmente; volume contínuo em argila; mãos e pés corretos; pintar em 3D o conjunto inteiro; preservar cabelo e roupas como camadas reais. Mínimo de 150 marcos por vista quando o detector e a referência permitirem (registrar se não).
3. **Revisar na versão real do visor**, com a referência alinhada, controle de zoom e órbita. Inspecionar em frente, perfil bilateral, 3/4, costas e regiões próximas, tanto tinta quanto argila/malha. Só comparar quantitativamente a mesma referência/pose/câmera; não inventar a vista que não existe. Usar o ambiente de auditoria existente internamente, não mostrar um painel ao usuário.
4. **Testar movimento contínuo**, não só posições-chave. O corpo tem de retornar ao repouso sem alteração. Ombro com braço baixo e alto, cotovelos e dedos, marcha, agachamento, rosto por 10 segundos. A pele e a roupa se movem assumindo camada/rig separado; ocultar pele não resolve colisão.
5. **Subagente independente audita o candidato exato**, com referência e baseline, sem ser instruído a aprovar. Avalia todas as regiões e testa o visor/poses. Ele reporta bloqueadores com evidência, não só logs. Cabe ao autor corrigir, pedir nova checagem das alterações e retestar outras regiões.
6. **Registro e bloqueio de entrega.** Preencher o manifesto do candidato com evidências e resultados, rodar o gate e arquivar os fontes/referência/artefato exatos. Qualquer falha, não testado ou revisão desatualizada bloqueia a palavra "finalizado" e a entrega como final. Se uma limitação impedir avançar, comunicar exatamente a limitação; não substituir a auditoria pelo usuário. Protótipo solicitado continua identificado como protótipo.

## Matriz de aceitação (cada linha tem evidência e resultado)
| Região | Teste obrigatório | Reprova se |
|---|---|---|
| Identidade / proporções | Referência alinhada, frente, perfil, 3/4, comparação crânio/olho/queixo/nuca e proporção corpo | cabeça desproporcional, mudança de identidade; escalar a cabeça inteira para esconder crânio errado |
| Orelhas | Argila e tinta, ambos os lados, frente e perfil, volume da concha e junção | placa plana/descolada, posição/altura/forma errada |
| Olhos / nariz / boca | Ampliação e perfil; órbita, globo, pálpebras e narinas/lábios com geometria; olhar/piscar | tamanho diferente, olho esmagado, máscara, lábio/nariz borrado ou só projetado, olho vazando |
| Mandíbula e pescoço | Frente/perfil/costas, argila e tinta, união contínua | papada criada por correção de marca; linha/seam de pescoço, pescoço deslocado |
| Ombros e braços | A/V e repouso; elevação progressiva de ambos os braços e retorno; argila + tinta + roupa | ponta, axila colapsada, busto segue braço, pinçamento, pele/tecido atravessam |
| Mãos | Ambas as mãos: palma, dorso, perfil, punho, flexão individual e pegada | dedos colados, faltantes, invertidos, unhas sem forma, polegar/punho errados |
| Pés/calçados | Frente, perfil, costas e planta quando aplicável; marcha e apoio | calcanhar sai do contorno, dedos/tornozelo errados, pé flutua/passa pelo piso |
| Pintura integral | Zoom, 360°, corpo/face/mãos/pés/nuca, cor/iluminação distintas, argila e tinta | cinza, manchas/linhas, bordas de máscara, borrão, pintura só frontal; mudança arbitrária de paleta |
| Roupa | Peças isoladas reais, espessura, aberturas, corpo intacto; busto/costas/axila/quadril/coxa | tecido enterrado na pele, corpo escondido para simular folga, peça sólida sem aberturas, colisão em repouso ou movimento |
| Cabelo | Separado da cabeça, volume e caimento pela referência, nuca/perfil, movimento | carapuça uniforme, fios/placas soltos, cabelo fundido à cabeça |
| Rig corporal | Marcha com apoio, braços, agachamento, mãos; amostras intermediárias e retorno neutro | rig travado, pé escorrega, deformação incorreta ou muda repouso |
| Rig facial universal | Susto, sorriso, piscar E/D independentes, bico, contrair nariz, tristeza; 10 s contínuos | deformação exagerada, olho amassa, boca vaza, perde neutralidade ou identidade |
| Visor | Arquivo exato, sem erros, tela única, zoom/órbita, argila/wire, camadas e poses | não funciona offline, zoom travado, UI de auditoria entregue como personagem |
| Regressão | Mesmo personagem: candidato x último estado aprovado por região; novo: método/testes e benchmark de qualidade | perde algo corrigido (inclusive o que o usuário NÃO voltou a mencionar) |

**Interseção de roupas:** pelo menos duas classes de teste: (a) triângulos completos da roupa e da pele, incluindo interior, com corpo e máscara de ocultação desativada; (b) movimento com amostras intermediárias e refinamento em regiões de risco, não apenas extremos. Para garantia contínua são necessários testes de colisão contínua/limites de deslocamento; amostragem discreta tem limite declarado. Medida por vizinhança de vértices apenas é triagem, não aprovação. Testar também geometria totalmente contida sem cruzar a superfície. Localizar pares de triângulos/ângulo/pose e corrigir antes de aprovar.

## Aprendizado acumulado
A tabela deve crescer com cada novo erro: sintoma, causa, mudança no código reutilizável, caso de teste que falhava, resultado antes/depois, região preservada. Não remover teste para fazer passar. Se a correção for de um único personagem (por exemplo, proporção específica), salvar a lógica reusável e os parâmetros específicos separados.

## Executar os testes (este checkpoint)
- `python -m unittest discover -s evolucao-personagens -p test_gate.py -v`: testes do próprio gate, incluindo erro regional, relatório reprovado e revisão/hash desatualizados.
- `python evolucao-personagens/gate.py evolucao-personagens/eliana-gate.json`: retorna código diferente de zero para o candidato real reprovado. Reapontar o manifesto para o novo candidato e evidência, mantendo os testes. A lista não substitui revisão visual.
- `python evolucao-personagens/collision_audit.py --data folha-3d-teste/final/eliana-separate-data.json --out neutral.json`: compilador g++, NumPy. Testa casos sintéticos e interseções de triângulos em repouso.
- `node evolucao-personagens/export_poses.cjs folha-3d-teste/final/Eliana-camadas-separadas.html /tmp/eliana-poses`: Playwright + Chromium; adaptar o caminho da instalação de Chromium ao ambiente. Instrumenta somente a leitura da geometria do HTML exato. O exportador gera binários de triângulos em posição deformada.
- `g++ -O3 -std=c++17 evolucao-personagens/collision.cpp -o collision`: comparar binários `./collision /tmp/eliana-poses/raise100-skin.bin /tmp/eliana-poses/raise100-top.bin` etc. Os resultados das 12 amostras estão em colisao-eliana-poses.json. A seguir acrescentar teste de volume contido e colisão contínua adaptativa; não retirar os testes atuais.
- O teste anterior da Sora está preservado como exemplo de relatório que não pode ser ignorado.

O arquivo de procedimento e os testes precisam ser recuperados antes da próxima geração; a aprovação não é herdada porque o arquivo foi entregue. Este checkpoint contém os fontes disponíveis da última geração, o HTML exato anterior/atual, dados de entrada, a revisão independente e os testes do gate. Não é promessa de que todos os passos históricos podem ser regenerados do zero: etapas recuperadas do HTML foram mantidas como ponto reprodutível.
