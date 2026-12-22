// Cabelo 3D esculpido e pintado em mechas contínuas fiéis a personagem_34_cabelo_v2_1797868243910.jpg:
// - 100% procedural 3D real em mechas Catmull-Rom dupla-face com raiz integrada à coroa (ZERO pontas quadradas!)
// - ZERO esferas, ZERO tubos/anéis sin/cos, ZERO capacete liso — volume orgânico em camadas em Pintura e Argila
// - Coroa arredondada contínua 360° com risca natural à esquerda e ZERO degrau ou costura na nuca
// - Franja cortina macia e assimétrica deixando olhos e sobrancelhas limpos e expressivos
// - Mechas frontais emoldurando o rosto e curvando para dentro sobre as clavículas/alças do top
// - Camadas laterais fechando o perfil sem frestas + pontas emplumadas leves virando para fora nos ombros
// - Cascata traseira cheia e orgânica em "U" suave com camadas superiores repicadas (sem dentes serrilhados!)
import { CX, clamp, mix, mixRGB, smooth } from './paleta.mjs'

const bell = t => Math.exp(-t * t)
const fade = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }

// Paleta castanho-espresso quente fiel a personagem_34_cabelo_v2_1797868243910.jpg
const HAIR_DEEP = [38, 21, 16]
const HAIR_SHADOW = [61, 36, 26]
const HAIR_MID = [92, 56, 40]
const HAIR_WARM = [124, 79, 56]
const HAIR_SHINE = [166, 118, 88]

function interpolate(keys, y) {
  let i = 1
  while (i < keys.length - 1 && keys[i][0] < y) i++
  const l = keys[Math.max(0, i - 2)], a = keys[i - 1], b = keys[i], r = keys[Math.min(keys.length - 1, i + 1)]
  const h = Math.max(1e-6, b[0] - a[0]), t = clamp((y - a[0]) / h, 0, 1)
  return a.slice(1).map((v, j) => {
    const k = j + 1
    return mix(v, b[k], fade(t)) + h * (
      t * (1 - t) ** 2 * (b[k] - l[k]) / Math.max(1e-6, b[0] - l[0]) -
      t * t * (1 - t) * (r[k] - v) / Math.max(1e-6, r[0] - a[0])
    )
  })
}

function stroke(nodes, pitch, emit) {
  let px = nodes[0][0], pz = nodes[0][1], remain = 0
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 2)], b = nodes[i - 1], c = nodes[i], d = nodes[Math.min(nodes.length - 1, i + 1)]
    const segLen = Math.hypot(c[0] - b[0], c[1] - b[1])
    const steps = Math.max(6, Math.ceil(segLen * 1.25))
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

function sampleSpline(pts, t) {
  const n = pts.length - 1
  const u = clamp(t, 0, 1) * n
  const i = Math.min(n - 1, Math.floor(u))
  const f = u - i
  const a = pts[Math.max(0, i - 1)]
  const b = pts[i]
  const c = pts[i + 1]
  const d = pts[Math.min(n, i + 2)]
  return b.map((v, k) =>
    v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k])))
  )
}

// Pintura sedosa pictórica com halo luminoso curvo na coroa e separação limpa entre mechas
function shadeHair(x, y, z, u, t, face, seed = 0, bias = 0, rimStrength = 0.40) {
  const sideAbs = Math.abs(u)
  const broadStrand = 0.5 + 0.5 * Math.sin(u * 5.8 + seed * 3.9 + t * 1.1)
  const softStrand = 0.5 + 0.5 * Math.sin(u * 11.5 + seed * 7.1)
  const fiber = 0.78 * broadStrand + 0.22 * softStrand

  const zLight = smooth(-82, 52, z)
  const yTop = 1 - smooth(64, 255, y)
  const rootDark = (1 - smooth(0.0, 0.14, t)) * 0.34
  const underDark = face < 0 ? 0.52 : 0

  let tone = clamp(0.36 + 0.23 * zLight + 0.18 * yTop + 0.09 * fiber - rootDark - underDark + bias, 0, 1)
  let col = tone < 0.40
    ? mixRGB(HAIR_DEEP, HAIR_SHADOW, tone / 0.40)
    : tone < 0.74
      ? mixRGB(HAIR_SHADOW, HAIR_MID, (tone - 0.40) / 0.34)
      : mixRGB(HAIR_MID, HAIR_WARM, (tone - 0.74) / 0.26)

  if (face > 0) {
    const bandY = 108 + 7 * Math.sin((x - CX) * 0.06 + seed * 0.7) + 14 * smooth(32, -62, z)
    const crownHalo = bell((y - bandY) / 16.5) * smooth(0.05, 0.20, t) * (1 - smooth(0.68, 0.92, sideAbs))
    const curveSheen = bell((t - 0.48) / 0.16) * bell(u / 0.64) * 0.38 * smooth(-60, 44, z)
    const spec = clamp((crownHalo * 0.68 + curveSheen * 0.36) * (0.64 + 0.46 * fiber) * (1 - 0.45 * Math.max(0, -bias)), 0, 0.76)
    col = mixRGB(col, HAIR_SHINE, spec)
  }

  const rimEdge = smooth(0.80, 0.99, sideAbs) * smooth(0.04, 0.16, t)
  const tipTint = smooth(0.86, 1.0, t) * 0.16
  col = mixRGB(col, HAIR_DEEP, clamp(rimStrength * rimEdge + tipTint, 0, 0.56))

  return col
}

// Emite uma mecha 3D esculpida dupla-face com raiz suavemente integrada à coroa e ponta orgânica
function paintHairLock(put, ctrlPts, opts = {}) {
  const {
    outDir = [0, 0, 1],
    roll0 = 0,
    roll1 = 0,
    pitch = 0.84,
    seed = 0,
    bias = 0,
    rootFade = 0.15,
    taperStart = 0.64,
    tipPow = 0.62,
    ridgeAmp = 0.18,
    rimStrength = 0.40,
    mirror = false,
  } = opts

  const sides = mirror ? [-1, 1] : [1]
  for (const sgn of sides) {
    const pts = sgn === 1
      ? ctrlPts
      : ctrlPts.map(([x, y, z, hw, th]) => [CX + (CX - x), y, z, hw, th])
    const oDir = sgn === 1 ? outDir : [-outDir[0], outDir[1], outDir[2]]
    const r0 = sgn === 1 ? roll0 : -roll0
    const r1 = sgn === 1 ? roll1 : -roll1

    let len = 0
    for (let i = 0; i < pts.length - 1; i++) {
      len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2])
    }
    const maxW = Math.max(...pts.map(p => p[3]))
    const steps = Math.max(32, Math.ceil(len / (pitch * 0.88)))
    const count = Math.max(14, Math.min(28, Math.ceil((maxW * 2.15) / (pitch * 0.92))))

    for (const face of [1, -1]) {
      for (let j = 0; j <= count; j++) {
        const sLin = (2 * j) / count - 1
        const u = Math.sign(sLin) * (1 - Math.pow(1 - Math.abs(sLin), 1.32))
        const arch = Math.pow(Math.max(0, 1 - u * u), 0.74)
        const groove = face > 0 ? ridgeAmp * Math.sin(u * 7.2 + seed * 3.1) * arch : 0

        for (let k = 0; k <= steps; k++) {
          const t = k / steps
          const [cx, cy, cz, hwRaw, thRaw] = sampleSpline(pts, t)
          const [nx, ny, nz] = sampleSpline(pts, Math.min(1, t + 0.016))
          const [px, py, pz] = sampleSpline(pts, Math.max(0, t - 0.016))

          let tx = nx - px, ty = ny - py, tz = nz - pz
          const tLen = Math.hypot(tx, ty, tz) || 1
          tx /= tLen; ty /= tLen; tz /= tLen

          let ox = oDir[0], oy = oDir[1], oz = oDir[2]
          const dotOT = ox * tx + oy * ty + oz * tz
          ox -= tx * dotOT; oy -= ty * dotOT; oz -= tz * dotOT
          const oLen = Math.hypot(ox, oy, oz) || 1
          ox /= oLen; oy /= oLen; oz /= oLen

          let bx = ty * oz - tz * oy
          let by = tz * ox - tx * oz
          let bz = tx * oy - ty * ox

          const roll = mix(r0, r1, t)
          if (Math.abs(roll) > 1e-4) {
            const cR = Math.cos(roll), sR = Math.sin(roll)
            const nbx = bx * cR + ox * sR, nby = by * cR + oy * sR, nbz = bz * cR + oz * sR
            const nox = ox * cR - bx * sR, noy = oy * cR - by * sR, noz = oz * cR - bz * sR
            bx = nbx; by = nby; bz = nbz
            ox = nox; oy = noy; oz = noz
          }

          const rootW = rootFade > 0 ? mix(0.45, 1.0, fade(t / rootFade)) : 1.0
          const rootTh = rootFade > 0 ? mix(0.16, 1.0, fade(t / rootFade)) : 1.0

          const tipTaper = t > taperStart
            ? Math.pow(clamp((1 - t) / (1 - taperStart), 0, 1), tipPow)
            : 1.0

          const hw = Math.max(0.55, hwRaw * rootW * tipTaper)
          const th = Math.max(0.35, thRaw * rootTh * Math.pow(tipTaper, 0.52))

          const latOff = u * hw
          const normOff = (face > 0 ? arch * (1 + groove) : -0.45 * arch) * th
          const x = cx + bx * latOff + ox * normOff
          const y = cy + by * latOff + oy * normOff
          const z = cz + bz * latOff + oz * normOff

          const col = shadeHair(x, y, z, u, t, face, seed + (sgn < 0 ? 1.7 : 0), bias, rimStrength)
          put(x, y, z, col[0], col[1], col[2], pitch, 'cabelo')
        }
      }
    }
  }
}

// 1. BASE CRANIANA INTERNA ESCULPIDA (senta +4px fora do crânio careca e ~4..6px DENTRO das mechas traseiras/laterais!)
// Topo arredondado em y=62.5 (silhueta oval suave!) e occipital recolhido em z=-68..-70 para ZERO costura na nuca!
const crownKeys = [
  [62.5,   0.5,   1.0,   0.0,  -4.0,  -7.5, -10.5],
  [66.5,  23.0,  24.0,  20.0,   2.0, -21.0, -30.0],
  [75.0,  39.0,  39.5,  33.0,   5.0, -34.0, -47.0],
  [88.0,  51.0,  50.0,  42.5,   6.5, -45.0, -59.5],
  [104.0, 58.5,  56.5,  49.0,   7.0, -51.5, -66.5],
  [122.0, 62.0,  58.0,  51.5,   7.0, -55.0, -69.5],
  [144.0, 62.5,  57.0,  51.0,   6.5, -55.5, -70.0],
  [166.0, 62.0,  53.5,  48.5,   6.0, -53.5, -68.0],
  [190.0, 61.0,  51.0,  46.0,   4.5, -50.5, -64.5],
  [214.0, 60.0,  49.0,  41.5,   3.0, -47.5, -61.0],
]

function paintCrownCap(put) {
  const pitch = 0.88
  const partX = CX - 5.0

  for (let y = 63.0; y <= 214.0; y += 0.90) {
    const [w, zf, zc, zs, zp, zb] = interpolate(crownKeys, y)
    for (const sign of [-1, 1]) {
      const nodes = [
        [0, zf],
        [0.28 * w, mix(zf, zc, 0.28)],
        [0.58 * w, zc],
        [0.80 * w, mix(zc, zs, 0.28)],
        [0.95 * w, mix(zc, zs, 0.68)],
        [w, zs],
        [0.86 * w, zp],
        [0.50 * w, mix(zp, zb, 0.72)],
        [0, zb],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = CX + sign * a
        const frontFaceCutY = 102.5 + 37.0 * smooth(0.08, 0.45, u) + 5.0 * bell((x - partX) / 14.0)
        if (u < 0.45 && y > frontFaceCutY) return

        // Vale delicado na risca preservando silhueta oval arredondada no topo
        const dPart = Math.abs(x - partX)
        const inPartY = smooth(63.0, 72, y) * (1 - smooth(104, 124, y)) * smooth(0.42, 0.14, u)
        const partValley = -1.6 * bell(dPart / 3.8) * inPartY
        const partLoft = +1.8 * bell((dPart - 14.0) / 13.0) * inPartY

        const strandRelief = 0.50 * Math.sin((x - partX) * 0.20 + z * 0.10) * smooth(64, 90, y)
        const yOut = y - partValley * 0.35 - partLoft * 0.28
        const zOut = z + (z >= 0 ? 1 : -1) * (partLoft * 0.35 + strandRelief)

        const tCrown = clamp((y - 63) / 151, 0, 1)
        const partBias = -0.30 * bell(dPart / 3.8) * inPartY
        const col = shadeHair(x, yOut, zOut, Math.sin((x - partX) * 0.07 + u * 2.8), tCrown, 1, 0.4, partBias, 0.10)
        put(x, yOut, zOut, col[0], col[1], col[2], pitch, 'cabelo')
      })
    }
  }
}

export function paintHair(put) {
  // 1. Base craniana interna arredondada 360° (ZERO falha careca e ZERO costura sob a cascata traseira!)
  paintCrownCap(put)

  // 2. FRANJA CORTINA EM CAMADAS SUAVES & ASSIMÉTRICAS (fiel a personagem_34_cabelo_v2_1797868243910.jpg)
  // 2a. Mecha central direita suave varrendo organicamente pela testa
  paintHairLock(put, [
    [419.5,  69.0, 22.0,  7.5, 3.6],
    [424.0,  88.0, 48.5,  9.2, 4.2],
    [431.5, 113.0, 61.2,  8.6, 3.8],
    [440.5, 134.0, 61.2,  6.2, 3.0],
    [449.0, 147.0, 58.0,  2.2, 1.6],
  ], { outDir: [0.16, -0.14, 0.98], pitch: 0.72, seed: 1.2, bias: 0.06, rootFade: 0.18, taperStart: 0.56, tipPow: 0.68 })

  // 2b. Mecha central esquerda delicada abrindo o triângulo suave sobre a testa
  paintHairLock(put, [
    [418.0,  69.0, 22.0,  7.0, 3.6],
    [412.5,  88.0, 48.5,  8.2, 4.0],
    [404.5, 113.0, 61.2,  7.0, 3.4],
    [396.5, 134.0, 60.2,  4.4, 2.4],
    [390.5, 145.5, 57.5,  1.6, 1.4],
  ], { outDir: [-0.20, -0.14, 0.97], pitch: 0.72, seed: 2.4, bias: 0.05, rootFade: 0.18, taperStart: 0.54, tipPow: 0.68 })

  // 2c. Franja cortina principal ESQUERDA
  paintHairLock(put, [
    [417.0,  66.5, 15.0, 12.0, 4.8],
    [397.0,  84.5, 42.5, 14.5, 5.4],
    [378.0, 113.5, 57.2, 14.2, 5.2],
    [364.5, 146.0, 51.5, 11.6, 4.4],
    [358.5, 178.0, 39.5,  7.6, 3.4],
    [360.5, 203.0, 29.0,  2.4, 1.6],
  ], { outDir: [-0.52, -0.10, 0.85], roll0: 0.06, roll1: -0.22, pitch: 0.76, seed: 3.3, bias: 0.05, rootFade: 0.16, taperStart: 0.58 })

  // 2d. Franja cortina principal DIREITA
  paintHairLock(put, [
    [421.0,  66.5, 15.0, 13.0, 5.0],
    [444.0,  84.5, 43.5, 15.5, 5.6],
    [466.0, 113.5, 56.8, 15.0, 5.4],
    [480.5, 148.0, 49.5, 12.0, 4.4],
    [486.5, 180.0, 37.5,  7.8, 3.4],
    [484.5, 206.0, 27.5,  2.4, 1.6],
  ], { outDir: [0.52, -0.10, 0.85], roll0: -0.06, roll1: 0.22, pitch: 0.76, seed: 4.5, bias: 0.06, rootFade: 0.16, taperStart: 0.58 })

  // 2e. Sub-camada emplumada da franja lateral direita
  paintHairLock(put, [
    [421.5,  70.5, 25.0,  9.5, 4.0],
    [438.0,  94.5, 52.5, 10.8, 4.4],
    [454.0, 123.5, 59.2,  9.2, 3.8],
    [466.5, 149.0, 54.5,  5.6, 2.8],
    [474.0, 168.0, 47.0,  1.8, 1.4],
  ], { outDir: [0.36, -0.10, 0.92], pitch: 0.74, seed: 5.7, bias: 0.03, rootFade: 0.18, taperStart: 0.56 })

  // 2f. Sub-camada emplumada da franja lateral esquerda
  paintHairLock(put, [
    [416.5,  70.5, 25.0,  9.0, 3.8],
    [399.0,  94.5, 52.0, 10.0, 4.2],
    [383.5, 123.5, 58.8,  8.4, 3.6],
    [372.5, 148.0, 54.0,  5.0, 2.6],
    [366.5, 166.0, 46.5,  1.8, 1.4],
  ], { outDir: [-0.36, -0.10, 0.92], pitch: 0.74, seed: 6.2, bias: 0.02, rootFade: 0.18, taperStart: 0.56 })

  // 3. MECHAS FRONTAIS DAS CLAVÍCULAS (abraçam mandíbula e curvam PARA DENTRO sobre as alças do top!)
  // Par 1 (mecha frontal principal longa com curva em crescente sobre a clavícula/alça)
  paintHairLock(put, [
    [415.0,  65.0,  6.0, 11.5, 4.6],
    [386.0,  81.0, 23.0, 14.5, 5.6],
    [361.0, 118.0, 33.0, 15.6, 5.8],
    [354.5, 178.0, 29.0, 15.0, 5.8],
    [358.0, 238.0, 30.5, 13.8, 5.4],
    [360.0, 288.0, 41.5, 11.8, 4.8],
    [371.5, 326.0, 48.0,  8.0, 3.6],
    [387.0, 344.0, 48.5,  2.2, 1.6],
  ], { outDir: [-0.46, 0.02, 0.89], roll0: 0.08, roll1: -0.34, pitch: 0.80, seed: 7.2, bias: 0.04, rootFade: 0.16, taperStart: 0.64, mirror: true })

  // Par 2 (mecha frontal intermediária abraçando bochecha/pescoço)
  paintHairLock(put, [
    [414.0,  65.5, -3.0, 11.0, 4.6],
    [382.0,  83.0, 11.5, 14.0, 5.4],
    [357.5, 126.0, 17.5, 15.0, 5.8],
    [352.5, 192.0, 18.0, 14.4, 5.4],
    [359.5, 252.0, 25.5, 11.2, 4.6],
    [373.5, 294.0, 35.5,  6.8, 3.2],
    [386.0, 314.0, 38.5,  2.0, 1.6],
  ], { outDir: [-0.62, 0.02, 0.78], roll0: 0.04, roll1: -0.24, pitch: 0.82, seed: 8.5, bias: -0.02, rootFade: 0.16, taperStart: 0.62, mirror: true })

  // 4. CAMADAS LATERAIS CONTÍNUAS & PONTAS EMPLUMADAS NOS OMBROS (fecham 100% o perfil + leve asa externa fiel à ref!)
  // Par 3 (mecha lateral média que abraça o pescoço e abre em ponta emplumada leve acima do ombro)
  paintHairLock(put, [
    [414.0,  65.0, -11.0, 12.0, 4.8],
    [380.0,  83.0,  -5.0, 15.2, 5.8],
    [354.5, 128.0,   0.5, 17.0, 6.4],
    [348.5, 192.0,   0.0, 17.4, 6.4],
    [343.5, 248.0,   5.5, 15.0, 5.8],
    [324.0, 282.0,  10.5,  9.8, 4.2], // leve wing-flick externo visível em Frente e ¾!
    [301.0, 294.0,  13.0,  2.2, 1.6],
  ], { outDir: [-0.94, 0.04, 0.32], roll0: 0.0, roll1: 0.30, pitch: 0.82, seed: 9.4, bias: 0.03, rootFade: 0.16, taperStart: 0.60, mirror: true })

  // Par 4 (camada lateral intermediária-traseira com curva suave em S abrindo sobre o deltoide)
  paintHairLock(put, [
    [415.0,  65.0, -19.0, 12.5, 5.0],
    [382.0,  85.0, -22.0, 16.0, 6.2],
    [354.0, 134.0, -21.0, 18.2, 6.8],
    [346.5, 200.0, -20.5, 18.4, 6.8],
    [339.0, 260.0, -22.5, 16.5, 6.2],
    [318.0, 304.0, -29.5, 11.8, 4.8],
    [291.0, 326.0, -35.5,  2.6, 1.8],
  ], { outDir: [-0.90, 0.04, -0.42], roll0: 0.0, roll1: 0.28, pitch: 0.84, seed: 10.7, bias: 0.02, rootFade: 0.16, taperStart: 0.62, mirror: true })

  // Par 5 (camada lateral longa descendo atrás do deltoide até y=356 com curva fluida)
  paintHairLock(put, [
    [416.0,  65.5, -26.0, 13.0, 5.2],
    [385.0,  86.0, -40.0, 16.5, 6.4],
    [358.0, 138.0, -47.0, 18.6, 7.0],
    [348.0, 208.0, -49.5, 18.8, 7.2],
    [339.0, 274.0, -52.5, 17.0, 6.6],
    [321.0, 326.0, -55.5, 12.2, 5.0],
    [301.0, 355.0, -57.0,  3.2, 2.0],
  ], { outDir: [-0.74, 0.02, -0.67], roll0: 0.0, roll1: 0.18, pitch: 0.86, seed: 11.8, bias: -0.02, rootFade: 0.16, taperStart: 0.64, mirror: true })

  // 5. CORTINA INTERNA DE SOMBRA NA NUCA (fecha 100% qualquer fresta atrás do pescoço)
  const innerCols = [-48, -32, -16, 0, 16, 32, 48]
  for (let i = 0; i < innerCols.length; i++) {
    const ox = innerCols[i]
    const absX = Math.abs(ox)
    const tipY = 342 - 0.008 * absX * absX
    paintHairLock(put, [
      [CX + ox * 0.72, 164.0, -63.0 + absX * 0.22, 17.0, 6.2],
      [CX + ox * 0.88, 226.0, -56.5 + absX * 0.16, 18.0, 6.6],
      [CX + ox * 1.06, 286.0, -56.5 + absX * 0.12, 18.0, 6.4],
      [CX + ox * 1.18, tipY,  -57.5 + absX * 0.08, 15.0, 4.4],
      [CX + ox * 1.22, tipY + 14, -56.5 + absX * 0.06, 8.5, 2.2],
    ], { outDir: [ox * 0.006, 0, -1], pitch: 0.92, seed: 20.1 + i * 1.3, bias: -0.24, rootFade: 0.12, taperStart: 0.80, tipPow: 0.45, rimStrength: 0.18 })
  }

  // 6. CASCATA TRASEIRA CONTÍNUA DA COROA ÀS ESCÁPULAS (9 faixas amplas sobrepostas envolvendo 100% o occipital!)
  // Passa claramente FORA de crownKeys (-59.5/-66.5/-70.0) em y=86..134 -> ZERO costura ou degrau na nuca!
  // Barra macia em "U" suave (taperStart=0.84, pontas amplas e arredondadas sobrepostas -> ZERO dentes serrilhados!)
  const backDrape = [
    { ox: -54, dy: -20, flick: -16, w: 19.5 },
    { ox: -40, dy: -10, flick:  -9, w: 20.5 },
    { ox: -27, dy:  -3, flick:  -4, w: 21.0 },
    { ox: -13, dy:   2, flick:  -1, w: 21.5 },
    { ox:   0, dy:   4, flick:   0, w: 22.0 },
    { ox:  13, dy:   2, flick:   1, w: 21.5 },
    { ox:  27, dy:  -3, flick:   4, w: 21.0 },
    { ox:  40, dy: -10, flick:   9, w: 20.5 },
    { ox:  54, dy: -20, flick:  16, w: 19.5 },
  ]
  for (let i = 0; i < backDrape.length; i++) {
    const { ox, dy, flick, w } = backDrape[i]
    const absX = Math.abs(ox)
    const tipY = 368 + dy
    const zOccip = -77.5 + 0.0046 * absX * absX
    paintHairLock(put, [
      [CX + ox * 0.16,  64.0, -18.0 + absX * 0.08, 11.5, 4.4], // nasce macio no topo arredondado da coroa!
      [CX + ox * 0.56,  86.0, -62.5 + absX * 0.25, 16.5, 5.8], // já passa FORA de crownKeys (-59.5)!
      [CX + ox * 0.80, 110.0, zOccip + 1.0,        w,    6.6], // abraça 100% a curva occipital sem degrau!
      [CX + ox * 0.94, 158.0, zOccip - 1.0,        w + 1.0, 6.8],
      [CX + ox * 1.04, 224.0, zOccip + 4.5,        w + 1.0, 6.8],
      [CX + ox * 1.14, 290.0, zOccip + 11.5,       w,    6.2],
      [CX + ox * 1.20 + flick * 0.5, tipY - 22, zOccip + 14.0, w * 0.90, 4.6],
      [CX + ox * 1.24 + flick,       tipY,      zOccip + 12.5, 10.5, 2.2], // barra macia orgânica em "U" (sem serrilha!)
    ], { outDir: [ox * 0.011, -0.05, -1], roll0: 0, roll1: ox * 0.003, pitch: 0.88, seed: 30.5 + i * 1.9, bias: 0.0, rootFade: 0.16, taperStart: 0.84, tipPow: 0.44, rimStrength: 0.24 })
  }

  // 7. CAMADA TRASEIRA SUPERIOR REPICADA (7 mechas esculpidas em movimento natural sobre a cascata traseira!)
  const upperBack = [
    { ox: -46, tipY: 302, flick: -10 },
    { ox: -30, tipY: 320, flick:  -5 },
    { ox: -14, tipY: 332, flick:  -2 },
    { ox:   1, tipY: 326, flick:   1 },
    { ox:  15, tipY: 334, flick:   2 },
    { ox:  31, tipY: 318, flick:   6 },
    { ox:  46, tipY: 300, flick:  10 },
  ]
  for (let i = 0; i < upperBack.length; i++) {
    const { ox, tipY, flick } = upperBack[i]
    const absX = Math.abs(ox)
    const zOccip = -80.0 + 0.0046 * absX * absX
    paintHairLock(put, [
      [CX + ox * 0.14,  65.0, -20.0 + absX * 0.08,  9.5, 3.8],
      [CX + ox * 0.56,  88.0, -64.5 + absX * 0.25, 13.8, 5.0],
      [CX + ox * 0.82, 120.0, zOccip + 0.5,        15.2, 5.6],
      [CX + ox * 0.98, 186.0, zOccip + 2.5,        15.0, 5.6],
      [CX + ox * 1.12, tipY - 34, zOccip + 9.5,    11.4, 4.4],
      [CX + ox * 1.22 + flick, tipY, zOccip + 7.5,  3.2, 1.8],
    ], { outDir: [ox * 0.012, -0.05, -1], pitch: 0.88, seed: 45.2 + i * 2.1, bias: 0.07, rootFade: 0.18, taperStart: 0.64, tipPow: 0.58, rimStrength: 0.38 })
  }
}
