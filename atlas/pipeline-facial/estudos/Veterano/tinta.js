import dna from './DNA.json'
import * as T from 'three'

// Pintura facial em planos pictóricos orgânicos no padrão Cinza/Atlas (v10).
// Planos anatômicos curvos com hachuras direcionais (`brush`) sobre veladuras suaves (`glaze`),
// sem retângulos rígidos na testa/bochecha/perfil, 2200 pinceladas a óleo e emenda contínua.
export function tinta() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 3072
  const c = canvas.getContext('2d')
  c.scale(3, 3)

  let seed = 77
  const rand = () => (((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0)) / 4294967296)
  const R = dna.frente
  const col = dna.cores
  const base = col.pele

  c.fillStyle = base
  c.fillRect(0, 0, 1024, 1024)

  function poly(color, pts, a = 1) {
    c.beginPath()
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) c.moveTo(pts[i][0], pts[i][1])
      else c.lineTo(pts[i][0], pts[i][1])
    }
    c.closePath()
    c.globalAlpha = a
    c.fillStyle = color
    c.fill()
    c.globalAlpha = 1
  }

  function dot(x, y, r, color, a = 1) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.globalAlpha = a
    c.fill()
    c.globalAlpha = 1
  }

  function brush(color, pts, a = 0.5, slope = 0.5, n = 45) {
    poly(color, pts, a)
    c.save()
    c.clip()
    const xx = pts.map((q) => q[0])
    const yy = pts.map((q) => q[1])
    const minX = Math.min(...xx), maxX = Math.max(...xx)
    const minY = Math.min(...yy), maxY = Math.max(...yy)
    for (let i = 0; i < n; i++) {
      const x = minX + rand() * (maxX - minX)
      const y = minY + rand() * (maxY - minY)
      const d = 3 + rand() * 24
      const h = rand() * 2.0
      poly(
        rand() < 0.54 ? '#ffebd1' : '#572613',
        [
          [x, y],
          [x + d * 0.25, y + d * slope * 0.25 - h],
          [x + d, y + d * slope],
          [x + d * 0.5, y + d * slope * 0.5 + h * 0.3],
        ],
        0.028 + rand() * 0.075
      )
    }
    c.restore()
  }

  function glaze(x, y, w, h, color, a) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.globalAlpha = a
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    c.globalAlpha = 1
  }

  function path(points) {
    c.beginPath()
    c.moveTo(points[0][0], points[0][1])
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i]
      const p = points[i + 1]
      c.quadraticCurveTo(x, y, (x + p[0]) / 2, (y + p[1]) / 2)
    }
    const last = points[points.length - 1]
    c.lineTo(last[0], last[1])
  }

  function line(points, color, w, a = 1) {
    path(points)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = w
    c.strokeStyle = color
    c.globalAlpha = a
    c.stroke()
    c.globalAlpha = 1
  }

  const light = col.luz
  const bright = col.luzAlta || '#fae2c6'
  const midShadow = col.sombra
  const dark = col.escura
  const ink = '#291208'

  // =========================================================================
  // 1. LATERAL, NUCA E PESCOÇO POSTERIOR (u = 770 - z * 0.79)
  // Transições orgânicas sem nenhuma borda vertical artificial no perfil!
  // =========================================================================
  glaze(825, 138, 128, 78, light, 0.44)
  glaze(895, 275, 118, 124, '#887262', 0.28)
  glaze(898, 412, 92, 108, midShadow, 0.28)
  glaze(782, 545, 88, 76, midShadow, 0.34)
  glaze(730, 532, 54, 52, dark, 0.32)
  glaze(852, 608, 92, 96, midShadow, 0.26)
  for (let i = 0; i < 750; i++) {
    const x = 755 + rand() * 230
    const y = 98 + rand() * 445
    const d = 3 + rand() * 10
    const h = 1.2 + rand() * 2.4
    poly(
      rand() < 0.52 ? '#f7d9b8' : '#572a16',
      [[x, y], [x + d, y - d * 0.4], [x + d * 0.55, y - d * 0.22 + h]],
      rand() * 0.06
    )
  }

  // =========================================================================
  // 2. FACE FRONTAL E PESCOÇO FRONTAL (centrado em x = 198, simétrico s = -1, +1)
  // =========================================================================
  c.save()
  c.translate(198, 0)

  // Veladuras amplas de iluminação craniana e frontal
  glaze(0, 168, 134, 122, light, 0.58)
  glaze(0, 144, 86, 62, bright, 0.30)
  // Plano orgânico da cúpula/testa (polígono facetado orgânico como Cinza, sem quadrado reto!)
  brush(
    '#ebb98c',
    [[-92, 168], [-58, 106], [0, 92], [58, 106], [92, 168], [76, 242], [0, 254], [-76, 242]],
    0.26,
    -0.85,
    460
  )
  glaze(0, 396, 48, 38, midShadow, 0.38)
  glaze(0, 534, 96, 44, dark, 0.48)

  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)

    // --- TÊMPORAS PLANAS COM TRANSIÇÃO ORGÂNICA (sem faixa retangular dura) ---
    glaze(110, 224, 34, 72, '#8b5336', 0.36)
    brush('#945838', [[88, 154], [116, 174], [128, 228], [126, 286], [96, 274], [84, 212]], 0.24, -2.3, 170)
    brush('#786254', [[102, 178], [130, 198], [132, 294], [108, 284], [100, 232]], 0.20, -2.5, 110)

    // --- RUGAS DA TESTA (orgânicas, quentes e discretas) ---
    for (let j = 0; j < 3; j++) {
      const yy = 222 + j * 22
      const endX = 56 - j * 9
      line([[0, yy + 3], [22, yy + 4], [endX, yy]], '#6e381e', 1.35, 0.42 - j * 0.06)
      line([[0, yy + 5.5], [22, yy + 6.5], [endX - 4, yy + 2.5]], bright, 1.0, 0.36 - j * 0.05)
    }

    // --- GLABELA E ARCO SUPERCILIAR ---
    glaze(0, 286, 20, 22, midShadow, 0.44)
    brush('#874828', [[0, 268], [16, 274], [13, 304], [0, 302]], 0.34, 2.0, 55)
    glaze(54, 268, 44, 14, light, 0.42)
    brush(light, [[16, 266], [56, 258], [92, 268], [82, 278], [20, 280]], 0.28, -0.35, 95)
    line([[5.5, 272], [4.5, 298]], ink, 1.45, 0.54)
    line([[8.5, 274], [8.0, 296]], bright, 1.05, 0.38)

    // --- ÓRBITA PROFUNDA E ENCOVADA ---
    glaze(60, 314, 54, 32, '#2e1309', 0.64)
    brush('#783c20', [[16, 294], [52, 286], [90, 288], [108, 312], [90, 340], [46, 344], [20, 326]], 0.54, 0.38, 160)
    brush('#471e0f', [[20, 298], [58, 291], [94, 298], [102, 316], [84, 330], [44, 332], [24, 318]], 0.58, 0.24, 100)
    brush('#2a1007', [[24, 314], [40, 303], [68, 302], [94, 311], [86, 316], [56, 311], [32, 317]], 0.84, 0.12, 55)

    // --- BOLSA INFERIOR ESCULPIDA + PÉS DE GALINHA ---
    glaze(58, 332, 30, 10, light, 0.38)
    brush('#e6b88d', [[34, 325], [82, 324], [88, 335], [58, 340], [32, 334]], 0.36, -0.25, 75)
    brush('#834424', [[26, 332], [58, 342], [90, 337], [104, 326], [94, 345], [56, 350], [30, 340]], 0.40, -0.35, 85)
    line([[27, 331], [57, 342], [87, 338], [104, 326]], dark, 1.75, 0.70)
    line([[42, 345], [70, 351], [98, 343]], '#6a3319', 1.15, 0.42)
    line([[95, 316], [113, 312]], dark, 1.25, 0.56)
    line([[95, 319], [117, 322]], dark, 1.35, 0.62)
    line([[92, 324], [112, 332]], '#5c2b16', 1.1, 0.48)

    // --- OLHO ESTREITO, ENCOVADO E INTENSO ---
    const eyeLoop = [...R.palpebraSuperior, ...R.palpebraInferior.slice(1, -1).reverse()]
    poly(col.esclera, eyeLoop, 1)
    c.save()
    c.clip()
    glaze(28, 317, 16, 11, '#8c513a', 0.70)
    glaze(94, 316, 16, 11, '#6c4637', 0.74)
    const [ix, iy, ir] = R.iris
    dot(ix, iy, ir * 1.08, '#110603', 0.99)
    dot(ix, iy, ir * 0.90, col.iris, 1)
    glaze(ix + 0.8, iy + ir * 0.36, ir * 0.64, ir * 0.46, col.irisLuz, 0.94)
    dot(ix, iy, ir * 0.50, '#070301', 0.99)
    poly('#1b0b05', [[22, 300], [100, 300], [100, 314], [22, 314]], 0.66)
    dot(ix - s * ir * 0.24, iy - ir * 0.16, ir * 0.18, '#fff7ec', 0.98)
    dot(ix + s * ir * 0.26, iy + ir * 0.22, ir * 0.09, '#ffdcb4', 0.62)
    c.restore()

    line(R.palpebraSuperior, '#100804', 4.2, 0.99)
    line(R.palpebraSuperior.map(([x, y]) => [x, y - 4.2]), dark, 2.0, 0.82)
    line(R.palpebraInferior.slice(1, -1).map(([x, y]) => [x, y + 1.1]), light, 1.6, 0.74)
    line(R.palpebraInferior, '#3f2012', 1.4, 0.86)

    // --- SOBRANCELHAS ESPESSAS EMPLUMADAS ---
    brush(col.sobrancelha, R.sobrancelha, 0.78, -0.35, 95)
    for (let i = 0; i < 290; i++) {
      const t = rand()
      let cxB, cyB, halfH, ang
      if (t < 0.72) {
        const u = t / 0.72
        cxB = 16 + u * 68
        cyB = 299 - u * 16 - Math.sin(u * Math.PI) * 2.5
        halfH = 6.0 - u * 0.8
        ang = -0.34 + u * 0.22
      } else {
        const u = (t - 0.72) / 0.28
        cxB = 84 + u * 27
        cyB = 283 + u * 7
        halfH = 5.2 * (1 - u * 0.58)
        ang = 0.14 + u * 0.40
      }
      const bx = cxB + (rand() - 0.5) * 4
      const by = cyB + (rand() - 0.5) * 2 * halfH
      const len = (6.5 + rand() * 8.5) * (t > 0.82 ? 0.75 : 1)
      const hairCol = i % 10 === 0 ? '#787069' : i % 3 === 0 ? '#2b1e16' : '#120b07'
      c.beginPath()
      c.moveTo(bx, by + 1.5)
      c.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len - 1.5)
      c.strokeStyle = hairCol
      c.lineWidth = 1.05 + rand() * 1.15
      c.lineCap = 'round'
      c.globalAlpha = 0.66 + rand() * 0.30
      c.stroke()
    }
    c.globalAlpha = 1

    // --- MAÇÃ DO ROSTO E CAVIDADE DA BOCHECHA (orgânicos, sem placas retangulares!) ---
    glaze(86, 358, 42, 24, light, 0.46)
    brush('#efb98e', [[46, 352], [78, 338], [112, 344], [120, 362], [96, 382], [62, 384]], 0.32, -0.75, 175)
    glaze(96, 412, 38, 44, '#8a4a2a', 0.42)
    brush('#8c4c2b', [[124, 366], [118, 416], [104, 464], [84, 486], [68, 442], [76, 392], [98, 374]], 0.34, -1.85, 170)

    // --- NARIZ CINZELADO (suave na transição para bochecha, nítido no dorso e narina!) ---
    glaze(20, 350, 18, 44, midShadow, 0.48)
    brush('#8a4928', [[11, 306], [26, 314], [34, 384], [24, 396], [14, 384]], 0.44, -1.5, 130)
    glaze(0, 352, 16, 42, light, 0.46)
    brush('#f0c296', [[0, 304], [10, 308], [12, 378], [0, 390]], 0.46, 2.0, 105)
    glaze(0, 378, 12, 10, bright, 0.34)
    brush('#e6b386', [[18, 378], [32, 380], [31, 392], [19, 392]], 0.44, -0.6, 40)
    brush('#522211', [[0, 390], [24, 392], [18, 408], [0, 410]], 0.66, 0.3, 55)
    poly('#1c0a04', [[9, 400], [22, 394], [29, 400], [20, 406]], 0.96)
    line([[30, 376], [34, 389], [27, 399], [16, 404]], dark, 1.7, 0.72)

    // --- SULCO NASOLABIAL ---
    brush('#e8ba90', [[34, 392], [58, 404], [72, 434], [58, 446], [34, 416]], 0.26, 1.8, 75)
    line([[33, 392], [54, 416], [68, 444], [72, 470]], dark, 1.7, 0.64)
    glaze(48, 474, 68, 50, '#786c63', 0.22)

    // --- BOCA FIRME E SOMBRA SOB O LÁBIO INFERIOR ---
    const upperLip = [...R.labio, ...R.centro.slice().reverse()]
    const lowerLip = [...R.centro, ...R.inferior.slice().reverse()]
    brush(col.boca, upperLip, 0.88, 0.35, 45)
    brush(col.labioLuz, lowerLip, 0.90, -0.45, 55)
    brush(light, [[0, 448], [24, 447], [20, 455], [0, 456]], 0.40, 0.2, 30)
    line(R.centro, '#2b1208', 2.8, 0.96)
    poly('#2c1208', [[46, 444], [56, 446], [51, 450]], 0.82)
    brush('#4a2010', [[0, 458], [32, 456], [24, 476], [0, 478]], 0.50, 0.5, 40)
    glaze(0, 502, 32, 22, light, 0.34)

    // --- PESCOÇO MUSCULAR E SOMBRA SUBMANDIBULAR ---
    glaze(45, 530, 74, 36, dark, 0.38)
    brush('#522413', [[0, 528], [66, 520], [104, 488], [98, 558], [0, 574]], 0.34, -1.2, 95)
    brush('#e3b186', [[26, 554], [66, 548], [84, 624], [44, 638]], 0.24, -1.5, 85)
    line([[76, 512], [54, 576], [32, 634]], dark, 2.0, 0.40)

    c.restore()
  }

  // --- PASSAGEM GLOBAL DE PINCELADAS A ÓLEO (2200 traços anatômicos estilo Cinza!) ---
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 248 - 124
    const y = 112 + rand() * 408
    if ((Math.abs(x) > 112 && y > 350) || (Math.abs(x) > 84 && y > 432) || (y > 306 && y < 328 && Math.abs(x) > 22 && Math.abs(x) < 98)) continue
    const slope = (x < 0 ? -1 : 1) * (y < 276 ? -0.82 : y < 372 ? 0.95 : -1.9)
    const d = 2.4 + rand() * 8.5
    const h = 0.8 + rand() * 2.4
    poly(
      rand() < 0.52 ? '#ffe9cf' : '#421d0e',
      [[x, y], [x + d, y + slope * d], [x + d * 0.55, y + slope * d * 0.55 + h]],
      rand() * 0.088
    )
  }

  // --- TRANSIÇÃO AUTOMÁTICA PARA A COR BASE NO CONTORNO (ZERO COSTURA UV NO PERFIL!) ---
  const cont = R.contorno
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    for (let y = 84; y < 530; y++) {
      let w = 135
      for (let j = 1; j < cont.length; j++) {
        if (y >= cont[j - 1][1] && y <= cont[j][1]) {
          const dy = cont[j][1] - cont[j - 1][1] || 1
          w = cont[j - 1][0] + ((cont[j][0] - cont[j - 1][0]) * (y - cont[j - 1][1])) / dy
          break
        }
      }
      const x0 = Math.max(0, w - 28)
      const g = c.createLinearGradient(x0, 0, w + 4, 0)
      g.addColorStop(0, base + '00')
      g.addColorStop(1, base)
      c.fillStyle = g
      c.fillRect(x0, y, 42, 1.5)
    }
    c.restore()
  }

  c.restore()

  // =========================================================================
  // 3. ORELHA (u = 295 + |x|)
  // =========================================================================
  glaze(444, 348, 30, 64, midShadow, 0.44)
  brush('#461d0f', [[428, 314], [450, 308], [446, 384], [428, 378]], 0.62, -0.9, 75)
  brush('#efc398', [[448, 288], [463, 304], [459, 368], [446, 398], [442, 388], [452, 352], [453, 308]], 0.54, -1.4, 65)
  line([[445, 292], [458, 316], [455, 354], [443, 395]], dark, 1.9, 0.62)
  line([[438, 326], [445, 348], [440, 376]], dark, 1.6, 0.56)

  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return {
    map,
    uv: (x, y, z, m) => [
      (m === 0 || m === 1 ? 198 + x : m === 3 || m === 5 ? 295 + Math.abs(x) : 770 - z * 0.79) / 1024,
      1 - y / 1024,
    ],
  }
}
