// Paleta luminosa estilo VRoid / Genshin Impact / Sora (Anime Clássico 3D)
// ZERO imagem de referência, ZERO primitivas, ZERO anéis 2*PI + sin/cos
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

// Pele porcelana-pêssego clara típica de VRoid / Genshin (sombras quentes limpas, zero cinza!)
export const SKIN = {
  base:     [255, 229, 212], // porcelana quente luminosa (#ffe5d4)
  light:    [255, 244, 236], // brilho suave testa / ponta do nariz / maçãs
  shade:    [238, 194, 174], // sombra cel limpa (nunca lamacenta!)
  deep:     [206, 146, 128], // oclusão suave sob queixo, pescoço e interior da orelha
  blush:    [255, 166, 158], // rubor rosado anime fofo
  crease:   [168, 114, 102], // linha delicada de dobra da pálpebra e sob o nariz
}

// Boca / lábios limpos anime (traço delicado rosado-terracota, interior coral quente)
export const LIPS = {
  line:     [148,  82,  78], // traço fino anime (#94524e)
  tint:     [250, 176, 168], // toque sutil rosado no lábio inferior
  gloss:    [255, 232, 224], // micro-brilho macio no centro
  corner:   [120,  62,  60],
}

export const MOUTH = {
  dark:     [118,  44,  48], // fundo vinho-coral quente anime
  deep:     [ 78,  26,  32],
  tongue:   [238, 126, 126], // língua coral fofa
  teeth:    [255, 252, 248], // dentes brancos limpos em faixa contínua
}

// Sobrancelhas finas e cílios escuros ameixa-café (padrão Sora / Genshin)
export const BROW = {
  base:     [ 68,  48,  58], // ameixa-café suave (#44303a)
  light:    [108,  80,  90],
}

export const LASH = {
  base:     [ 36,  24,  28], // delineado nítido e aveludado
  soft:     [ 96,  66,  68],
  crease:   [138,  88,  78],
}

// Olhos joia dourado-âmbar estilo Sora / Genshin (recolorível em tempo real pelo seletor!)
export const EYE = {
  sclera:    [255, 253, 252],
  scleraSh:  [222, 214, 232], // sombra cel lavanda-clara da pálpebra superior
  limbal:    [ 68,  40,  22],
  irisTop:   [146,  86,  28], // topo âmbar-castanho profundo sob sombra da pálpebra
  irisMid:   [228, 158,  56], // meio dourado rico
  irisBot:   [255, 226, 114], // crescente mel-solar luminoso inferior
  pupil:     [ 42,  22,  14],
  pupilRing: [255, 206,  92],
  shine:     [255, 255, 255],
  tearDuct:  [244, 178, 172],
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
