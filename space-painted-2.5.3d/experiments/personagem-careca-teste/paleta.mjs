// Paleta unificada extraída das medições da folha frontal (01-frente-careca.jpg)
// Sem nenhuma imagem ou raster em tempo de geração.

export const CX = 423.5
export const Y_CROWN = 75
export const Y_CHIN = 244
export const Y_SOLE = 1230

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const mix = (a, b, t) => a + (b - a) * t
export const mixRGB = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

// Pele feminina quente pêssego-claro (calibrada em skinLight [250,201,168] e skinShadow [220,158,135])
export const SKIN_LIGHT = [251, 206, 174]
export const SKIN_MID = [248, 199, 167]
export const SKIN_WARM = [235, 177, 148]
export const SKIN_SHADOW = [212, 148, 124]
export const SKIN_DEEP = [174, 114, 96]
export const SKIN_BLUSH = [238, 152, 134]

export function skinTone(shade = 0.25, blush = 0, cool = 0) {
  const s = clamp(shade, 0, 1)
  let c
  if (s < 0.35) c = mixRGB(SKIN_LIGHT, SKIN_MID, s / 0.35)
  else if (s < 0.72) c = mixRGB(SKIN_MID, SKIN_WARM, (s - 0.35) / 0.37)
  else c = mixRGB(SKIN_WARM, SKIN_SHADOW, (s - 0.72) / 0.28)
  if (s > 0.92) c = mixRGB(c, SKIN_DEEP, (s - 0.92) / 0.08 * 0.65)
  if (blush > 0) c = mixRGB(c, SKIN_BLUSH, clamp(blush, 0, 0.55))
  if (cool > 0) c = [c[0] - cool * 10, c[1] - cool * 6, c[2] + cool * 3]
  return [clamp(c[0], 0, 255), clamp(c[1], 0, 255), clamp(c[2], 0, 255)]
}

// Top esportivo cropped off-white creme (medido: [237,230,223] / sombra [207,192,185])
export const TOP_LIGHT = [240, 234, 227]
export const TOP_MID = [231, 224, 217]
export const TOP_SHADOW = [198, 187, 180]
export const TOP_FOLD = [174, 162, 156]

export function topTone(shade = 0.2, fold = 0) {
  const s = clamp(shade, 0, 1)
  let c = s < 0.45
    ? mixRGB(TOP_LIGHT, TOP_MID, s / 0.45)
    : mixRGB(TOP_MID, TOP_SHADOW, (s - 0.45) / 0.55)
  if (fold > 0) c = mixRGB(c, TOP_FOLD, clamp(fold, 0, 0.75))
  return c
}

// Shorts dolphin azul-ardósia pastel (medido: [176,187,201] / sombra [145,153,167])
export const SHORTS_LIGHT = [184, 196, 210]
export const SHORTS_MID = [171, 183, 198]
export const SHORTS_SHADOW = [140, 150, 166]
export const SHORTS_FOLD = [116, 126, 144]

export function shortsTone(shade = 0.25, fold = 0) {
  const s = clamp(shade, 0, 1)
  let c = s < 0.45
    ? mixRGB(SHORTS_LIGHT, SHORTS_MID, s / 0.45)
    : mixRGB(SHORTS_MID, SHORTS_SHADOW, (s - 0.45) / 0.55)
  if (fold > 0) c = mixRGB(c, SHORTS_FOLD, clamp(fold, 0, 0.8))
  return c
}

// Interpolação linear / Catmull-Rom sobre tabelas ordenadas
export function sampleTable(tbl, key, col = 1) {
  if (key <= tbl[0][0]) return tbl[0][col]
  const last = tbl.length - 1
  if (key >= tbl[last][0]) return tbl[last][col]
  let i = 0
  while (i < last - 1 && tbl[i + 1][0] < key) i++
  const [k0, k1] = [tbl[i][0], tbl[i + 1][0]]
  const t = (key - k0) / Math.max(1e-6, k1 - k0)
  // Catmull-Rom 1D suave com travamento monotônico brando
  const p0 = tbl[Math.max(0, i - 1)][col]
  const p1 = tbl[i][col]
  const p2 = tbl[i + 1][col]
  const p3 = tbl[Math.min(last, i + 2)][col]
  const t2 = t * t, t3 = t2 * t
  const cr = 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  )
  const lin = p1 + (p2 - p1) * t
  return mix(lin, cr, 0.7)
}
