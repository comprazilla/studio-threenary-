// Estudo procedural 3D de rosto feminino ANIME estilo VRoid / Genshin Impact / Sora
// ZERO imagem de referência, ZERO primitivas, ZERO anéis 2*PI + sin/cos, ZERO UV-sphere, ZERO reuso de 1650v.
// Silhueta coração-V delicada, crânio redondo amplo, olhos grandes multifacetados em camadas
// ('sclera', 'olhos' recolorível, 'brilho' branco puro, 'palpebra' com wink independente, 'cilios' espessos),
// nariz pequenino anime, sobrancelhas finas, boca limpa e busto com pescoço esguio e nuca contínua.
import {
  SKIN, LIPS, MOUTH, BROW, LASH, EYE,
  bell, clamp, fade, interpolate, mix, mixRGB, sample1D, smooth, stroke2D,
} from './paleta-anime.mjs'
import { FACE_META } from './anatomia-anime.mjs'

// 1. Seções horizontais Loomis + Maxilar definido (Y = 0 queixo facetado -> Y = +169 crânio redondo proporcional!)
// [y, halfW, zFront, zCorner, zSide, zParietal, zBack]
const HEAD_SECTIONS = [
  [  0.0,   5.4,  52.2,  51.0,  47.2,  43.8,  41.6], // mento anime delicado (pequeno plano frontal limpo)
  [  6.0,  16.8,  55.6,  52.4,  33.0,  18.5,  10.5], // transição mento -> corpo da mandíbula
  [ 14.0,  31.6,  57.8,  53.6,  14.0,  -3.0, -14.5], // corpo da mandíbula firme e enxuto
  [ 24.0,  46.0,  59.0,  54.0,  -0.5, -15.0, -26.5], // curva até o ângulo goníaco
  [ 34.0,  56.5,  59.8,  54.0, -12.5, -29.0, -40.5], // ângulo do maxilar (quina limpa abaixo da orelha)
  [ 46.0,  63.4,  60.2,  54.2, -14.8, -37.0, -52.5], // ramo ascendente da mandíbula + leve cavidade subzigomática
  [ 60.0,  68.0,  60.2,  54.4, -14.8, -44.5, -65.5], // arco zigomático / maçã do rosto
  [ 78.0,  70.4,  60.6,  54.0, -15.0, -52.5, -75.0], // nível orbital — laterais Loomis achatadas
  [ 96.0,  71.2,  61.2,  53.6, -15.2, -57.5, -79.2], // arco superciliar / têmpora plana Loomis
  [114.0,  69.6,  59.0,  50.8, -14.8, -57.8, -78.8], // testa proporcional (sem excesso vertical!)
  [132.0,  63.8,  51.8,  43.6, -14.0, -52.5, -72.0], // curva parietal arredondada
  [148.0,  52.8,  39.2,  31.8, -13.0, -43.0, -59.5], // cúpula craniana
  [160.0,  36.8,  23.2,  17.5, -12.0, -31.5, -43.5], // topo suave
  [166.2,  18.5,   6.8,   3.5, -11.4, -20.0, -27.5],
  [168.8,   4.5,  -7.5,  -8.8, -11.2, -13.2, -15.5],
]

// Perfil sagital central anime (testa curva suave -> ponte delicada -> narizinho arrebitado sem bico -> lábios com volume -> mento)
const PROFILE_MID = [
  [  0.0, 52.2],
  [  6.0, 55.6],
  [ 14.0, 57.0], // leve covinha mentolabial
  [ 21.5, 58.6],
  [ 24.8, 60.4], // volume suave do lábio inferior
  [ 28.5, 58.8], // linha fechada dos lábios
  [ 32.0, 60.6], // volume suave do lábio superior
  [ 39.5, 59.4], // filtro labial delicado
  [ 45.2, 60.2], // base do nariz
  [ 50.6, 66.8], // pontinha delicada e arredondada estilo Sora / Genshin (sem bico!)
  [ 55.8, 63.4], // dorso nasal suave
  [ 64.0, 59.6], // raiz do nariz / glabela
  [ 75.0, 60.2],
  [ 89.0, 61.2],
  [104.0, 60.6], // curva contínua da testa
  [120.0, 56.8],
  [132.0, 51.8],
]

// 2. Pescoço esguio com curvatura cervical natural encaixado sob o maxilar (sem corte horizontal duro!)
// [y, halfW, zFront, zSide, zBack]
const BUST_SECTIONS = [
  [-58.0, 106.0,  13.5, -23.0, -58.0],
  [-46.0,  83.0,  10.8, -23.0, -54.0],
  [-34.0,  52.0,   7.2, -23.0, -50.0],
  [-20.0,  31.5,   4.5, -23.5, -47.5],
  [ -4.0,  29.5,   6.0, -23.5, -47.0],
  [ 14.0,  31.0,   8.2, -23.5, -48.5],
  [ 32.0,  36.5,  10.2, -23.0, -52.0],
  [ 50.0,  45.5,   9.5, -22.5, -58.0],
  [ 66.0,  53.0,   7.5, -22.0, -64.5],
]

// Olhos anime proporcionais à estrutura Loomis (~22% da largura da cabeça, folga limpa nas têmporas!)
const LEFT_TOP_Y = [72.6, 77.6, 79.6, 79.4, 77.2, 73.2, 68.2]
const LEFT_BOT_Y = [64.2, 61.2, 60.0, 59.8, 60.6, 62.2, 65.2]
const EYE_DEFS = [
  {
    name: 'left', side: -1,
    x0: -45.6, x1: -15.6,
    top: LEFT_TOP_Y,
    bot: LEFT_BOT_Y,
    iris: [-30.6, 70.6, 9.4, 10.6],
  },
  {
    name: 'right', side: 1,
    x0: 15.6, x1: 45.6,
    top: [...LEFT_TOP_Y].reverse(),
    bot: [...LEFT_BOT_Y].reverse(),
    iris: [30.6, 70.6, 9.4, 10.6],
  },
]

function eyeMask(x, y) {
  let m = 0
  for (const e of EYE_DEFS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.18 || u > 1.18) continue
    const uc = clamp(u, 0, 1)
    const yt = sample1D(e.top, uc)
    const yb = sample1D(e.bot, uc)
    const inX = fade((x - (e.x0 - 2.8)) / 2.8) * fade(((e.x1 + 2.8) - x) / 2.8)
    const inY = fade((y - (yb - 2.8)) / 2.8) * fade(((yt + 2.8) - y) / 2.8)
    m = Math.max(m, inX * inY)
  }
  return m
}

function insideEyeAperture(x, y) {
  for (const e of EYE_DEFS) {
    if (x <= e.x0 || x >= e.x1) continue
    const u = (x - e.x0) / (e.x1 - e.x0)
    const yt = sample1D(e.top, u)
    const yb = sample1D(e.bot, u)
    if (y < yt - 0.12 && y > yb + 0.12) return true
  }
  return false
}

// Sobrancelhas finas, proporcionais e suavemente arqueadas logo acima dos olhos
function browCurveY(ax) {
  const u = clamp((ax - 16.5) / 32.0, 0, 1)
  return 89.2 + 4.0 * Math.sin(u * Math.PI * 0.80) - 2.0 * Math.pow(smooth(0.68, 1.0, u), 1.3)
}

function mouthLineY(ax) {
  const u = clamp(ax / FACE_META.lipHalfW, 0, 1)
  return FACE_META.mouthY + 1.15 * Math.pow(u, 1.8)
}

// Pele anime com leitura clara dos PLANOS DE LOOMIS (plano frontal luminoso vs plano lateral achatado + linha do maxilar!)
function skinTone(x, y, sideRatio, ny = 0.0) {
  const ax = Math.abs(x)
  const frontMask = 1 - smooth(0.42, 0.72, sideRatio)

  // Quebra cel sutil entre PLANO FRONTAL e PLANO LATERAL LOOMIS (dissolve suavemente no topo do crânio -> zero cunha em Cima!)
  const crownFade = 1 - smooth(128.0, 158.0, y)
  const loomisTurn = smooth(0.28, 0.46, sideRatio) * crownFade
  const celSide = smooth(0.32, 0.80, sideRatio) * crownFade
  let col = mixRGB(SKIN.base, SKIN.shade, clamp(0.36 * loomisTurn + 0.48 * celSide + 0.22 * (1 - crownFade), 0, 0.84))

  // Luz suave limpa no plano frontal (testa, maçã zigomática, ponta do nariz, mento e quina superior do maxilar)
  const foreheadHi = bell(Math.hypot(ax / 28.0, (y - 120.0) / 22.0)) * frontMask
  const cheekPlaneHi = bell(Math.hypot((ax - 32.0) / 14.0, (y - 54.0) / 9.5)) * frontMask
  const tipHi = bell(Math.hypot(ax / 3.8, (y - 51.8) / 3.2)) * frontMask
  const chinHi = bell(Math.hypot(ax / 10.0, (y - 7.5) / 5.5)) * frontMask
  const jawEdgeY = Math.min(34.0, ax * 0.62)
  const jawHighlight = bell((y - (jawEdgeY + 2.8)) / 2.2) * smooth(12.0, 48.0, ax) * frontMask * 0.24
  const crownHi = smooth(118.0, 166.0, y) * 0.22 + Math.max(0, ny) * 0.14
  col = mixRGB(col, SKIN.light, clamp(0.28 * foreheadHi + 0.24 * cheekPlaneHi + 0.48 * tipHi + 0.28 * chinHi + jawHighlight + 0.18 * crownHi, 0, 0.62))

  // Rubor rosado anime charmoso (bochechas amplas abaixo dos olhos + toque na pontinha do nariz)
  const cheekBlush = bell(Math.hypot((ax - 34.0) / 19.0, (y - 46.5) / 10.5)) * frontMask
  const noseBlush = bell(Math.hypot(ax / 9.5, (y - 50.0) / 5.2)) * frontMask
  const earBlush = (1 - frontMask) * bell((y - 68.0) / 14.0) * 0.12
  col = mixRGB(col, SKIN.blush, clamp(0.46 * cheekBlush + 0.26 * noseBlush + earBlush, 0, 0.52))

  // Oclusão nítida sob o nariz + leve sombra cel sob o ângulo do maxilar
  const underNose = bell(Math.hypot(ax / 6.5, (y - 46.2) / 2.2)) * frontMask
  const subJawShade = (1 - smooth(jawEdgeY - 3.0, jawEdgeY + 0.8, y)) * smooth(6.0, 56.0, ax) * 0.22
  col = mixRGB(col, SKIN.deep, clamp(0.24 * underNose + subJawShade, 0, 0.32))

  // Fecha lateral/nuca no mesmo tom quente limpo da base do pescoço
  col = mixRGB(col, SKIN.shade, clamp(0.24 * smooth(0.55, 1.0, sideRatio), 0, 0.30))
  return col
}

// 1. PESCOÇO ESGUIO + OMBROS DELICADOS ANIME
function paintAnimeBust(put) {
  const pitch = 0.72
  const yBot = -58.0
  const yTop = 66.0

  // Fechamento limpo na base (sem furos vistos de baixo)
  {
    const [hw0, zf0, , zb0] = interpolate(BUST_SECTIONS, yBot)
    const zMid0 = (zf0 + zb0) * 0.5
    const rzF0 = zf0 - zMid0
    const rzB0 = zMid0 - zb0
    const cp = 0.80
    for (let x = -hw0 + 0.2; x <= hw0 - 0.2; x += cp) {
      const nx = x / Math.max(1, hw0)
      if (Math.abs(nx) >= 1) continue
      const edge = Math.pow(Math.max(0, 1 - nx * nx), 0.5)
      for (let z = zMid0 - rzB0 * edge; z <= zMid0 + rzF0 * edge; z += cp) {
        const col = mixRGB(SKIN.shade, SKIN.deep, 0.30)
        put(x, yBot - 0.4, z, col[0], col[1], col[2], cp, 'pele')
      }
    }
  }

  for (let y = yBot; y <= yTop; y += 0.62) {
    const [halfW, zFront, zSide, zBack] = interpolate(BUST_SECTIONS, y)
    const clavMask = bell((y + 45.0) / 5.5)

    for (const sgn of [-1, 1]) {
      const nodes = [
        [0, zFront],
        [0.34 * halfW, mix(zFront, zSide, 0.18)],
        [0.68 * halfW, mix(zFront, zSide, 0.50)],
        [0.92 * halfW, mix(zFront, zSide, 0.84)],
        [halfW, zSide],
        [0.86 * halfW, mix(zSide, zBack, 0.44)],
        [0.52 * halfW, mix(zSide, zBack, 0.82)],
        [0, zBack],
      ]
      stroke2D(nodes, pitch, (a, zRaw, u) => {
        const x = sgn * a
        let z = zRaw
        const front = 1 - fade((u - 0.38) / 0.26)
        if (front > 0) {
          const hollow = -2.2 * bell(Math.hypot(a / 8.5, (y + 42.0) / 7.0))
          const clavicle = 2.4 * bell((y + 46.5 - 0.05 * a) / 3.8) * smooth(9.0, 22.0, a) * (1 - smooth(64.0, 90.0, a)) * clavMask
          z += front * (hollow + clavicle)
        }

        // Sombra cel nítida clássica de anime sob o queixo!
        const chinDropShadow = front * smooth(-22.0, 6.0, y) * (1 - smooth(32.0, 52.0, a))
        const clavDip = front * bell((y + 41.0 - 0.05 * a) / 4.0) * smooth(12.0, 30.0, a) * (1 - smooth(64.0, 88.0, a)) * 0.20
        const napeMatch = smooth(0.50, 0.88, u)
        let col = mixRGB(SKIN.base, SKIN.shade, clamp(0.72 * (1 - front) + 0.28 * napeMatch, 0, 0.96))
        col = mixRGB(col, SKIN.deep, clamp(0.46 * chinDropShadow + clavDip, 0, 0.52))
        col = mixRGB(col, SKIN.light, clamp(0.28 * front * bell((y + 47.0 - 0.05 * a) / 2.6) * smooth(12.0, 28.0, a) * (1 - smooth(62.0, 88.0, a)), 0, 0.34))
        put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
      })
    }
  }
}

// 2. CRÂNIO REDONDO & ROSTO V-CORAÇÃO ANIME
function paintAnimeHead(put, recordFace) {
  // Fechamento superior parabólico suave colado no topo real do crânio (Y = 167.0..169.1 -> zero calombo nem anel!)
  {
    const capY = 167.0
    const [hwC, zfC, , , , zbC] = interpolate(HEAD_SECTIONS, capY)
    const zMidC = (zfC + zbC) * 0.5
    const rzC = Math.max(2.0, (zfC - zbC) * 0.5)
    const sc = 0.36
    for (let x = -hwC; x <= hwC; x += sc) {
      const nx = x / Math.max(1, hwC)
      if (Math.abs(nx) >= 1) continue
      for (let dz = -rzC; dz <= rzC; dz += sc) {
        const nz = dz / Math.max(1, rzC)
        const r2 = nx * nx + nz * nz
        if (r2 > 1) continue
        const yDome = capY + (169.1 - capY) * (1 - r2)
        const col = skinTone(x, yDome, 0.48, 0.56)
        put(x, yDome, zMidC + dz, col[0], col[1], col[2], 0.44, 'pele')
      }
    }
  }

  // Plano submentoniano suave e contínuo (liga a mandíbula ao pescoço sem degraus nem mancha clara!)
  {
    const pitchSub = 0.42
    for (let x = -56.0; x <= 56.0; x += pitchSub) {
      const ax = Math.abs(x)
      const jawT = smooth(0.0, 56.0, ax)
      const jawY = 0.8 + 32.6 * Math.pow(jawT, 1.08)
      const [hwJ, zfJ, zcJ, zsJ] = interpolate(HEAD_SECTIONS, jawY)
      if (ax > hwJ + 0.3) continue
      const uApprox = clamp(ax / Math.max(1, hwJ), 0, 1)
      const cornerZ = mix(zfJ, zcJ, 0.90)
      const zOuter = uApprox < 0.64
        ? mix(zfJ, cornerZ, Math.pow(uApprox / 0.64, 1.08))
        : mix(cornerZ, zsJ, (uApprox - 0.64) / 0.36)
      const [hwN, zfN, zsN] = interpolate(BUST_SECTIONS, Math.max(-4.0, jawY - 1.5))
      const tN = clamp(ax / Math.max(1, hwN), 0, 1)
      const zNeck = mix(zfN, zsN, Math.pow(tN, 0.92)) - 1.4
      const spanZ = zOuter - zNeck
      if (spanZ < 0.4) continue
      const nSteps = Math.max(6, Math.ceil(spanZ / 0.38))
      for (let i = 0; i <= nSteps; i++) {
        const t = i / nSteps
        const z = mix(zNeck, zOuter, t)
        const sCurve = 1 - Math.sin(t * Math.PI * 0.5)
        const yFloor = jawY + 3.4 * sCurve
        const col = mixRGB(SKIN.deep, SKIN.shade, 0.34 + 0.48 * smooth(0.08, 0.95, t))
        put(x, yFloor, z, col[0], col[1], col[2], pitchSub, 'pele')
      }
    }
  }

  let y = 0.4
  while (y <= 167.8) {
    const inFace = y >= 10.0 && y <= 112.0
    const isTop = y > 142.0
    const isChin = y < 10.0
    const pitch = inFace ? 0.50 : isTop || isChin ? 0.48 : 0.60

    const [w, zf, zc, zs, zp, zb] = interpolate(HEAD_SECTIONS, y)
    const targetMid = y <= 132.0 ? interpolate(PROFILE_MID, clamp(y, 0, 132))[0] : zf
    const corrMid = targetMid - zf
    const midWidth = 5.4 + 5.8 * smooth(62.0, 92.0, y) + 5.2 * (1 - smooth(36.0, 48.0, y))

    // Grau de achatamento Loomis na lateral (têmpora -> orelha -> ramo vertical da mandíbula)
    const loomisMask = smooth(32.0, 56.0, y) * (1 - smooth(112.0, 144.0, y))

    for (const sgn of [-1, 1]) {
      // 9-pontos com quina clara de Plano Frontal -> Plano Lateral Loomis (zero salsicha redonda!)
      const cornerZ = mix(zf, zc, 0.90)
      const sideFrontZ = mix(zc, zs, 0.58)
      const nodes = [
        [0.00 * w, zf],
        [0.34 * w, mix(zf, cornerZ, 0.30)],        // plano frontal mais liso e plano
        [0.64 * w, cornerZ],                        // QUINA FRONTAL LOOMIS (têmpora / zigomático / maxilar!)
        [0.84 * w, mix(cornerZ, sideFrontZ, 0.65)], // curva enxuta virando para o lado
        [0.95 * w, mix(sideFrontZ, zs, 0.72)],      // face lateral achatada Loomis
        [1.00 * w, zs],                             // parede da têmpora / ramo mandibular
        [0.92 * w, mix(zs, zp, 0.62)],              // curva posterior lateral
        [0.56 * w, mix(zp, zb, 0.70)],              // occipital cheio
        [0.00 * w, zb],
      ]

      stroke2D(nodes, pitch, (a, z, u) => {
        // Recorte lateral plano Loomis: corta o bojo lateral excessivo na elipse da têmpora!
        let aLoomis = a
        if (loomisMask > 0.01 && u > 0.32 && u < 0.78) {
          const dEll = Math.hypot((y - 84.0) / 54.0, (z - (-18.0)) / 52.0)
          const flatCut = Math.max(0, 1 - dEll * dEll)
          aLoomis -= 4.2 * flatCut * loomisMask * bell((u - 0.52) / 0.16)
        }
        const x = sgn * aLoomis
        const geoFront = 1 - fade((u - 0.34) / 0.15)

        let dz = 0
        if (geoFront > 0) {
          const noseTip = corrMid * bell(aLoomis / midWidth) * fade((128.0 - y) / 14.0)
          const dxEye = sgn < 0 ? Math.abs(x + 31.0) : Math.abs(x - 31.0)
          const orbitMacro = -3.8 * bell(dxEye / 16.0) * bell((y - 70.6) / 11.5)
          // Quina do arco zigomático + cavidade sutil subzigomática -> leitura instantânea de Loomis!
          const zygoma = 3.2 * bell((aLoomis - 42.0) / 12.0) * bell((y - 56.0) / 9.5)
          const subZygomaHollow = -1.8 * bell((aLoomis - 48.0) / 9.5) * bell((y - 40.0) / 8.5)
          const browPlane = 1.6 * bell((aLoomis - 32.0) / 18.0) * bell((y - 98.0) / 5.5)
          const chinPlane = 1.4 * bell(aLoomis / 9.0) * bell((y - 5.5) / 4.5)
          dz = geoFront * (noseTip + orbitMacro + zygoma + subZygomaHollow + browPlane + chinPlane)
        }

        const zPreSocket = z + dz
        if (geoFront > 0.22 && y >= 4.0 && y <= 122.0) recordFace(x, y, zPreSocket)

        if (geoFront > 0.5) {
          if (insideEyeAperture(x, y)) return
          const ax = Math.abs(x)
          const inMouth = ax < 14.5 && Math.abs(y - FACE_META.mouthY) < 4.2 * Math.pow(Math.max(0, 1 - (ax / 14.5) ** 2), 0.72)
          if (inMouth) return
        }

        const socket = eyeMask(x, y) * geoFront
        const zFinal = zPreSocket - 6.0 * socket
        const sideRatio = clamp((u - 0.08) / 0.56, 0, 1)
        // Transição vertical contínua em ny -> zero faixa horizontal atrás da cabeça (Clay costas)!
        const nySmooth = mix(-0.32, 0.56, smooth(2.0, 166.0, y))
        const col = skinTone(x, y, sideRatio, nySmooth)
        put(x, y, zFinal, col[0], col[1], col[2], pitch, 'pele')
      })
    }

    if (isTop) y += Math.max(0.26, 0.50 * Math.sqrt(clamp((168.4 - y) / 24.0, 0.06, 1)))
    else if (isChin) y += 0.42
    else if (inFace) y += 0.46
    else y += 0.54
  }
}

// 3. SOBRANCELHAS FINAS E ARQUEADAS ANIME (limpas e expressivas estilo Sora!)
function paintAnimeBrows(put, sampleZ) {
  const pitch = 0.24
  for (const sgn of [-1, 1]) {
    const na = 132
    const nv = 12
    for (let i = 0; i <= na; i++) {
      const u = i / na
      const a = mix(16.2, 48.8, u)
      const x = sgn * a
      const by = browCurveY(a)
      const taper = Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.55)
      const halfH = (1.42 * mix(1.0, 0.42, smooth(0.58, 1.0, u))) * taper + 0.16

      for (let j = 0; j <= nv; j++) {
        const v = (2 * j) / nv - 1
        const y = by + v * halfH
        const zBase = sampleZ(x, y)
        const mask = (1 - smooth(0.55, 1.0, Math.abs(v))) * smooth(0.0, 0.06, u) * (1 - smooth(0.94, 1.0, u))
        if (mask < 0.08) continue
        const col = mixRGB(BROW.light, BROW.base, smooth(-0.6, 0.4, -v) * 0.55 + 0.45 * mask)
        put(x, y, zBase + 1.05 + 0.35 * (1 - v * v), col[0], col[1], col[2], pitch, 'sobrancelhas')
      }
    }
  }
}

// 4. NARIZ PEQUENINO TRIANGULAR ANIME (brilho sutil na pontinha + micro-sombra limpa, zero narinas escuras!)
function paintAnimeNose(put, sampleZ) {
  const pitch = 0.26
  for (let y = 44.5; y <= 62.5; y += 0.26) {
    const maxA = mix(6.5, 4.0, smooth(48.0, 62.0, y))
    for (let x = -maxA; x <= maxA; x += 0.26) {
      const a = Math.abs(x)
      const env = (1 - smooth(maxA - 2.2, maxA, a)) * smooth(44.5, 47.0, y) * (1 - smooth(59.0, 62.5, y))
      if (env < 0.05) continue

      const zBase = sampleZ(x, y)
      const tipHi = bell(Math.hypot((x - 0.3) / 1.5, (y - 51.4) / 1.4))
      const underMark = bell(Math.hypot((x - 0.2) / 1.8, (y - 47.2) / 0.85))
      const sideDot = bell(Math.hypot((x - 2.2) / 1.1, (y - 48.2) / 2.6))

      let col = skinTone(x, y, 0.08, 0.14)
      col = mixRGB(col, SKIN.light, clamp(0.88 * tipHi * env, 0, 0.90))
      col = mixRGB(col, SKIN.crease, clamp((0.52 * underMark + 0.24 * sideDot) * env, 0, 0.56))
      put(x, y, zBase + 0.38 * env + 0.3 * tipHi, col[0], col[1], col[2], pitch, 'pele')
    }
  }
}

// 5. OLHOS GRANDES JOIA GENSHIN / SORA
// Camadas separadas: 'sclera' (branco + sombra lavanda), 'olhos' (íris joia recolorível!),
// 'pupila' (pupila escura nítida), 'brilho' (3 brilhos brancos puros!), 'palpebra' (piscar/wink!), 'cilios' (delineado!).
function paintAnimeEyes(put, sampleZ) {
  for (const e of EYE_DEFS) {
    const nu = 128
    const [cx, cy, rx, ry] = e.iris

    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const x = mix(e.x0, e.x1, u)
      const yt = sample1D(e.top, u)
      const yb = sample1D(e.bot, u)
      const arch = 4 * u * (1 - u)
      const cornerSoft = Math.pow(Math.max(0, arch), 0.42)
      const uOuter = e.side < 0 ? 1 - u : u
      const zTop = sampleZ(x, yt)
      const zBot = sampleZ(x, yb)

      // Esclera + Íris joia multifacetada + Pupila + Brilhos
      const steps = Math.max(1, Math.ceil((yt - yb) / 0.24))
      for (let j = 0; j <= steps; j++) {
        const v = j / steps
        const y = mix(yb, yt, v)
        const zBase = mix(zBot, zTop, v) - 1.55 + arch * 4 * v * (1 - v) * 2.0

        const gx = x - cx
        const gy = y - cy
        const rad = Math.hypot(gx / rx, gy / ry)
        const lidShadow = 1 - smooth(0.0, 5.4, yt - y) // sombra cel clássica da pálpebra superior!

        if (rad < 1.03) {
          // Íris joia em camadas (recolorível pelo seletor!)
          const ang = Math.atan2(gy, gx)
          const facets = 0.5 + 0.5 * Math.cos(ang * 14.0 + Math.sin(ang * 6.0) * 0.6)
          const lowerGlow = clamp((-gy / ry + 0.30) / 1.15, 0, 1)
          const midBand = bell((rad - 0.62) / 0.24)
          const limbal = smooth(0.80, 0.99, rad)

          // Gradiente rico âmbar-ouro Sora (topo âmbar escuro -> meio dourado -> crescente mel luminoso)
          let col = mixRGB(EYE.irisTop, EYE.irisMid, smooth(0.15, 0.65, lowerGlow))
          col = mixRGB(col, EYE.irisBot, smooth(0.48, 0.95, lowerGlow) * (0.65 + 0.35 * midBand))
          col = mixRGB(col, EYE.pupilRing, 0.28 * facets * midBand * lowerGlow)
          // Anel limbal escuro nítido em volta da íris
          col = mixRGB(col, EYE.limbal, limbal * 0.94)
          // Sombra cel nítida da pálpebra superior sobre a parte alta da íris
          col = mixRGB(col, EYE.limbal, 0.42 * smooth(0.28, 0.72, lidShadow))

          // Pupila oval escura no centro com halo dourado inferior
          const pRad = Math.hypot(gx / (rx * 0.36), gy / (ry * 0.38))
          const isPupil = 1 - smooth(0.76, 1.0, pRad)
          const innerHalo = bell((pRad - 1.12) / 0.22) * lowerGlow
          col = mixRGB(col, EYE.pupilRing, clamp(0.48 * innerHalo, 0, 0.56))

          // 3 Brilhos brancos puros estilo Genshin Impact!
          const sp1 = 1 - smooth(0.72, 1.0, Math.hypot((gx + rx * 0.36) / (rx * 0.25), (gy - ry * 0.34) / (ry * 0.22)))
          const sp2 = 1 - smooth(0.68, 1.0, Math.hypot((gx - rx * 0.34) / (rx * 0.14), (gy + ry * 0.30) / (ry * 0.13)))
          const sp3 = 1 - smooth(0.62, 1.0, Math.hypot((gx - rx * 0.38) / (rx * 0.08), (gy - ry * 0.14) / (ry * 0.08)))
          const spec = clamp(sp1 + sp2 + sp3, 0, 1)

          if (spec > 0.45) {
            put(x, y, zBase + 0.18, 255, 255, 255, 0.24, 'brilho')
          } else if (isPupil > 0.45) {
            const pCol = mixRGB(EYE.pupil, EYE.limbal, 0.25 * (1 - smooth(0.2, 0.8, gy / (ry * 0.38) + 0.5)))
            put(x, y, zBase + 0.08, pCol[0], pCol[1], pCol[2], 0.25, 'pupila')
          } else {
            put(x, y, zBase + 0.05, col[0], col[1], col[2], 0.26, 'olhos')
          }
        } else {
          // Esclera branca limpa com sombra cel lavanda da pálpebra superior e cantinho rosado
          let col = mixRGB(EYE.sclera, EYE.scleraSh, smooth(0.24, 0.65, lidShadow) * 0.90)
          const innerCorner = e.side < 0 ? u : 1 - u
          col = mixRGB(col, EYE.tearDuct, smooth(0.84, 1.0, innerCorner) * 0.72)
          put(x, y, zBase, col[0], col[1], col[2], 0.27, 'sclera')
        }
      }

      // Aba da pálpebra superior móvel ('palpebraL' / 'palpebraR') em pele limpa sem linha dupla abaixo dos cílios!
      const lidPart = e.side < 0 ? 'palpebraL' : 'palpebraR'
      const flapSteps = Math.max(1, Math.ceil((yt - yb + 2.8) / 0.26))
      for (let j = 0; j <= flapSteps; j++) {
        const v = j / flapSteps
        const y = mix(yb - 1.4, yt + 1.4, v)
        const z = mix(zBot, zTop, v) - 0.14 + arch * 4 * v * (1 - v) * 2.0
        let col = mixRGB(SKIN.base, SKIN.blush, 0.14 * (1 - v * 0.5))
        put(x, y, z, col[0], col[1], col[2], 0.30, lidPart)
      }

      // Delineado superior espesso aveludado estilo Sora/Genshin + dobra palpebral + linha inferior delicada
      for (const up of [true, false]) {
        const edge = up ? yt : yb
        const dir = up ? 1 : -1
        const depth = up ? zTop : zBot
        const nk = up ? 36 : 18
        for (let k = 0; k <= nk; k++) {
          const t = k / nk
          const dist = t * (up ? 8.2 : 4.2)
          const y = edge + dir * dist
          const lift = (1 - t) * (up ? 1.7 : 0.65) * arch
          const zSkin = sampleZ(x, y) + lift + 0.14 * cornerSoft

          let col = skinTone(x, y, Math.abs(x) / 69.0, up ? 0.14 : -0.08)
          if (up) {
            const thick = 2.4 + 2.0 * uOuter * smooth(0.24, 0.90, uOuter)
            const lashBand = (1 - smooth(thick * 0.68, thick, dist)) * Math.pow(Math.max(0, arch), 0.22)
            const crease = bell((dist - 4.4) / 0.50) * Math.pow(Math.max(0, arch), 0.65)
            if (lashBand > 0.20) {
              const lc = mixRGB(LASH.soft, LASH.base, clamp(lashBand * 1.25, 0, 1))
              put(x, y, zSkin + 0.34, lc[0], lc[1], lc[2], 0.25, e.side < 0 ? 'ciliosL' : 'ciliosR')
            } else if (crease > 0.34) {
              const cc = mixRGB(col, LASH.crease, 0.34 * crease)
              put(x, y, zSkin + 0.06, cc[0], cc[1], cc[2], 0.32, 'pele')
            } else {
              put(x, y, zSkin, col[0], col[1], col[2], 0.34, 'pele')
            }
          } else {
            const lowerLine = (1 - smooth(0.3, 1.5, dist)) * (0.18 + 0.68 * smooth(0.35, 0.88, uOuter)) * Math.pow(Math.max(0, arch), 0.35)
            if (lowerLine > 0.25) {
              const lc = mixRGB(col, LASH.soft, clamp(lowerLine * 0.95, 0, 0.92))
              put(x, y, zSkin + 0.12, lc[0], lc[1], lc[2], 0.30, 'pele')
            } else {
              put(x, y, zSkin, col[0], col[1], col[2], 0.34, 'pele')
            }
          }
        }
        if (cornerSoft > 0.12) {
          const rimCol = up ? LASH.base : SKIN.blush
          for (let k = 0; k <= 6; k++) {
            const z = depth + mix(-1.6 * cornerSoft, arch * (up ? 1.7 : 0.65), k / 6)
            put(x, edge + dir * 0.04, z, rimCol[0], rimCol[1], rimCol[2], 0.30, up ? (e.side < 0 ? 'ciliosL' : 'ciliosR') : 'pele')
          }
        }
      }
    }

    // Delineado gatinho proporcional + 3 cílios externos SIMÉTRICOS estilo Sora / Genshin!
    const lashLayer = e.side < 0 ? 'ciliosL' : 'ciliosR'
    const uTip = e.side < 0 ? 0.02 : 0.98
    const tx0 = mix(e.x0, e.x1, uTip)
    const ty0 = sample1D(e.top, uTip) + 0.5
    const tz0 = sampleZ(tx0, ty0) + 1.3
    for (let t = 0; t <= 1; t += 0.06) {
      const wWing = (1 - t) * 1.7
      for (let dw = -wWing; dw <= wWing; dw += 0.32) {
        put(
          tx0 + e.side * (4.6 * t),
          ty0 + 2.1 * t * t + 1.0 * t + dw * 0.45,
          tz0 - 0.6 * t,
          LASH.base[0], LASH.base[1], LASH.base[2],
          0.22, lashLayer
        )
      }
    }
    for (let f = 0; f < 3; f++) {
      const k = f / 2
      const u = e.side < 0 ? 0.08 + 0.14 * k : 0.92 - 0.14 * k
      const x0 = mix(e.x0, e.x1, u)
      const y0 = sample1D(e.top, u) + 0.8
      const z0 = sampleZ(x0, y0) + 1.3
      const len = 3.4 - 0.9 * k
      for (let t = 0; t <= 1; t += 0.08) {
        put(
          x0 + e.side * len * t * (0.92 - 0.25 * k),
          y0 + len * t * (0.55 + 0.38 * t),
          z0 + 0.15 * t,
          LASH.base[0], LASH.base[1], LASH.base[2],
          0.22, lashLayer
        )
      }
    }
  }
}

// 6. BOCA ANIME PEQUENA, LIMPA E EXPRESSIVA (traço delicado fechado -> boca coral fofa com dentes brancos!)
function paintAnimeMouth(put, sampleZ) {
  const pitch = 0.25
  const lipHalfW = FACE_META.lipHalfW
  const mouthY = FACE_META.mouthY

  // Fundo bucal coral-vinho + dentes brancos limpos mais altos e estreitos (ZERO pontinhos nos cantos em Falar!)
  for (let x = -12.4; x <= 12.4; x += 0.26) {
    const ux = Math.abs(x) / 12.4
    const archUp = 5.4 * Math.pow(Math.max(0, 1 - ux * ux), 0.72)
    const archDn = 7.8 * Math.pow(Math.max(0, 1 - ux * ux), 0.72)
    for (let dy = -archDn; dy <= archUp; dy += 0.26) {
      const y = mouthY + dy
      let zC = sampleZ(x, mouthY) - 5.3 - ux * ux * 2.4
      let col = MOUTH.dark
      if (dy > -1.8 && dy < 2.2 && Math.abs(x) < 8.8) {
        col = MOUTH.teeth
        zC += 0.50
      } else if (dy < -3.2 && Math.abs(x) < 8.2) {
        const tg = smooth(-3.2, -5.2, dy) * (1 - smooth(0.45, 1.0, Math.abs(x) / 8.2))
        col = mixRGB(MOUTH.dark, MOUTH.tongue, 0.85 * tg)
      } else if (dy > 2.0) {
        col = mixRGB(MOUTH.dark, MOUTH.deep, 0.45)
      }
      put(x, y, zC, col[0], col[1], col[2], 0.40, 'boca')
    }
  }

  // Lábio anime minimalista: traço gracioso rosado-café + leve rubor central no lábio inferior
  for (let x = -lipHalfW; x <= lipHalfW; x += pitch) {
    const a = Math.abs(x)
    const u = a / lipHalfW
    const span = Math.pow(Math.max(0, 1 - u * u), 0.78)
    const line = mouthLineY(a)

    // Fino traço labial superior (veda a fenda neutra em dy=0 sem partir ao sorrir!)
    const upH = (1.6 + 0.5 * bell(a / 4.5)) * span
    for (let dy = 0.0; dy <= upH; dy += pitch * 0.80) {
      const v = dy / Math.max(0.2, upH)
      const y = line + dy
      const zSurf = sampleZ(x, y) + 0.90
      const col = mixRGB(LIPS.line, LIPS.tint, 0.52 * smooth(0.28, 1.0, v))
      put(x, y, zSurf, col[0], col[1], col[2], pitch, 'labios')
    }

    // Lábio inferior anime bem sutil e suave (fecha a fenda sem risco branco!)
    const loH = 4.2 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.9)), 0.75)
    for (let dy = 0.04; dy <= loH; dy += pitch * 0.80) {
      const v = dy / Math.max(0.2, loH)
      const y = line - dy
      const zSurf = sampleZ(x, y) + 0.92 + 0.55 * Math.sin(v * Math.PI * 0.9) * span
      const skinUnder = skinTone(x, y, 0.06, -0.06)
      const edgeLine = (1 - smooth(0.0, 0.36, v)) * (0.55 + 0.45 * span)
      let col = mixRGB(skinUnder, LIPS.tint, 0.68 * span * (1 - smooth(0.55, 1.0, v)))
      col = mixRGB(col, LIPS.gloss, 0.34 * bell((v - 0.42) / 0.24) * (1 - smooth(0.0, 0.58, u)))
      col = mixRGB(col, LIPS.line, clamp(0.92 * edgeLine, 0, 0.96))
      put(x, y, zSurf, col[0], col[1], col[2], pitch, 'labios')
    }
  }
}

// 7. ORELHAS PEQUENAS E DELICADAS ANIME (limpas e arredondadas)
// 7. ORELHAS ANIME 3D COM VOLUME REAL (hélice curva, anti-hélice, concha funda e casca traseira limpa!)
function paintAnimeEars(put) {
  const pitch = 0.44
  for (const sgn of [-1, 1]) {
    const baseY = 63.0
    const baseZ = -20.5
    const earH = 23.0
    for (let v = 0.0; v <= 1.0; v += 0.0065) {
      const ang = mix(-Math.PI * 0.5, Math.PI * 0.5, v)
      const cy = baseY + Math.sin(ang) * earH
      const roundEnv = Math.pow(Math.max(0, Math.cos(ang)), 0.70)
      const earW = 16.5 * (0.68 + 0.34 * smooth(0.18, 0.80, v)) * roundEnv
      if (earW < 1.4) continue

      const [hW] = interpolate(HEAD_SECTIONS, clamp(cy, 12, 145))
      const rootX = sgn * (hW - 3.6)
      const outerX = sgn * (hW + 6.8 * roundEnv + 2.6 * smooth(0.28, 0.78, v) * roundEnv)
      const frontZ = baseZ + 6.8 * roundEnv
      const backZ = frontZ - earW

      // Face externa (hélice, anti-hélice e concha côncava nítida)
      const nodesF = []
      for (let i = 0; i <= 14; i++) {
        const u = i / 14
        const helix = 3.2 * bell((u - 0.86) / 0.13) * smooth(0.12, 0.38, v) * roundEnv
        const antiHelix = 1.6 * bell((u - 0.62) / 0.10) * bell((v - 0.58) / 0.24) * roundEnv
        const concha = -4.2 * bell((u - 0.38) / 0.20) * bell((v - 0.46) / 0.22) * roundEnv
        const x = mix(rootX, outerX, Math.pow(u, 0.68)) + sgn * (helix + antiHelix + concha * 0.55)
        const z = mix(frontZ, backZ, u) + 1.4 * Math.sin(u * Math.PI) * roundEnv + concha * 0.42
        nodesF.push([x, z])
      }
      stroke2D(nodesF, pitch, (x, z, u) => {
        const conchaAO = bell((u - 0.38) / 0.20) * bell((v - 0.46) / 0.22)
        const rimHi = bell((u - 0.86) / 0.12)
        let col = mixRGB(SKIN.base, SKIN.shade, 0.14 + 0.24 * (1 - u))
        col = mixRGB(col, SKIN.light, 0.20 * rimHi)
        col = mixRGB(col, SKIN.blush, 0.22 * (1 - 0.3 * conchaAO))
        col = mixRGB(col, SKIN.deep, 0.44 * conchaAO)
        put(x, cy, z, col[0], col[1], col[2], pitch, 'pele')
      })

      // Casca traseira arredondada da orelha (volume real visto de costas e perfil!)
      const nodesB = []
      for (let i = 0; i <= 10; i++) {
        const u = i / 10
        const thick = 3.2 * Math.sin(u * Math.PI) * roundEnv
        const x = mix(rootX, outerX, Math.pow(u, 0.72)) - sgn * thick * 0.35
        const z = mix(frontZ - 2.2 * roundEnv, backZ, u) - thick * 0.92
        nodesB.push([x, z])
      }
      stroke2D(nodesB, pitch, (x, z, u) => {
        const col = mixRGB(SKIN.shade, SKIN.deep, 0.18 + 0.18 * (1 - u))
        put(x, cy, z, col[0], col[1], col[2], pitch, 'pele')
      })
    }
  }
}

export function paintAnimeFace(put) {
  const gx0 = -80, gy0 = 6, gw = 160, gh = 120
  const zSum = new Float32Array(gw * gh)
  const zCnt = new Float32Array(gw * gh)
  const recordFace = (x, y, z) => {
    const ix = Math.round(x - gx0), iy = Math.round(y - gy0)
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
      return zCnt[k] > 0 ? zSum[k] / zCnt[k] : 58.0
    }
    return mix(mix(getZ(x0, y0), getZ(x0 + 1, y0), sx), mix(getZ(x0, y0 + 1), getZ(x0 + 1, y0 + 1), sx), sy)
  }

  paintAnimeBust(put)
  paintAnimeHead(put, recordFace)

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

  paintAnimeBrows(put, sampleZ)
  paintAnimeNose(put, sampleZ)
  paintAnimeEyes(put, sampleZ)
  paintAnimeMouth(put, sampleZ)
  paintAnimeEars(put)
}
