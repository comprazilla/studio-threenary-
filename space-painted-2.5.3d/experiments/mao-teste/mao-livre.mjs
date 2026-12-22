// Escultura e pintura espacial 3D procedural da mão direita (ZERO imagem de referência,
// ZERO primitivas, ZERO anéis 2*PI + sin/cos empilhados, ZERO reuso de malha 1650v).
// Cada superfície nasce de curvas Catmull-Rom dorsais e palmares contínuas unidas nas margens.
import {
  SKIN, NAIL, bell, clamp, fade, interpolate, mix, mixRGB, smooth, stroke2D,
  vAdd, vScale, vNorm,
} from './paleta-mao.mjs'
import { DIGITS, palmArchZ } from './anatomia-mao.mjs'

// Linha superior orgânica da crista metacarpal acompanhando suavemente os 4 nós MCP
function topCrestY(x) {
  const pts = [
    [-37.5, 73.5],
    [-30.0, 81.2], // mindinho
    [-21.5, 84.0], // comissura anelar-mindinho
    [-13.0, 90.0], // anelar
    [ -3.5, 90.6], // comissura médio-anelar
    [  6.0, 94.2], // médio (ápice)
    [ 15.8, 90.4], // comissura indicador-médio
    [ 24.8, 89.6], // indicador
    [ 34.4, 82.8], // borda radial do indicador
  ]
  if (x <= pts[0][0]) return pts[0][1]
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1]
  return interpolate(pts, x)[0]
}

// Largura lateral anatômica da mão/punho/antebraço em função de y
// [y, xMin (ulnar -X), xMax (radial +X), zPalmarBase, zDorsalBase]
const PALM_KEYS = [
  [-58.0, -24.0, 24.0, 16.0, -17.0], // base do coto do antebraço (chanfro suave)
  [-52.0, -26.8, 27.2, 18.2, -19.2], // antebraço distal
  [-32.0, -26.0, 26.5, 17.2, -18.2],
  [-12.0, -24.0, 24.6, 15.2, -16.2], // afunilamento gracioso para o punho
  [  0.0, -23.6, 24.0, 13.8, -14.8], // dobra do punho (carpo)
  [ 10.0, -25.4, 27.0, 14.2, -15.0], // base do carpo alargando
  [ 22.0, -28.4, 32.8, 14.4, -15.4], // eminência tenar (+X) e hipotenar (-X)
  [ 36.0, -31.8, 36.2, 13.8, -15.4], // curva orgânica onde o polegar nasce da tenar
  [ 50.0, -34.2, 35.8, 13.2, -15.2], // lado radial macio (sem parede reta atrás do polegar)
  [ 62.0, -35.8, 34.8, 12.6, -14.8], // transição macia para 1ª comissura
  [ 72.0, -36.8, 34.0, 11.8, -14.2],
  [ 80.5, -35.4, 33.4, 10.8, -13.2], // nível do nó do mindinho
  [ 88.0, -27.5, 31.8,  9.6, -11.6], // nós anelar/indicador
  [ 94.2, -11.0, 20.5,  8.6, -10.4], // ápice do nó médio
]

// Relevo anatômico orgânico das superfícies palmar (+Z) e dorsal (-Z) da palma
function palmRelief(x, y) {
  const arch = palmArchZ(x)

  // --- FACE PALMAR (+Z) ---
  // Eminência tenar (almofada carnuda do polegar, em +X, y=12..62)
  const tx = (x - 20.8) / 18.2
  const ty = (y - 36.0) / 23.0
  const thenar = 6.2 * bell(Math.hypot(tx * 0.90, ty - 0.14 * tx)) * smooth(4, 18, y) * (1 - smooth(62, 78, y))

  // Eminência hipotenar (almofada alongada ulnar -X, y=10..78)
  const hx = (x + 21.8) / 13.2
  const hy = (y - 44.0) / 29.0
  const hypothenar = 3.7 * bell(Math.hypot(hx, hy)) * smooth(4, 16, y) * (1 - smooth(72, 84, y))

  // Depressão central côncava macia da palma
  const hollow = -2.6 * bell(Math.hypot((x - 1.5) / 15.8, (y - 52.0) / 21.5)) * smooth(14, 30, y) * (1 - smooth(74, 86, y))

  // Almofadas metacarpais distais sob a base dos 4 dedos
  const padY = smooth(64, 78, y) * (1 - smooth(88, 95, y))
  const pad = 2.0 * (
    bell((x - 24.8) / 9.2) * bell((y - 80.5) / 8.0) +
    bell((x - 6.0) / 9.5) * bell((y - 84.5) / 8.0) +
    bell((x + 13.0) / 9.0) * bell((y - 81.2) / 7.8) +
    bell((x + 29.0) / 8.0) * bell((y - 74.5) / 7.2)
  ) * padY

  // Linhas palmares orgânicas (suaves, curvas e com pontas esmaecidas — sem traço duro!)
  const tLife = clamp((y - 16) / 56, 0, 1)
  const lifeTargetX = 3.5 + 17.5 * Math.sin(tLife * Math.PI * 0.72) + 2.0 * tLife
  const lifeFade = smooth(15, 28, y) * (1 - smooth(60, 74, y))
  const lifeCrease = bell((x - lifeTargetX) / 1.9) * lifeFade * 0.72

  const tHeart = clamp((x + 32) / 48, 0, 1)
  const heartTargetY = 67.5 + 10.5 * Math.pow(tHeart, 1.35) + 1.5 * Math.sin(tHeart * Math.PI)
  const heartFade = smooth(-34, -22, x) * (1 - smooth(8, 20, x))
  const heartCrease = bell((y - heartTargetY) / 1.8) * heartFade * 0.68

  const tHead = clamp((18 - x) / 42, 0, 1)
  const headTargetY = 66.5 - 12.0 * Math.sin(tHead * Math.PI * 0.68)
  const headFade = smooth(-24, -10, x) * (1 - smooth(10, 22, x))
  const headCrease = bell((y - headTargetY) / 1.8) * headFade * 0.52

  // Vincos delicados do punho (suaves, integrados ao carpo)
  const wristC1 = bell((y - 0.5) / 1.9) * bell(x / 22.0) * 0.48
  const wristC2 = bell((y - 7.5) / 1.8) * bell(x / 21.0) * 0.34

  // Tendões flexores suaves no antebraço/punho
  const flexTendon = (0.72 * bell((x - 1.5) / 2.8) + 0.54 * bell((x - 7.5) / 2.6)) * smooth(-42, -16, y) * (1 - smooth(-2, 10, y))

  const palmarCrease = clamp(lifeCrease + heartCrease + headCrease + wristC1 + wristC2, 0, 0.85)
  const zP = arch + thenar + hypothenar + hollow + pad + flexTendon - palmarCrease * 0.52

  // --- FACE DORSAL (-Z) ---
  // 4 tendões extensores sutis irradiando do punho até os nós MCP
  const tMask = smooth(4, 20, y) * (1 - smooth(78, 92, y))
  const tendonRidge = (x0, x1, y1) => {
    const f = clamp((y - 2) / Math.max(1, y1 - 2), 0, 1)
    const txLine = mix(x0, x1, f)
    return bell((x - txLine) / 2.8) * smooth(0, 0.28, f) * (1 - smooth(0.84, 1.0, f))
  }
  const extensor = (
    tendonRidge(5.5, 24.8, 88.5) +
    tendonRidge(2.0, 6.0, 93.2) +
    tendonRidge(-2.0, -13.0, 89.2) +
    tendonRidge(-6.0, -29.5, 80.2)
  ) * tMask * 0.92

  // 4 nós metacarpais (MCP knuckles) arredondados
  const knuckle = (
    bell(Math.hypot((x - 24.8) / 8.0, (y - 87.5) / 7.4)) * 1.9 +
    bell(Math.hypot((x - 6.0) / 8.4, (y - 92.0) / 7.8)) * 2.2 +
    bell(Math.hypot((x + 13.0) / 7.8, (y - 88.2) / 7.4)) * 1.8 +
    bell(Math.hypot((x + 29.8) / 7.0, (y - 79.6) / 6.8)) * 1.5
  )

  // Estiloides suaves do punho
  const ulnarStyloid = 1.65 * bell(Math.hypot((x + 19.5) / 5.8, (y - 1.5) / 6.8))
  const radialStyloid = 1.10 * bell(Math.hypot((x - 20.5) / 5.8, (y - 4.5) / 6.8))

  // Vales suaves entre metacarpos
  const interVal = (
    bell((x - 15.5) / 4.4) +
    bell((x + 3.5) / 4.6) +
    bell((x + 21.5) / 4.2)
  ) * smooth(34, 52, y) * (1 - smooth(72, 86, y)) * 0.62

  // Veias dorsais orgânicas e muito sutis (curvas sinuosas naturais)
  const tv = clamp((y - 12) / 60, 0, 1)
  const vCurve1 = 4.0 + 13.5 * Math.pow(tv, 1.15) + 3.2 * Math.sin(tv * Math.PI * 1.4)
  const vCurve2 = -1.5 - 11.5 * Math.pow(tv, 1.05) + 2.8 * Math.sin(tv * Math.PI * 1.6 + 0.8)
  const vein1 = bell((x - vCurve1) / 2.2) * smooth(12, 26, y) * (1 - smooth(60, 74, y))
  const vein2 = bell((x - vCurve2) / 2.1) * smooth(16, 30, y) * (1 - smooth(58, 72, y))
  const vFade = smooth(18, 30, y) * (1 - smooth(60, 72, y))
  const veinW = clamp(Math.max(vein1, vein2) * 0.72 * vFade, 0, 1)

  const zD = arch - extensor - knuckle - ulnarStyloid - radialStyloid + interVal - veinW * 0.18

  return {
    zP, zD, thenar, hypothenar, hollow, pad,
    palmarCrease, extensor, knuckle, interVal, veinW, ulnarStyloid,
  }
}

// Pintura rica com luz de estúdio espacial + rubor arterial + azulado sutil das veias
function shadeSkin(info) {
  const {
    nx = 0, ny = 0, nz = 0,
    blush = 0,
    ao = 0,
    crease = 0,
    vein = 0,
    knuckleLight = 0,
    sideShade = 0,
  } = info

  const lDot = clamp(nx * 0.34 + ny * 0.42 + nz * 0.62, -1, 1)
  const lit = 0.50 + 0.36 * lDot
  let col = lit >= 0.5
    ? mixRGB(SKIN.base, SKIN.light, clamp((lit - 0.5) * 1.8, 0, 0.68))
    : mixRGB(SKIN.base, SKIN.shade, clamp((0.5 - lit) * 1.45, 0, 0.62))

  col = mixRGB(col, SKIN.shade, clamp(sideShade * 0.36, 0, 0.40))
  col = mixRGB(col, SKIN.blush, clamp(blush, 0, 0.52))
  col = mixRGB(col, SKIN.light, clamp(knuckleLight * 0.30, 0, 0.34))
  if (vein > 0.02) col = mixRGB(col, SKIN.vein, clamp(vein * 0.16, 0, 0.18))
  col = mixRGB(col, SKIN.deep, clamp(ao, 0, 0.54))
  col = mixRGB(col, SKIN.crease, clamp(crease * 0.44, 0, 0.46))
  return col
}

// Limites suaves da crista superior da palma (precisão fina de 0.1mm -> zero degrau!)
function palmTopBounds(y, xMin, xMax) {
  if (y <= 73.5) return [xMin, xMax]
  let lo = xMin, hi = xMax
  while (lo < hi && topCrestY(lo) < y) lo += 0.12
  while (hi > lo && topCrestY(hi) < y) hi -= 0.12
  return [lo, hi]
}

// 1. ANTEBRAÇO, PUNHO E PALMA CONTÍNUOS (sem degrau na linha dos nós MCP!)
function paintForearmAndPalm(put) {
  const pitch = 0.54
  const yStart = -58.0
  const yEnd = 93.8

  // 1a. Tampa macia do coto do antebraço (y = -58)
  const [xm0, xM0, zp0, zd0] = interpolate(PALM_KEYS, yStart)
  for (let t = 0.06; t <= 1.0; t += 0.04) {
    const hwL = Math.abs(xm0) * t
    const hwR = xM0 * t
    const zP = zp0 * t
    const zD = zd0 * t
    const yCap = yStart - 1.2 * (1 - t * t)
    const nodesP = [[hwR, 0], [hwR * 0.85, zP * 0.72], [hwR * 0.35, zP], [0, zP * 1.02], [-hwL * 0.35, zP], [-hwL * 0.85, zP * 0.72], [-hwL, 0]]
    const nodesD = [[-hwL, 0], [-hwL * 0.85, zD * 0.72], [-hwL * 0.35, zD], [0, zD * 1.02], [hwR * 0.35, zD], [hwR * 0.85, zD * 0.72], [hwR, 0]]
    for (const nodes of [nodesP, nodesD]) {
      stroke2D(nodes, pitch * 1.02, (x, z) => {
        const col = shadeSkin({ nx: 0, ny: -0.9, nz: z > 0 ? 0.2 : -0.2, ao: 0.22 * (1 - t) + 0.08, blush: 0.14 })
        put(x, yCap, z, col[0], col[1], col[2], pitch * 1.02, 'pele')
      })
    }
  }

  // 1b. Corpo contínuo do antebraço -> punho -> palma
  for (let y = yStart; y <= yEnd; y += pitch * 0.90) {
    const [xMinRaw, xMaxRaw, zpBase, zdBase] = interpolate(PALM_KEYS, y)
    const [lo, hi] = palmTopBounds(y, xMinRaw, xMaxRaw)
    if (hi - lo < 2.2) continue
    const xMin = Math.max(xMinRaw, lo)
    const xMax = Math.min(xMaxRaw, hi)

    // Recuo macio no topo da palma para encaixar suavemente dentro dos nós MCP sem criar prateleira
    const topTuck = y > 76 ? smooth(76, 94, y) : 0
    const capBlend = mix(1.0, 0.82, topTuck)

    const w = (xMax - xMin) * 0.5
    const cx = (xMin + xMax) * 0.5
    const zP0 = zpBase * capBlend
    const zD0 = zdBase * capBlend

    const sampleP = f => {
      const x = xMax - (xMax - xMin) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.35))
      const edgeDrop = Math.pow(e, 0.52)
      const rel = palmRelief(x, y)
      const zMid = palmArchZ(x)
      return [x, zMid + (zP0 + rel.zP - zMid) * edgeDrop]
    }
    const sampleD = f => {
      const x = xMin + (xMax - xMin) * f
      const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.35))
      const edgeDrop = Math.pow(e, 0.52)
      const rel = palmRelief(x, y)
      const zMid = palmArchZ(x)
      return [x, zMid + (zD0 + rel.zD - zMid) * edgeDrop]
    }

    const nodesP = []
    const nodesD = []
    for (let i = 0; i <= 15; i++) nodesP.push(sampleP(i / 15))
    for (let i = 0; i <= 15; i++) nodesD.push(sampleD(i / 15))

    stroke2D(nodesP, pitch, (x, z, u) => {
      const rel = palmRelief(x, y)
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      const blush = clamp(
        0.15 * smooth(0, 4.8, rel.thenar) +
        0.13 * smooth(0, 3.2, rel.hypothenar) +
        0.16 * smooth(0.4, 2.0, rel.pad) +
        0.09 * smooth(0.3, 0.9, side),
        0, 0.44
      )
      const ao = clamp(0.14 * Math.max(0, -rel.hollow / 2.6) + 0.12 * smooth(0.76, 1.0, side) + 0.08 * smooth(-58, -48, y) * (1 - smooth(-48, -32, y)), 0, 0.38)
      const col = shadeSkin({
        nx: nx * 0.68, ny: 0.25, nz: 0.75 - 0.52 * side,
        blush, ao, crease: rel.palmarCrease * 0.72,
        knuckleLight: 0.20 * smooth(0.4, 2.0, rel.thenar) + 0.14 * smooth(0.5, 2.0, rel.pad),
        sideShade: smooth(0.70, 1.0, side),
      })
      put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
    })

    stroke2D(nodesD, pitch, (x, z, u) => {
      const rel = palmRelief(x, y)
      const side = Math.abs(2 * u - 1)
      const nx = (x - cx) / Math.max(1, w)
      const blush = clamp(0.20 * smooth(0.4, 2.0, rel.knuckle) + 0.08 * smooth(0.4, 0.9, side), 0, 0.34)
      const ao = clamp(0.13 * rel.interVal + 0.09 * smooth(0.78, 1.0, side), 0, 0.30)
      const col = shadeSkin({
        nx: nx * 0.68, ny: 0.32, nz: -0.68 + 0.48 * side,
        blush, ao, vein: rel.veinW,
        knuckleLight: 0.42 * smooth(0.3, 1.8, rel.knuckle) + 0.32 * rel.extensor + 0.30 * rel.ulnarStyloid,
        sideShade: smooth(0.70, 1.0, side),
      })
      put(x, y, z, col[0], col[1], col[2], pitch, 'pele')
    })
  }
}

// Helper exato: devolve [zMid, zPalmar, zDorsal] da própria palma em (x, y) para encaixes 100% invisíveis!
function palmSurfaceAt(x, y) {
  const [xMinRaw, xMaxRaw, zpBase, zdBase] = interpolate(PALM_KEYS, y)
  const [lo, hi] = palmTopBounds(y, xMinRaw, xMaxRaw)
  const xMin = Math.max(xMinRaw, lo)
  const xMax = Math.min(xMaxRaw, hi)
  const topTuck = y > 76 ? smooth(76, 94, y) : 0
  const capBlend = mix(1.0, 0.82, topTuck)
  const f = clamp((x - xMin) / Math.max(1e-4, xMax - xMin), 0, 1)
  const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.35))
  const edgeDrop = Math.pow(e, 0.52)
  const rel = palmRelief(x, y)
  const zMid = palmArchZ(x)
  const zP = zMid + (zpBase * capBlend + rel.zP - zMid) * edgeDrop
  const zD = zMid + (zdBase * capBlend + rel.zD - zMid) * edgeDrop
  return { zMid: (zP + zD) * 0.5, zP, zD, zHalf: Math.max(0.8, (zP - zD) * 0.5), xMin, xMax }
}

// 2. COMISSURAS INTERDIGITAIS RENTES E ESTANQUES (dentro dos dedos, zero franja no dorso!)
function paintInterdigitalWeb(put, leftDigit, rightDigit) {
  const pitch = 0.42
  const pA = leftDigit.joints[0]
  const pB = rightDigit.joints[0]
  const dA = leftDigit.dirs[0]
  const dB = rightDigit.dirs[0]
  const yLow = Math.min(pA[1], pB[1]) - 6.0
  const yHigh = Math.min(pA[1], pB[1]) - 1.4
  const rows = 44
  const cols = 28

  for (let i = 0; i <= rows; i++) {
    const f = i / rows // 0 = dobra palmar inferior -> 1 = rampa dorsal macia
    const yWeb = mix(yLow, yHigh, Math.sin(f * Math.PI * 0.5))
    const zP = mix(6.4, -1.2, Math.pow(f, 0.9))
    const zD = mix(-1.8, -6.8, Math.pow(f, 0.9))
    const xL = pA[0] + dA[0] * (yWeb - pA[1]) - leftDigit.widths[0] * 0.08
    const xR = pB[0] + dB[0] * (yWeb - pB[1]) + rightDigit.widths[0] * 0.08

    for (let j = 0; j <= cols; j++) {
      const s = j / cols
      const x = mix(xR, xL, s)
      const env = Math.sin(s * Math.PI)
      const dip = 2.8 * env * (1 - 0.45 * f)
      const y = yWeb - dip
      const arch = palmArchZ(x) * 0.45
      const zMid = mix(zP, zD, f) + arch
      const rHalf = mix(3.2, 2.0, env) * (0.45 + 0.55 * Math.sin(f * Math.PI))
      for (const sgn of [-1, 1]) {
        const col = shadeSkin({
          nx: (s - 0.5) * 0.30, ny: 0.38, nz: sgn * 0.62,
          blush: 0.14 * (1 - f * 0.5), ao: 0.16 + 0.10 * env,
        })
        put(x, y, zMid + sgn * rHalf, col[0], col[1], col[2], pitch, 'pele')
      }
    }
  }
}

// 3. PRIMEIRA COMISSURA ESTANQUE E LISA (ancoragem exata na palma e no polegar, crista arredondada contínua!)
function paintFirstWeb(put, thumb, index) {
  const pitch = 0.48
  const rows = 200 // sobreposição generosa ao longo da sela -> zero estrias horizontais mesmo em zoom 2.8x
  const cols = 48

  const samplePalmAnchor = f => {
    const y = mix(30.0, 81.0, f)
    const [ , xMaxRaw ] = interpolate(PALM_KEYS, y)
    const x = xMaxRaw - mix(5.8, 3.6, f)
    const ps = palmSurfaceAt(x, y)
    return { x, y, zMid: ps.zMid, zHalf: ps.zHalf * 0.88 }
  }

  const sampleThumbAnchor = f => {
    const s = mix(0.0, thumb.segs[0] + 4.5, f)
    const ax = sampleDigitAxis(thumb, s)
    const zHalf = mix(thumb.depths[0] * 0.82, thumb.depths[1] * 0.68, f)
    const p = vAdd(ax.p, vScale(ax.rad, -mix(3.2, 2.0, f)))
    return { x: p[0], y: p[1], zMid: p[2], zHalf }
  }

  for (let i = 0; i <= rows; i++) {
    const f = i / rows
    const a = samplePalmAnchor(f)
    const b = sampleThumbAnchor(f)
    const freeEdge = smooth(0.35, 1.0, f)
    const saddleDip = 11.2 * Math.pow(f, 1.45)

    // Afunilamento contínuo suave até fechar no ápice sem degrau nem estrias
    const topBlend = smooth(0.72, 1.0, f)
    const zClose = Math.pow(Math.max(0.0, 1 - topBlend * topBlend), 0.55)
    const yRoll = topBlend * topBlend * 1.45

    for (let j = 0; j <= cols; j++) {
      const s = j / cols
      const env = Math.sin(s * Math.PI)
      const x = mix(a.x, b.x, smooth(0, 1, s))
      const y = mix(a.y, b.y, s) - saddleDip * env + yRoll * mix(0.95, 0.45, env)
      const zMid = mix(a.zMid, b.zMid, smooth(0, 1, s))
      const baseHalf = mix(a.zHalf, b.zHalf, s)
      const midPinch = mix(1.0, 0.56 + 0.44 * (1 - env), freeEdge)
      const zHalf = baseHalf * midPinch * zClose

      if (zHalf < 0.14) {
        const col = shadeSkin({ nx: 0.44, ny: 0.68, nz: 0.0, blush: 0.14, ao: 0.08 * env })
        put(x, y, zMid, col[0], col[1], col[2], pitch, 'pele')
      } else {
        for (const sgn of [-1, 1]) {
          const col = shadeSkin({
            nx: mix(0.24, 0.58, s),
            ny: 0.25 + 0.40 * topBlend,
            nz: sgn * (0.72 - 0.50 * topBlend),
            blush: 0.11 * (1 - f * 0.35) + 0.08 * env,
            ao: 0.11 * env * freeEdge,
          })
          put(x, y, zMid + sgn * zHalf, col[0], col[1], col[2], pitch, 'pele')
        }
      }
    }
  }

  // Ponte palmar macia da eminência tenar (funde a base inferior do polegar com a palma sem corte de salsicha!)
  const pIndex = index.joints[0]
  if (pIndex) {
    const tRows = 44
    const tCols = 24
    for (let i = 0; i <= tRows; i++) {
      const f = i / tRows
      const y = mix(10.0, 44.0, f)
      const xAnchor = interpolate(PALM_KEYS, y)[1] - 12.0
      const ps = palmSurfaceAt(xAnchor, y)
      const axT = sampleDigitAxis(thumb, mix(-8.0, 16.0, f))
      const b = vAdd(axT.p, vScale(axT.palm, thumb.depths[0] * 0.68))
      for (let j = 0; j <= tCols; j++) {
        const s = j / tCols
        const env = Math.sin(s * Math.PI)
        const x = mix(xAnchor, b[0], s)
        const yy = mix(y, b[1], s)
        const z = mix(ps.zP - 0.6, b[2] - 0.5, s) + 1.4 * env * Math.sin(f * Math.PI)
        const col = shadeSkin({ nx: 0.30 + 0.25 * s, ny: 0.18, nz: 0.78, blush: 0.16 * env, ao: 0.04 })
        put(x, yy, z, col[0], col[1], col[2], pitch, 'pele')
      }
    }
  }
}

// Avalia linha central 3D e referencial suave ao longo do dedo
function sampleDigitAxis(d, s) {
  const { joints, dirs, palms, rad, segs } = d
  const s0 = segs[0]
  const s1 = s0 + segs[1]
  const total = s1 + segs[2]

  if (s <= 0) {
    return { p: vAdd(joints[0], vScale(dirs[0], s)), dir: dirs[0], rad, palm: palms[0] }
  }
  if (s <= s0) {
    return { p: vAdd(joints[0], vScale(dirs[0], s)), dir: dirs[0], rad, palm: palms[0] }
  }
  if (s <= s1) {
    const local = s - s0
    const blend = smooth(0, 7.0, local)
    const dir = vNorm(vAdd(vScale(dirs[0], 1 - blend), vScale(dirs[1], blend)))
    const palm = vNorm(vAdd(vScale(palms[0], 1 - blend), vScale(palms[1], blend)))
    return { p: vAdd(joints[1], vScale(dirs[1], local)), dir, rad, palm }
  }
  const local = s - s1
  const blend = smooth(0, 6.0, local)
  const dir = vNorm(vAdd(vScale(dirs[1], 1 - blend), vScale(dirs[2], blend)))
  const palm = vNorm(vAdd(vScale(palms[1], 1 - blend), vScale(palms[2], blend)))
  return { p: vAdd(joints[2], vScale(dirs[2], Math.min(local, segs[2]))), dir, rad, palm, uTotal: clamp(s / total, 0, 1) }
}

// 4. DEDO ANATÔMICO COMPLETO (raiz profunda sem degrau, polpa fechada sem furo e unha lisa 3D!)
function paintDigit(put, d) {
  const pitch = 0.44
  const { segs, widths, depths, nail, isThumb } = d
  const s0 = segs[0]
  const s1 = s0 + segs[1]
  const total = d.totalLen

  // Polegar nasce bem fundo dentro do músculo tenar (-12mm -> ZERO corte vertical na base!)
  const sStart = isThumb ? -12.0 : -11.0

  const widthKeys = isThumb ? [
    [-12.0, widths[0] * 0.65],
    [  0.0, widths[0] * 0.96],
    [ 14.0, widths[0] * 1.02],
    [s0 * 0.72, widths[0] * 0.94],
    [s0,        widths[1] * 1.04],
    [s0 + segs[1] * 0.50, mix(widths[1], widths[2], 0.5) * 0.92],
    [s1,        widths[2] * 1.02],
    [total - nail.len * 0.52, widths[3] * 0.99],
    [total - 2.8, widths[3] * 0.84],
    [total,       0.0],
  ] : [
    [-11.0, widths[0] * 0.84],
    [  0.0, widths[0] * 0.98],
    [s0 * 0.48, widths[0] * 0.88],
    [s0,        widths[1] * 1.04],
    [s0 + segs[1] * 0.50, mix(widths[1], widths[2], 0.5) * 0.91],
    [s1,        widths[2] * 1.03],
    [total - nail.len * 0.52, widths[3] * 0.99],
    [total - 2.8, widths[3] * 0.84],
    [total,       0.0],
  ]

  const depthKeys = isThumb ? [
    [-12.0, depths[0] * 0.62],
    [  0.0, depths[0] * 0.94],
    [ 14.0, depths[0] * 1.02],
    [s0 * 0.72, depths[0] * 0.95],
    [s0,        depths[1] * 1.04],
    [s0 + segs[1] * 0.50, mix(depths[1], depths[2], 0.5) * 0.91],
    [s1,        depths[2] * 1.02],
    [total - nail.len * 0.50, depths[3] * 0.98],
    [total - 2.8, depths[3] * 0.83],
    [total,       0.0],
  ] : [
    [-11.0, depths[0] * 0.80],
    [  0.0, depths[0] * 0.98],
    [s0 * 0.48, depths[0] * 0.90],
    [s0,        depths[1] * 1.03],
    [s0 + segs[1] * 0.50, mix(depths[1], depths[2], 0.5) * 0.90],
    [s1,        depths[2] * 1.02],
    [total - nail.len * 0.50, depths[3] * 0.98],
    [total - 2.8, depths[3] * 0.83],
    [total,       0.0],
  ]

  const nailStart = total - nail.len - nail.tipOff
  const nailEnd = total - nail.tipOff
  const tipBase = total - 6.8
  const hwTipBase = interpolate(widthKeys, tipBase)[0]
  const hdTipBase = interpolate(depthKeys, tipBase)[0]

  // Passos adaptativos: mais finos perto da ponta digital para fechar o domo sem furo nem pontinho preto!
  let s = sStart
  while (s <= total) {
    const tipDist = total - s
    const isTipDome = tipDist < 6.8
    const ax = sampleDigitAxis(d, Math.min(s, total))
    let hw = Math.max(0.0, interpolate(widthKeys, s)[0])
    let hd = Math.max(0.0, interpolate(depthKeys, s)[0])

    if (isTipDome) {
      const k = Math.pow(clamp(tipDist / 6.8, 0, 1), 0.52)
      hw = hwTipBase * k
      hd = hdTipBase * k
    }

    const dPIP = Math.abs(s - s0)
    const dDIP = Math.abs(s - s1)
    const knuckleBumpD = (0.95 * bell(dPIP / 4.4) + 0.65 * bell(dDIP / 3.8)) * (1 - smooth(total - nail.len - 2, total - nail.len + 1, s))
    const dorsalWrinkle = (
      bell((dPIP - 1.6) / 1.1) * 0.42 +
      bell((dPIP - 3.6) / 1.0) * 0.25 +
      bell((dDIP - 1.4) / 0.95) * 0.34
    ) * smooth(0.4, 3.0, tipDist)
    const palmarCrease = (
      bell((s - (isThumb ? s0 : 3.5)) / 1.4) * 0.38 +
      bell((s - (s0 - 1.3)) / 1.2) * 0.58 +
      bell((s - (s0 + 1.5)) / 1.1) * 0.42 +
      bell((s - (s1 - 0.3)) / 1.15) * 0.54
    )

    const padPuff = 1.05 * bell((s - (total - nail.len * 0.56)) / (nail.len * 0.54)) * smooth(0.2, 4.2, tipDist)

    if (hw < 0.32 || hd < 0.32) {
      const col = shadeSkin({ nx: 0, ny: 0.72, nz: 0.35, blush: 0.22 })
      put(ax.p[0], ax.p[1], ax.p[2], col[0], col[1], col[2], pitch * 0.95, 'pele')
      break
    }

    const sampleP = f => {
      const u = 1 - 2 * f
      const arch = Math.pow(Math.max(0, 1 - u * u), 0.54)
      const zP = (hd * 1.04 + padPuff - palmarCrease * 0.36) * arch
      return [u * hw, zP]
    }
    const sampleD = f => {
      const u = 2 * f - 1
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.30)), 0.50)
      let zD = -(hd * 0.95 + knuckleBumpD - dorsalWrinkle * 0.18) * arch
      if (s > nailStart - 2.2 && s < nailEnd + 0.5) {
        const vN = (s - nailStart) / nail.len
        const halfWAtV = nail.halfW * (0.86 + 0.14 * Math.sin(clamp(vN, 0, 1) * Math.PI * 0.85))
        const uN = Math.abs(u * hw) / Math.max(1e-4, halfWAtV)
        const insideLen = smooth(-0.02, 0.04, vN) * (1 - smooth(0.95, 1.02, vN))
        const insideW = 1 - smooth(0.90, 1.06, uN)
        const bed = insideLen * insideW
        const cuticleRim = bell(vN / 0.10) * (1 - smooth(0.88, 1.15, uN))
        const latWall = bell((uN - 1.06) / 0.16) * smooth(-0.05, 0.12, vN) * (1 - smooth(0.80, 0.96, vN))
        zD += bed * 0.72 - cuticleRim * 0.30 - latWall * 0.24
      }
      return [u * hw, zD]
    }

    const nodesP = []
    const nodesD = []
    for (let i = 0; i <= 10; i++) nodesP.push(sampleP(i / 10))
    for (let i = 0; i <= 10; i++) nodesD.push(sampleD(i / 10))

    const stepPitch = isTipDome ? Math.max(0.28, pitch * (0.62 + 0.38 * (tipDist / 6.8))) : pitch

    stroke2D(nodesP, stepPitch, (lx, lz, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.rad, lx), vScale(ax.palm, lz)))
      const blush = clamp(0.16 * smooth(total - 20, total - 3, s) + 0.09 * smooth(0.3, 0.9, u), 0, 0.36)
      const ao = clamp(0.14 * smooth(0.68, 1.0, u) + 0.10 * (1 - smooth(-6, 10, s)), 0, 0.28)
      const col = shadeSkin({
        nx: (lx / Math.max(1, hw)) * 0.64, ny: 0.25, nz: 0.72 - 0.50 * u,
        blush, ao, crease: palmarCrease * 0.68 * (1 - u * 0.45),
        sideShade: smooth(0.64, 1.0, u),
      })
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], stepPitch, 'pele')
    })

    stroke2D(nodesD, stepPitch, (lx, lz, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.rad, lx), vScale(ax.palm, lz)))
      const isCuticle = s > nailStart - 1.6 && s < nailStart + 1.0 && Math.abs(lx) < nail.halfW * 1.08
      const blush = clamp(
        0.22 * (bell(dPIP / 4.6) + bell(dDIP / 4.2)) +
        0.15 * smooth(total - 16, total - 4, s) +
        (isCuticle ? 0.22 : 0),
        0, 0.42
      )
      const col = shadeSkin({
        nx: (lx / Math.max(1, hw)) * 0.64, ny: 0.30, nz: -0.68 + 0.48 * u,
        blush, ao: 0.12 * smooth(0.70, 1.0, u),
        crease: dorsalWrinkle * 0.42 * (1 - u * 0.5),
        knuckleLight: 0.36 * (bell(dPIP / 4.2) + bell(dDIP / 3.8)),
        sideShade: smooth(0.64, 1.0, u),
      })
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], stepPitch, 'pele')
    })

    s += isTipDome ? Math.max(0.16, 0.38 * Math.sqrt(clamp(tipDist / 6.8, 0.08, 1))) : pitch * 0.86
  }

  // 4b. UNHA 3D ESCULPIDA (camada 'unhas' ultra-suave, curva squoval lisa até as quinas!)
  const nPitch = 0.20
  const nLen = nail.len - 0.65
  for (let vN = 0.0; vN <= 1.0; vN += nPitch / nLen) {
    const sPos = nailStart + vN * nLen
    const ax = sampleDigitAxis(d, Math.min(sPos, total - 1.3))
    const tipDistN = total - sPos
    const kDome = tipDistN < 6.8 ? Math.pow(clamp(tipDistN / 6.8, 0, 1), 0.52) : 1.0
    const hdBase = Math.max(2.0, interpolate(depthKeys, Math.min(sPos, tipBase))[0])
    const hd = tipDistN < 6.8 ? Math.max(1.8, hdTipBase * (0.35 + 0.65 * kDome)) : hdBase

    const proxRound = smooth(0.0, 0.22, vN)
    const distCurve = Math.max(0.0, 1 - Math.pow(smooth(0.62, 1.0, vN), 1.65))
    const halfW = nail.halfW * (0.80 + 0.20 * proxRound) * Math.max(0.10, Math.pow(distCurve, 0.48))
    const longLift = 0.44 * Math.sin(vN * Math.PI * 0.90)

    const nodes = []
    for (let i = 0; i <= 18; i++) {
      const u = 2 * (i / 18) - 1
      const lx = u * halfW
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.55)
      const zBase = -(hd * 0.90) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * halfW / Math.max(1, widths[3])), 2.3)), 0.5)
      const edgeTuck = 0.26 * Math.pow(Math.abs(u), 4) + 0.28 * smooth(0.76, 1.0, vN)
      const lz = zBase - 0.50 - longLift * (0.42 + 0.58 * arch) + edgeTuck
      nodes.push([lx, lz])
    }

    const rowPitch = vN > 0.68 ? 0.14 : nPitch
    stroke2D(nodes, rowPitch, (lx, lz, frac) => {
      const u = Math.abs(2 * frac - 1)
      const pt = vAdd(ax.p, vAdd(vScale(ax.rad, lx), vScale(ax.palm, lz)))
      const lunulaMask = (1 - smooth(0.10, 0.28, vN + 0.14 * u * u)) * (1 - smooth(0.55, 0.85, u))
      const freeEdge = smooth(0.76, 0.92, vN - 0.04 * (1 - u * u))
      let col = mixRGB(NAIL.bed, NAIL.cuticle, (1 - smooth(0.0, 0.14, vN)) * 0.45)
      col = mixRGB(col, NAIL.lunula, lunulaMask * 0.82)
      col = mixRGB(col, NAIL.tip, freeEdge * 0.80)
      col = mixRGB(col, SKIN.deep, smooth(0.84, 1.0, u) * 0.20)
      const spec = bell((lx + halfW * 0.22) / (halfW * 0.34)) * bell((vN - 0.46) / 0.32)
      col = mixRGB(col, NAIL.shine, clamp(spec * 0.65, 0, 0.72))
      put(pt[0], pt[1], pt[2], col[0], col[1], col[2], rowPitch, 'unhas')
    })
  }
}

export function paintHand(put) {
  paintForearmAndPalm(put)
  paintInterdigitalWeb(put, DIGITS[1], DIGITS[2])
  paintInterdigitalWeb(put, DIGITS[2], DIGITS[3])
  paintInterdigitalWeb(put, DIGITS[3], DIGITS[4])
  paintFirstWeb(put, DIGITS[0], DIGITS[1])
  for (const d of DIGITS) paintDigit(put, d)
}
