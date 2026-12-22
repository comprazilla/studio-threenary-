// Corpo anatômico completo (curva S real da coluna, clavículas, tronco, busto, cintura, quadril, glúteos, braços, pernas)
// + Top esportivo e Shorts de compressão conformais (100% independente, zero primitivas, zero anéis 2*PI).
import {
  SKIN_PAL, OUTFIT_PAL,
  bell, clamp, fade, lerpTable, mix, mixRGB, smooth, smoothNodes2D, tracePolyline,
} from './math-core.mjs'

// Tabela do tronco/pescoço COM CURVA S NATURAL DA COLUNA (lordose lombar, cifose torácica, inclinação pélvica!)
// [y, halfW, zFront, zCorner, zSide, zBack]
const TORSO_TABLE = [
  [ 780.0, 146.0,  78.0,  64.0,  -4.0, -118.0], // quadril / glúteo baixo
  [ 838.0, 158.0,  86.0,  72.0,  -2.0, -132.0], // ápice arredondado dos glúteos
  [ 896.0, 152.0,  90.0,  74.0,   0.0, -116.0], // crista ilíaca (inclinação pélvica suave)
  [ 958.0, 128.0,  86.0,  70.0,   1.0,  -84.0], // abdômen inferior -> transição lombar
  [1018.0, 105.0,  78.0,  62.0,  -2.0,  -70.0], // cintura fina com lordose lombar real!
  [1076.0, 109.0,  80.0,  64.0,  -6.0,  -78.0], // cintura alta -> início da caixa torácica
  [1136.0, 127.0,  92.0,  74.0, -12.0,  -94.0], // caixa torácica inferior
  [1190.0, 139.0, 114.0,  82.0, -15.0, -108.0], // busto natural / ápice cifose torácica
  [1240.0, 134.0,  98.0,  76.0, -16.0, -104.0], // tórax superior / axila
  [1272.0, 132.0,  76.0,  62.0, -16.0,  -93.0], // ombro anterior em queda suave feminina
  [1296.0, 114.0,  56.0,  46.0, -16.0,  -82.0], // transição contínua trapézio -> ombro
  [1318.0,  82.0,  38.0,  30.0, -17.0,  -69.0], // trapézio -> base do pescoço
  [1340.0,  46.0,  22.0,  15.0, -19.0,  -57.0], // pescoço baixo
  [1370.0,  37.5,  14.0,   8.5, -21.0,  -52.0], // pescoço esbelto médio
  [1405.0,  39.0,  13.5,   8.0, -22.0,  -54.0], // encaixe sob o ângulo mandibular
  [1442.0,  45.0,  11.0,   6.0, -22.0,  -64.0], // ancora dentro do crânio
]

export function evalNeckAt(y, ax) {
  const [hw, zf, zc, zs] = lerpTable(TORSO_TABLE, clamp(y, 1320, 1440))
  const t = clamp(ax / Math.max(1, hw), 0, 1)
  const z = t < 0.55 ? mix(zf, zc, t / 0.55) : mix(zc, zs, (t - 0.55) / 0.45)
  return { halfW: hw, z }
}

// Relevo anatômico suave do tronco (busto integrado, clavículas, umbigo, escápulas, coluna, glúteos!)
function torsoSculpt(x, y, u) {
  const ax = Math.abs(x)
  const front = 1 - fade((u - 0.38) / 0.22)
  const back = fade((u - 0.62) / 0.24)
  let dz = 0

  if (front > 0) {
    const bustY = bell((y - 1190.0) / 56.0)
    const bustLat = bell((ax - 52.0) / 48.0)
    const cleavage = -7.5 * bell(ax / 14.0) * bell((y - 1194.0) / 46.0)
    const bust = 26.0 * bustY * bustLat + cleavage
    const clav = 4.6 * bell((y - 1294.0 + ax * 0.05) / 8.5) * smooth(16.0, 42.0, ax) * (1 - smooth(104.0, 128.0, ax))
    const sternHollow = -3.6 * bell(Math.hypot(ax / 16.0, (y - 1302.0) / 14.0))
    const belly = 4.2 * bell(Math.hypot(ax / 56.0, (y - 965.0) / 68.0))
    const navel = -3.2 * bell(Math.hypot(ax / 6.0, (y - 996.0) / 8.6))
    const lowerPelvis = 4.0 * bell(Math.hypot(ax / 48.0, (y - 840.0) / 42.0))
    dz += front * (bust + clav + sternHollow + belly + navel + lowerPelvis)
  }

  if (back > 0) {
    const spine = -3.2 * bell(ax / 18.0) * smooth(860.0, 960.0, y) * (1 - smooth(1265.0, 1315.0, y))
    const scapula = -4.2 * bell(Math.hypot((ax - 54.0) / 38.0, (y - 1226.0) / 48.0))
    const glute = -22.0 * bell(Math.hypot((ax - 66.0) / 66.0, (y - 840.0) / 66.0))
    const gluteCleft = 8.0 * bell(ax / 16.0) * bell((y - 834.0) / 56.0)
    dz += back * (spine + scapula + glute + gluteCleft)
  }

  return dz
}

function bodySkinColor(x, y, u) {
  const ax = Math.abs(x)
  const front = 1 - smooth(0.32, 0.72, u)
  let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, 0.34 * (1 - front))
  const clavHi = front * bell((y - 1294.0 + ax * 0.05) / 7.0) * smooth(16.0, 42.0, ax) * (1 - smooth(104.0, 128.0, ax))
  const neckShadow = front * smooth(1292.0, 1375.0, y) * (1 - smooth(30.0, 54.0, ax)) * 0.34
  const bustAO = front * bell((y - 1140.0) / 14.0) * bell(ax / 86.0) * 0.14
  const spineAO = (1 - front) * bell(ax / 14.0) * smooth(860.0, 960.0, y) * (1 - smooth(1265.0, 1310.0, y)) * 0.14
  const gluteAO = (1 - front) * bell((y - 778.0) / 16.0) * smooth(12.0, 110.0, ax) * 0.18
  col = mixRGB(col, SKIN_PAL.light, clamp(0.26 * clavHi + 0.10 * front * bell((y - 1045.0) / 58.0), 0, 0.34))
  col = mixRGB(col, SKIN_PAL.deep, clamp(neckShadow + bustAO + spineAO + gluteAO, 0, 0.44))
  return col
}

// Top esportivo justo com barra curva e decote U / nadador elegante
function isInsideTop(x, y, u) {
  const ax = Math.abs(x)
  const front = 1 - smooth(0.42, 0.58, u)
  const hemY = 1126.0 - 4.0 * bell(ax / 70.0)
  if (y < hemY || y > 1252.0) return false
  if (y > 1212.0) {
    const tA = (y - 1212.0) / 40.0
    const armLimit = mix(138.0, 80.0, tA * tA * (3 - 2 * tA))
    if (ax > armLimit) return false
  }
  const neckDrop = front > 0.5 ? 1226.0 : 1228.0
  const neckHalfW = front > 0.5 ? 48.0 : 38.0
  if (y > neckDrop) {
    const tN = clamp((y - neckDrop) / (1252.0 - neckDrop), 0, 1)
    const cutW = neckHalfW * Math.pow(tN, 0.58)
    if (ax < cutW) return false
  }
  return true
}

function topColor(x, y, u) {
  const front = 1 - smooth(0.36, 0.68, u)
  let col = mixRGB(OUTFIT_PAL.topSh, OUTFIT_PAL.topBase, 0.48 + 0.44 * front)
  const isHem = y < 1140.0
  const isTrim = (y < 1128.0) || (y > 1244.0 && y < 1250.0)
  const seam = bell((Math.abs(x) - 118.0) / 3.0) * 0.14
  if (isHem) col = mixRGB(col, OUTFIT_PAL.topSh, 0.22)
  if (isTrim) col = mixRGB(col, OUTFIT_PAL.topTrim, 0.34)
  col = mixRGB(col, OUTFIT_PAL.topHi, clamp(0.24 * front * bell((y - 1196.0) / 48.0) + seam, 0, 0.32))
  return col
}

// Shorts de compressão com cós suavemente curvo na frente (sem visual de caixa reta!)
function shortsTopYAt(x, u) {
  const ax = Math.abs(x)
  const front = 1 - smooth(0.35, 0.65, u)
  return 974.0 - 12.0 * front * bell(ax / 72.0)
}

function shortsColor(x, y, u) {
  const front = 1 - smooth(0.36, 0.68, u)
  const topY = shortsTopYAt(x, u)
  let col = mixRGB(OUTFIT_PAL.shSh, OUTFIT_PAL.shBase, 0.44 + 0.48 * front)
  const isBand = y > topY - 28.0
  const isTrim = y > topY - 5.0 || y < 704.0
  const seam = bell((Math.abs(x) - 134.0) / 3.5) * 0.12
  if (isBand) col = mixRGB(col, OUTFIT_PAL.shSh, 0.18)
  if (isTrim) col = mixRGB(col, OUTFIT_PAL.shTrim, 0.32)
  col = mixRGB(col, OUTFIT_PAL.shHi, clamp(0.22 * front * bell((y - 860.0) / 68.0) + seam, 0, 0.30))
  return col
}

function evalTorsoZAt(sgn, ax, y, isFront) {
  const [hw, zf, zc, zs, zb] = lerpTable(TORSO_TABLE, y)
  const ctrl = [
    [0.00 * hw, zf],
    [0.36 * hw, mix(zf, zc, 0.28)],
    [0.72 * hw, zc],
    [0.95 * hw, mix(zc, zs, 0.65)],
    [1.00 * hw, zs],
    [0.86 * hw, mix(zs, zb, 0.45)],
    [0.48 * hw, mix(zs, zb, 0.86)],
    [0.00 * hw, zb],
  ]
  const nodes = smoothNodes2D(ctrl, 2)
  let bestZ = isFront ? zf : zb
  let bestErr = 1e9
  for (let k = 0; k < nodes.length - 1; k++) {
    const a = nodes[k], b = nodes[k + 1]
    const midZ = (a[1] + b[1]) * 0.5
    if (isFront ? midZ < zs - 2.0 : midZ > zs + 2.0) continue
    const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0])
    if (ax >= minX - 1 && ax <= maxX + 1) {
      const t = clamp((ax - a[0]) / (Math.abs(b[0] - a[0]) < 1e-4 ? 1e-4 : (b[0] - a[0])), 0, 1)
      const zTry = mix(a[1], b[1], t)
      const err = Math.abs(t - 0.5)
      if (err < bestErr) { bestErr = err; bestZ = zTry }
    }
  }
  const uApprox = isFront ? 0.16 * clamp(ax / Math.max(1, hw), 0, 1) : 0.84 + 0.16 * (1 - clamp(ax / Math.max(1, hw), 0, 1))
  return bestZ + torsoSculpt(sgn * ax, y, uApprox)
}

function sweepOrganicLimb(stations, pitch, sideSign, put, opts) {
  const n = stations.length
  let accLen = 0
  const sDist = [0]
  for (let i = 1; i < n; i++) {
    accLen += Math.hypot(
      stations[i].x - stations[i - 1].x,
      stations[i].y - stations[i - 1].y,
      stations[i].z - stations[i - 1].z
    )
    sDist.push(accLen)
  }
  const steps = Math.max(14, Math.ceil(accLen / (pitch * 0.78)))

  const sampleAt = t => {
    const target = t * accLen
    let idx = 0
    while (idx < n - 2 && sDist[idx + 1] < target) idx++
    const a = stations[idx], b = stations[idx + 1]
    const lt = clamp((target - sDist[idx]) / Math.max(1e-5, sDist[idx + 1] - sDist[idx]), 0, 1)
    return {
      x: mix(a.x, b.x, lt),
      y: mix(a.y, b.y, lt),
      z: mix(a.z, b.z, lt),
      rx: mix(a.rx, b.rx, lt),
      rzF: mix(a.rzF, b.rzF, lt),
      rzB: mix(a.rzB, b.rzB, lt),
    }
  }

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = sampleAt(t)
    const p0 = sampleAt(Math.max(0, t - 0.015))
    const p1 = sampleAt(Math.min(1, t + 0.015))
    let tx = p1.x - p0.x, ty = p1.y - p0.y, tz = p1.z - p0.z
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    let fx = 0, fy = 0, fz = 1
    const dotFZ = fx * tx + fy * ty + fz * tz
    fx -= tx * dotFZ; fy -= ty * dotFZ; fz -= tz * dotFZ
    const fl = Math.hypot(fx, fy, fz) || 1
    fx /= fl; fy /= fl; fz /= fl
    const lx = ty * fz - tz * fy
    const ly = tz * fx - tx * fz
    const lz = tx * fy - ty * fx

    for (const hemi of [-1, 1]) {
      const ctrl = [
        [0.00 * p.rx,  p.rzF],
        [0.44 * p.rx,  p.rzF * 0.88],
        [0.82 * p.rx,  p.rzF * 0.44],
        [1.00 * p.rx,  0.0],
        [0.84 * p.rx, -p.rzB * 0.48],
        [0.46 * p.rx, -p.rzB * 0.90],
        [0.00 * p.rx, -p.rzB],
      ]
      const nodes = smoothNodes2D(ctrl, 2)
      tracePolyline(nodes, pitch, (la, lf, u) => {
        let modA = la, modF = lf
        if (opts.shapeMod) {
          const dm = opts.shapeMod(p, u, t, sideSign, hemi)
          modA += dm.da || 0
          modF += dm.df || 0
        }
        const px = p.x + lx * (hemi * modA) + fx * modF
        const py = p.y + ly * (hemi * modA) + fy * modF
        const pz = p.z + lz * (hemi * modA) + fz * modF

        const layer = opts.layerAt ? opts.layerAt(px, py, pz, t) : 'pele'
        const col = layer === 'shorts'
          ? shortsColor(px, py, u)
          : (() => {
              const front = 1 - smooth(0.30, 0.72, u)
              let c = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, 0.32 * (1 - front))
              if (opts.shadeMod) c = opts.shadeMod(c, p, u, t, front)
              return c
            })()
        const outOff = layer === 'shorts' ? 2.1 : 0.0
        const nx = lx * (hemi * modA) + fx * modF
        const ny = ly * (hemi * modA) + fy * modF
        const nz = lz * (hemi * modA) + fz * modF
        const nl = Math.hypot(nx, ny, nz) || 1
        put(px + (nx / nl) * outOff, py + (ny / nl) * outOff, pz + (nz / nl) * outOff, col[0], col[1], col[2], pitch, layer)
      })
    }
  }
}

export function buildBodyAndOutfit(put) {
  // 1. Tronco + Pelve + Pescoço + Top esportivo + Shorts de compressão
  {
    const pitch = 1.90
    let y = 780.0
    while (y <= 1442.0) {
      const [hw, zf, zc, zs, zb] = lerpTable(TORSO_TABLE, y)
      const stepY = y > 1300 ? 1.50 : y > 1100 ? 1.75 : 1.90
      const localPitch = y > 1300 ? 1.42 : pitch

      for (const sgn of [-1, 1]) {
        const ctrl = [
          [0.00 * hw, zf],
          [0.36 * hw, mix(zf, zc, 0.28)],
          [0.72 * hw, zc],
          [0.95 * hw, mix(zc, zs, 0.65)],
          [1.00 * hw, zs],
          [0.86 * hw, mix(zs, zb, 0.45)],
          [0.48 * hw, mix(zs, zb, 0.86)],
          [0.00 * hw, zb],
        ]
        const nodes = smoothNodes2D(ctrl, 2)
        tracePolyline(nodes, localPitch, (a, z, u) => {
          const x = sgn * a
          const dz = torsoSculpt(x, y, u)
          const zSkin = z + dz
          const colSkin = bodySkinColor(x, y, u)
          put(x, y, zSkin, colSkin[0], colSkin[1], colSkin[2], localPitch, 'pele')

          // Top esportivo justo (+2.2mm conformal)
          if (isInsideTop(x, y, u)) {
            const nx = sgn * Math.sin(u * Math.PI)
            const nz = Math.cos(u * Math.PI)
            const off = 2.2 + (y < 1138 ? 0.4 : 0.0)
            const tc = topColor(x, y, u)
            put(x + nx * off, y, zSkin + nz * off, tc[0], tc[1], tc[2], localPitch * 0.90, 'top')
          }

          // Shorts de compressão justo (+2.1mm conformal com cós curvo!)
          const topS = shortsTopYAt(x, u)
          if (y >= 774.0 && y <= topS) {
            const nx = sgn * Math.sin(u * Math.PI)
            const nz = Math.cos(u * Math.PI)
            const off = 2.1 + (y > topS - 28.0 ? 0.45 : 0.0)
            const sc = shortsColor(x, y, u)
            put(x + nx * off, y, zSkin + nz * off, sc[0], sc[1], sc[2], localPitch * 0.92, 'shorts')
          }
        })
      }
      y += stepY
    }
  }

  // Fechamento limpo na virilha
  {
    const cp = 2.0
    for (let x = -48; x <= 48; x += cp) {
      const yBase = 782.0 + 18.0 * Math.pow(Math.abs(x) / 48.0, 2)
      for (let z = -94; z <= 64; z += cp) {
        const nz = (z + 15) / 79
        const nx = x / 48
        if (nx * nx + nz * nz > 1.0) continue
        const sc = shortsColor(x, yBase, z > -10 ? 0.2 : 0.8)
        put(x, yBase - 2.0, z, sc[0], sc[1], sc[2], cp, 'shorts')
      }
    }
  }

  // 1b. Alças 3D contínuas e densas abraçando a crista do trapézio da frente até o nadador traseiro
  for (const sgn of [-1, 1]) {
    const sp = 1.05
    const drawStrapPoint = (ax, y, zBase, ny, nz, sNorm) => {
      const wHalf = mix(17.0, 13.0, Math.sin(sNorm * Math.PI))
      const nl = Math.hypot(ny, nz) || 1
      const uny = ny / nl, unz = nz / nl
      for (let dw = -wHalf; dw <= wHalf; dw += sp) {
        const edge = Math.abs(dw) / wHalf
        const thick = 3.2 + 0.9 * (1 - edge * edge)
        const px = sgn * (ax + dw)
        const py = y + uny * thick
        const pz = zBase + unz * thick
        const isTrim = edge > 0.84
        let col = mixRGB(OUTFIT_PAL.topSh, OUTFIT_PAL.topBase, 0.52 + 0.38 * Math.max(0, unz))
        if (isTrim) col = mixRGB(col, OUTFIT_PAL.topTrim, 0.36)
        put(px, py, pz, col[0], col[1], col[2], sp * 1.15, 'top')
      }
    }

    const nFront = 92
    for (let i = 0; i <= nFront; i++) {
      const s = i / nFront
      const y = mix(1228.0, 1316.0, s)
      const axC = mix(66.0, 56.0, smooth(0.0, 1.0, s))
      const zSurf = evalTorsoZAt(sgn, axC, y, true)
      drawStrapPoint(axC, y, zSurf, 0.52 * s, 1.0 - 0.42 * s, s * 0.42)
    }
    const zCrestF = evalTorsoZAt(sgn, 56.0, 1316.0, true)
    const zCrestB = evalTorsoZAt(sgn, 56.0, 1316.0, false)
    const nArch = 72
    for (let i = 1; i < nArch; i++) {
      const s = i / nArch
      const arch = Math.sin(s * Math.PI)
      drawStrapPoint(
        56.0 + 3.0 * arch,
        1316.0 + 12.5 * arch,
        mix(zCrestF, zCrestB, s),
        arch,
        Math.cos(s * Math.PI),
        0.42 + s * 0.16,
      )
    }
    const nBack = 92
    for (let i = 0; i <= nBack; i++) {
      const s = i / nBack
      const y = mix(1316.0, 1226.0, s)
      const axC = 56.0
      const zSurf = evalTorsoZAt(sgn, axC, y, false)
      drawStrapPoint(axC, y, zSurf, 0.52 * (1 - s), -(1.0 - 0.42 * (1 - s)), 0.58 + s * 0.42)
    }
  }

  // 2. Braços esquerdo e direito — transição contínua feminina trapézio -> deltoide -> braço (ZERO lombada!)
  for (const sgn of [-1, 1]) {
    // Ponte anatômica curva contínua que une o trapézio ao ombro lateral sem degrau nem lombada alta
    const capP = 1.05
    for (let u = 0; u <= 1; u += 0.025) {
      const cxS = mix(96.0, 152.0, u)
      const cyS = mix(1292.0, 1222.0, Math.pow(u, 1.12))
      const rx = mix(24.0, 38.0, Math.sin(u * Math.PI * 0.72))
      const rz = mix(34.0, 42.0, Math.sin(u * Math.PI * 0.75))
      for (let lz = -rz; lz <= rz; lz += capP) {
        const nz = lz / rz
        const dome = Math.sqrt(Math.max(0, 1 - nz * nz))
        const px = sgn * (cxS + dome * rx * 0.25)
        const py = cyS + (dome - 0.5) * 14.0
        const pz = -16 + lz
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, lz < -6 ? 0.22 : 0.04)
        put(px, py, pz, col[0], col[1], col[2], capP, 'pele')
      }
    }

    const stations = [
      { x: sgn * 116, y: 1252, z: -16, rx: 28, rzF: 34, rzB: 36 },
      { x: sgn * 142, y: 1232, z: -16, rx: 39, rzF: 40, rzB: 42 },
      { x: sgn * 168, y: 1206, z: -18, rx: 40, rzF: 40, rzB: 42 },
      { x: sgn * 202, y: 1144, z: -22, rx: 37, rzF: 38, rzB: 39 },
      { x: sgn * 232, y: 1084, z: -24, rx: 33, rzF: 31, rzB: 34 },
      { x: sgn * 268, y: 1002, z:  -9, rx: 34, rzF: 32, rzB: 32 },
      { x: sgn * 296, y:  936, z:   2, rx: 27, rzF: 24, rzB: 24 },
      { x: sgn * 320, y:  880, z:  12, rx: 22, rzF: 17, rzB: 17 },
    ]
    sweepOrganicLimb(stations, 1.42, sgn, put, {
      shapeMod: (_p, _u, t) => ({
        df: -2.6 * bell((t - 0.48) / 0.08) + 2.2 * bell((t - 0.28) / 0.14),
        da: 1.6 * bell((t - 0.10) / 0.10),
      }),
      shadeMod: (c, _p, _u, t, front) => {
        const elbowDip = bell((t - 0.48) / 0.07) * (1 - front) * 0.13
        return mixRGB(c, SKIN_PAL.deep, elbowDip)
      },
    })
  }

  // 3. Pernas com Q-angle feminino, joelho patelar esculpido, panturrilha assimétrica e tornozelo esbelto!
  for (const sgn of [-1, 1]) {
    const stations = [
      { x: sgn * 84, y: 842, z: -12, rx: 78, rzF: 78, rzB: 86 }, // encaixa nos glúteos
      { x: sgn * 88, y: 760, z:  -4, rx: 74, rzF: 73, rzB: 78 }, // raiz da coxa
      { x: sgn * 85, y: 650, z:   2, rx: 64, rzF: 68, rzB: 66 }, // quadríceps cheio
      { x: sgn * 79, y: 540, z:   4, rx: 52, rzF: 55, rzB: 52 }, // afinamento distal da coxa
      { x: sgn * 74, y: 446, z:   5, rx: 43, rzF: 46, rzB: 42 }, // joelho (Q-angle natural!)
      { x: sgn * 75, y: 374, z:  -5, rx: 46, rzF: 44, rzB: 49 }, // cabeça da panturrilha
      { x: sgn * 76, y: 300, z: -15, rx: 48, rzF: 41, rzB: 55 }, // ápice do gastrocnêmio
      { x: sgn * 75, y: 196, z: -19, rx: 35, rzF: 34, rzB: 36 }, // afinamento tibial
      { x: sgn * 74, y: 118, z: -18, rx: 26, rzF: 27, rzB: 28 }, // tornozelo acima dos maléolos
      { x: sgn * 74, y:  74, z: -18, rx: 25, rzF: 26, rzB: 27 }, // encaixa exatamente no colarinho do pé!
    ]
    sweepOrganicLimb(stations, 1.55, sgn, put, {
      layerAt: (_x, y) => (y >= 696.0 ? 'shorts' : 'pele'),
      shapeMod: (_p, u, t, _sgn, hemi) => {
        const isFront = 1 - smooth(0.32, 0.56, u)
        const isBack = smooth(0.56, 0.85, u)
        const patella = 4.0 * bell((t - 0.51) / 0.045) * isFront
        const popliteal = -3.8 * bell((t - 0.51) / 0.045) * isBack
        // Assimetria sutil: panturrilha medial ligeiramente mais baixa e arredondada
        const calfAsym = (hemi === -sgn ? 3.2 : 1.4) * bell((t - 0.70) / 0.08) * isBack
        return { df: patella + popliteal + calfAsym }
      },
      shadeMod: (c, _p, _u, t, front) => {
        const kneeHi = bell((t - 0.51) / 0.045) * front * 0.14
        const kneeBack = bell((t - 0.51) / 0.05) * (1 - front) * 0.16
        let out = mixRGB(c, SKIN_PAL.light, kneeHi)
        out = mixRGB(out, SKIN_PAL.deep, kneeBack)
        return out
      },
    })
  }
}
