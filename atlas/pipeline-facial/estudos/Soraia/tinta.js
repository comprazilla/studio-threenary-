import * as T from 'three'
import dna from './DNA.json'

const D = dna.frente

// Paleta mogno-ebano luminosa com subtom ambar (evita sombras esmagadas em preto
// sob iluminacao de estudio, mantendo a pele rica, quente e fosca — ZERO nariz branco!)
const C = {
  pele: '#6b432d',
  luz: '#8e5c40',
  luzSuave: '#9d684a',
  sombra: '#442617',
  sombraFunda: '#2d170d',
  blush: '#7f3c33',
  boca: '#7b4842',
  labioSup: '#623531',
  iris: '#2a160d',
  irisLuz: '#8d562c',
  irisAnel: '#120805',
  esclera: '#e2d8cf',
  cilios: '#18100d',
  sobrancelha: '#2f3137',
  fioPrata: '#cdd2da',
  reflexo: '#f5e7d5',
  vinco: '#321a0f',
}

export function tinta() {
  const W = 3072, H = 2304
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')

  // Ilhas UV isoladas (m=0 face, m=1 olho, m=2 cranio, m=3 orelha frente, m=4 pescoco, m=5 orelha tras)
  const mapUv = (x, y, z, m) => {
    if (m === 0) {
      return [
        0.25 + (x / 205) * 0.225,
        1 - (0.04 + ((y - 95) / 525) * 0.91),
      ]
    }
    if (m === 1) {
      const ax = Math.abs(x)
      return [
        0.65 + ((ax - 87) / 48) * 0.065,
        1 - (0.13 + ((y - 405) / 24) * 0.065),
      ]
    }
    if (m === 2) {
      const ang = Math.atan2(x, z + 6)
      return [
        0.74 + (ang / Math.PI) * 0.225,
        1 - (0.24 + ((y - 95) / 425) * 0.48),
      ]
    }
    if (m === 3 || m === 5) {
      const u0 = m === 3 ? 0.80 : 0.91
      return [
        u0 + ((z + 28) / 40) * 0.042,
        1 - (0.13 + ((y - 428) / 72) * 0.095),
      ]
    }
    const ang = Math.atan2(x, z + 38)
    return [
      0.74 + (ang / Math.PI) * 0.225,
      1 - (0.75 + ((y - 490) / 305) * 0.22),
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
    (0.75 + ((y - 490) / 305) * 0.22) * H,
  ]

  let seed = 6024
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  function spot(x, y, rx, ry, color, alpha, rot = 0) {
    const [px, py] = F(x, y)
    const sx = (rx / 205) * 0.225 * W
    const sy = (ry / 525) * 0.91 * H
    ctx.save()
    ctx.translate(px, py)
    if (rot) ctx.rotate(rot)
    ctx.scale(sx, sy)
    // Queda gaussiana suave (sem bordas circulares/ovais visiveis!)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    const rgb = (() => {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
      return m ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}` : null
    })()
    if (rgb) {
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

  // Vincos organicos em fita continua afinada (ZERO pontilhado de segmentos!)
  function softCrease(pts, maxW, darkAlpha, rimAlpha = 0, rimDy = -2.2) {
    const drawSide = sign => {
      const p2 = pts.map(([x, y]) => F(x * sign, y))
      // Amostra curva quadratica suave
      const steps = 32
      const curvePts = []
      for (let s = 0; s <= steps; s++) {
        const u = s / steps
        const f = u * (p2.length - 1)
        const i0 = Math.min(p2.length - 2, Math.floor(f))
        const t = f - i0
        const px = p2[i0][0] + (p2[i0 + 1][0] - p2[i0][0]) * t
        const py = p2[i0][1] + (p2[i0 + 1][1] - p2[i0][1]) * t
        curvePts.push([px, py, Math.sin(u * Math.PI) ** 0.78])
      }
      function fillRibbon(widthMul, color, alpha, dyPx) {
        const left = [], right = []
        for (let i = 0; i < curvePts.length; i++) {
          const prev = curvePts[Math.max(0, i - 1)]
          const next = curvePts[Math.min(curvePts.length - 1, i + 1)]
          let tx = next[0] - prev[0], ty = next[1] - prev[1]
          const len = Math.hypot(tx, ty) || 1
          tx /= len; ty /= len
          const nx = -ty, ny = tx
          const hw = 0.5 * maxW * widthMul * curvePts[i][2]
          left.push([curvePts[i][0] + nx * hw, curvePts[i][1] + dyPx + ny * hw])
          right.push([curvePts[i][0] - nx * hw, curvePts[i][1] + dyPx - ny * hw])
        }
        ctx.save()
        ctx.fillStyle = color
        ctx.globalAlpha = alpha
        ctx.beginPath()
        left.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
        for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      if (rimAlpha > 0) fillRibbon(2.2, C.luzSuave, rimAlpha * 0.65, rimDy * 4.4)
      fillRibbon(2.6, C.sombra, darkAlpha * 0.34, 0)
      fillRibbon(0.95, C.vinco, darkAlpha * 0.85, 0)
    }
    drawSide(1)
    drawSide(-1)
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
  // 1. BASE — Pele Mogno-Ebano Luminosa e Rica (Zero Preto Esmagado)
  // ------------------------------------------------------------
  ctx.fillStyle = C.pele
  ctx.fillRect(0, 0, W, H)

  // Cranio / posterior
  const skGrad = ctx.createLinearGradient(0, 0.24 * H, 0, 0.72 * H)
  skGrad.addColorStop(0.0, '#5a3825')
  skGrad.addColorStop(0.45, '#68412c')
  skGrad.addColorStop(1.0, '#513120')
  ctx.fillStyle = skGrad
  ctx.fillRect(0.49 * W, 0.22 * H, 0.50 * W, 0.52 * H)

  // Pescoco
  const nkGrad = ctx.createLinearGradient(0, 0.74 * H, 0, 0.98 * H)
  nkGrad.addColorStop(0.0, '#46291a')
  nkGrad.addColorStop(0.28, '#623c28')
  nkGrad.addColorStop(0.85, '#6b432d')
  nkGrad.addColorStop(1.0, '#563523')
  ctx.fillStyle = nkGrad
  ctx.fillRect(0.49 * W, 0.73 * H, 0.50 * W, 0.26 * H)

  // ------------------------------------------------------------
  // 2. PLANOS FACIAIS — Subtom Ambar-Bronze Luminoso e Covas Naturais
  // ------------------------------------------------------------
  spot(0, 266, 128, 78, C.luz, 0.44)
  symSpot(66, 274, 64, 46, C.luzSuave, 0.20)
  // Moldura lateral sutil (preserva estrutura retangular-oval madura)
  symSpot(182, 314, 46, 130, C.sombra, 0.30)
  symSpot(160, 496, 48, 86, C.sombra, 0.28)
  // Arcada supraciliar iluminada
  symSpot(84, 358, 50, 12, C.luzSuave, 0.28)
  spot(0, 362, 14, 18, C.sombra, 0.26)

  // Macas altas com calor terracota discreto (dignidade natural, ZERO blush boneca)
  symSpot(106, 444, 52, 30, C.luzSuave, 0.32, -0.22)
  symSpot(108, 456, 46, 26, C.blush, 0.26, -0.18)
  // Cova submalar sutil
  symSpot(120, 498, 36, 44, C.sombra, 0.30, 0.25)
  // Plenitude leve do maxilar (jowl) e sombra inferior
  symSpot(92, 558, 32, 20, C.luz, 0.28)
  symSpot(112, 578, 38, 16, C.sombra, 0.30, -0.28)
  // Queixo firme luminoso + sulco mentoniano
  spot(0, 594, 32, 18, C.luz, 0.36)
  spot(0, 571, 30, 8, C.sombra, 0.28)
  // Filtro labial
  spot(0, 514, 10, 16, C.sombra, 0.22)
  symSpot(11, 515, 7, 12, C.luz, 0.18)

  // Poros e textura organica fosca (pintura artesanal, sem aspecto plastico)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0.02 * W, 0.04 * H, 0.46 * W, 0.91 * H)
  ctx.clip()
  for (let i = 0; i < 1900; i++) {
    const px = (0.04 + rnd() * 0.42) * W
    const py = (0.08 + rnd() * 0.84) * H
    const rad = 1.2 + rnd() * 4.2
    ctx.globalAlpha = 0.025 + rnd() * 0.04
    ctx.fillStyle = rnd() < 0.52 ? '#3a2013' : '#a06c4e'
    ctx.beginPath()
    ctx.arc(px, py, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // ------------------------------------------------------------
  // 3. NARIZ AQUILINO — Bronze-Mogno Coeso (ZERO Branco / Desbotado!)
  // ------------------------------------------------------------
  symSpot(29, 434, 16, 36, C.sombra, 0.30, 0.08)
  symSpot(31, 466, 17, 26, C.sombra, 0.30, 0.18)
  lineSym([[26, 460], [34, 472], [35, 483], [27, 491]], 8.5, C.sombra, 0.36)
  lineSym([[27, 461], [34.5, 472.5], [35, 482.5]], 3.0, C.vinco, 0.32)
  // Brilho morno na mesma familia da pele (alfa suave — zero aspecto giz!)
  spot(0, 424, 9.5, 22, C.luz, 0.24)
  spot(0, 448, 10.5, 16, C.luzSuave, 0.25)
  spot(0, 479, 13.5, 11.5, C.luzSuave, 0.23)
  symSpot(22, 479, 8.5, 6.5, C.luz, 0.18)
  // Sombra rica sob a ponta cheia e narinas em gota
  spot(0, 494, 24, 9.5, C.sombra, 0.54)
  spot(0, 498, 28, 8.0, C.sombraFunda, 0.36)
  for (const s of [1, -1]) {
    spot(s * 14.2, 489.5, 6.4, 3.8, '#170a06', 0.90, s * -0.22)
    spot(s * 14.2, 490.2, 4.4, 2.3, '#0b0402', 0.92, s * -0.22)
    spot(0, 490.5, 4.2, 5.5, '#3b1e12', 0.42)
  }

  // ------------------------------------------------------------
  // 4. MARCAS REAIS DE IDADE (~60 anos, suaves, organicas e tridimensionais)
  // ------------------------------------------------------------
  symSpot(87, 404, 48, 28, '#3d2114', 0.40)
  symSpot(84, 392, 34, 10, C.luz, 0.26)
  symSpot(76, 417, 26, 7.5, C.luz, 0.22)

  // Linhas horizontais da testa (suaves, quebradas e levemente onduladas)
  softCrease([[0, 232], [30, 231], [66, 235], [96, 242]], 4.0, 0.38, 0.18, -2.0)
  softCrease([[0, 265], [36, 262], [74, 267], [112, 276]], 5.0, 0.46, 0.22, -2.2)
  softCrease([[0, 297], [32, 294], [74, 300], [110, 311]], 5.2, 0.48, 0.22, -2.2)
  softCrease([[0, 329], [28, 327], [60, 333], [92, 341]], 4.2, 0.38, 0.18, -2.0)

  // Glabela discreta e organica (sem parecer tracos duros!)
  softCrease([[9.5, 347], [11, 360], [10.5, 374]], 4.0, 0.42, 0.16, 0)
  softCrease([[20, 353], [19, 366]], 2.6, 0.26, 0.10, 0)

  // Dobra superior encapuzada e bolsa/olheira inferior suave
  softCrease([[50, 399], [72, 386], [98, 387], [122, 398], [132, 405]], 4.8, 0.54, 0.18, -2.0)
  softCrease([[54, 416], [76, 426], [102, 426], [122, 417]], 4.5, 0.44, 0.16, 2.2)
  softCrease([[60, 423], [84, 434], [110, 431]], 3.2, 0.28, 0.10, 2.0)

  // Pes de galinha delicados e afinados nos cantos externos
  softCrease([[126, 405], [142, 397], [157, 390]], 3.4, 0.40, 0.14, -1.6)
  softCrease([[127, 408], [145, 407], [161, 408]], 3.6, 0.42, 0.14, -1.4)
  softCrease([[126, 412], [142, 419], [156, 426]], 3.2, 0.36, 0.12, -1.4)
  softCrease([[124, 416], [136, 427], [146, 436]], 2.6, 0.26, 0.08, -1.2)

  // Sulcos nasolabiais maduros naturais (sombra macia + borda lateral iluminada!)
  lineSym([[34, 481], [45, 503], [58, 532], [65, 558]], 20, C.sombra, 0.24)
  softCrease([[33.5, 480], [45, 502], [58, 532], [65, 558], [67, 569]], 6.8, 0.54, 0.24, -2.4)
  symSpot(55, 514, 18, 28, C.luzSuave, 0.20, -0.35)

  // Linhas de marionete sutis e vinco leve na bochecha
  softCrease([[55, 545], [58, 561], [62, 579]], 4.4, 0.36, 0.14, -1.8)
  softCrease([[88, 466], [96, 486], [100, 508]], 2.8, 0.22, 0.08, 0)

  // ------------------------------------------------------------
  // 5. LABIOS — Malva-Terracota Serenos e Dignos + Linhas Verticais Sutis
  // ------------------------------------------------------------
  const lipU = D.labio.map(([x, y]) => [x, y - 1])
  const lipC = D.centro
  const lipL = D.inferior.map(([x, y]) => [x, y + 1.5])
  for (let x = 6; x <= 42; x += 7.5) {
    softCrease([[x, 524], [x * 0.98, 532]], 1.8, 0.22, 0.08, 0)
    softCrease([[x * 0.96, 559], [x, 565]], 1.7, 0.18, 0.06, 0)
  }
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
    ctx.globalAlpha = 0.92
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
    ctx.globalAlpha = 0.92
    ctx.fill()
    ctx.restore()
  }
  spot(0, 551, 20, 5.0, '#a36860', 0.34)
  for (let x = 5; x <= 38; x += 6) {
    lineSym([[x, 543], [x + 0.4, 556]], 1.6, '#40201d', 0.32)
  }
  lineSym(lipC, 3.8, '#26100d', 0.86)
  symSpot(56, 544, 7.0, 5.0, '#2c130f', 0.44)

  // ------------------------------------------------------------
  // 6. SOBRANCELHAS — Espessas, Retas e Grisalhas (Sem Fios Espetados!)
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
    ctx.fillStyle = '#25262b'
    ctx.globalAlpha = 0.56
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
    ctx.clip() // mantem todos os fios dentro do contorno elegante da sobrancelha!

    ctx.fillStyle = C.sobrancelha
    ctx.globalAlpha = 0.78
    ctx.fill()

    // Camadas suaves e naturais de fios carvao + grisalho-prata
    for (let i = 0; i < 185; i++) {
      const t = i / 184
      const bx = 35 + t * 107 + (rnd() - 0.5) * 4
      const arch = -5.5 * Math.sin(t * Math.PI * 0.85) + (t > 0.72 ? (t - 0.72) * 24 : 0)
      const by = 374 + arch + (rnd() - 0.5) * 11
      const len = 8 + rnd() * 7
      const ang = (t < 0.14 ? -0.82 : -0.22 + t * 0.42) + (rnd() - 0.5) * 0.22
      const [x0, y0] = F(bx * s, by)
      const [x1, y1] = F((bx + Math.cos(ang) * len) * s, by + Math.sin(ang) * len * 0.52)
      const isSilver = rnd() < (0.36 + 0.16 * (1 - t))
      ctx.strokeStyle = isSilver ? (rnd() < 0.55 ? C.fioPrata : '#e1e5eb') : (rnd() < 0.5 ? '#1c1d22' : '#40434c')
      ctx.lineWidth = isSilver ? 2.0 + rnd() * 1.2 : 2.5 + rnd() * 1.6
      ctx.globalAlpha = isSilver ? 0.78 : 0.82
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1, y1)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Cilios e borda palpebral discretos
  lineSym(D.palpebraSuperior, 6.0, C.cilios, 0.90)
  lineSym(D.palpebraInferior, 2.6, '#2e1810', 0.58)
  symSpot(49, 405, 5.5, 4.5, '#3b1b13', 0.65)

  // ------------------------------------------------------------
  // 7. ILHA OCULAR (m=1) — Olho Castanho-Onix Profundo e Sereno
  // ------------------------------------------------------------
  const [ex0, ey0] = E(87, 405)
  ctx.save()
  ctx.fillStyle = C.esclera
  ctx.fillRect(0.54 * W, 0.03 * H, 0.22 * W, 0.20 * H)
  const scShade = ctx.createLinearGradient(0, 0.07 * H, 0, 0.18 * H)
  scShade.addColorStop(0.0, 'rgba(46,26,18,0.56)')
  scShade.addColorStop(0.32, 'rgba(72,46,36,0.22)')
  scShade.addColorStop(0.68, 'rgba(222,212,202,0.0)')
  scShade.addColorStop(1.0, 'rgba(102,64,52,0.22)')
  ctx.fillStyle = scShade
  ctx.fillRect(0.54 * W, 0.03 * H, 0.22 * W, 0.20 * H)
  const tear = ctx.createRadialGradient(E(48, 405)[0], ey0, 0, E(48, 405)[0], ey0, 48)
  tear.addColorStop(0, 'rgba(142,74,64,0.52)')
  tear.addColorStop(1, 'rgba(142,74,64,0)')
  ctx.fillStyle = tear
  ctx.fillRect(0.54 * W, 0.03 * H, 0.22 * W, 0.20 * H)

  const rxP = (14.4 / 48) * 0.065 * W
  const ryP = (14.4 / 24) * 0.065 * H
  ctx.save()
  ctx.translate(ex0, ey0 - 4)
  ctx.scale(rxP, ryP)
  ctx.fillStyle = C.irisAnel
  ctx.beginPath()
  ctx.arc(0, 0, 1.0, 0, Math.PI * 2)
  ctx.fill()
  const ig = ctx.createRadialGradient(0, 0.15, 0.15, 0, 0, 0.94)
  ig.addColorStop(0.0, '#120804')
  ig.addColorStop(0.42, C.iris)
  ig.addColorStop(0.78, '#462616')
  ig.addColorStop(0.95, C.irisAnel)
  ctx.fillStyle = ig
  ctx.beginPath()
  ctx.arc(0, 0, 0.92, 0, Math.PI * 2)
  ctx.fill()
  const amb = ctx.createRadialGradient(0, 0.45, 0.05, 0, 0.45, 0.48)
  amb.addColorStop(0, C.irisLuz)
  amb.addColorStop(1, 'rgba(141,86,44,0)')
  ctx.globalAlpha = 0.58
  ctx.fillStyle = amb
  ctx.beginPath()
  ctx.arc(0, 0, 0.88, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2
    ctx.strokeStyle = i % 3 === 0 ? '#855028' : '#1d0e07'
    ctx.lineWidth = 0.025
    ctx.globalAlpha = 0.28
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 0.36, Math.sin(a) * 0.36)
    ctx.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#080403'
  ctx.beginPath()
  ctx.arc(0, 0, 0.40, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = C.reflexo
  ctx.globalAlpha = 0.86
  ctx.beginPath()
  ctx.arc(-0.30, -0.32, 0.145, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.restore()

  // ------------------------------------------------------------
  // 8. ORELHAS (m=3 frente, m=5 tras) — Mogno Quente Natural
  // ------------------------------------------------------------
  ctx.save()
  const earFront = ctx.createRadialGradient(0.80 * W, 0.13 * H, 10, 0.80 * W, 0.13 * H, 145)
  earFront.addColorStop(0.0, '#2c160c')
  earFront.addColorStop(0.42, '#51311f')
  earFront.addColorStop(0.76, '#7c4e36')
  earFront.addColorStop(1.0, C.pele)
  ctx.fillStyle = earFront
  ctx.fillRect(0.75 * W, 0.03 * H, 0.105 * W, 0.20 * H)

  const earBack = ctx.createRadialGradient(0.91 * W, 0.13 * H, 12, 0.91 * W, 0.13 * H, 130)
  earBack.addColorStop(0.0, '#4f301f')
  earBack.addColorStop(0.65, '#68412b')
  earBack.addColorStop(1.0, '#563523')
  ctx.fillStyle = earBack
  ctx.fillRect(0.86 * W, 0.03 * H, 0.11 * W, 0.20 * H)
  ctx.restore()

  // ------------------------------------------------------------
  // 9. PESCOCO (m=4) — Dobras Maduras e Sombra Suave Sob o Submento
  // ------------------------------------------------------------
  ctx.save()
  const jawSh = ctx.createLinearGradient(0, 0.74 * H, 0, 0.84 * H)
  jawSh.addColorStop(0.0, 'rgba(34,17,10,0.58)')
  jawSh.addColorStop(0.6, 'rgba(42,22,13,0.18)')
  jawSh.addColorStop(1.0, 'rgba(42,22,13,0.0)')
  ctx.fillStyle = jawSh
  ctx.fillRect(0.49 * W, 0.74 * H, 0.50 * W, 0.12 * H)

  for (const [cy, alpha, wid] of [[638, 0.42, 5.8], [676, 0.36, 5.0], [718, 0.28, 4.4]]) {
    ctx.beginPath()
    for (let i = 0; i <= 24; i++) {
      const ang = -1.65 + (i / 24) * 3.30
      const droop = Math.cos(ang * 0.9) * 10
      const [px, py] = N(ang, cy + droop)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = C.luz
    ctx.lineWidth = wid * 1.4
    ctx.globalAlpha = alpha * 0.30
    ctx.stroke()
    ctx.strokeStyle = C.vinco
    ctx.lineWidth = wid
    ctx.globalAlpha = alpha
    ctx.stroke()
  }
  for (const s of [1, -1]) {
    ctx.beginPath()
    const [x0, y0] = N(s * 1.25, 580)
    const [x1, y1] = N(s * 0.28, 772)
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.strokeStyle = C.luzSuave
    ctx.lineWidth = 34
    ctx.globalAlpha = 0.16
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
