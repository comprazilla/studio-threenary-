---
name: atlas-personagens
description: Criar, adaptar ou revisar personagens 3D no Atlas e Spatial Paint, com referência ou prompt. Usar em pedidos de personagem, identidade facial, anatomia, cabelo, pintura, traje, rig, expressão e correções neste projeto.
---

Nos estudos faciais por referência leia [a decisão de topologia](../../../pipeline-facial/ESCOLHA.md) antes dos exemplos. Registre evidências da imagem em decisao e execute fluxo.py orientar. Preserve a rota de contornos quando os traçados exigirem arestas. Não adote anéis por padrão.


# Personagens do Atlas

**Se houver imagem, siga a imagem.** O rosto e a silhueta vêm da referência atual. Mesmo estilo não implica mesmos olhos, nariz, queixo, tom de pele, cabelo ou proporções. Reutilize os geradores e as ferramentas já desenvolvidas. Nunca escolha uma cabeça pronta pela conveniência de já estar animada. As instruções atuais do usuário prevalecem.

## Origem da cabeça

Com referência visual, a cabeça começa vazia. Só use uma cabeça pronta, adapte um crânio existente ou gere uma cabeça por conta própria se o usuário pedir isso explicitamente. Descarte a cabeça provisória do manequim. Construa da referência o contorno craniano, as órbitas, o nariz, as bochechas, os lábios, o maxilar, o queixo e as orelhas. Reutilize ferramentas e rig. Registre as vistas inferidas. Em pedidos de pintura espacial, as pinceladas com profundidade definem o volume antes da triangulação. A cabeça e o pescoço devem compartilhar vértices e pesos na junção. Confira a continuidade sem gola, em argila, em movimento e no arquivo exportado.

## Estudo de rosto por referência

Para estudos faciais do tipo Cinza, consulte o [pipeline facial](../../../pipeline-facial/README.md) e o [caderno de construção](../../../pipeline-facial/CADERNO.md). Comece com uma ficha vazia. O agente registra as medidas e inferências da arte atual e executa o fluxo. Os exemplos são provas de reprodução de uma identidade específica. Confira em argila antes de fechar a pintura. O rig de estudo tem dois ossos e exige integração separada para o corpo Atlas.

## Antes de criar

1. Localize a última versão funcional, as referências e o código. Leia [o mapa das ferramentas](references/ferramentas.md). Aplique também a skill Spatial Paint Personagens quando disponível. Preserve uma cópia anterior. Em correções, delimite a região. Se o pedido é sobre pele ou rosto, preserve traje, acessórios e movimento. Inspecione o restante e sinalize defeitos fora do escopo.
2. Inicie uma ficha conforme [o pipeline](references/pipeline.md). Preencha você mesmo a partir da conversa. Registre o que distingue a identidade, o que fica intacto e o que precisou inferir. Em criação por prompt, defina primeiro a silhueta, as proporções e a paleta. Evite pedir ao usuário dados já disponíveis.
3. Uma prancha com rosto ampliado e roupa separada normalmente pede uma personagem completa no corpo Atlas. Dispense uma segunda imagem careca ou descalça. Entregue só o busto quando o escopo pedir. Para um estudo de parte, use apenas as verificações relevantes e declare a cobertura.

## Construção

- Oriente os volumes pela arte. Meça testa, órbitas, cantos internos e externos, abertura de cada pálpebra, íris, sobrancelhas, ponte, base e perfil nasal, lábios, zigomáticos, mandíbula, queixo e orelhas. Preserve assimetrias, formato e atitude em repouso. Teste sem cabelo e sem pintura. A expressão neutra pertence à personagem. Retargete a sequência sobre ela.
- Aplique medidas próprias ao gerador feminino ou masculino. Ajuste estatura, proporção cabeça/corpo, pescoço, inclinação e arco dos ombros, tórax, cintura, costas, quadril, membros e distribuição de volume. Reconstrua volumes a partir do repouso ao mudar parâmetros. Evite achatar o busto. Use mãos e pés da biblioteca quando coerentes, variando escala, forma e inserção. Confira as junções em movimento e diferencie sobreposição de solda.
- Use a paleta da imagem sob luz neutra. Pinte do couro cabeludo à sola, incluindo orelhas, pescoço, dorso, palmas, unhas e dobras. Para acabamento inspirado na Fortiche, modele planos de luz e sombra e pinceladas direcionadas por região. Evite ruído uniforme, brilho plástico e filamentos. Construa mechas a partir das raízes com massas, vazios e pontas. Verifique perfil e nuca.
- Reaproveite a construção modular do Atlas. Se o traje estiver em escopo, separe peças, deixe mangas abertas e siga a silhueta. Ajuste pesos, molas e retenção no tórax. Mantenha a base inspecionável. As botas seguem o pé. Confira a cintura, o corretivo da dorsal, ombro e antebraço, punhos e dedos. Nas personagens femininas, mantenha a cena da Cobre de 8 s e os controles individuais, salvo direção diferente.
- Preserve pan com botão direito, giro, zoom, câmera livre, base, cabelo, argila e malha. Verifique todos esses modos diretamente.

## Revisão antes de entregar

Compare render frontal e referência alinhados, depois a versão anterior e uma identidade diferente do acervo sob a mesma câmera. Inspecione sem cabelo e em argila para detectar rostos ou corpos reciclados. Sem imagem digital acessível, registre os pontos manuais e a incerteza. Nunca apresente DoG como captura automática, ou uma imagem frontal sobreposta como volume resolvido.

Abra as capturas individuais. Confira fundo dos olhos, sorriso, boca sem bordas espúrias, punhos, polegares, indicadores, dedos e perfil baixo do peito do pé. Confira costas, costuras e silhueta durante os movimentos. Corrija defeitos observados dentro do escopo e repita os testes. Cada falha recorrente deve ganhar um teste ou critério de inspeção. Arquivos existentes, contagem de triângulos e distância numérica entre modelos não demonstram qualidade artística.

Entregue o HTML testado, vistas comparáveis, GLB e fontes quando pertinentes. Declare medições manuais, regiões inferidas e diferenças entre HTML e GLB. Deixe explícitos os testes pendentes. Preserve o trabalho sem publicar externamente sem autorização.

## Ajuste de identidade e expressões

Para contornos com olhos independentes, leia [Ajuste facial](../../../pipeline-facial/AJUSTE.md). Compare a versão anterior e os traços manuais com a mesma câmera. Registre divergências por vista. Use os marcos 2D de MediaPipe ou GNM como diagnóstico quando úteis. Preserve a identidade da prancha. Teste piscada intermediária, olhar, sorriso, giro e reabertura do GLB antes de aprovar.

## Cabelo pintado em camadas

Para cabelo com rede e faixas, siga [Cabelo pintado](../../../CABELO.md). Preserve o rosto conferido. Redesenhe implantação, risca, trajetórias e paleta a partir da referência atual. Capture também o topo. Confira a cobertura da coroa e da nuca, o retorno das pontas e as raízes fixas após exportar.
