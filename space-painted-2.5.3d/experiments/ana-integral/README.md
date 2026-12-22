# Ana integral · uma vista

[Abrir o estudo offline](Ana.html) · [Vistas](provas/vistas.jpg) · [Mãos e pés](provas/detalhes.jpg) · [Rosto](provas/expressoes.jpg) · [Camadas](provas/camadas.jpg)

## Como conferir

Arraste para girar, inclusive para olhar de baixo. A roda aproxima. Corpo, Rosto, Mão e Pé reenquadram o modelo. Os dois últimos isolam um lado para evitar que a coxa ou o membro oposto escondam o detalhe no perfil. Trocar lado permite inspecionar o par. Cabelo e Roupa alternam as camadas. A base usa uma roupa de prova grafite. Relevo mostra a profundidade. Gotas exibe uma amostra de 1 em 23 depósitos.

Demonstrar combina piscadas, olhar e articulação em silêncio. As expressões podem ser ajustadas separadamente. Neutro restaura o rosto. O corpo está em repouso, sem esqueleto de locomoção.

## Reproduzir

Na pasta deste estudo, com as dependências do projeto, NumPy, SciPy, OpenCV com WebP e Node disponíveis, um comando gera tudo da frente ao HTML.

```sh
python3 -B gerar.py
```

O único desenho lido é ../assets/ana-integral.webp. A imagem contém cabelo. capturar.py mede íris, bordas dos olhos, linha labial, mandíbula e trechos de braços e pernas. cabeca.py refaz o volume e a pintura. As curvas novas alimentam os controles de olhos e boca, compartilhados com o visualizador anterior. Os dois módulos de expressão recebem coordenadas e pigmentos em tempo de execução. Nenhuma geometria ou cor é carregada da cabeça anterior.

A preparação ainda exige trabalho artístico. As janelas de captura, os planos de profundidade, os trajetos das mechas, as dobras de roupa, os dedos e unhas foram definidos ou ajustados para esta folha. Os membros usam simetria. Perfil, costas, palmas, solas e superfícies oclusas foram estimados. A altura de 1,70 m é uma escala de trabalho. O formato é pintura de pontos com sobreposições, sem malha fechada.

## Verificar

```sh
bash verificar.sh
node testar.mjs
bash pranchas.sh
```

A primeira verificação repete a geração numa pasta temporária apenas com código e a folha de corpo inteiro e compara os arquivos finais. A segunda requer Playwright e Chromium em /usr/bin/chromium. Abre o HTML sem rede e registra vistas, testa o retorno ao repouso depois da articulação e da demonstração e verifica largura em tela estreita. A montagem das pranchas requer ImageMagick e fontconfig. A comparação visual com Sora inclui as vistas corporais e os detalhes faciais e das extremidades.
