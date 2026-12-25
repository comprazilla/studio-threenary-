# Luna CGI • Showroom e anime — estudo reproduzível

## Escopo e comparação
A mesma captura CGI da Luna elogiada pelo usuário foi preservada: 278.086 depósitos Gaussian orientados, hash SHA-256 registrado no QA. Não se refez o rosto por outro personagem, não se trocou a pose original ou a identidade. A comparação é teste de acabamento, não promessa de produto artístico final. Os pés são inferidos porque as referências originais mostram tênis.

## Ordem de execução
1. Capture frontal/perfil, cabelo separado, volume da pele e reconstrução; as fotos autorizadas e os parâmetros da captura estão neste estudo. Os arrays brutos e checkpoints intermediários não são publicados; reconstrua a captura a partir das referências usando o script. A malha original `results/body-original.npz` vem deste volume, sem outra personagem.
2. `showroom-feet/showroom_feet.py`: a partir da seção real do tornozelo em y=1808, reconstrói duas regiões dos pés (peito, calcanhar, arco, cinco dedos separados), costura os loops, testa incidência de arestas e fornece joints proximal/distal originais. Nenhum deslocamento antigo da malha do calcanhar reaplicado. `toe_articulation.py` liga vinte ossos digitais e projeta as dez placas de unha em raios sobre triângulos da pele; `fitted_showroom_shoes.py` monta envelope do calçado com abertura e sola, não com contorno colado do pé. Folgas medidas em repouso.
3. `showroom-hands/hands_showroom.py`: reconstitui volume das mãos usando cinco cadeias de falanges e contorno da referência, costura no punho e fairing local; devolve landmarks novos e semântica de peso, faz raycast para placas convexas fechadas das unhas; as unhas acompanham o osso distal. Não usar a mão de outro personagem.
4. `src/showroom_neck.py`: separa seção do pescoço e da mandíbula, aplica curva alvo contínua do perfil, suaviza localmente e pinta albedo com paleta da própria bochecha/ombro. Sem sombra permanente queimada.
5. `showroom-face/patch_face.py`: íris radial azul, pupila/anel/reflexo variável, abertura/rig preservados; batom em relevo e pigmento de borda suave. Já integrado no `viewer.mjs`, não reaplicar.
6. `src/finalize.py`: recompõe pele integral após a anatomia, pesos normalizados, roupa separada, cabelo e calçados. Segundo conjunto de pigmento anime e normais suavizadas, nunca imagem ou filtro de pós-processamento. Modo CGI restaura pigmento original; cel dinâmico responde à luz e aos ossos.
7. `viewer.mjs`: sistema de 65 ossos, os 45 anteriores + 20 dedos dos pés. Um controle de todos os dedos, dez controles isolados; testa descalço e zera o rig digital ao vestir tênis. Os dedos da mão, expressões e poses permanecem. A malha e o albedo são os mesmos nos dois modos de apresentação.
8. `build.py`: empacota o visor offline, comprime posições/normais para int16 sem alterar fonte em JSON. Precisão efetiva registrada (erro posicional máximo <0,05 mm). Triângulos são preservados, não simplificados.
9. `skills/spatial-paint-personagens/scripts/verify_asset.py`: valida topologia, pesos de rig e placas de unha fechadas, presença e influência de todos os ossos dos dedos, pigmento anime. A topologia não aprova estética.
10. `inspect-showroom-final.cjs`: inspeção offline real no Three/WebGL2, CGI/anime, rosto, argila, mãos, pés, dedos isolados, caminhada, agachar, braços, piscadas e surpresa. O relatório mede deslocamento real de vértices de cada dedo isolado versus os outros. Auditoria independente adicional conferiu imagem e poses.

## Comandos
```sh
# dependências: NumPy, SciPy, Pillow, scikit-image, fast-simplification
PYTHONPATH=.deps python capture/reconstruct_luna.py
PYTHONPATH=.deps python src/solid_luna.py
cp results/body.npz results/body-original.npz
PYTHONPATH=.deps python showroom-feet/showroom_feet.py
PYTHONPATH=.deps python src/finalize.py
PYTHONPATH=.deps python src/eye_identity.py
PYTHONPATH=.deps python skills/spatial-paint-personagens/scripts/verify_asset.py results/asset.json --showroom --capture capture/splats.npy --out results/showroom-qa.json
npx esbuild viewer.mjs --bundle --format=esm --outfile=viewer.js --minify
python build.py
# build.py escreve Luna-CGI-Identidade.html como intermediário, cópia em Luna-Showroom-Teste.html.
# Rodar inspeção no Chrome disponível, conforme ambiente:
cp Luna-CGI-Identidade.html Luna-Showroom-Teste.html
node inspect-showroom-final.cjs
```

## Limites que devem permanecer no próximo teste
Aprovado como evolução de showroom, não acabamento absoluto. Mãos em flexão ainda exigem dobramentos mais naturais; cabelo e orelhas simplificados; axila com braço alto e tênis ainda abaixo da folha artística. O calçado é um estudo anatômico, não reprodução exata de tênis comercial. Não declarar otimizados 50–80 mil polígonos: triângulos atuais são maiores que a meta; a redução deve preservar pigmentos e movimentos após validação visual. A documentação de skill inclui as falhas recorrentes como gates, com o módulo de código real para repetir o processo quando uma nova personagem for construída.

## Resultado da execução final
- Pele: 90,221 vértices, 180,438 triângulos, 0 bordas abertas, 0 não manifold.
- Visor: 583,492 triângulos totais incluindo cabelo, roupa, calçado e patches faciais; 65 ossos.
- 20 unhas fechadas, 20 ossos dos dedos com influência real; testes individuais em WebGL2: deslocamento máximo por dedo de 17.9–26.4 mm; nas regiões dos outros dedos com influência >96%, máximo 0.000000 mm. Não é teste de colisão clínica.
- JS: 0 erros. Compressão da entrega: maior erro de posição 0.047 mm. Os dados fonte continuam de precisão completa.
