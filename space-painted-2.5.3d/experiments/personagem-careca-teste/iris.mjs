// Íris âmbar-dourada sub-pixel (fidelidade exata a 01-frente-careca.jpg, padrão Kaito)
// Com anel limbal chocolate, fibras radiais quentes, brilho inferior mel-dourado,
// sombra da pálpebra superior e dois pontos especulares nítidos.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a, b, t) => a + (b - a) * t
const fade = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const bell = x => Math.exp(-x * x)

export function iris(eye, x, y, top, bottom, gaze = 0, up = 0) {
  const [cx, cy, rx, ry] = eye.iris
  const gx = x - (cx + gaze * 4.2)
  const gy = y - (cy + up * 2.5)
  const rad = Math.hypot(gx / rx, gy / ry)

  // Esclera suave com leve sombra quente sob a pálpebra superior e cantos
  const upperShadow = 1 - 0.34 * fade(5.6, 0.0, y - top)
  const cornerAO = 1 - 0.14 * fade(0.55, 1.0, Math.abs((x - 0.5 * (eye.x0 + eye.x1)) / (0.5 * (eye.x1 - eye.x0))))
  let r = 249 * upperShadow * cornerAO
  let g = 242 * upperShadow * cornerAO
  let b = 238 * upperShadow * cornerAO

  // Disco da íris âmbar-dourada com borda limbal macia e anel externo escuro
  const disk = 1 - fade(0.93, 1.07, rad)
  if (disk > 0.001) {
    const ang = Math.atan2(gy, gx)
    const fibers = 0.5 + 0.5 * Math.sin(ang * 22 + Math.sin(ang * 9) * 0.7) * Math.sin(rad * 12)
    // Gradiente vertical: topo marrom-café sob sombra da pálpebra -> base âmbar mel luminosa
    const lowerGlow = clamp((gy / ry + 0.25) / 1.15)
    const midBand = bell((rad - 0.58) / 0.26)
    const limbal = fade(0.76, 0.99, rad)

    let ir = mix(94, 212, lowerGlow) + 18 * midBand * lowerGlow + 12 * (fibers - 0.5)
    let ig = mix(46, 146, lowerGlow) + 18 * midBand * lowerGlow + 9 * (fibers - 0.5)
    let ib = mix(18, 66, lowerGlow) + 8 * midBand * lowerGlow + 4 * (fibers - 0.5)

    // Anel limbal marrom-escuro nítido
    ir = mix(ir, 44, limbal * 0.88)
    ig = mix(ig, 20, limbal * 0.88)
    ib = mix(ib, 10, limbal * 0.88)

    // Pupila escura central bem definida
    const pupil = 1 - fade(0.36, 0.48, rad)
    ir = mix(ir, 20, pupil)
    ig = mix(ig, 11, pupil)
    ib = mix(ib, 8, pupil)

    // Sombra projetada pela pálpebra superior sobre a parte alta da íris
    const cast = 1 - 0.42 * fade(4.8, 0.2, y - top)
    ir *= cast; ig *= cast; ib *= cast

    r = mix(r, ir, disk)
    g = mix(g, ig, disk)
    b = mix(b, ib, disk)

    // Dois brilhos especulares nítidos (principal superior-esquerdo + secundário inferior-direito)
    const sp1 = bell(Math.hypot((gx + rx * 0.34) / (rx * 0.23), (gy + ry * 0.30) / (ry * 0.23)))
    const sp2 = bell(Math.hypot((gx - rx * 0.32) / (rx * 0.12), (gy - ry * 0.34) / (ry * 0.12)))
    const spec = clamp(sp1 * 0.96 + sp2 * 0.52)
    r = mix(r, 255, spec)
    g = mix(g, 253, spec)
    b = mix(b, 248, spec)
  }

  // Sombra sutil junto à linha d'água inferior
  const lowerShade = 1 - 0.12 * fade(1.6, 0.0, bottom - y)
  return [clamp(r * lowerShade, 0, 255), clamp(g * lowerShade, 0, 255), clamp(b * lowerShade, 0, 255)]
}
