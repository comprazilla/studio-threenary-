// Utilitários matemáticos e paleta anatômica procedural do pé direito feminino (zero imagem, zero anéis 2*PI)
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

// Paleta de pele delicada feminina (tom neutro luminoso para permitir ajuste de pele ao vivo)
export const SKIN = {
  base:    [237, 198, 176], // tom médio macio
  light:   [250, 224, 206], // dorso iluminado, tendões, crista do tornozelo
  shade:   [202, 152, 129], // laterais, depressões retromaleolares
  deep:    [156, 102, 86],  // oclusão entre dedos, sulco sob os dedos e arco
  blush:   [228, 152, 140], // rubor arterial suave no calcanhar, bola do pé, maléolos e pontas
  sole:    [242, 207, 189], // sola levemente mais pálida e rosada nas almofadas de apoio
  crease:  [168, 108, 94],  // dobras finas do tornozelo e interfalângicas
  vein:    [158, 168, 178], // veias dorsais delicadas azul-oliva sob a pele fina
}

// Paleta natural de unhas dos pés
export const NAIL = {
  bed:     [234, 184, 178], // leito translúcido rosado
  lunula:  [249, 240, 234], // meia-lua marfim suave
  tip:     [248, 242, 235], // borda livre esbranquiçada limpa
  cuticle: [210, 155, 142], // dobra quente da cutícula
  shine:   [255, 251, 248], // reflexo acetinado dorsal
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

// Operações vetoriais 3D simples
export const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
export const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const vNorm = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// Rotação Rodrigues em torno de eixo unitário k
export function rotAxis(v, k, rad) {
  const c = Math.cos(rad), s = Math.sin(rad)
  const d = vDot(k, v)
  const cr = vCross(k, v)
  return [
    v[0] * c + cr[0] * s + k[0] * d * (1 - c),
    v[1] * c + cr[1] * s + k[1] * d * (1 - c),
    v[2] * c + cr[2] * s + k[2] * d * (1 - c),
  ]
}
