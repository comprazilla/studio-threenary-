# Spatial Paint — refinamento do manequim após captura (Luna CGI)
   
O teste preserva os 278.086 gaussianos originais e a identidade facial; nenhuma outra personagem foi carregada. O volume fotografado serve de guia, não de escultura final. A prioridade a partir desta versão é corrigir **anatomia e estética antes de vestir e pintar definitivamente**. O manequim deve adaptar-se à pele e às referências, nunca o contrário.

## Ordem de trabalho reutilizável
1. Conservar captura original separada. Alinhar frente e perfil; separar máscara de roupa de pele. Manter os marcos faciais que dão identidade.
2. Construir malha contínua; inspecionar argila, malha e silhueta. Corrigir crânio, queixo e transição do pescoço sem alterar tamanho da cabeça ou esticar olhos.
3. Anatomia do manequim: clavícula, ombro/arredondamento, braço e antebraço separados por contorno muscular do cotovelo (não por uma junta cortada), punho, palma com volume contido, cinco dedos e unhas. Tronco e busto com formas e transições contínuas, quadril e virilha sem linhas da roupa. Corrigir a lógica espacial, não esconder com material.
4. Construir **pé antes de calçado**, partindo do tornozelo, calcanhar, peito do pé, arco e cinco dedos separados. Se a referência estiver calçada, deixar explícito que o pé é inferido. Conectar ao corpo e verificar topologia; construir a abertura do calçado e a sola a partir do envelope real do pé, verificar em repouso e poses que dedos não atravessam o calçado.
5. Pintar pele em 360° com pigmentação contínua; remover manchas que correspondem às peças da roupa. Preservar as características de identidade e calibrar iluminação frontal, não colar sombra permanente. Vestir com roupa e acessórios em camadas reais; rig e roupa compartilham pesos consistentes.
6. Refino ocular: medir abertura, íris, pálpebras e cílios separadamente. Não esticar o globo; perfil e piscadas devem passar pela inspeção.
7. Testar no visor: pele/argila/malha, frente/perfil/¾/costas, torso, mãos, pés calçados e descalços; flexão de dedos, braços elevados, caminhada, agachamento e as sete expressões. Avaliar estética antes de publicar. Cada falha achada vira regra de regressão; comparar com a melhor captura aprovada antes.

## Reproduzir a revisão
Os hashes, parâmetros e código da captura estão em `capture/`. Os arrays e a malha intermediária original ficam no estudo privado; para repetir o método público, siga `PIPELINE-SHOWROOM.md` para gerar `results/body-original.npz`.
```sh
PYTHONPATH=.deps python src/anatomy_feet.py
PYTHONPATH=.deps python src/finalize.py
PYTHONPATH=.deps python src/eye_identity.py
npx esbuild viewer.mjs --bundle --format=esm --outfile=viewer.js --minify
python build.py
```
Dependências Python: numpy, scipy, Pillow, scikit-image, fast-simplification. Node: three, esbuild, playwright. O viewer entregue já contém patch ocular e modo manequim. `src/refine_anatomy.py` modifica somente regiões necessárias; `src/anatomy_feet.py` corta no tornozelo e costura a nova malha com orientação consistente; `src/fitted_shoes.py` cria calçado a partir da geometria real; `eye-refine/patch_eyes.py` é patch independente dos olhos (não reaplicar sobre viewer já integrado). `results/anatomy-feet.json` registra topologia; `proof-refino/` guarda inspeções efetivas.

Limites: o pé não estava visível na folha; seu formato é uma reconstrução anatômica estimada. A roupa e o cabelo do teste anterior continuam simplificados. O refinamento é um teste da evolução do método, não certificação de anatomia clínica nem aprovação artística automática. Malha ainda acima do alvo ideal de 50–80 mil triângulos; otimização é etapa posterior.

### Resultado registrado
O teste em argila e tinta foi conferido de frente, perfil, 3/4 e costas, com mãos, pés, a pose elevada, agachamento e piscada. A auditoria independente da revisão v4 confirmou a evolução, mas apontou reentrância na axila elevada, dedos de pé parcialmente unidos e calçado com volumes indevidos. As revisões seguintes suavizaram o contorno do pescoço, reconstruíram a biqueira e corrigiram o colarinho e a projeção das unhas. Não declarar escultura final aprovada: anatomia do pé, articulação/detalhe dos dedos e axila elevada ainda precisam de refinamento fino. A captura preserva o hash original registrado em `results/anatomy-qa.json`.
