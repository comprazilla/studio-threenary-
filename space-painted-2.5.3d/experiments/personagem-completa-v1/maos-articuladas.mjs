// Mãos esquerda e direita em alta resolução (ZERO rasgo na base do polegar, 5 dedos independentes + 3 falanges + unhas!)
// Construídas em espaço local do punho e transformadas para o eixo exato de cada antebraço (A-pose natural).
import {
  RIG_META, SKIN_PAL, NAIL_PAL,
  bell, clamp, mix, mixRGB, smooth, smoothNodes2D, tracePolyline,
} from './math-core.mjs'

// Constrói frame ortonormal alinhado ao antebraço (direção punho -> ponta dos dedos)
function makeHandFrame(sideSign) {
  const wrist = sideSign < 0 ? RIG_META.wristL : RIG_META.wristR
  const elbow = sideSign < 0 ? RIG_META.elbowL : RIG_META.elbowR
  // Eixo Y local = extensão do antebraço para baixo/fora
  let yx = wrist[0] - elbow[0]
  let yy = wrist[1] - elbow[1]
  let yz = wrist[2] - elbow[2]
  const yl = Math.hypot(yx, yy, yz) || 1
  yx /= yl; yy /= yl; yz /= yl

  // Palma olhando levemente para dentro em direção ao corpo (e para frente)
  let zx = -sideSign * 0.65
  let zy = 0.0
  let zz = 0.76
  const dotYZ = zx * yx + zy * yy + zz * yz
  zx -= yx * dotYZ; zy -= yy * dotYZ; zz -= yz * dotYZ
  const zl = Math.hypot(zx, zy, zz) || 1
  zx /= zl; zy /= zl; zz /= zl

  // Eixo X local = lado do polegar (+1 na direita, -1 na esquerda -> espelho limpo!)
  const xx = yy * zz - yz * zy
  const xy = yz * zx - yx * zz
  const xz = yx * zy - yy * zx
  const flipX = (xx * sideSign) < 0 ? -1 : 1
  return {
    origin: wrist,
    xAxis: [xx * flipX, xy * flipX, xz * flipX],
    yAxis: [yx, yy, yz],
    zAxis: [zx, zy, zz],
  }
}

function toWorld(frame, lx, ly, lz) {
  const [ox, oy, oz] = frame.origin
  const [xx, xy, xz] = frame.xAxis
  const [yx, yy, yz] = frame.yAxis
  const [zx, zy, zz] = frame.zAxis
  return [
    ox + xx * lx + yx * ly + zx * lz,
    oy + xy * lx + yy * ly + zy * lz,
    oz + xz * lx + yz * ly + zz * lz,
  ]
}

// Dados proporcionais dos 4 dedos longos (mm, espaço local da palma: +Y ponta, +Z dorso/frente, +X radial/polegar)
const FINGERS = [
  { name: 'index',  bx:  21.5, by: 76.0, len: 71.0, rBase: 8.4, rTip: 5.8, splay:  0.07 },
  { name: 'middle', bx:   4.5, by: 80.5, len: 79.0, rBase: 8.8, rTip: 6.0, splay:  0.01 },
  { name: 'ring',   bx: -13.0, by: 77.5, len: 73.5, rBase: 8.3, rTip: 5.7, splay: -0.05 },
  { name: 'pinky',  bx: -29.0, by: 70.0, len: 59.0, rBase: 7.0, rTip: 4.9, splay: -0.11 },
]

function paintFingerNail(frame, sx, px, py, pz, r, len, tipT, pitch, put, nailLayer) {
  // Unha curvada assentada na superfície dorsal (+Z) com lúnula e borda livre clara!
  const nLen = Math.max(8.5, len * 0.22)
  const wHalf = r * 0.72
  const stepsL = Math.max(4, Math.ceil(nLen / (pitch * 0.7)))
  const stepsW = Math.max(4, Math.ceil((wHalf * 2) / (pitch * 0.7)))
  for (let i = 0; i <= stepsL; i++) {
    const v = i / stepsL // 0 base -> 1 ponta livre
    const ny = py + (v - 0.5) * nLen
    for (let j = 0; j <= stepsW; j++) {
      const u = (j / stepsW) * 2 - 1
      const edgeEnv = Math.sqrt(Math.max(0, 1 - u * u))
      const cutRound = v < 0.25 ? Math.sin((v / 0.25) * Math.PI * 0.5) : 1.0
      if (Math.abs(u) > 0.92 * cutRound + 0.08) continue
      const nx = px + u * wHalf * (0.94 + 0.08 * v)
      const nz = pz + r * (0.86 + 0.14 * edgeEnv) + 0.35
      let col = NAIL_PAL.base
      if (v < 0.26) col = mixRGB(NAIL_PAL.base, NAIL_PAL.lunula, 0.70 * (1 - v / 0.26))
      else if (v > 0.80) col = mixRGB(NAIL_PAL.base, NAIL_PAL.tip, smooth(0.80, 0.98, v))
      if (Math.abs(u) > 0.76) col = mixRGB(col, NAIL_PAL.edge, 0.35)
      const w = toWorld(frame, nx * sx, ny + tipT * 0, nz)
      put(w[0], w[1], w[2], col[0], col[1], col[2], pitch * 0.72, nailLayer)
    }
  }
}

export function buildHands(put) {
  const meta = { L: null, R: null }

  for (const sgn of [-1, 1]) {
    const sideKey = sgn < 0 ? 'L' : 'R'
    const handLayer = sgn < 0 ? 'maoL' : 'maoR'
    const nailLayer = sgn < 0 ? 'unhasMaoL' : 'unhasMaoR'
    const frame = makeHandFrame(sgn)
    // Espelho interno mantendo eixo X apontando para o polegar!
    const sx = 1.0
    const pitch = 1.05

    // Salva pontos de articulação dos dedos em coordenadas de mundo para o rig LBS!
    const handInfo = {
      wrist: frame.origin.slice(),
      palmAxisX: frame.xAxis.slice(),
      palmAxisY: frame.yAxis.slice(),
      palmAxisZ: frame.zAxis.slice(),
      fingers: {},
    }

    // 1. Palma esculpida (eminência tenar/hipotenar, arco dorsal e filete amplo contínuo na base do polegar!)
    const yEnd = 82.0
    for (let ly = -12.0; ly <= yEnd; ly += pitch * 0.94) {
      const t = clamp(ly / yEnd, 0, 1)
      // Largura suave crescendo do punho até os nós metacarpais
      const wRad = mix(22.5, 34.0, smooth(0.0, 0.76, t)) * (1 - 0.14 * smooth(0.84, 1.0, t))
      // Eminência tenar alarga a base radial suavemente (ZERO degrau / rasgo no polegar!)
      const thenarBulge = 11.5 * bell((ly - 22.0) / 18.0)
      const wUln = mix(21.5, 35.0, smooth(0.0, 0.80, t)) * (1 - 0.18 * smooth(0.86, 1.0, t))
      const thickD = mix(16.0, 12.6, smooth(0.0, 0.88, t)) // dorso firme
      const thickP = mix(15.8, 12.2, smooth(0.0, 0.88, t)) // palma cheia anatômica

      const ctrl = [
        [-(wUln), 0.0],
        [-(wUln * 0.65), thickD * 0.82],
        [0.0, thickD],
        [(wRad + thenarBulge * 0.45) * 0.62, thickD * 0.86],
        [wRad + thenarBulge, 0.8],
        [(wRad + thenarBulge * 0.55) * 0.58, -(thickP + thenarBulge * 0.34) * 0.82],
        [0.0, -thickP * 0.90],
        [-(wUln * 0.58), -thickP * 0.98],
        [-wUln, 0.0],
      ]
      const nodes = smoothNodes2D(ctrl, 2)
      tracePolyline(nodes, pitch * 0.95, (lx, lz, u) => {
        const isDorsal = lz >= 0
        // Suaves elevações dos nós metacarpais + concavidade palmar central
        let dz = 0
        if (isDorsal) {
          const knuckle = 2.4 * bell((ly - 73.0) / 7.5) * bell((Math.sin((lx + 6.0) * 0.18)))
          dz += knuckle
        } else {
          const palmHollow = -2.8 * bell(Math.hypot((lx + 2.0) / 16.0, (ly - 42.0) / 22.0))
          const thenarPad = 4.2 * bell(Math.hypot((lx - 18.0) / 14.0, (ly - 22.0) / 18.0))
          const hypothenar = 2.8 * bell(Math.hypot((lx + 19.0) / 12.0, (ly - 30.0) / 22.0))
          dz += palmHollow + thenarPad + hypothenar
        }
        const shade = isDorsal ? 0.06 : 0.24
        const crease = (!isDorsal) ? bell((ly - 54.0 + lx * 0.12) / 2.6) * 0.10 : 0.0
        let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, clamp(shade + 0.18 * (1 - Math.abs(u - 0.5) * 2), 0, 0.52))
        col = mixRGB(col, SKIN_PAL.blush, isDorsal ? 0.16 * bell((ly - 73.0) / 10.0) : 0.14 * (1 - t))
        col = mixRGB(col, SKIN_PAL.deep, crease)
        const w = toWorld(frame, lx * sx, ly, lz + dz)
        put(w[0], w[1], w[2], col[0], col[1], col[2], pitch, handLayer)
      })
    }

    // Fechamento arredondado distal da palma entre as bases dos 4 dedos (evita frestas entre dedos!)
    for (let lx = -32; lx <= 28; lx += 1.0) {
      for (let lz = -10; lz <= 10; lz += 1.0) {
        const edge = Math.hypot(lx / 34, lz / 11)
        if (edge > 1.0) continue
        const ly = 79.0 + 3.2 * (1 - edge)
        const w = toWorld(frame, lx * sx, ly, lz)
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, lz < 0 ? 0.24 : 0.10)
        put(w[0], w[1], w[2], col[0], col[1], col[2], 1.0, handLayer)
      }
    }

    // 2. Quatro dedos proporcionais com 3 falanges, nós articulares e unhas reais
    for (const f of FINGERS) {
      const fSteps = Math.max(22, Math.ceil(f.len / 1.10))
      const mcp = toWorld(frame, f.bx * sx, f.by - 2.0, 0.0)
      const pip = toWorld(frame, (f.bx + Math.sin(f.splay) * f.len * 0.44) * sx, f.by + Math.cos(f.splay) * f.len * 0.44, -1.0)
      const dip = toWorld(frame, (f.bx + Math.sin(f.splay) * f.len * 0.74) * sx, f.by + Math.cos(f.splay) * f.len * 0.74, -2.0)
      handInfo.fingers[f.name] = { mcp, pip, dip, len: f.len }

      for (let i = 0; i <= fSteps; i++) {
        const t = i / fSteps // 0 base (mcp) -> 1 ponta arredondada
        const dist = t * f.len
        const fx = f.bx + Math.sin(f.splay) * dist
        const fy = f.by + Math.cos(f.splay) * dist
        const fz = -2.2 * t * t
        // Leve engrossamento anatômico nos nós PIP (0.44) e DIP (0.74) + fechamento redondo da ponta
        const joint = 0.85 * bell((t - 0.44) / 0.06) + 0.55 * bell((t - 0.74) / 0.05)
        const tipCap = t > 0.88 ? Math.sqrt(Math.max(0.04, 1 - Math.pow((t - 0.88) / 0.12, 2))) : 1.0
        const r = (mix(f.rBase, f.rTip, t) + joint) * tipCap

        const ctrl = [
          [-r, 0], [-r * 0.68, r * 0.72], [0, r * 0.90], [r * 0.68, r * 0.72], [r, 0],
          [r * 0.68, -r * 0.78], [0, -r * 0.94], [-r * 0.68, -r * 0.78], [-r, 0],
        ]
        const nodes = smoothNodes2D(ctrl, 2)
        tracePolyline(nodes, 0.90, (lx, lz) => {
          const isDorsal = lz >= 0
          const knuckleAO = isDorsal ? (bell((t - 0.44) / 0.05) + bell((t - 0.74) / 0.05)) * 0.18 : 0
          let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, isDorsal ? 0.08 : 0.24)
          col = mixRGB(col, SKIN_PAL.blush, 0.22 * smooth(0.75, 1.0, t))
          col = mixRGB(col, SKIN_PAL.deep, knuckleAO)
          const w = toWorld(frame, (fx + lx) * sx, fy, fz + lz)
          put(w[0], w[1], w[2], col[0], col[1], col[2], 0.92, handLayer)
        })
      }

      // Unha dorsal limpa na falange distal
      const nx = f.bx + Math.sin(f.splay) * (f.len * 0.87)
      const ny = f.by + Math.cos(f.splay) * (f.len * 0.87)
      const nz = -1.6
      paintFingerNail(frame, sx, nx, ny, nz, f.rTip * 0.94, f.len, 0, 0.95, put, nailLayer)
    }

    // 3. Polegar opositor esculpido com membrana interdigital ampla e contínua (ZERO rasgo!)
    const thumbLen = 58.0
    const thumbBase = [24.0, 22.0, -3.5]
    const thumbDir = [0.68, 0.68, -0.26] // aponta naturalmente para fora/frente em oposição!
    const tCmc = toWorld(frame, thumbBase[0] * sx, thumbBase[1], thumbBase[2])
    const tMcp = toWorld(frame, (thumbBase[0] + thumbDir[0] * 24) * sx, thumbBase[1] + thumbDir[1] * 24, thumbBase[2] + thumbDir[2] * 24)
    const tIp  = toWorld(frame, (thumbBase[0] + thumbDir[0] * 42) * sx, thumbBase[1] + thumbDir[1] * 42, thumbBase[2] + thumbDir[2] * 42)
    handInfo.fingers.thumb = { mcp: tCmc, pip: tMcp, dip: tIp, len: thumbLen }

    // Membrana suave de transição polegar <-> palma (impede qualquer fenda/rasgo em qualquer ângulo!)
    for (let u = 0; u <= 1; u += 0.05) {
      for (let v = 0; v <= 1; v += 0.06) {
        const bx = mix(29.0, 22.5, u)
        const by = mix(26.0, 56.0, u)
        const tx = thumbBase[0] + thumbDir[0] * (u * 26.0)
        const ty = thumbBase[1] + thumbDir[1] * (u * 26.0)
        const wx = mix(bx, tx, v)
        const wy = mix(by, ty, v)
        const wD = mix(8.5, 5.2, v) * (1 - 0.35 * u)
        for (const zs of [-1, 1]) {
          const wz = mix(-2.0, thumbBase[2], v) + zs * wD
          const w = toWorld(frame, wx * sx, wy, wz)
          const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, zs < 0 ? 0.24 : 0.08)
          put(w[0], w[1], w[2], col[0], col[1], col[2], 1.0, handLayer)
        }
      }
    }

    const tSteps = 34
    // Base ortogonal ao polegar
    const tx = thumbDir[0], ty = thumbDir[1], tz = thumbDir[2]
    const n1x = -ty, n1y = tx, n1z = 0
    const n1l = Math.hypot(n1x, n1y, n1z) || 1
    const u1 = [n1x / n1l, n1y / n1l, n1z / n1l]
    const u2 = [ty * u1[2] - tz * u1[1], tz * u1[0] - tx * u1[2], tx * u1[1] - ty * u1[0]]
    for (let i = 0; i <= tSteps; i++) {
      const t = i / tSteps
      const dist = t * thumbLen
      const cx = thumbBase[0] + tx * dist
      const cy = thumbBase[1] + ty * dist
      const cz = thumbBase[2] + tz * dist
      const joint = 1.0 * bell((t - 0.56) / 0.07)
      const tipCap = t > 0.87 ? Math.sqrt(Math.max(0.04, 1 - Math.pow((t - 0.87) / 0.13, 2))) : 1.0
      const r = (mix(11.4, 7.6, t) + joint) * tipCap

      const ctrl = [
        [-r, 0], [-r * 0.7, r * 0.74], [0, r * 0.90], [r * 0.7, r * 0.74], [r, 0],
        [r * 0.7, -r * 0.78], [0, -r * 0.94], [-r * 0.7, -r * 0.78], [-r, 0],
      ]
      const nodes = smoothNodes2D(ctrl, 2)
      tracePolyline(nodes, 0.92, (la, lb) => {
        const px = cx + u1[0] * la + u2[0] * lb
        const py = cy + u1[1] * la + u2[1] * lb
        const pz = cz + u1[2] * la + u2[2] * lb
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, lb < 0 ? 0.22 : 0.08)
        const w = toWorld(frame, px * sx, py, pz)
        put(w[0], w[1], w[2], col[0], col[1], col[2], 0.94, handLayer)
      })
    }

    // Unha do polegar orientada corretamente na face dorsal curva (u1 = largura, u2 = normal dorsal -> ZERO ponta cortada!)
    const tNailLen = 10.5
    const tNailW = 5.4
    const tCenter = thumbLen * 0.85
    for (let iv = 0; iv <= 8; iv++) {
      const v = iv / 8
      const dist = tCenter + (v - 0.5) * tNailLen
      for (let iu = -5; iu <= 5; iu++) {
        const u = iu / 5
        const cutRound = v < 0.25 ? Math.sin((v / 0.25) * Math.PI * 0.5) : 1.0
        if (Math.abs(u) > 0.90 * cutRound + 0.10) continue
        const la = u * tNailW * (0.94 + 0.08 * v)
        const lb = 7.6 * (0.86 + 0.14 * Math.sqrt(Math.max(0, 1 - u * u))) + 0.35
        const px = thumbBase[0] + tx * dist + u1[0] * la + u2[0] * lb
        const py = thumbBase[1] + ty * dist + u1[1] * la + u2[1] * lb
        const pz = thumbBase[2] + tz * dist + u1[2] * la + u2[2] * lb
        let col = NAIL_PAL.base
        if (v < 0.26) col = mixRGB(NAIL_PAL.base, NAIL_PAL.lunula, 0.65 * (1 - v / 0.26))
        else if (v > 0.80) col = mixRGB(NAIL_PAL.base, NAIL_PAL.tip, smooth(0.80, 0.98, v))
        if (Math.abs(u) > 0.76) col = mixRGB(col, NAIL_PAL.edge, 0.35)
        const w = toWorld(frame, px * sx, py, pz)
        put(w[0], w[1], w[2], col[0], col[1], col[2], 0.72, nailLayer)
      }
    }

    meta[sideKey] = handInfo
  }

  return meta
}
