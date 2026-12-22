// Núcleo matemático e paletas 100% independentes — Personagem Completa V1 (ZERO referência, ZERO cópia)
// Unidade: milímetros (Y = 0 no chão, pés descalços apoiados em Y = 0, +Z frente, +X direita).

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const mix = (a, b, t) => a + (b - a) * t
export const bell = t => Math.exp(-t * t)
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const fade = t => smooth(0, 1, t)

export const mixRGB = (c0, c1, t) => {
  const k = clamp(t, 0, 1)
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * k),
    Math.round(c0[1] + (c1[1] - c0[1]) * k),
    Math.round(c0[2] + (c1[2] - c0[2]) * k),
  ]
}

// Interpolação monotônica suave por tabela [y, v0, v1, ...]
export function lerpTable(table, y) {
  const n = table.length
  if (y <= table[0][0]) return table[0].slice(1)
  if (y >= table[n - 1][0]) return table[n - 1].slice(1)
  for (let i = 0; i < n - 1; i++) {
    const a = table[i]
    const b = table[i + 1]
    if (y >= a[0] && y <= b[0]) {
      const t = (y - a[0]) / Math.max(1e-6, b[0] - a[0])
      // Catmull-Rom leve entre 4 linhas vizinhas para eliminar quinas horizontais!
      const p0 = table[Math.max(0, i - 1)]
      const p3 = table[Math.min(n - 1, i + 2)]
      const t2 = t * t
      const t3 = t2 * t
      const out = new Array(a.length - 1)
      for (let k = 1; k < a.length; k++) {
        const v0 = p0[k], v1 = a[k], v2 = b[k], v3 = p3[k]
        out[k - 1] = 0.5 * (
          (2 * v1) +
          (-v0 + v2) * t +
          (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
          (-v0 + 3 * v1 - 3 * v2 + v3) * t3
        )
      }
      return out
    }
  }
  return table[n - 1].slice(1)
}

// Amostra 1D uniforme em lista de pontos de controle (Catmull-Rom)
export function evalCurve1D(pts, u) {
  const n = pts.length - 1
  const f = clamp(u, 0, 1) * n
  const i = Math.min(n - 1, Math.floor(f))
  const t = f - i
  const p0 = pts[Math.max(0, i - 1)]
  const p1 = pts[i]
  const p2 = pts[i + 1]
  const p3 = pts[Math.min(n, i + 2)]
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  )
}

// Traço denso ao longo de polilinha 2D/Catmull-Rom (zero aneis trigonometricos 2*PI!)
export function tracePolyline(nodes, pitch, fn) {
  const segs = nodes.length - 1
  let total = 0
  const lens = new Array(segs)
  for (let i = 0; i < segs; i++) {
    const dx = nodes[i + 1][0] - nodes[i][0]
    const dy = nodes[i + 1][1] - nodes[i][1]
    lens[i] = Math.hypot(dx, dy)
    total += lens[i]
  }
  if (total < 1e-4) return
  const steps = Math.max(2, Math.ceil(total / pitch))
  let segIdx = 0
  let acc = 0
  for (let s = 0; s <= steps; s++) {
    const target = (s / steps) * total
    while (segIdx < segs - 1 && acc + lens[segIdx] < target) {
      acc += lens[segIdx]
      segIdx++
    }
    const local = lens[segIdx] > 1e-5 ? clamp((target - acc) / lens[segIdx], 0, 1) : 0
    const a = nodes[segIdx]
    const b = nodes[segIdx + 1]
    const px = mix(a[0], b[0], local)
    const py = mix(a[1], b[1], local)
    fn(px, py, s / steps)
  }
}

// Curva Catmull-Rom 2D suavizada a partir de nós de controle
export function smoothNodes2D(ctrl, sub = 4) {
  const n = ctrl.length
  const out = []
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)]
    const p1 = ctrl[i]
    const p2 = ctrl[i + 1]
    const p3 = ctrl[Math.min(n - 1, i + 2)]
    for (let k = 0; k < sub; k++) {
      const t = k / sub
      const t2 = t * t
      const t3 = t2 * t
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, y])
    }
  }
  out.push([ctrl[n - 1][0], ctrl[n - 1][1]])
  return out
}

// Marcos anatômicos únicos (7.3 cabeças, ~158.2 cm, A-pose natural, descalça em Y = 0)
export const RIG_META = {
  // Cabeça e rosto
  chinY: 1365.0,
  crownY: 1582.0,
  headPivot: [0.0, 1384.0, -18.0],
  jawPivot: [0.0, 1434.0, -6.0],
  eyeLeft:  [-34.2, 1456.0, 44.0],
  eyeRight: [ 34.2, 1456.0, 44.0],
  eyeHalfW: 16.5,
  browY: 1482.5,
  mouthY: 1400.5,
  lipHalfW: 17.5,

  // Tronco / Quadril
  hipPivot: [0.0, 886.0, -12.0],
  waistPivot: [0.0, 1040.0, -10.0],
  chestPivot: [0.0, 1185.0, -14.0],

  // Braços (A-pose ~33° para fora com axilas e dedos completamente livres!)
  shoulderL: [-144.0, 1296.0, -12.0],
  elbowL:    [-232.0, 1084.0, -24.0],
  wristL:    [-316.0,  888.0,  10.0],
  shoulderR: [ 144.0, 1296.0, -12.0],
  elbowR:    [ 232.0, 1084.0, -24.0],
  wristR:    [ 316.0,  888.0,  10.0],

  // Pernas e pés descalços (base plantar em Y = 0)
  hipL:   [-88.0, 818.0, -10.0],
  kneeL:  [-80.0, 446.0,   4.0],
  ankleL: [-82.0,  74.0, -18.0],
  ballL:  [-84.0,  18.0,  92.0],
  hipR:   [ 88.0, 818.0, -10.0],
  kneeR:  [ 80.0, 446.0,   4.0],
  ankleR: [ 82.0,  74.0, -18.0],
  ballR:  [ 84.0,  18.0,  92.0],
}

// Paletas limpas: pele porcelana-pêssego anime + roupas esportivas grafite/ardósia + olhos âmbar-ouro + unhas rosadas naturais
export const SKIN_PAL = {
  light:  [255, 241, 229],
  base:   [252, 224, 206],
  blush:  [244, 178, 172],
  shade:  [226, 186, 170],
  deep:   [194, 146, 134],
  crease: [176, 124, 114],
}

export const OUTFIT_PAL = {
  topHi:   [88, 96, 118],
  topBase: [60, 66, 84],
  topSh:   [38, 42, 56],
  topTrim: [104, 114, 138],
  shHi:    [78, 86, 108],
  shBase:  [50, 56, 72],
  shSh:    [32, 36, 48],
  shTrim:  [96, 106, 130],
}

export const NAIL_PAL = {
  base: [248, 212, 208],
  lunula: [255, 240, 236],
  tip: [255, 246, 242],
  edge: [204, 152, 146],
}

export const LIP_PAL = {
  tint:  [226, 136, 138],
  gloss: [255, 214, 210],
  line:  [158, 92, 92],
}

export const MOUTH_PAL = {
  dark:   [114, 46, 56],
  deep:   [72, 26, 36],
  tongue: [224, 112, 120],
  teeth:  [250, 246, 244],
}

export const BROW_PAL = {
  base:  [72, 52, 60],
  light: [128, 98, 106],
}

export const LASH_PAL = {
  base:   [48, 32, 42],
  soft:   [98, 66, 78],
  crease: [190, 132, 124],
}

export const EYE_PAL = {
  sclera:    [253, 251, 252],
  scleraSh:  [208, 206, 224],
  tearDuct:  [238, 168, 168],
  irisTop:   [128, 72, 22],
  irisMid:   [228, 158, 56],
  irisBot:   [252, 224, 112],
  pupilRing: [255, 236, 138],
  limbal:    [68, 36, 24],
  pupil:     [38, 20, 18],
}

export function createCloud(layerOrder) {
  const buckets = {}
  for (const k of layerOrder) buckets[k] = []

  // put aceita opcionalmente boneId (ex.: 0..31) ou metadata auxiliar para o rig!
  const put = (x, y, z, r, g, b, d, layer) => {
    const arr = buckets[layer]
    if (!arr) throw new Error(`Camada desconhecida: ${layer}`)
    arr.push(
      x, y, z,
      clamp(Math.round(r), 0, 255),
      clamp(Math.round(g), 0, 255),
      clamp(Math.round(b), 0, 255),
      d
    )
  }

  return { buckets, put }
}
