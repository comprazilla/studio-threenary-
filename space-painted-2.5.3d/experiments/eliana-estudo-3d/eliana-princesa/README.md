# Eliana — cabelo casual e princesa
Estudo de vestuário incremental sobre a Eliana otimizada V5. A carga JSON da personagem original, incluindo malha, pigmentos, pesos do rig e detalhes faciais, permanece byte por byte igual (SHA256 do conteúdo do bloco asset: cce653b8d82273d50c9dc89b11f6a0adf388accacefb5b36dec6d6e740edaa20).

## Método
- Cabelo: volumes contínuos esculpidos seguindo a superfície craniana, mechas abertas no comprimento, pigmentação direcional, pontas afiladas. Duas variantes geradas e agrupadas por penteado para limitar chamadas de desenho. Não são imagens/texturas projetadas.
- Vestido: construção manual procedural baseada nas medidas das vistas fornecidas, não captura Gaussian Splatting. Corpete, saia com pregas, duas sobre-saias, mangas, punhos, debrum, bordados e barra. Veludo com pigmentação em espaço tridimensional e microvariação filtrada no shader; ouro modelado como fios em relevo.
- Tiara: filigrana de curvas reais e rubis com geometria oval, pintados e iluminados separadamente.
- Movimento: a base mantém o rig WebGPU/CPU anterior; acessórios seguem cabeça/torso/braços, com drapeado da saia adaptado à envoltória da pele já deformada. Trata-se de uma solução de contato aproximada, não simulação temporal de tecido ou cabelo. A auditoria C++ registra cruzamentos remanescentes; não afirmar ausência total de colisões se o relatório indicar pares.
- UI: Casual/Princesa alternam peças sem reconstruir o corpo; Cabelo e Coroa alternam acessórios; Só roupa isola a roupa. Mantidos modos Tinta, Argila e Malha, zoom, sete expressões, marcha, braços e agachar.

## Reproduzir
No diretório original, manter `reducao-eliana/Eliana-otimizada-v5.html`, `reducao-eliana/compactar-codigo.py` e este diretório. Executar o comando de integração com os módulos finais referidos na entrega; em seguida empacotar o JS com compactar-codigo.py (gzip). `avaliar.cjs` testa o HTML com Chromium; `colisoes-bounds.cjs` exporta triângulos e executa o teste BVH/SAT `collision.cpp`.

### Versão v7
`python eliana-princesa/integrar.py eliana-princesa/integrado-v7.html eliana-hair/hair-runtime-refinado.js eliana-princesa/vestido.js`
`python reducao-eliana/compactar-codigo.py eliana-princesa/integrado-v7.html Eliana-casual-e-princesa.html`

Arquivo compacto: 2.270.640 bytes, 379.744 triângulos de todas as variantes (incluindo escondidas), 196.775 vértices. Cabelo casual/princesa com 48.568 triângulos cada. Em seis poses amostradas, saia e sobre-saias sem pares de triângulos corpo/tecido detectados; corpete e mangas ainda têm interseções locais, ver relatório. Corrigida descontinuidade central na marcha (função sinal trocada por interpolação contínua). O ensaio em WebGPU foi realizado via SwiftShader, não placa física. O movimento do traje ainda precisa de refinamento artístico no agachamento e nas dobras da manga; cabelo não tem ainda definição de fibras fiel à folha.
