// Expressões faciais ao vivo de acabamento final (padrão Kaito: piscar sedoso sem fresta,
// olhar dinâmico na íris sem deslocar esclera, sorriso natural, vogais e interior bucal 0.34 px).
import * as T from 'three'
import { CX } from './paleta.mjs'
import { iris as paintIris } from './iris.mjs'

const fade = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const mix = T.MathUtils.lerp

function sample(arr, t) {
  const u = T.MathUtils.clamp(t, 0, 1) * (arr.length - 1)
  const i = Math.min(arr.length - 2, Math.floor(u))
  const s = u - i
  const a = arr[Math.max(0, i - 1)]
  const b = arr[i]
  const c = arr[i + 1]
  const d = arr[Math.min(arr.length - 1, i + 2)]
  return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)))
}

export const vowels = {
  A: [0.92, 0.0, 0.06],
  E: [0.39, 0.0, 0.56],
  I: [0.19, 0.0, 0.72],
  O: [0.76, 0.84, 0.02],
  U: [0.36, 1.0, 0.0],
  M: [0.0, 0.0, 0.0],
}

const MOUTH_Y = 213.5

export function bind(parts, eyes, material) {
  const lids = []
  const jaw = []

  for (const name of ['rosto', 'palpebra', 'olho']) {
    const attr = parts[name].geometry.attributes.position
    const dst = attr.array
    for (let i = 0; i < dst.length; i += 3) {
      const x = dst[i], y = dst[i + 1], z = dst[i + 2]
      const a = Math.abs(x - CX)
      if (z < 12) continue

      // Zona ocular (pálpebras + pele ao redor + olho, sem puxar as sobrancelhas em y <= 150)
      if (y > 151.0 && y < 179.0 && a < 54) {
        const side = x < CX ? 0 : 1
        const eye = eyes[side]
        const u = (x - eye.x0) / (eye.x1 - eye.x0)
        if (u >= -0.08 && u <= 1.08) {
          const top = sample(eye.yu, u)
          const bottom = sample(eye.yl, u)
          const mid = mix(top, bottom, 0.78)
          const upper = y < (top + bottom) * 0.5
          const isIris = name === 'olho'
          const edge = upper ? top : bottom
          const fall = 1 - fade(0.6, 6.2, Math.abs(y - edge))
          const dy = isIris ? mid - y : (mid - edge) * fall
          lids.push({ i, x, y, z, dy, top, bottom, iris: isIris, dst, side, fall })
        }
      }

      // Zona labial e mandibular (rosto frontal)
      if (name === 'rosto' && y > 195 && y < 245 && a < 48) {
        const cut = MOUTH_Y - 0.50 * (a / 15.0) ** 2
        const f = Math.max(0, 1 - (a / 16.5) ** 2)
        const jawWeight = fade(212, 232, y) * (1 - fade(22, 46, a)) * fade(14, 42, z)
        const lower = y >= cut
        const weight = (1 - fade(3.5, 18.0, Math.abs(y - cut))) * fade(34, 48, z)
        const lift = (lower ? 9.2 : -2.2) * f * weight + 4.4 * jawWeight
        const grin = weight * (1 - fade(17, 29, a)) * fade(0, 14, a)
        jaw.push({ i, x, y, z, dst, lift, grin, weight: weight * (1 - fade(14, 28, a)), jawWeight })
      }
    }
  }

  // Interior bucal fino (dentes superiores em arco + língua rosada + cavidade escura)
  const positions = [], colors = [], width = [], mouth = []
  for (let x = -16.5; x <= 16.5; x += 0.34) {
    for (let j = 0; j <= 38; j++) {
      const v = j / 38
      const f = Math.max(0, 1 - (x / 16.5) ** 2)
      const z = 54.6 - 6.8 * (x / 16.5) ** 2 - 3.6 * Math.sin(v * Math.PI)
      mouth.push({ x, v, f, z })
      positions.push(CX + x, MOUTH_Y, z)
      const col = v < 0.22 && Math.abs(x) < 12.2
        ? [246, 234, 222]
        : v > 0.66
          ? [172, 82, 82]
          : [64, 26, 30]
      colors.push(...col)
      width.push(0.39)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('pigment', new T.Uint8BufferAttribute(colors, 3, true))
  g.setAttribute('diameter', new T.Float32BufferAttribute(width, 1))
  const inside = new T.Points(g, material)
  inside.frustumCulled = false
  parts.rosto.add(inside)

  return ({ left, right, gaze, up, open, round, smile }) => {
    for (const p of lids) {
      const k = p.side === 0 ? left : right
      const { dst, i } = p
      if (p.iris) {
        parts.olho.geometry.attributes.pigment.array.set(
          paintIris(eyes[p.side], p.x, p.y, p.top, p.bottom, gaze, -up).map(Math.round),
          i
        )
      }
      dst[i + 1] = p.y + k * p.dy
      dst[i + 2] = p.z + (p.iris ? -2.8 * k : k * p.fall * 1.15)
    }
    parts.olho.geometry.attributes.pigment.needsUpdate = true

    for (const p of jaw) {
      const { dst, i } = p
      dst[i] = p.x + (p.x - CX) * p.weight * (0.14 * smile - 0.34 * round)
      dst[i + 1] = p.y + open * p.lift - 3.8 * smile * p.grin
      dst[i + 2] = p.z + p.weight * round * 3.4 - 2.0 * open * p.jawWeight
    }
    for (const name of ['rosto', 'palpebra', 'olho']) {
      parts[name].geometry.attributes.position.needsUpdate = true
    }

    inside.visible = open > 0.012
    if (!inside.visible) return
    mouth.forEach(({ x, v, f, z }, i) => {
      g.attributes.position.setXYZ(
        i,
        CX + x * (1 + 0.14 * smile - 0.34 * round),
        MOUTH_Y - 0.55 * (x / 15.5) ** 2 - 3.8 * smile * fade(0, 14, Math.abs(x)) + open * ((v * 12.6 - 2.9) * f + v * 1.4),
        z + 3.4 * round
      )
    })
    g.attributes.position.needsUpdate = true
  }
}
