import { peruca } from './peruca.js'

// Bob curto arredondado na altura do queixo com franja fina desfiada (Hana, ~14 anos, v4).
// - Cupula perfeitamente redonda com transicao suave nas temporas (zero degrau lateral!)
// - Franja inteiramente modelada sobre a curva real da testa (zero viseira flutuando no perfil!)
// - Duas camadas suaves (base cheia + fios finos desfiados) — zero dentes serrilhados!
// - Cortinas laterais abracando macas e maxilar sem fresta acima da sobrancelha.

export function cabelo(D) {
  const { sin, cos, PI, exp, pow, max, min, abs } = Math
  const clamp = (v, a, b) => max(a, min(b, v))
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)
  }

  const edge = [
    [0.00, 240],
    [0.48, 248],
    [0.84, 278],
    [1.14, 336],
    [1.40, 366],
    [1.76, 396],
    [2.12, 444],
    [2.52, 466],
    [PI, 476],
  ]
  const hairlineY = a => {
    for (let i = 1; i < edge.length; i++) {
      const [u, y] = edge[i - 1], [v, z] = edge[i]
      if (a <= v) return y + (z - y) * (a - u) / (v - u)
    }
    return 476
  }
  const { brush: b, finish, r } = peruca(D, hairlineY)

  // Elipsoide cranial redondo da Hana (centro 0, 306, -8, raios 193, 181, 191)
  const skull = (theta, phi, pad = 9) => {
    const rx = 193 + pad, ry = 181 + pad, rz = 191 + pad
    const st = sin(theta), ct = cos(theta)
    return [rx * st * sin(phi), 306 - ry * ct, -8 + rz * st * cos(phi)]
  }

  // Superficie frontal REAL da testa/temporas (interpolada do DNA.json v4)
  // garante que a franja abrace a pele com apenas 4..9 unidades de folga!
  const fKeys = [
    [128, -14, 0],
    [144, 50, 88],
    [168, 106, 130],
    [202, 142, 160],
    [240, 165, 178],
    [282, 177, 187],
    [326, 179, 192],
    [364, 175, 194],
  ]
  const interp = (y, col) => {
    if (y <= fKeys[0][0]) return fKeys[0][col]
    for (let i = 1; i < fKeys.length; i++) {
      if (y <= fKeys[i][0]) {
        const [y0, v0] = [fKeys[i - 1][0], fKeys[i - 1][col]]
        const [y1, v1] = [fKeys[i][0], fKeys[i][col]]
        return v0 + (v1 - v0) * (y - y0) / (y1 - y0)
      }
    }
    return fKeys[fKeys.length - 1][col]
  }
  const foreheadPt = (xFrac, y, pad = 6) => {
    const wY = interp(y, 2)
    const fZ = interp(y, 1)
    const t = clamp(abs(xFrac), 0, 1)
    const q = pow(max(0, 1 - t * t), 0.62)
    const x = xFrac * wY
    // Perfil suave das temporas
    const zTan = -2 + 12 * smoothstep(200, 340, y)
    const z = zTan + (fZ - zTan) * q
    // Folga normalizada (sai um pouco para frente + lados na curva da testa)
    const nx = xFrac * 0.85
    const nz = max(0.35, q)
    const nl = Math.hypot(nx, nz)
    return [x + (nx / nl) * pad, y, z + (nz / nl) * pad]
  }

  // -------------------------------------------------------------------------
  // 1. CUPULA ARREDONDADA CONTINUA (CAMADA 0 — TRANSICAO SUAVE NAS TEMPORAS!)
  // Sem salto abrupto de thEnd em ap=0.85!
  // -------------------------------------------------------------------------
  const N = 52
  for (let i = 0; i < N; i++) {
    const phi = (2 * PI * i) / N
    const ap = abs(phi <= PI ? phi : 2 * PI - phi)
    // Curva continua do comprimento da cupula (frente para no topo da testa, laterais e nuca descem suave)
    const tSide = smoothstep(0.60, 1.38, ap)
    const tBack = smoothstep(1.15, 1.85, ap)
    const thEnd = 0.72 + 0.76 * tSide + 0.66 * tBack
    const pad = 8.0 + (i % 3) * 0.8
    const pts = [
      skull(0.06, phi, pad),
      skull(thEnd * 0.34, phi, pad + 1.2),
      skull(thEnd * 0.68, phi, pad + 2.0),
      skull(thEnd, phi, pad + 1.8),
    ]
    b(pts, 28 + (i % 2) * 3, null, 0, 0.90 + (i % 3) * 0.08, 2.8, {
      segs: 22,
      rootDark: 0.84,
      widthFn: t => (0.60 + 0.40 * min(1, t / 0.14)) * (1.0 - 0.16 * max(0, (t - 0.76) / 0.24)),
    })
  }

  // -------------------------------------------------------------------------
  // 2. SAIA DO BOB NA NUCA E LATERAIS (ALTURA DO QUEIXO, BARRA MACIA!)
  // -------------------------------------------------------------------------
  for (let i = 0; i < 38; i++) {
    const a = 0.96 + (i / 37) * (2 * PI - 1.92)
    const s = sin(a), c = cos(a)
    const earBulge = 10 * exp(-(((abs(a <= PI ? a : 2 * PI - a) - 1.66) / 0.34) ** 2))
    const yTip = 532 + 18 * max(0, -c) + (r() - 0.5) * 7
    const tuck = 24 + 16 * max(0, -c)
    const pad = 11.0 + earBulge + (i % 3) * 1.1
    b(
      [
        skull(0.14, a, 9.5 + (i % 3) * 0.9),
        skull(0.74, a, 12.2 + earBulge * 0.4),
        skull(1.40, a, 14.5 + earBulge * 0.7),
        [s * (206 + earBulge * 0.95), 424, c * (198 + earBulge * 0.35) - 8],
        [s * (196 - tuck * 0.45 + earBulge * 0.35), yTip - 40, c * (186 - tuck * 0.4) - 10],
        [s * (168 - tuck), yTip, c * (158 - tuck) - 8],
      ],
      31 + r() * 4, null, 1, 0.92 + (i % 3) * 0.08, 4.0,
      {
        segs: 24,
        morphScale: 0.42,
        rootDark: 0.84,
        widthFn: t => (0.58 + 0.42 * min(1, t / 0.12)) * (1.0 - 0.38 * max(0, (t - 0.76) / 0.24)),
      },
    )
  }

  // Pontas leves texturizadas e macias na barra do bob
  for (let i = 0; i < 20; i++) {
    const a = 1.08 + (i / 19) * (2 * PI - 2.16)
    const s = sin(a), c = cos(a)
    const yTip = 538 + 18 * max(0, -c) + (r() - 0.5) * 9
    const bend = (r() - 0.5) * 0.06
    b(
      [
        skull(1.58, a, 10.5),
        [s * 202, 456, c * 195 - 8],
        [sin(a + bend) * 182, yTip - 26, cos(a + bend) * 175 - 8],
        [sin(a + bend * 1.2) * 158, yTip, cos(a + bend * 1.2) * 150 - 6],
      ],
      19 + r() * 4, null, 3, 0.98 + r() * 0.14, 2.8,
      { segs: 16, morphScale: 0.78, widthFn: t => 0.90 * (1 - 0.62 * t * t) },
    )
  }

  // -------------------------------------------------------------------------
  // 3. CORTINAS LATERAIS ENVOLVENDO TEMPORAS E BOCHECHAS (ZERO FRESTA NO PERFIL!)
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    // Mecha frontal da tempora cobrindo o encontro franja/lateral
    b(
      [
        skull(0.14, s * 0.42, 8.5),
        foreheadPt(s * 0.72, 224, 9.5),
        foreheadPt(s * 0.88, 306, 10.0),
        [s * 198, 400, 96],
        [s * 186, 476, 106],
        [s * 160, 534, 114],
      ],
      28, [s * 0.86, 0, 0.50], 1, 1.00, 3.6,
      {
        segs: 24,
        morphScale: 0.48,
        rootDark: 0.86,
        widthFn: t => (0.62 + 0.38 * min(1, t / 0.12)) * (1.0 - 0.44 * max(0, (t - 0.65) / 0.35)),
      },
    )
    b(
      [
        skull(0.20, s * 0.68, 9.5),
        foreheadPt(s * 0.86, 250, 10.0),
        [s * 208, 344, 72],
        [s * 214, 434, 72],
        [s * 194, 502, 84],
        [s * 168, 540, 92],
      ],
      31, [s * 0.94, 0, 0.34], 1, 0.94, 3.8,
      {
        segs: 24,
        morphScale: 0.45,
        rootDark: 0.84,
        widthFn: t => (0.62 + 0.38 * min(1, t / 0.12)) * (1.0 - 0.40 * max(0, (t - 0.68) / 0.32)),
      },
    )
    b(
      [
        skull(0.26, s * 0.92, 10.0),
        skull(0.86, s * 1.06, 13.0),
        skull(1.48, s * 1.18, 15.0),
        [s * 216, 424, 24],
        [s * 204, 476, 46],
        [s * 170, 538, 62],
      ],
      33, [s, 0, 0.16], 1, 0.92, 3.8,
      {
        segs: 22,
        morphScale: 0.44,
        rootDark: 0.84,
        widthFn: t => (0.60 + 0.40 * min(1, t / 0.14)) * (1.0 - 0.38 * t * t),
      },
    )
  }

  // -------------------------------------------------------------------------
  // 4. FRANJA SUAVE EM CAMADAS (COLADA NA TESTA, ZERO SERRILHADO, ZERO VISEIRA!)
  // -------------------------------------------------------------------------
  // Camada 4A: Veu interno continuo cruzando toda a testa (xFrac -0.78..+0.78)
  const baseCount = 13
  for (let i = 0; i < baseCount; i++) {
    const u = -1 + (2 * i) / (baseCount - 1) // -1..+1
    const xfTop = u * 0.32
    const xfMid = u * 0.64
    const xfTip = u * 0.82
    // Levemente mais comprida nas bordas para abracar a sobrancelha e emoldurar o rosto
    const yTip = 330 + 16 * u * u + (i % 2) * 3.5
    const pad = 6.2 + (i % 2) * 0.9 + exp(-u * u * 3) * 0.8
    const pts = [
      skull(0.10, xfTop * 0.85, 7.6),
      foreheadPt(xfTop * 1.18, 186, pad + 1.2),
      foreheadPt(xfMid, 250, pad + 1.0),
      foreheadPt(xfTip * 0.94, 304, pad + 0.6),
      foreheadPt(xfTip, yTip, pad + 0.2),
    ]
    b(pts, 25 + (i % 3) * 2.5, [u * 0.48, 0.08, 0.88], 2, 0.92 + (i % 3) * 0.05, 2.2, {
      segs: 22,
      morphScale: 0.48,
      rootDark: 0.86,
      widthFn: t => (0.64 + 0.36 * min(1, t / 0.14)) * (1.0 - 0.56 * max(0, (t - 0.64) / 0.36)),
    })
  }

  // Camada 4B: Fios desfiados leves e pontiagudos sobrepostos (textura aerea natural!)
  const wispOffsets = [-0.74, -0.58, -0.44, -0.30, -0.17, -0.05, 0.06, 0.18, 0.31, 0.46, 0.61, 0.76]
  wispOffsets.forEach((u, wi) => {
    const yTip = 334 + 14 * u * u + (wi % 3) * 4.5
    const pad = 8.4 + (wi % 2) * 1.0
    const pts = [
      skull(0.12, u * 0.28, 8.8),
      foreheadPt(u * 0.45, 194, pad + 1.2),
      foreheadPt(u * 0.72, 260, pad + 0.9),
      foreheadPt(u * 0.90, 312, pad + 0.4),
      foreheadPt(u * 0.96, yTip, pad + 0.2),
    ]
    b(pts, 14.5 + (wi % 2) * 2.2, [u * 0.48, 0.06, 0.88], 2, 1.04 + (wi % 3) * 0.05, 2.0, {
      segs: 20,
      morphScale: 0.62,
      rootDark: 0.88,
      widthFn: t => (0.58 + 0.42 * min(1, t / 0.12)) * (1.0 - 0.78 * pow(max(0, (t - 0.48) / 0.52), 1.35)),
    })
  })

  return finish()
}
