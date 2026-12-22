// Pés femininos descalços esquerdo e direito (Y = 0 apoiado no chão, centro cx = ±74 alinhado ao tornozelo!)
// Silhueta esbelta com arco plantar alto, maléolos delicados, calcanhar arredondado e 5 dedos em arco diagonal natural.
import {
  SKIN_PAL, NAIL_PAL,
  bell, clamp, mix, mixRGB, smooth, smoothNodes2D, tracePolyline,
} from './math-core.mjs'

// 5 dedos proporcionais em arco diagonal suave (dedão maior e ligeiramente mais cheio, mindinho menor e recuado)
const TOES = [
  { name: 'big',    mOff:  20.5, zStart: 108.0, len: 43.0, w: 10.6, h:  9.2, nailScale: 0.72 },
  { name: 'second', mOff:   2.5, zStart: 109.0, len: 40.0, w:  7.3, h:  7.8, nailScale: 0.64 },
  { name: 'third',  mOff: -12.0, zStart: 104.5, len: 34.5, w:  6.6, h:  7.2, nailScale: 0.60 },
  { name: 'fourth', mOff: -24.5, zStart:  97.5, len: 28.5, w:  5.9, h:  6.6, nailScale: 0.56 },
  { name: 'fifth',  mOff: -35.0, zStart:  88.5, len: 22.0, w:  5.3, h:  5.9, nailScale: 0.50 },
]

export function buildBareFeet(put) {
  for (const sgn of [-1, 1]) {
    const cx = sgn * 74.0
    const footLayer = sgn < 0 ? 'peL' : 'peR'
    const nailLayer = sgn < 0 ? 'unhasPeL' : 'unhasPeR'
    const medDir = -sgn
    const pitch = 1.15

    // 1. Corpo principal do pé (calcanhar Z = -52 -> antepé Z = +112, estreito no calcanhar e elegante no peito do pé!)
    for (let z = -52.0; z <= 112.0; z += 1.08) {
      const t = (z + 52.0) / 164.0
      const wMed = mix(20.5, 31.5, smooth(0.10, 0.86, t)) * (t < 0.14 ? Math.sqrt(clamp(t / 0.14, 0.08, 1)) : 1.0)
      const wLat = mix(21.5, 41.0, smooth(0.10, 0.88, t)) * (t < 0.14 ? Math.sqrt(clamp(t / 0.14, 0.08, 1)) : 1.0)

      // Altura dorsal esbelta descendo suavemente do tornozelo (y≈82) até a base dos dedos (y≈23)
      const hBase = mix(66.0, 22.5, Math.pow(smooth(0.16, 0.96, t), 0.82)) * (t < 0.14 ? mix(0.72, 1.0, Math.sqrt(t / 0.14)) : 1.0)
      const ankleBlend = 19.0 * bell((z + 18.0) / 22.0)
      const hTop = hBase + ankleBlend
      const archLift = 16.5 * bell((t - 0.45) / 0.18)
      const heelRound = t < 0.11 ? 5.5 * Math.pow(1 - t / 0.11, 1.8) : 0.0

      const ctrl = [
        [-wLat, heelRound + 3.5],
        [-wLat * 0.94, hTop * 0.44],
        [-wLat * 0.48, hTop * 0.90],
        [0.0, hTop],
        [wMed * 0.50, hTop * 0.92],
        [wMed * 0.94, hTop * 0.48 + archLift * 0.36],
        [wMed * 0.84, archLift * 0.72 + heelRound],
        [wMed * 0.28, archLift * 0.32 + heelRound],
        [0.0, heelRound],
        [-wLat * 0.50, heelRound],
        [-wLat, heelRound + 3.5],
      ]
      const nodes = smoothNodes2D(ctrl, 2)
      tracePolyline(nodes, pitch, (la, yRaw, u) => {
        let xMod = la
        let zMod = z
        const isMed = la >= 0
        // Maléolos delicados (medial um pouco mais alto)
        const malleolus = bell((z + 18.0) / 13.0) * bell((yRaw - (isMed ? 70.0 : 60.0)) / 10.0)
        xMod += (isMed ? 1 : -1) * 3.8 * malleolus
        if (z < -36.0 && yRaw > 24.0) {
          zMod += -1.5 * bell(la / 18.0) * smooth(24.0, 62.0, yRaw)
        }
        const px = cx + medDir * xMod
        const py = Math.max(0.0, yRaw)
        const shadeBottom = 1 - smooth(0.0, 11.0, py)
        const archAO = bell((t - 0.45) / 0.16) * (isMed ? 0.15 : 0.04) * (1 - smooth(8.0, 26.0, py))
        let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, clamp(0.16 * shadeBottom + archAO + 0.10 * (1 - Math.abs(u - 0.35)), 0, 0.44))
        col = mixRGB(col, SKIN_PAL.blush, 0.16 * (bell((t - 0.08) / 0.10) + bell((t - 0.90) / 0.12)) * (1 - shadeBottom))
        put(px, py, zMod, col[0], col[1], col[2], pitch, footLayer)
      })
    }

    // Colarinho do tornozelo contínuo dentro da perna (sem degrau horizontal!)
    for (let y = 66.0; y <= 92.0; y += 1.1) {
      const t = (y - 66.0) / 26.0
      const rx = mix(26.5, 24.5, t)
      const rzF = mix(29.0, 25.5, t)
      const rzB = mix(27.5, 26.5, t)
      for (const hemi of [-1, 1]) {
        const ctrl = [
          [0, rzF], [0.46 * rx, rzF * 0.86], [0.86 * rx, rzF * 0.42],
          [rx, 0], [0.84 * rx, -rzB * 0.48], [0.46 * rx, -rzB * 0.88], [0, -rzB],
        ]
        const nodes = smoothNodes2D(ctrl, 2)
        tracePolyline(nodes, 1.15, (la, lf) => {
          const px = cx + hemi * la
          const pz = -18.0 + lf
          const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, lf < 0 ? 0.24 : 0.06)
          put(px, y, pz, col[0], col[1], col[2], 1.18, footLayer)
        })
      }
    }

    // Calcanhar traseiro arredondado sólido (rebaixado para zero aba saliente em Pés Perfil e zero fenda em Pés Costas!)
    for (let lx = -13.5; lx <= 13.5; lx += 1.0) {
      for (let ly = 4.0; ly <= 44.0; ly += 1.0) {
        const er = Math.hypot(lx / 14.0, (ly - 24.0) / 20.5)
        if (er > 1.0) continue
        const px = cx + medDir * lx
        const pz = -50.2 - 3.6 * Math.sqrt(Math.max(0, 1 - er * er))
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, clamp(0.14 + 0.16 * (1 - smooth(4.0, 20.0, ly)), 0, 0.34))
        put(px, ly, pz, col[0], col[1], col[2], 1.12, footLayer)
      }
    }

    // Fechamento arredondado na base dos dedos (evita fresta no antepé)
    for (let lx = -40; lx <= 32; lx += 1.15) {
      for (let ly = 0; ly <= 22; ly += 1.15) {
        const er = Math.hypot((lx + 4) / 36, (ly - 11) / 11.5)
        if (er > 1.0) continue
        const px = cx + medDir * lx
        const lz = 106.0 + 4.0 * (1 - er)
        const col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, ly < 6 ? 0.22 : 0.08)
        put(px, ly, lz, col[0], col[1], col[2], 1.20, footLayer)
      }
    }

    // 2. Cinco dedos proporcionais em arco diagonal suave + unhas delicadas
    for (const toe of TOES) {
      const steps = Math.max(18, Math.ceil(toe.len / 1.0))
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const z = (toe.zStart - 9.0) + u * (toe.len + 9.0)
        const cap = u > 0.80 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((u - 0.80) / 0.20, 2))) : 1.0
        const w = toe.w * mix(1.02, 0.84, u) * cap
        const h = toe.h * mix(1.04, 0.80, u) * cap
        const yArch = 1.4 * Math.sin(u * Math.PI) * (u < 0.72 ? 1.0 : 0.4)
        const yBase = 0.0 + (u > 0.82 ? 2.4 * ((u - 0.82) / 0.18) : 0.0)
        const cy = yBase + h * 0.92 + yArch

        const ctrl = [
          [-w, cy - h * 0.18], [-w * 0.72, cy + h * 0.66], [0, cy + h * 0.92],
          [w * 0.72, cy + h * 0.66], [w, cy - h * 0.18], [w * 0.72, yBase + 0.6],
          [0, yBase], [-w * 0.72, yBase + 0.6], [-w, cy - h * 0.18],
        ]
        const nodes = smoothNodes2D(ctrl, 2)
        tracePolyline(nodes, 0.95, (lx, py) => {
          const isTop = py > cy
          const px = cx + medDir * (toe.mOff + lx)
          let col = mixRGB(SKIN_PAL.base, SKIN_PAL.shade, isTop ? 0.05 : 0.20)
          col = mixRGB(col, SKIN_PAL.blush, 0.22 * smooth(0.62, 1.0, u))
          put(px, Math.max(0.0, py), z, col[0], col[1], col[2], 0.98, footLayer)
        })
      }

      const nLen = Math.max(5.5, toe.len * 0.22)
      const nW = toe.w * toe.nailScale
      const zCenter = toe.zStart + toe.len * 0.76
      for (let v = 0; v <= 1; v += 0.18) {
        const nz = zCenter + (v - 0.5) * nLen
        for (let u = -1; u <= 1; u += 0.24) {
          if (Math.abs(u) > (v < 0.25 ? Math.sin((v / 0.25) * Math.PI * 0.5) : 1.0)) continue
          const px = cx + medDir * (toe.mOff + u * nW)
          const py = toe.h * 1.72 + 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - u * u))
          let col = v > 0.78 ? mixRGB(NAIL_PAL.base, NAIL_PAL.tip, 0.75) : NAIL_PAL.base
          if (Math.abs(u) > 0.78) col = mixRGB(col, NAIL_PAL.edge, 0.30)
          put(px, py, nz, col[0], col[1], col[2], 0.85, nailLayer)
        }
      }
    }
  }
}
