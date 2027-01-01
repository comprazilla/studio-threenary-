# Antes de desenhar a malha

O agente lê a imagem. O programa escolhe a técnica a partir das respostas do agente. Um nome, a espécie, o gênero ou o estilo gráfico não definem o método. A mesma pessoa pode precisar de outra topologia em uma etapa de animação.

1. Rode `python fluxo.py iniciar estudos/Nova --imagem retrato.png`. Sem arquivo local, omita a imagem e registre leitura manual. Não abra as receitas anteriores ainda.
2. Em DNA.json, preencha origem, inferido e decisao. Em evidencias escreva o que identifica os olhos, o nariz e a mandíbula na referência. Inclua medidas ou relações visíveis, e onde exatamente os planos mudam. Frases genéricas não explicam a escolha.
3. Responda às cinco perguntas abaixo com true ou false. Se faltar evidência, mantenha null até reexaminar a referência. O agente faz a leitura sem devolver o formulário ao usuário.
4. Rode `python fluxo.py orientar estudos/Nova`. O comando imprime a razão e escreve molde.json com a estrutura da rota. Aplique os campos do molde ao DNA.json preservando as leituras. Se a decisão mudar, reconstrua os dados específicos da nova técnica.
5. Siga o guia indicado e rode `python fluxo.py rodar estudos/Nova`. A execução recalcula a rota e grava escolha.json. Uma falha de triangulação ou de medidas deve ser corrigida na origem. Não troque de técnica apenas para terminar.

| Campo | Pergunta concreta |
|---|---|
| assimetria_estrutural | A diferença entre lados muda o volume ou a silhueta a ponto de impedir o espelhamento? Desconsidere sombras, cabelo e tatuagem. |
| aberturas_reais | A prova exige cavidades abertas na malha bruta ou boca articulada? Para globos móveis com remoção posterior da ilha ocular, use palpebra_com_borda e consulte [AJUSTE.md](AJUSTE.md). |
| palpebra_com_borda | A identidade depende de a borda do olho coincidir com um percurso específico na malha? Compare os cantos e a abertura sobre a íris. Um olho pequeno também pode exigir essa borda. |
| arestas_guiadas | Alguma linha precisa virar aresta contínua para manter um plano? Trace o caminho da asa nasal, da boca ou da quina malar. Uma mudança só de pigmento pede pintura. |
| secoes_continuas | É possível descrever fielmente a forma por larguras e profundidades em cortes sucessivos, mais relevos locais? Teste na altura dos olhos, base nasal e ângulo da mandíbula. |

As primeiras duas condições têm prioridade e interrompem estes motores. Nesse caso, documente a limitação e desenvolva uma solução específica. Se há exigência de borda ou caminho, use [contornos](CONTORNOS.md). Só siga para [anéis](CADERNO.md) quando os cortes forem suficientes. Sem sustentação para nenhuma das rotas o processo para. A saída de orientar é uma recomendação baseada nas declarações. O programa não verifica se o texto descreve corretamente a imagem.

## Conferência que pode invalidar a decisão

Confira em argila e malha, sem pelos, com a câmera alinhada. Anote em revisao.md a medida desejada e a obtida para cada traço decisivo. Registre o que é inferência. Se a pálpebra perdeu a inclinação, procure a aresta no modo Malha. Se os cortes atravessam o traçado, reavalie arestas_guiadas. Se a borda está certa e a sombra errada, examine profundidade e luz antes do pigmento. Se a silhueta condiz mas o rosto lembra outro personagem, compare nuca, largura das asas nasais, distância nariz–boca e seção do queixo. Repita em três quartos. Não force diferenças que a referência não possui.

![Violeta e Cinza com suas respectivas malhas](Rotas.jpg)
