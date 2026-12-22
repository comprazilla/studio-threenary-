// Estudo procedural 3D de retrato/busto feminino (ZERO imagem de referência,
// ZERO primitivas, ZERO anéis 2*PI + sin/cos empilhados, ZERO UV-sphere, ZERO reuso de 1650v).
// Superfície contínua Catmull-Rom 7-pontos por seção horizontal -> silhueta oval-coração suave,
// dorso/ponta/asas nasais delicados, olhos amendoados luminosos com sombra da pálpebra superior,
// sobrancelhas fio-a-fio, lábios esculpidos e busto gracioso com pescoço e clavículas.
import {
  SKIN, LIPS, BROW, LASH, EYE, MOUTH,
  bell, clamp, fade, interpolate, mix, mixRGB, sample1D, smooth, stroke2D,
} from './paleta-rosto.mjs'
import { FACE_META } from './anatomia-rosto.mjs'

// 1. Seções anatômicas 7-pontos do crânio e rosto feminino (Y = 0 queixo -> Y = +194 topo do crânio)
// [y, halfW, zFront, zCheek, zSide, zParietal, zBack]
const HEAD_SECTIONS = [
  [  0.0,   1.5,  50.0,  49.0,  45.0,  42.0,  40.0], // ponta macia do mento
  [  4.5,  19.0,  57.5,  53.0,  40.0,  26.0,  18.0], // queixo oval delicado
  [ 14.0,  34.5,  60.5,  54.0,  30.0,   6.0,  -8.0], // mandíbula suave
  [ 26.0,  46.5,  61.2,  52.8,  18.0, -14.0, -32.0], // linha mandibular graciosa
  [ 40.0,  55.5,  61.8,  52.2,   8.0, -32.0, -52.5], // ângulo mandibular arredondado
  [ 56.0,  64.0,  62.0,  52.5,   2.0, -45.0, -64.5], // bochecha inferior macia / entrada suave na nuca
  [ 74.0,  70.2,  60.2,  52.5,  -1.5, -54.5, -75.0], // maçã do rosto / base occipital
  [ 90.0,  72.2,  59.0,  51.2,  -3.0, -60.5, -82.5], // nível orbital (olhos)
  [108.0,  72.5,  62.0,  52.6,  -3.5, -63.0, -85.5], // arco superciliar / occipital pleno
  [126.0,  71.5,  62.2,  51.8,  -4.0, -62.5, -85.2], // testa feminina arredondada
  [144.0,  67.2,  57.8,  47.5,  -5.0, -59.5, -81.0], // transição parietal alta e cheia
  [162.0,  58.5,  48.2,  38.5,  -6.5, -52.0, -71.5], // abóbada craniana bem redonda
  [176.0,  46.2,  34.2,  25.8,  -8.0, -41.5, -58.5], // curva superior suave do crânio
  [185.5,  32.5,  19.5,  12.8,  -9.5, -30.5, -43.5],
  [191.0,  16.5,   6.0,   1.5, -10.5, -21.5, -31.0],
  [193.5,   4.0,  -4.5,  -6.5, -11.0, -14.5, -17.5], // polo superior fechado e macio
]

// Perfil sagital central feminino (testa -> nasion suave -> ponte/ponta delicada -> lábios -> queixo)
const PROFILE_MID = [
  [  0.0, 50.0],
  [  4.5, 57.5],
  [ 10.5, 62.0], // queixo macio levemente projetado
  [ 18.5, 58.6], // sulco mentolabial delicado
  [ 26.5, 64.4], // lábio inferior cheio
  [ 36.5, 58.8], // fenda labial suave
  [ 42.5, 65.0], // lábio superior / arco do cupido
  [ 49.0, 61.2], // filtro labial
  [ 55.5, 64.8], // base nasal / columela
  [ 60.5, 73.2], // ponta do nariz feminina arrebitada
  [ 65.0, 72.0],
  [ 76.0, 65.4], // dorso nasal esguio
  [ 88.5, 59.4], // ponte alta
  [ 98.0, 57.6], // nasion suave
  [109.0, 62.0], // glabela / arco superciliar
  [126.0, 62.2], // testa luminosa
  [144.0, 57.8],
]

// 2. Pescoço esguio + trapézio gracioso + clavículas suaves (busto clássico, nuca 100% contínua!)
// [y, halfW, zFront, zSide, zBack]
const BUST_SECTIONS = [
  [-70.0, 114.0,  20.0, -24.0, -64.0], // base suave de busto / ombros
  [-58.0,  98.0,  18.5, -24.0, -60.0], // clavículas delicadas
  [-46.0,  68.0,  14.0, -24.0, -54.0], // curva feminina do trapézio
  [-32.0,  45.5,   9.5, -24.0, -51.5], // base do pescoço
  [-16.0,  38.5,   8.5, -24.5, -50.2], // pescoço feminino delicado
  [  2.0,  39.0,  11.0, -24.5, -50.6], // submentoniano
  [ 22.0,  42.0,  14.0, -25.0, -52.8], // transição contínua atrás da mandíbula
  [ 40.0,  46.5,  12.5, -24.0, -55.0], // encaixe limpo na curva da nuca
  [ 56.0,  51.5,   9.0, -23.0, -61.5], // entra suave dentro do occipital (zBack=-64.5)
  [ 70.0,  55.5,   6.5, -22.0, -67.5], // totalmente embutido no crânio (zBack=-73)
]

// Olhos amendoados expressivos (iris levemente coberta pela pálpebra superior -> olhar vivo, zero "boneca assustada"!)
const LEFT_TOP_Y = [87.0, 91.6, 94.0, 94.2, 92.8, 90.0, 86.4] // x externo -> interno
const LEFT_BOT_Y = [85.8, 83.2, 82.0, 82.1, 83.0, 84.4, 86.0]
const EYE_DEFS = [
  {
    name: 'left', side: -1,
    x0: -45.5, x1: -12.5,
    top: LEFT_TOP_Y,
    bot: LEFT_BOT_Y,
    iris: [-28.8, 89.0, 8.8, 8.5],
  },
  {
    name: 'right', side: 1,
    x0: 12.5, x1: 45.5,
    top: [...LEFT_TOP_Y].reverse(),
    bot: [...LEFT_BOT_Y].reverse(),
    iris: [28.8, 89.0, 8.8, 8.5],
  },
]

function eyeMask(x, y) {
  let m = 0
  for (const e of EYE_DEFS) {
    const u = (x - e.x0) / (e.x1 - e.x0)
    if (u < -0.22 || u > 1.22) continue
    const uc = clamp(u, 0, 1)
    const yt = sample1D(e.top, uc)
    const yb = sample1D(e.bot, uc)
    const inX = fade((x - (e.x0 - 3.2)) / 3.2) * fade(((e.x1 + 3.2) - x) / 3.2)
    const inY = fade((y - (yb - 3.2)) / 3.2) * fade(((yt + 3.2) - y) / 3.2)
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
    if (y < yt - 0.1 && y > yb + 0.1) return true
  }
  return false
}

// Curva graciosa feminina das sobrancelhas (arco suave subindo até o terço externo!)
function browCurveY(ax) {
  const u = clamp((ax - 12.0) / 42.0, 0, 1)
  return 108.5 + 7.2 * Math.sin(u * Math.PI * 0.72) - 4.8 * Math.pow(smooth(0.55, 1.0, u), 1.4)
}

function mouthLineY(ax) {
  const u = clamp(ax / FACE_META.lipHalfW, 0, 1)
  return FACE_META.mouthY + 1.4 * Math.pow(u, 1.9) - 0.65 * bell(ax / 5.5)
}

// Sombreamento pictórico contínuo quente da pele (realça planos e evita cara cinza de manequim!)
function skinTone(x, y, sideRatio, ny = 0.0) {
  const ax = Math.abs(x)
  const litX = clamp(1 - sideRatio * 0.85, 0, 1)
  let col = mixRGB(SKIN.shade, SKIN.base, smooth(0.05, 0.72, litX))

  // Iluminação quente suave no alto da testa, maçãs, ponte/ponta do nariz e queixo
  const foreheadHi = bell(Math.hypot(ax / 28.0, (y - 134.0) / 22.0))
  const cheekHi = bell(Math.hypot((ax - 32.0) / 18.0, (y - 74.0) / 14.0))
  const noseHi = bell(ax / 4.2) * smooth(62.0, 74.0, y) * (1 - smooth(92.0, 102.0, y))
  const tipHi = bell(Math.hypot(ax / 4.8, (y - 61.5) / 4.0))
  const chinHi = bell(Math.hypot(ax / 11.5, (y - 11.0) / 7.5))
  const crownHi = smooth(135.0, 188.0, y) * 0.35 + Math.max(0, ny) * 0.16
  col = mixRGB(col, SKIN.light, clamp(
    0.34 * foreheadHi + 0.36 * cheekHi + 0.42 * noseHi + 0.62 * tipHi + 0.34 * chinHi + 0.24 * crownHi,
    0, 0.72
  ))

  // Rubor rosado quente nas maçãs, ponta do nariz, pálpebras e queixo
  const blushCheek = bell(Math.hypot((ax - 38.0) / 21.0, (y - 66.0) / 16.0))
  const blushNose = bell(Math.hypot(ax / 10.5, (y - 60.5) / 6.2))
  const blushLid = bell(Math.hypot((ax - 29.0) / 15.0, (y - 96.5) / 6.5))
  const blushChin = bell(Math.hypot(ax / 14.0, (y - 10.0) / 8.0))
  col = mixRGB(col, SKIN.blush, clamp(
    0.42 * blushCheek + 0.34 * blushNose + 0.24 * blushLid + 0.16 * blushChin,
    0, 0.52
  ))

  // Subtom sutil frio-malva nas têmporas e abaixo das olheiras para profundidade realista
  const templeCool = bell(Math.hypot((ax - 60.0) / 15.0, (y - 114.0) / 20.0))
  const underEye = bell(Math.hypot((ax - 29.0) / 14.0, (y - 78.0) / 4.8))
  col = mixRGB(col, SKIN.cool, clamp(0.18 * templeCool + 0.22 * underEye, 0, 0.28))

  // Oclusão quente: órbita superior, sulco palpebral, sob a ponta do nariz, filtro e baixo da mandíbula (só na frente!)
  const frontMask = 1 - smooth(0.42, 0.80, sideRatio)
  const eyeSocketSh = bell(Math.hypot((ax - 29.0) / 17.5, (y - 94.0) / 9.5)) * frontMask
  const underNose = bell(Math.hypot(ax / 11.5, (y - 52.8) / 3.8)) * frontMask
  const mentoSh = bell(Math.hypot(ax / 15.0, (y - 19.5) / 4.6)) * frontMask
  const jawSh = (1 - smooth(4.0, 26.0, y)) * (0.24 + 0.30 * sideRatio) * frontMask
  const lidCrease = bell((y - (96.5 + 2.8 * Math.sin(clamp((ax - 13.0) / 32.0, 0, 1) * Math.PI))) / 1.4)
    * bell((ax - 29.0) / 14.0) * frontMask
  col = mixRGB(col, SKIN.deep, clamp(0.24 * eyeSocketSh + 0.42 * underNose + 0.30 * mentoSh + 0.24 * jawSh, 0, 0.56))
  col = mixRGB(col, SKIN.crease, clamp(0.36 * lidCrease, 0, 0.42))

  // Sombra suave de estúdio nos flancos laterais e atrás da orelha (casa com a nuca!)
  col = mixRGB(col, SKIN.shade, clamp(0.28 * smooth(0.55, 1.0, sideRatio), 0, 0.34))
  return col
}

// 1. PESCOÇO ESGUIO + TRAPÉZIO + CLAVÍCULAS (busto elegante e sem vão na nuca!)
function paintBustNeck(put) {
  const pitch = 0.72
  const yBot = -70.0
  const yTop = 70.0

  // Fechamento limpo na base do busto (Y = -70)
  {
    const [hw0, zf0, , zb0] = interpolate(BUST_SECTIONS, yBot)
    const zMid0 = (zf0 + zb0) * 0.5
    const rzF0 = zf0 - zMid0
    const rzB0 = zMid0 - zb0
    const cp = 0.78
    for (let x = -hw0 + 0.2; x <= hw0 - 0.2; x += cp) {
      const nx = x / Math.max(1, hw0)
      const edge = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(nx), 2.2)))
      const zMin = zMid0 - rzB0 * edge
      const zMax = zMid0 + rzF0 * edge
      for (let z = zMin; z <= zMax; z += cp) {
        const bevel = smooth(0, 4.0, Math.min(z - zMin, zMax - z, (1 - Math.abs(nx)) * hw0))
        const col = mixRGB(SKIN.shade, SKIN.deep, 0.36 + 0.14 * bevel)
        put(x, yBot - 0.6 * bevel, z, col[0], col[1], col[2], cp, 'pele')
      }
    }
  }

  for (let y = yBot; y <= yTop; y += 0.64) {
    const [halfW, zFront, zSide, zBack] = interpolate(BUST_SECTIONS, y)
    const tNorm = clamp((y - yBot) / (yTop - yBot), 0, 1)
    const scmX = mix(10.0, 31.0, smooth(0.14, 0.80, tNorm))
    const scmMask = smooth(0.10, 0.26, tNorm) * (1 - smooth(0.62, 0.86, tNorm))
    const clavMask = bell((y + 56.0) / 6.5)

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
          // Esternocleidomastóideo + covinha supraesternal + clavículas delicadas
          const scm = 2.0 * bell((a - scmX) / 6.2) * scmMask
          const hollow = -3.4 * bell(Math.hypot(a / 11.0, (y + 53.0) / 8.5))
          const clavicle = 3.2 * bell((y + 58.0 - 0.06 * a) / 4.2) * smooth(10.0, 24.0, a) * (1 - smooth(68.0, 96.0, a)) * clavMask
          z += front * (scm + hollow + clavicle)
        } else {
          z -= 1.2 * bell(a / 9.5) * smooth(0.3, 0.8, tNorm)
        }

        const underChinAO = front * smooth(-28.0, 10.0, y) * 0.48
        const hollowAO = front * bell(Math.hypot(a / 12.0, (y + 53.0) / 9.0)) * 0.34
        const clavDipAO = front * bell((y + 50.0 - 0.06 * a) / 4.6) * smooth(14.0, 32.0, a) * (1 - smooth(66.0, 92.0, a)) * 0.26
        const clavHi = front * bell((y + 58.5 - 0.06 * a) / 3.0) * smooth(14.0, 30.0, a) * (1 - smooth(68.0, 94.0, a)) * 0.38
        const napeMatch = smooth(0.52, 0.88, u)
        const sideSh = bell((u - 0.54) / 0.22) * 0.24
        let col = mixRGB(SKIN.base, SKIN.shade, clamp(0.18 + 0.56 * (1 - front) + sideSh + 0.20 * napeMatch, 0, 0.96))
        col = mixRGB(col, SKIN.light, clamp(clavHi + front * 0.20 * bell((a - scmX) / 5.5) * scmMask, 0, 0.42))
        col = mixRGB(col, SKIN.deep, clamp(underChinAO + hollowAO + clavDipAO, 0, 0.56))
        col = mixRGB(col, SKIN.blush, 0.12 * bell((y + 58.0) / 9.0) * front)
        put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
      })
    }
  }
}

// 2. CRÂNIO + ROSTO ESCULPIDOS EM 7-PONTOS CATMULL-ROM (ZERO caixote, ZERO ovo!)
function paintHeadSculpt(put, recordFace) {
  const yTop = 194.2

  // Fechamento superior contínuo apenas no pequeno vértice (Y=190.8..192.4 -> zero degrau/tampinha!)
  {
    const capY = 190.8
    const [hwC, zfC, , , , zbC] = interpolate(HEAD_SECTIONS, capY)
    const zMidC = (zfC + zbC) * 0.5
    const rzC = Math.max(2.0, (zfC - zbC) * 0.5)
    const sc = 0.40
    for (let x = -hwC; x <= hwC; x += sc) {
      const nx = x / Math.max(1, hwC)
      if (Math.abs(nx) >= 1) continue
      const zSpan = rzC * Math.sqrt(Math.max(0, 1 - nx * nx))
      for (let dz = -zSpan; dz <= zSpan; dz += sc) {
        const nz = dz / Math.max(1, rzC)
        const r2 = nx * nx + nz * nz
        if (r2 > 1) continue
        const r = Math.sqrt(r2)
        const yDome = capY + (192.2 - capY) * (1 - r2)
        const col = skinTone(x, yDome, Math.abs(nx) * 0.25, 0.96 - 0.12 * r)
        put(x, yDome, zMidC + dz, col[0], col[1], col[2], 0.48, 'pele')
      }
    }
  }

  // Fechamento suave da ponta do queixo (sem furinho inferior!)
  {
    const [hw0, zf0, , , , zb0] = interpolate(HEAD_SECTIONS, 4.5)
    const zMid0 = (zf0 + zb0) * 0.5
    const rz0 = (zf0 - zb0) * 0.5
    const sc = 0.44
    for (let x = -hw0; x <= hw0; x += sc) {
      const nx = x / Math.max(1, hw0)
      if (Math.abs(nx) >= 1) continue
      const zSpan = rz0 * Math.sqrt(Math.max(0, 1 - nx * nx))
      for (let dz = -zSpan; dz <= zSpan; dz += sc) {
        const nz = dz / Math.max(1, rz0)
        const r2 = nx * nx + nz * nz
        if (r2 > 1) continue
        const r = Math.sqrt(r2)
        const yChin = 4.5 - 4.5 * (1 - Math.pow(r, 1.85))
        const col = mixRGB(SKIN.shade, SKIN.deep, 0.28 + 0.14 * (1 - r))
        put(x, yChin, zMid0 + dz, col[0], col[1], col[2], 0.52, 'pele')
      }
    }
  }

  let y = 4.2
  while (y <= 191.2) {
    const inFace = y >= 12.0 && y <= 132.0
    const isTop = y > 168.0
    const isChin = y < 12.0
    const pitch = inFace ? 0.50 : isTop || isChin ? 0.48 : 0.62

    const [w, zf, zc, zs, zp, zb] = interpolate(HEAD_SECTIONS, y)
    const targetMid = y <= 144.0 ? interpolate(PROFILE_MID, clamp(y, 0, 144))[0] : zf
    const corrMid = targetMid - zf
    // Largura nasal/labial contínua (zero degraus horizontais no nariz em Clay!)
    const midWidth = 7.6
      + 10.4 * smooth(80.0, 108.0, y)
      + 6.9 * (1 - smooth(42.0, 62.0, y))
      + 3.0 * (1 - smooth(18.0, 32.0, y))

    for (const sgn of [-1, 1]) {
      const nodes = [
        [0, zf],
        [0.32 * w, mix(zf, zc, 0.34)],
        [0.64 * w, mix(zc, zs, 0.14)],
        [0.86 * w, mix(zc, zs, 0.46)],
        [0.98 * w, mix(zc, zs, 0.82)],
        [w, zs],
        [0.88 * w, mix(zs, zp, 0.68)],
        [0.54 * w, mix(zp, zb, 0.72)],
        [0, zb],
      ]

      stroke2D(nodes, pitch, (a, z, u) => {
        const x = sgn * a
        const geoFront = 1 - fade((u - 0.38) / 0.18)

        let dz = 0
        if (geoFront > 0) {
          const noseBridge = corrMid * bell(a / midWidth) * fade((144.0 - y) / 14.0)
          const dxEye = sgn < 0 ? Math.abs(x + 29.0) : Math.abs(x - 29.0)
          const orbitMacro = -6.0 * bell(dxEye / 17.0) * bell((y - 88.5) / 11.5)
          const browRidge = 2.5 * bell((a - 29.0) / 17.5) * bell((y - 109.0) / 6.2)
          const cheekApple = 4.2 * bell((a - 36.0) / 19.0) * bell((y - 68.0) / 15.0)
          const ala = 3.2 * bell((a - 8.4) / 3.4) * bell((y - 57.5) / 3.2)
          const alarGroove = -1.3 * bell((a - 11.6) / 1.8) * bell((y - 58.2) / 3.4)
          const nostrilRec = -3.8 * bell((a - 5.2) / 1.8) * bell((y - 55.2) / 1.2)
          const philtrum = -1.4 * bell(a / 2.8) * bell((y - 48.0) / 4.2) + 0.8 * bell((a - 4.0) / 2.0) * bell((y - 48.0) / 4.2)
          const chinSoft = 2.0 * bell(a / 13.0) * bell((y - 11.0) / 7.5)
          dz = geoFront * (noseBridge + orbitMacro + browRidge + cheekApple + ala + alarGroove + nostrilRec + philtrum + chinSoft)
        }

        const line = mouthLineY(a)
        const cupids = 1.45 * bell((a - 4.2) / 2.6) - 0.72 * bell(a / 2.2)
        const upper = bell((y - (line + 2.8 + 0.35 * cupids)) / 2.1)
        const lower = bell((y - (line - 4.2)) / 2.8)
        const cleft = bell((y - line) / 1.0)
        const mouthSpan = geoFront * (1 - fade((a - 15.0) / 6.0))
        const zPreSocket = z + dz + (1.5 * upper + 1.8 * lower - 2.1 * cleft) * mouthSpan

        if (geoFront > 0.25 && y >= 14.0 && y <= 130.0) recordFace(x, y, zPreSocket)

        // SOMENTE na face frontal! (evita furos oculares/bucais vazando na parte de trás da cabeça!)
        if (geoFront > 0.5) {
          if (insideEyeAperture(x, y)) return
          const ax = Math.abs(x)
          const inMouth = ax < 18.0 && Math.abs(y - FACE_META.mouthY) < 4.5 * Math.pow(Math.max(0, 1 - (ax / 18.0) ** 2), 0.75)
          if (inMouth) return
        }

        const socket = eyeMask(x, y) * geoFront
        const zFinal = zPreSocket - 7.5 * socket

        const sideRatio = clamp((u - 0.08) / 0.56, 0, 1)
        const col = skinTone(x, y, sideRatio, isTop ? 0.55 : isChin ? -0.42 : 0.08)
        put(x, y, zFinal, col[0], col[1], col[2], pitch, 'pele')
      })
    }

    if (isTop) y += Math.max(0.28, 0.52 * Math.sqrt(clamp((191.5 - y) / 24.0, 0.06, 1)))
    else if (isChin) y += Math.max(0.32, 0.54 * Math.sqrt(clamp((y - 3.6) / 8.5, 0.08, 1)))
    else if (inFace) y += 0.46
    else y += 0.56
  }
}

// 3. SOBRANCELHAS 3D ARQUEADAS FIO-A-FIO (suaves, cheias no começo, afinando graciosamente!)
function paintEyebrows(put, sampleZ) {
  const pitch = 0.25
  for (const sgn of [-1, 1]) {
    const na = 148
    const nv = 20
    for (let i = 0; i <= na; i++) {
      const u = i / na
      const a = mix(12.2, 54.0, u)
      const x = sgn * a
      const by = browCurveY(a)
      const headEnv = smooth(0.0, 0.14, u)
      const tailEnv = 1 - smooth(0.58, 1.0, u) * 0.74
      const tipCut = 1 - smooth(0.92, 1.0, u)
      const halfH = (2.8 + 0.45 * bell((u - 0.42) / 0.25)) * mix(0.86, 1.0, headEnv) * tailEnv * Math.max(0.24, tipCut)

      for (let j = 0; j <= nv; j++) {
        const v = (2 * j) / nv - 1 // -1 base inferior definida -> +1 topo emplumado
        const y = by + v * halfH
        const zBase = sampleZ(x, y)

        const vEdge = v < 0 ? smooth(-1.0, -0.58, v) : smooth(1.0, 0.36, v)
        const uEdge = smooth(0.0, 0.08, u) * (1 - smooth(0.90, 1.0, u))
        const mask = vEdge * uEdge
        if (mask < 0.08) continue

        const slope = mix(0.92, 0.22, smooth(0.06, 0.65, u))
        const phase = a * 2.25 + (y - by) * slope * 2.1
        const strand = 0.62 * (0.5 + 0.5 * Math.sin(phase * Math.PI))
          + 0.38 * (0.5 + 0.5 * Math.sin((phase * 1.85 + 0.7) * Math.PI))

        const dome = Math.sqrt(Math.max(0, 1 - v * v)) * Math.pow(Math.sin(Math.PI * clamp(u, 0.01, 0.99)), 0.42)
        const zLift = (0.95 + 0.55 * strand) * dome * mask

        const skinUnder = skinTone(x, y, 0.16, 0.12)
        let browCol = mixRGB(BROW.base, BROW.mid, 0.25 + 0.48 * strand - 0.20 * smooth(-0.15, -0.78, v))
        browCol = mixRGB(browCol, BROW.light, 0.28 * Math.max(0, v) * strand)
        browCol = mixRGB(browCol, BROW.deep, 0.24 * (1 - strand) * mask)
        const col = mixRGB(skinUnder, browCol, clamp(mask * (0.76 + 0.24 * strand), 0, 0.98))
        put(x, y, zBase + zLift, col[0], col[1], col[2], pitch, 'sobrancelhas')
      }
    }
  }
}

// 4. NARIZ 3D PINTADO EM ALTA DENSIDADE (dorso luminoso, ponta rosada, narinas terracota escuras!)
function paintNoseDetail(put, sampleZ) {
  const pitch = 0.26
  for (let y = 50.5; y <= 82.0; y += 0.27) {
    const maxA = mix(14.5, 9.5, smooth(54.0, 74.0, y))
    for (let x = -maxA; x <= maxA; x += 0.27) {
      const a = Math.abs(x)
      const env = (1 - smooth(maxA - 3.0, maxA, a)) * smooth(50.5, 53.5, y) * (1 - smooth(78.0, 82.0, y))
      if (env < 0.04) continue

      const zBase = sampleZ(x, y)
      const tipBulb = 0.52 * bell(a / 4.4) * bell((y - 60.8) / 3.4)
      const wing = 0.52 * bell((a - 8.2) / 2.6) * bell((y - 57.5) / 2.6)
      const nostrilY = 55.2 - 0.16 * (a - 5.2)
      const nostrilCav = bell((a - 5.2) / 1.8) * bell((y - nostrilY) / 1.05)
      const zOut = zBase + 0.34 * env + env * (tipBulb + wing)

      let col = skinTone(x, y, a / 50.0, 0.10)
      const bridgeHi = bell((x - 0.5) / 2.5) * smooth(62.0, 74.0, y) * (1 - smooth(76.0, 81.0, y))
      const tipHi = bell((x - 0.4) / 2.8) * bell((y - 61.5) / 2.1)
      col = mixRGB(col, SKIN.light, clamp((0.36 * bridgeHi + 0.62 * tipHi) * env, 0, 0.65))
      const underTip = bell(a / 7.8) * bell((y - 53.8) / 1.6)
      const wingLine = bell((a - 11.2) / 1.0) * bell((y - 58.2) / 2.4)
      col = mixRGB(col, [182, 110, 92], 0.34 * underTip * env)
      col = mixRGB(col, [144, 78, 62], 0.44 * wingLine * env)

      const nosCore = smooth(0.24, 0.68, nostrilCav)
      const nosRim = smooth(0.06, 0.36, nostrilCav) * (1 - nosCore)
      col = mixRGB(col, [148, 80, 62], 0.52 * nosRim * env)
      col = mixRGB(col, [68, 28, 22], 0.90 * nosCore * env)
      put(x, y, zOut, col[0], col[1], col[2], pitch, 'pele')
    }
  }
}

// 5. OLHOS AMENDOADOS EXPRESSIVOS (íris mel-âmbar com sombra da pálpebra superior + cílios espessos!)
function irisColor(eye, x, y, top, bot) {
  const [cx, cy, rx, ry] = eye.iris
  const gx = x - cx
  const gy = y - cy
  const rad = Math.hypot(gx / rx, gy / ry)

  // Esclera suave com sombra quente da pálpebra superior e cantinhos rosados (carúncula!)
  const upperShadow = 1 - 0.36 * (1 - smooth(0.0, 5.4, top - y))
  const uEye = clamp((x - eye.x0) / (eye.x1 - eye.x0), 0, 1)
  const cornerAO = 1 - 0.16 * smooth(0.55, 1.0, Math.abs(2 * uEye - 1))
  let r = EYE.sclera[0] * upperShadow * cornerAO
  let g = EYE.sclera[1] * upperShadow * cornerAO
  let b = EYE.sclera[2] * upperShadow * cornerAO

  const innerCorner = eye.side < 0 ? uEye : 1 - uEye
  const caruncle = smooth(0.84, 1.0, innerCorner)
  r = mix(r, EYE.tearDuct[0], caruncle * 0.65)
  g = mix(g, EYE.tearDuct[1], caruncle * 0.65)
  b = mix(b, EYE.tearDuct[2], caruncle * 0.65)

  // Íris mel-âmbar com anel limbal chocolate, fibras radiais e sombra real projetada pela pálpebra!
  const disk = 1 - smooth(0.92, 1.06, rad)
  if (disk > 0.001) {
    const ang = Math.atan2(gy, gx)
    const fibers = 0.5 + 0.5 * Math.sin(ang * 22 + Math.sin(ang * 9) * 0.7) * Math.sin(rad * 12)
    const lowerGlow = clamp((-gy / ry + 0.25) / 1.15, 0, 1)
    const midBand = bell((rad - 0.58) / 0.26)
    const limbal = smooth(0.75, 0.99, rad)

    let ir = mix(EYE.irisTop[0], EYE.irisBot[0], lowerGlow) + 18 * midBand * lowerGlow + 14 * (fibers - 0.5)
    let ig = mix(EYE.irisTop[1], EYE.irisBot[1], lowerGlow) + 16 * midBand * lowerGlow + 10 * (fibers - 0.5)
    let ib = mix(EYE.irisTop[2], EYE.irisBot[2], lowerGlow) + 8 * midBand * lowerGlow + 4 * (fibers - 0.5)

    ir = mix(ir, EYE.limbal[0], limbal * 0.88)
    ig = mix(ig, EYE.limbal[1], limbal * 0.88)
    ib = mix(ib, EYE.limbal[2], limbal * 0.88)

    const pupil = 1 - smooth(0.35, 0.47, rad)
    ir = mix(ir, EYE.pupil[0], pupil)
    ig = mix(ig, EYE.pupil[1], pupil)
    ib = mix(ib, EYE.pupil[2], pupil)

    // Sombra projetada da pálpebra superior sobre a parte alta da íris
    const cast = 1 - 0.42 * (1 - smooth(0.2, 4.4, top - y))
    ir *= cast; ig *= cast; ib *= cast

    r = mix(r, ir, disk)
    g = mix(g, ig, disk)
    b = mix(b, ib, disk)

    // Dois brilhos especulares nítidos dando vida ao olhar
    const sp1 = bell(Math.hypot((gx + rx * 0.34) / (rx * 0.24), (gy - ry * 0.30) / (ry * 0.24)))
    const sp2 = bell(Math.hypot((gx - rx * 0.30) / (rx * 0.12), (gy + ry * 0.32) / (ry * 0.12)))
    const spec = clamp(sp1 * 0.96 + sp2 * 0.54, 0, 1)
    r = mix(r, EYE.shine[0], spec)
    g = mix(g, EYE.shine[1], spec)
    b = mix(b, EYE.shine[2], spec)
  }

  const lowerShade = 1 - 0.10 * (1 - smooth(0.0, 1.5, y - bot))
  return [clamp(r * lowerShade, 0, 255), clamp(g * lowerShade, 0, 255), clamp(b * lowerShade, 0, 255)]
}

function paintEyesAndLids(put, sampleZ) {
  for (const e of EYE_DEFS) {
    const nu = 112
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const x = mix(e.x0, e.x1, u)
      const yt = sample1D(e.top, u)
      const yb = sample1D(e.bot, u)
      const arch = 4 * u * (1 - u)
      const cornerSoft = Math.pow(Math.max(0, arch), 0.45)
      const uOuter = e.side < 0 ? 1 - u : u
      const zTop = sampleZ(x, yt)
      const zBot = sampleZ(x, yb)

      // Globo ocular amendoado encaixado dentro da órbita ('olhos')
      const steps = Math.max(1, Math.ceil((yt - yb) / 0.25))
      for (let j = 0; j <= steps; j++) {
        const v = j / steps
        const y = mix(yb, yt, v)
        const z = mix(zBot, zTop, v) - 1.4 + arch * 4 * v * (1 - v) * 1.95
        const col = irisColor(e, x, y, yt, yb)
        put(x, y, z, col[0], col[1], col[2], 0.28, 'olhos')
      }

      // Aba da pálpebra superior móvel ('palpebra'): escondida atrás do olho quando aberto, fecha 100% ao piscar!
      const flapSteps = Math.max(1, Math.ceil((yt - yb + 2.4) / 0.28))
      for (let j = 0; j <= flapSteps; j++) {
        const v = j / flapSteps
        const y = mix(yb - 1.2, yt + 1.2, v)
        const z = mix(zBot, zTop, v) - 0.1 + arch * 4 * v * (1 - v) * 1.95
        let col = mixRGB(SKIN.base, SKIN.blush, 0.22 * (1 - v * 0.4))
        col = mixRGB(col, SKIN.crease, 0.34 * smooth(0.76, 1.0, v))
        col = mixRGB(col, LASH.base, 0.72 * (1 - smooth(0.0, 0.08, v)))
        put(x, y, z, col[0], col[1], col[2], 0.32, 'palpebra')
      }

      // Pálpebra superior espessa + delineado suave gatinho ('cilios') + pele da dobra ('pele')
      for (const up of [true, false]) {
        const edge = up ? yt : yb
        const dir = up ? 1 : -1
        const depth = up ? zTop : zBot
        const nk = up ? 34 : 20
        for (let k = 0; k <= nk; k++) {
          const t = k / nk
          const dist = t * (up ? 6.4 : 5.2)
          const y = edge + dir * dist
          const lift = (1 - t) * (up ? 1.5 : 0.85) * arch
          const zSkin = sampleZ(x, y) + lift + 0.14 * cornerSoft

          let col = skinTone(x, y, Math.abs(x) / 72.0, up ? 0.15 : -0.10)
          if (up) {
            const lashBand = (1 - smooth(0.85, 2.55 + 1.15 * uOuter, dist)) * Math.pow(Math.max(0, arch), 0.30)
            const crease = bell((dist - 5.2) / 0.85) * Math.pow(Math.max(0, arch), 0.55)
            col = mixRGB(col, SKIN.crease, 0.46 * crease)
            if (lashBand > 0.15) {
              const lc = mixRGB(LASH.soft, LASH.base, clamp(lashBand * 1.15, 0, 1))
              put(x, y, zSkin + 0.25, lc[0], lc[1], lc[2], 0.28, 'cilios')
            } else {
              put(x, y, zSkin, col[0], col[1], col[2], 0.34, 'pele')
            }
          } else {
            const lowerLine = (1 - smooth(0.35, 1.35, dist)) * (0.28 + 0.52 * uOuter) * Math.pow(Math.max(0, arch), 0.40)
            col = mixRGB(col, LASH.soft, 0.62 * lowerLine)
            put(x, y, zSkin, col[0], col[1], col[2], 0.34, 'pele')
          }
        }
        // Pequena volta da borda da pálpebra fechando profundidade da órbita
        if (cornerSoft > 0.14) {
          const rimCol = up ? LASH.base : SKIN.blush
          for (let k = 0; k <= 6; k++) {
            const z = depth + mix(-1.4 * cornerSoft, arch * (up ? 1.5 : 0.85), k / 6)
            put(x, edge + dir * 0.05, z, rimCol[0], rimCol[1], rimCol[2], 0.32, up ? 'cilios' : 'pele')
          }
        }
      }
    }

    // Fios delicados de cílios externos SIMÉTRICOS nos dois olhos!
    for (let f = 0; f < 9; f++) {
      const k = f / 8
      const u = e.side < 0 ? 0.36 * (1 - k) : 0.64 + 0.36 * k
      const x0 = mix(e.x0, e.x1, u)
      const y0 = sample1D(e.top, u) + 0.2
      const z0 = sampleZ(x0, y0) + 1.0
      const len = 2.0 + 2.4 * k
      for (let t = 0; t <= 1; t += 0.12) {
        put(
          x0 + e.side * len * t * 0.85,
          y0 + len * t * (0.20 + 0.28 * t),
          z0 + 0.2 * t,
          LASH.base[0], LASH.base[1], LASH.base[2],
          0.22, 'cilios'
        )
      }
    }
  }
}

// 6. LÁBIOS 3D ESCULPIDOS + CAVIDADE BUCAL ESCURA E DENTES (zero linhas de sanfona!)
function paintLipsAndMouth(put, sampleZ) {
  const pitch = 0.26
  const lipHalfW = FACE_META.lipHalfW
  const mouthY = FACE_META.mouthY

  // Fundo escuro profundo atrás dos lábios + dentes superiores delicados + língua suave
  for (let x = -19.5; x <= 19.5; x += 0.30) {
    const ux = Math.abs(x) / 19.5
    const archUp = 6.2 * Math.max(0, 1 - ux * ux * 0.92)
    const archDn = 9.8 * Math.max(0, 1 - ux * ux * 0.92)
    for (let dy = -archDn; dy <= archUp; dy += 0.30) {
      const y = mouthY + dy
      let zC = sampleZ(x, mouthY) - 4.4 - ux * ux * 3.0
      let col = MOUTH.dark
      if (dy > -2.0 && dy < 2.2 && Math.abs(x) < 12.2) {
        const toothGap = 0.84 + 0.16 * Math.pow(Math.abs(Math.sin(x * 0.54)), 0.18)
        const teethMask = (1 - smooth(7.8, 12.2, Math.abs(x))) * toothGap
        col = mixRGB(MOUTH.dark, MOUTH.teeth, teethMask * 0.96)
        zC += 0.9 * teethMask
      } else if (dy < -4.2 && Math.abs(x) < 11.2) {
        col = mixRGB(MOUTH.dark, MOUTH.tongue, 0.56 * (1 - ux * 0.85))
      }
      put(x, y, zC, col[0], col[1], col[2], 0.44, 'boca')
    }
  }

  // Lábios esculpidos: amostra Z em cada linha (line±dy) para o lábio inferior NUNCA afundar no queixo!
  for (let x = -lipHalfW; x <= lipHalfW; x += pitch) {
    const a = Math.abs(x)
    const u = a / lipHalfW
    const span = Math.pow(Math.max(0, 1 - u * u), 0.72)
    const line = mouthLineY(a)

    const cupids = 1.75 * bell((a - 4.0) / 2.4) - 0.85 * bell(a / 1.9)
    const upH = (5.4 + cupids) * span
    for (let dy = 0.0; dy <= upH; dy += pitch * 0.86) {
      const v = dy / Math.max(0.2, upH)
      const y = line + dy
      const zSurf = sampleZ(x, y)
      const puff = 1.4 * Math.sin(v * Math.PI * 0.92) * span + 0.5 * bell(a / 4.2) * (1 - v) + 0.42
      let col = mixRGB(LIPS.shade, LIPS.upper, smooth(0.0, 0.40, v))
      col = mixRGB(col, LIPS.edge, smooth(0.76, 1.0, v) * 0.48)
      col = mixRGB(col, LIPS.light, 0.30 * bell((v - 0.62) / 0.26) * bell((a - 4.5) / 4.5))
      put(x, y, zSurf + puff, col[0], col[1], col[2], pitch, 'labios')
    }

    const loH = 8.4 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.85)), 0.72)
    for (let dy = 0.0; dy <= loH; dy += pitch * 0.86) {
      const v = dy / Math.max(0.2, loH)
      const y = line - dy
      const zSurf = sampleZ(x, y)
      const puff = 2.4 * Math.sin(v * Math.PI * 0.90) * span + 1.15
      let col = mixRGB(LIPS.shade, LIPS.base, smooth(0.0, 0.28, v))
      col = mixRGB(col, LIPS.light, 0.66 * bell((v - 0.46) / 0.26) * (1 - smooth(0.0, 0.65, u)))
      col = mixRGB(col, LIPS.edge, smooth(0.78, 1.0, v) * 0.48)
      put(x, y, zSurf + puff, col[0], col[1], col[2], pitch, 'labios')
    }
  }
}

// 7. ORELHAS FEMININAS DELICADAS E 100% LISAS
function paintEars(put) {
  const pitch = 0.46
  for (const sgn of [-1, 1]) {
    const baseY = 76.0
    const baseZ = -22.0
    const earH = 26.0
    for (let v = 0.0; v <= 1.0; v += 0.0065) {
      const ang = mix(-Math.PI * 0.5, Math.PI * 0.5, v)
      const cy = baseY + Math.sin(ang) * earH
      const roundEnv = Math.pow(Math.max(0, Math.cos(ang)), 0.72)
      const earW = 13.5 * (0.68 + 0.32 * smooth(0.16, 0.78, v)) * roundEnv
      if (earW < 1.2) continue

      const [hW] = interpolate(HEAD_SECTIONS, clamp(cy, 12, 160))
      const rootX = sgn * (hW - 3.6)
      const outerX = sgn * (hW + 4.4 * roundEnv + 2.2 * smooth(0.28, 0.76, v) * roundEnv)
      const frontZ = baseZ + 6.0 * roundEnv
      const backZ = frontZ - earW

      const nodes = []
      for (let i = 0; i <= 12; i++) {
        const u = i / 12
        const helix = 2.4 * bell((u - 0.85) / 0.14) * smooth(0.12, 0.40, v) * roundEnv
        const concha = -3.8 * bell((u - 0.42) / 0.24) * bell((v - 0.48) / 0.24) * roundEnv
        const x = mix(rootX, outerX, Math.pow(u, 0.72)) + sgn * (helix + concha * 0.62)
        const z = mix(frontZ, backZ, u) - 1.2 * Math.sin(u * Math.PI) * roundEnv
        nodes.push([x, z])
      }
      stroke2D(nodes, pitch, (x, z, u) => {
        const conchaAO = bell((u - 0.42) / 0.22) * bell((v - 0.48) / 0.24)
        const helixHi = bell((u - 0.86) / 0.12)
        let col = mixRGB(SKIN.base, SKIN.shade, 0.16 + 0.32 * (1 - u))
        col = mixRGB(col, SKIN.blush, 0.24 * (1 - 0.35 * conchaAO) + 0.16 * (1 - smooth(0.0, 0.24, v)))
        col = mixRGB(col, SKIN.deep, 0.48 * conchaAO)
        col = mixRGB(col, SKIN.light, 0.34 * helixHi)
        put(x, cy, z, col[0], col[1], col[2], pitch, 'pele')
      })
    }
  }
}

export function paintFace(put) {
  // Grade Z bilinear da face frontal para assentar olhos, sobrancelhas, nariz e lábios sem flutuar!
  const gx0 = -76, gy0 = 10, gw = 152, gh = 124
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

  paintBustNeck(put)
  paintHeadSculpt(put, recordFace)

  // Preenche eventuais micro-lacunas da grade Z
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

  paintEyebrows(put, sampleZ)
  paintNoseDetail(put, sampleZ)
  paintEyesAndLids(put, sampleZ)
  paintLipsAndMouth(put, sampleZ)
  paintEars(put)
}
