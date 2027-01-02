import * as T from 'three'
import { pigment } from '../../../modulos/pincel.js'

// Motor de cabelo pintado do Atlas (baseado em atlas/modulos/peruca.js)
// calibrado para o rig e cranio da ElfaLoira (py = 575, cranio x=±177, z=-200..230).
// Usa faixas curvas largas com atlas de pinceladas poligonais de 16 azulejos em
// material sem iluminacao (MeshBasicMaterial) para preservar o volume pintado,
// contraste de sombras e brilho champanhe em todos os angulos, mais fisica de molas
// por alvos de morfe (Lateral e Vertical).

const { sin, cos, PI, pow, abs, max, min } = Math
export const PY = 575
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

    // Base loiro-dourado cremoso para champanhe iluminado (fiel a ElfaLoira
    // preservando o volume pintado em poligonos do Atlas / Sol v1.2 / Iris)
    const grad = b.createLinearGradient(0, 0, 0, 256)
    for (const [t, k] of [
      [0.00, '#b57234'],
      [0.18, '#e8b360'],
      [0.39, '#ffe8a3'],
      [0.57, '#ffd985'],
      [0.80, '#ebb562'],
      [1.00, '#b06d30'],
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

    // Planos de sombra lateral pintados em poligonos (volume grafico de mecha!)
    paint('#9a5628', 0.24, 0, 0, 52, 0, 24, 92, 46, 68, 30, 158, 70, 259, 0, 259)
    paint('#8e4d23', 0.27, 256, 0, 218, 0, 230, 108, 202, 184, 222, 164, 178, 257, 260, 257)

    // Grande plano claro central em faixa recortada (assinatura pintada do Atlas!)
    paint(
      '#fff5c9', 0.62,
      m - 62, 0, m + 24, 56, m + 62, 144, m + 34, 120,
      m, 224, m - 22, 174, m - 54, 208, m - 36, 98,
    )

    // Faixa especular transversal ziguezagueante (halo champanhe sedoso!)
    paint(
      '#fff8d9', 0.72,
      16, h + 18, 74, h - 10, 68, h, m, h - 30, m + 36, h - 12,
      216, h - 28, 198, h + 6, 150, h + 20, 158, h + 8,
      98, h + 30, 106, h + 16, 46, h + 40, 56, h + 20,
    )

    // 96 cunhas pintadas finas e medias alternando sombra ambar e brilho creme
    for (let n = 0; n < 96; n++) {
      const x = random() * 256
      const y = random() * 285 - 38
      const w = 0.7 + random() ** 3 * 17
      const l = 15 + random() * 120
      const d = (126 - x) * 0.18
      paint(
        random() < 0.42 ? '#a95e27' : '#fffbe4',
        0.06 + random() * 0.21,
        x, y, x + w, y + l * 0.32, x + d, y + l, x + d * 0.43 - w * 0.24, y + l * 0.5,
      )
    }

    // 18 pontos/fios de brilho especular no arco da mecha
    for (let n = 0; n < 18; n++) {
      const x = random() * 164 + 45
      const y = h + (x - m) * -0.16 + random() * 21 - 14
      paint('#fffdf0', random() * 0.70, x, y - 16 * random(), x + random() * 10, y, x + 4, y + random() * 26)
    }

    // Filetes de contorno suave nas duas bordas (separam cada faixa como pincel!)
    paint('#8a4b24', 0.40, 0, 0, 7, 0, 4, 130, 13, 256, 0, 256)
    paint('#a35e2b', 0.42, 256, 0, 247, 0, 251, 154, 236, 256, 256, 256)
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
  let seed = 412
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const root = new T.Group()
  root.name = 'Cabelo'

  // 1. Rede de raizes amostrada diretamente da superficie real do cranio (D.m = 0, 2)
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
      return boundary(abs(Math.atan2(x, z + 16))) - y
    })
    if (max(...a) < 0) return
    for (const j of f) {
      if (!lookup.has(j)) {
        const [x, y, z] = D.v[j]
        const u = Math.atan2(x, z + 16)
        const h = boundary(abs(u)) - y
        const n = new T.Vector3().fromBufferAttribute(surface.attributes.normal, j)
        lookup.set(j, p.length / 3)
        p.push(...vec(x, y, z).addScaledVector(n, 1.4 + min(4.2, max(0, h * 0.16))).toArray())
        const t = T.MathUtils.smoothstep(h, -8, 14)
        // Raiz dourado-ambar quente (harmoniza com a pele pessego e as mechas loiras!)
        col.push(0.56, 0.30, 0.10, t)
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

  // 2. Material pintado sem iluminacao (preserva volume grafico e cor fiel sob qualquer luz!)
  const material = new T.MeshBasicMaterial({
    map: pintura(r),
    side: T.DoubleSide,
    vertexColors: true,
  })

  // 4 camadas: 0=Cobertura (fixa), 1=Coroa (firme), 2=Franja (media), 3=Pontas (livre)
  const layers = [0, 1, 2, 3].map(() => ({ v: [], c: [], i: [], uv: [], dx: [], dy: [] }))
  const headCenter = vec(0, 315, -14)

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

        // Cupula arredondada acima do topo real do cranio da ElfaLoira (topo localY = 482, RaizesRede <= 488)
        if (normal && normal[1] === 1) {
          const raio = (q.x / 228) ** 2 + ((q.z + 14) / 238) ** 2
          const teto = 514 - 222 * (1 - Math.sqrt(max(0.02, 1 - raio))) + 4 * Math.sin(q.z / 44 + phase * 2)
          q.y -= Math.log1p(Math.exp((q.y - teto) / 6)) * 6
        }

        shape.v.push(...q.toArray())
        const L = light * (0.92 + 0.08 * cos(PI * u)) * (0.87 + 0.13 * T.MathUtils.smoothstep(q.y, 40, 415))
        shape.c.push(L, L, L)
        shape.uv.push(
          ((tile % 4) + 0.009 + 0.982 * i / 6) / 4,
          1 - ((tile >> 2) + 0.006 + 0.988 * t) / 4,
        )
        if (i * j) shape.i.push(o - 8, o - 7, o, o - 8, o, o - 1)

        // Alvos de morfe para movimento leve nas pontas (raiz 25% ancorada!)
        const f = tip * pow(max(0, (t - 0.25) / 0.75), 2)
        shape.dx.push(f * (layer === 1 ? 10 : 16), -f * 2.5 * sin(phase * 6), f * 6 * cos(phase * 6))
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
