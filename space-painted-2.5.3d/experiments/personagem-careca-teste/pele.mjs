// Pintura facial procedural de acabamento final calibrada em 01-frente-careca.jpg e 02-perfil-careca.jpg:
// - Pele quente pêssego -> terracota suave com modelagem pictórica dos planos faciais (maçãs, órbitas, mandíbula, nariz, queixo)
// - Detalhes críticos de alta densidade (sobrancelhas 3D fio-a-fio, nariz 3D com narinas côncavas e lábios 3D esculpidos)
//   são reforçados diretamente em 3D (pitch 0.26) em rosto-livre.mjs para zero aspecto de "PNG borrado" mesmo em zoom 3.2x!
import { CX } from './paleta.mjs'

const sat = t => Math.max(0, Math.min(1, t))
const bell = t => Math.exp(-t * t)

// Rampa quente feminina pêssego-creme -> terracota rosado (zero cinza)
export function faceSkin(light) {
  const t = sat((light + 58) / 92)
  const r = 182 + 73 * Math.pow(t, 0.70)
  const g = 118 + 94 * Math.pow(t, 0.87)
  const b = 98 + 84 * Math.pow(t, 1.00)
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
  ]
}

// Sombreamento contínuo unificado (pescoço, tronco, braços, mãos, pernas e pés casam 100% com o rosto!)
export function bodySkin(tRear, sideAbs, rim = 0, extra = 0) {
  return faceSkin(12.5 - 26 * tRear - 11 * Math.pow(sat(sideAbs), 2.5) + 7 * rim + extra)
}

// Curva anatômica compartilhada da sobrancelha (usada tanto na sombra sutil da pele quanto nos fios 3D!)
export function browCurveY(a) {
  return 148.2 - 4.5 * Math.sin(sat((a - 12.0) / 19.5) * Math.PI * 0.5) + 0.038 * Math.max(0, a - 30.5) ** 2
}

// Curva anatômica compartilhada da linha central dos lábios
export function mouthLineY(a) {
  return 213.5 - 0.52 * (a / 15.0) ** 2 + 0.30 * bell(a / 3.6)
}

export function tinta(x, y) {
  const dx = x - CX
  const a = Math.abs(dx)
  const h = dx / 58
  const spot = (cx, cy, w, l) => bell((a - cx) / w) * bell((y - cy) / l)
  const sun = (cx, cy, w, l) => bell((dx - cx) / w) * bell((y - cy) / l)

  // Modelagem pictórica dos planos faciais (testa, arcos superciliares, maçãs, dorso nasal, sulco mentolabial, queixo)
  const light =
    4 * h - 19 * h * h
    + 20 * sun(5, 114, 38, 28)       // luz ampla na testa
    + 22 * spot(26, 181, 17, 12.5)   // planos luminosos das maçãs do rosto
    - 16 * spot(48, 192, 13, 30)     // modelagem lateral das têmporas/bochechas
    - 15 * spot(35, 222, 15, 18)     // contorno mandibular
    - 24 * spot(29, 155.5, 15, 6.8)  // sombra limpa na órbita superior sob a sobrancelha
    - 14 * spot(11.5, 171, 4.6, 10)  // plano lateral esquerdo/direito da raiz nasal
    - 12 * spot(7.5, 184, 3.5, 9.5)  // paredes laterais esculpidas do nariz
    + 16 * sun(0.8, 183, 2.8, 10.5)  // crista luminosa definida do dorso nasal
    - 28 * spot(0, 198.4, 7.6, 2.2)  // sombra limpa sob a ponta do nariz
    - 11 * spot(0, 204.2, 2.2, 3.6)  // cavidade sutil do filtro labial
    + 9 * spot(3.2, 204.8, 1.8, 3.4) // colunas do filtro labial
    - 32 * spot(0, 222.2, 8.6, 2.1)  // sombra firme sob o lábio inferior
    + 16 * spot(0, 232.0, 11.5, 7.0) // luz macia no centro do queixo
    - 20 * spot(0, 241.5, 22, 6.2)   // sombra sob o queixo

  let [r, g, b] = faceSkin(light)
  function wash(c, t) {
    t = sat(t)
    r += (c[0] - r) * t
    g += (c[1] - g) * t
    b += (c[2] - b) * t
  }

  // Rubor pêssego-rosado natural nas bochechas e ponta do nariz
  wash([238, 136, 122], 0.28 * spot(30, 184, 14, 9.0) + 0.16 * spot(0, 194, 6.8, 4.0))

  // Sombra sutil de assentamento logo abaixo da sobrancelha 3D (os fios reais são pintados em 3D em rosto-livre.mjs!)
  const brow = browCurveY(a)
  wash([132, 82, 66], 0.18 * spot(27.5, brow + 2.0, 14.5, 2.4))

  // Base quente suave sob nariz e lábios (reforçada em alta definição pitch 0.26 em paintNoseDetail3D e paintLips3D!)
  wash([255, 234, 214], 0.52 * spot(0.3, 193.6, 3.2, 1.8))
  const line = mouthLineY(a)
  const dy = y - line
  const span = sat(1 - (a / 15.2) ** 2)
  const cupids = 1.25 * bell((a - 3.3) / 2.2) - 0.55 * bell(a / 1.8)
  const height = dy < 0 ? 3.4 + cupids : 5.4
  const lipMask = sat(span * 5.0) * sat((height * Math.pow(span, 0.58) - Math.abs(dy) + 0.55) / 1.1)
  wash(dy < 0 ? [202, 110, 100] : [226, 138, 124], 0.78 * lipMask)
  wash([110, 48, 42], 0.76 * spot(0, line, 14.2, 0.65) * sat((15.6 - a) / 2.2))

  return [r, g, b]
}

// Pintura da pálpebra com delineado superior alado nítido + cílio inferior delicado + vinco duplo fiel à guia!
export function lid(x, y, dist, upper, arch, uSide = 0) {
  const c = tinta(x, y)
  const edge = upper ? [34, 17, 11] : [118, 70, 54]
  const wingBoost = upper ? 0.82 * sat((uSide - 0.48) / 0.42) : 0.15 * sat((uSide - 0.55) / 0.40)
  const k = upper
    ? sat(1.48 + 1.05 * arch + wingBoost - dist * 1.02)
    : 0.68 * sat(1.18 + wingBoost - dist * 0.98)
  // Vinco duplo bem desenhado ~3.8 px acima da pálpebra superior
  const crease = upper
    ? 32 * arch * bell((dist - 3.9) / 0.80) - 14 * arch * bell((dist - 2.6) / 0.72)
    : 0
  return c.map((v, i) => Math.max(0, Math.min(255, (v - crease) * (1 - k) + edge[i] * k)))
}
