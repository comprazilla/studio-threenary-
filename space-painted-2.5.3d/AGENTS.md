# Space Painted 3D

Trabalhe na raiz deste projeto. Use Pintura Espacial 3D como processo padrão. O [manual](experiments/README.md) e as [regras de geometria](docs/00_REGRA_UNICA_ANTI_BURLA_E_ENGINES.md) descrevem as três receitas e a ordem das revisões.

1. Procure `experiments/*/pipeline.json`. Se encontrar o trabalho solicitado, execute `npm run personagem -- status ID` e abra a última prova. Continue da etapa indicada.
2. Para um personagem novo, salve as referências em `experiments/assets/`. Use `npm run personagem -- iniciar ID ROTA FOLHA` com a rota `maya`, `sora`, `masculino` ou `mechas` e os caminhos das folhas. O comando registra o trabalho. O agente precisa adaptar o gerador e medir a anatomia.
3. Preserve os originais. Crie arquivos novos em `experiments/ID/`. Antes e depois de editar geometria, execute `node scripts/verify-no-burla.mjs`. Mantenha a conversão das guias para Y positivo para cima, Z frontal e metros. Para variação procedural, fixe a semente.
4. Divida frentes independentes quando houver suporte a subagentes. Defina interfaces e arquivos exclusivos antes de delegar. Um único responsável atualiza o registro.
5. Rode `npm run dev` e abra http://127.0.0.1:5194/ para conferir os estudos. Guarde as provas de cada etapa antes de registrar `concluir`. Volte à primeira etapa afetada quando corrigir um erro.
6. Para conferir um estudo de referência, rode `npm run personagem -- verificar ROTA`. Separe a validação dos dados da inspeção visual e da reabertura dos arquivos exportados.
7. **Padrão obrigatório de Mãos, Pés, 4 Modos de Pintura e Gate de Entrega (`../docs/19_SKILL_EXTREMOS_E_CAPTURA_PICTORICA.md`):** sempre que mãos ou pés estiverem visíveis, aplique o padrão solo (`mao-teste` / `pe-teste`) com comissuras, ponte tenar, curva egípcia, unhas 3D squoval e junções sem degrau no pulso/tornozelo; entregue os 4 modos ao vivo (`kuwahara`, `fortiche`, `gotas`, `procedural`) com HTML binário zero-PNG; rode `node experiments/pipeline/verificar-entrega.mjs ID` e **inspecione visualmente** `05-extremos-modos.png`, `05-extremos.png`, `09-comparacao-modos.png` e `08-movimento.png` antes de entregar.
