# Elfa de olhos azuis

[HTML offline](Elfa.html) · [Modelo GLB](Elfa.glb) · [Prancha de inspeção](../../provas/Elfa.jpg) · [Medidas](Medidas.txt)

Baixe o HTML e abra em um navegador com WebGL 2. Arraste para girar e use a roda para ampliar. Alterne Argila e Malha para examinar as orelhas e a junção cervical.

## Reprodução

Na pasta atlas/pipeline-facial, após instalar as [dependências](../../README.md), execute

```sh
python fluxo.py rodar exemplos/Elfa
```

O estudo usa a rota de contornos. A receita autoral escultura.py constrói a face a partir do zero e define as orelhas alongadas por seções de altura, profundidade e relevo. O DNA contém os pontos lidos manualmente. O perfil, a nuca, o dorso das orelhas e a escala foram estimados. Os olhos e os lábios são estáticos. O GLB inclui dois ossos, com giro demonstrado apenas no HTML.

A reconstrução preservou as 17.922 posições e os 35.840 triângulos do estudo original. O arquivo forma.json obteve o mesmo SHA-256 do original, `184665bdf1284dd1827563beadabe5e60d9234e4f9944394e9ad0ac76abde24f`. Para repetir a aferição de proporções, rode medidas.py com a pasta da versão como diretório atual.

![Inspeção da Elfa](../../provas/Elfa.jpg)
