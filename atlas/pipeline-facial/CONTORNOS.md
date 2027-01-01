# Contornos · triangulação guiada

Use a convenção de coordenadas do CADERNO, seção 1. Nesta rota os dados de profundidade e as ilhas de pintura são próprios. O assistente de anéis não é chamado. Rode orientar, preencha o molde e use validar e rodar. O programa inicia a superfície sem vértices, triangula a metade frontal com segmentos obrigatórios, costura os anéis das pálpebras e a superfície ocular, constrói o dorso, orelhas e pescoço, espelha e refina duas vezes.

## Ordem de preenchimento

1. Em frente, marque contorno com [x,y] do topo central até o queixo central por um lado. Y crescente. Informe palpebraSuperior e palpebraInferior do canto interno ao externo com extremidades iguais. Registre iris [x,y,raio], nariz e orelha em pares, e labio, centro e inferior do meio da boca ao canto. Observe o desenho próprio da referência.
2. Em profundidade, tangente fornece um z por ponto do contorno. face e posterior são curvas [y,z] da linha mediana. dorso contém [y,avanço,raio]. potencias controla a largura frontal, queda temporal e seção nasal. arcos, asas e labios são pinceladas [x,y,raioX,raioY,avanço]. Coloque os relevos antes da triangulação.
3. eixo e testa são listas de alturas internas. eixo fecha a metade frontal. Inclua as alturas em que os traçados tocam o eixo. tracos são polilinhas de pares, amostras são [y,lista de x]. Não cruze segmentos fora de um vértice compartilhado. olho contém [centroX,centroY,inclinação do anel,x do volume,y do volume,raioX,raioY,avanço]. dobrasOlho são [escalaX,escalaY,relevo], de dentro para fora. esclera são pontos dentro do limite ocular. furos contém um ponto [x,y] interno à órbita e um [z,y] interno à raiz da orelha. Servem para reservar as áreas a preencher.
4. posteriorY amostra o dorso em alturas. excluir contém [y,z] para omitir amostras abaixo de y e à frente de z junto da orelha. temporal adiciona pontos [x,y,z]. orelha, helice e borda são laços 3D de mesmo tamanho e orientação. centroOrelha contém [x,y,z,z do fundo]. dobrasOrelha traz [escala,deslocamentoZ].
5. corte é o índice do contorno na virada mandibular, começando em zero. raiz vai desse ponto até a nuca central, omitindo o próprio ponto. submento e garganta têm uma tripla por ponto após o corte. Ambos terminam sobre o eixo. pescoco contém [y,raioX,raioZ,centroZ], terminando na base y=780. Confira a transição em perfil e com o pescoço girado.
6. Informe rig e sombra como no caderno. Forneça tinta.js autoral com a função tinta() retornando map e uv(x,y,z,m). Os materiais 0 a 5 designam face, superfície ocular, crânio, orelha anterior, pescoço e orelha posterior. Restrinja o pigmento às ilhas apropriadas. O módulo opcional ajustes.py recebe os pontos refinados para compensações locais. Sem ele, não há compensações. Ambos os módulos são código de confiança.

O caso Violeta preserva os traçados, UV e ajustes daquela personagem para reprodução. Não leve os seus arquivos autorais para outra identidade. Se o gerador detectar vértices inesperados, verifique cruzamentos entre os traçados e as bordas antes de aumentar a resolução.

## Pálpebras móveis

Para globos e piscada simétrica ou independente, veja [AJUSTE.md](AJUSTE.md). A decisão aberturas_reais descreve cavidades exigidas na base bruta. As ilhas oculares são removidas posteriormente pelo ajuste.
