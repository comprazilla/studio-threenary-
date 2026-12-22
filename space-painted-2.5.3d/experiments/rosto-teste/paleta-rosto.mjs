// Paleta luminosa de retrato 3D estilizado-anatômico e utilitários matemáticos
// (ZERO imagem, ZERO primitivas, ZERO anéis 2*PI + sin/cos)
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const mix = (a, b, t) => a + (b - a) * t
export const mixRGB = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const fade = x => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export const bell = t => Math.exp(-t * t)

// Pele quente luminosa estilo estúdio / retrato pintado (sem aspecto de manequim cinzento)
export const SKIN = {
  base:     [242, 200, 178], // pêssego-porcelana quente (#f2c8b2)
  light:    [255, 232, 214], // luz quente na testa, dorso/ponta do nariz, arco zigomático
  shade:    [206, 152, 130], // sombra suave nas têmporas, mandíbula e pescoço
  deep:     [148,  92,  76], // oclusão quente (sob o queixo, narinas, concha da orelha)
  blush:    [234, 144, 132], // rubor natural nas maçãs, ponta do nariz e orelhas
  cool:     [186, 148, 144], // subtom sutil frio-malva nas têmporas e pálpebra inferior
  crease:   [162, 102,  86], // dobra da pálpebra superior e filtro labial
}

export const LIPS = {
  base:     [218, 118, 114], // rosa-pêssego vivo e natural (#da7672)
  upper:    [194,  96,  94], // lábio superior levemente mais profundo (plano inclinado para baixo)
  light:    [255, 214, 202], // brilho acetinado macio no lábio inferior
  shade:    [146,  64,  62], // fenda central e cantinhos
  edge:     [234, 158, 146], // borda suave do vermelhão
}

export const BROW = {
  base:     [ 72,  46,  36], // castanho-espresso quente (#482e24)
  mid:      [108,  70,  54],
  light:    [142,  96,  74],
  deep:     [ 44,  26,  20],
}

export const LASH = {
  base:     [ 34,  20,  18],
  soft:     [ 78,  50,  44],
}

export const EYE = {
  sclera:   [250, 244, 240],
  scleraSh: [198, 180, 174],
  limbal:   [ 44,  24,  16],
  irisTop:  [ 96,  54,  26], // topo café-castanho sob sombra da pálpebra
  irisBot:  [208, 148,  76], // base mel-âmbar luminosa
  pupil:    [ 22,  14,  12],
  shine:    [255, 253, 248],
  tearDuct: [214, 134, 126],
}

export const MOUTH = {
  dark:     [ 56,  22,  24],
  tongue:   [182,  94,  92],
  teeth:    [244, 238, 230],
}

// Interpolação cúbica suave por chaves [s, v1, v2, ...]
export function interpolate(keys, s) {
  let i = 1
  while (i < keys.length - 1 && keys[i][0] < s) i++
  const l = keys[Math.max(0, i - 2)]
  const a = keys[i - 1]
  const b = keys[i]
  const r = keys[Math.min(keys.length - 1, i + 1)]
  const h = Math.max(1e-6, b[0] - a[0])
  const t = clamp((s - a[0]) / h, 0, 1)
  const out = new Array(a.length - 1)
  for (let j = 0; j < out.length; j++) {
    const k = j + 1
    out[j] = mix(a[k], b[k], fade(t)) + h * (
      t * (1 - t) * (1 - t) * (b[k] - l[k]) / Math.max(1e-6, b[0] - l[0]) -
      t * t * (1 - t) * (r[k] - a[k]) / Math.max(1e-6, r[0] - a[0])
    )
  }
  return out
}

// Amostrador Catmull-Rom 2D com espaçamento uniforme por comprimento de arco
export function stroke2D(nodes, pitch, emit) {
  let px = nodes[0][0], pz = nodes[0][1], remain = 0
  let total = 0
  const lens = [0]
  for (let i = 1; i < nodes.length; i++) {
    total += Math.hypot(nodes[i][0] - nodes[i - 1][0], nodes[i][1] - nodes[i - 1][1])
    lens.push(total)
  }
  if (total < 1e-6) return
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 2)]
    const b = nodes[i - 1]
    const c = nodes[i]
    const d = nodes[Math.min(nodes.length - 1, i + 1)]
    const segLen = Math.hypot(c[0] - b[0], c[1] - b[1])
    const steps = Math.max(5, Math.ceil(segLen / Math.max(0.24, pitch * 0.62)))
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const t2 = t * t, t3 = t2 * t
      const x = 0.5 * ((2 * b[0]) + (-a[0] + c[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (-a[0] + 3 * b[0] - 3 * c[0] + d[0]) * t3)
      const z = 0.5 * ((2 * b[1]) + (-a[1] + c[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (-a[1] + 3 * b[1] - 3 * c[1] + d[1]) * t3)
      const stepLen = Math.hypot(x - px, z - pz)
      if (stepLen > 1e-6) {
        while (remain <= stepLen) {
          const f = remain / stepLen
          const u = (lens[i - 1] + (j - 1 + f) / steps * (lens[i] - lens[i - 1])) / total
          emit(mix(px, x, f), mix(pz, z, f), clamp(u, 0, 1))
          remain += pitch
        }
        remain -= stepLen
      }
      px = x; pz = z
    }
  }
}

export function sample1D(arr, t) {
  const u = clamp(t, 0, 1) * (arr.length - 1.0001)
  const i = Math.floor(u), f = u - i
  const a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[i + 1], d = arr[Math.min(arr.length - 1, i + 2)]
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}
