# Luna — pé showroom, independente da personagem pronta

A referência é de **tênis**, portanto o pé descalço é uma inferência anatômica
a partir do tornozelo capturado, escala e envelope do calçado; não uma captura
observada. O corpo acima da secção y=1808 px é preservado. O pé novo é
construído como campo contínuo com um loft vertical (tornozelo/Aquiles e
calcanhar), um loft longitudinal (dorso, arco e antepé), e 5 populações
digitais afiladas com união local no web. A costura ao corte da malha de
captura é por zipper angular com orientação consistente. Os dedos têm
separação geométrica e unhas fechadas sobre o dorso real, não faixas pintadas.

## Reprodução
Na raiz luna-cgi:
```
PYTHONPATH=.deps python showroom-feet/showroom_feet.py --input results/body-original.npz
```
Outputs: body.npz, toe-rig.json, feet-report.json (QA extra medida depois);
não substitui o corpo anterior automaticamente. Integrar a versão declarada.

## Integração rig/pintura
Adicionar `showroom-feet` ao sys.path. Desativar a correção radial antiga do
tornozelo e fairing abaixo de y1780; novo perfil já ajustado ao corte.
`from toe_articulation import bone_names,toe_rig_joints,append_toe_weights,add_showroom_toe_nails`.
Anexar os 20 nomes após os ossos existentes; carregar rig JSON e guardar
toe_rig_joints(rig) em metadados. Após rig corporal e suavização ordinária
`append_toe_weights(v,WI,WW,bi,rig)`. Para cada toe no viewer, aplicar
matriz do pé, depois rotação local no MTP (joints[0]) e distal
(joints[1]); nails são peças fechadas rigidamente ligadas ao distal.
Pés e joints estão na mesma escala/paleta de coordenadas source-px.

Sapatos independentes em `fitted_showroom_shoes.add_fitted_shoes`, assinatura
igual à versão anterior. Forma lisa que contém o pé acabado, abertura do
colarinho real, sola/pespontado/laces em camadas. O módulo não cria unhas:
após sapatos, `add_showroom_toe_nails(v,f,rig,add,bi,pack)`.
Limitar flexão individual extrema dentro do tênis; testar geometria com
calçado e descalço. Valores de ocupação radial <1 correspondem à contenção
estática abaixo do colarinho, não a uma prova de colisão de roupa animada.

QA geométrico enviado junto de rendimentos de vista frontal, perfil,
medial e 3/4. Os renders de estudo isolam o pé e cortam o viewport acima do
tornozelo; a malha integrada inteira é fechada (não há borda solta).
