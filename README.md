# Atlas · personagens 3D

O Atlas reúne o gerador de corpos paramétricos, as bibliotecas de partes, o rig, as ferramentas de pintura e o pipeline facial. A imagem de cada personagem orienta a anatomia e a cor. O mesmo conjunto de ferramentas permite construir identidades diferentes.

[Guia do motor](atlas/README.md) · [Pipeline facial](atlas/pipeline-facial/README.md) · [Pacote para o Dot](atlas/Atlas-Personagens.zip) · [Regras de criação](AGENTS.md)

![Violeta e Cinza, da pintura à malha e à reabertura do GLB](atlas/pipeline-facial/Rotas.jpg)

## Olhar e perfil

[Íris](atlas/pipeline-facial/exemplos/Iris/) · [Sol v1.2](atlas/pipeline-facial/exemplos/Sol/v1.2/) · [Perfis das duas](atlas/pipeline-facial/exemplos/Perfis-Sol-Iris.jpg) · [Caio e Rui](atlas/pipeline-facial/exemplos/Dupla/)

Baixe o HTML de cada personagem e abra no navegador. Na Sol e na Íris, arraste para girar e observe como os olhos compensam o movimento até o limite lateral. A tecla **F** alterna entre câmera e mouse. O GLB contém os alvos de deformação. O visor calcula a direção em tempo real. Para testar o foco depois de `npm test`, rode `python foco.py` na pasta de cada uma.

![Sol e Íris em três ângulos](atlas/pipeline-facial/exemplos/Foco.jpg)

O [comparador de Caio e Rui](atlas/pipeline-facial/exemplos/Dupla/Comparar.html) reúne as vistas de perfil antes e depois dos ajustes de nariz e pálpebras, a malha e os modelos reabertos.

## [Sol · três versões do rosto ao cabelo pintado](atlas/pipeline-facial/exemplos/Sol/)

[Visor v1.2](atlas/pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.html) · [GLB](atlas/pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.glb) · [Como construir o cabelo](atlas/CABELO.md) · [Ajuste facial](atlas/pipeline-facial/AJUSTE.md)

![Sol de cima e de frente](atlas/pipeline-facial/exemplos/Sol/v1.2/Coroa.jpg)

## [Elfa de olhos azuis](atlas/pipeline-facial/exemplos/Elfa/)

[Visor 3D](atlas/pipeline-facial/exemplos/Elfa/Elfa.html) · [GLB](atlas/pipeline-facial/exemplos/Elfa/Elfa.glb) · [Inspeção](atlas/pipeline-facial/provas/Elfa.jpg)

## Por onde começar

| Objetivo | Caminho |
|---|---|
| Abrir um exemplo completo | Baixe [Ayla.html](atlas/ayla/Ayla.html) e abra localmente em um navegador com WebGL 2. [GLB](atlas/ayla/Ayla.glb) · [19 vistas](atlas/ayla/auditoria/prancha.jpg) |
| Ajustar corpo e postura | [Guia do corpo](atlas/bases/GUIA.md) · [Perfis de DNA](atlas/bases/dna/) |
| Estudar o traje e o movimento | [Nara](atlas/nara/LEIA-ME.md) |
| Trabalhar com mãos, pés e rostos | [Módulos](atlas/modulos/LEIA-ME.md) · [Rostos](atlas/modulos/ROSTOS.md) |
| Criar um rosto por referência | [Escolha da topologia](atlas/pipeline-facial/ESCOLHA.md) · [Contornos](atlas/pipeline-facial/CONTORNOS.md) · [Anéis](atlas/pipeline-facial/CADERNO.md) |

## Compilar o Atlas

Use Node.js 22 ou posterior. Execute na raiz do repositório.

```sh
cd atlas
npm ci
npm run build
```

Abra `bases/Corpo.html` ou `nara/Nara.html`. Para regenerar a biblioteca de extremidades, consulte a [construção dos módulos](atlas/README.md).

## Reproduzir os estudos faciais

O pipeline é um pacote independente dentro do Atlas. Use Python 3.12, Node.js e Chromium. No Linux, a partir da raiz, execute

```sh
cd atlas/pipeline-facial
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
python -m playwright install chromium
python testes.py
python fluxo.py rodar exemplos/Elfa
python fluxo.py rodar exemplos/Violeta
python fluxo.py gerar exemplos/Cinza
```

Cada execução cria uma pasta em `versoes/` com HTML, GLB, vistas de inspeção e relatório. Confira as provas de [Violeta](atlas/pipeline-facial/provas/Violeta.jpg) e [Cinza](atlas/pipeline-facial/provas/Cinza.jpg). A rota de contornos acompanha traçados que precisam coincidir com arestas. A rota por anéis organiza o volume por seções transversais. A decisão depende de medidas e observações registradas pelo agente.

O estudo facial tem dois ossos e olhos e boca estáticos. A animação de demonstração é executada no HTML. Integrar o rosto ao corpo articulado exige adaptar a borda cervical e transferir os pesos. A aprovação artística requer conferir a referência.

## Nova identidade

Dentro de `atlas/pipeline-facial`, rode `python fluxo.py iniciar estudos/Nova --imagem retrato.png`. Preencha a origem e as evidências de olhos, nariz e mandíbula. Execute `python fluxo.py orientar estudos/Nova` e siga o guia indicado. Os exemplos servem para testar o motor. Comece cada identidade com uma ficha vazia.

[Créditos e licenças dos recursos](atlas/README.md) · [Three.js](atlas/THREE-LICENSE)
