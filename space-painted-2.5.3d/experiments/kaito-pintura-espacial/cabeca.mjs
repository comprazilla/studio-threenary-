// Cabeca masculina 3D do Kaito em pintura espacial (gotas Catmull-Rom)
// com orbita real escavada (-9 px), olhos ambar-dourado concavos 3D,
// palpebras/cilios masculinos firmes (zero pontas femininas), orelhas C-shape
// expostas (y=220..268) e sombreamento quente sem faixa acinzentada.
// Coordenadas medidas em `kaito-2d.png` (1024 x 1536, cx = 512, queixo = 324).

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

function stroke(nodes, pitch, emit) {
  let px = nodes[0][0], pz = nodes[0][1], remain = 0
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 2)], b = nodes[i - 1], c = nodes[i], d = Math.min(nodes.length - 1, i + 1)
    const dn = nodes[d]
    const segLen = Math.hypot(c[0] - b[0], c[1] - b[1])
    const steps = Math.max(6, Math.ceil(segLen * 1.45))
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const sample = k => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - dn[k] + t * (3 * (b[k] - c[k]) + dn[k] - a[k])))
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

function sampleBilinear(pixels, x, y, W = 1024, H = 1536) {
  const cx = Math.max(0, Math.min(W - 1.001, x))
  const cy = Math.max(0, Math.min(H - 1.001, y))
  const x0 = Math.floor(cx), y0 = Math.floor(cy)
  const fx = cx - x0, fy = cy - y0
  const i00 = 4 * (y0 * W + x0)
  const i10 = i00 + 4
  const i01 = i00 + 4 * W
  const i11 = i01 + 4
  const out = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    const top = pixels[i00 + c] * (1 - fx) + pixels[i10 + c] * fx
    const bot = pixels[i01 + c] * (1 - fx) + pixels[i11 + c] * fx
    out[c] = top * (1 - fy) + bot * fy
  }
  return out
}

function sample1D(arr, t) {
  const u = clamp(t) * (arr.length - 1.0001)
  const i = Math.floor(u), f = u - i
  const a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[i + 1], d = arr[Math.min(arr.length - 1, i + 2)]
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

// Cranio masculino do Kaito (y=128..324, cx=512)
// Mandibula firme masculina: gonio marcado em y=292 subindo ate o queixo projetado em y=324
// [y, half_w, z_front, z_cheek, z_side, z_parietal, z_back]
const headKeys = [
  [128,  0.5,   4,   3,   0,  -4,  -8],
  [140, 36.0,  34,  28,  10, -24, -44],
  [158, 56.0,  52,  44,  12, -40, -64],
  [178, 66.0,  64,  54,  12, -48, -72], // testa masculina reta (sobrada sob o cabelo)
  [208, 68.0,  75,  62,  10, -50, -72], // arcada superciliar
  [226, 68.0,  70,  59,  10, -48, -70], // linha dos olhos
  [252, 66.0,  73,  60,   8, -42, -62], // bochechas planas masculinas
  [272, 60.0,  74,  56,   4, -30, -44], // abaixo da orelha
  [292, 51.0,  73,  52,   2, -16, -24], // gonion masculino marcado!
  [308, 38.0,  72,  56,  24,  16,  14], // linha firme mandibular
  [319, 22.0,  69,  62,  50,  46,  44], // base reta do queixo masculino
  [324,  0.5,  65,  64,  62,  60,  58],
]

// Perfil mediano masculino: arcada suave, nariz reto firme, labios contidos, queixo projetado
const profileMid = [
  [192, 74.0],
  [208, 74.8], // arcada superciliar suave e natural
  [220, 71.8], // nasio
  [230, 73.2],
  [244, 80.5], // ponte reta
  [256, 87.2],
  [262, 88.8], // ponta reta firme
  [268, 76.5], // base do nariz
  [280, 74.5], // filtro
  [286, 78.0], // labio superior
  [289, 72.5], // fenda
  [294, 75.8], // labio inferior
  [304, 71.0], // sulco mentolabial
  [317, 70.5], // queixo firme projetado
  [324, 65.0],
]

function sampleMidZ(y) {
  return interpolate(profileMid, clamp((y - 192) / (324 - 192)) * (324 - 192) + 192)[0]
}

function isBackgroundPixel(r, g, b) {
  return fade((b - g - 10) / 5) * fade((b - r - 22) / 7) * fade((52 - r) / 12)
}

function isDarkHairPixel(r, g, b) {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  return fade((82 - lum) / 22)
}

// Olhos masculinos do Kaito medidos em `kaito-2d.png` (simetria em cx=512)
const EYE_DEFS = [
  {
    sign: -1,
    x0: 463, x1: 499,
    yu: [226.4, 222.2, 220.6, 220.8, 223.2, 227.6],
    yl: [226.4, 229.8, 232.0, 232.2, 230.6, 227.6],
    iris: [482.5, 226.2, 7.6, 7.5],
    wingDx: -1.4, wingDy: -0.4,
  },
  {
    sign: +1,
    x0: 525, x1: 561,
    yu: [227.6, 223.2, 220.8, 220.6, 222.2, 226.4],
    yl: [227.6, 230.6, 232.2, 232.0, 229.8, 226.4],
    iris: [541.5, 226.2, 7.6, 7.5],
    wingDx: +1.4, wingDy: -0.4,
  },
]

function eyeSocketMask(x, y) {
  let m = 0
  for (const e of EYE_DEFS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.25 || u > 1.25) continue
    const uc = clamp(u)
    const yu = sample1D(e.yu, uc)
    const yl = sample1D(e.yl, uc)
    const inX = fade((x - (e.x0 - 3.5)) / 3.5) * fade(((e.x1 + 3.5) - x) / 3.5)
    const inY = fade((y - (yu - 4.0)) / 3.5) * fade(((yl + 4.0) - y) / 3.5)
    m = Math.max(m, inX * inY)
  }
  return m
}

function eyePaintRejectMask(x, y) {
  let m = 0
  for (const e of EYE_DEFS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.35 || u > 1.35) continue
    const uc = clamp(u)
    const yu = sample1D(e.yu, uc)
    const yl = sample1D(e.yl, uc)
    const inX = fade((x - (e.x0 - 5.5)) / 3.8) * fade(((e.x1 + 5.5) - x) / 3.8)
    const inY = fade((y - (yu - 6.0)) / 4.0) * fade(((yl + 5.5) - y) / 4.0)
    m = Math.max(m, inX * inY)
  }
  return m
}

// Iris ambar-castanho dourada combinando com `kaito-2d.png`
function evalAmberIris(x, y, irisSpec, lidY) {
  const [cx, cy, rx, ry] = irisSpec
  const a = (x - cx) / rx
  const b = (y - cy) / ry
  const r = Math.hypot(a, b)
  const sclera = mix3([186, 184, 190], [248, 246, 244], fade((y - lidY - 1.4) / 2.2))
  if (r >= 1.03) return sclera

  let col = [118, 76, 38] // ambar medio
  const topDome = fade((0.10 - b) / 0.42)
  col = mix3(col, [54, 34, 18], 0.86 * topDome) // sombra superior
  const crescent = fade((b - 0.08) / 0.36) * fade((r - 0.24) / 0.16) * (1 - fade((r - 0.84) / 0.10))
  col = mix3(col, [192, 142, 74], 0.90 * crescent) // dourado quente inferior
  const pr = Math.hypot(a / 0.37, (b + 0.02) / 0.40)
  col = mix3(col, [18, 12, 10], 1 - fade((pr - 0.78) / 0.18)) // pupila
  const rim = fade((r - 0.78) / 0.11) * (1 - 0.35 * fade((b - 0.65) / 0.28))
  col = mix3(col, [28, 18, 12], rim) // anel limbal escuro
  // 2 brilhos masculinos nitidos
  const h1 = 1 - fade((Math.hypot((a + 0.38) / 0.21, (b + 0.30) / 0.19) - 0.70) / 0.18)
  const h2 = 1 - fade((Math.hypot((a - 0.34) / 0.09, (b - 0.30) / 0.09) - 0.64) / 0.22)
  col = mix3(col, [255, 252, 246], clamp(h1 * 0.96 + h2 * 0.82))
  return mix3(col, sclera, fade((r - 0.95) / 0.08))
}

export function paintHead(dot, pixels) {
  const cx = 512
  const skinBright = [218, 174, 142]
  const skinWarm = [184, 134, 102]
  const skinOrbit = [194, 146, 114]
  const skinDeep = [142, 92, 68]
  const lashDark = [24, 20, 22]
  const creaseDark = [118, 82, 64]

  // Grade exata Z da face (PRE-ORBITA) para assentar olhos/palpebras 3D
  const gx0 = 450, gy0 = 200, gw = 126, gh = 54
  const zSum = new Float32Array(gw * gh)
  const zCnt = new Float32Array(gw * gh)
  function recordFace(x, y, z) {
    const ix = Math.round(x - gx0), iy = Math.round(y - gy0)
    if (ix < 0 || ix >= gw || iy < 0 || iy >= gh) return
    const k = iy * gw + ix
    zSum[k] += z; zCnt[k] += 1
  }
  function sampleFaceZ(x, y) {
    const fx = clamp((x - gx0) / (gw - 1)) * (gw - 1.001)
    const fy = clamp((y - gy0) / (gh - 1)) * (gh - 1.001)
    const x0 = Math.floor(fx), y0 = Math.floor(fy), sx = fx - x0, sy = fy - y0
    const getZ = (ix, iy) => {
      const k = iy * gw + ix
      return zCnt[k] > 0 ? zSum[k] / zCnt[k] : 70
    }
    return mix(mix(getZ(x0, y0), getZ(x0 + 1, y0), sx), mix(getZ(x0, y0 + 1), getZ(x0 + 1, y0 + 1), sx), sy)
  }

  // 1. Cranio + rosto masculino inteiro com orbita ocular real (-9 px)
  for (let y = 128; y <= 324;) {
    const inFace = y >= 186 && y <= 324
    const pitch = inFace ? 0.56 : 0.86
    const [w, zf, zc, zs, zp, zb] = interpolate(headKeys, y)
    const targetMid = y >= 192 ? sampleMidZ(y) : zf
    const corrMid = targetMid - zf
    const midWidth = y < 224 ? 16 : y < 268 ? 10.5 : y < 296 ? 12.5 : 15.0

    for (const sign of [-1, 1]) {
      const nodes = [
        [0, zf],
        [0.28 * w, mix(zf, zc, 0.34)],
        [0.64 * w, zc],
        [0.92 * w, mix(zc, zs, 0.62)],
        [w, zs],
        [0.86 * w, zp],
        [0.50 * w, mix(zp, zb, 0.72)],
        [0, zb],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = cx + sign * a
        const front = 1 - fade((u - 0.14) / 0.24)
        const geoFront = 1 - fade((u - 0.32) / 0.18)

        let dz = 0
        if (geoFront > 0) {
          const noseBridge = corrMid * bell(a / midWidth) * fade((y - 192) / 14)
          const dxEye = sign < 0 ? Math.abs(x - 482.5) : Math.abs(x - 541.5)
          const orbitMacro = -3.6 * bell(dxEye / 18) * bell((y - 226) / 11.5)
          const browRidge = +1.6 * bell((a - 30) / 18) * bell((y - 208) / 7.5)
          const cheek = +2.2 * bell((a - 38) / 16) * bell((y - 250) / 14)
          const ala = +2.4 * bell((a - 10) / 4.8) * bell((y - 264) / 4.5)
          const philtrum = -1.4 * bell(a / 3.8) * bell((y - 278) / 6.0)
          dz = geoFront * (noseBridge + orbitMacro + browRidge + cheek + ala + philtrum)
        }

        const zPreSocket = z + dz

        // Hue-shifted warm shading: bronzeado claro -> terracota quente (ZERO cinza!)
        const tSide = clamp(0.10 + 0.56 * fade((u - 0.18) / 0.36) * (1 - fade((u - 0.65) / 0.25)) + 0.32 * fade((y - 290) / 30))
        let [r, g, b] = mix3(skinBright, skinWarm, tSide)

        const jawSh = fade((y - 296) / 22) * (0.34 + 0.62 * (1 - front))
        ;[r, g, b] = mix3([r, g, b], skinWarm, 0.32 * jawSh)

        if (front > 0 && y >= 166) {
          const [pr, pg, pb] = sampleBilinear(pixels, x, y)
          const bg = isBackgroundPixel(pr, pg, pb)
          // Proteger sobrancelhas escuras com feather eliptico suave (ZERO borda retangular!)
          const bDistL = Math.hypot((x - 479) / 26, (y - 208) / 11)
          const bDistR = Math.hypot((x - 545) / 26, (y - 208) / 11)
          const browMask = Math.max(fade((1.0 - bDistL) / 0.45), fade((1.0 - bDistR) / 0.45))
          const inBrow = browMask > 0.15
          const hairBleed = (!inBrow && (y < 176 || a > 52 || u > 0.30)) ? isDarkHairPixel(pr, pg, pb) : 0
          const rejectEye2D = eyePaintRejectMask(x, y)
          const browDark = isDarkHairPixel(pr, pg, pb)
          const browBoost = browMask * browDark * (1 - fade((u - 0.28) / 0.14))
          const wt = Math.max(front, browBoost) * (1 - bg) * (1 - hairBleed) * (1 - rejectEye2D) * fade((y - 166) / 6)
          r = mix(r, pr, wt)
          g = mix(g, pg, wt)
          b = mix(b, pb, wt)
          if (rejectEye2D > 0) {
            ;[r, g, b] = mix3([r, g, b], skinOrbit, 0.45 * rejectEye2D)
          }
        }

        if (geoFront > 0.2) recordFace(x, y, zPreSocket)

        const socket = eyeSocketMask(x, y) * geoFront
        const zFinal = zPreSocket - 9.0 * socket
        dot(x, y, zFinal, r, g, b, pitch)
      })
    }
    y += pitch
  }

  for (let iy = 0; iy < gh; iy++) {
    for (let ix = 0; ix < gw; ix++) {
      const k = iy * gw + ix
      if (zCnt[k] > 0) continue
      const near = (ix > 0 && zCnt[k - 1] > 0) ? k - 1 : (iy > 0 && zCnt[k - gw] > 0) ? k - gw : -1
      if (near >= 0) { zSum[k] = zSum[near]; zCnt[k] = zCnt[near] }
    }
  }

  // 2. Olhos 3D ambar-dourado concavos + palpebras + cilios masculinos firmes
  for (const e of EYE_DEFS) {
    const outerSign = e.sign
    const getMargins = u => [
      mix(e.x0, e.x1, u),
      4 * u * (1 - u),
      sample1D(e.yu, u),
      sample1D(e.yl, u),
    ]

    // 2a. Globo ocular concavo (-2.2 .. -5.2 px)
    const nu = 52, nv = 26
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const [x, f, yu, yl] = getMargins(u)
      for (let j = 0; j <= nv; j++) {
        const v = j / nv
        const y = mix(yu, yl, v)
        const dConcave = -2.2 - 3.0 * f * (4 * v * (1 - v))
        const z = sampleFaceZ(x, y) + dConcave
        const [r, g, b] = evalAmberIris(x, y, e.iris, yu)
        dot(x, y, z, r, g, b, 0.46)
      }
    }

    // 2b. Palpebras superior e inferior 3D + margem interna (shelf)
    for (const up of [true, false]) {
      for (let i = 0; i <= 38; i++) {
        const u = i / 38
        const [x, f, yu, yl] = getMargins(u)
        const edge = up ? yu : yl
        const outerY = edge + (up ? -6.5 : +4.8)
        for (let j = 0; j <= 10; j++) {
          const v = j / 10
          const y = mix(edge, outerY, v)
          const dLid = ((up ? 1.8 : 1.0) * f + (up ? 0.5 : 0.2)) * (1 - v)
          const z = sampleFaceZ(x, y) + dLid
          const [pr, pg, pb] = sampleBilinear(pixels, x, y)
          const reject = Math.max(isBackgroundPixel(pr, pg, pb), up ? isDarkHairPixel(pr, pg, pb) * 0.3 : 0)
          let [r, g, b] = mix3(skinBright, skinOrbit, 0.38 * f * (1 - v))
          if (v > 0.35 && reject < 0.8) {
            const w = (1 - reject) * fade((v - 0.35) / 0.45)
            ;[r, g, b] = mix3([r, g, b], [pr, pg, pb], 0.72 * w)
          }
          dot(x, y, z, r, g, b, 0.48)
        }
      }
      for (let i = 0; i <= 32; i++) {
        const u = i / 32
        const [x, f, yu, yl] = getMargins(u)
        const y = up ? yu : yl
        const zBase = sampleFaceZ(x, y)
        for (let j = 0; j <= 4; j++) {
          const v = j / 4
          const z = zBase - 2.2 + v * (3.6 + 1.4 * f)
          const [r, g, b] = mix3(up ? [38, 28, 28] : skinOrbit, up ? lashDark : [126, 82, 66], v)
          dot(x, y, z, r, g, b, 0.44)
        }
      }
    }

    // 2c. Linha superior masculina firme (traco denso continuo, SEM pontas femininas!)
    for (let i = 0; i <= 84; i++) {
      const u = i / 84
      const [x, f, yu] = getMargins(u)
      const uOuter = outerSign < 0 ? (1 - u) : u
      const th = 0.65 + 1.55 * Math.pow(uOuter, 0.55) * Math.sin(Math.PI * Math.pow(u, 0.8)) + 0.45 * f
      const zBase = sampleFaceZ(x, yu)
      for (let j = 0; j <= 7; j++) {
        const v = j / 7
        dot(x, yu - th * v, zBase + 2.0 + 0.9 * f, lashDark[0], lashDark[1], lashDark[2], 0.34)
      }
    }

    // Canto externo curto masculino
    const anchorU = outerSign < 0 ? 0.02 : 0.98
    const [ax, , ay] = getMargins(anchorU)
    const az = sampleFaceZ(ax, ay) + 2.0
    for (let i = 0; i <= 18; i++) {
      const u = i / 18
      const span = 1.6 * (1 - u)
      for (let j = 0; j <= 4; j++) {
        const v = j / 4 - 0.5
        dot(ax + e.wingDx * u, ay + e.wingDy * u + v * span, az - 0.6 * u, lashDark[0], lashDark[1], lashDark[2], 0.32)
      }
    }

    // Dobra palpebral baixa discreta masculina
    for (let i = 0; i <= 54; i++) {
      const u = i / 54
      const [x, f, yu] = getMargins(0.08 + 0.84 * u)
      const y = yu - 3.2 - 1.1 * f
      const [r, g, b] = mix3(skinBright, creaseDark, 0.46 * Math.sin(Math.PI * u))
      dot(x, y, sampleFaceZ(x, y) + 1.3, r, g, b, 0.34)
    }
    // Linha inferior discreta
    for (let i = 0; i <= 56; i++) {
      const u = i / 56
      const [x, f, , yl] = getMargins(0.10 + 0.80 * u)
      const [r, g, b] = mix3(skinBright, creaseDark, 0.50 * Math.sin(Math.PI * u))
      dot(x, yl + 0.4, sampleFaceZ(x, yl) + 1.1 + 0.4 * f, r, g, b, 0.34)
    }
  }

  // 3. Orelhas C-shape 3D masculinas EXPOSTAS (oval organico, y=220..268)
  for (const side of [-1, 1]) {
    const nv = 64, nu = 44
    const pitch = 0.58
    for (let j = 0; j < nv; j++) {
      const v = j / (nv - 1)
      const y = 220 + 48 * v
      const oval = Math.sin(Math.PI * v) ** 0.68
      const topWide = 1.0 + 0.16 * bell((v - 0.28) / 0.24) - 0.16 * fade((v - 0.66) / 0.30)
      const zCenter = -10.0 - 4.0 * bell((v - 0.26) / 0.32) + 3.0 * v
      const halfSpan = 13.5 * oval * topWide
      const zFront = zCenter + halfSpan * 0.90
      const zBack = zCenter - halfSpan * 1.05
      const vEnv = Math.sin(Math.PI * v) ** 0.62
      const [wSkull] = interpolate(headKeys, y)

      for (let i = 0; i < nu; i++) {
        const u = i / (nu - 1)
        const z = mix(zFront, zBack, u)
        const flare = 13.5 * (Math.sin(0.5 * Math.PI * u) ** 0.85) * vEnv
        const helix = (bell((u - 0.86) / 0.14) + 0.78 * bell((v - 0.12) / 0.13)) * vEnv
        const concha = bell((u - 0.42) / 0.24) * bell((v - 0.52) / 0.24) * fade(u / 0.18)
        const antiHelix = bell((u - (0.64 - 0.08 * bell((v - 0.28) / 0.18))) / 0.11) * bell((v - 0.46) / 0.30)
        const tragus = bell((u - 0.12) / 0.11) * bell((v - 0.58) / 0.11)
        const lobe = bell((v - 0.86) / 0.15) * bell((u - 0.44) / 0.30)

        const reliefX = 3.4 * helix - 3.6 * concha + 2.4 * antiHelix + 2.5 * tragus + 1.8 * lobe
        const xLocal = wSkull - 2.0 + flare + reliefX - 1.2 * (v ** 2) * (1 - u)
        const x = cx + side * xLocal
        const zEar = z - 1.6 * helix * (u - 0.5)

        const tWarm = clamp(0.14 + 0.70 * concha)
        let [r, g, b] = mix3(skinBright, skinWarm, tWarm)
        const scapha = 0.54 * bell((u - 0.74) / 0.07) * bell((v - 0.44) / 0.32) * vEnv
        ;[r, g, b] = mix3([r, g, b], skinDeep, scapha)
        const canal = 0.60 * bell((u - 0.26) / 0.10) * bell((v - 0.56) / 0.12)
        ;[r, g, b] = mix3([r, g, b], skinDeep, canal)
        const hi = clamp(0.68 * helix + 0.58 * antiHelix + 0.58 * tragus + 0.42 * lobe)
        ;[r, g, b] = mix3([r, g, b], skinBright, hi)

        dot(x, y, zEar, r, g, b, pitch)

        if (i > 0 && i < nu - 1) {
          const fold = 4 * u * (1 - u) * vEnv
          const bx = cx + side * (xLocal - 5.0 * fold)
          const bz = zEar - 2.6 * fold
          const [br, bgc, bb] = mix3([r, g, b], skinWarm, 0.24 * fold)
          dot(bx, y, bz, br, bgc, bb, pitch)
        }
      }
    }
  }
}
