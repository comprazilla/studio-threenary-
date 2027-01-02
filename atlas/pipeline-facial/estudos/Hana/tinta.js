import * as T from 'three'
import dna from './DNA.json'

const D = dna.frente
const C = dna.cores

export function tinta() {
  const W = 3072, H = 2304
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')

  // Ilhas UV isoladas (m=0 face, m=1 olho, m=2 cranio, m=3 orelha frente, m=4 pescoco, m=5 orelha tras)
  const mapUv = (x, y, z, m) => {
    if (m === 0) {
      return [
        0.25 + (x / 210) * 0.225,
        1 - (0.04 + ((y - 120) / 465) * 0.91),
      ]
    }
    if (m === 1) {
      const ax = Math.abs(x)
      return [
        0.65 + ((ax - 88) / 50) * 0.065,
        1 - (0.13 + ((y - 399) / 28) * 0.065),
      ]
    }
    if (m === 2) {
      const ang = Math.atan2(x, z + 8)
      return [
        0.74 + (ang / Math.PI) * 0.225,
        1 - (0.24 + ((y - 120) / 390) * 0.48),
      ]
    }
    if (m === 3 || m === 5) {
      const u0 = m === 3 ? 0.80 : 0.91
      return [
        u0 + ((z + 22) / 32) * 0.042,
        1 - (0.13 + ((y - 408) / 56) * 0.095),
      ]
    }
    const ang = Math.atan2(x, z + 34)
    return [
      0.74 + (ang / Math.PI) * 0.225,
      1 - (0.75 + ((y - 470) / 300) * 0.22),
    ]
  }

  const F = (x, y) => {
    const [u, v] = mapUv(x, y, 0, 0)
    return [u * W, (1 - v) * H]
  }
  const E = (ax, y) => {
    const [u, v] = mapUv(ax, y, 0, 1)
    return [u * W, (1 - v) * H]
  }
  const N = (ang, y) => [
    (0.74 + (ang / Math.PI) * 0.225) * W,
    (0.75 + ((y - 470) / 300) * 0.22) * H,
  ]

  let seed = 1409
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  // Queda gaussiana suave (ZERO bordas circulares/ovais!)
  function spot(x, y, rx, ry, color, alpha, rot = 0) {
    const [px, py] = F(x, y)
    const sx = (rx / 210) * 0.225 * W
    const sy = (ry / 465) * 0.91 * H
    ctx.save()
    ctx.translate(px, py)
    if (rot) ctx.rotate(rot)
    ctx.scale(sx, sy)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
    if (m) {
      const rgb = `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}`
      g.addColorStop(0.0, `rgba(${rgb},1)`)
      g.addColorStop(0.32, `rgba(${rgb},0.62)`)
      g.addColorStop(0.68, `rgba(${rgb},0.18)`)
      g.addColorStop(1.0, `rgba(${rgb},0)`)
    } else {
      g.addColorStop(0, color)
      g.addColorStop(1, 'rgba(0,0,0,0)')
    }
    ctx.globalAlpha = alpha
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const symSpot = (ax, y, rx, ry, color, alpha, rot = 0) => {
    spot(ax, y, rx, ry, color, alpha, rot)
    if (ax > 0.5) spot(-ax, y, rx, ry, color, alpha, -rot)
  }

  function lineSym(pts, width, color, alpha) {
    for (const s of [1, -1]) {
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.globalAlpha = alpha
      ctx.beginPath()
      pts.forEach(([x, y], i) => {
        const [px, py] = F(x * s, y)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
      ctx.restore()
    }
  }

  // ------------------------------------------------------------
  // 1. BASE — Pele Oliva-Pessego Jovem e Fresca (ZERO rugas!)
  // ------------------------------------------------------------
  ctx.fillStyle = C.pele
  ctx.fillRect(0, 0, W, H)

  const skGrad = ctx.createLinearGradient(0, 0.24 * H, 0, 0.72 * H)
  skGrad.addColorStop(0.0, C.pele)
  skGrad.addColorStop(0.65, C.pele)
  skGrad.addColorStop(1.0, '#d8af94')
  ctx.fillStyle = skGrad
  ctx.fillRect(0.49 * W, 0.22 * H, 0.50 * W, 0.52 * H)

  const nkGrad = ctx.createLinearGradient(0, 0.74 * H, 0, 0.98 * H)
  nkGrad.addColorStop(0.0, '#cf9e81')
  nkGrad.addColorStop(0.28, C.pele)
  nkGrad.addColorStop(1.0, '#dab297')
  ctx.fillStyle = nkGrad
  ctx.fillRect(0.49 * W, 0.73 * H, 0.50 * W, 0.26 * H)

  // ------------------------------------------------------------
  // 2. PLANOS JUVENIS — Bochechas Cheias, Rubor Pessego e Sardas Leves
  // ------------------------------------------------------------
  // Luz suave na testa lisa e arredondada
  spot(0, 290, 118, 68, C.luz, 0.36)
  // Moldura lateral macia preservando aspecto redondo-juvenil
  symSpot(186, 360, 48, 128, C.sombra, 0.16)
  symSpot(166, 488, 48, 68, C.sombra, 0.10)
  // Bochechas cheias e rosadas (cor natural saudavel de 14 anos!)
  symSpot(100, 444, 62, 40, C.blush, 0.28, -0.15)
  symSpot(104, 434, 42, 24, C.luz, 0.28)
  symSpot(122, 478, 46, 32, C.luz, 0.16)
  // Queixo pequeno delicado e leve sombra sob o labio inferior
  spot(0, 554, 30, 16, C.luz, 0.28)
  spot(0, 537, 26, 8.5, C.sombra, 0.12)
  // Filtro labial suave
  spot(0, 482, 9, 12, C.sombra, 0.18)
  symSpot(10, 483, 6.5, 10, C.luz, 0.18)

  // Sardas bem discretas e organicas na ponte do nariz e bochechas internas
  for (let i = 0; i < 68; i++) {
    const spreadX = (rnd() - 0.5) * 184
    const centerBias = Math.abs(spreadX) < 34 ? 444 : 434
    const fx = spreadX
    const fy = centerBias + (rnd() - 0.5) * 32 + Math.abs(spreadX) * 0.08
    if (Math.hypot(fx, (fy - 442) * 1.4) > 96) continue
    const rad = 1.6 + rnd() * 2.1
    spot(fx, fy, rad, rad * 0.85, '#9d684a', 0.16 + rnd() * 0.22)
  }

  // Micro-textura natural fosca (sem parecer pele plastica nem madura!)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0.02 * W, 0.04 * H, 0.46 * W, 0.91 * H)
  ctx.clip()
  for (let i = 0; i < 900; i++) {
    const px = (0.04 + rnd() * 0.42) * W
    const py = (0.08 + rnd() * 0.84) * H
    ctx.globalAlpha = 0.015 + rnd() * 0.02
    ctx.fillStyle = rnd() < 0.5 ? '#b47f63' : '#fae2cf'
    ctx.beginPath()
    ctx.arc(px, py, 1.0 + rnd() * 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // ------------------------------------------------------------
  // 3. NARIZ CURTO E DELICADO — Coeso, Quente e Levemente Arrebitado (ZERO Giz!)
  // ------------------------------------------------------------
  symSpot(22, 434, 13, 24, C.sombra, 0.22, 0.08)
  symSpot(23, 452, 12, 16, C.sombra, 0.22, 0.14)
  lineSym([[20, 444], [25.5, 451], [25.5, 459], [20, 464]], 5.2, C.sombra, 0.26)
  // Rubor pessego sutil no dorso/ponta e brilho delicado da mesma familia da pele
  spot(0, 455, 18, 13, C.blush, 0.18)
  spot(0, 436, 7.5, 14, C.luz, 0.22)
  spot(0, 456, 9.5, 7.5, '#f6d8c3', 0.24)
  // Sombra suave sob a ponta arrebitada e narinas pequenas em gota
  spot(0, 466, 17, 6.5, C.sombra, 0.42)
  spot(0, 469, 20, 5.5, '#8c5a42', 0.22)
  for (const s of [1, -1]) {
    spot(s * 10.5, 463.0, 4.6, 2.8, '#532b1c', 0.84, s * -0.24)
    spot(s * 10.5, 463.5, 3.0, 1.7, '#2d140c', 0.88, s * -0.24)
  }

  // ------------------------------------------------------------
  // 4. LABIOS JUVENIS — Mais Cheios em Arco Curto Rosado-Pessego
  // ------------------------------------------------------------
  const lipU = D.labio
  const lipC = D.centro
  const lipL = D.inferior
  for (const s of [1, -1]) {
    ctx.save()
    ctx.beginPath()
    lipU.forEach(([x, y], i) => {
      const [px, py] = F(x * s, y)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    for (let i = lipC.length - 1; i >= 0; i--) {
      const [px, py] = F(lipC[i][0] * s, lipC[i][1])
      ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = C.labioSup
    ctx.globalAlpha = 0.88
    ctx.fill()

    ctx.beginPath()
    lipC.forEach(([x, y], i) => {
      const [px, py] = F(x * s, y)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    for (let i = lipL.length - 1; i >= 0; i--) {
      const [px, py] = F(lipL[i][0] * s, lipL[i][1])
      ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = C.boca
    ctx.globalAlpha = 0.90
    ctx.fill()
    ctx.restore()
  }
  // Brilho macio no centro do labio inferior + arco do cupido sutil
  spot(0, 522, 16, 6.0, '#e8a29b', 0.42)
  spot(0, 497, 10, 3.0, C.luz, 0.28)
  lineSym(lipC, 3.4, '#6b322e', 0.80)
  symSpot(44, 512, 6.0, 4.5, '#7e3d37', 0.40)

  // ------------------------------------------------------------
  // 5. SOBRANCELHAS — Macias, Mais Finas e Levemente Arqueadas (Castanho-Grafite)
  // ------------------------------------------------------------
  const browPoly = D.sobrancelha
  for (const s of [1, -1]) {
    ctx.save()
    ctx.beginPath()
    browPoly.forEach(([x, y], i) => {
      const [px, py] = F(x * s, y)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.closePath()
    ctx.fillStyle = '#3d302a'
    ctx.globalAlpha = 0.34
    ctx.filter = 'blur(3px)'
    ctx.fill()
    ctx.filter = 'none'

    ctx.beginPath()
    browPoly.forEach(([x, y], i) => {
      const [px, py] = F(x * s, y)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.closePath()
    ctx.clip()

    ctx.fillStyle = C.sobrancelha
    ctx.globalAlpha = 0.60
    ctx.fill()
    for (let i = 0; i < 140; i++) {
      const t = i / 139
      const bx = 42 + t * 98 + (rnd() - 0.5) * 3
      const arch = -11 * Math.sin(t * Math.PI * 0.92)
      const by = 366 + arch + (rnd() - 0.5) * 8
      const len = 7 + rnd() * 6
      const ang = (-0.52 + t * 0.66) + (rnd() - 0.5) * 0.22
      const [x0, y0] = F(bx * s, by)
      const [x1, y1] = F((bx + Math.cos(ang) * len) * s, by + Math.sin(ang) * len * 0.5)
      ctx.strokeStyle = rnd() < 0.6 ? '#261e1b' : '#4a3b34'
      ctx.lineWidth = 1.6 + rnd() * 1.1
      ctx.globalAlpha = 0.72
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1, y1)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Palpebra lisa / dobra baixa discreta (NADA de olho encapuzado maduro!)
  symSpot(88, 399, 44, 22, '#c8967a', 0.22)
  lineSym([[58, 386], [84, 380], [112, 382], [128, 388]], 2.2, '#b07e64', 0.34)
  // Borda ciliar superior fresca e nitida com cantinho ascendente delicado
  lineSym(D.palpebraSuperior, 7.4, C.cilios, 0.94)
  lineSym(D.palpebraInferior, 2.2, '#6b493a', 0.42)
  symSpot(45, 401, 5.2, 4.0, '#aa5b53', 0.46)

  // ------------------------------------------------------------
  // 6. ILHA OCULAR (m=1) — Olhos Amendoados Jovens e Vivos
  // ------------------------------------------------------------
  const [ex0, ey0] = E(88, 399)
  ctx.save()
  ctx.fillStyle = C.esclera
  ctx.fillRect(0.54 * W, 0.03 * H, 0.22 * W, 0.20 * H)
  const scShade = ctx.createLinearGradient(0, 0.07 * H, 0, 0.18 * H)
  scShade.addColorStop(0.0, 'rgba(90,62,52,0.34)')
  scShade.addColorStop(0.28, 'rgba(130,104,96,0.10)')
  scShade.addColorStop(0.75, 'rgba(242,237,232,0.0)')
  scShade.addColorStop(1.0, 'rgba(162,118,108,0.14)')
  ctx.fillStyle = scShade
  ctx.fillRect(0.54 * W, 0.03 * H, 0.22 * W, 0.20 * H)

  const rxP = (16.8 / 50) * 0.065 * W
  const ryP = (16.8 / 28) * 0.065 * H
  ctx.save()
  ctx.translate(ex0, ey0 - 3)
  ctx.scale(rxP, ryP)
  ctx.fillStyle = C.irisAnel
  ctx.beginPath()
  ctx.arc(0, 0, 1.0, 0, Math.PI * 2)
  ctx.fill()
  const ig = ctx.createRadialGradient(0, 0.14, 0.12, 0, 0, 0.94)
  ig.addColorStop(0.0, '#160b06')
  ig.addColorStop(0.42, C.iris)
  ig.addColorStop(0.80, '#5d361d')
  ig.addColorStop(0.95, C.irisAnel)
  ctx.fillStyle = ig
  ctx.beginPath()
  ctx.arc(0, 0, 0.92, 0, Math.PI * 2)
  ctx.fill()
  const amb = ctx.createRadialGradient(0, 0.44, 0.05, 0, 0.44, 0.50)
  amb.addColorStop(0, C.irisLuz)
  amb.addColorStop(1, 'rgba(138,86,42,0)')
  ctx.globalAlpha = 0.65
  ctx.fillStyle = amb
  ctx.beginPath()
  ctx.arc(0, 0, 0.88, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2
    ctx.strokeStyle = i % 3 === 0 ? '#9c6334' : '#26130a'
    ctx.lineWidth = 0.024
    ctx.globalAlpha = 0.25
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34)
    ctx.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#0d0604'
  ctx.beginPath()
  ctx.arc(0, 0, 0.38, 0, Math.PI * 2)
  ctx.fill()
  // Duplo brilho jovial vivo
  ctx.fillStyle = C.reflexo
  ctx.globalAlpha = 0.92
  ctx.beginPath()
  ctx.arc(-0.30, -0.30, 0.16, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 0.62
  ctx.beginPath()
  ctx.arc(0.28, 0.28, 0.075, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.restore()

  // ------------------------------------------------------------
  // 7. ORELHAS PEQUENAS (m=3 frente, m=5 tras)
  // ------------------------------------------------------------
  ctx.save()
  const earFront = ctx.createRadialGradient(0.80 * W, 0.13 * H, 10, 0.80 * W, 0.13 * H, 140)
  earFront.addColorStop(0.0, '#aa7156')
  earFront.addColorStop(0.45, '#cc9579')
  earFront.addColorStop(0.80, '#e8bfa5')
  earFront.addColorStop(1.0, C.pele)
  ctx.fillStyle = earFront
  ctx.fillRect(0.75 * W, 0.03 * H, 0.105 * W, 0.20 * H)

  const earBack = ctx.createRadialGradient(0.91 * W, 0.13 * H, 12, 0.91 * W, 0.13 * H, 125)
  earBack.addColorStop(0.0, '#c89578')
  earBack.addColorStop(0.70, '#dfb59a')
  earBack.addColorStop(1.0, '#cf9e82')
  ctx.fillStyle = earBack
  ctx.fillRect(0.86 * W, 0.03 * H, 0.11 * W, 0.20 * H)
  ctx.restore()

  // ------------------------------------------------------------
  // 8. PESCOCO ESGUIO E LISO (m=4)
  // ------------------------------------------------------------
  ctx.save()
  const jawSh = ctx.createLinearGradient(0, 0.74 * H, 0, 0.84 * H)
  jawSh.addColorStop(0.0, 'rgba(138,88,62,0.42)')
  jawSh.addColorStop(0.55, 'rgba(168,112,84,0.12)')
  jawSh.addColorStop(1.0, 'rgba(168,112,84,0.0)')
  ctx.fillStyle = jawSh
  ctx.fillRect(0.49 * W, 0.74 * H, 0.50 * W, 0.12 * H)
  for (const s of [1, -1]) {
    ctx.beginPath()
    const [x0, y0] = N(s * 1.15, 550)
    const [x1, y1] = N(s * 0.25, 748)
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.strokeStyle = C.luz
    ctx.lineWidth = 28
    ctx.globalAlpha = 0.14
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  ctx.restore()

  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  map.needsUpdate = true
  return { map, uv: mapUv }
}
