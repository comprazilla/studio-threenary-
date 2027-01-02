import * as T from 'three'
import { pigment } from '../../../modulos/pincel.js'

// Motor de cabelo castanho-espresso escuro sedoso para Hana (14 anos).
// Cor linear real nas raizes (zero faixa cinza/branca!) e textura continua
// sem saltos de xadrez entre mechas adjacentes.

const { sin, cos, PI, pow, abs, max, min } = Math
export const PY = 562
export const vec = (x, y, z) => new T.Vector3(x, PY - y, z)
const attr = (a, n = 3) => new T.Float32BufferAttribute(a, n)

function pinturaEspresso(random) {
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

    const grad = b.createLinearGradient(0, 0, 0, 256)
    if (i % 2 === 0) {
      grad.addColorStop(0.00, '#18100d')
      grad.addColorStop(0.24, '#2a1c17')
      grad.addColorStop(0.48, '#4a332a')
      grad.addColorStop(0.74, '#2e1f19')
      grad.addColorStop(1.00, '#160e0b')
    } else {
      grad.addColorStop(0.00, '#1c130f')
      grad.addColorStop(0.26, '#32221c')
      grad.addColorStop(0.50, '#553b31')
      grad.addColorStop(0.76, '#35241e')
      grad.addColorStop(1.00, '#18100d')
    }
    b.fillStyle = grad
    b.fillRect(0, 0, 256, 256)

    // Fios finos longitudinais castanho-espresso com reflexos quentes de castanho-noz
    for (let n = 0; n < 175; n++) {
      const x = random() * 256
      const w = 1.0 + (random() ** 2.3) * 5.0
      const roll = random()
      const col = roll < 0.44 ? '#150d0a' : roll < 0.74 ? '#3c2922' : roll < 0.92 ? '#614438' : '#7b5848'
      b.globalAlpha = 0.22 + random() * 0.44
      b.fillStyle = col
      b.fillRect(x, 0, w, 256)
    }

    // Sombra suave lateral para separar mechas texturizadas do bob
    const lSh = b.createLinearGradient(0, 0, 26, 0)
    lSh.addColorStop(0, 'rgba(12,7,5,0.52)')
    lSh.addColorStop(1, 'rgba(12,7,5,0)')
    b.globalAlpha = 1
    b.fillStyle = lSh
    b.fillRect(0, 0, 26, 256)
    const rSh = b.createLinearGradient(256, 0, 230, 0)
    rSh.addColorStop(0, 'rgba(12,7,5,0.52)')
    rSh.addColorStop(1, 'rgba(12,7,5,0)')
    b.fillStyle = rSh
    b.fillRect(230, 0, 26, 256)

    // Faixa de brilho saudavel sedoso (halo castanho-quente)
    const h = 92 + (i % 3) * 14
    const sheen = b.createLinearGradient(0, h - 36, 0, h + 36)
    sheen.addColorStop(0, 'rgba(182,136,108,0)')
    sheen.addColorStop(0.5, 'rgba(182,136,108,0.22)')
    sheen.addColorStop(1, 'rgba(182,136,108,0)')
    b.fillStyle = sheen
    b.fillRect(0, h - 36, 256, 72)

    b.restore()
  }

  b.globalAlpha = 0.04
  b.drawImage(base.image, 0, 0)
  base.dispose()

  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function peruca(D, boundary) {
  let seed = 884
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const root = new T.Group()
  root.name = 'Cabelo'

  // 1. Raizes em espaco linear castanho-espresso escuro (0.014..0.022)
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
      return boundary(abs(Math.atan2(x, z + 8))) - 10 - y
    })
    if (max(...a) < 0) return
    for (const j of f) {
      if (!lookup.has(j)) {
        const [x, y, z] = D.v[j]
        const u = Math.atan2(x, z + 8)
        const h = boundary(abs(u)) - 10 - y
        const n = new T.Vector3().fromBufferAttribute(surface.attributes.normal, j)
        lookup.set(j, p.length / 3)
        p.push(...vec(x, y, z).addScaledVector(n, 1.4 + min(1.8, max(0, h * 0.05))).toArray())
        const t = T.MathUtils.smoothstep(h, -4, 18)
        col.push(0.018, 0.011, 0.008, t)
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
  const scalp = new T.Mesh(geo, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, alphaTest: 0.06, side: T.DoubleSide,
  }))
  scalp.name = 'RaizesRede'
  root.add(scalp)

  const material = new T.MeshStandardMaterial({
    map: pinturaEspresso(r),
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.04,
  })

  const layers = [0, 1, 2, 3].map(() => ({ v: [], c: [], i: [], uv: [], dx: [], dy: [] }))
  const headCenter = vec(0, 306, -8)

  function brush(points, width, normal, layer = 1, light = 1, bow = 5, opts = {}) {
    const {
      segs = 24,
      taperStart = 0.06,
      taperEnd = 0.06,
      morphScale = 1,
      roundCap = true,
      widthFn = null,
      rootDark = 0.78,
    } = opts
    const shape = layers[layer]
    const path = new T.CatmullRomCurve3(points.map(q => vec(...q)))
    const tile = Math.floor(r() * 16)
    const phase = r()
    const tip = (0.65 + r() * 0.45) * morphScale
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
        side.lerp(last, 0.56).projectOnPlane(d).normalize()
      }
      last = side
      const out = side.clone().cross(d).normalize()

      let wEnv
      if (widthFn) wEnv = widthFn(t)
      else if (roundCap) {
        const sIn = T.MathUtils.smoothstep(t, 0, taperStart)
        const sOut = 1 - T.MathUtils.smoothstep(t, 1 - taperEnd, 1)
        wEnv = 0.14 + 0.86 * Math.min(sIn, sOut)
      } else wEnv = 0.04 + pow(sin(PI * pow(t, 0.72)), 0.72)
      const w = width * wEnv

      for (let i = 0; i <= 6; i++) {
        const u = i / 3 - 1
        const o = shape.v.length / 3
        const q = v.clone().addScaledVector(side, w * u).addScaledVector(out, bow * (1 - abs(u) ** 1.45) * w / max(1, width))
        shape.v.push(...q.toArray())
        const rootFade = rootDark + (1 - rootDark) * T.MathUtils.smoothstep(t, 0, 0.18)
        const L = light * rootFade * (0.86 + 0.14 * cos(PI * u)) * (0.88 + 0.12 * T.MathUtils.smoothstep(q.y, 40, 420))
        shape.c.push(L, L, L)
        shape.uv.push(
          ((tile % 4) + 0.015 + 0.970 * i / 6) / 4,
          1 - ((tile >> 2) + 0.015 + 0.970 * t) / 4,
        )
        if (i * j) shape.i.push(o - 8, o - 7, o, o - 8, o, o - 1)
        const f = tip * pow(max(0, (t - 0.25) / 0.75), 2)
        shape.dx.push(f * (layer === 1 ? 8 : 14), -f * 2.0 * sin(phase * 6), f * 4.5 * cos(phase * 6))
        shape.dy.push(f * 2.0, f * 7.5, f * 3.0)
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
          const b = attr(a); b.name = idx ? 'Vertical' : 'Lateral'; return b
        })
      }
      const mesh = new T.Mesh(g, material)
      mesh.name = ['Cobertura', 'Coroa', 'Franja', 'Pontas'][l]
      root.add(mesh)
      layerMeshes.push(mesh)
      if (l) springs.push({ mesh, x: 0, y: 0, u: 0, v: 0, k: [0, 170, 128, 86][l] })
    })

    let time = 0
    root.impulso = (x, y) => {
      for (const s of springs) {
        s.u = T.MathUtils.clamp(s.u + x * 0.055, -12, 12)
        s.v = T.MathUtils.clamp(s.v - y * 0.055, -9, 9)
      }
    }
    root.tick = t => {
      const dt = min(0.06, max(0, (t - time) * 0.001))
      time = t
      let dirty = false
      for (const s of springs) {
        if (!s.x && !s.y && !s.u && !s.v) continue
        for (let j = 0; j < 6; j++) {
          const h = dt / 6, b = 0.76 * Math.sqrt(s.k)
          s.u -= h * (s.k * s.x + b * s.u); s.v -= h * (s.k * s.y + b * s.v)
          s.x += s.u * h; s.y += s.v * h
        }
        if (abs(s.u) + abs(s.v) + abs(s.x) + abs(s.y) < 0.014) s.x = s.y = s.u = s.v = 0
        s.mesh.morphTargetInfluences.splice(0, 2, s.x, s.y)
        dirty = true
      }
      return dirty
    }
    root.parar = () => springs.forEach(s => { s.x = s.y = s.u = s.v = 0; s.mesh.morphTargetInfluences.fill(0) })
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
