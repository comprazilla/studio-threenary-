import { peruca } from './peruca.js'

// Proposta artistica de cabelo longo/medio em camadas prata-lavanda lunar
// para a Elfa de olhos azuis (sem imagem de referencia com cabelo no repositorio).
// Construido com o motor de faixas pintadas do Atlas (peruca.js + pincel.js),
// calibrado para o cranio real de Elfa.glb (x=±187, topo y=86.9, nuca z=-236,
// testa z=204) e deixando livres as orelhas elficas laterais (z=-93..+3).

export function cabelo(D) {
  // Linha de implantacao capilar (angulo absoluto da testa=0 ate nuca=PI -> y_atlas)
  const { brush: b, finish, r } = peruca(D, a => {
    const edge = [
      [0.00, 250],
      [0.48, 256],
      [0.82, 286],
      [1.08, 344],
      [1.26, 404],
      [1.48, 356],
      [1.76, 362],
      [2.04, 424],
      [2.38, 456],
      [Math.PI, 476],
    ]
    for (let i = 1; i < edge.length; i++) {
      const [u, y] = edge[i - 1]
      const [v, z] = edge[i]
      if (a <= v) return y + (z - y) * (a - u) / (v - u)
    }
    return 476
  })

  const { sin, cos, PI } = Math

  // -------------------------------------------------------------------------
  // 1. COBERTURA CONTINUA DA COROA ATE A NUCA (CAMADA 0 — FIXA)
  // Fecha 100% da cupula (topo y=80..86) e do occipital fundo (z=-236..-254).
  // -------------------------------------------------------------------------
  for (let i = 0; i < 32; i++) {
    const a = (2 * PI * i) / 32
    const s = sin(a), c = cos(a)
    const back = Math.max(0, -c)
    const front = Math.max(0, c)
    const h = 508 - 220 * front - 86 * Math.abs(s) + 18 * back
    const q = r() * 24
    const rz = c < 0 ? 248 : 206
    b(
      [
        [20 * s, 82, -16 + 18 * c],
        [102 * s, 102, 128 * c - 14],
        [176 * s, 188, (c < 0 ? 228 : 196) * c - 16],
        [196 * s, 294, rz * c - 18],
        [176 * s, h - 34, (rz - 18) * c - 22],
        [156 * s, h + q, (rz - 38) * c - 24],
      ],
      62, null, 0, 0.84, 3,
    )
  }

  // -------------------------------------------------------------------------
  // 2. CORTINA DE COSTAS E NUCA FLUIDA EM CAMADAS (COMPRIMENTO ATE O OMBRO)
  // -------------------------------------------------------------------------
  // Camada inferior longa da nuca caindo suave atras do pescoco (camada 3 — balanco livre)
  for (let i = 0; i < 24; i++) {
    const a = 1.66 + i * 0.125
    const s = sin(a), c = cos(a)
    const center = Math.pow(Math.max(0, -c), 1.4)
    const h = 576 + 34 * center - 30 * Math.abs(s) + r() * 34
    const q = a + 0.06 * sin(i * 2.1)
    const j = a + 0.05 * (r() - 0.5)
    b(
      [
        [118 * s, 214, 178 * c - 20],
        [188 * s, 326, 246 * c - 16],
        [180 * sin(q), 438, 242 * cos(q) - 18],
        [164 * sin(j), h - 56, 218 * cos(j) - 20],
        [150 * sin(j + 0.04), h, 198 * cos(j + 0.04) - 22],
      ],
      38 + r() * 16, null, 3, 0.90 + r() * 0.12, 4,
    )
  }

  // Massas longas fluidas do medio-occipital (camada 1 — acompanham o cranio fundo z=-236)
  for (let i = 0; i < 20; i++) {
    const a = 1.54 + i * 0.162
    const s = sin(a), c = cos(a)
    const h = 486 + r() * 98
    const j = a - 0.10 + 0.20 * r()
    b(
      [
        [96 * s, 134, 138 * c - 16],
        [174 * sin(j), 226, 232 * cos(j) - 20],
        [198 * s, 328, 256 * c - 18],
        [188 * sin(a + 0.05), h - 46, 246 * cos(a + 0.05) - 20],
        [176 * sin(a + 0.10), h, 224 * cos(a + 0.10) - 24],
      ],
      50 + r() * 16, null, 1, 0.96 + r() * 0.14, 4,
    )
  }

  // Varredura superior-traseira longa e sedosa (silhueta arredondada e elegante!)
  for (let i = 0; i < 16; i++) {
    const a = 1.44 + i * 0.20
    const u = a - 0.16 + 0.08 * r()
    const j = a + 0.10
    const h = 396 + 118 * r()
    const w = 52 + 20 * r()
    b(
      [
        [24, 102, 22],
        [100 * sin(u), 108, 128 * cos(u) - 14],
        [172 * sin(u), 184, 228 * cos(u) - 20],
        [198 * sin(a), (h + 206) * 0.5, 252 * cos(a) - 20],
        [sin(j) * (196 + 12 * r()), h + 12 * (r() - 0.5), cos(j) * 246 - 24],
      ],
      w, null, 1, 1.02 + r() * 0.16, 4,
    )
  }

  // -------------------------------------------------------------------------
  // 3. LATERAIS: MECHAS GRACIOSAS A FRENTE E ATRAS DAS ORELHAS ELFIAS (z=-93..+3)
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    // Longas mechas finas emoldurando as bochechas A FRENTE das orelhas (balanco leve!)
    b(
      [[s * 88, 198, 134], [s * 160, 266, 118], [s * 176, 366, 86], [s * 162, 468, 78], [s * 138, 566, 76]],
      28, [s, 0, 0.72], 3, 1.00, 4,
    )
    b(
      [[s * 102, 212, 116], [s * 168, 286, 82], [s * 178, 386, 56], [s * 162, 492, 54], [s * 136, 594, 58]],
      22, [s, 0, 0.65], 3, 0.94, 3,
    )
    b(
      [[s * 114, 232, 92], [s * 172, 312, 48], [s * 174, 412, 34], [s * 158, 514, 38], [s * 144, 558, 42]],
      16, [s, 0, 0.60], 3, 1.08, 2,
    )

    // Faixas laterais passando ACIMA da base da orelha e descendo suaves na nuca (sem pontas saltadas!)
    for (let i = 0; i < 4; i++) {
      const h = [416, 444, 476, 502][i]
      const z = 54 - 36 * i
      b(
        [
          [s * 74, 150, 74],
          [s * 124, 174 + i * 14, z + 48],
          [s * 176, 248 + i * 12, z + 10],
          [s * 184, (h + 248 + i * 12) * 0.5, z - 48],
          [s * (174 + r() * 10), h, z - 122],
        ],
        40, [s, 0.34, 0.25], 1, 1.03, 3,
      )
    }

    // Volume limpo passando ATRAS da orelha (preserva toda a orelha elfica livre!)
    b(
      [[s * 108, 156, 98], [s * 174, 230, 60], [s * 190, 312, -16], [s * 186, 412, -104], [s * 176, 514, -148]],
      46, [s, 0.14, 0.18], 1, 1.03, 4,
    )
    b(
      [[s * 154, 298, -104], [s * 174, 384, -126], [s * 164, 476, -142], [s * 154, 566, -146]],
      36, [s, 0, -0.42], 3, 0.96, 4,
    )
    b(
      [[s * 128, 266, -172], [s * 170, 348, -196], [s * 166, 456, -206], [s * 160, 558, -198]],
      38, [s, 0, -0.72], 3, 0.98, 4,
    )

    // Filetes luminosos delicados ao lado do rosto e atras da orelha
    b([[s * 144, 312, 92], [s * 164, 404, 72], [s * 146, 502, 76], [s * 130, 588, 86]], 8, [s, 0, 1], 3, 1.18, 1)
    b([[s * 152, 376, -104], [s * 160, 464, -118], [s * 148, 542, -116], [s * 142, 602, -102]], 11, [s, 0, -0.35], 3, 1.08, 2)
  }

  // -------------------------------------------------------------------------
  // 4. FRENTE: FRANJA EM CORTINA ABERTA E ASSIMETRICA (OLHOS AZUIS 100% LIVRES)
  // -------------------------------------------------------------------------
  const front = [0, 0, 1]
  // Risca suave fora do centro
  const raiz = [46, 134, 118]

  // Cortinas laterais principais moldurando a testa alta e as temporas
  b([raiz, [-8, 146, 154], [-96, 200, 174], [-162, 286, 144], [-186, 396, 100]], 46, front, 1, 1.06)
  b([raiz, [88, 152, 154], [146, 212, 160], [180, 294, 126], [190, 402, 88]], 44, front, 1, 1.04)

  // Mechas delicadas da franja em cortina aberta sobre o meio da testa (camada 2 — livres!)
  b([raiz, [16, 178, 184], [-42, 244, 210], [-98, 308, 198], [-148, 356, 158]], 40, front, 2, 1.08)
  b([raiz, [4, 192, 192], [-22, 258, 214], [-60, 326, 204], [-104, 360, 176]], 28, front, 2, 1.15)
  b([raiz, [70, 182, 184], [116, 248, 198], [148, 316, 172], [166, 368, 136]], 36, front, 2, 1.05)
  b([raiz, [66, 194, 190], [88, 260, 208], [110, 322, 190], [134, 354, 160]], 22, front, 2, 1.16)

  // Fio fino central em V sutil (nao tampa sobrancelhas nem olhos azuis!)
  b([raiz, [18, 186, 196], [-4, 252, 214], [-18, 316, 210], [-12, 344, 204]], 14, front, 2, 1.16, 2)

  // Filetes brilhantes na franja e silhueta superior
  b([raiz, [-18, 148, 166], [-94, 196, 182], [-152, 264, 154], [-182, 342, 114]], 10, front, 3, 1.22, 1)
  b([raiz, [76, 156, 164], [134, 208, 168], [174, 276, 140], [192, 346, 102]], 10, front, 3, 1.20, 1)

  // -------------------------------------------------------------------------
  // 5. COROA EM VISTA SUPERIOR (TOPO 100% FECHADO E ESCULTURAL)
  // -------------------------------------------------------------------------
  const cima = [0, 1, 0]

  // Cobertura fixa da cupula acima do apice real (y=86.9 -> localY=367)
  for (let i = 0; i < 12; i++) {
    const a = i / 11
    b(
      [
        raiz,
        [44 - 88 * a, 98, 66 + 46 * a],
        [48 - 178 * a, 76 + 18 * a, -20 + 114 * a],
        [68 - 228 * a, 106 + 14 * a, -158 + 216 * a],
        [104 - 288 * a, 204, -242 + 244 * a],
      ],
      62, cima, 0, 0.96, 4,
    )
  }
  b([raiz, [-10, 128, 162], [-80, 164, 182], [-136, 232, 162], [-174, 336, 128]], 54, [0, 0.65, 1], 0, 0.98, 4)
  b([raiz, [90, 132, 150], [136, 178, 160], [168, 254, 142], [184, 350, 110]], 50, [0, 0.65, 1], 0, 0.98, 4)

  // Arcos principais longos saindo da risca sobre a cupula (camada 1)
  b([raiz, [88, 110, 74], [122, 100, -18], [164, 138, -124], [186, 232, -208]], 48, cima, 1, 1.07, 5)
  b([raiz, [68, 96, 62], [72, 78, -28], [94, 106, -138], [136, 202, -226]], 54, cima, 1, 1.08, 5)
  b([raiz, [48, 92, 66], [30, 72, -24], [32, 92, -132], [70, 184, -236]], 52, cima, 1, 1.14, 5)
  b([raiz, [34, 90, 72], [-10, 72, -10], [-22, 88, -122], [-4, 176, -240]], 52, cima, 1, 1.15, 6)
  b([raiz, [22, 94, 78], [-48, 76, 8], [-82, 98, -104], [-86, 182, -222]], 54, cima, 1, 1.16, 5)
  b([raiz, [8, 102, 86], [-80, 90, 34], [-134, 120, -68], [-152, 206, -198]], 48, cima, 1, 1.11, 5)
  b([raiz, [-4, 116, 104], [-96, 110, 70], [-156, 152, -14], [-186, 240, -122]], 42, cima, 1, 1.14, 4)

  // Filetes luminosos de luar na coroa
  b([raiz, [34, 88, 70], [-14, 68, -6], [-32, 82, -110], [-16, 156, -222]], 15, cima, 1, 1.22, 2)
  b([raiz, [58, 94, 66], [62, 72, -22], [80, 96, -126], [116, 174, -214]], 14, cima, 1, 1.20, 2)
  b([raiz, [4, 100, 88], [-64, 86, 38], [-122, 116, -42], [-158, 178, -138]], 14, [0, 0.9, 0.2], 1, 1.18, 2)

  return finish()
}
