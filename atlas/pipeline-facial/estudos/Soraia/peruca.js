import * as T from 'three'
import { pigment } from '../../../modulos/pincel.js'

// Motor de cabelo pintado grisalho-prateado da Soraia:
// textura sedosa e coesa (zero efeito xadrez entre mechas adjacentes!),
// fios longitudinais sal-e-pimenta continuos, raizes suaves e alvos de morfe.

const { sin, cos, PI, pow, abs, max, min } = Math
export const PY = 596
export const vec = (x, y, z) => new T.Vector3(x, PY - y, z)
const attr = (a, n = 3) => new T.Float32BufferAttribute(a, n)

function pinturaGrisalha(random) {
  const base = pigment(4)
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const b = c.getContext('2d')

  for (let i = 0; i < 16; i++) {
    b.save()
    b.translate((i % 4) * 256, (i >> 2) * 256)
    b.beginPath()
    b.rect(0, 0, 256, 256)
    b.clip()

    // Base grafite-prata harmonizada entre TODOS os tiles (zero salto brusco!)
    const tone = i % 2 === 0 ? 0 : 1
    const grad = b.createLinearGradient(0, 0, 0, 256)
    if (tone === 0) {
      grad.addColorStop(0.00, '#2a2c32')
      grad.addColorStop(0.20, '#444850')
      grad.addColorStop(0.48, '#6e737d')
      grad.addColorStop(0.76, '#484c54')
      grad.addColorStop(1.00, '#26282e')
    } else {
      grad.addColorStop(0.00, '#2d2f36')
      grad.addColorStop(0.24, '#50545e')
      grad.addColorStop(0.50, '#7d838e')
      grad.addColorStop(0.78, '#525660')
      grad.addColorStop(1.00, '#282a30')
    }
    b.fillStyle = grad
    b.fillRect(0, 0, 256, 256)

    // Fios longitudinais finos e sedosos (efeito sal-e-pimenta elegante!)
    for (let n = 0; n < 180; n++) {
      const x = random() * 256
      const w = 1.0 + (random() ** 2.4) * 5.2
      const roll = random()
      const col = roll < 0.38 ? '#1f2026' : roll < 0.64 ? '#555963' : roll < 0.88 ? '#bcc2cc' : '#e4e8ee'
      b.globalAlpha = 0.22 + random() * 0.42
      b.fillStyle = col
      b.fillRect(x, 0, w, 256)
    }

    // Sombra sutil nas bordas laterais para definir gomos da tranca sem risco duro
    const leftSh = b.createLinearGradient(0, 0, 28, 0)
    leftSh.addColorStop(0, 'rgba(16,17,22,0.52)')
    leftSh.addColorStop(1, 'rgba(16,17,22,0)')
    b.globalAlpha = 1
    b.fillStyle = leftSh
    b.fillRect(0, 0, 28, 256)
    const rightSh = b.createLinearGradient(256, 0, 228, 0)
    rightSh.addColorStop(0, 'rgba(16,17,22,0.52)')
    rightSh.addColorStop(1, 'rgba(16,17,22,0)')
    b.fillStyle = rightSh
    b.fillRect(228, 0, 28, 256)

    // Brilho prateado acetinado transversal continuo
    const h = 104 + (i % 3) * 14
    const sheen = b.createLinearGradient(0, h - 38, 0, h + 38)
    sheen.addColorStop(0, 'rgba(235,239,245,0)')
    sheen.addColorStop(0.5, 'rgba(235,239,245,0.20)')
    sheen.addColorStop(1, 'rgba(235,239,245,0)')
    b.fillStyle = sheen
    b.fillRect(0, h - 38, 256, 76)

    b.restore()
  }

  b.globalAlpha = 0.05
  b.drawImage(base.image, 0, 0)
  base.dispose()

  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function peruca(D, boundary) {
  let seed = 739
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const root = new T.Group()
  root.name = 'Cabelo'

  // 1. Rede de raizes carvao-grafite aderida firmemente ao cranio real (fecha 100% sem falha!)
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', attr(D.v.flatMap(v => vec(...v).toArray())))
  surface.setIndex(D.f.flat())
  surface.computeVertexNormals()

  const p = [], col = [], uv = [], idx = []
  const lookup = new Map()
  D.f.forEach((f, i) => {
    if (![0, 2].includes(D.m[i])) return
    const a = f.map(j => {
      const [x, y, z] = D.v[j]
      return boundary(abs(Math.atan2(x, z + 6))) - 10 - y
    })
    if (max(...a) < 0) return
    for (const j of f) {
      if (!lookup.has(j)) {
        const [x, y, z] = D.v[j]
        const u = Math.atan2(x, z + 6)
        const h = boundary(abs(u)) - 10 - y
        const n = new T.Vector3().fromBufferAttribute(surface.attributes.normal, j)
        lookup.set(j, p.length / 3)
        p.push(...vec(x, y, z).addScaledVector(n, 1.4 + min(1.8, max(0, h * 0.05))).toArray())
        const t = T.MathUtils.smoothstep(h, -4, 18)
        // Cor em espaco LINEAR (0.016..0.032 linear ≈ #202226..#33363c sRGB — zero faixa branca!)
        const silver = 0.016 + 0.014 * (0.5 + 0.5 * sin(u * 42 + y * 0.05))
        col.push(silver, silver * 1.02, silver * 1.08, t)
        uv.push(u * 2.5, y / 215)
      }
      idx.push(lookup.get(j))
    }
  })

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', attr(p))
  geo.setAttribute('color', attr(col, 4))
  geo.setAttribute('uv', attr(uv, 2))
  geo.setIndex(idx)
  const scalpMat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    alphaTest: 0.06,
    side: T.DoubleSide,
  })
  const scalp = new T.Mesh(geo, scalpMat)
  scalp.name = 'RaizesRede'
  root.add(scalp)

  // Material sedoso com leve shading (preserva volume 3D sob luz normal e invertida!)
  const material = new T.MeshStandardMaterial({
    map: pinturaGrisalha(r),
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.06,
  })

  const layers = [0, 1, 2, 3].map(() => ({ v: [], c: [], i: [], uv: [], dx: [], dy: [] }))
  const headCenter = vec(0, 300, -10)

  function brush(points, width, normal, layer = 1, light = 1, bow = 5, opts = {}) {
    const {
      segs = 26,
      taperStart = 0.08,
      taperEnd = 0.08,
      morphScale = 1,
      roundCap = true,
      tileOverride = null,
      widthFn = null,
      rootDark = 0.72,
    } = opts
    const shape = layers[layer]
    const path = new T.CatmullRomCurve3(points.map(q => vec(...q)))
    const tile = tileOverride != null ? tileOverride : Math.floor(r() * 16)
    const phase = r()
    const tip = (0.55 + r() * 0.45) * morphScale
    let last

    for (let j = 0; j <= segs; j++) {
      const t = j / segs
      const v = path.getPoint(t)
      const d = path.getTangent(t)
      const n = normal ? new T.Vector3(...normal).normalize() : v.clone().sub(headCenter).normalize()
      let side = d.clone().cross(n)
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
      side.normalize()
      if (last) {
        if (side.dot(last) < 0) side.negate()
        side.lerp(last, 0.58).projectOnPlane(d).normalize()
      }
      last = side
      const out = side.clone().cross(d).normalize()

      let wEnv
      if (widthFn) {
        wEnv = widthFn(t)
      } else if (roundCap) {
        const sIn = T.MathUtils.smoothstep(t, 0, taperStart)
        const sOut = 1 - T.MathUtils.smoothstep(t, 1 - taperEnd, 1)
        wEnv = 0.14 + 0.86 * Math.min(sIn, sOut)
      } else {
        wEnv = 0.04 + pow(sin(PI * pow(t, 0.72)), 0.72)
      }
      const w = width * wEnv

      for (let i = 0; i <= 6; i++) {
        const u = i / 3 - 1
        const o = shape.v.length / 3
        const q = v.clone().addScaledVector(side, w * u).addScaledVector(out, bow * (1 - abs(u) ** 1.45) * w / max(1, width))

        shape.v.push(...q.toArray())
        const rootFade = rootDark + (1 - rootDark) * T.MathUtils.smoothstep(t, 0, 0.22)
        const L = light * rootFade * (0.86 + 0.14 * cos(PI * u)) * (0.88 + 0.12 * T.MathUtils.smoothstep(q.y, 80, 440))
        shape.c.push(L, L, L)
        shape.uv.push(
          ((tile % 4) + 0.015 + 0.970 * i / 6) / 4,
          1 - ((tile >> 2) + 0.015 + 0.970 * t) / 4,
        )
        if (i * j) shape.i.push(o - 8, o - 7, o, o - 8, o, o - 1)

        const f = tip * pow(max(0, (t - 0.35) / 0.65), 2)
        shape.dx.push(f * (layer === 3 ? 10 : 3.5), -f * 1.5 * sin(phase * 6), f * 2.2 * cos(phase * 6))
        shape.dy.push(f * 1.4, f * 4.5, f * 1.8)
      }
    }
  }

  function finish() {
    const springs = []
    const layerMeshes = []
    layers.forEach(({ v, c, i, uv, dx, dy }, l) => {
      if (!v.length) return
      const g = new T.BufferGeometry()
      g.setAttribute('position', attr(v))
      g.setAttribute('color', attr(c))
      g.setAttribute('uv', attr(uv, 2))
      g.setIndex(i)
      g.computeVertexNormals()
      if (l) {
        g.morphTargetsRelative = true
        g.morphAttributes.position = [dx, dy].map((a, idx) => {
          const b = attr(a)
          b.name = idx ? 'Vertical' : 'Lateral'
          return b
        })
      }
      const mesh = new T.Mesh(g, material)
      mesh.name = ['Cobertura', 'Coroa', 'Franja', 'Pontas'][l]
      root.add(mesh)
      layerMeshes.push(mesh)
      if (l) springs.push({ mesh, x: 0, y: 0, u: 0, v: 0, k: [0, 220, 180, 95][l] })
    })

    let time = 0
    root.impulso = (x, y) => {
      for (const s of springs) {
        s.u = T.MathUtils.clamp(s.u + x * 0.04, -9, 9)
        s.v = T.MathUtils.clamp(s.v - y * 0.04, -7, 7)
      }
    }
    root.tick = t => {
      const dt = min(0.06, max(0, (t - time) * 0.001))
      time = t
      let dirty = false
      for (const s of springs) {
        if (!s.x && !s.y && !s.u && !s.v) continue
        for (let j = 0; j < 6; j++) {
          const h = dt / 6
          const b = 0.8 * Math.sqrt(s.k)
          s.u -= h * (s.k * s.x + b * s.u)
          s.v -= h * (s.k * s.y + b * s.v)
          s.x += s.u * h
          s.y += s.v * h
        }
        if (abs(s.u) + abs(s.v) + abs(s.x) + abs(s.y) < 0.012) s.x = s.y = s.u = s.v = 0
        s.mesh.morphTargetInfluences.splice(0, 2, s.x, s.y)
        dirty = true
      }
      return dirty
    }
    root.parar = () => springs.forEach(s => {
      s.x = s.y = s.u = s.v = 0
      s.mesh.morphTargetInfluences.fill(0)
    })
    root.userData.applyStyle = (mode, clayMat, flatMat) => {
      scalp.visible = mode === 0
      if (mode === 0) layerMeshes.forEach(m => { m.material = material })
      else if (mode === 1) layerMeshes.forEach(m => { m.material = clayMat })
      else if (mode === 2) layerMeshes.forEach(m => { m.material = flatMat })
    }
    return root
  }

  return { brush, finish, r }
}
