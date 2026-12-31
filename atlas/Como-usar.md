# Atlas Personagens

Neste projeto, a orientação está em AGENTS.md e a skill em atlas/.agents/skills/atlas-personagens. Para usar em outro projeto com Codex, copie a pasta atlas-personagens do ZIP para .agents/skills/ na raiz do projeto. Se houver outro AGENTS.md, preserve o conteúdo e acrescente a orientação abaixo, ajustando o caminho conforme a instalação.

> Para criar ou corrigir personagens 3D, siga .agents/skills/atlas-personagens/SKILL.md. A imagem define a identidade. Reutilize os sistemas de construção e animação do Atlas.

Para outro agente, inclusive o Dot, forneça o pacote e o acesso ao código do Atlas e às imagens de referência. Peça para ler SKILL.md e os dois guias. O pacote não inclui a engine nem instala uma skill global na conta.

Exemplo de pedido curto

> Use o Atlas para esta personagem. Siga a prancha.

Se a sessão não localizar automaticamente a skill, indique o caminho de SKILL.md. Veja o [pipeline](.agents/skills/atlas-personagens/references/pipeline.md) e o [mapa de ferramentas](.agents/skills/atlas-personagens/references/ferramentas.md).

Para iniciar uma ficha na raiz do repositório, execute `python atlas/.agents/skills/atlas-personagens/scripts/pipeline.py iniciar nova --nome Nova`. O teste de captura exige um HTML com a interface descrita no pipeline. O pacote inclui um exemplo de pontos da Eira. O modelo da Eira e as capturas de teste ficam fora deste pacote.
