# Atlas

O Atlas compartilha a base paramétrica, o esqueleto e o encaixe de módulos entre personagens. A Nara demonstra como aplicar um desenho próprio, um traje e animações sobre essa base.

## [Sol · três versões do rosto ao cabelo pintado](pipeline-facial/exemplos/Sol/)

[Visor v1.2](pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.html) · [GLB](pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.glb) · [Como construir o cabelo](CABELO.md) · [Ajuste facial](pipeline-facial/AJUSTE.md)

![Sol de cima e de frente](pipeline-facial/exemplos/Sol/v1.2/Coroa.jpg)

## [Ayla · Sentinela do bosque](ayla/)

[HTML interativo](ayla/Ayla.html) · [GLB](ayla/Ayla.glb) · [Fontes portáteis](ayla/Ayla-Fontes.zip) · [19 vistas](ayla/auditoria/prancha.jpg)

![Ayla](ayla/Ayla.jpg)

## Skill de personagens

Siga a [skill Atlas Personagens](.agents/skills/atlas-personagens/SKILL.md) para criar ou revisar uma personagem. O [pipeline](.agents/skills/atlas-personagens/references/pipeline.md) inclui captura de 19 quadros, conferência do rig e comparação de identidades.

[Como usar](Como-usar.md) · [Pacote portátil para o Dot](Atlas-Personagens.zip)

## Pipeline facial v2

Antes de construir uma cabeça nova, [registre as evidências da referência e escolha a topologia](pipeline-facial/ESCOLHA.md). Consulte o [manual de execução](pipeline-facial/README.md) para instalar as dependências e reproduzir os estudos, incluindo a [Elfa](pipeline-facial/exemplos/Elfa/). O estudo isolado tem um rig cervical de dois ossos. Use a auditoria do corpo completo depois da integração.

## Construção

Dentro de `atlas/`, use Node.js 22 e execute `npm ci` e `npm run build`. Abra o HTML desejado no navegador. Repita o build após alterar os fontes.

| Arquivo gerado | Uso |
| --- | --- |
| bases/Corpo.html | Bases feminina e masculina, proporções, rig e GLB |
| bases/Atelie.html | Brasa e ajustes de tecido |
| bases/OrFenn.html | Base externa adaptada |
| bases/Ametista.html | Encaixe modular sobre o corpo Atlas |
| modulos/Rostos.html | Seis rostos com e sem cabelo |
| ayla/Ayla.html | Arqueira, equipamento, cena facial da Cobre e controles de DNA |
| nara/Nara.html | Traje, quatro controles de DNA, caminhada e aceno |

## Gerar também a biblioteca de pés e mãos

Com Python 3 em ambiente virtual, execute em `atlas/`

```sh
python -m pip install numpy scipy scikit-image
cd modulos
python gerar.py
cd ..
npm run modulos
```

Abra `modulos/Atlas.html`. O comando usa Rostos.html da compilação anterior. Os módulos já processados para o corpo estão em bases/partes. Os GLBs avulsos, os ZIPs e os HTMLs locais são produtos de geração.

## Desenvolver personagens

- [Corpo, rig e exportação](bases/GUIA.md) e [exemplos](bases/exemplos/)
- [Mãos e pés](modulos/LEIA-ME.md) e [rostos](modulos/ROSTOS.md)
- [Gerador](bases/body.js), [encaixe](bases/encaixe.js) e [transferência para o traje](bases/personagem.js)
- [Perfil da Nara](bases/dna/Nara.json) e [testes da personagem](nara/LEIA-ME.md)

O ajuste do traje da Nara interpola deslocamentos da superfície. Pode haver interseções em poses extremas. As expressões da Nara usam pintura dinâmica e a simulação de tecido roda no HTML. O GLB guarda a expressão escolhida como textura e leva os clipes esqueléticos.

## Créditos

Three.js segue a [licença MIT](THREE-LICENSE). A base externa [Female Base Model](https://sketchfab.com/3d-models/female-base-model-ef175d2fa49b466ba2f5c89e860c5242), de OrFenn Schuller, usa [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O Atlas adapta escala, malha, rig, pesos e traje.
