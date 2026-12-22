// Kaito — corpo masculino atletico em pintura espacial (gotas Catmull-Rom).
// Coordenadas medidas em `kaito-2d.png` (1024 x 1536, cx = 512, sola = 1458).
// Profundidade Z masculina: ombros largos, peitoral definido, cintura reta,
// quadril estreito, panturrilha/joelho anatomicos e pescoco firme encaixado na nuca.

const mix = (a, b, t) => a + t * (b - a)
const clamp = x => Math.min(1, Math.max(0, x))
const fade = x => { const t = clamp(x); return t * t * (3 - 2 * t) }
const bell = x => Math.exp(-x * x)
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

function interpolate(keys, y) {
  let i = 1
  while (i < keys.length - 1 && keys[i][0] < y) i++
  const l = keys[Math.max(0, i - 2)], a = keys[i - 1], b = keys[i], r = keys[Math.min(keys.length - 1, i + 1)]
  const h = Math.max(1e-6, b[0] - a[0]), t = clamp((y - a[0]) / h)
  return a.slice(1).map((v, j) => {
    const k = j + 1
    return mix(v, b[k], fade(t)) + h * (
      t * (1 - t) ** 2 * (b[k] - l[k]) / Math.max(1e-6, b[0] - l[0]) -
      t * t * (1 - t) * (r[k] - v) / Math.max(1e-6, r[0] - a[0])
    )
  })
}

// [y, cx, half_w, z_front, z_pec, z_side, z_blade, z_back]
const trunk = [
  [272, 512,  32,  14,  10,  -4, -22, -28],
  [300, 512,  36,  16,  12,  -4, -24, -32],
  [324, 512,  40,  18,  13,  -4, -28, -36],
  [346, 512,  58,  24,  18,  -4, -36, -44],
  [364, 512,  98,  34,  26,  -8, -48, -58],
  [384, 512, 152,  46,  38, -10, -60, -70],
  [412, 512, 184,  58,  52,  -8, -68, -76],
  [444, 512, 198,  66,  64,  -6, -72, -78],
  [478, 512, 190,  70,  70,  -2, -72, -76], // peitoral masculino
  [514, 512, 162,  68,  64,   0, -68, -72],
  [544, 512, 128,  64,  56,   2, -62, -66], // linha das axilas / fim manga
  [582, 512, 117,  60,  52,   4, -56, -60],
  [624, 512, 112,  58,  50,   6, -50, -54], // cintura atletica reta
  [664, 512, 112,  58,  50,   6, -52, -56],
  [704, 512, 116,  60,  52,   2, -62, -68],
  [742, 512, 124,  62,  52,  -4, -74, -80], // gluteo masculino moderado
  [774, 512, 126,  58,  48,  -4, -74, -78], // barra da camisa / inicio calca
  [796, 512, 120,  46,  38,  -2, -62, -64],
  [814, 512,  82,  26,  20,   0, -34, -36],
  [824, 512,  16,   6,   4,   0,  -8,  -9],
]

// [y, L0, L1, R0, R1, z_front, z_back, z_side]
const arms = [
  [412, 336, 404, 620, 688,  10, -38, -12],
  [444, 314, 400, 624, 710,  22, -48, -12],
  [480, 303, 388, 636, 720,  28, -50, -10],
  [514, 289, 376, 648, 735,  26, -46, -10],
  [540, 279, 366, 657, 743,  24, -44, -10], // fim manga curta
  [575, 260, 344, 680, 764,  22, -40,  -9], // biceps
  [612, 236, 318, 706, 788,  20, -38,  -8],
  [650, 219, 300, 724, 805,  22, -32,  -4], // cotovelo
  [690, 203, 272, 752, 821,  26, -20,   2], // antebraco
  [730, 187, 237, 787, 837,  28, -10,   8],
  [768, 173, 216, 808, 851,  30,  -4,  12], // punho
]

// [y, L0, L1, R0, R1, z_front, z_back, z_side]
const legs = [
  [768, 384, 508, 516, 640,  52, -72,  -6],
  [800, 380, 496, 528, 644,  58, -80,  -6],
  [840, 373, 498, 526, 650,  60, -82,  -6],
  [880, 368, 496, 528, 655,  58, -78,  -4],
  [920, 366, 492, 532, 657,  56, -68,  -2],
  [960, 366, 478, 546, 657,  52, -52,   2],
  [1000, 369, 472, 552, 654, 48, -40,   6],
  [1040, 373, 466, 558, 650, 46, -34,   8], // joelho
  [1080, 371, 458, 566, 652, 42, -38,   4],
  [1120, 364, 449, 575, 659, 34, -52,  -4], // panturrilha
  [1160, 357, 446, 578, 667, 28, -62, -10],
  [1200, 358, 442, 582, 666, 22, -56, -12],
  [1250, 362, 426, 598, 660, 16, -44, -12],
  [1300, 362, 417, 607, 660, 14, -36, -10],
  [1342, 360, 412, 611, 663, 14, -34,  -8], // tornozelo
]

function stroke(nodes, pitch, emit) {
  let px = nodes[0][0], pz = nodes[0][1], remain = 0
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 2)], b = nodes[i - 1], c = nodes[i], d = nodes[Math.min(nodes.length - 1, i + 1)]
    const segLen = Math.hypot(c[0] - b[0], c[1] - b[1])
    const steps = Math.max(6, Math.ceil(segLen * 1.15))
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const sample = k => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))
      const x = sample(0), z = sample(1), len = Math.hypot(x - px, z - pz)
      if (len > 0) while (remain < len) {
        const f = remain / len
        emit(mix(px, x, f), mix(pz, z, f), (i - 1 + (j - 1 + f) / steps) / (nodes.length - 1))
        remain += pitch
      }
      remain -= len; px = x; pz = z
    }
  }
}

function isBg(r, g, b) {
  return fade((b - g - 10) / 5) * fade((b - r - 22) / 7) * fade((52 - r) / 12)
}

export function paintBody(dot, pixels) {
  const pitch = 1.08
  const skinBright = [218, 174, 142]
  const skinWarm = [180, 128, 96]
  const shirtBase = [76, 76, 82]
  const shirtShade = [52, 52, 58]
  const pantsBase = [44, 46, 58]
  const pantsShade = [29, 31, 41]

  function mark(x, y, z, front, kind, tRear) {
    let baseC, shadeC
    if (kind === 0) { baseC = skinBright; shadeC = skinWarm }
    else if (kind === 1) { baseC = shirtBase; shadeC = shirtShade }
    else { baseC = pantsBase; shadeC = pantsShade }

    let [r, g, b] = mix3(baseC, shadeC, clamp(tRear))
    // Costura vermelha discreta nas costas da camisa atletica
    if (kind === 1 && front < 0.35 && y > 400 && y < 766) {
      const dx = Math.abs(x - 512)
      const seam = bell((dx - (96 - 10 * fade((y - 520) / 120))) / 2.2)
      ;[r, g, b] = mix3([r, g, b], [122, 42, 44], 0.55 * seam)
    }

    const k = 4 * (Math.max(0, Math.min(1535, Math.round(y))) * 1024 + Math.max(0, Math.min(1023, Math.round(x))))
    const R = pixels[k], G = pixels[k + 1], B = pixels[k + 2]
    const bg = isBg(R, G, B)
    if (front > 0) {
      const skinOk = kind === 0 ? fade((R - 115) / 50) : 1
      const w = front * (1 - bg) * skinOk
      r = mix(r, R, w); g = mix(g, G, w); b = mix(b, B, w)
    }
    if (kind === 0 && y < 380) {
      const shadow = 0.14 * bell((y - 332) / 26) * fade((z + 24) / 38)
      ;[r, g, b] = mix3([r, g, b], [156, 102, 74], shadow)
    }
    dot(x, y, z, r, g, b, pitch)
  }

  // Tronco + pescoco
  for (let y = 272; y < 824; y += pitch) {
    const [cx, w, f, pec, l, blade, back] = interpolate(trunk, y)
    for (const sign of [-1, 1]) {
      const shoulder = bell((y - 420) / 42)
      const nodes = [
        [0, f],
        [0.24 * w, mix(f, pec, 0.42)],
        [0.54 * w, pec],
        [0.84 * w, mix(pec, l, 0.34 + 0.14 * shoulder)],
        [w, l],
        [0.88 * w, mix(l, blade, 0.68)],
        [0.56 * w, blade],
        [0.24 * w, mix(blade, back, 0.68)],
        [0, back],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = cx + sign * a
        const front = 1 - fade((u - 0.34) / 0.18)
        // Decote em V frontal / gola traseira alta
        const vNeck = front > 0.2 ? (346 + 58 * (1 - Math.min(1, a / 54))) : (352 + 12 * bell(a / 56))
        const isNeck = y < vNeck
        const kind = isNeck ? 0 : y < 770 ? 1 : 2
        const glute = bell((y - 742) / 48)
        z += glute * (1 - front) * (7 * bell(a / 18) - 2 * bell((a - 54) / 38))
        z += front * bell((y - 478) / 38) * (4.5 * bell((a - 56) / 30) - 1.5 * bell(a / 14))
        const tRear = 0.16 + 0.48 * fade((u - 0.28) / 0.35) * (1 - 0.42 * bell((u - 0.76) / 0.18)) + 0.18 * glute * bell(a / 12)
        mark(x, y, z, front, kind, tRear)
      })
    }
  }

  // Pernas e bracos
  for (const table of [legs, arms]) {
    const leg = table === legs
    for (let y = table[0][0]; y <= table.at(-1)[0]; y += pitch) {
      const [L0, L1, R0, R1, f, back, l] = interpolate(table, y)
      for (const [inner, outer] of [[L0, L1], [R0, R1]]) {
        const w = outer - inner
        const nodes = [
          [0, l], [0.09, mix(l, f, 0.60)], [0.40, f], [0.69, mix(f, l, 0.08)], [0.92, mix(f, l, 0.48)], [1, l],
          [0.91, mix(l, back, 0.62)], [0.62, back], [0.32, mix(l, back, 0.90)], [0.09, mix(l, back, 0.60)], [0, l],
        ]
        stroke(nodes.map(([u, z]) => [inner + w * u, z]), pitch, (x, z, u) => {
          const s = (x - inner) / w
          const front = 1 - fade((u - 0.30) / 0.22)
          const kind = leg ? 2 : (y < 538 ? 1 : 0)
          if (leg) {
            z += front * (3.5 * bell((y - 1040) / 26) * bell((s - 0.5) / 0.24) + 2.5 * bell((y - 1160) / 86) * bell((s - 0.42) / 0.14))
          }
          const tRear = 0.16 + 0.48 * fade((u - 0.30) / 0.36) * (1 - 0.36 * bell((u - 0.72) / 0.18))
          mark(x, y, z, front, kind, tRear)
        })
      }
    }
  }
}
