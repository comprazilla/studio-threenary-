import * as T from 'three'
import { pigment } from '../../../modulos/pincel.js'

// Motor de cabelo pintado do Atlas (baseado em atlas/modulos/peruca.js)
// calibrado para o rig e cranio da Elfa de olhos azuis (py = 454,
// cranio x=±187, topo y=86.9 -> localY=367, nuca z=-236, testa z=204).
// Paleta prata-lavanda lunar harmonizada com a sobrancelha #bfafbf e olhos #075cbd.

const { sin, cos, PI, pow, abs, max, min } = Math
export const PY = 454
export const vec = (x, y, z) => new T.Vector3(x, PY - y, z)
const attr = (a, n = 3) => new T.Float32BufferAttribute(a, n)

function pintura(random) {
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

    // Base prata-lavanda perolada (harmoniza com sobrancelhas #bfafbf e iris azul #075cbd)
    const grad = b.createLinearGradient(0, 0, 0, 256)
    for (const [t, k] of [
      [0.00, '#5e567d'],
      [0.18, '#958eb8'],
      [0.39, '#dcdaf2'],
      [0.57, '#c7c3e4'],
      [0.80, '#968fb9'],
      [1.00, '#585075'],
    ]) {
      grad.addColorStop(t, k)
    }
    b.fillStyle = grad
    b.fillRect(0, 0, 256, 256)

    function paint(color, opacity, ...pts) {
      b.globalAlpha = opacity
      b.fillStyle = color
      b.beginPath()
      for (let j = 0; j < pts.length; j += 2) b.lineTo(pts[j], pts[j + 1])
      b.closePath()
      b.fill()
    }

    const m = 82 + random() * 86
    const h = 72 + random() * 58

    // Planos de sombra lateral pintados em poligonos (volume grafico suave!)
    paint('#595078', 0.22, 0, 0, 52, 0, 24, 92, 46, 68, 30, 158, 70, 259, 0, 259)
    paint('#4e466c', 0.25, 256, 0, 218, 0, 230, 108, 202, 184, 222, 164, 178, 257, 260, 257)

    // Grande plano claro central recortado (assinatura pintada do Atlas!)
    paint(
      '#f1f1ff', 0.60,
      m - 62, 0, m + 24, 56, m + 62, 144, m + 34, 120,
      m, 224, m - 22, 174, m - 54, 208, m - 36, 98,
    )

    // Faixa especular transversal ziguezagueante (halo luar gelado sedoso!)
    paint(
      '#f8faff', 0.76,
      16, h + 18, 74, h - 10, 68, h, m, h - 30, m + 36, h - 12,
      216, h - 28, 198, h + 6, 150, h + 20, 158, h + 8,
      98, h + 30, 106, h + 16, 46, h + 40, 56, h + 20,
    )

    // 96 cunhas pintadas finas e medias alternando sombra lavanda-ardosia e brilho gelo
    for (let n = 0; n < 96; n++) {
      const x = random() * 256
      const y = random() * 285 - 38
      const w = 0.7 + random() ** 3 * 17
      const l = 15 + random() * 120
      const d = (126 - x) * 0.18
      paint(
        random() < 0.44 ? '#554d75' : '#f4f8ff',
        0.06 + random() * 0.22,
        x, y, x + w, y + l * 0.32, x + d, y + l, x + d * 0.43 - w * 0.24, y + l * 0.5,
      )
    }

    // 18 pontos/fios de brilho especular no arco da mecha (toque ciano sutil lunar)
    for (let n = 0; n < 18; n++) {
      const x = random() * 164 + 45
      const y = h + (x - m) * -0.16 + random() * 21 - 14
      paint(random() < 0.25 ? '#dff6ff' : '#ffffff', random() * 0.72, x, y - 16 * random(), x + random() * 10, y, x + 4, y + random() * 26)
    }

    // Filetes de contorno suave nas duas bordas (separam cada faixa como pincel!)
    paint('#524970', 0.34, 0, 0, 7, 0, 4, 130, 13, 256, 0, 256)
    paint('#5b527a', 0.34, 256, 0, 247, 0, 251, 154, 236, 256, 256, 256)
    b.restore()
  }

  // Fusao sutil com o atlas procedural de pigmento do Atlas (pigment(4))
  b.globalAlpha = 0.10
  b.drawImage(base.image, 0, 0)
  base.dispose()

  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function peruca(D, boundary) {
  let seed = 821
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const root = new T.Group()
  root.name = 'Cabelo'

  // 1. Rede de raizes amostrada diretamente da superficie real do cranio da Elfa (excluindo orelhas e pescoco)
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', attr(D.v.flatMap(v => vec(...v).toArray())))
  surface.setIndex(D.f.flat())
  surface.computeVertexNormals()

  const p = [], col = [], uv = [], idx = []
  const lookup = new Map()
  D.f.forEach((f) => {
    // Ignorar orelhas longas e pescoco
    const earOrNeck = f.some(j => {
      const [x, y] = D.v[j]
      return (abs(x) > 176 && y > 268 && y < 488) || y > 475
    })
    if (earOrNeck) return
    const a = f.map(j => {
      const [x, y, z] = D.v[j]
      return boundary(abs(Math.atan2(x, z + 18))) - y
    })
    if (max(...a) < 0) return
    for (const j of f) {
      if (!lookup.has(j)) {
        const [x, y, z] = D.v[j]
        const u = Math.atan2(x, z + 18)
        const h = boundary(abs(u)) - y
        const n = new T.Vector3().fromBufferAttribute(surface.attributes.normal, j)
        lookup.set(j, p.length / 3)
        p.push(...vec(x, y, z).addScaledVector(n, 1.4 + min(4.2, max(0, h * 0.16))).toArray())
        const t = T.MathUtils.smoothstep(h, -8, 14)
        // Raiz lavanda-ardosia suave (harmoniza com sobrancelhas #bfafbf e sombra das mechas!)
        col.push(0.36, 0.32, 0.49, t)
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

  // 2. Material pintado sem iluminacao (preserva volume grafico e cor fiel em todos os angulos!)
  const material = new T.MeshBasicMaterial({
    map: pintura(r),
    side: T.DoubleSide,
    vertexColors: true,
  })

  // 4 camadas: 0=Cobertura (fixa), 1=Coroa (firme), 2=Franja (media), 3=Pontas (livre)
  const layers = [0, 1, 2, 3].map(() => ({ v: [], c: [], i: [], uv: [], dx: [], dy: [] }))
  const headCenter = vec(0, 290, -18)

  function brush(points, width, normal, layer = 1, light = 1, bow = 6) {
    const shape = layers[layer]
    const path = new T.CatmullRomCurve3(points.map(q => vec(...q)))
    const tile = Math.floor(r() * 16)
    const phase = r()
    const tip = 0.65 + r() * 0.6
    let last

    for (let j = 0; j <= 24; j++) {
      const t = j / 24
      const v = path.getPoint(t)
      const d = path.getTangent(t)
      const n = normal ? new T.Vector3(...normal) : v.clone().sub(headCenter).normalize()
      let side = d.clone().cross(n)
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
      side.normalize()
      if (last) {
        if (side.dot(last) < 0) side.negate()
        side.lerp(last, 0.56).projectOnPlane(d).normalize()
      }
      last = side
      const out = side.clone().cross(d).normalize()
      const w = width * (0.005 + pow(sin(PI * pow(t, 0.7)), 0.8))

      for (let i = 0; i <= 6; i++) {
        const u = i / 3 - 1
        const o = shape.v.length / 3
        const q = v.clone().addScaledVector(side, w * u).addScaledVector(out, bow * (1 - abs(u) ** 1.45) * w / width)

        // Cupula arredondada acima do topo real da Elfa (topo y=86.9 -> localY=367.1, RaizesRede <= 372)
        if (normal && normal[1] === 1) {
          const raio = (q.x / 224) ** 2 + ((q.z + 16) / 248) ** 2
          const teto = 400 - 236 * (1 - Math.sqrt(max(0.02, 1 - raio))) + 4 * Math.sin(q.z / 44 + phase * 2)
          q.y -= Math.log1p(Math.exp((q.y - teto) / 6)) * 6
        }

        shape.v.push(...q.toArray())
        const L = light * (0.91 + 0.09 * cos(PI * u)) * (0.86 + 0.14 * T.MathUtils.smoothstep(q.y, -90, 320))
        shape.c.push(L, L, L)
        shape.uv.push(
          ((tile % 4) + 0.009 + 0.982 * i / 6) / 4,
          1 - ((tile >> 2) + 0.006 + 0.988 * t) / 4,
        )
        if (i * j) shape.i.push(o - 8, o - 7, o, o - 8, o, o - 1)

        // Alvos de morfe para balanco leve nas pontas (raiz 25% ancorada!)
        const f = tip * pow(max(0, (t - 0.25) / 0.75), 2)
        shape.dx.push(f * (layer === 1 ? 10 : 18), -f * 2.5 * sin(phase * 6), f * 6 * cos(phase * 6))
        shape.dy.push(f * 2.5, f * 9, f * 3.5)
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
      if (l) springs.push({ mesh, x: 0, y: 0, u: 0, v: 0, k: [0, 185, 122, 80][l] })
    })

    let time = 0
    root.impulso = (x, y) => {
      for (const s of springs) {
        s.u = T.MathUtils.clamp(s.u + x * 0.062, -14, 14)
        s.v = T.MathUtils.clamp(s.v - y * 0.065, -10, 10)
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
          const b = 0.76 * Math.sqrt(s.k)
          s.u -= h * (s.k * s.x + b * s.u)
          s.v -= h * (s.k * s.y + b * s.v)
          s.x += s.u * h
          s.y += s.v * h
        }
        if (abs(s.u) + abs(s.v) + abs(s.x) + abs(s.y) < 0.014) s.x = s.y = s.u = s.v = 0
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
      if (mode === 0) {
        layerMeshes.forEach(m => { m.material = material })
      } else if (mode === 1) {
        layerMeshes.forEach(m => { m.material = clayMat })
      } else if (mode === 2) {
        layerMeshes.forEach(m => { m.material = flatMat })
      }
    }
    return root
  }

  return { brush, finish, r }
}
