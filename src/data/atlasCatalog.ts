export interface AtlasSheet {
  label: string;
  src: string;
}

export interface AtlasCharacter {
  id: string;
  name: string;
  role: string;
  headThumb: string;
  url: string;
  summary: string;
  sheets: AtlasSheet[];
}

export interface FacialProof {
  id: string;
  name: string;
  routeLabel: string;
  headThumb: string;
  proofImage: string;
  url?: string;
  summary: string;
}

export const ATLAS_CHARACTERS: AtlasCharacter[] = [
  {
    id: 'ayla',
    name: 'Ayla',
    role: 'Sentinela do bosque',
    headThumb: '/thumbs/ayla-head.webp',
    url: '/atlas/ayla/Ayla.html',
    summary:
      'Arqueira completa com traje, arco, aljava, cena facial da Cobre e controles de DNA.',
    sheets: [
      { label: 'Ayla · Principal', src: '/atlas/ayla/Ayla.jpg' },
      { label: '19 Vistas de Auditoria', src: '/atlas/ayla/auditoria/prancha.jpg' },
      { label: 'Expressões', src: '/atlas/ayla/Expressoes.jpg' },
      { label: 'Movimento', src: '/atlas/ayla/Movimento.jpg' },
    ],
  },
  {
    id: 'nara',
    name: 'Nara',
    role: 'Traje e movimento',
    headThumb: '/thumbs/nara-head.webp',
    url: '/atlas/nara/Nara.html',
    summary:
      'Personagem completa com simulação de tecido, quatro controles de DNA, caminhada e aceno.',
    sheets: [{ label: 'Nara · Três Vistas', src: '/atlas/nara/Nara.jpg' }],
  },
  {
    id: 'brasa',
    name: 'Brasa',
    role: 'Ateliê e tecido',
    headThumb: '/thumbs/brasa-head.webp',
    url: '/atlas/bases/Atelie.html',
    summary:
      'Personagem com ajustes de tecido, decotes, folgas e cabelo ruivo sobre a base do Atlas.',
    sheets: [{ label: 'Acervo de Bases', src: '/atlas/bases/Acervo.jpg' }],
  },
  {
    id: 'ametista',
    name: 'Ametista',
    role: 'Encaixe modular',
    headThumb: '/thumbs/ametista-head.webp',
    url: '/atlas/bases/Ametista.html',
    summary:
      'Prova independente de encaixe modular de extremidades e proporções sobre o corpo Atlas.',
    sheets: [{ label: 'Acervo de Bases', src: '/atlas/bases/Acervo.jpg' }],
  },
  {
    id: 'orfenn',
    name: 'OrFenn',
    role: 'Base adaptada',
    headThumb: '/thumbs/orfenn-head.webp',
    url: '/atlas/bases/OrFenn.html',
    summary:
      'Base feminina externa adaptada para escala, rig esquelético, pesos e vestuário do Atlas.',
    sheets: [{ label: 'Acervo de Bases', src: '/atlas/bases/Acervo.jpg' }],
  },
];

export const ATLAS_FACIAL_PROOFS: FacialProof[] = [
  {
    id: 'caio',
    name: 'Caio',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/caio-head.webp',
    proofImage: '/atlas/pipeline-facial/exemplos/Dupla/Dupla.jpg',
    url: '/atlas/pipeline-facial/exemplos/Dupla/Caio/Caio.html',
    summary:
      'Estudo facial masculino construído do zero pela rota de contornos na suíte paralela Dupla, com cabelo castanho em mechas pintadas, olhos côncavos com piscada e sorriso, giro cervical e exportação GLB.',
  },
  {
    id: 'rui',
    name: 'Rui',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/rui-head.webp',
    proofImage: '/atlas/pipeline-facial/exemplos/Dupla/Perfis.jpg',
    url: '/atlas/pipeline-facial/exemplos/Dupla/Rui/Rui.html',
    summary:
      'Estudo facial masculino ruivo construído em paralelo com sardas, faixa azul na testa, olhos claros côncavos com piscada e sorriso, balanço do cabelo e exportação GLB.',
  },
  {
    id: 'iris',
    name: 'Íris',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/iris-head.webp',
    proofImage: '/atlas/pipeline-facial/exemplos/Iris/Iris.jpg',
    url: '/atlas/pipeline-facial/exemplos/Iris/Iris.html',
    summary:
      'Estudo facial feminino com cabelo longo roxo-violeta em mechas pintadas com balanço por camadas, olhar côncavo com rastreamento de câmera/mouse, piscada, sorriso e exportação GLB.',
  },
  {
    id: 'sol',
    name: 'Sol',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/sol-head.webp',
    proofImage: '/atlas/pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.jpg',
    url: '/atlas/pipeline-facial/exemplos/Sol/v1.2/Sol-v1.2.html',
    summary:
      'Versão v1.2 com cabelo pixie loiro em faixas pintadas, orelhas élficas com brinco, olhar côncavo com rastreamento, piscadas, expressões e exportação GLB.',
  },
  {
    id: 'hana',
    name: 'Hana',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/hana-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Hana.jpg',
    url: '/atlas/pipeline-facial/estudos/Hana/Hana.html',
    summary:
      'Adolescente (~14 anos) criada do zero pela rota de contornos, rosto redondo-juvenil, pele oliva-pêssego com sardas leves, sobrancelhas macias mais finas e arqueadas, lábios cheios em arco curto, olhos amendoados, nariz arrebitado coeso, orelhas livres e bob curto castanho-espresso com franja em camadas.',
  },
  {
    id: 'soraia',
    name: 'Soraia',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/soraia-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Soraia.jpg',
    url: '/atlas/pipeline-facial/estudos/Soraia/Soraia.html',
    summary:
      'Mulher madura (~60 anos) criada do zero pela rota de contornos, pele mogno-ébano com marcas reais de idade, nariz aquilino, olhos encapuzados, sobrancelhas grisalhas, orelhas livres e coque-coroa alto trançado grisalho-prateado.',
  },
  {
    id: 'elfa-loira',
    name: 'Elfa Loira',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/elfa-loira-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/ElfaLoira.jpg',
    url: '/atlas/pipeline-facial/estudos/ElfaLoira/ElfaLoira.html',
    summary:
      'Estudo facial 3D construído do zero a partir das pranchas 8K, com cabelo pixie loiro em camadas (alternável para inspeção careca), orelhas élficas longas, olhos âmbar, argila, malha, giro cervical e GLB.',
  },
  {
    id: 'veterano',
    name: 'Veterano',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/veterano-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Veterano.jpg',
    url: '/atlas/pipeline-facial/estudos/Veterano/Veterano.html',
    summary:
      'Estudo facial 3D interativo construído do zero pela rota de contornos, com alternância de barba/sem barba, argila, planos, malha, giro cervical e exportação GLB.',
  },
  {
    id: 'elfa',
    name: 'Elfa',
    routeLabel: 'Contornos · 3D',
    headThumb: '/thumbs/elfa-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Elfa.jpg',
    url: '/atlas/pipeline-facial/exemplos/Elfa/Elfa.html',
    summary:
      'Elfa de olhos azuis com orelhas alongadas e cabelo prata-lavanda pintado pelo motor de faixas do Atlas (alternável para careca), vista Topo, balanço leve nas pontas, argila, planos, malha, giro cervical e exportação GLB.',
  },
  {
    id: 'violeta',
    name: 'Violeta',
    routeLabel: 'Contornos',
    headThumb: '/thumbs/violeta-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Violeta.jpg',
    summary: 'Estudo facial gerado pela rota de contornos do pipeline facial v2.',
  },
  {
    id: 'cinza',
    name: 'Cinza',
    routeLabel: 'Anéis e pigmento',
    headThumb: '/thumbs/cinza-head.webp',
    proofImage: '/atlas/pipeline-facial/provas/Cinza.jpg',
    summary: 'Estudo facial com refinamento de órbita, dobra nasal, pigmento e barba.',
  },
];

export const ATLAS_TOOLS = {
  rostos: {
    title: 'Rostos',
    subtitle: 'Seis identidades modulares com e sem cabelo',
    url: '/atlas/modulos/Rostos.html',
    sheets: [
      { label: 'Módulo de Rostos', src: '/atlas/modulos/Rostos.jpg' },
      { label: 'Atlas Modular', src: '/atlas/modulos/Atlas.jpg' },
    ],
  },
  corpo: {
    title: 'Corpo',
    subtitle: 'Gerador paramétrico, rig esquelético e exportação GLB',
    url: '/atlas/bases/Corpo.html',
    sheets: [{ label: 'Acervo de Bases', src: '/atlas/bases/Acervo.jpg' }],
  },
} as const;
