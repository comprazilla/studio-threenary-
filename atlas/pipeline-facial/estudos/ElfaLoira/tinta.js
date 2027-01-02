import dna from './DNA.json'
import * as T from 'three'

export function tinta() {
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = 3072
  const c = canvas.getContext('2d')
  c.scale(4, 4)

  let seed = 413
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const R = dna.frente
  const col = dna.cores
  const base = col.pele

  // Uniform sunlit warm peach skin across ALL UV islands
  c.fillStyle = base
  c.fillRect(0, 0, 1024, 768)

  function dot(x, y, r, color, a = 1) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.globalAlpha = a
    c.fill()
    c.globalAlpha = 1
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
  }

  function path(points) {
    c.beginPath()
    c.moveTo(...points[0])
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i], p = points[i + 1]
      c.quadraticCurveTo(x, y, (x + p[0]) / 2, (y + p[1]) / 2)
    }
    c.lineTo(...points.at(-1))
  }

  function line(points, color, w, a = 1) {
    path(points)
    c.lineWidth = w
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.strokeStyle = color
    c.globalAlpha = a
    c.stroke()
    c.globalAlpha = 1
  }

  // Soft airbrushed multi-pass stroke (never a harsh vector wire!)
  function softStroke(points, color, maxW, peakAlpha, layers = 4) {
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      const w = maxW * (1 - t * 0.72)
      const a = peakAlpha * (0.28 + t * 0.42) / layers * 1.9
      line(points, color, w, a)
    }
  }

  // Silky tapered curved hair/lash plume (tapers cleanly to 0px needle tip!)
  function taperedCurve(x0, y0, cx, cy, x1, y1, wRoot, wMid, color, a) {
    const dx0 = cx - x0, dy0 = cy - y0
    const len0 = Math.hypot(dx0, dy0) || 1
    const nx0 = -dy0 / len0, ny0 = dx0 / len0
    const dxm = x1 - x0, dym = y1 - y0
    const lenm = Math.hypot(dxm, dym) || 1
    const nxm = -dym / lenm, nym = dxm / lenm
    const mx = 0.25 * x0 + 0.5 * cx + 0.25 * x1
    const my = 0.25 * y0 + 0.5 * cy + 0.25 * y1

    c.beginPath()
    c.moveTo(x0 + nx0 * wRoot * 0.5, y0 + ny0 * wRoot * 0.5)
    c.quadraticCurveTo(mx + nxm * wMid * 0.5, my + nym * wMid * 0.5, x1, y1)
    c.quadraticCurveTo(mx - nxm * wMid * 0.5, my - nym * wMid * 0.5, x0 - nx0 * wRoot * 0.5, y0 - ny0 * wRoot * 0.5)
    c.closePath()
    c.fillStyle = color
    c.globalAlpha = a
    c.fill()
    c.globalAlpha = 1
  }

  // Tapered double-pointed hair strand (0px root -> soft shaft -> 0px tip) for organic eyebrows!
  function browHair(x0, y0, len, ang, bend, thickness, color, a) {
    const ca = Math.cos(ang), sa = Math.sin(ang)
    const nx = -sa, ny = ca
    const x1 = x0 + ca * len
    const y1 = y0 + sa * len
    const mx = x0 + ca * len * 0.52 + nx * bend
    const my = y0 + sa * len * 0.52 + ny * bend
    c.beginPath()
    c.moveTo(x0, y0)
    c.quadraticCurveTo(mx + nx * thickness * 0.5, my + ny * thickness * 0.5, x1, y1)
    c.quadraticCurveTo(mx - nx * thickness * 0.5, my - ny * thickness * 0.5, x0, y0)
    c.closePath()
    c.fillStyle = color
    c.globalAlpha = a
    c.fill()
    c.globalAlpha = 1
  }

  // Evaluate smooth polyline along t in [0, 1]
  function samplePoly(pts, t) {
    const u = Math.max(0, Math.min(1, t)) * (pts.length - 1)
    const i = Math.min(pts.length - 2, Math.floor(u))
    const f = u - i
    return [
      pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
      pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f
    ]
  }

  // ---- FRONT FACE ISLAND (material 0, centered at u = 200) ----
  c.save()
  c.translate(200, 0)

  // Warm radiant peach-ivory tonal planes across forehead, mid-face, and chin
  glaze(0, 195, 118, 108, '#ffe1c6', 0.72)
  glaze(0, 290, 108, 86, '#ffd9bc', 0.66)
  glaze(0, 466, 98, 102, '#ffd3b5', 0.56)
  glaze(0, 574, 42, 26, '#ffd9bd', 0.68)

  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)

    // Soft warm apricot-coral cheek blush & luminous cheekbone glow
    glaze(96, 468, 52, 42, '#e67247', 0.44)
    glaze(58, 462, 40, 32, '#ffd9bd', 0.58)
    glaze(88, 522, 36, 36, '#d8724a', 0.22)

    // Silky airbrushed burnt-sienna / copper-terracotta upper eyeshadow
    glaze(88, 382, 62, 32, '#c8582e', 0.72)
    glaze(94, 385, 48, 19, '#993617', 0.66)
    glaze(110, 385, 30, 15, '#7c2910', 0.54)
    // Inner orbital bridge shadow (soft, zero hard edge)
    glaze(46, 412, 22, 24, '#c45a34', 0.54)
    // Soft warm peach highlight on mobile eyelid between lash & crease
    glaze(80, 390, 28, 7.5, '#f9c29e', 0.44)

    // Soft sculpted double-eyelid fold (airbrushed gradient shadow, NEVER a hard wire!)
    const creasePts = [[47, 408], [60, 391], [77, 385], [96, 386.5], [113, 391.5], [125, 394.5]]
    softStroke(creasePts, '#752d14', 4.4, 0.58, 5)
    softStroke([[54, 399], [72, 388], [92, 388], [110, 391.5]], '#4a1708', 1.8, 0.40, 3)

    // Smooth airbrushed lower-eye shadow & creamy waterline (ZERO ugly ///// tick marks!)
    glaze(82, 429, 40, 11, '#c75c36', 0.52)
    glaze(98, 423, 28, 10, '#ad4826', 0.44)
    softStroke(R.palpebraInferior, '#632615', 3.4, 0.62, 4)
    line(R.palpebraInferior, '#48190d', 1.0, 0.54)
    softStroke([[50, 426.5], [70, 427.5], [90, 423.5], [107, 413.5]], '#f9c7a8', 2.2, 0.48, 3)

    // Velvety smoky upper lash root halo & plush feathered ribbon (ZERO spaced-out comb spikes!)
    const upperRootPts = [[43, 422.5], [50, 409.5], [60, 398.5], [73, 392.5], [87, 392.5], [102, 396], [118, 400], [130, 393.5]]
    softStroke(upperRootPts, '#280c05', 6.4, 0.66, 6)
    softStroke([[56, 399], [74, 390.5], [94, 391.5], [114, 396.5], [132, 388.5]], '#1d0803', 4.6, 0.60, 5)
    softStroke(upperRootPts, '#140502', 2.8, 0.92, 3)

    // Sleek sculpted upper lash liner tapering gracefully to a soft upturned outer wing
    c.beginPath()
    c.moveTo(42.8, 423.0)
    c.quadraticCurveTo(51, 406, 63, 395.2)
    c.quadraticCurveTo(78, 388.6, 95, 390.8)
    c.quadraticCurveTo(111, 393.8, 121.5, 396.8)
    c.quadraticCurveTo(129.5, 393.2, 136.5, 384.5)
    c.quadraticCurveTo(130, 397.2, 118.2, 401.0)
    for (let i = R.palpebraSuperior.length - 1; i >= 0; i--) {
      c.lineTo(R.palpebraSuperior[i][0], R.palpebraSuperior[i][1])
    }
    c.closePath()
    c.fillStyle = '#140502'
    c.globalAlpha = 0.95
    c.fill()
    c.globalAlpha = 1

    // Dense, lush, tightly-overlapping feathered outer lash wing (blends into a velvety fan — ZERO spikes!)
    for (let j = 0; j < 110; j++) {
      const u = j / 109
      const t = 0.36 + u * 0.64
      const [rx, ry] = samplePoly(R.palpebraSuperior, Math.min(1, t))
      // Sweeping outward along the lash contour, longest & softest at the outer 35% wing
      const wingBoost = Math.pow(Math.max(0, (u - 0.25) / 0.75), 1.35)
      const len = 2.6 + wingBoost * 16.0 + rand() * 2.2
      // Sleek sideways-upward sweep (hugging the wing, never sticking straight up!)
      const ang = -0.78 + u * 0.26 + (rand() - 0.5) * 0.14
      const tipX = rx + Math.cos(ang) * len
      const tipY = ry + Math.sin(ang) * len - wingBoost * 2.5
      const ctrlX = rx + Math.cos(ang + 0.18) * len * 0.55
      const ctrlY = ry + Math.sin(ang + 0.18) * len * 0.55
      const wRoot = 0.85 + wingBoost * 0.55
      const wMid = 0.36 + wingBoost * 0.22
      const alpha = (0.22 + wingBoost * 0.42) * (0.65 + rand() * 0.35)
      taperedCurve(rx, ry + 0.4, ctrlX, ctrlY, tipX, tipY, wRoot, wMid, j % 3 === 0 ? '#2b1007' : '#140502', alpha)
    }
    // Delicate translucent tear-duct sheen
    glaze(45.5, 422.2, 2.8, 2.2, '#ffecdb', 0.78)

    // ---- FULL, LUSH, FEATHERED GOLDEN-CHESTNUT EYEBROWS (rich volume + natural soft hair edges!) ----
    const browSpine = [[33, 381.0], [49, 370.5], [74, 363.0], [99, 358.5], [118, 359.5], [136, 367.5]]
    // Warm soft skin-to-brow undertone & rich full body volume (no sharp clip border!)
    softStroke(browSpine, '#8a5024', 15.5, 0.38, 5)
    softStroke([[38, 377], [56, 368.5], [80, 362.0], [104, 358.5], [122, 360.5], [134, 366.5]], '#623313', 11.2, 0.58, 5)
    softStroke([[44, 374.5], [66, 366.5], [92, 361.0], [112, 360.0], [128, 364.5]], '#4a230b', 6.8, 0.56, 4)

    // 720 densely-layered silky tapered brow hairs creating full, realistic, softly feathered volume!
    for (let j = 0; j < 720; j++) {
      const t = rand()
      const [sx, sy] = samplePoly(browSpine, t)
      // Full natural brow thickness matching reference (~12-13u across main body, tapering gracefully at ends)
      const envW = t < 0.14
        ? (4.8 + (t / 0.14) * 3.4)
        : (t > 0.74 ? (8.2 * Math.max(0.18, 1 - (t - 0.74) / 0.28)) : 8.2)
      const gSpread = (rand() + rand() + rand() - 1.5) * 0.86
      const by = sy + gSpread * envW
      const bx = sx + (rand() - 0.5) * 3.5

      // Natural anatomical flow: rising diagonally at inner brow, sleek angled arch, tapering down at tail
      let ang
      if (t < 0.18) {
        ang = -0.98 + (t / 0.18) * 0.56
      } else if (t < 0.74) {
        ang = -0.42 + ((t - 0.18) / 0.56) * 0.34
      } else {
        ang = -0.08 + ((t - 0.74) / 0.26) * 0.46
      }
      ang += (rand() - 0.5) * 0.15

      const len = (t < 0.15 ? 7.0 : (t > 0.80 ? 6.5 : 10.0)) + rand() * 5.0
      const bend = (t < 0.22 ? -0.8 : 0.7) * (0.4 + rand() * 0.6)
      const edgeFade = Math.max(0.22, 1 - Math.abs(gSpread) * 0.62)
      const endFade = t < 0.12 ? (0.28 + (t / 0.12) * 0.72) : (t > 0.84 ? Math.max(0.18, 1 - (t - 0.84) / 0.18) : 1.0)
      const alpha = edgeFade * endFade * (0.32 + rand() * 0.46)
      const thick = 0.48 + rand() * 0.52
      const hairCol = j % 5 === 0 ? '#a86c34' : (j % 2 === 0 ? '#361807' : '#5e3111')
      browHair(bx - Math.cos(ang) * len * 0.35, by - Math.sin(ang) * len * 0.35, len, ang, bend, thick, hairCol, alpha)
    }

    // ---- PURE AIRBRUSHED NOSE SIDE-WALL & ALAR WINGS (ZERO drawn parentheses lines!) ----
    glaze(17, 462, 13, 32, '#d46a40', 0.38)
    glaze(24, 487, 9.5, 10, '#bf542e', 0.42)
    glaze(20.5, 486, 7.5, 6.5, '#ffcca8', 0.56)
    c.restore()
  }

  // Soft rounded button nose tip + warm columella + velvety airbrushed teardrop nostrils
  glaze(0, 498, 22, 9.5, '#c25732', 0.42)
  glaze(0, 487, 17, 14, '#ffc5a2', 0.78)
  glaze(0, 456, 11, 34, '#ffdfc4', 0.46)
  glaze(0, 486, 10.5, 8.5, '#ffe8d4', 0.66)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    glaze(13.5, 494.5, 8.2, 4.8, '#96381c', 0.68)
    glaze(13.2, 494.2, 5.2, 2.7, '#5c1c0b', 0.86)
    glaze(12.2, 494.4, 3.2, 1.7, '#3a0e04', 0.78)
    c.restore()
  }

  // ---- DELICATE, PLUSH NATURAL CORAL-PEACH LIPS (softly blended, zero harsh outlines!) ----
  const mirror = (p) => [...p.slice(1).reverse().map(([x, y]) => [-x, y]), ...p]
  glaze(0, 513, 8, 10, '#d87650', 0.22)
  glaze(0, 521, 14, 4.5, '#ffe2cb', 0.54)
  glaze(0, 537, 34, 15, '#de6f4b', 0.42)

  // Upper lip soft coral-rose cushion
  c.save()
  const uGrad = c.createRadialGradient(0, 528, 4, 0, 529, 41)
  uGrad.addColorStop(0.0, 'rgba(214,98,64,0.84)')
  uGrad.addColorStop(0.68, 'rgba(224,114,80,0.70)')
  uGrad.addColorStop(1.0, 'rgba(242,158,124,0.0)')
  path([...mirror(R.labio), ...mirror(R.centro).reverse()])
  c.fillStyle = uGrad
  c.fill()
  c.restore()

  // Lower lip plump cushion
  c.save()
  const lGrad = c.createRadialGradient(0, 542.5, 4, 0, 542, 36)
  lGrad.addColorStop(0.0, 'rgba(232,120,86,0.90)')
  lGrad.addColorStop(0.65, 'rgba(234,132,96,0.76)')
  lGrad.addColorStop(1.0, 'rgba(246,166,130,0.0)')
  path([...mirror(R.centro), ...mirror(R.inferior).reverse()])
  c.fillStyle = lGrad
  c.fill()
  c.restore()

  // Soft diffused lower-lip satin sheen
  glaze(0, 542.5, 14, 5.4, '#ffcca9', 0.70)
  glaze(0, 542, 7.5, 3.0, '#ffe6d4', 0.46)

  // Airbrushed soft mouth cleft (layered soft strokes, never a harsh pen line!)
  const cleftOuter = [[-42.0, 531.0], [-30, 532.8], [-14, 532.8], [0, 535.4], [14, 532.8], [30, 532.8], [42.0, 531.0]]
  softStroke(cleftOuter, '#8a301a', 3.0, 0.74, 4)
  softStroke([[-22, 533.0], [-10, 533.0], [0, 535.5], [10, 533.0], [22, 533.0]], '#5e1a0b', 2.2, 0.84, 3)
  for (const s of [-1, 1]) glaze(s * 41.5, 531.2, 4.5, 2.5, '#7a2b18', 0.56)
  glaze(0, 555.5, 20, 5.8, '#c25b36', 0.48)

  // AUTOMATIC SEAM-ELIMINATION FADE ALONG OUTER FACE CONTOUR
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    for (const [lw, al] of [[34, 0.25], [22, 0.45], [12, 0.78], [5, 1.0]]) {
      path(R.contorno)
      c.lineWidth = lw
      c.strokeStyle = base
      c.globalAlpha = al
      c.stroke()
    }
    c.restore()
  }
  c.restore()
  c.restore()

  // ---- EYE SCLERA & ORGANIC GLASSY BURNT-AMBER IRIS (material 1, y + 300) ----
  for (const s of [-1, 1]) {
    c.save()
    c.translate(200, 300)
    c.scale(s, 1)
    c.fillStyle = '#fbf5f2'
    c.fillRect(30, 372, 114, 72)

    const [ix, iy, ir] = R.iris
    // Natural warm sclera shading & rosy tear duct
    glaze(113, 402, 20, 20, '#9c827a', 0.42)
    glaze(46, 422, 14, 13, '#e58a70', 0.80)

    // Smooth velvety multi-stop radial iris gradient (zero harsh mechanical border!)
    const ig = c.createRadialGradient(ix, iy + 2.5, 4.5, ix, iy, ir + 1.8)
    ig.addColorStop(0.0, '#4a1603')
    ig.addColorStop(0.36, '#a83c07')
    ig.addColorStop(0.68, '#d45e0c')
    ig.addColorStop(0.84, '#6b2004')
    ig.addColorStop(0.94, '#240a02')
    ig.addColorStop(1.0, 'rgba(36,10,2,0)')
    c.beginPath()
    c.arc(ix, iy, ir + 1.8, 0, Math.PI * 2)
    c.fillStyle = ig
    c.fill()

    // Glowing fiery copper-amber lower iris crescent
    glaze(ix, iy + 5.5, ir * 0.88, ir * 0.72, '#e86f12', 0.85)
    glaze(ix, iy + 7.8, ir * 0.64, ir * 0.40, '#fca22c', 0.82)

    // Soft organic painterly iris fibers (silky, low-alpha, varied lengths — NOT a bicycle wheel!)
    c.save()
    c.beginPath()
    c.arc(ix, iy, ir - 0.8, 0, Math.PI * 2)
    c.clip()
    for (let i = 0; i < 180; i++) {
      const ang = rand() * Math.PI * 2
      const r0 = 6.8 + rand() * 5.2
      const r1 = r0 + 4.5 + rand() * (ir - r0 - 1.2)
      const bend = (rand() - 0.5) * 0.14
      const x0 = ix + Math.sin(ang) * r0, y0 = iy + Math.cos(ang) * r0
      const xm = ix + Math.sin(ang + bend) * ((r0 + r1) * 0.5), ym = iy + Math.cos(ang + bend) * ((r0 + r1) * 0.5)
      const x1 = ix + Math.sin(ang) * r1, y1 = iy + Math.cos(ang) * r1
      taperedCurve(
        x0, y0, xm, ym, x1, y1,
        0.5 + rand() * 0.6,
        0.35 + rand() * 0.45,
        i % 3 === 0 ? '#ffb13c' : (i % 2 === 0 ? '#4d1704' : '#d65609'),
        0.09 + rand() * 0.14
      )
    }
    // Warm golden collarette ring softly framing the pupil
    glaze(ix, iy + 1.5, 11.5, 10.5, '#f28b22', 0.24)
    c.restore()

    // Soft-edged soulful deep pupil
    const pg = c.createRadialGradient(ix, iy - 1.2, 5.2, ix, iy - 1.2, 9.8)
    pg.addColorStop(0.0, '#090200')
    pg.addColorStop(0.72, '#150501')
    pg.addColorStop(1.0, 'rgba(21,5,1,0)')
    c.beginPath()
    c.arc(ix, iy - 1.2, 9.8, 0, Math.PI * 2)
    c.fillStyle = pg
    c.fill()

    // Deep soft upper eyelid cast shadow across top of sclera & iris
    glaze(ix, iy - 18.5, 58, 21, '#140501', 0.88)

    // Glassy studio catchlight with soft specular bloom
    glaze(ix + s * 5.8, iy - 5.2, 5.2, 5.2, '#ffffff', 0.48)
    dot(ix + s * 5.8, iy - 5.2, 2.7, '#ffffff', 0.96)
    dot(ix + s * 9.0, iy - 1.2, 1.0, '#fff0dc', 0.78)
    glaze(ix - s * 4.8, iy + 6.5, 3.0, 2.2, '#ffc978', 0.65)
    c.restore()
  }

  // ---- CRANIUM & PROFILE SHADING ISLAND (material 2, u = 741 - z) ----
  glaze(815, 155, 95, 72, '#ffd6bc', 0.36)
  glaze(915, 315, 85, 130, '#d87a56', 0.28)
  glaze(860, 462, 76, 58, '#c66442', 0.34)

  // ---- LONG POINTED ELF EAR FRONT & BACK ISLANDS (materials 3 & 5 — SMOOTH AIRBRUSH, ZERO ZIGZAG POLYGONS!) ----
  c.save()
  c.translate(286, 0)
  // Soft inner ear concha & scapha depth shading
  glaze(178, 428, 46, 54, '#b84e30', 0.78)
  glaze(168, 430, 26, 32, '#8d351d', 0.72)
  softStroke([[168, 436], [198, 398], [242, 360], [298, 328], [344, 300]], '#bf5436', 24, 0.56, 5)
  softStroke([[170, 404], [208, 368], [268, 334], [342, 298]], '#9d3e24', 8.5, 0.52, 4)
  // Smooth glowing upper helix & lower antihelix rim highlights (NO sharp polygon cutout!)
  softStroke([[158, 378], [212, 349], [286, 318], [356, 294]], '#ffe3cd', 10, 0.70, 5)
  softStroke([[156, 474], [196, 446], [250, 392], [322, 324]], '#ffe0ca', 11, 0.62, 5)
  glaze(204, 426, 28, 22, '#ffd0b6', 0.48)
  c.restore()

  c.save()
  c.translate(286, -250)
  glaze(230, 390, 115, 70, '#df815c', 0.42)
  softStroke([[156, 378], [220, 347], [295, 316], [356, 294]], '#ffe1ca', 7, 0.48, 4)
  c.restore()

  // ---- NECK ISLAND (material 4, u = 848 + 0.68*z) ----
  glaze(882, 608, 86, 48, '#b85336', 0.56)
  glaze(896, 634, 62, 42, '#ca6947', 0.34)
  glaze(842, 702, 82, 50, '#ffd4b8', 0.30)

  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return {
    map,
    uv: (x, y, z, m) => [
      (m <= 1 ? 200 + x : m === 2 ? 741 - z : m === 3 ? 286 + Math.abs(x) : m === 5 ? 286 + Math.abs(x) : 848 + 0.68 * z) / 1024,
      1 - (y + (m === 1 ? 300 : m === 5 ? -250 : 0)) / 768
    ]
  }
}
