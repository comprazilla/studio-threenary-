import { peruca } from './peruca.js'

// Coque-coroa alto trancado grisalho-prateado da Soraia (v2):
// - Zero z-fighting (raios escalonados monotonicamente por faixa)
// - Zero pontas quadradas na testa ou faixa branca na nuca
// - Zero faixas escuras saltadas no topo
// - Tranca de 3 mechas real envolvida em coroa no topo posterior!

export function cabelo(D) {
  const { sin, cos, PI } = Math

  const edge = [
    [0.00, 224],
    [0.42, 232],
    [0.78, 258],
    [1.06, 304],
    [1.26, 344],
    [1.46, 360],
    [1.76, 396],
    [2.05, 450],
    [2.44, 466],
    [Math.PI, 474],
  ]
  const hairlineY = a => {
    for (let i = 1; i < edge.length; i++) {
      const [u, y] = edge[i - 1]
      const [v, z] = edge[i]
      if (a <= v) return y + (z - y) * (a - u) / (v - u)
    }
    return 474
  }

  const { brush: b, finish, r } = peruca(D, hairlineY)

  // Superficie cranial real da Soraia em elipsoide suave (centro 0, 300, -6)
  // Raio base calibrado ao mesh real para abracar a cabeca com ZERO flutuacao!
  const skull = (theta, phi, pad = 6) => {
    const rx = 192 + pad, ry = 200 + pad, rz = 206 + pad
    const st = sin(theta), ct = cos(theta)
    return [rx * st * sin(phi), 300 - ry * ct, -6 + rz * st * cos(phi)]
  }
  const bunCenter = [0, 146, -158]

  // -------------------------------------------------------------------------
  // 1. COBERTURA CONTINUA DA COROA (CAMADA 0 — 100% VEDADA NO TOPO E NA NUCA!)
  // -------------------------------------------------------------------------
  const N = 48
  for (let i = 0; i < N; i++) {
    const phi = (2 * PI * i) / N
    const ap = Math.abs(phi <= PI ? phi : 2 * PI - phi)
    const yStart = hairlineY(ap) + (ap > 1.7 ? 6 : 0)
    const cosT0 = Math.max(-0.92, Math.min(0.92, (300 - yStart) / 200))
    const theta0 = Math.acos(cosT0)
    const pad0 = 6.2 + (i % 3) * 0.9
    const padMid = pad0 + 2.8
    const padTop = pad0 + 4.4

    let dPhi = PI - phi
    while (dPhi > PI) dPhi -= 2 * PI
    while (dPhi < -PI) dPhi += 2 * PI

    const p0 = skull(theta0, phi, pad0)
    const p1 = skull(theta0 * 0.72 + 0.10, phi + dPhi * 0.24, padMid)
    const p2 = skull(theta0 * 0.40 + 0.16, phi + dPhi * 0.54, padTop)
    const p3 = [
      bunCenter[0] + sin(phi) * 34,
      bunCenter[1] + 22 + cos(phi) * 14,
      bunCenter[2] + 30 + cos(phi) * 18,
    ]
    const light = 0.88 + 0.18 * (i % 3 === 0 ? 1 : 0.35) + (r() - 0.5) * 0.08
    b([p0, p1, p2, p3], 28 + (i % 2) * 4, null, 0, light, 3.0, {
      segs: 24,
      taperStart: 0.10,
      taperEnd: 0.06,
      rootDark: 0.76,
      widthFn: t => (0.62 + 0.38 * Math.min(1, t / 0.08)) * (1.0 - 0.12 * t),
    })
  }

  // Fechamento completo da cupula superior cobrindo 100% os flancos ate o coque!
  for (let i = 0; i < 24; i++) {
    const ang = -1.35 + (i / 23) * 2.70
    const y0 = hairlineY(Math.abs(ang))
    const th0 = Math.acos(Math.max(-0.9, Math.min(0.9, (300 - y0) / 200)))
    const pad = 8.4 + (i % 3) * 0.8
    const p0 = skull(th0, ang, pad)
    const p1 = skull(th0 * 0.56 + 0.08, ang * 0.90, pad + 1.8)
    const p2 = skull(0.28 + Math.abs(ang) * 0.24, PI + ang * 0.45, pad + 2.4)
    const p3 = [sin(ang) * 48, bunCenter[1] + 18, bunCenter[2] + 24]
    b([p0, p1, p2, p3], 28, null, 0, 0.92 + (i % 2) * 0.14, 2.8, {
      segs: 22,
      rootDark: 0.78,
      widthFn: t => (0.64 + 0.36 * Math.min(1, t / 0.10)) * (1.0 - 0.10 * t),
    })
  }
  // Pontes laterais + fecho central continuo no apice (100% solido no Topo!)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const f = i / 7
      const phiStart = s * (0.68 + f * 0.98)
      const p0 = skull(0.76 + f * 0.24, phiStart, 9.2 + (i % 2) * 0.8)
      const p1 = skull(0.46 + f * 0.14, s * (1.58 + f * 0.42), 11.2 + (i % 2) * 0.8)
      const p2 = skull(0.42 + f * 0.08, s * (2.32 + f * 0.36), 11.6)
      const p3 = [s * (58 - f * 20), bunCenter[1] + 16, bunCenter[2] + 24]
      b([p0, p1, p2, p3], 28, null, 0, 0.94 + (i % 2) * 0.12, 3.0, {
        segs: 20,
        rootDark: 0.82,
        widthFn: () => 1.0,
      })
    }
  }
  for (let i = 0; i < 9; i++) {
    const xOff = -64 + (i / 8) * 128
    const p0 = [xOff * 1.15, 226 + Math.abs(xOff) * 0.18, 166 - Math.abs(xOff) * 0.25]
    const p1 = [xOff * 0.95, 118, 72 - Math.abs(xOff) * 0.15]
    const p2 = [xOff * 0.78, 92, -32]
    const p3 = [xOff * 0.56, 134, -126]
    const p4 = [xOff * 0.42, bunCenter[1] + 18, bunCenter[2] + 20]
    b([p0, p1, p2, p3, p4], 26, [0, 1, 0], 0, 0.92 + (i % 2) * 0.12, 3.0, {
      segs: 22,
      rootDark: 0.80,
      widthFn: t => (0.72 + 0.28 * Math.min(1, t / 0.10)),
    })
  }

  // -------------------------------------------------------------------------
  // 2. LATERAIS PUXADAS PARA TRAS COM ELEGANCIA (ACIMA DAS ORELHAS LIVRES!)
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const lanes = [
      { phi0: s * 0.52, y0: 244, y1: 158, pad: 12.5, light: 1.04 },
      { phi0: s * 0.84, y0: 270, y1: 164, pad: 13.5, light: 0.96 },
      { phi0: s * 1.14, y0: 316, y1: 170, pad: 12.8, light: 1.08 },
      { phi0: s * 1.42, y0: 356, y1: 178, pad: 13.2, light: 0.92 },
    ]
    lanes.forEach(({ phi0, y0, y1, pad, light }, li) => {
      const th0 = Math.acos(Math.max(-0.9, Math.min(0.9, (300 - y0) / 200)))
      const pts = [
        skull(th0, phi0, pad - 1.5),
        skull(th0 * 0.78 + 0.08, phi0 + s * 0.44, pad + 1.5),
        skull(th0 * 0.50 + 0.22, phi0 + s * 0.98, pad + 2.5),
        [s * (56 - li * 4), y1, -142 - li * 5],
      ]
      b(pts, 18, null, 2, light, 3.2, {
        segs: 22,
        morphScale: 0.25,
        rootDark: 0.74,
        widthFn: t => (0.45 + 0.55 * Math.min(1, t / 0.14)) * (1.0 - 0.24 * t),
      })
    })
  }

  // -------------------------------------------------------------------------
  // 3. COQUE-COROA ALTO TRANCADO (3 MECHAS ENTRELACADAS DE VERDADE!)
  // -------------------------------------------------------------------------
  const tilt = 0.68
  const cT = cos(tilt), sT = sin(tilt)
  const bunPt = (rx, ry, ang, lift = 0) => {
    const x = rx * cos(ang)
    const u = ry * sin(ang)
    return [
      bunCenter[0] + x,
      bunCenter[1] - u * sT - lift * cT,
      bunCenter[2] + u * cT - lift * sT,
    ]
  }
  const bunNorm = [0, cT, -sT]

  // Nucleo espiralado denso no centro do coque
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * 2 * PI
    const pts = []
    for (let k = 0; k <= 10; k++) {
      const t = k / 10
      const ang = a0 + t * 1.65 * PI
      const rad = 68 * (1 - 0.72 * t)
      pts.push(bunPt(rad * 1.08, rad * 0.92, ang, -6 + 26 * t))
    }
    b(pts, 28, bunNorm, 1, 0.84 + (i % 2) * 0.18, 9, {
      segs: 24,
      morphScale: 0.18,
      rootDark: 0.88,
      widthFn: t => 0.76 + 0.30 * sin(t * PI),
    })
  }

  function addBraidRing(rx, ry, liftBase, braidWaves, weaveAmp, ribbonW, lightBase = 1.02) {
    for (let s = 0; s < 3; s++) {
      const phase = (s / 3) * 2 * PI
      const pts = []
      const steps = 46
      for (let k = 0; k <= steps; k++) {
        const ang = (k / steps) * 2 * PI
        const w = ang * braidWaves + phase
        const dr = weaveAmp * sin(w)
        const dl = weaveAmp * 0.95 * cos(w)
        pts.push(bunPt(rx + dr, ry + dr * 0.88, ang, liftBase + dl))
      }
      const shade = lightBase + (s === 0 ? 0.16 : s === 1 ? -0.10 : 0.04)
      b(pts, ribbonW, bunNorm, 1, shade, 11, {
        segs: 56,
        roundCap: false,
        morphScale: 0.15,
        rootDark: 0.95,
        tileOverride: s === 0 ? 0 : s === 1 ? 2 : 5,
        widthFn: () => 1.0,
      })
    }
  }

  addBraidRing(90, 74, 8, 9, 11.0, 23, 1.02)
  addBraidRing(62, 50, 24, 7, 9.5, 22, 1.08)
  addBraidRing(32, 26, 36, 5, 7.5, 20, 1.04)

  // Filetes prateados finos iluminando a crista das trancas
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * 2 * PI
    const pts = []
    for (let k = 0; k <= 8; k++) {
      const ang = a0 + (k / 8) * 1.1
      pts.push(bunPt(90 + 6 * sin(ang * 9), 74 + 6 * sin(ang * 9), ang, 22 + 6 * cos(ang * 9)))
    }
    b(pts, 7.0, bunNorm, 1, 1.24, 3, { segs: 16, morphScale: 0.2, rootDark: 0.92, tileOverride: 3 })
  }

  // -------------------------------------------------------------------------
  // 4. FIOS SOLTOS DISCRETOS ATRAS DAS ORELHAS (VIDA ORGANICA)
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    b(
      [
        skull(2.14, PI + s * 1.04, 6.5),
        [s * 144, 444, -92],
        [s * 136, 478, -108],
      ],
      5.5, [s, 0, -0.5], 3, 1.18, 2, { segs: 12, morphScale: 0.85, tileOverride: 3 },
    )
  }

  return finish()
}
