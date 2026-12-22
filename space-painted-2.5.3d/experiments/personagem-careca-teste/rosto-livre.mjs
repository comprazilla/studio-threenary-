// Cabeça 3D feminina careca construída com curvas anatômicas Catmull-Rom + detalhes faciais 3D de alta densidade:
// - Zero anéis trigonométricos sin/cos: seções horizontais Catmull-Rom stroke(nodes, pitch)
// - Escultura 3D real no rosto: arco superciliar, dorso/ponta/asas/narinas côncavas do nariz,
//   arco do cupido, tubérculo superior, fenda labial profunda, lábio inferior cheio e sulco mentolabial
// - Pintura 3D reforçada de alta densidade (pitch 0.26) para sobrancelhas fio-a-fio com relevo,
//   nariz/narinas nítidos e lábios esculpidos (ZERO aspecto de PNG borrado mesmo em zoom 3.2x!)
// - Olhos amendoados expressivos (pitch 0.30) + pálpebras 3D com cantos limpos + orelhas femininas delicadas
import { CX, Y_CROWN, Y_CHIN, clamp, mix, mixRGB, smooth } from './paleta.mjs'
import { faceSkin, tinta, lid, browCurveY, mouthLineY } from './pele.mjs'
import { iris } from './iris.mjs'

const bell = t => Math.exp(-t * t)
const fade = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }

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
    const steps = Math.max(6, Math.ceil(segLen * 1.45))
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

export function sample1D(arr, t) {
  const u = clamp(t, 0, 1) * (arr.length - 1.0001)
  const i = Math.floor(u), f = u - i
  const a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[i + 1], d = arr[Math.min(arr.length - 1, i + 2)]
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

// Olhos amendoados calibrados em 01-frente-careca.jpg e 02-perfil-careca.jpg
const leftYu = [162.8, 159.4, 157.8, 157.9, 159.3, 161.7, 165.2]
const leftYl = [164.6, 167.8, 169.8, 170.2, 169.4, 167.7, 165.6]
export const EYE_DEFS = [
  {
    name: 'left',
    side: -1,
    x0: 381.0,
    x1: 409.0,
    yu: leftYu,
    yl: leftYl,
    iris: [395.2, 164.0, 7.2, 7.0],
  },
  {
    name: 'right',
    side: 1,
    x0: 438.0,
    x1: 466.0,
    yu: [...leftYu].reverse(),
    yl: [...leftYl].reverse(),
    iris: [451.8, 164.0, 7.2, 7.0],
  },
]

// Crânio feminino careca 360° (y=75..244, cx=423.5)
// [y, half_w, z_front, z_cheek, z_side, z_parietal, z_back]
const headKeys = [
  [75.0,   0.4,   0.0,   0.0,  -2.0,  -4.0,  -6.0],
  [78.0,  21.0,  21.0,  17.0,   2.0, -18.0, -28.0],
  [84.0,  34.5,  33.5,  27.5,   4.0, -30.0, -44.0],
  [93.0,  45.5,  43.0,  35.5,   5.0, -40.0, -56.0],
  [105.0, 53.5,  50.0,  42.0,   5.0, -48.0, -65.0],
  [120.0, 58.2,  54.5,  46.5,   5.0, -53.0, -70.0],
  [136.0, 59.5,  56.8,  48.8,   4.5, -55.0, -71.5],
  [151.0, 58.5,  56.5,  49.5,   4.0, -53.0, -69.5],
  [164.0, 58.0,  53.6,  47.2,   3.0, -49.0, -64.5],
  [178.0, 55.2,  56.2,  50.0,   1.5, -43.0, -56.5],
  [194.0, 51.0,  56.6,  47.8,  -1.0, -34.0, -45.5],
  [208.0, 45.2,  54.8,  43.5,  -3.5, -26.0, -35.5],
  [222.0, 36.2,  52.0,  41.5,   8.0,  -4.0, -14.0],
  [233.0, 23.0,  49.0,  43.5,  26.0,  19.0,  15.0],
  [241.0, 10.5,  46.2,  43.8,  35.0,  32.0,  30.0],
  [244.0,  0.4,  41.5,  40.5,  38.5,  37.5,  37.0],
]

// Perfil sagital feminino delicado (testa -> nasion -> ponte/ponta nasal -> lábios esculpidos -> queixo)
const profileMid = [
  [136, 56.8],
  [148, 57.0],
  [160, 53.6], // nasion
  [172, 56.8], // ponte nasal definida
  [184, 62.2],
  [192, 66.8], // ponta nasal feminina nítida
  [195, 66.0],
  [198, 60.4], // base nasal / columela
  [205, 57.0], // filtro
  [210, 61.2], // lábio superior saliente
  [213.5, 54.4], // fenda labial profunda
  [217.5, 60.2], // lábio inferior cheio
  [223.5, 53.8], // sulco mentolabial bem definido
  [234.0, 55.8], // queixo macio
  [241.0, 50.5],
  [244.0, 41.5],
]

function sampleMidZ(y) {
  return interpolate(profileMid, clamp(y, 136, 244))[0]
}

function eyeSocketMask(x, y) {
  let m = 0
  for (const e of EYE_DEFS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.22 || u > 1.22) continue
    const uc = clamp(u, 0, 1)
    const yu = sample1D(e.yu, uc)
    const yl = sample1D(e.yl, uc)
    const inX = fade((x - (e.x0 - 2.8)) / 2.8) * fade(((e.x1 + 2.8) - x) / 2.8)
    const inY = fade((y - (yu - 3.2)) / 2.8) * fade(((yl + 3.2) - y) / 2.8)
    m = Math.max(m, inX * inY)
  }
  return m
}

// 1. SOBRANCELHAS 3D ESCULPIDAS FIO-A-FIO (relevo real +0.9..1.45px + pincelada nítida pitch 0.26, ZERO aspecto PNG!)
function paintEyebrows3D(put, sampleFaceZ) {
  const pitch = 0.26
  const coreDark = [64, 36, 26]
  const midWarm = [102, 62, 46]
  const lightTip = [132, 86, 66]

  for (const side of [-1, 1]) {
    // Base volumétrica 3D macia assentando os fios na arcada superciliar
    const na = 148
    const nv = 22
    for (let i = 0; i <= na; i++) {
      const u = i / na
      const a = mix(11.6, 44.2, u)
      const x = CX + side * a
      const by = browCurveY(a)
      // Espessura anatômica feminina: cabeça macia (~2.2px), corpo pleno (~2.4px), cauda fina (~0.65px)
      const headEnv = smooth(0.0, 0.14, u)
      const tailEnv = 1 - smooth(0.60, 1.0, u) * 0.74
      const tipCut = 1 - smooth(0.92, 1.0, u)
      const halfH = (2.15 + 0.35 * bell((u - 0.42) / 0.24)) * mix(0.85, 1.0, headEnv) * tailEnv * Math.max(0.24, tipCut)

      for (let j = 0; j <= nv; j++) {
        const v = (2 * j) / nv - 1 // -1 (topo) .. +1 (base inferior mais definida)
        const y = by + v * halfH
        const zBase = sampleFaceZ(x, y)

        // Margem inferior mais nítida e arqueada, margem superior levemente emplumada
        const vEdge = v > 0 ? smooth(1.0, 0.62, v) : smooth(-1.0, -0.42, v)
        const uEdge = smooth(0.0, 0.09, u) * (1 - smooth(0.91, 1.0, u))
        const mask = vEdge * uEdge
        if (mask < 0.08) continue

        // Direção diagonal realista dos pelos da sobrancelha (mais verticais na cabeça, deitados na cauda!)
        const slope = mix(0.95, 0.22, smooth(0.05, 0.65, u))
        const phase = a * 2.55 - (y - by) * slope * 2.25
        const strand1 = 0.5 + 0.5 * Math.sin(phase * Math.PI)
        const strand2 = 0.5 + 0.5 * Math.sin((phase * 1.9 + 0.7) * Math.PI)
        const hair = 0.62 * strand1 + 0.38 * strand2

        // Volume 3D real da sobrancelha (+0.95..1.40px de relevo no centro dos fios -> visível em Argila e ¾/Perfil!)
        const dome = Math.sqrt(Math.max(0, 1 - v * v)) * Math.sin(Math.PI * clamp(u, 0.01, 0.99)) ** 0.42
        const zLift = (0.85 + 0.50 * hair) * dome * mask

        // Pintura rica: linha inferior firme + núcleo castanho profundo + fios luminosos na crista superior
        const skinUnder = tinta(x, y)
        const lowerCrisp = smooth(0.10, 0.78, v)
        let browCol = mixRGB(coreDark, midWarm, 0.28 + 0.48 * hair - 0.22 * lowerCrisp)
        browCol = mixRGB(browCol, lightTip, 0.30 * Math.max(0, -v) * hair)
        const col = mixRGB(skinUnder, browCol, clamp(mask * (0.76 + 0.24 * hair), 0, 0.98))

        put(x, y, zBase + zLift, col[0], col[1], col[2], pitch, 'rosto')
      }
    }

    // Camada fina de fios individuais salientes na cabeça e no arco (textura artesanal em zoom 3x!)
    const numHairs = 42
    for (let h = 0; h < numHairs; h++) {
      const uh = h / (numHairs - 1)
      const a0 = mix(12.2, 41.8, uh)
      const lenA = mix(2.2, 4.6, smooth(0.0, 0.35, uh)) * (1 - 0.55 * smooth(0.68, 1.0, uh))
      const riseY = mix(-2.6, 0.9, smooth(0.0, 0.72, uh))
      const yOff = ((h % 3) - 1) * 0.78
      const steps = 12
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const a = a0 + lenA * t
        const y = browCurveY(a) + yOff * (1 - 0.45 * t) + riseY * (t - 0.45) * 0.55
        const x = CX + side * a
        const zBase = sampleFaceZ(x, y)
        const archH = Math.sin(Math.PI * t)
        const col = mixRGB(coreDark, midWarm, 0.18 + 0.42 * t)
        put(x, y, zBase + 1.05 + 0.45 * archH, col[0], col[1], col[2], 0.23, 'rosto')
      }
    }
  }
}

// 2. NARIZ 3D DE ALTA DEFINIÇÃO (dorso, ponta luminosa, asas esculpidas, narinas côncavas nítidas, pitch 0.26!)
function paintNoseDetail3D(put, sampleFaceZ) {
  const pitch = 0.26
  for (let y = 172.0; y <= 201.0; y += 0.27) {
    const maxA = mix(7.2, 11.2, smooth(178, 195, y))
    for (let x = CX - maxA; x <= CX + maxA; x += 0.27) {
      const dx = x - CX
      const a = Math.abs(dx)
      const env = (1 - smooth(maxA - 2.4, maxA, a)) * smooth(172, 178, y) * (1 - smooth(199.2, 201.0, y))
      if (env < 0.04) continue

      const zBase = sampleFaceZ(x, y)
      const spot = (cx, cy, w, l) => bell((a - cx) / w) * bell((y - cy) / l)

      // Micro-relevo nítido de ponta, asas, sulco alar, columela e narinas côncavas 3D (sem z-fighting com a malha base!)
      const tipBulb = 0.55 * spot(0, 192.4, 3.6, 2.8)
      const alarWing = 0.55 * spot(6.6, 195.8, 2.2, 2.1)
      const alarCrease = -0.35 * spot(8.7, 195.0, 1.0, 2.6)
      // Cavidade 3D real da narina já esculpida em zBase (-3.4px) -> +0.34px garante ZERO z-fighting com a base!
      const nyNostril = 197.3 + 0.22 * (a - 4.0)
      const nostrilCav = bell((a - 4.1) / 1.35) * bell((y - nyNostril) / 0.78)
      const columella = 0.45 * spot(0, 197.4, 1.5, 1.9)
      const zOut = zBase + 0.36 * env + env * (tipBulb + alarWing - 0.12 * alarCrease + columella)

      let col = tinta(x, y)
      // Plano luminoso suave no dorso e ponto de luz quente na ponta do nariz
      const bridgeHi = bell((dx - 0.5) / 2.2) * smooth(174, 182, y) * (1 - smooth(191, 196, y))
      const tipHi = bell((dx - 0.3) / 2.4) * bell((y - 192.6) / 1.6)
      col = mixRGB(col, [255, 236, 216], 0.32 * bridgeHi * env)
      col = mixRGB(col, [255, 240, 224], 0.52 * tipHi * env)

      // Sombra escultórica limpa sob a ponta nasal e nos planos laterais das asas
      const underTip = bell(a / 6.2) * bell((y - 198.2) / 1.25)
      const wingCreaseLine = bell((a - 8.4) / 0.78) * bell((y - 195.2) / 2.1)
      const sidePlane = bell((a - 5.2) / 2.4) * smooth(176, 186, y) * (1 - smooth(194, 198, y))
      col = mixRGB(col, [186, 114, 94], 0.30 * underTip * env + 0.14 * sidePlane * env)
      col = mixRGB(col, [146, 82, 64], 0.42 * wingCreaseLine * env)

      // Narinas nítidas (borda terracota quente + interior profundo marrom-sépia — ZERO borrão!)
      const nostrilCore = smooth(0.24, 0.68, nostrilCav)
      const nostrilRim = smooth(0.06, 0.36, nostrilCav) * (1 - nostrilCore)
      col = mixRGB(col, [148, 80, 62], 0.54 * nostrilRim * env)
      col = mixRGB(col, [72, 30, 24], 0.90 * nostrilCore * env)

      put(x, y, zOut, col[0], col[1], col[2], pitch, 'rosto')
    }
  }
}

// 3. LÁBIOS 3D ESCULPIDOS E PINTADOS EM ALTA DENSIDADE (pitch 0.26, arco do cupido nítido, brilho acetinado, ZERO PNG!)
function paintLips3D(put, sampleFaceZ) {
  const pitch = 0.26
  for (let y = 206.5; y <= 223.8; y += 0.26) {
    for (let x = CX - 17.5; x <= CX + 17.5; x += 0.26) {
      const a = Math.abs(x - CX)
      const line = mouthLineY(a)
      const dy = y - line
      const span = clamp(1 - (a / 15.2) ** 2, 0, 1)
      const cupids = 1.35 * bell((a - 3.3) / 2.1) - 0.65 * bell(a / 1.7)
      const upH = (3.45 + cupids) * Math.pow(span, 0.56)
      const loH = 5.45 * Math.pow(span, 0.58)
      const hEdge = dy < 0 ? upH : loH

      const dBorder = hEdge - Math.abs(dy)
      const env = smooth(-2.4, 0.0, dBorder) * (1 - smooth(15.2, 17.5, a))
      if (env < 0.03) continue

      const zBase = sampleFaceZ(x, y)

      // Máscara nítida do vermelhão (transição de 0.65px em vez de 2.2px borrado!)
      const lipFill = smooth(-0.35, 0.45, dBorder) * smooth(0.0, 0.14, span)
      // Relevo 3D adicional fino: crista do arco do cupido, tubérculo superior, fenda funda e almofada inferior
      const upperCupidRidge = dy < 0 ? 0.45 * bell((dy + upH) / 0.85) * smooth(10.0, 1.0, a) : 0
      const upperTubercle = dy < 0 ? 0.55 * bell(a / 3.4) * bell((dy + 1.5) / 1.4) : 0
      const lowerPillow = dy > 0 ? 0.70 * bell(a / 7.8) * bell((dy - 2.6) / 2.1) : 0
      const fissureCut = -0.10 * bell(dy / 0.72) * smooth(15.6, 12.2, a)
      const cornerDimple = -0.10 * bell((a - 14.8) / 1.3) * bell((dy + 0.1) / 1.1)
      const zOut = zBase + 0.36 * env + env * (upperCupidRidge + upperTubercle + lowerPillow + fissureCut + cornerDimple)

      let col = tinta(x, y)

      // Brilho quente delineando a crista superior do arco do cupido (logo acima do vermelhão)
      const vermilionRimHi = dy < 0 ? bell((dy + upH + 0.55) / 0.75) * smooth(9.5, 0.5, a) : 0
      col = mixRGB(col, [255, 236, 218], 0.56 * vermilionRimHi)

      // Sombra firme de contato logo abaixo do centro do lábio inferior
      const underLipSh = dy > 0 ? bell((dy - loH - 1.35) / 1.15) * bell(a / 7.6) : 0
      col = mixRGB(col, [164, 98, 82], 0.48 * underLipSh)

      // Pintura pictórica 3D dos lábios:
      // - Lábio superior em plano inclinado para baixo (rosa-terracota rico mais sombreado)
      // - Lábio inferior voltado para a luz (pêssego-coral luminoso + brilho acetinado central)
      if (lipFill > 0.01) {
        const upDepth = dy < 0 ? clamp(-dy / Math.max(0.5, upH), 0, 1) : 0
        const loDepth = dy > 0 ? clamp(dy / Math.max(0.5, loH), 0, 1) : 0
        const upperCol = mixRGB([176, 84, 78], [212, 118, 108], smooth(0.15, 0.85, upDepth))
        const lowerCol = mixRGB([194, 100, 90], [234, 144, 128], Math.sin(Math.PI * clamp(loDepth, 0, 1)) ** 0.75)
        let lipCol = dy < 0 ? upperCol : lowerCol
        // Suave escurecimento para os cantos (efeito cilindro 3D nos lábios!)
        lipCol = mixRGB(lipCol, [164, 82, 76], 0.32 * smooth(6.5, 14.8, a))
        // Sutil linha de borda do vermelhão inferior para definição limpa
        const lowerEdge = dy > 0 ? bell((loDepth - 0.90) / 0.14) * bell(a / 11.5) : 0
        lipCol = mixRGB(lipCol, [178, 94, 86], 0.28 * lowerEdge)
        // Brilho acetinado esculpido no centro do lábio inferior
        const gloss = dy > 0 ? bell((dy - 2.3) / 1.05) * bell(a / 4.8) : 0
        lipCol = mixRGB(lipCol, [255, 226, 214], 0.64 * gloss)
        // Sutil toque de luz no tubérculo superior
        const tubHi = dy < 0 ? bell((dy + 1.4) / 0.8) * bell(a / 2.6) : 0
        lipCol = mixRGB(lipCol, [242, 174, 160], 0.30 * tubHi)

        col = mixRGB(col, lipCol, lipFill * 0.92)
      }

      // Fenda labial central super nítida + cantinhos expressivos (comissuras)
      const cleftLine = bell(dy / 0.46) * smooth(15.4, 13.0, a)
      const cleftCenter = bell(dy / 0.62) * bell(a / 3.6)
      const cornerAccent = bell((a - 14.6) / 1.35) * bell((dy + 0.15) / 0.72)
      col = mixRGB(col, [96, 38, 34], clamp(0.88 * cleftLine + 0.25 * cleftCenter + 0.56 * cornerAccent, 0, 0.94))

      put(x, y, zOut, col[0], col[1], col[2], pitch, 'rosto')
    }
  }
}

// Orelhas femininas delicadas e bem encaixadas
function paintEars(put) {
  const skinBright = faceSkin(14)
  const skinWarm = faceSkin(-24)
  const skinDeep = faceSkin(-52)
  const nv = 58, nu = 40
  const pitch = 0.54
  for (const side of [-1, 1]) {
    for (let j = 0; j < nv; j++) {
      const v = j / (nv - 1)
      const y = 155.0 + 41.5 * v
      const oval = Math.sin(Math.PI * v) ** 0.70
      const topWide = 1.0 + 0.14 * bell((v - 0.28) / 0.24) - 0.16 * fade((v - 0.65) / 0.30)
      const zCenter = -9.0 - 2.6 * bell((v - 0.28) / 0.32) + 2.5 * v
      const halfSpan = 10.2 * oval * topWide
      const zFront = zCenter + halfSpan * 0.88
      const zBack = zCenter - halfSpan * 1.02
      const vEnv = Math.sin(Math.PI * v) ** 0.65
      const [wSkull] = interpolate(headKeys, y)

      for (let i = 0; i < nu; i++) {
        const u = i / (nu - 1)
        const z = mix(zFront, zBack, u)
        const flare = 8.4 * (Math.sin(0.5 * Math.PI * u) ** 0.85) * vEnv
        const helix = (bell((u - 0.86) / 0.14) + 0.72 * bell((v - 0.12) / 0.13)) * vEnv
        const concha = bell((u - 0.42) / 0.24) * bell((v - 0.52) / 0.24) * fade(u / 0.18)
        const antiHelix = bell((u - (0.64 - 0.08 * bell((v - 0.28) / 0.18))) / 0.11) * bell((v - 0.46) / 0.30)
        const tragus = bell((u - 0.12) / 0.11) * bell((v - 0.58) / 0.11)
        const lobe = bell((v - 0.85) / 0.16) * bell((u - 0.44) / 0.30)

        const reliefX = 2.1 * helix - 2.5 * concha + 1.5 * antiHelix + 1.4 * tragus + 1.2 * lobe
        const xLocal = wSkull - 2.2 + flare + reliefX - 0.9 * (v * v) * (1 - u)
        const x = CX + side * xLocal
        const zEar = z - 1.2 * helix * (u - 0.5)

        const tWarm = clamp((side < 0 ? 0.34 : 0.12) + 0.68 * concha, 0, 1)
        let col = mixRGB(skinBright, skinWarm, tWarm)
        const scapha = 0.46 * bell((u - 0.74) / 0.07) * bell((v - 0.44) / 0.32) * vEnv
        col = mixRGB(col, skinDeep, scapha)
        const canal = 0.64 * bell((u - 0.26) / 0.10) * bell((v - 0.56) / 0.12)
        col = mixRGB(col, skinDeep, canal)
        const hi = clamp(0.60 * helix + 0.48 * antiHelix + 0.48 * tragus + 0.36 * lobe, 0, 0.80)
        col = mixRGB(col, skinBright, hi)

        put(x, y, zEar, col[0], col[1], col[2], pitch, 'rosto')

        if (i > 0 && i < nu - 1) {
          const fold = 4 * u * (1 - u) * vEnv
          const bx = CX + side * (xLocal - 3.6 * fold)
          const bz = zEar - 2.0 * fold
          const bc = mixRGB(col, skinWarm, 0.22 * fold)
          put(bx, y, bz, bc[0], bc[1], bc[2], pitch, 'rosto')
        }
      }
    }
  }
}

export function paintHead(put) {
  const skinBright = faceSkin(14)
  const skinWarm = faceSkin(-24)

  // Grade bilinear Z cobrindo toda a face frontal (y=135..230) para assentar sobrancelhas 3D, olhos, nariz e lábios!
  const gx0 = 355, gy0 = 135, gw = 140, gh = 96
  const zSum = new Float32Array(gw * gh)
  const zCnt = new Float32Array(gw * gh)
  const recordFace = (x, y, z) => {
    const ix = Math.round(x - gx0), iy = Math.round(y - gy0)
    if (ix >= 0 && ix < gw && iy >= 0 && iy < gh) {
      const k = iy * gw + ix
      zSum[k] += z; zCnt[k] += 1
    }
  }
  const sampleFaceZ = (x, y) => {
    const fx = clamp(x - gx0, 0, gw - 1.001)
    const fy = clamp(y - gy0, 0, gh - 1.001)
    const x0 = Math.floor(fx), y0 = Math.floor(fy), sx = fx - x0, sy = fy - y0
    const getZ = (ix, iy) => {
      const k = iy * gw + ix
      return zCnt[k] > 0 ? zSum[k] / zCnt[k] : 52
    }
    return mix(mix(getZ(x0, y0), getZ(x0 + 1, y0), sx), mix(getZ(x0, y0 + 1), getZ(x0 + 1, y0 + 1), sx), sy)
  }

  // 1. Crânio + rosto inteiro com escultura 3D anatômica real (arco superciliar, nariz, lábios completos!)
  const midY = (Y_CROWN + Y_CHIN) * 0.5
  const halfH = (Y_CHIN - Y_CROWN) * 0.5
  const nLat = 360

  for (let k = 0; k <= nLat; k++) {
    const theta = (k / nLat) * Math.PI
    const y = midY - halfH * Math.cos(theta)
    if (k === 0) {
      const c = faceSkin(16)
      put(CX, Y_CROWN, -3, c[0], c[1], c[2], 0.85, 'rosto')
      continue
    }
    const inFace = y >= 132 && y <= 244
    const pitch = inFace ? 0.48 : 0.78
    const [w, zf, zc, zs, zp, zb] = interpolate(headKeys, y)
    const targetMid = y >= 136 ? sampleMidZ(y) : zf
    const corrMid = targetMid - zf
    // Ponte nasal mais delicada e definida (6.2px na ponte, abrindo suavemente na ponta)
    const midWidth = y < 164 ? 13.0 : y < 188 ? 6.2 : y < 199 ? 7.2 : y < 224 ? 11.4 : 14.5

    for (const sign of [-1, 1]) {
      const nodes = [
        [0, zf],
        [0.28 * w, mix(zf, zc, 0.28)],
        [0.58 * w, zc],
        [0.78 * w, mix(zc, zs, 0.26)],
        [0.94 * w, mix(zc, zs, 0.66)],
        [w, zs],
        [0.86 * w, zp],
        [0.50 * w, mix(zp, zb, 0.72)],
        [0, zb],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = CX + sign * a
        const front = 1 - fade((u - 0.30) / 0.24)
        const geoFront = 1 - fade((u - 0.36) / 0.18)

        let dz = 0
        if (geoFront > 0) {
          const noseBridge = corrMid * bell(a / midWidth) * fade((y - 136) / 14)
          const dxEye = sign < 0 ? Math.abs(x - 395.2) : Math.abs(x - 451.8)
          const orbitMacro = -5.2 * bell(dxEye / 14.5) * bell((y - 164.0) / 10.0)
          const browRidge = +2.2 * bell((a - 25.5) / 15.0) * bell((y - 146.5) / 5.8)
          const cheek = +2.8 * bell((a - 31) / 15.5) * bell((y - 183.0) / 13.0)
          // Nariz 3D esculpido: asas arredondadas + sulco alar côncavo + narinas rebaixadas + filtro!
          const ala = +2.4 * bell((a - 6.4) / 2.9) * bell((y - 195.8) / 2.8)
          const alarGroove = -1.1 * bell((a - 8.7) / 1.4) * bell((y - 195.0) / 3.0)
          const nostrilRecess = -3.4 * bell((a - 4.1) / 1.45) * bell((y - 197.3) / 0.90)
          const philtrum = -1.2 * bell(a / 2.4) * bell((y - 204.2) / 4.2) + 0.7 * bell((a - 3.3) / 1.8) * bell((y - 204.5) / 4.0)
          dz = geoFront * (noseBridge + orbitMacro + browRidge + cheek + ala + alarGroove + nostrilRecess + philtrum)
        }

        // Escultura 3D COMPLETA dos lábios calibrada com profileMid (perfil delicado fiel a 02-perfil-careca.jpg!)
        const line = mouthLineY(a)
        const cupids = 1.25 * bell((a - 3.3) / 2.2) - 0.55 * bell(a / 1.8)
        const upper = bell((y - (line - 2.3 - 0.35 * cupids)) / 1.85)
        const lower = bell((y - (line + 3.4)) / 2.55)
        const cleft = bell((y - line) / 0.95)
        const mentolabial = -1.1 * bell(a / 11.0) * bell((y - 222.5) / 2.8)
        const mouthSpan = geoFront * (1 - fade((a - 11.5) / 5.5))
        const zPreSocket = z + dz + (1.25 * upper + 1.35 * lower - 1.85 * cleft) * mouthSpan + geoFront * mentolabial

        // Sombreamento contínuo estilo estúdio
        const topGlow = (1 - smooth(75, 138, y)) * 0.24
        const tSide = clamp(
          0.08 - topGlow
          + 0.44 * fade((u - 0.27) / 0.38) * (1 - 0.28 * fade((u - 0.72) / 0.26))
          + 0.16 * fade((u - 0.68) / 0.32)
          + 0.22 * fade((y - 216) / 26),
          0, 1
        )
        let col = mixRGB(skinBright, skinWarm, tSide)

        const rim = bell((u - 0.525) / 0.055) * bell((y - 182) / 44)
        col = mixRGB(col, faceSkin(24), 0.58 * rim)
        const jawSh = fade((y - 220) / 22) * (0.24 + 0.52 * (1 - front))
        col = mixRGB(col, skinWarm, 0.30 * jawSh)

        if (front > 0 && y >= 106) {
          col = mixRGB(col, tinta(x, y), front * fade((y - 106) / 18))
        }

        if (geoFront > 0.2 && y >= 135 && y <= 230) recordFace(x, y, zPreSocket)

        const socket = eyeSocketMask(x, y) * geoFront
        const zFinal = zPreSocket - 8.5 * socket
        put(x, y, zFinal, col[0], col[1], col[2], pitch, 'rosto')
      })
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let iy = 0; iy < gh; iy++) {
      for (let ix = 0; ix < gw; ix++) {
        const k = iy * gw + ix
        if (zCnt[k] > 0) continue
        const near = (ix > 0 && zCnt[k - 1] > 0) ? k - 1 : (iy > 0 && zCnt[k - gw] > 0) ? k - gw : -1
        if (near >= 0) { zSum[k] = zSum[near]; zCnt[k] = zCnt[near] }
      }
    }
  }

  // 2. Detalhes faciais 3D de alta densidade (pitch 0.26): sobrancelhas fio-a-fio, nariz/narinas e lábios esculpidos!
  paintEyebrows3D(put, sampleFaceZ)
  paintNoseDetail3D(put, sampleFaceZ)
  paintLips3D(put, sampleFaceZ)

  // 3. Olhos amendoados ('olho', pitch 0.30) + Pálpebras 3D com cantos limpos sem pontilhado ('palpebra')
  for (const e of EYE_DEFS) {
    const nu = 118
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const x = mix(e.x0, e.x1, u)
      const yu = sample1D(e.yu, u)
      const yl = sample1D(e.yl, u)
      const arch = 4 * u * (1 - u)
      const cornerSoft = Math.pow(Math.max(0, arch), 0.45)
      const uSide = e.side < 0 ? 1 - u : u
      const base = sampleFaceZ(x, yu)
      const end = sampleFaceZ(x, yl)

      const steps = Math.max(1, Math.ceil((yl - yu) / 0.25))
      for (let j = 0; j <= steps; j++) {
        const v = j / steps
        const y = mix(yu, yl, v)
        const z = mix(base, end, v) - 1.25 + arch * 4 * v * (1 - v) * 1.48
        const color = iris(e, x, y, yu, yl)
        put(x, y, z, color[0], color[1], color[2], 0.30, 'olho')
      }

      for (const up of [true, false]) {
        const edge = up ? yu : yl
        const dir = up ? -1 : 1
        const depth = up ? base : end
        const nk = up ? 38 : 22
        for (let k = 0; k <= nk; k++) {
          const t = k / nk
          const y = edge + dir * t * 6.0
          const lift = (1 - t) * (up ? 1.18 : 0.72) * arch
          const color = lid(x, y, t * 6.0, up, arch, uSide)
          const lidPitch = up ? mix(0.34, 0.44, smooth(0.18, 0.75, t)) : 0.34
          put(x, y, sampleFaceZ(x, y) + lift + 0.12 * cornerSoft, color[0], color[1], color[2], lidPitch, 'palpebra')
        }
        if (cornerSoft > 0.14) {
          const rim = lid(x, edge, 0, up, arch, uSide)
          for (let k = 0; k <= 8; k++) {
            const z = depth + mix(-1.25 * cornerSoft, arch * (up ? 1.18 : 0.72), k / 8)
            put(x, edge + dir * 0.04, z, rim[0], rim[1], rim[2], 0.34, 'palpebra')
          }
        }
      }
    }
  }

  // 4. Orelhas femininas delicadas
  paintEars(put)
}
