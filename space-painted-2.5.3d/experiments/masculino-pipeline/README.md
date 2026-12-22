# Masculino Pipeline

Personagem masculino 3D interativo construído do zero seguindo integralmente as **9 etapas oficiais** da rota `masculino` do `PipelinePintura3D`, **100% repintado proceduralmente** (zero recortes de PNG/JPG no runtime, zero primitivas prontas, zero anéis `2*PI` empilhados, zero UV-Sphere, zero reutilização de malha pronta).

- Abrir direto no navegador (funciona offline): **[MasculinoPipeline.html](MasculinoPipeline.html)**
- Painel geral 5×4: **[provas/painel.jpg](provas/painel.jpg)**
- Pranchas detalhadas: [Vistas 360°](provas/vistas.jpg) · [Detalhes](provas/detalhes.jpg) · [Expressões & Rig](provas/expressoes.jpg) · [Camadas](provas/camadas.jpg)
- Registro oficial do pipeline (`9 / 9`): [pipeline.json](pipeline.json) · [mapa.jpg](mapa.jpg) · [marcos.json](marcos.json) · [medidas.json](medidas.json)

## Como usar

1. Abra [MasculinoPipeline.html](MasculinoPipeline.html) no navegador (não requer servidor nem internet).
2. Arraste para girar 360° e use a roda do mouse para aproximar.
3. Alterne entre **01 · Corpo Base** (Folha 1: regata, bermuda e chinelos) e **02 · Visual** (Folha 2: cabelo assimétrico, camiseta, blazer azul-marinho, cinto, chino e sapatênis).
4. Use **Corpo / Rosto / Mão / Pé** (+ **Trocar lado**) para inspecionar extremidades isoladas, **Pintado / Relevo / Gotas** para auditar volume em argila ou gotas puras, e **Roupa / Cabelo** para desligar camadas sobre a base limpa.
5. Teste o **Rig Universal** (`Repouso`, `Andar`, `Falar`, `Braços`), **Demonstrar rosto** e os controles finos (`Abrir boca`, `Sorrir`, `Olhar ↔`, `Piscar`, `Fechar dedos`, `Neutro`).

## O que foi medido vs. estimado

- **Medido diretamente dos pixels das duas folhas** (`capturar.mjs`, único módulo que lê as imagens de referência): altura (`1,742 m`), linha dos olhos (`eyeCenterX`, `eyeY`, `eyeHalfW`), linha da boca (`mouthY`, `mouthHalfW`), ponta do nariz (`noseTipY`, `noseTipZ`), largura da mandíbula (`jawFrontMm`), perfil cabeça/pescoço (`headProfileMm`), contorno de braços (`armOutline`), canela/joelho (`legOutline` abaixo da barra da bermuda), envelope do cabelo (`hairFrontEnvelope`) e paleta mediana (`palette`).
- **Estimado / construído anatomicamente**: costas (`180°`), parte interna das coxas acima da barra da bermuda da Folha 1, dorso completo das mãos, solas dos pés/calçados e cavidade oral 3D interna (dentes e língua revelados ao falar).

## Como reproduzir e verificar

```bash
# Reconstruir do zero (captura + pintura 3D + empacotamento determinístico)
node gerar.mjs

# Verificar reprodutibilidade byte a byte em diretório temporário limpo
bash verificar.sh

# Rodar teste offline (0 requisições externas, 0 erros, retorno exato ao neutro, mobile 390×844)
node testar.mjs

# Montar pranchas visuais
node pranchas.mjs finais
```
