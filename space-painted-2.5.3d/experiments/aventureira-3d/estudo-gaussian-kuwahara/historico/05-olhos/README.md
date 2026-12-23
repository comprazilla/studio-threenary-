# Correção local dos olhos da Aventureira
A referência frontal foi medida manualmente no pixel original, separando
o contorno visível da esclera da extensão externa dos cílios.

| Região | Antes (contorno bruto) | Referência medida / agora |
|---|---:|---:|
| Abertura E, largura × altura máxima | 39 × 21,60 px | 35 × 15,50 px |
| Abertura D, largura × altura máxima | 39 × 21,60 px | 35,90 × 16,10 px |
| Raio horizontal da íris E | 9,5 / 0,84 = 11,31 px efetivos | 8,5 px |
| Raio horizontal da íris D | 9,5 / 0,84 = 11,31 px efetivos | 8,6 px |

Abertura de ~25–28% menor em altura em relação ao contorno bruto, e
~8–10% menor em largura. As alturas antes são da captura bruta, antes
da compressão vertical da renderização anterior; por isso a diferença
visual efetiva não é exatamente a mesma porcentagem.
A íris volta à proporção medida; o centro foi ajustado ao pixel original.
O relevo local da órbita foi remapeado usando a mesma curva da abertura,
com recessão local. O Z da nova superfície ocular foi obtido por
interseção na superfície triangular anterior, não por uma esfera aumentada.
Mantidos os movimentos de piscar, olhar, boca, roupas e corpo.
O restante do rosto e do corpo não foi remodelado.

Para reproduzir: com os pacotes da repintura e do rig na mesma raiz,
executar:
  python gaussian-olhos-correcao/measure.py
  python gaussian-olhos-correcao/build.py
O face-corrected.json também está incluído para montagem direta.
A prova mede o contorno traçado no original; isso não equivale a uma
validação exata da órbita em perfil, cuja anatomia ainda pode ser refinada.
