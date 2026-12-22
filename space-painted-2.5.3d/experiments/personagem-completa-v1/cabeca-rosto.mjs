// Cabeça, Rosto Anime (planos Loomis + maxilar definido + olhos joia) com NARIZ HUMANO NORMAL
// 100% independente e construído do zero (zero referência, zero cópia, zero primitivas/anéis 2*PI).
import {
  RIG_META, SKIN_PAL, LIP_PAL, MOUTH_PAL, BROW_PAL, LASH_PAL, EYE_PAL,
  bell, clamp, evalCurve1D, fade, lerpTable, mix, mixRGB, smooth, smoothNodes2D, tracePolyline,
} from './math-core.mjs'

const Y0 = RIG_META.chinY // 1365 mm (ponta do queixo)

// Tabelas em altura absoluta (offset a partir de Y0 = 1365):
// [dy, halfW, zFront, zCorner, zSide, zParietal, zBack]
const HEAD_TABLE = [
  [  0.0,   6.8,  58.5,  57.0,  52.2,  48.0,  45.5], // mento suave facetado
  [  7.0,  20.5,  62.8,  59.0,  36.5,  21.0,  12.0], // transição queixo -> corpo mandibular
  [ 17.0,  37.5,  65.2,  60.4,  15.5,  -3.5, -16.5], // corpo firme da mandíbula
  [ 29.0,  54.2,  66.5,  60.8,  -1.0, -17.5, -31.0], // curva até ângulo goníaco
  [ 42.0,  66.8,  67.4,  60.8, -14.5, -33.5, -47.0], // ângulo do maxilar
  [ 57.0,  75.2,  67.8,  61.0, -17.2, -43.5, -62.0], // ramo vertical + cavidade subzigomática
  [ 74.0,  80.5,  67.8,  61.2, -17.2, -52.5, -77.5], // arco zigomático / maçã do rosto
  [ 95.0,  83.2,  68.2,  60.8, -17.5, -62.0, -90.0], // nível orbital — laterais Loomis planas
  [118.0,  84.4,  69.2,  60.6, -17.6, -67.0, -95.0], // arco superciliar / têmpora plana
  [142.0,  82.8,  68.0,  58.6, -17.4, -67.5, -95.5], // testa cheia e arredondada (sem recuar cedo!)
  [165.0,  77.0,  62.0,  52.6, -16.8, -63.0, -88.5], // curva parietal ampla e redonda
  [185.0,  65.0,  49.0,  40.0, -16.0, -52.5, -73.0], // cúpula craniana larga (zero cone/ovo!)
  [200.0,  45.5,  29.5,  22.0, -15.5, -38.0, -52.0], // topo suave bem arredondado
  [210.0,  22.0,   7.5,   3.0, -15.0, -24.5, -31.5],
  [214.5,   5.2,  -9.5, -11.5, -15.0, -17.0, -19.5],
]

// Perfil sagital central com NARIZ HUMANO NORMAL (dorso contínuo, ponta arredondada, base/columela e lábios reais!)
const SAGITTAL_TABLE = [
  [  0.0, 58.5],
  [  7.0, 62.8],
  [ 16.5, 64.2], // leve sulco mentolabial
  [ 25.5, 66.2],
  [ 29.8, 68.4], // volume real do lábio inferior
  [ 35.5, 66.2], // linha labial fechada
  [ 40.2, 68.6], // volume real do lábio superior
  [ 49.0, 66.8], // filtro labial
  [ 55.2, 69.2], // base da columela nasal
  [ 58.8, 79.4], // ponta humana arredondada (projeção proporcional ~11.6mm sem bico!)
  [ 63.8, 78.8], // topo suave da ponta
  [ 73.5, 73.4], // dorso nasal reto-suave humano
  [ 84.5, 69.2], // ponte nasal
  [ 93.5, 67.6], // násio / raiz suave entre os olhos
  [107.0, 68.8], // glabela / arco superciliar sutil
  [124.0, 69.0], // testa cheia e suave
  [145.0, 67.4],
  [165.0, 62.0],
]

// Olhos anime proporcionais ao rosto Loomis (~20.2% da largura da cabeça cada, folga limpa nas têmporas!)
const EYE_TOP_L = [1458.5, 1464.0, 1466.5, 1466.2, 1463.8, 1459.4, 1453.6]
const EYE_BOT_L = [1448.6, 1445.0, 1443.4, 1443.2, 1444.2, 1446.2, 1449.6]

export const ANIME_EYE_SPECS = [
  {
    name: 'left', side: -1,
    x0: -51.2, x1: -17.2,
    top: EYE_TOP_L,
    bot: EYE_BOT_L,
    iris: [-34.2, 1456.0, 10.6, 12.0],
  },
  {
    name: 'right', side: 1,
    x0: 17.2, x1: 51.2,
    top: [...EYE_TOP_L].reverse(),
    bot: [...EYE_BOT_L].reverse(),
    iris: [34.2, 1456.0, 10.6, 12.0],
  },
]

function eyeSocketMask(x, y) {
  let m = 0
  for (const e of ANIME_EYE_SPECS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.18 || u > 1.18) continue
    const uc = clamp(u, 0, 1)
    const yt = evalCurve1D(e.top, uc)
    const yb = evalCurve1D(e.bot, uc)
    const inX = fade((x - (e.x0 - 3.2)) / 3.2) * fade(((e.x1 + 3.2) - x) / 3.2)
    const inY = fade((y - (yb - 3.2)) / 3.2) * fade(((yt + 3.2) - y) / 3.2)
    m = Math.max(m, inX * inY)
  }
  return m
}

function insideEyeHole(x, y) {
  for (const e of ANIME_EYE_SPECS) {
    if (x <= e.x0 || x >= e.x1) continue
    const u = (x - e.x0) / (e.x1 - e.x0)
    const yt = evalCurve1D(e.top, u)
    const yb = evalCurve1D(e.bot, u)
    if (y < yt - 0.14 && y > yb + 0.14) return true
  }
  return false
}

export function evalBrowY(ax) {
  const u = clamp((ax - 18.0) / 36.5, 0, 1)
  return 1479.0 + 4.8 * Math.sin(u * Math.PI * 0.80) - 2.2 * Math.pow(smooth(0.68, 1.0, u), 1.3)
}

function evalMouthSeamY(ax) {
  const u = clamp(ax / RIG_META.lipHalfW, 0, 1)
  return RIG_META.mouthY + 1.35 * Math.pow(u, 1.8)
}

// Cor de pele facial com planos Loomis + transição suave na coroa (zero cunha ou anel em Cima!)
function evalFaceSkin(x, y, sideRatio, ny = 0.0) {
  const ax = Math.abs(x)
  const dy = y - Y0
  const frontMask = 1 - smooth(0.42, 0.72, sideRatio)
  const crownFade = 1 - smooth(150.0, 188.0, dy)
  const loomisTurn = smooth(0.28, 0.46, sideRatio) * crownFade
  const celSide = smooth(0.32, 0.80, sideRatio) * crownFade

  let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, clamp(0.34 * loomisTurn + 0.46 * celSide + 0.20 * (1 - crownFade), 0, 0.82))

  // Brilho suave no plano frontal (testa, arco zigomático, dorso/ponta do nariz, queixo, linha superior do maxilar)
  const foreheadHi = bell(Math.hypot(ax / 34.0, (dy - 140.0) / 26.0)) * frontMask
  const cheekHi = bell(Math.hypot((ax - 38.0) / 16.5, (dy - 66.0) / 11.5)) * frontMask
  const noseHi = bell(Math.hypot(ax / 4.2, (dy - 61.5) / 10.5)) * frontMask
  const chinHi = bell(Math.hypot(ax / 11.5, (dy - 9.0) / 6.5)) * frontMask
  const jawEdge = Math.min(41.0, ax * 0.62)
  const jawHi = bell((dy - (jawEdge + 3.2)) / 2.6) * smooth(14.0, 56.0, ax) * frontMask * 0.22
  const crownHi = smooth(142.0, 206.0, dy) * 0.20 + Math.max(0, ny) * 0.12
  col = mixRGB(col, SKIN_PAL.light, clamp(0.26 * foreheadHi + 0.22 * cheekHi + 0.34 * noseHi + 0.26 * chinHi + jawHi + 0.16 * crownHi, 0, 0.58))

  // Rubor rosado anime nas bochechas e toque natural nas maçãs / nariz
  const cheekBlush = bell(Math.hypot((ax - 41.0) / 22.0, (dy - 58.0) / 12.5)) * frontMask
  const noseBlush = bell(Math.hypot(ax / 12.0, (dy - 59.0) / 6.5)) * frontMask
  const earBlush = (1 - frontMask) * bell((dy - 80.0) / 16.0) * 0.12
  col = mixRGB(col, SKIN_PAL.blush, clamp(0.42 * cheekBlush + 0.20 * noseBlush + earBlush, 0, 0.48))

  // Oclusão discreta sob nariz/maxilar
  const underNose = bell(Math.hypot(ax / 10.5, (dy - 53.5) / 3.0)) * frontMask
  const subJaw = (1 - smooth(jawEdge - 3.5, jawEdge + 1.0, dy)) * smooth(8.0, 66.0, ax) * 0.22
  col = mixRGB(col, SKIN_PAL.deep, clamp(0.26 * underNose + subJaw, 0, 0.36))

  // Base lateral/nuca uniforme com o pescoço
  col = mixRGB(col, SKIN_PAL.shade, clamp(0.22 * smooth(0.55, 1.0, sideRatio), 0, 0.28))
  return col
}

// Relevo 3D adicional do NARIZ HUMANO NORMAL (ponte, ponta arredondada, asas nasais, columela e narinas suaves!)
function humanNoseOffset(x, dy) {
  const ax = Math.abs(x)
  // Dorso contínuo suave que afunila levemente no násio e abre nas asas
  const bridgeEnv = smooth(54.5, 62.0, dy) * (1 - smooth(86.0, 96.0, dy))
  const bridgeW = mix(5.8, 3.8, smooth(62.0, 88.0, dy))
  const ridge = 2.6 * bell(ax / bridgeW) * bridgeEnv

  // Ponta arredondada humana (sem bico triangular!)
  const tipBulb = 3.8 * bell(Math.hypot(ax / 6.4, (dy - 59.5) / 4.8))

  // Asas nasais laterais (alae)
  const wing = 4.2 * bell(Math.hypot((ax - 9.0) / 4.8, (dy - 56.6) / 3.6))

  // Columela central + pequenas narinas discretamente rebaixadas
  const columella = 1.6 * bell(Math.hypot(ax / 2.2, (dy - 54.6) / 2.2))
  const nostril = -2.4 * bell(Math.hypot((ax - 5.4) / 2.4, (dy - 54.2) / 1.45))

  // Vincos alares sutis ao lado das asas
  const alarCrease = -1.2 * bell(Math.hypot((ax - 12.8) / 2.6, (dy - 57.2) / 3.6))

  return ridge + tipBulb + wing + columella + nostril + alarCrease
}

export function buildHeadAndFace(put, evalNeckAt) {
  // Grade de profundidade frontal para acoplar nariz, olhos, cílios, sobrancelhas e lábios com zero folga
  const gx0 = -96, gy0 = Y0 + 4, gw = 192, gh = 148
  const zSum = new Float32Array(gw * gh)
  const zCnt = new Float32Array(gw * gh)
  const recZ = (x, y, z) => {
    const ix = Math.round(x - gx0)
    const iy = Math.round(y - gy0)
    if (ix >= 0 && ix < gw && iy >= 0 && iy < gh) {
      const k = iy * gw + ix
      zSum[k] += z; zCnt[k] += 1
    }
  }
  const sampleZ = (x, y) => {
    const fx = clamp(x - gx0, 0, gw - 1.001)
    const fy = clamp(y - gy0, 0, gh - 1.001)
    const x0 = Math.floor(fx), y0 = Math.floor(fy), sx = fx - x0, sy = fy - y0
    const getZ = (ix, iy) => {
      const k = iy * gw + ix
      return zCnt[k] > 0 ? zSum[k] / zCnt[k] : 64.0
    }
    return mix(mix(getZ(x0, y0), getZ(x0 + 1, y0), sx), mix(getZ(x0, y0 + 1), getZ(x0 + 1, y0 + 1), sx), sy)
  }

  // 1. Casca do topo do crânio (densa e bem arredondada em Rosto Topo e Perfil!)
  {
    const capDy = 210.0
    const [hwC, zfC, , , , zbC] = lerpTable(HEAD_TABLE, capDy)
    const zMid = (zfC + zbC) * 0.5
    const rzC = Math.max(2.0, (zfC - zbC) * 0.5)
    const sc = 0.42
    for (let x = -hwC; x <= hwC; x += sc) {
      const nx = x / Math.max(1, hwC)
      if (Math.abs(nx) >= 1) continue
      for (let dz = -rzC; dz <= rzC; dz += sc) {
        const nz = dz / Math.max(1, rzC)
        const r2 = nx * nx + nz * nz
        if (r2 > 1) continue
        const y = Y0 + capDy + 4.2 * (1 - r2)
        const col = evalFaceSkin(x, y, 0.48, 0.56)
        put(x, y, zMid + dz, col[0], col[1], col[2], 0.58, 'pele')
      }
    }
  }

  // 2. Plano submentoniano limpo e contínuo (ZERO covinha/botão sob o queixo em Rosto Queixo!)
  {
    const pitchSub = 0.62
    for (let x = -66.0; x <= 66.0; x += pitchSub) {
      const ax = Math.abs(x)
      const jawT = smooth(0.0, 66.0, ax)
      const jawDy = 0.8 + 39.8 * Math.pow(jawT, 1.08)
      const [hwJ, zfJ, zcJ, zsJ] = lerpTable(HEAD_TABLE, jawDy)
      if (ax > hwJ + 0.3) continue
      const uApprox = clamp(ax / Math.max(1, hwJ), 0, 1)
      const cornerZ = mix(zfJ, zcJ, 0.90)
      const zOuter = (uApprox < 0.64
        ? mix(zfJ, cornerZ, Math.pow(uApprox / 0.64, 1.08))
        : mix(cornerZ, zsJ, (uApprox - 0.64) / 0.36)) + 1.2 * bell(ax / 11.0)
      const neckInfo = evalNeckAt(Y0 + jawDy - 1.5, ax)
      const zNeck = neckInfo.z - 2.2
      const spanZ = zOuter - zNeck
      if (spanZ < 0.5) continue
      const nSteps = Math.max(8, Math.ceil(spanZ / 0.58))
      for (let i = 0; i <= nSteps; i++) {
        const t = i / nSteps
        const z = mix(zNeck, zOuter, t)
        const y = Y0 + jawDy + 1.4 * (1 - t) * (1 - t)
        const col = mixRGB(SKIN_PAL.deep, SKIN_PAL.shade, 0.62 + 0.32 * smooth(0.05, 0.95, t))
        put(x, y, z, col[0], col[1], col[2], pitchSub, 'pele')
      }
    }
  }

  // 3. Superfície principal do crânio e rosto (9 nós com quebra de plano Loomis + nariz humano)
  let dy = 0.5
  while (dy <= 215.0) {
    const y = Y0 + dy
    const inFace = dy >= 12.0 && dy <= 136.0
    const isTop = dy > 176.0
    const isChin = dy < 12.0
    const pitch = inFace ? 0.72 : isTop || isChin ? 0.76 : 0.92

    const [w, zf, zc, zs, zp, zb] = lerpTable(HEAD_TABLE, dy)
    const targetMid = dy <= 165.0 ? lerpTable(SAGITTAL_TABLE, clamp(dy, 0, 165))[0] : zf
    const corrMid = targetMid - zf
    const midWidth = 7.4 + 6.5 * smooth(74.0, 112.0, dy) + 6.2 * (1 - smooth(42.0, 56.0, dy))
    const loomisMask = smooth(38.0, 68.0, dy) * (1 - smooth(136.0, 178.0, dy))

    for (const sgn of [-1, 1]) {
      const cornerZ = mix(zf, zc, 0.90)
      const sideFrontZ = mix(zc, zs, 0.58)
      const ctrl = [
        [0.00 * w, zf],
        [0.34 * w, mix(zf, cornerZ, 0.30)],
        [0.64 * w, cornerZ], // quina frontal Loomis
        [0.84 * w, mix(cornerZ, sideFrontZ, 0.65)],
        [0.95 * w, mix(sideFrontZ, zs, 0.72)],
        [1.00 * w, zs],
        [0.92 * w, mix(zs, zp, 0.62)],
        [0.56 * w, mix(zp, zb, 0.70)],
        [0.00 * w, zb],
      ]
      const nodes = smoothNodes2D(ctrl, 2)

      tracePolyline(nodes, pitch, (a, z, u) => {
        let aLoomis = a
        if (loomisMask > 0.01 && u > 0.32 && u < 0.78) {
          const dEll = Math.hypot((dy - 104.0) / 66.0, (z - (-20.0)) / 62.0)
          const flatCut = Math.max(0, 1 - dEll * dEll)
          aLoomis -= 5.0 * flatCut * loomisMask * bell((u - 0.52) / 0.16)
        }
        const x = sgn * aLoomis
        const geoFront = 1 - fade((u - 0.34) / 0.15)

        let dz = 0
        if (geoFront > 0) {
          const noseBase = corrMid * bell(aLoomis / midWidth) * fade((152.0 - dy) / 18.0)
          const noseDetail = humanNoseOffset(x, dy)
          const dxEye = sgn < 0 ? Math.abs(x + 34.2) : Math.abs(x - 34.2)
          const orbitMacro = -4.2 * bell(dxEye / 18.2) * bell((dy - 91.0) / 13.0)
          const zygoma = 3.6 * bell((aLoomis - 50.0) / 14.0) * bell((dy - 68.0) / 11.5)
          const subZygoma = -2.2 * bell((aLoomis - 57.0) / 11.0) * bell((dy - 48.0) / 10.5)
          const browPlane = 1.8 * bell((aLoomis - 36.0) / 21.0) * bell((dy - 118.0) / 6.8)
          const chinPlane = 1.6 * bell(aLoomis / 11.0) * bell((dy - 7.0) / 5.5)
          dz = geoFront * (noseBase + noseDetail + orbitMacro + zygoma + subZygoma + browPlane + chinPlane)
        }

        const zPreSocket = z + dz
        if (geoFront > 0.22 && dy >= 5.0 && dy <= 146.0) recZ(x, y, zPreSocket)

        if (geoFront > 0.5) {
          if (insideEyeHole(x, y)) return
          const ax = Math.abs(x)
          const inMouth = ax < 15.8 && Math.abs(y - RIG_META.mouthY) < 4.6 * Math.pow(Math.max(0, 1 - (ax / 15.8) ** 2), 0.72)
          if (inMouth) return
        }

        const socket = eyeSocketMask(x, y) * geoFront
        const zFinal = zPreSocket - 6.8 * socket
        const sideRatio = clamp((u - 0.08) / 0.56, 0, 1)
        const nySmooth = mix(-0.32, 0.56, smooth(2.0, 214.0, dy))
        const col = evalFaceSkin(x, y, sideRatio, nySmooth)
        put(x, y, zFinal, col[0], col[1], col[2], pitch, 'pele')
      })
    }

    if (isTop) dy += Math.max(0.45, 0.85 * Math.sqrt(clamp((215.0 - dy) / 30.0, 0.08, 1)))
    else if (isChin) dy += 0.68
    else if (inFace) dy += 0.72
    else dy += 0.88
  }

  // Preenchimento rápido da grade frontal onde houver furos de abertura ocular/bucal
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

  // 4. Narinas humanas suaves + realce delicado na ponta e asas nasais
  {
    const np = 0.36
    for (let ldy = 52.0; ldy <= 72.0; ldy += np) {
      const y = Y0 + ldy
      for (let x = -14.0; x <= 14.0; x += np) {
        const ax = Math.abs(x)
        const env = smooth(52.0, 54.0, ldy) * (1 - smooth(68.0, 72.0, ldy)) * (1 - smooth(10.5, 14.0, ax))
        if (env < 0.06) continue
        const zB = sampleZ(x, y)
        const tipHi = bell(Math.hypot(x / 3.4, (ldy - 60.4) / 2.8))
        const wingShade = bell(Math.hypot((ax - 11.4) / 2.4, (ldy - 56.5) / 3.2))
        const nostrilHole = bell(Math.hypot((ax - 5.4) / 2.2, (ldy - 54.2) / 1.25))
        let col = evalFaceSkin(x, y, 0.08, 0.14)
        col = mixRGB(col, SKIN_PAL.light, 0.42 * tipHi * env)
        col = mixRGB(col, SKIN_PAL.crease, clamp(0.32 * wingShade * env, 0, 0.38))
        col = mixRGB(col, [118, 72, 68], clamp(0.76 * nostrilHole * env, 0, 0.80))
        put(x, y, zB + 0.14 - 0.65 * nostrilHole, col[0], col[1], col[2], np, 'pele')
      }
    }
  }

  // 5. Sobrancelhas arqueadas limpas
  {
    const bp = 0.34
    for (const sgn of [-1, 1]) {
      const na = 112
      const nv = 10
      for (let i = 0; i <= na; i++) {
        const u = i / na
        const a = mix(18.0, 54.5, u)
        const x = sgn * a
        const by = evalBrowY(a)
        const taper = Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.55)
        const halfH = (1.65 * mix(1.0, 0.42, smooth(0.58, 1.0, u))) * taper + 0.18
        for (let j = 0; j <= nv; j++) {
          const v = (2 * j) / nv - 1
          const y = by + v * halfH
          const zB = sampleZ(x, y)
          const mask = (1 - smooth(0.55, 1.0, Math.abs(v))) * smooth(0.0, 0.06, u) * (1 - smooth(0.94, 1.0, u))
          if (mask < 0.08) continue
          const col = mixRGB(BROW_PAL.light, BROW_PAL.base, smooth(-0.6, 0.4, -v) * 0.55 + 0.45 * mask)
          put(x, y, zB + 1.15 + 0.35 * (1 - v * v), col[0], col[1], col[2], bp, 'sobrancelhas')
        }
      }
    }
  }

  // 6. Olhos anime joia em camadas + pálpebras independentes + cílios com gatinho contínuo
  for (const e of ANIME_EYE_SPECS) {
    const nu = 108
    const [cx, cy, rx, ry] = e.iris
    const lidPart = e.side < 0 ? 'palpebraL' : 'palpebraR'
    const lashPart = e.side < 0 ? 'ciliosL' : 'ciliosR'

    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const x = mix(e.x0, e.x1, u)
      const yt = evalCurve1D(e.top, u)
      const yb = evalCurve1D(e.bot, u)
      const arch = 4 * u * (1 - u)
      const cornerSoft = Math.pow(Math.max(0, arch), 0.42)
      const uOuter = e.side < 0 ? 1 - u : u
      const zTop = sampleZ(x, yt)
      const zBot = sampleZ(x, yb)

      const steps = Math.max(1, Math.ceil((yt - yb) / 0.32))
      for (let j = 0; j <= steps; j++) {
        const v = j / steps
        const y = mix(yb, yt, v)
        const zBase = mix(zBot, zTop, v) - 1.7 + arch * 4 * v * (1 - v) * 2.2
        const gx = x - cx
        const gy = y - cy
        const rad = Math.hypot(gx / rx, gy / ry)
        const lidShadow = 1 - smooth(0.0, 6.2, yt - y)

        if (rad < 1.03) {
          const ang = Math.atan2(gy, gx)
          const facets = 0.5 + 0.5 * Math.cos(ang * 14.0 + Math.sin(ang * 6.0) * 0.6)
          const lowerGlow = clamp((-gy / ry + 0.30) / 1.15, 0, 1)
          const midBand = bell((rad - 0.62) / 0.24)
          const limbal = smooth(0.80, 0.99, rad)

          let col = mixRGB(EYE_PAL.irisTop, EYE_PAL.irisMid, smooth(0.15, 0.65, lowerGlow))
          col = mixRGB(col, EYE_PAL.irisBot, smooth(0.48, 0.95, lowerGlow) * (0.65 + 0.35 * midBand))
          col = mixRGB(col, EYE_PAL.pupilRing, 0.28 * facets * midBand * lowerGlow)
          col = mixRGB(col, EYE_PAL.limbal, limbal * 0.94)
          col = mixRGB(col, EYE_PAL.limbal, 0.42 * smooth(0.28, 0.72, lidShadow))

          const pRad = Math.hypot(gx / (rx * 0.36), gy / (ry * 0.38))
          const isPupil = 1 - smooth(0.76, 1.0, pRad)
          const innerHalo = bell((pRad - 1.12) / 0.22) * lowerGlow
          col = mixRGB(col, EYE_PAL.pupilRing, clamp(0.48 * innerHalo, 0, 0.56))

          const sp1 = 1 - smooth(0.72, 1.0, Math.hypot((gx + rx * 0.36) / (rx * 0.25), (gy - ry * 0.34) / (ry * 0.22)))
          const sp2 = 1 - smooth(0.68, 1.0, Math.hypot((gx - rx * 0.34) / (rx * 0.14), (gy + ry * 0.30) / (ry * 0.13)))
          const sp3 = 1 - smooth(0.62, 1.0, Math.hypot((gx - rx * 0.38) / (rx * 0.08), (gy - ry * 0.14) / (ry * 0.08)))
          const spec = clamp(sp1 + sp2 + sp3, 0, 1)

          if (spec > 0.45) put(x, y, zBase + 0.20, 255, 255, 255, 0.34, 'brilho')
          else if (isPupil > 0.45) {
            const pCol = mixRGB(EYE_PAL.pupil, EYE_PAL.limbal, 0.25 * (1 - smooth(0.2, 0.8, gy / (ry * 0.38) + 0.5)))
            put(x, y, zBase + 0.10, pCol[0], pCol[1], pCol[2], 0.34, 'pupila')
          } else put(x, y, zBase + 0.06, col[0], col[1], col[2], 0.35, 'olhos')
        } else {
          let col = mixRGB(EYE_PAL.sclera, EYE_PAL.scleraSh, smooth(0.24, 0.65, lidShadow) * 0.90)
          const innerCorner = e.side < 0 ? u : 1 - u
          col = mixRGB(col, EYE_PAL.tearDuct, smooth(0.84, 1.0, innerCorner) * 0.72)
          put(x, y, zBase, col[0], col[1], col[2], 0.36, 'sclera')
        }
      }

      // Aba móvel da pálpebra superior (pele + rubor limpo, sem linha inferior dupla!)
      const flapSteps = Math.max(1, Math.ceil((yt - yb + 3.2) / 0.36))
      for (let j = 0; j <= flapSteps; j++) {
        const v = j / flapSteps
        const y = mix(yb - 1.6, yt + 1.6, v)
        const z = mix(zBot, zTop, v) - 0.14 + arch * 4 * v * (1 - v) * 2.2
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.blush, 0.14 * (1 - v * 0.5))
        put(x, y, z, col[0], col[1], col[2], 0.40, lidPart)
      }

      // Delineado superior + vinco discreto + linha inferior sutil
      for (const up of [true, false]) {
        const edge = up ? yt : yb
        const dir = up ? 1 : -1
        const nk = up ? 28 : 14
        for (let k = 0; k <= nk; k++) {
          const t = k / nk
          const dist = t * (up ? 8.8 : 4.5)
          const y = edge + dir * dist
          const lift = (1 - t) * (up ? 1.85 : 0.70) * arch
          const zSkin = sampleZ(x, y) + lift + 0.16 * cornerSoft
          const col = evalFaceSkin(x, y, Math.abs(x) / 84.0, up ? 0.14 : -0.08)

          if (up) {
            const thick = 2.7 + 2.2 * uOuter * smooth(0.24, 0.90, uOuter)
            const lashBand = (1 - smooth(thick * 0.68, thick, dist)) * Math.pow(Math.max(0, arch), 0.22)
            const crease = bell((dist - 5.0) / 0.56) * Math.pow(Math.max(0, arch), 0.65)
            if (lashBand > 0.20) {
              const lc = mixRGB(LASH_PAL.soft, LASH_PAL.base, clamp(lashBand * 1.25, 0, 1))
              put(x, y, zSkin + 0.38, lc[0], lc[1], lc[2], 0.33, lashPart)
            } else if (crease > 0.34) {
              const cc = mixRGB(col, LASH_PAL.crease, 0.34 * crease)
              put(x, y, zSkin + 0.06, cc[0], cc[1], cc[2], 0.42, 'pele')
            } else {
              put(x, y, zSkin, col[0], col[1], col[2], 0.44, 'pele')
            }
          } else {
            const lowerLine = (1 - smooth(0.35, 1.7, dist)) * (0.18 + 0.68 * smooth(0.35, 0.88, uOuter)) * Math.pow(Math.max(0, arch), 0.35)
            if (lowerLine > 0.25) {
              const lc = mixRGB(col, LASH_PAL.soft, clamp(lowerLine * 0.95, 0, 0.92))
              put(x, y, zSkin + 0.12, lc[0], lc[1], lc[2], 0.38, 'pele')
            } else put(x, y, zSkin, col[0], col[1], col[2], 0.44, 'pele')
          }
        }
      }
    }

    // Delineado gatinho proporcional + 3 cílios externos simétricos
    const uTip = e.side < 0 ? 0.02 : 0.98
    const tx0 = mix(e.x0, e.x1, uTip)
    const ty0 = evalCurve1D(e.top, uTip) + 0.6
    const tz0 = sampleZ(tx0, ty0) + 1.4
    for (let t = 0; t <= 1; t += 0.065) {
      const wWing = (1 - t) * 1.9
      for (let dw = -wWing; dw <= wWing; dw += 0.36) {
        put(tx0 + e.side * (5.2 * t), ty0 + 2.3 * t * t + 1.1 * t + dw * 0.45, tz0 - 0.6 * t,
          LASH_PAL.base[0], LASH_PAL.base[1], LASH_PAL.base[2], 0.30, lashPart)
      }
    }
    for (let f = 0; f < 3; f++) {
      const k = f / 2
      const u = e.side < 0 ? 0.08 + 0.14 * k : 0.92 - 0.14 * k
      const x0 = mix(e.x0, e.x1, u)
      const y0 = evalCurve1D(e.top, u) + 0.9
      const z0 = sampleZ(x0, y0) + 1.4
      const len = 3.8 - 1.0 * k
      for (let t = 0; t <= 1; t += 0.09) {
        put(x0 + e.side * len * t * (0.92 - 0.25 * k), y0 + len * t * (0.55 + 0.38 * t), z0 + 0.15 * t,
          LASH_PAL.base[0], LASH_PAL.base[1], LASH_PAL.base[2], 0.30, lashPart)
      }
    }
  }

  // 7. Boca limpa e expressiva (fechada serena em neutra, dentes e língua limpos sem pontinhos nos cantos em Falar!)
  {
    const pitch = 0.34
    const lipHalfW = RIG_META.lipHalfW
    const mouthY = RIG_META.mouthY

    for (let x = -14.2; x <= 14.2; x += 0.34) {
      const ux = Math.abs(x) / 14.2
      const archUp = 6.2 * Math.pow(Math.max(0, 1 - ux * ux), 0.72)
      const archDn = 9.0 * Math.pow(Math.max(0, 1 - ux * ux), 0.72)
      for (let dyM = -archDn; dyM <= archUp; dyM += 0.34) {
        const y = mouthY + dyM
        let zC = sampleZ(x, mouthY) - 6.0 - ux * ux * 2.6
        let col = MOUTH_PAL.dark
        if (dyM > -2.0 && dyM < 2.5 && Math.abs(x) < 10.2) {
          col = MOUTH_PAL.teeth; zC += 0.55
        } else if (dyM < -3.6 && Math.abs(x) < 9.4) {
          const tg = smooth(-3.6, -6.0, dyM) * (1 - smooth(0.45, 1.0, Math.abs(x) / 9.4))
          col = mixRGB(MOUTH_PAL.dark, MOUTH_PAL.tongue, 0.85 * tg)
        } else if (dyM > 2.2) col = mixRGB(MOUTH_PAL.dark, MOUTH_PAL.deep, 0.45)
        put(x, y, zC, col[0], col[1], col[2], 0.48, 'boca')
      }
    }

    for (let x = -lipHalfW; x <= lipHalfW; x += pitch) {
      const a = Math.abs(x)
      const u = a / lipHalfW
      const span = Math.pow(Math.max(0, 1 - u * u), 0.78)
      const line = evalMouthSeamY(a)

      const upH = (2.0 + 0.65 * bell(a / 5.2)) * span
      for (let dyM = 0.0; dyM <= upH; dyM += pitch * 0.82) {
        const v = dyM / Math.max(0.2, upH)
        const y = line + dyM
        const zS = sampleZ(x, y) + 0.96
        const col = mixRGB(LIP_PAL.line, LIP_PAL.tint, 0.52 * smooth(0.28, 1.0, v))
        put(x, y, zS, col[0], col[1], col[2], pitch, 'labios')
      }

      const loH = 4.9 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.9)), 0.75)
      for (let dyM = 0.04; dyM <= loH; dyM += pitch * 0.82) {
        const v = dyM / Math.max(0.2, loH)
        const y = line - dyM
        const zS = sampleZ(x, y) + 0.98 + 0.62 * Math.sin(v * Math.PI * 0.9) * span
        const skinUnder = evalFaceSkin(x, y, 0.06, -0.06)
        const edgeLine = (1 - smooth(0.0, 0.36, v)) * (0.55 + 0.45 * span)
        let col = mixRGB(skinUnder, LIP_PAL.tint, 0.68 * span * (1 - smooth(0.55, 1.0, v)))
        col = mixRGB(col, LIP_PAL.gloss, 0.34 * bell((v - 0.42) / 0.24) * (1 - smooth(0.0, 0.58, u)))
        col = mixRGB(col, LIP_PAL.line, clamp(0.92 * edgeLine, 0, 0.96))
        put(x, y, zS, col[0], col[1], col[2], pitch, 'labios')
      }
    }
  }

  // 8. Orelhas 3D completas (hélice, anti-hélice, concha funda e casca traseira arredondada!)
  {
    const ep = 0.68
    for (const sgn of [-1, 1]) {
      const baseY = Y0 + 76.0
      const baseZ = -23.0
      const earH = 26.8
      for (let v = 0.0; v <= 1.0; v += 0.009) {
        const ang = mix(-Math.PI * 0.5, Math.PI * 0.5, v)
        const cy = baseY + Math.sin(ang) * earH
        const roundEnv = Math.pow(Math.max(0, Math.cos(ang)), 0.70)
        const earW = 19.2 * (0.68 + 0.34 * smooth(0.18, 0.80, v)) * roundEnv
        if (earW < 1.6) continue

        const [hW] = lerpTable(HEAD_TABLE, clamp(cy - Y0, 14, 170))
        const rootX = sgn * (hW - 4.2)
        const outerX = sgn * (hW + 8.0 * roundEnv + 3.0 * smooth(0.28, 0.78, v) * roundEnv)
        const frontZ = baseZ + 8.0 * roundEnv
        const backZ = frontZ - earW

        const nodesF = []
        for (let i = 0; i <= 14; i++) {
          const u = i / 14
          const helix = 3.8 * bell((u - 0.86) / 0.13) * smooth(0.12, 0.38, v) * roundEnv
          const antiHelix = 1.9 * bell((u - 0.62) / 0.10) * bell((v - 0.58) / 0.24) * roundEnv
          const concha = -5.0 * bell((u - 0.38) / 0.20) * bell((v - 0.46) / 0.22) * roundEnv
          const x = mix(rootX, outerX, Math.pow(u, 0.68)) + sgn * (helix + antiHelix + concha * 0.55)
          const z = mix(frontZ, backZ, u) + 1.6 * Math.sin(u * Math.PI) * roundEnv + concha * 0.42
          nodesF.push([x, z])
        }
        tracePolyline(nodesF, ep, (x, z, u) => {
          const conchaAO = bell((u - 0.38) / 0.20) * bell((v - 0.46) / 0.22)
          const rimHi = bell((u - 0.86) / 0.12)
          let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, 0.14 + 0.24 * (1 - u))
          col = mixRGB(col, SKIN_PAL.light, 0.20 * rimHi)
          col = mixRGB(col, SKIN_PAL.blush, 0.22 * (1 - 0.3 * conchaAO))
          col = mixRGB(col, SKIN_PAL.deep, 0.44 * conchaAO)
          put(x, cy, z, col[0], col[1], col[2], ep, 'pele')
        })

        const nodesB = []
        for (let i = 0; i <= 10; i++) {
          const u = i / 10
          const thick = 3.8 * Math.sin(u * Math.PI) * roundEnv
          const x = mix(rootX, outerX, Math.pow(u, 0.72)) - sgn * thick * 0.35
          const z = mix(frontZ - 2.6 * roundEnv, backZ, u) - thick * 0.92
          nodesB.push([x, z])
        }
        tracePolyline(nodesB, ep, (x, z, u) => {
          const col = mixRGB(SKIN_PAL.shade, SKIN_PAL.deep, 0.18 + 0.18 * (1 - u))
          put(x, cy, z, col[0], col[1], col[2], ep, 'pele')
        })
      }
    }
  }
}
