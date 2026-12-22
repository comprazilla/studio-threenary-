// Escultura e pintura espacial 3D procedural do pé direito feminino (ZERO imagem de referência,
// ZERO primitivas, ZERO anéis 2*PI + sin/cos empilhados, ZERO reuso de malha 1650v).
// Construído a partir de curvas Catmull-Rom dorsais, plantares e maleolares contínuas.
import {
  SKIN, NAIL, bell, clamp, interpolate, mix, mixRGB, smooth, stroke2D,
  vAdd, vScale, vNorm,
} from './paleta-pe.mjs'
import { TOES } from './anatomia-pe.mjs'

// Silhueta frontal orgânica da borda dos metatarsos acompanhando a curva egípcia dos 5 dedos
// (recuada nas bordas medial/lateral para evitar degraus ou lábios fora das raízes dos dedos!)
function frontCrestZ(x) {
  const pts = [
    [-37.5, 108.5], // borda lateral contínua atrás do mindinho
    [-31.2, 118.0], // base mindinho
    [-20.6, 126.8], // base 4º dedo
    [ -8.6, 133.2], // base 3º dedo
    [  5.2, 136.2], // base 2º dedo (ápice)
    [ 13.8, 135.2], // comissura 1º-2º
    [ 22.4, 133.8], // base do dedão
    [ 29.8, 129.0], // curva medial abraçando o hálux
    [ 34.4, 120.0], // borda medial contínua (zero degrau!)
  ]
  if (x <= pts[0][0]) return pts[0][1]
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1]
  return interpolate(pts, x)[0]
}

// Perfil longitudinal contínuo do corpo do pé:
// [z, xMin (lateral -X), xMax (medial +X), yTopBase (dorso/peito do pé), ySoleBase (sola lateral)]
const FOOT_KEYS = [
  [-53.6,  -1.8,  1.8, 19.2, 17.6], // polo posterior fechado do calcanhar (zero anel oval!)
  [-51.8,  -9.6,  9.6, 26.8, 11.4],
  [-48.0, -16.8, 16.8, 34.8,  6.2],
  [-41.5, -22.2, 22.0, 43.2,  2.4],
  [-32.5, -25.6, 25.2, 50.8,  0.6],
  [-21.0, -27.2, 26.8, 56.2,  0.1], // apoio pleno do calcanhar no chão
  [ -6.0, -27.6, 27.0, 59.8,  0.0], // transição calcanhar -> arco
  [ 14.0, -26.6, 26.0, 61.2,  0.4], // pescoço do tarso / ápice do peito do pé
  [ 34.0, -27.2, 25.0, 55.6,  1.1], // meio do arco plantar (cava medial alta!)
  [ 58.0, -29.6, 26.0, 47.4,  1.4], // dorso descendo com elegância
  [ 84.0, -34.0, 30.0, 38.4,  1.1], // alargamento suave para os metatarsos
  [108.0, -37.2, 33.6, 29.4,  0.2], // início da almofada metatarsal (bola do pé)
  [124.0, -37.8, 34.4, 23.8,  0.0], // largura plena do antepé
  [133.0, -33.2, 33.2, 20.4,  0.2], // transição contínua com a raiz dos dedos
  [137.0, -14.5, 26.8, 18.8,  0.8], // crista anterior sob 2º dedo / dedão
]

// Perfil da canela distal e tornozelo (y = 34..142)
// [y, xMin (lateral), xMax (medial), zBack (Aquiles), zFront (tíbia/dorso)]
const LEG_KEYS = [
  [ 34.0, -23.6, 23.4, -37.2, 49.5], // base mergulhada dentro do calcâneo (zero ressalto atrás!) e peito do pé
  [ 44.0, -25.6, 25.2, -35.4, 42.0],
  [ 54.0, -29.2, 27.6, -32.6, 33.4], // maléolo lateral (-X mais baixo!)
  [ 64.0, -26.6, 30.2, -31.2, 27.6], // maléolo medial (+X mais alto!)
  [ 78.0, -24.8, 25.2, -31.2, 24.8], // garganta delgada e elegante do tornozelo
  [ 96.0, -27.4, 27.8, -34.4, 26.0], // início da panturrilha fina feminina
  [118.0, -31.6, 32.0, -39.0, 28.4],
  [142.0, -34.2, 34.8, -42.4, 30.0], // coto superior suave
]

// Relevo anatômico contínuo do corpo do pé em (x, z)
function footRelief(x, z) {
  // --- ARCO PLANTAR LONGITUDINAL MEDIAL (+X elevado entre z = 4..102!) ---
  const archZ = smooth(-2.0, 28.0, z) * (1 - smooth(72.0, 108.0, z))
  const archMed = smooth(-16.0, 24.0, x)
  const archLift = 19.0 * archZ * Math.pow(archMed, 1.35)

  // Leve arco transverso macio sob o antepé
  const ballHollow = 1.5 * bell((z - 122.0) / 14.0) * bell(x / 18.0) * smooth(108, 120, z) * (1 - smooth(130, 140, z))

  // Almofada macia do calcanhar e bola do pé apoiadas suavemente em Y=0
  const heelPad = -1.4 * bell(Math.hypot(x / 18.0, (z + 20.0) / 16.0))
  const ballPad = -1.3 * (
    bell(Math.hypot((x - 21.0) / 13.0, (z - 122.0) / 12.0)) +
    bell(Math.hypot((x + 6.0) / 16.0, (z - 122.0) / 12.0)) * 0.72 +
    bell(Math.hypot((x + 27.0) / 10.0, (z - 110.0) / 10.0)) * 0.65
  )

  // --- DORSO (+Y) ---
  // Arco gracioso do peito do pé (ligeiramente mais alto no lado medial)
  const instepBias = 3.0 * smooth(-22, 20, x) * smooth(14, 48, z) * (1 - smooth(92, 134, z))

  // Tendão extensor longo do hálux + tendões extensores delicados para os dedos
  const tMask = smooth(20, 42, z) * (1 - smooth(122, 140, z))
  const tendonLine = (x0, x1, z1) => {
    const f = clamp((z - 16) / Math.max(1, z1 - 16), 0, 1)
    const tx = mix(x0, x1, f)
    return bell((x - tx) / 2.6) * smooth(0, 0.25, f) * (1 - smooth(0.84, 1.0, f))
  }
  const extensor = (
    tendonLine(8.0, 22.4, 131.5) * 1.10 +
    tendonLine(3.2, 5.2, 134.5) * 0.88 +
    tendonLine(-2.0, -8.6, 131.5) * 0.78 +
    tendonLine(-6.0, -20.6, 125.0) * 0.66
  ) * tMask * 0.80

  // Leve relevo dos ossos metatarsais no dorso do antepé
  const metKnuckle = (
    bell(Math.hypot((x - 22.4) / 8.2, (z - 126.5) / 8.2)) * 1.0 +
    bell(Math.hypot((x - 5.2) / 7.5, (z - 130.0) / 7.8)) * 0.80 +
    bell(Math.hypot((x + 8.6) / 7.0, (z - 126.5) / 7.4)) * 0.68 +
    bell(Math.hypot((x + 20.6) / 6.3, (z - 119.5) / 6.8)) * 0.58
  )

  // Veias dorsais delicadas e sinuosas
  const tv = clamp((z - 32) / 88, 0, 1)
  const v1x = 12.0 + 7.5 * Math.sin(tv * Math.PI * 1.25)
  const v2x = -6.0 - 9.0 * Math.pow(tv, 0.95) + 2.5 * Math.sin(tv * Math.PI * 1.5)
  const veinW = clamp(
    (bell((x - v1x) / 1.9) + bell((x - v2x) / 1.8) * 0.8) *
    smooth(34, 52, z) * (1 - smooth(104, 126, z)) * 0.50,
    0, 1
  )

  // Sulco macio medial acima do arco
  const sideHollow = -1.0 * bell(Math.hypot((x - 23.0) / 8.0, (z - 52.0) / 22.0))

  // Vinco macio na dobra anterior do tornozelo
  const ankleCrease = bell((z - 22.0) / 3.6) * bell(x / 21.0) * 0.34

  return {
    archLift, ballHollow, heelPad, ballPad,
    instepBias, extensor, metKnuckle, veinW, sideHollow, ankleCrease,
  }
}

// Pintura rica de estúdio espacial com rubor arterial, sola pálida e veias sutis
function shadeSkin(info) {
  const {
    nx = 0, ny = 0, nz = 0,
    blush = 0,
    sole = 0,
    ao = 0,
    crease = 0,
    vein = 0,
    highlight = 0,
    sideShade = 0,
  } = info

  const lDot = clamp(nx * 0.30 + ny * 0.62 + nz * 0.36, -1, 1)
  const lit = 0.52 + 0.34 * lDot
  let col = lit >= 0.5
    ? mixRGB(SKIN.base, SKIN.light, clamp((lit - 0.5) * 1.7, 0, 0.65))
    : mixRGB(SKIN.base, SKIN.shade, clamp((0.5 - lit) * 1.4, 0, 0.62))

  col = mixRGB(col, SKIN.sole, clamp(sole, 0, 0.60))
  col = mixRGB(col, SKIN.shade, clamp(sideShade * 0.32, 0, 0.36))
  col = mixRGB(col, SKIN.blush, clamp(blush, 0, 0.50))
  col = mixRGB(col, SKIN.light, clamp(highlight * 0.30, 0, 0.34))
  if (vein > 0.02) col = mixRGB(col, SKIN.vein, clamp(vein * 0.16, 0, 0.18))
  col = mixRGB(col, SKIN.deep, clamp(ao, 0, 0.52))
  col = mixRGB(col, SKIN.crease, clamp(crease * 0.42, 0, 0.44))
  return col
}

// Limites frontais suaves da crista dos metatarsos (precisão fina de 0.12mm -> zero degrau!)
function footFrontBounds(z, xMin, xMax) {
  if (z <= 108.0) return [xMin, xMax]
  let lo = xMin, hi = xMax
  while (lo < hi && frontCrestZ(lo) < z) lo += 0.12
  while (hi > lo && frontCrestZ(hi) < z) hi -= 0.12
  return [lo, hi]
}

// Avalia a altura dorsal aproximada do pé para encaixe suave da canela/tornozelo
function evalFootTopSurface(x, z) {
  if (z < -53.6 || z > 137.0) return 0
  const [xMin, xMax, yTopBase, ySoleBase] = interpolate(FOOT_KEYS, z)
  const f = clamp((x - xMin) / Math.max(1e-4, xMax - xMin), 0, 1)
  const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.15))
  const edge = Math.pow(e, 0.50)
  const rel = footRelief(x, z)
  const yMid = mix(Math.max(0, ySoleBase + rel.archLift * 0.55), yTopBase, 0.46)
  return yMid + (yTopBase + rel.instepBias + rel.extensor + rel.metKnuckle + rel.sideHollow - rel.ankleCrease - yMid) * edge
}

// 1. CANELA DISTAL E TORNOZELO (curva contínua até o calcâneo e peito do pé + tampa sem moiré!)
function paintLegAndAnkle(put) {
  const pitch = 0.50
  const yBot = 34.0
  const yTop = 142.0

  // Tampa superior limpa e densa por varredura (zero moiré concêntrico!)
  const [xm0, xM0, zb0, zf0] = interpolate(LEG_KEYS, yTop)
  const cx0 = (xm0 + xM0) * 0.5
  const rx0 = (xM0 - xm0) * 0.5
  const zMid0 = (zf0 + zb0) * 0.5
  const rzF0 = zf0 - zMid0
  const rzB0 = zMid0 - zb0
  const capPitch = 0.44
  for (let x = xm0 + 0.15; x <= xM0 - 0.15; x += capPitch) {
    const nx = (x - cx0) / Math.max(1e-4, rx0)
    const e = Math.max(0, 1 - Math.pow(Math.abs(nx), 2.25))
    const edge = Math.pow(e, 0.50)
    const zMin = zMid0 - rzB0 * edge
    const zMax = zMid0 + rzF0 * edge
    for (let z = zMin; z <= zMax; z += capPitch) {
      const distEdge = Math.min(z - zMin, zMax - z, (1 - Math.abs(nx)) * rx0)
      const bevel = smooth(0, 2.2, distEdge)
      const col = shadeSkin({
        nx: nx * 0.15, ny: 0.92, nz: 0.05,
        ao: 0.12 + 0.08 * bevel,
        blush: 0.08,
      })
      put(x, yTop + 0.45 * bevel, z, col[0], col[1], col[2], capPitch, 'pele')
    }
  }

  // Corpo contínuo da canela -> tornozelo -> concordância côncava no calcâneo e peito do pé
  for (let y = yBot; y <= yTop; y += pitch * 0.88) {
    const [xMin, xMax, zBackBase, zFrontBase] = interpolate(LEG_KEYS, y)
    const w = (xMax - xMin) * 0.5
    const cx = (xMin + xMax) * 0.5
    const zMid = (zFrontBase + zBackBase) * 0.5

    // Concordância suave: acima de Y=60 forma o tornozelo; abaixo afunila suavemente para dentro do pé
    const baseBlend = 1 - smooth(34.0, 50.0, y)
    const tuckX = mix(1.0, 0.88, baseBlend)
    const xL = cx - w * tuckX
    const xR = cx + w * tuckX

    // Normal gira suavemente conforme o tornozelo se funde no peito do pé (+Z) e no calcanhar (-Z)
    const instepTilt = smooth(72.0, 38.0, y)

    const sampleFront = f => {
      const x = xR - (xR - xL) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.22))
      const edge = Math.pow(e, 0.50)
      const tibRidge = 1.5 * bell(x / 8.5) * smooth(42, 74, y)
      const medMal = 2.8 * bell(Math.hypot((x - (xR - 4.0)) / 9.0, (y - 64.0) / 10.5))
      const latMal = 2.4 * bell(Math.hypot((x - (xL + 4.0)) / 8.5, (y - 54.0) / 9.5))
      const zF = zMid + (zFrontBase + tibRidge - zMid) * edge + (medMal + latMal) * 0.28
      return [x, zF]
    }
    const sampleBack = f => {
      const x = xL + (xR - xL) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.22))
      const edge = Math.pow(e, 0.50)
      const achilles = 2.8 * bell(x / 7.2) * (1 - smooth(96, 128, y))
      const hollow = -2.4 * (bell((x - 14.0) / 5.5) + bell((x + 14.0) / 5.5)) * smooth(48, 64, y) * (1 - smooth(86, 108, y))
      const zB = zMid + (zBackBase - achilles - hollow - zMid) * edge
      return [x, zB]
    }

    const nodesF = []
    const nodesB = []
    for (let i = 0; i <= 18; i++) nodesF.push(sampleFront(i / 18))
    for (let i = 0; i <= 18; i++) nodesB.push(sampleBack(i / 18))

    stroke2D(nodesF, pitch, (x, z, u) => {
      const fTop = evalFootTopSurface(x, z)
      if (y < 60.0 && y < fTop - 2.4) return
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      // Blend suave de cor e normal perto do contato com o dorso do pé (elimina faixa dura!)
      const contactFade = smooth(fTop + 14.0, fTop - 1.5, y)
      const malBlush = 0.18 * (
        bell(Math.hypot((x - 23.0) / 10.0, (y - 64.0) / 12.0)) +
        bell(Math.hypot((x + 23.0) / 9.5, (y - 54.0) / 11.0))
      )
      const col = shadeSkin({
        nx: nx * 0.62,
        ny: mix(0.32, 0.72, Math.max(instepTilt, contactFade * 0.85)) - 0.28 * side,
        nz: mix(0.66, 0.28, Math.max(instepTilt, contactFade * 0.85)) - 0.36 * side,
        blush: clamp(malBlush + 0.08 * smooth(0.3, 0.9, side), 0, 0.34),
        highlight: 0.24 * bell(x / 9.0) + malBlush * 0.55,
        ao: 0.06 * smooth(0.78, 1.0, side),
        sideShade: smooth(0.72, 1.0, side) * (1 - contactFade * 0.5),
      })
      put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
    })

    stroke2D(nodesB, pitch, (x, z, u) => {
      const fTop = evalFootTopSurface(x, z)
      if (y < 58.0 && y < fTop - 2.2) return
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      const contactFade = smooth(fTop + 12.0, fTop - 1.5, y)
      const hollowAO = (bell((x - 14.0) / 6.0) + bell((x + 14.0) / 6.0)) * smooth(48, 64, y) * (1 - smooth(86, 108, y))
      const achillesHi = bell(x / 6.8) * (1 - smooth(96, 128, y))
      const col = shadeSkin({
        nx: nx * 0.62,
        ny: mix(0.28, 0.62, Math.max(instepTilt, contactFade * 0.85)) - 0.24 * side,
        nz: mix(-0.66, -0.30, Math.max(instepTilt, contactFade * 0.85)) + 0.36 * side,
        blush: clamp(0.14 * achillesHi + 0.08 * smooth(0.4, 0.9, side), 0, 0.30),
        highlight: 0.26 * achillesHi,
        ao: clamp(0.15 * hollowAO + 0.06 * smooth(0.78, 1.0, side), 0, 0.32),
        sideShade: smooth(0.72, 1.0, side) * (1 - contactFade * 0.5),
      })
      put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
    })
  }
}

// 2. CORPO DO PÉ: CALCANHAR -> ARCO MEDIAL -> DORSO -> ANTEPÉ (equador ÚNICO sem vinco lateral!)
function paintFootBody(put) {
  const pitch = 0.48
  const zStart = -53.6
  const zEnd = 136.8

  // Tampa traseira sólida e arredondada no polo do calcanhar (FOOT_KEYS[0] tem largura 3.6mm)
  {
    const [, , yt0, ys0] = interpolate(FOOT_KEYS, zStart)
    const yPole = (yt0 + ys0) * 0.5
    const col = shadeSkin({ nx: 0, ny: 0.14, nz: -0.94, blush: 0.16 })
    const capR = 2.8
    for (let dx = -capR; dx <= capR; dx += 0.28) {
      for (let dy = -capR; dy <= capR; dy += 0.28) {
        const d = Math.hypot(dx, dy)
        if (d > capR) continue
        const pushZ = 0.55 * (d / capR) * (d / capR)
        put(dx, yPole + dy, zStart + pushZ, col[0], col[1], col[2], 0.38, 'pele')
      }
    }
  }

  let z = zStart
  while (z <= zEnd) {
    const isHeelCap = z < -40.0
    const [xMinRaw, xMaxRaw, yTopBase, ySoleBase] = interpolate(FOOT_KEYS, z)
    const [lo, hi] = footFrontBounds(z, xMinRaw, xMaxRaw)
    if (hi - lo < 2.2) {
      z += 0.22
      continue
    }

    const xMin = Math.max(xMinRaw, lo)
    const xMax = Math.min(xMaxRaw, hi)
    const w = (xMax - xMin) * 0.5
    const cx = (xMin + xMax) * 0.5

    // Roll-in local pela distância real até frontCrestZ(x) -> evita degrau reto na base de todos os dedos!
    const frontScaleAt = x => {
      const dFront = frontCrestZ(x) - z
      if (dFront >= 14.0) return 1.0
      return mix(0.84, 1.0, smooth(0.0, 14.0, dFront))
    }

    // EQUADOR ÚNICO COMPARTILHADO ENTRE DORSO E SOLA -> ZERO VINCO HORIZONTAL LATERAL/MEDIAL!
    const yMidAt = (x, rel) => {
      const ySoleEq = Math.max(0.0, ySoleBase + rel.archLift * 0.56)
      return mix(ySoleEq, yTopBase, 0.46)
    }

    const sampleTop = f => {
      const x = xMax - (xMax - xMin) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.15))
      const edge = Math.pow(e, 0.50)
      const rel = footRelief(x, z)
      const yMid = yMidAt(x, rel)
      const yPeak = yTopBase + rel.instepBias + rel.extensor + rel.metKnuckle + rel.sideHollow - rel.ankleCrease
      const yT = yMid + (yPeak - yMid) * edge * frontScaleAt(x)
      return [x, yT]
    }
    const sampleSole = f => {
      const x = xMin + (xMax - xMin) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.38))
      const edge = Math.pow(e, 0.50)
      const rel = footRelief(x, z)
      const yMid = yMidAt(x, rel)
      const yLow = Math.max(0.0, ySoleBase + rel.archLift + rel.ballHollow + rel.heelPad + rel.ballPad)
      const yS = yMid + (yLow - yMid) * edge * frontScaleAt(x)
      return [x, yS]
    }

    const nodesTop = []
    const nodesSole = []
    for (let i = 0; i <= 18; i++) nodesTop.push(sampleTop(i / 18))
    for (let i = 0; i <= 18; i++) nodesSole.push(sampleSole(i / 18))

    const stepPitch = isHeelCap ? Math.max(0.28, pitch * (0.62 + 0.38 * ((z - zStart) / 13.6))) : pitch

    stroke2D(nodesTop, stepPitch, (x, y, u) => {
      const rel = footRelief(x, z)
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      // Normal gira suavemente até 0 no equador (combina perfeitamente com a sola!)
      const edgeRound = Math.pow(smooth(0.65, 1.0, side), 1.2)
      const blush = clamp(
        0.16 * smooth(-53, -32, z) * (1 - smooth(-26, 0, z)) +
        0.12 * smooth(0.3, 0.9, side) +
        0.14 * smooth(0.4, 1.2, rel.metKnuckle),
        0, 0.40
      )
      const col = shadeSkin({
        nx: nx * 0.68,
        ny: mix(0.72, 0.0, edgeRound),
        nz: mix(0.28, 0.05, edgeRound),
        blush,
        sole: 0.14 * edgeRound * (1 - smooth(95, 128, z)) * 0.6,
        vein: rel.veinW * (1 - edgeRound),
        highlight: (0.32 * rel.extensor + 0.24 * rel.metKnuckle) * (1 - edgeRound),
        crease: rel.ankleCrease * 0.55,
        ao: 0.08 * smooth(0.80, 1.0, side),
        sideShade: smooth(0.72, 1.0, side) * 0.65,
      })
      put(x, y, z, col[0], col[1], col[2], stepPitch, 'pele')
    })

    stroke2D(nodesSole, stepPitch, (x, y, u) => {
      const rel = footRelief(x, z)
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      const edgeRound = Math.pow(smooth(0.65, 1.0, side), 1.2)
      const heelZone = 1 - smooth(-22, 6, z)
      const ballZone = smooth(98, 118, z) * (1 - smooth(130, 142, z))
      const archShadow = smooth(0, 14.0, rel.archLift) * (1 - side * 0.40)
      const blush = clamp(0.22 * heelZone + 0.24 * ballZone + 0.10 * smooth(0.65, 1.0, side), 0, 0.46)
      const col = shadeSkin({
        nx: nx * 0.68,
        ny: mix(-0.68, 0.0, edgeRound),
        nz: mix(0.15, 0.05, edgeRound),
        sole: clamp(0.46 * (1 - edgeRound * 0.82), 0, 0.50),
        blush,
        ao: clamp(0.20 * archShadow + 0.08 * smooth(0.80, 1.0, side), 0, 0.36),
        sideShade: smooth(0.72, 1.0, side) * 0.65,
      })
      put(x, y, z, col[0], col[1], col[2], stepPitch, 'pele')
    })

    // Fechamento adaptativo do polo traseiro do calcanhar (zero buraco / anel / pontinho escuro!)
    z += isHeelCap ? Math.max(0.16, 0.38 * Math.sqrt(clamp((z - zStart) / 13.6, 0.06, 1))) : pitch * 0.88
  }
}

// 3. COMISSURAS INTERDIGITAIS RENTES E ESTANQUES (dentro das raízes dos dedos, zero franja dorsal!)
function paintToeWebs(put) {
  const pitch = 0.38
  for (let ti = 0; ti < TOES.length - 1; ti++) {
    const a = TOES[ti]
    const b = TOES[ti + 1]
    const zLow = Math.min(a.joints[0][2], b.joints[0][2]) - 4.8
    const zHigh = Math.min(a.joints[0][2], b.joints[0][2]) - 0.6
    const yMidBase = (a.joints[0][1] + b.joints[0][1]) * 0.5 - 0.8
    const xL = a.joints[0][0] - a.widths[0] * 0.20
    const xR = b.joints[0][0] + b.widths[0] * 0.20
    const rows = 30
    const cols = Math.max(24, Math.ceil(Math.abs(xL - xR) / (pitch * 0.68)))

    for (let i = 0; i <= rows; i++) {
      const f = i / rows // 0 = dobra plantar -> 1 = topo dorsal inclinado
      const z = mix(zLow, zHigh, Math.sin(f * Math.PI * 0.5))
      const yCenter = yMidBase + mix(-3.4, 2.0, f)
      const rHalf = mix(2.2, 1.2, f) * (0.45 + 0.55 * Math.sin(f * Math.PI))
      for (let j = 0; j <= cols; j++) {
        const s = j / cols
        const env = Math.sin(s * Math.PI)
        const x = mix(xR, xL, s)
        const zDip = 1.6 * env * (1 - 0.4 * f)
        for (const sgn of [-1, 1]) {
          const col = shadeSkin({
            nx: (s - 0.5) * 0.30, ny: sgn * 0.65, nz: 0.38,
            blush: 0.14 * (1 - f * 0.5), ao: 0.18 + 0.12 * env,
          })
          put(x, yCenter + sgn * rHalf, z - zDip, col[0], col[1], col[2], pitch, 'pele')
        }
      }
    }
  }
}

// Avalia eixo suave 3D ao longo do dedo do pé (blend longo -> zero anel de articulação!)
function sampleToeAxis(t, s) {
  const { joints, dirs, ups, med, segs } = t
  const nSeg = segs.length
  let run = 0
  for (let k = 0; k < nSeg; k++) {
    const len = segs[k]
    if (s <= run + len || k === nSeg - 1) {
      const local = s - run
      if (k === 0 || s <= 0) {
        return { p: vAdd(joints[0], vScale(dirs[0], s)), dir: dirs[0], med, up: ups[0] }
      }
      const blend = smooth(0, 8.0, local)
      const dir = vNorm(vAdd(vScale(dirs[k - 1], 1 - blend), vScale(dirs[k], blend)))
      const up = vNorm(vAdd(vScale(ups[k - 1], 1 - blend), vScale(ups[k], blend)))
      return { p: vAdd(joints[k], vScale(dirs[k], Math.min(local, len))), dir, med, up }
    }
    run += len
  }
  return { p: joints[nSeg], dir: dirs[nSeg - 1], med, up: ups[nSeg - 1] }
}

// 4. DEDO DO PÉ ANATÔMICO + UNHA 3D SQUOVAL LISA
function paintToe(put, t) {
  const pitch = 0.40
  const { segs, widths, depths, nail, isBig } = t
  const total = t.totalLen
  const sStart = -13.0 // raiz profundamente embutida dentro da bola do pé!

  // Afina suavemente a raiz enterrada para NUNCA vazar para fora da borda medial/lateral do antepé!
  const rootWidth = isBig ? widths[0] * 0.90 : widths[0] * 0.88
  const rootDepth = isBig ? depths[0] * 0.92 : depths[0] * 0.90
  const widthKeys = [[sStart, rootWidth], [-3.0, widths[0] * 0.97], [2.0, widths[0] * 0.99]]
  const depthKeys = [[sStart, rootDepth], [-3.0, depths[0] * 0.97], [2.0, depths[0] * 0.99]]
  let acc = 0
  for (let k = 0; k < segs.length; k++) {
    const len = segs[k]
    widthKeys.push([acc + len * 0.50, mix(widths[k], widths[k + 1], 0.5) * 0.96])
    depthKeys.push([acc + len * 0.50, mix(depths[k], depths[k + 1], 0.5) * 0.96])
    if (k < segs.length - 1) {
      widthKeys.push([acc + len, widths[k + 1] * 1.005])
      depthKeys.push([acc + len, depths[k + 1] * 1.005])
    } else {
      widthKeys.push([total - nail.len * 0.52, widths[k + 1] * 1.01])
      widthKeys.push([total - 2.2, widths[k + 1] * 0.84])
      widthKeys.push([total, 0.0])
      depthKeys.push([total - nail.len * 0.52, depths[k + 1] * 1.00])
      depthKeys.push([total - 2.2, depths[k + 1] * 0.82])
      depthKeys.push([total, 0.0])
    }
    acc += len
  }

  const nailStart = total - nail.len - nail.tipOff
  const nailEnd = total - nail.tipOff
  const domeLen = isBig ? 5.6 : 4.2
  const tipBase = total - domeLen
  const hwTipBase = interpolate(widthKeys, tipBase)[0]
  const hdTipBase = interpolate(depthKeys, tipBase)[0]

  let s = sStart
  while (s <= total) {
    const tipDist = total - s
    const isTipDome = tipDist < domeLen
    const ax = sampleToeAxis(t, Math.min(s, total))
    let hw = Math.max(0.0, interpolate(widthKeys, s)[0])
    let hd = Math.max(0.0, interpolate(depthKeys, s)[0])
    if (isTipDome) {
      const k = Math.pow(clamp(tipDist / domeLen, 0, 1), 0.50)
      hw = hwTipBase * k
      hd = hdTipBase * k
    }

    // Fechamento completo do ápice com pequeno leque de gotas (zero pontinho escuro!)
    if (hw < 0.30 || hd < 0.30) {
      const col = shadeSkin({ nx: 0, ny: 0.25, nz: 0.88, blush: 0.22 })
      for (const lx of [-0.18, 0, 0.18]) {
        for (const ly of [-0.18, 0, 0.18]) {
          const pt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)))
          put(pt[0], pt[1], pt[2], col[0], col[1], col[2], 0.32, 'pele')
        }
      }
      break
    }

    const j1Dist = Math.abs(s - segs[0])
    const knuckleD = 0.45 * bell(j1Dist / 4.2) * (1 - smooth(nailStart - 2, nailStart + 1, s))
    const dorsalCrease = bell((j1Dist - 1.2) / 1.3) * 0.22
    const padPuff = 0.85 * bell((s - (total - nail.len * 0.55)) / (nail.len * 0.52)) * smooth(0.2, 3.2, tipDist)

    const sampleD = f => {
      const u = 2 * f - 1
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.25)), 0.50)
      let ly = (hd * 0.95 + knuckleD - dorsalCrease * 0.12) * arch
      if (s > nailStart - 1.8 && s < nailEnd + 0.4) {
        const vN = (s - nailStart) / nail.len
        const halfWAtV = nail.halfW * (0.86 + 0.14 * Math.sin(clamp(vN, 0, 1) * Math.PI * 0.85))
        const uN = Math.abs(u * hw) / Math.max(1e-4, halfWAtV)
        const bed = smooth(-0.02, 0.05, vN) * (1 - smooth(0.95, 1.02, vN)) * (1 - smooth(0.90, 1.06, uN))
        const cuticleRim = bell(vN / 0.13) * (1 - smooth(0.88, 1.15, uN))
        const latWall = bell((uN - 1.06) / 0.16) * smooth(-0.05, 0.12, vN) * (1 - smooth(0.80, 0.96, vN))
        ly = ly - bed * 0.34 + cuticleRim * 0.22 + latWall * 0.16
      }
      return [u * hw, ly]
    }
    const sampleP = f => {
      const u = 1 - 2 * f
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.20)), 0.50)
      return [u * hw, -(hd * 0.96 + padPuff) * arch]
    }

    const nodesD = []
    const nodesP = []
    for (let i = 0; i <= 12; i++) nodesD.push(sampleD(i / 12))
    for (let i = 0; i <= 12; i++) nodesP.push(sampleP(i / 12))

    const stepPitch = isTipDome ? Math.max(0.20, pitch * (0.52 + 0.48 * (tipDist / domeLen))) : pitch

    stroke2D(nodesD, stepPitch, (lx, ly, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)))
      const isCuticle = s > nailStart - 1.4 && s < nailStart + 0.9 && Math.abs(lx) < nail.halfW * 1.08
      const blush = clamp(0.16 * bell(j1Dist / 4.4) + 0.18 * smooth(total - 14, total - 3, s) + (isCuticle ? 0.18 : 0), 0, 0.42)
      const col = shadeSkin({
        nx: (lx / Math.max(1, hw)) * 0.64, ny: 0.72 - 0.52 * u, nz: 0.30,
        blush, ao: 0.10 * smooth(0.72, 1.0, u), crease: dorsalCrease * 0.32 * (1 - u * 0.5),
        highlight: 0.28 * bell(j1Dist / 4.2), sideShade: smooth(0.68, 1.0, u) * 0.85,
      })
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], stepPitch, 'pele')
    })

    stroke2D(nodesP, stepPitch, (lx, ly, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)))
      const blush = clamp(0.22 * smooth(total - 16, total - 2, s) + 0.10 * smooth(0.3, 0.9, u), 0, 0.42)
      const col = shadeSkin({
        nx: (lx / Math.max(1, hw)) * 0.60, ny: -0.68 + 0.50 * u, nz: 0.22,
        sole: 0.32 * (1 - u * 0.5), blush, ao: 0.14 * smooth(0.70, 1.0, u) + 0.10 * (1 - smooth(-6, 8, s)),
        sideShade: smooth(0.68, 1.0, u) * 0.85,
      })
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], stepPitch, 'pele')
    })

    s += isTipDome ? Math.max(0.10, 0.26 * Math.sqrt(clamp(tipDist / domeLen, 0.04, 1))) : pitch * 0.82
  }

  // Tampa frontal sólida no ápice de cada dedo (garante zero furo mesmo se s ultrapassar total!)
  {
    const axTip = sampleToeAxis(t, total)
    const tipCol = shadeSkin({ nx: 0, ny: 0.22, nz: 0.92, blush: 0.22 })
    const capR = isBig ? 2.6 : 1.7
    for (let lx = -capR; lx <= capR; lx += 0.24) {
      for (let ly = -capR; ly <= capR; ly += 0.24) {
        const d = Math.hypot(lx, ly)
        if (d > capR) continue
        const pushF = -0.35 * (d / capR) * (d / capR)
        const pt = vAdd(axTip.p, vAdd(vAdd(vScale(axTip.med, lx), vScale(axTip.up, ly)), vScale(axTip.dir, pushF)))
        put(pt[0], pt[1], pt[2], tipCol[0], tipCol[1], tipCol[2], 0.30, 'pele')
      }
    }
  }

  // 4b. UNHA 3D SQUOVAL ESCULPIDA (camada 'unhas' independente -> permite trocar cor do esmalte ao vivo!)
  const nPitch = 0.18
  const nLen = Math.max(2.6, nail.len - 0.50)
  for (let vN = 0.0; vN <= 1.0; vN += nPitch / nLen) {
    const sPos = nailStart + vN * nLen
    const ax = sampleToeAxis(t, Math.min(sPos, total - 1.15))
    const tipDistN = total - sPos
    const kDome = tipDistN < domeLen ? Math.pow(clamp(tipDistN / domeLen, 0, 1), 0.50) : 1.0
    const hdBase = Math.max(1.8, interpolate(depthKeys, Math.min(sPos, tipBase))[0])
    const hd = tipDistN < domeLen ? Math.max(1.6, hdTipBase * (0.38 + 0.62 * kDome)) : hdBase

    const proxRound = smooth(0.0, 0.24, vN)
    const distCurve = Math.max(0.0, 1 - Math.pow(smooth(0.66, 1.0, vN), 1.85))
    const halfW = nail.halfW * (0.80 + 0.20 * proxRound) * Math.max(0.14, Math.pow(distCurve, 0.44))
    const longLift = 0.34 * Math.sin(vN * Math.PI * 0.90)

    const nodes = []
    for (let i = 0; i <= 18; i++) {
      const u = 2 * (i / 18) - 1
      const lx = u * halfW
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.25)), 0.52)
      const yBase = hd * 0.91 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lx / Math.max(1, widths.at(-1))), 2.25)), 0.5)
      const edgeTuck = 0.16 * Math.pow(Math.abs(u), 4) + 0.12 * smooth(0.84, 1.0, vN)
      const ly = yBase + 0.44 + longLift * (0.45 + 0.55 * arch) - edgeTuck
      nodes.push([lx, ly])
    }

    const rowPitch = vN > 0.68 ? 0.13 : nPitch
    stroke2D(nodes, rowPitch, (lx, ly, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)))
      const lunulaMask = (1 - smooth(0.10, 0.28, vN + 0.14 * u * u)) * (1 - smooth(0.55, 0.85, u))
      const freeEdge = smooth(0.76, 0.92, vN - 0.04 * (1 - u * u))
      let col = mixRGB(NAIL.bed, NAIL.cuticle, (1 - smooth(0.0, 0.14, vN)) * 0.42)
      col = mixRGB(col, NAIL.lunula, lunulaMask * 0.80)
      col = mixRGB(col, NAIL.tip, freeEdge * 0.80)
      col = mixRGB(col, SKIN.deep, smooth(0.86, 1.0, u) * 0.18)
      const spec = bell((lx + halfW * 0.22) / (halfW * 0.34)) * bell((vN - 0.46) / 0.32)
      col = mixRGB(col, NAIL.shine, clamp(spec * 0.65, 0, 0.72))
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], rowPitch, 'unhas')
    })
  }
}

export function paintFoot(put) {
  paintLegAndAnkle(put)
  paintFootBody(put)
  paintToeWebs(put)
  for (const t of TOES) paintToe(put, t)
}
