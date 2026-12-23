# Correção do pigmento acinzentado do Kuwahara
A versão anterior preservava regiões acinzentadas da captura no lado interno/externo dos braços e nas laterais dos pés: eram manchas de cor e luminância, não relevo a conservar. O teste reproduziu as manchas vistas do lado. A correção estima uma curva de cromaticidade a partir da pele frontal saudável já capturada e calibra uma referência tonal pela amostragem de cor (não projeção) das regiões do braço/pé no perfil original. Reconstitui somente os pigmentos deficientes, com ajuste contínuo em 3D e suavização localizada de manchas de luminância. Preserva o sombreado natural dos cotovelos, a transição do tornozelo, a cor dos dedos e a geometria.
- Nenhuma alteração na face, malha, rig ou roupa.
- Mesmo volume RGB opaco real Kuwahara de 3.495.240 amostras; sem máscara alfa ou atlas artificial de fatias. A correção é offline e não adiciona custo de shader.
- Teste offline: ambos os lados externos, 3/4 posterior e frontal (lado interno dos braços), laterais exterior/interior dos pés, corpo, rosto e piscar.
## Reproduzir
Manter a pasta irmã gaussian-kuwahara-captura com Aventureira-Kuwahara-leve.html e field.json, e gaussian-aventureira/perfil.png.
Executar `python recolor.py && python build.py`; `node prove.cjs` testa as duas versões; `python board.py` monta a prova.
