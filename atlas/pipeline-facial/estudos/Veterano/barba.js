import dna from './DNA.json'
import * as T from 'three'

// Mechas 3D afiladas em seções triangulares (estilo Cinza do Atlas),
// calibradas exatamente para a barba aparada grisalha-prateada e bigode cheio
// da referência original do Veterano (queixo firme arredondado, sem ponta longa).
export function barba(D) {
  if (!dna.barba) return new T.Group()

  const py = dna.rig[0]
  const xyz = []
  const cols = []
  const faces = []

  // Normais por vértice na superfície de repouso (espaço de imagem: y para baixo)
  const nVerts = D.v.length
  const nx = new Float32Array(nVerts)
  const ny = new Float32Array(nVerts)
  const nz = new Float32Array(nVerts)
  for (const [a, b, c] of D.f) {
    const va = D.v[a], vb = D.v[b], vc = D.v[c]
    const e1x = vb[0] - va[0], e1y = vb[1] - va[1], e1z = vb[2] - va[2]
    const e2x = vc[0] - va[0], e2y = vc[1] - va[1], e2z = vc[2] - va[2]
    const cx = e2y * e1z - e2z * e1y
    const cy = e2z * e1x - e2x * e1z
    const cz = e2x * e1y - e2y * e1x
    nx[a] += cx; ny[a] += cy; nz[a] += cz
    nx[b] += cx; ny[b] += cy; nz[b] += cz
    nx[c] += cx; ny[c] += cy; nz[c] += cz
  }
  for (let i = 0; i < nVerts; i++) {
    const l = Math.hypot(nx[i], ny[i], nz[i]) || 1
    nx[i] /= l; ny[i] /= l; nz[i] /= l
  }

  let seed = 8317
  const rnd = () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296)
  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  const vA = new T.Vector3()
  const vB = new T.Vector3()
  const vC = new T.Vector3()
  const triObj = new T.Triangle()
  const rootCol = new T.Color()
  const tipCol = new T.Color()
  const curCol = new T.Color()

  for (const f of D.f) {
    const p0 = D.v[f[0]], p1 = D.v[f[1]], p2 = D.v[f[2]]
    const mx = (p0[0] + p1[0] + p2[0]) / 3
    const my = (p0[1] + p1[1] + p2[1]) / 3
    const mz = (p0[2] + p1[2] + p2[2]) / 3

    if (my < 348 || my > 538 || mz < -22) continue

    const theta = Math.atan2(mx, mz + 46)
    const at = Math.abs(theta)
    if (at > 1.22) continue

    // Área limpa e enxuta do lábio inferior exposto (encaixe justo sob o bigode)
    const mouthDist = Math.hypot(at / 0.215, (my - 448) / 8.8)
    const inMouth = mouthDist < 1.0

    // 1. Bigode cheio contínuo (sem falha no centro) arqueando até os cantos da boca
    const mustCenter = 424 + at * at * 150
    const isMust = at < 0.43 && Math.abs(my - mustCenter) < 11.4 - at * 2.8 && mz > 105 && !inMouth

    // 2. Sombra/mosca escura logo abaixo do lábio inferior
    const isSoul = !inMouth && at < 0.19 && my >= 455 && my <= 476 && mz > 120

    // 3. Queixo prateado firme e arredondado (barba aparada de veterano, sem ponta longa)
    const chinBottom = 532 - at * 20 + 3.0 * Math.sin(theta * 14)
    const isChin = !inMouth && at < 0.56 && my >= 470 && my <= chinBottom && mz > 40

    // 4. Bochechas e mandíbula subindo organicamente até as costeletas
    const cheekTop =
      at < 0.26
        ? 456
        : 452 - (at - 0.26) * 114 + 6.0 * Math.sin(theta * 17) + 2.8 * Math.cos(theta * 31)
    const sideBottom = 530 - at * 32 + 4.0 * Math.sin(theta * 13)
    const isSide = !inMouth && !isChin && at >= 0.22 && at <= 1.14 && my >= cheekTop && my <= sideBottom && mz > -16

    if (!isMust && !isSoul && !isChin && !isSide) continue

    vA.set(p0[0], p0[1], p0[2])
    vB.set(p1[0], p1[1], p1[2])
    vC.set(p2[0], p2[1], p2[2])
    triObj.set(vA, vB, vC)
    const area = triObj.getArea()

    // Densidade equilibrada com mechas encorpadas e bem definidas (estilo Cinza!)
    const divisor = isMust ? 11.5 : isChin ? 14.5 : isSoul ? 14.0 : 16.5
    const count = Math.floor(area / divisor + rnd())

    for (let i = 0; i < count; i++) {
      let r = rnd()
      let q = (1 - r) * rnd()
      const w0 = r, w1 = q, w2 = 1 - r - q
      const x = p0[0] * w0 + p1[0] * w1 + p2[0] * w2
      const y = p0[1] * w0 + p1[1] * w1 + p2[1] * w2
      const z = p0[2] * w0 + p1[2] * w1 + p2[2] * w2

      let snx = nx[f[0]] * w0 + nx[f[1]] * w1 + nx[f[2]] * w2
      let sny = ny[f[0]] * w0 + ny[f[1]] * w1 + ny[f[2]] * w2
      let snz = nz[f[0]] * w0 + nz[f[1]] * w1 + nz[f[2]] * w2
      const nl = Math.hypot(snx, sny, snz) || 1
      snx /= nl; sny /= nl; snz /= nl

      const s = x === 0 ? (rnd() < 0.5 ? 1 : -1) : Math.sign(x)
      const th = Math.atan2(x, z + 46)
      const ath = Math.abs(th)
      const b = rnd()

      let width, L, dx, dyDown, dz
      if (isMust) {
        width = (rnd() < 0.36 ? 4.4 : 2.3) * (0.50 + rnd() * 0.68)
        L = (12 + 7 * (1 - ath / 0.45)) * (0.64 + rnd() * 0.54)
        // Centro do bigode desce fechado sem abrir fenda em V; laterais acompanham o arco da boca
        const outFlow = smoothstep(0.03, 0.22, ath)
        dx = s * (0.10 + outFlow * (0.38 + rnd() * 0.30)) + (rnd() - 0.5) * 0.14
        dyDown = 0.84 + ath * 0.42
        dz = 0.14 + rnd() * 0.16
      } else if (isSoul) {
        width = (rnd() < 0.36 ? 4.0 : 2.1) * (0.52 + rnd() * 0.62)
        L = (11 + rnd() * 7) * (0.7 + rnd() * 0.38)
        dx = (rnd() - 0.5) * 0.20
        dyDown = 0.96
        dz = 0.12 + rnd() * 0.14
      } else if (isChin) {
        // Barba aparada masculina no queixo (arredondada e densa, sem ponta de mago!)
        width = (rnd() < 0.38 ? 5.6 : 2.7) * (0.48 + rnd() * 0.70)
        const centerFactor = 1 - smoothstep(0.10, 0.56, ath)
        const bottomTrim = 1 - 0.34 * smoothstep(508, 532, y)
        L = (15 + 9 * centerFactor + 2.5 * Math.cos(x * 0.20)) * bottomTrim * (0.60 + rnd() * 0.56)
        dx = -s * ath * 0.12 + (rnd() - 0.5) * 0.20
        dyDown = (0.94 - 0.24 * smoothstep(512, 532, y)) + rnd() * 0.08
        dz = 0.10 - 0.26 * smoothstep(512, 532, y) + (rnd() - 0.5) * 0.18
      } else {
        // Bochechas e mandíbula: curtas e rentes no alto, mais encorpadas na linha do maxilar
        const jawGrowth = smoothstep(375, 485, y)
        width = (rnd() < 0.35 ? 5.0 : 2.4) * (0.48 + rnd() * 0.70)
        L = (11 + 11 * jawGrowth + 2.5 * Math.sin(z * 0.12)) * (0.60 + rnd() * 0.56)
        dx = -s * (0.14 + 0.16 * ath) + snx * (0.12 + rnd() * 0.14) + (rnd() - 0.5) * 0.14
        dyDown = 0.90 + rnd() * 0.12
        dz = snz * (0.12 + rnd() * 0.16) + (rnd() - 0.5) * 0.14
      }

      // Paleta grisalha fiel à referência: raízes carvão -> pontas prata luminosas no queixo e bigode
      const chinSilver = isChin ? 0.86 - ath * 0.22 : 0
      const mustSilver = isMust ? (y < 430 ? 0.72 : 0.46) : 0
      const sideSilver = isSide ? 0.46 + 0.34 * smoothstep(420, 500, y) : 0
      const silverBias = isSoul ? 0.16 : Math.max(chinSilver, mustSilver, sideSilver)

      const isSilverLock = rnd() < silverBias
      if (isSoul) {
        rootCol.setHex(0x211e1d)
        tipCol.setHex(isSilverLock ? 0x9c9892 : 0x56524f).multiplyScalar(0.68 + b * 0.40)
      } else if (isSilverLock) {
        rootCol.setHex(isChin ? 0x434142 : 0x302f31)
        tipCol.setHex(isChin ? 0xf1eee8 : 0xdcd9d3).multiplyScalar(0.75 + b * 0.32)
      } else {
        rootCol.setHex(0x232122)
        tipCol.setHex(0x848281).multiplyScalar(0.64 + b * 0.46)
      }

      const ao = 1 - 0.30 * smoothstep(508, 534, y) - 0.14 * smoothstep(0.62, 1.16, ath)

      const rx = x + snx * 0.85
      const ry = y + sny * 0.45
      const rz = z + snz * 0.85

      const start = xyz.length / 3
      const wavePhase = rnd() * 2.5

      for (let k = 0; k <= 4; k++) {
        const t = k / 4
        const w = width * [0.56, 1.0, 0.76, 0.38, 0.015][k]
        const l = L * t
        const lift = Math.sin(t * Math.PI) * (isMust ? 2.0 : isChin ? 2.4 : 1.7)
        const X = rx + dx * l + snx * lift + s * (isSide ? -1.8 : 1.2) * Math.sin(t * 3.4 + wavePhase)
        const Y = py - ry - dyDown * l
        const Z = rz + dz * l + snz * lift + Math.sin(t * 2.8 + wavePhase) * (isChin ? 1.8 : 1.2)

        for (let j = 0; j < 3; j++) {
          const ang = 2.0944 * j + 0.3 + s * 0.42 + wavePhase * 0.35
          xyz.push(X + w * Math.cos(ang), Y, Z + w * Math.sin(ang))
          curCol.copy(rootCol).lerp(tipCol, Math.min(1, t * 1.48))
          curCol.multiplyScalar([1.15, 0.72, 0.92][j] * ao)
          cols.push(curCol.r, curCol.g, curCol.b)
          if (k) {
            const u = start + 3 * k + j
            const v = start + 3 * k + ((j + 1) % 3)
            faces.push(u - 3, v - 3, u, v - 3, v, u)
          }
        }
      }
    }
  }

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  g.setIndex(faces)
  g.computeVertexNormals()

  const o = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  )
  o.name = 'Barba'
  return o
}
