// Corpo anatômico feminino 100% CONTÍNUO (ZERO aspecto de boneca encaixada!):
// - Superfície única contínua pescoço -> trapézio -> clavícula -> peito -> deltoide -> axila (y=204..374)
//   que se bifurca organicamente (C²) na axila (y=374) em tórax/cintura + braços livres!
// - Superfície única contínua quadril/pelve -> bifurcação orgânica na virilha (y=664) -> coxas/pernas!
// - Shorts contínuo sem quebra: cós ajustado à cintura (zero fresta!) + duas pernas 360° fechadas
//   com barra dolphin C² simétrica na lateral (zero dente/recorte quebrado em ¾ ou perfil!).
import { CX, clamp, mix, smooth } from './paleta.mjs'
import { bodySkin } from './pele.mjs'

const fade = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }
const bell = x => Math.exp(-x * x)
const fold = (d, w) => 0.10 * bell((d + w) / w) - 0.12 * bell(d / w)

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
    const steps = Math.max(6, Math.ceil(segLen * 1.3))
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

// Pivôs anatômicos compartilhados com pontas-livres.mjs e rig-corpo.mjs
export const SHOULDER_LEFT = { x: 316.0, y: 324.0, z: -6.0 }
export const ELBOW_LEFT = { x: 262.0, y: 504.0, z: 3.0 }
export const ARM_WRIST_LEFT = { x: 211.0, y: 594.0, z: 12.5, rLat: 19.2, rFront: 12.8, rBack: 12.2 }

// 1. CORPO SUPERIOR CONTÍNUO (pescoço -> trapézio -> ombros/deltoides -> peito -> bifurcação axilar em y=374)
// [y, half_w_total, z_front, z_pec, z_side, z_blade, z_back]
const upperBody = [
  [204,  27.2,  21.5,  15.5,  -7.5, -25.0, -32.5], // topo do pescoço fundido tangencialmente à nuca/mandíbula!
  [220,  27.8,  20.5,  15.0,  -8.0, -26.5, -33.5], // pescoço superior
  [238,  28.6,  20.0,  15.0,  -8.5, -27.5, -34.5], // pescoço médio
  [258,  32.5,  21.5,  17.0,  -8.5, -29.0, -36.0], // base do pescoço
  [274,  60.0,  25.5,  21.5,  -8.8, -33.0, -40.5], // trapézio contínuo
  [288,  92.5,  29.0,  26.0,  -8.2, -36.5, -43.5], // acrômio contínuo (ZERO emenda!)
  [302, 113.5,  32.5,  30.5,  -7.2, -39.5, -46.5], // deltoide superior contínuo!
  [318, 122.5,  36.5,  35.5,  -6.8, -41.5, -49.0], // largura total de ombros (peito -> deltoide sem degrau!)
  [340, 127.5,  42.0,  43.0,  -6.2, -43.0, -50.2], // tórax superior + bíceps superior contínuo
  [360, 132.5,  47.0,  49.5,  -5.8, -42.5, -49.2], // prega axilar formando-se organicamente
  [374, 136.5,  49.2,  53.8,  -5.5, -41.8, -48.5], // linha da axila: bifurca suavemente em tórax (<=86.5) + braço (>86.5)!
]

// 2. TRONCO INFERIOR CONTÍNUO (da linha da axila y=374 até a bifurcação da virilha y=664!)
// [y, half_w, z_front, z_pec, z_side, z_blade, z_back]
const lowerTrunk = [
  [374,  86.5,  49.2,  53.8,  -5.5, -41.8, -48.5], // casa 100% com upperBody (a<=86.5)!
  [390,  85.0,  48.2,  52.0,  -6.0, -40.0, -46.2], // busto médio
  [408,  83.0,  44.5,  45.5,  -5.8, -37.0, -42.5], // sulco submamário
  [436,  77.0,  39.5,  36.5,  -4.5, -33.0, -37.5], // costelas
  [474,  71.2,  36.5,  32.5,  -3.0, -29.5, -33.0], // cintura esguia
  [502,  78.5,  38.5,  34.5,  -3.5, -33.0, -37.5], // abdômen
  [526,  89.0,  41.5,  38.0,  -4.8, -40.0, -45.5], // cós do shorts
  [568, 105.0,  44.5,  40.5,  -6.5, -51.0, -58.5], // quadril superior
  [610, 114.5,  44.5,  40.5,  -7.2, -58.0, -66.2], // projeção glútea
  [642, 118.0,  43.5,  40.0,  -6.8, -57.0, -63.0], // quadril pleno (casa com a coxa!)
  [664, 118.5,  43.0,  40.5,  -6.2, -53.0, -58.0], // bifurcação da virilha (casa 100% com legs em y=664!)
]

// 3. BRAÇO ESQUERDO CONTÍNUO A PARTIR DA AXILA (y=374 -> cotovelo -> punho!)
// Em s=0.00 (y=374), casa 100% (0.00px de degrau!) com a seção lateral de upperBody: cx=312, rLat=25.0, rFront=23.2, rBack=24.2!
const armSpineLeft = [
  [0.00, 312.0, 374.0,  -5.5, 25.0, 23.2, 24.2], // junção C¹ exata na linha da axila!
  [0.05, 310.0, 384.0,  -5.2, 25.0, 23.1, 24.0], // saída tangencial suave
  [0.18, 303.5, 408.0,  -4.4, 24.8, 22.8, 23.5], // bíceps médio
  [0.36, 288.0, 448.0,  -2.1, 24.4, 22.2, 22.6], // braço inferior
  [0.58, 262.0, 504.0,   3.0, 24.8, 21.5, 21.0], // cotovelo com flexão suave
  [0.79, 236.5, 552.0,   8.5, 22.0, 17.4, 16.4], // antebraço
  [1.00, 211.0, 594.0,  12.5, 19.2, 12.8, 12.2], // punho exato (casa 0.00px com pontas-livres.mjs!)
]

// 4. PERNAS CONTÍNUAS A PARTIR DA BIFURCAÇÃO PÉLVICA (y=664 -> joelho -> tornozelo y=1170!)
// [y, L0, L1, R0, R1, z_front, z_back, z_side]
const legs = [
  [664, 305.0, 417.5, 429.5, 542.0,  43.0, -58.0,  -6.2], // junção C¹ exata na virilha (aIn=6.0, aOut=118.5)!
  [688, 302.5, 416.5, 430.5, 544.5,  43.0, -55.0,  -5.5], // coxa superior
  [724, 304.0, 412.5, 434.5, 543.0,  43.2, -49.5,  -4.0], // coxa média
  [768, 310.5, 407.5, 439.5, 536.5,  42.8, -43.5,  -2.0],
  [822, 320.0, 401.0, 446.0, 527.0,  40.5, -36.0,   1.0],
  [878, 326.0, 395.0, 452.0, 521.0,  37.0, -29.0,   3.5], // acima do joelho
  [916, 322.0, 388.5, 458.5, 525.0,  35.5, -26.5,   4.5], // joelho
  [954, 316.0, 387.0, 460.0, 531.0,  31.0, -34.0,   0.5], // panturrilha superior
  [992, 316.0, 387.0, 460.0, 531.0,  25.5, -42.5,  -5.0], // panturrilha plena
  [1035, 323.0, 382.0, 465.0, 524.0, 21.0, -39.0,  -6.5],
  [1082, 331.0, 376.0, 471.0, 516.0, 17.5, -31.5,  -6.5],
  [1130, 336.5, 377.5, 469.5, 510.5, 15.8, -26.8,  -5.5], // tornozelo superior
  [1170, 336.0, 378.0, 469.0, 511.0, 16.5, -26.5,  -5.0], // casa C¹ (0.00px, tangente contínua) com o topo do pé!
]

// Perfil anatômico espelhado da coxa/perna (u=0 lado INTERNO -> u=1 lado EXTERNO) compartilhado com lowerTrunk em y=664
// Quando symBlend->1 (tornozelo y=1136..1170), transiciona para o oval simétrico exato de footLeft[0] (ZERO anel no tornozelo!)
function buildLegHalfNodes(aIn, aOut, f, back, l, symBlend = 0) {
  const w = aOut - aIn
  const cMid = aIn + 0.5 * w
  const hw = 0.5 * w
  const legPts = [
    [aIn, l],
    [aIn + 0.08 * w, mix(l, f, 0.56)],
    [aIn + 0.30 * w, mix(f, l, 0.06)],
    [aIn + 0.58 * w, f],
    [aIn + 0.88 * w, mix(l, f, 0.54)],
    [aOut, l],
    [aIn + 0.89 * w, mix(l, back, 0.56)],
    [aIn + 0.60 * w, back],
    [aIn + 0.32 * w, mix(l, back, 0.90)],
    [aIn + 0.09 * w, mix(l, back, 0.58)],
    [aIn, l],
  ]
  if (symBlend <= 1e-4) return legPts
  const symU = [-1.0, -0.78, -0.44, 0.0, 0.44, 1.0, 0.78, 0.44, 0.0, -0.44, -1.0]
  return legPts.map((pt, idx) => {
    const u = symU[idx]
    const across = u * (1.42 - 0.42 * u * u)
    const arch = Math.pow(Math.max(0, 1 - u * u), 0.72)
    const isBack = idx >= 6 && idx <= 9
    const sx = cMid + across * hw
    const sz = mix(l, isBack ? back : f, arch)
    return [mix(pt[0], sx, symBlend), mix(pt[1], sz, symBlend)]
  })
}

// Máscara do top cropped ajustada à superfície contínua do tronco
function topNeckY(adx, front) {
  const u = clamp(adx / 47.0, 0, 1)
  return mix(
    324.0 - 50.0 * Math.pow(u, 2.2),
    353.0 - 79.0 * Math.pow(u, 2.35),
    front
  )
}

function inTopMask(adx, y, front) {
  if (y < 273 || y > 487.5) return false
  if (y < topNeckY(adx, front)) return false
  const armholeX = mix(64.5, 86.0, smooth(278, 378, y))
  if (adx > armholeX && y < 394) return false
  return true
}

function topEdgeDist(adx, y, front) {
  const dNeck = Math.abs(y - topNeckY(adx, front))
  const dBot = Math.abs(487.5 - y)
  const armholeX = mix(64.5, 86.0, smooth(278, 378, y))
  const dArm = y < 394 ? Math.abs(armholeX - adx) : 99
  return Math.min(dNeck, dBot, dArm)
}

function shortsTopY(adx) {
  return 526.0 - 4.0 * smooth(22, 90, adx)
}

// Barra dolphin C² 100% simétrica frente/costas (depende só da distância ao lado externo -> ZERO degrau/notch!)
function shortsCuffHemY(outerFrac) {
  return 694.0 - 18.5 * Math.pow(smooth(0.45, 1.0, outerFrac), 1.85)
}

function shadeTop(x, y, front, tRear, side, rim, dEdge, adx) {
  let light = 1.00 - 0.22 * tRear - 0.14 * side ** 2.4 + 0.12 * rim + 0.03 * (x - CX) / 90
  if (front > 0.15) {
    const bustHi = bell((adx - 35) / 26) * bell((y - 368) / 26)
    const underBust = bell((y - (408 - 0.0024 * (adx - 36) ** 2)) / 12) * (1 - fade((adx - 74) / 14))
    const creaseL = fold(y - (426 - 0.18 * Math.abs(adx - 42)), 5.5) * bell((adx - 34) / 28) * fade((y - 404) / 14)
    const centerDip = bell(adx / 15) * bell((y - 384) / 28)
    light += front * (0.10 * bustHi - 0.14 * underBust - 0.04 * centerDip + 0.50 * creaseL)
  } else {
    const backBlade = bell((adx - 38) / 28) * bell((y - 352) / 36)
    const spine = bell(adx / 11) * bell((y - 392) / 56)
    light += (1 - front) * (0.07 * backBlade - 0.07 * spine)
  }
  const binding = bell((dEdge - 2.4) / 1.5)
  const rimShade = 1 - 0.11 * bell(dEdge / 1.4) + 0.05 * binding - 0.06 * bell((dEdge - 5.2) / 1.3)
  light *= rimShade
  return [
    clamp(238 * light, 156, 252),
    clamp(231 * light - (1 - light) * 5, 146, 247),
    clamp(224 * light - (1 - light) * 9, 140, 241),
  ]
}

function shadeShorts(x, y, front, tRear, side, rim, adx, dHem) {
  let light = 1.01 - 0.23 * tRear - 0.15 * side ** 2.4 + 0.13 * rim + 0.03 * (x - CX) / 110
  const topY = shortsTopY(adx)
  const dWaist = y - topY
  const waistBand = fade((23 - dWaist) / 3) * fade(dWaist / 2)
  const waistSeam = bell((dWaist - 22.5) / 1.4)
  const waistTop = bell(dWaist / 1.6)
  light += 0.05 * waistBand - 0.12 * waistSeam - 0.09 * waistTop

  if (front > 0.25 && dWaist > 21) {
    const fly = bell(adx / 1.35) * (1 - fade((y - 664) / 10))
    light -= 0.14 * fly * front
    const gather = bell((adx - 78) / 3.2) * bell((dWaist - 34) / 16)
    const crotchFold = fold(y - (660 - 0.40 * adx), 6.2) * bell((adx - 36) / 32) * fade((y - 610) / 24)
    light += front * (-0.08 * gather + 0.65 * crotchFold)
  } else if (front < 0.35) {
    const backSeam = bell(adx / 1.5) * fade((dWaist - 20) / 8)
    const underGlute = bell((y - 658) / 11) * bell((adx - 52) / 42)
    light -= (1 - front) * (0.12 * backSeam + 0.11 * underGlute)
  }

  const hemBand = bell((dHem - 2.8) / 1.5)
  light *= 1 - 0.11 * bell(dHem / 1.4) + 0.05 * hemBand - 0.05 * bell((dHem - 5.6) / 1.4)

  return [
    clamp(178 * light, 96, 214),
    clamp(190 * light, 104, 224),
    clamp(205 * light + (1 - light) * 5, 118, 238),
  ]
}

// Emite uma fatia de tronco/corpo com top opcional (usado em upperBody e lowerTrunk)
function emitTorsoSample(put, x, y, z, a, front, tRear, side, rim, pitch, tagTopOnly = false) {
  const chinCast = front * (1 - smooth(226, 260, y)) * (1 - smooth(12, 32, a))
  const scm = front * bell((a - mix(19, 8, smooth(240, 286, y))) / 4.5) * smooth(240, 256, y) * (1 - smooth(280, 294, y))
  const clavDip = front * bell((y - 294) / 4.5) * bell((a - 34) / 22)
  const underBust = front * bell((y - 412) / 10.5) * bell((a - 34) / 26)
  const navelSh = front * bell(a / 3.0) * bell((y - 520.5) / 3.8)
  const spine = bell(a / 9.5) * smooth(298, 336, y) * (1 - smooth(560, 620, y))
  const gluteSh = (1 - front) * (bell((y - 648) / 11) * bell((a - 48) / 40) * (1 - smooth(648, 664, y)) + 0.45 * spine)
  const axSh = smooth(334, 374, y) * (1 - smooth(374, 396, y)) * bell((a - 86.5) / 11.0)

  const extra = 3 * (x - CX) / 90 - 11 * chinCast + 4.5 * scm - 9 * clavDip - 12 * underBust - 20 * navelSh - 10 * gluteSh - 9 * axSh
  const skinCol = bodySkin(tRear, side, rim, extra)

  const inTop = inTopMask(a, y, front)
  const underShorts = y >= shortsTopY(a) - 1.5

  // Manequim ('base') 100% intacto na superfície real (x, y, z) — ZERO encolhimento ou recorte de roupa esculpido na pele!
  if (!tagTopOnly) {
    put(x, y, z, skinCol[0], skinCol[1], skinCol[2], pitch, 'base')
    if (!inTop && !underShorts) {
      put(x, y, z, skinCol[0], skinCol[1], skinCol[2], pitch, 'pele')
    }
  }

  // Recorte da roupa ('top') no formato exato do corpo + camada expandida para fora ('nova_top') sobre o manequim intacto!
  if (inTop) {
    const dEdge = topEdgeDist(a, y, front)
    const tc = shadeTop(x, y, front, tRear, side, rim, dEdge, a)
    put(x, y, z, tc[0], tc[1], tc[2], pitch, 'top')

    const loose = 2.4 + 0.80 * bell((dEdge - 2.6) / 2.2) + 0.85 * bell((y - 446) / 26)
    const tx = CX + (x - CX) * (1 + loose / 108)
    const tz = z + loose * (z >= 0 ? 1 : -1) * 0.86
    put(tx, y, tz, tc[0], tc[1], tc[2], pitch, 'nova_top')
    if (dEdge < 1.35) {
      for (let k = 1; k <= 3; k++) {
        put(mix(tx, x, k / 3), y, mix(tz, z, k / 3), tc[0] * 0.82, tc[1] * 0.82, tc[2] * 0.82, pitch, 'nova_top')
      }
    }
  }
}

// Varredura contínua dos braços a partir da linha da axila (y=374 -> cotovelo -> punho)
function paintArms(put, mark) {
  const pitch = 0.84
  const totalSteps = 290

  for (const side of [-1, 1]) {
    mark(side < 0 ? 'armL' : 'armR', () => {
      const mirrorX = lx => (side < 0 ? lx : CX + (CX - lx))

      for (let step = 0; step <= totalSteps; step++) {
        const s = step / totalSteps
        const [cxL, cy, cz, rLat, rFront, rBack] = interpolate(armSpineLeft, s)
        const [cxNext, cyNext, czNext] = interpolate(armSpineLeft, Math.min(1.0, s + 0.015))
        const [cxPrev, cyPrev, czPrev] = interpolate(armSpineLeft, Math.max(0.0, s - 0.015))

        let tx = cxNext - cxPrev, ty = cyNext - cyPrev, tz = czNext - czPrev
        const tLen = Math.hypot(tx, ty, tz) || 1
        tx /= tLen; ty /= tLen; tz /= tLen

        // No encaixe superior da axila (s < 0.12), mantém o plano horizontal (Y=const) para junção C¹ com upperBody!
        const horizBlend = 1 - smooth(0.00, 0.14, s)
        tx *= (1 - horizBlend); ty = mix(ty, 1.0, horizBlend); tz *= (1 - horizBlend)
        const tLen2 = Math.hypot(tx, ty, tz) || 1
        tx /= tLen2; ty /= tLen2; tz /= tLen2

        let fx = 0, fy = 0, fz = 1
        const dotFT = fx * tx + fy * ty + fz * tz
        fx -= tx * dotFT; fy -= ty * dotFT; fz -= tz * dotFT
        const fLen = Math.hypot(fx, fy, fz) || 1
        fx /= fLen; fy /= fLen; fz /= fLen

        const lx = ty * fz - tz * fy
        const ly = tz * fx - tx * fz
        const lz = tx * fy - ty * fx

        const armNodes = [
          [-rLat, 0],
          [-0.86 * rLat, 0.54 * rFront],
          [-0.36 * rLat, 0.96 * rFront],
          [0, rFront],
          [0.42 * rLat, 0.94 * rFront],
          [0.88 * rLat, 0.50 * rFront],
          [rLat, 0],
          [0.86 * rLat, -0.54 * rBack],
          [0.36 * rLat, -0.96 * rBack],
          [0, -rBack],
          [-0.40 * rLat, -0.94 * rBack],
          [-0.88 * rLat, -0.50 * rBack],
          [-rLat, 0],
        ]
        // Em s=0.84..1.00, transiciona o oval do antebraço para o oval simétrico exato da palma (ZERO degrau no punho!)
        const wSym = smooth(0.84, 1.0, s)
        const nodes = wSym <= 1e-4 ? armNodes : armNodes.map((pt, idx) => {
          const uArr = [-1.0, -0.78, -0.34, 0.0, 0.34, 0.78, 1.0, 0.78, 0.34, 0.0, -0.34, -0.78, -1.0]
          const u = uArr[idx]
          const across = u * (1.42 - 0.42 * u * u)
          const arch = Math.pow(Math.max(0, 1 - u * u), 0.72)
          const isBack = idx >= 7 && idx <= 11
          return [mix(pt[0], across * rLat, wSym), mix(pt[1], (isBack ? -rBack : rFront) * arch, wSym)]
        })

        stroke(nodes, pitch, (qL, qF) => {
          const pxL = cxL + lx * qL + fx * qF
          const py = cy + ly * qL + fy * qF
          const pz = cz + lz * qL + fz * qF
          const px = mirrorX(pxL)

          const fNorm = qF / Math.max(1.5, qF >= 0 ? rFront : rBack)
          const lNorm = qL / Math.max(1.5, rLat)
          const front = fade((fNorm + 0.15) / 0.55)
          const sideAbs = Math.abs(lNorm)
          const rim = bell((sideAbs - 0.94) / 0.08)
          const tRear = 0.14 + 0.46 * fade((-fNorm + 0.15) / 0.72)

          const elbowCrease = front * bell((py - 504) / 7.5) * bell(lNorm / 0.45)
          const axFade = (1 - smooth(0.00, 0.12, s)) * smooth(0.35, 0.98, lNorm)
          const c = bodySkin(tRear, sideAbs, rim, -7 * elbowCrease - 8 * axFade)

          put(px, py, pz, c[0], c[1], c[2], pitch, 'base')
          put(px, py, pz, c[0], c[1], c[2], pitch, 'pele')
        })
      }
    })
  }
}

// Shorts 100% contínuo e estanque: cós ajustado (ZERO fresta) + quadril contínuo até y=664 + duas pernas 360° (ZERO janela/degrau!)
function paintContinuousShorts(put, mark) {
  const pitch = 0.88

  // A. Cós + quadril contínuos (y=522..664) — envolvem 100% a frente/costas da pelve sem nunca recuar atrás da pele!
  for (let y = 522; y <= 664; y += 0.86) {
    const [wBody, zfBody, , zsBody, , zbBody] = interpolate(lowerTrunk, y)
    const dFromTop = y - 522
    const topTuck = smooth(0, 4.5, dFromTop)
    const hipEase = mix(2.6, 5.8, smooth(534, 628, y))
    const ease = mix(2.0, hipEase, topTuck)
    const hw = wBody + ease * 1.08
    const zf = zfBody + ease * 1.15
    const zb = zbBody - ease * 1.15
    const zs = zsBody

    // Nos últimos 12px antes da bifurcação das pernas (y=652..664), prepara suavemente os nós para casar 0.00px com Part B!
    const tSplit = smooth(650, 664, y)
    const zfCenter = mix(zf, zf * 0.78, tSplit)
    const zbCenter = mix(zb, zb * 0.78, tSplit)

    for (const sign of [-1, 1]) {
      const nodes = [
        [0, zfCenter],
        [0.09 * hw, mix(zf, zfCenter, 0.25)],
        [0.34 * hw, zf + 0.3],
        [0.64 * hw, mix(zf, zs, 0.04)],
        [0.88 * hw, mix(zf, zs, 0.30)],
        [hw, zs],
        [0.88 * hw, mix(zs, zb, 0.72)],
        [0.62 * hw, mix(zb, zs, 0.04)],
        [0.32 * hw, zb - 0.3],
        [0.09 * hw, mix(zb, zbCenter, 0.25)],
        [0, zbCenter],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = CX + sign * a
        const front = 1 - fade((u - 0.38) / 0.24)
        const side = bell((u - 0.50) / 0.14)
        const rim = bell((u - 0.46) / 0.045)
        const tRear = 0.14 + 0.46 * fade((u - 0.30) / 0.36) * (1 - 0.35 * bell((u - 0.78) / 0.18))

        const topY = shortsTopY(a)
        if (y < topY) return

        // Acompanha o volume real dos glúteos do manequim intacto por trás (sem nunca vazar pele!)
        const gluteFade = 1 - smooth(632, 662, y)
        const gluteEase = (1 - front) * 5.4 * bell((a - 46) / 40) * bell((y - 616) / 36) * gluteFade
        const zS = z + front * (0.75 * bell((a - 74) / 14) * bell((y - 568) / 28)) - gluteEase
        const sc = shadeShorts(x, y, front, tRear, side, rim, a, 40)
        put(x, y, zS, sc[0], sc[1], sc[2], pitch, 'shorts')
        const nx = CX + (x - CX) * 1.012
        const nz = zS * 1.012
        put(nx, y, nz, sc[0], sc[1], sc[2], pitch, 'nova_shorts')

        // Fecha suavemente a borda superior do cós encostando na pele da cintura intacta (zero vão!)
        if (y - topY < 1.8) {
          for (let k = 1; k <= 3; k++) {
            const fIn = 1 - k * 0.008
            put(CX + (nx - CX) * fIn, y, nz * fIn, sc[0] * 0.80, sc[1] * 0.80, sc[2] * 0.80, pitch, 'nova_shorts')
          }
        }
      })
    }
  }

  // Ponte inferior da virilha (y=664, a=0..6) fechando a costura central por baixo (ZERO janela de fundo!)
  for (let a = 0; a <= 6; a += 0.9) {
    for (let z = -50; z <= 38; z += 0.9) {
      const sc = shadeShorts(CX + a, 664, z >= 0 ? 0.5 : 0.2, 0.52, 0.2, 0, a, 24)
      for (const sign of [-1, 1]) {
        const x = CX + sign * a
        put(x, 664, z, sc[0] * 0.82, sc[1] * 0.82, sc[2] * 0.82, pitch, 'shorts')
        put(CX + (x - CX) * 1.008, 664, z * 1.008, sc[0] * 0.82, sc[1] * 0.82, sc[2] * 0.82, pitch, 'nova_shorts')
      }
    }
  }

  // B. Duas pernas fechadas 360° do shorts (y=664..694) 100% espelhadas e contínuas com Part A (ZERO degrau, ZERO janela!)
  for (const [sign, tag] of [[-1, 'legL'], [1, 'legR']]) {
    mark(tag, () => {
      for (let y = 664; y <= 694; y += 0.86) {
        const [L0, L1, , , fLeg, bLeg, lLeg] = interpolate(legs, y)
        const aInSkin = CX - L1   // ~6.0 em y=664 -> ~7.0 em y=694
        const aOutSkin = CX - L0  // ~118.5 em y=664 -> ~121.0 em y=694

        const tOpen = smooth(664, 678, y)
        const aIn = mix(0.5, Math.max(2.0, aInSkin - 3.6), tOpen)
        const aOut = aOutSkin + 6.26
        const w = aOut - aIn
        const f = fLeg + 6.67
        const back = bLeg - 6.67
        const l = lLeg

        // Em y=664 (tOpen=0), o lado interno casa 100% com a borda inferior de Part A (zfCenter/zbCenter -> ZERO fenda!);
        // até y=678 (tOpen=1), fecha organicamente o cilindro 360° da barra ao redor de cada coxa!
        const zInFront = mix(f * 0.78, mix(l, f, 0.56), tOpen)
        const zInMid = mix(f * 0.78, l, tOpen)
        const zInBack = mix(back * 0.78, mix(l, back, 0.58), tOpen)

        const nodes = [
          [aIn, zInMid],
          [aIn + 0.08 * w, zInFront],
          [aIn + 0.34 * w, f + 0.3 * (1 - tOpen)],
          [aIn + 0.64 * w, mix(f, l, 0.04)],
          [aIn + 0.88 * w, mix(f, l, 0.30)],
          [aOut, l],
          [aIn + 0.88 * w, mix(l, back, 0.72)],
          [aIn + 0.62 * w, mix(back, l, 0.04)],
          [aIn + 0.32 * w, back - 0.3 * (1 - tOpen)],
          [aIn + 0.08 * w, zInBack],
          [aIn, mix(back * 0.78, l, tOpen)],
        ]

        // Quando tOpen > 0.05, fecha a face interna da coxa do shorts entre zInBack e zInFront
        if (tOpen > 0.05) nodes.push([aIn, zInMid])

        stroke(nodes, pitch, (a, z, u) => {
          const outerFrac = clamp((a - aIn) / Math.max(1e-4, w), 0, 1)
          const hemY = shortsCuffHemY(outerFrac)
          if (y > hemY) return

          const x = CX + sign * a
          const dHem = hemY - y
          const front = 1 - fade((u - 0.38) / 0.22)
          const side = Math.abs(2 * outerFrac - 1)
          const rim = bell((side - 0.94) / 0.075)
          const tRear = 0.14 + 0.46 * fade((u - 0.30) / 0.36) * (1 - 0.34 * bell((u - 0.74) / 0.18))

          const sc = shadeShorts(x, y, front, tRear, side, rim, a, dHem)
          put(x, y, z, sc[0], sc[1], sc[2], pitch, 'shorts')
          const refAxis = mix(CX, CX + sign * (aIn + aOut) * 0.5, tOpen)
          const nx = refAxis + (x - refAxis) * 1.012
          const nz = l * tOpen + (z - l * tOpen) * 1.012
          put(nx, y, nz, sc[0], sc[1], sc[2], pitch, 'nova_shorts')

          if (dHem < 1.7) {
            const cuffAxis = CX + sign * (aIn + aOut) * 0.5
            for (let k = 1; k <= 3; k++) {
              const shrink = 1 - k * 0.020
              put(cuffAxis + (nx - cuffAxis) * shrink, y, l + (nz - l) * shrink, sc[0] * 0.76, sc[1] * 0.76, sc[2] * 0.76, pitch, 'nova_shorts')
            }
          }
        })
      }
    })
  }
}

export function paintBody(put, mark = (_, fn) => fn()) {
  const pitch = 1.0

  // 1. CORPO SUPERIOR CONTÍNUO (pescoço -> trapézio -> ombros/deltoides -> bifurcação axilar C¹ em y=374!)
  // A bifurcação da axila agora está DENTRO dos nós da curva antes de stroke():
  // -> stroke() mede o arco real em (X, Z) e preenche 100% da lateral do busto em perfil (ZERO pontilhado/risco!)
  // -> em y=374, casa 0.00px com lowerTrunk (a<=86.5) e com paintArms (a>=86.5)!
  for (let y = 204; y <= 374;) {
    const inShoulder = y >= 276 && y <= 374
    const pSlice = inShoulder ? 0.68 : 0.96
    const [w, f, pec, l, blade, back] = interpolate(upperBody, y)
    const tAx = smooth(334, 374, y)
    const aSplit = 86.5
    const zAx = -5.5
    const rFArm = 23.2, rBArm = 24.2

    // Avalia a curva superior lisa do ombro/peito em qualquer a ∈ [0..w] para interpolar com a bifurcação
    const shoulder = bell((y - 314) / 34)
    const baseFront = a => {
      const t = clamp(a / Math.max(1e-4, w), 0, 1)
      if (t < 0.24) return mix(f, mix(f, pec, 0.42), t / 0.24)
      if (t < 0.52) return mix(mix(f, pec, 0.42), pec, (t - 0.24) / 0.28)
      if (t < 0.78) return mix(pec, mix(pec, l, 0.36 + 0.14 * shoulder), (t - 0.52) / 0.26)
      if (t < 0.93) return mix(mix(pec, l, 0.36 + 0.14 * shoulder), mix(pec, l, 0.72), (t - 0.78) / 0.15)
      return mix(mix(pec, l, 0.72), l, (t - 0.93) / 0.07)
    }
    const baseBack = a => {
      const t = clamp(a / Math.max(1e-4, w), 0, 1)
      if (t < 0.24) return mix(back, mix(blade, back, 0.68), t / 0.24)
      if (t < 0.52) return mix(mix(blade, back, 0.68), blade, (t - 0.24) / 0.28)
      if (t < 0.78) return mix(blade, mix(l, blade, 0.72), (t - 0.52) / 0.26)
      if (t < 0.93) return mix(mix(l, blade, 0.72), mix(l, blade, 0.36), (t - 0.78) / 0.15)
      return mix(mix(l, blade, 0.36), l, (t - 0.93) / 0.07)
    }

    for (const sign of [-1, 1]) {
      let nodes
      if (tAx <= 1e-4) {
        nodes = [
          [0, f],
          [0.24 * w, mix(f, pec, 0.42)],
          [0.52 * w, pec],
          [0.78 * w, mix(pec, l, 0.36 + 0.14 * shoulder)],
          [0.93 * w, mix(pec, l, 0.72)],
          [w, l],
          [0.93 * w, mix(l, blade, 0.36)],
          [0.78 * w, mix(l, blade, 0.72)],
          [0.52 * w, blade],
          [0.24 * w, mix(blade, back, 0.68)],
          [0, back],
        ]
      } else {
        const wArm = Math.max(1, w - aSplit)
        const fT = (frac, zTarget) => [frac * aSplit, mix(baseFront(frac * aSplit), zTarget, tAx)]
        const bT = (frac, zTarget) => [frac * aSplit, mix(baseBack(frac * aSplit), zTarget, tAx)]
        const fA = (uArm, zTarget) => {
          const a = aSplit + uArm * wArm
          return [a, mix(baseFront(a), zTarget, tAx)]
        }
        const bA = (uArm, zTarget) => {
          const a = aSplit + uArm * wArm
          return [a, mix(baseBack(a), zTarget, tAx)]
        }
        // Em tAx=1 (y=374): parte 0..aSplit = nós EXATOS de lowerTrunk; parte aSplit..w = nós EXATOS de paintArms!
        nodes = [
          fT(0.00, f),
          fT(0.24, mix(f, pec, 0.42)),
          fT(0.54, pec),
          fT(0.84, mix(pec, zAx, 0.36)),
          [aSplit, mix(baseFront(aSplit), zAx, tAx)],
          fA(0.06, zAx + 0.50 * rFArm),
          fA(0.29, zAx + 0.94 * rFArm),
          fA(0.50, zAx + 1.00 * rFArm),
          fA(0.68, zAx + 0.96 * rFArm),
          fA(0.93, zAx + 0.54 * rFArm),
          [w, mix(l, zAx, tAx)],
          bA(0.94, zAx - 0.50 * rBArm),
          bA(0.70, zAx - 0.94 * rBArm),
          bA(0.50, zAx - 1.00 * rBArm),
          bA(0.32, zAx - 0.96 * rBArm),
          bA(0.07, zAx - 0.54 * rBArm),
          [aSplit, mix(baseBack(aSplit), zAx, tAx)],
          bT(0.88, mix(zAx, blade, 0.68)),
          bT(0.56, blade),
          bT(0.24, mix(blade, back, 0.68)),
          bT(0.00, back),
        ]
      }

      stroke(nodes, pSlice, (a, z, u) => {
        const x = CX + sign * a
        const isFrontHalf = u <= 0.5
        const front = mix(1 - fade((u - 0.22) / 0.28), 1 - fade((u - 0.38) / 0.18), fade((y - 285) / 36))
        const side = bell((u - 0.50) / 0.145)
        const rim = bell((u - 0.465) / 0.044)
        const tRear = 0.14 + 0.46 * fade((u - 0.28) / 0.36) * (1 - 0.36 * bell((u - 0.76) / 0.18))

        // Escultura anatômica suave do busto superior e clavícula (zera suavemente antes de aSplit para não deformar a axila!)
        const torsoMask = 1 - smooth(aSplit - 18, aSplit - 1, a)
        const bust = bell((a - 34.5) / 24.5) * bell((y - 374) / 26.0) * torsoMask
        const stern = bell(a / 11.0) * bell((y - 374) / 26.0)
        const clav = bell((y - 291) / 4.8) * bell((a - 33) / 24)
        const spine = bell(a / 9.5) * smooth(298, 336, y)
        const zOut = z + front * (6.2 * bust - 2.4 * stern + 1.6 * clav) + (1 - front) * (2.6 * spine)

        let sideEff = side, tRearEff = tRear, frontEff = front
        if (tAx > 1e-4 && a >= aSplit) {
          const uArm = clamp((a - aSplit) / Math.max(1, w - aSplit), 0, 1)
          const armSide = Math.abs(2 * uArm - 1)
          const fNorm = (zOut - zAx) / Math.max(1.5, zOut >= zAx ? rFArm : rBArm)
          const armRear = 0.14 + 0.46 * fade((-fNorm + 0.15) / 0.72)
          const armFront = fade((fNorm + 0.15) / 0.55)
          sideEff = mix(side, armSide, tAx)
          tRearEff = mix(tRear, armRear, tAx)
          frontEff = mix(front, armFront, tAx)
        } else if (tAx > 1e-4) {
          // No tronco (a < aSplit), casa o u-side com lowerTrunk quando tAx -> 1
          const torsoSide = smooth(0.72 * aSplit, aSplit, a) * (isFrontHalf ? 1 : 1)
          sideEff = mix(side, torsoSide, tAx * smooth(0.65 * aSplit, aSplit, a))
        }

        emitTorsoSample(put, x, y, zOut, a, frontEff, tRearEff, sideEff, rim, pSlice)
      })
    }
    y += inShoulder ? 0.72 : 0.96
  }

  // 2. TRONCO INFERIOR CONTÍNUO (da axila y=375 até a bifurcação pélvica C¹ em y=664!)
  for (let y = 375; y <= 664; y += 0.98) {
    const [w, f, pec, l, blade, back] = interpolate(lowerTrunk, y)
    const tCr = smooth(626, 664, y)
    const aInCr = 6.0

    for (const sign of [-1, 1]) {
      // Nós padrão do tronco (y=375..626) -> em tCr>0 (y=626..664), faz morph direto para os nós EXATOS de buildLegHalfNodes!
      const trunkNodes = [
        [0, f],
        [0.10 * w, mix(f, pec, 0.18)],
        [0.32 * w, mix(f, pec, 0.56)],
        [0.58 * w, pec],
        [0.86 * w, mix(pec, l, 0.40)],
        [w, l],
        [0.88 * w, mix(l, blade, 0.66)],
        [0.58 * w, blade],
        [0.30 * w, mix(blade, back, 0.55)],
        [0.10 * w, mix(blade, back, 0.86)],
        [0, back],
      ]
      let nodes
      if (tCr <= 1e-4) {
        nodes = [
          [0, f],
          [0.24 * w, mix(f, pec, 0.42)],
          [0.54 * w, pec],
          [0.84 * w, mix(pec, l, 0.36)],
          [w, l],
          [0.88 * w, mix(l, blade, 0.68)],
          [0.56 * w, blade],
          [0.24 * w, mix(blade, back, 0.68)],
          [0, back],
        ]
      } else {
        const legTarget = buildLegHalfNodes(aInCr, w, f, back, l)
        nodes = trunkNodes.map((pt, idx) => [
          mix(pt[0], legTarget[idx][0], tCr),
          mix(pt[1], legTarget[idx][1], tCr),
        ])
      }

      stroke(nodes, pitch, (a, z, u) => {
        const x = CX + sign * a
        const front = 1 - fade((u - 0.34) / 0.18)
        const side = bell((u - 0.50) / 0.145)
        const rim = bell((u - 0.465) / 0.044)
        const tRear = 0.14 + 0.46 * fade((u - 0.28) / 0.36) * (1 - 0.36 * bell((u - 0.76) / 0.18))

        const torsoMask = 1 - smooth(w - 18, w - 1, a)
        const bust = bell((a - 34.5) / 24.5) * bell((y - 376) / 26.0) * torsoMask
        const stern = bell(a / 11.0) * bell((y - 376) / 26.0)
        const navel = bell(a / 3.4) * bell((y - 520.5) / 4.2)
        const spine = bell(a / 9.5) * (1 - smooth(560, 620, y))
        const gluteFade = 1 - smooth(632, 662, y)
        const glute = bell((a - 46) / 38) * bell((y - 616) / 36) * gluteFade
        const gluteCleft = bell(a / 10.5) * bell((y - 622) / 34) * gluteFade

        const zOut = z + front * (6.2 * bust - 2.4 * stern - 2.0 * navel)
          - (1 - front) * (6.8 * glute - 2.8 * spine - 5.0 * gluteCleft)

        let sideEff = side
        if (tCr > 1e-4) {
          const uLeg = clamp((a - aInCr) / Math.max(1, w - aInCr), 0, 1)
          sideEff = mix(side, Math.abs(2 * uLeg - 1), tCr)
        }

        emitTorsoSample(put, x, y, zOut, a, front, tRear, sideEff, rim, pitch)
      })
    }
  }

  // 3. SHORTS CONTÍNUO COM CÓS AJUSTADO E DUAS PERNAS 360° FECHADAS
  paintContinuousShorts(put, mark)

  // 4. BRAÇOS LIVRES A PARTIR DA AXILA (y=374 -> cotovelo -> punho)
  paintArms(put, mark)

  // 5. PERNAS CONTÍNUAS A PARTIR DA VIRILHA (y=664 -> joelho -> tornozelo y=1170) — 100% espelhadas e contínuas!
  for (const [sign, tag] of [[-1, 'legL'], [1, 'legR']]) {
    mark(tag, () => {
      for (let y = legs[0][0]; y <= legs.at(-1)[0]; y += 1.0) {
        const [L0, L1, , , f, back, l] = interpolate(legs, y)
        const aIn = CX - L1
        const aOut = CX - L0
        const w = aOut - aIn
        const axis = CX + sign * (aIn + aOut) * 0.5
        const nodes = buildLegHalfNodes(aIn, aOut, f, back, l, smooth(1134, 1170, y))

        stroke(nodes, pitch, (a, z, u) => {
          const x = CX + sign * a
          const outerFrac = clamp((a - aIn) / Math.max(1e-4, w), 0, 1)
          const front = 1 - fade((u - 0.36) / 0.16)
          const side = Math.abs(2 * outerFrac - 1)
          const rim = bell((side - 0.94) / 0.075)
          const tRear = 0.14 + 0.46 * fade((u - 0.28) / 0.36) * (1 - 0.34 * bell((u - 0.74) / 0.18))

          const patella = bell((y - 916) / 18) * bell((outerFrac - 0.50) / 0.24)
          const shin = bell((y - 1020) / 68) * bell((outerFrac - 0.46) / 0.15)
          const zM = z + front * (2.4 * patella + 1.6 * shin)

          const hemAtX = shortsCuffHemY(outerFrac)
          const shortsCast = smooth(hemAtX - 10, hemAtX + 4, y) * (1 - smooth(hemAtX + 6, hemAtX + 26, y))
          const kneeDip = front * bell((y - 926) / 10) * bell((Math.abs(outerFrac - 0.5) - 0.22) / 0.14)
          // Manequim ('base') sem sombra nem marca de shorts nas coxas (100% liso e contínuo!)
          const cBase = bodySkin(tRear, side, rim, 4.5 * front * patella - 7 * kneeDip)
          put(x, y, zM, cBase[0], cBase[1], cBase[2], pitch, 'base')

          const coveredByShorts = y < hemAtX
          if (!coveredByShorts) {
            const cPele = bodySkin(tRear, side, rim, 4.5 * front * patella - 10 * shortsCast - 7 * kneeDip)
            put(x, y, zM, cPele[0], cPele[1], cPele[2], pitch, 'pele')
          }
        })
      }
    })
  }
}
