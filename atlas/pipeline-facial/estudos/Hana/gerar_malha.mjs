import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dna = JSON.parse(fs.readFileSync(path.join(__dirname, 'DNA.json'), 'utf8'))
const D = dna.frente
const Z = dna.profundidade

// ---------- 1. PCHIP ----------
function makePchip(xs, ys) {
  const n = xs.length
  if (n < 2) return () => ys[0] ?? 0
  const h = [], d = []
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i])
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  }
  const m = new Array(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1]
      const w2 = h[i] + 2 * h[i - 1]
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    }
  }
  if (n === 2) m[0] = m[1] = d[0]
  else {
    m[0] = ((2 * h[0] + h[1]) * d[0] - h[0] * d[1]) / (h[0] + h[1])
    if (m[0] * d[0] <= 0) m[0] = 0
    else if (d[0] * d[1] <= 0 && Math.abs(m[0]) > Math.abs(3 * d[0])) m[0] = 3 * d[0]
    m[n - 1] = ((2 * h[n - 2] + h[n - 3]) * d[n - 2] - h[n - 2] * d[n - 3]) / (h[n - 2] + h[n - 3])
    if (m[n - 1] * d[n - 2] <= 0) m[n - 1] = 0
    else if (d[n - 2] * d[n - 3] <= 0 && Math.abs(m[n - 1]) > Math.abs(3 * d[n - 2])) m[n - 1] = 3 * d[n - 2]
  }
  return x => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let lo = 0, hi = n - 2
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (xs[mid + 1] < x) lo = mid + 1
      else hi = mid
    }
    const i = lo
    const s = (x - xs[i]) / h[i]
    const s2 = s * s, s3 = s2 * s
    return (
      (2 * s3 - 3 * s2 + 1) * ys[i] +
      (s3 - 2 * s2 + s) * h[i] * m[i] +
      (-2 * s3 + 3 * s2) * ys[i + 1] +
      (s3 - s2) * h[i] * m[i + 1]
    )
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

// ---------- 2. Constrained Delaunay Triangulation ----------
function orient2d(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
function inCircle(a, b, c, p) {
  const ax = a[0] - p[0], ay = a[1] - p[1]
  const bx = b[0] - p[0], by = b[1] - p[1]
  const cx = c[0] - p[0], cy = c[1] - p[1]
  const det =
    (ax * ax + ay * ay) * (bx * cy - cx * by) -
    (bx * bx + by * by) * (ax * cy - cx * ay) +
    (cx * cx + cy * cy) * (ax * by - bx * ay)
  return orient2d(a, b, c) > 0 ? det > 0 : det < 0
}
function segProperIntersect(a, b, c, d) {
  const o1 = orient2d(a, b, c), o2 = orient2d(a, b, d)
  const o3 = orient2d(c, d, a), o4 = orient2d(c, d, b)
  return ((o1 > 1e-9 && o2 < -1e-9) || (o1 < -1e-9 && o2 > 1e-9)) &&
         ((o3 > 1e-9 && o4 < -1e-9) || (o3 < -1e-9 && o4 > 1e-9))
}
const edgeKey = (i, j) => (i < j ? `${i},${j}` : `${j},${i}`)

function pointInPoly(px, py, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function cdtTriangulate(pts2d, outerLoop, allSegments, holePt = null) {
  const n = pts2d.length
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const [x, y] of pts2d) {
    if (x < minX) minX = x; if (x > maxX) maxX = x
    if (y < minY) minY = y; if (y > maxY) maxY = y
  }
  const dmax = Math.max(maxX - minX, maxY - minY)
  const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5

  const allPts = pts2d.slice()
  const st0 = allPts.length; allPts.push([midX - 20 * dmax, midY - dmax])
  const st1 = allPts.length; allPts.push([midX, midY + 20 * dmax])
  const st2 = allPts.length; allPts.push([midX + 20 * dmax, midY - dmax])

  let tris = [[st0, st1, st2]]
  for (let pi = 0; pi < n; pi++) {
    const p = allPts[pi]
    const bad = [], good = []
    for (const t of tris) {
      if (inCircle(allPts[t[0]], allPts[t[1]], allPts[t[2]], p)) bad.push(t)
      else good.push(t)
    }
    const edgeCount = new Map()
    for (const [a, b, c] of bad) {
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const k = edgeKey(u, v)
        edgeCount.set(k, (edgeCount.get(k) || 0) + 1)
      }
    }
    for (const [a, b, c] of bad) {
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        if (edgeCount.get(edgeKey(u, v)) === 1) {
          const nt = [u, v, pi]
          if (orient2d(allPts[nt[0]], allPts[nt[1]], allPts[nt[2]]) < 0) nt.reverse()
          good.push(nt)
        }
      }
    }
    tris = good
  }
  tris = tris.filter(t => t[0] < n && t[1] < n && t[2] < n)

  const locked = new Set(allSegments.map(([u, v]) => edgeKey(u, v)))
  const hasEdge = (u, v) => tris.some(([a, b, c]) =>
    (a === u && b === v) || (b === u && a === v) ||
    (b === u && c === v) || (c === u && b === v) ||
    (c === u && a === v) || (a === u && c === v)
  )
  const oppositeVert = (t, u, v) => t.find(x => x !== u && x !== v) ?? -1
  const findTriPair = (u, v) => {
    const found = []
    for (let i = 0; i < tris.length; i++) {
      if (tris[i].includes(u) && tris[i].includes(v)) found.push(i)
      if (found.length === 2) break
    }
    return found
  }

  for (const [su, sv] of allSegments) {
    if (su === sv || hasEdge(su, sv)) continue
    let guard = 0
    while (!hasEdge(su, sv) && guard++ < 400) {
      let flipped = false
      const checked = new Set()
      for (let ti = 0; ti < tris.length && !flipped; ti++) {
        const t = tris[ti]
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          if (u === su || u === sv || v === su || v === sv) continue
          const k = edgeKey(u, v)
          if (checked.has(k) || locked.has(k)) continue
          checked.add(k)
          if (!segProperIntersect(pts2d[su], pts2d[sv], pts2d[u], pts2d[v])) continue
          const pair = findTriPair(u, v)
          if (pair.length !== 2) continue
          const oA = oppositeVert(tris[pair[0]], u, v)
          const oB = oppositeVert(tris[pair[1]], u, v)
          if (oA < 0 || oB < 0 || oA === oB) continue
          if (orient2d(pts2d[oA], pts2d[oB], pts2d[u]) * orient2d(pts2d[oA], pts2d[oB], pts2d[v]) < -1e-9) {
            const nt1 = [oA, oB, u], nt2 = [oB, oA, v]
            if (orient2d(pts2d[nt1[0]], pts2d[nt1[1]], pts2d[nt1[2]]) < 0) nt1.reverse()
            if (orient2d(pts2d[nt2[0]], pts2d[nt2[1]], pts2d[nt2[2]]) < 0) nt2.reverse()
            if (orient2d(pts2d[nt1[0]], pts2d[nt1[1]], pts2d[nt1[2]]) > 1e-8 &&
                orient2d(pts2d[nt2[0]], pts2d[nt2[1]], pts2d[nt2[2]]) > 1e-8) {
              tris[pair[0]] = nt1; tris[pair[1]] = nt2
              flipped = true; break
            }
          }
        }
      }
      if (!flipped) break
    }
    if (!hasEdge(su, sv)) throw new Error(`CDT failed segment ${su}-${sv} (${pts2d[su]} -> ${pts2d[sv]})`)
  }

  const outerPoly = outerLoop.map(i => pts2d[i])
  tris = tris.filter(([a, b, c]) => pointInPoly(
    (pts2d[a][0] + pts2d[b][0] + pts2d[c][0]) / 3,
    (pts2d[a][1] + pts2d[b][1] + pts2d[c][1]) / 3,
    outerPoly
  ))

  if (holePt) {
    const edgeToTris = new Map()
    tris.forEach((t, ti) => {
      for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = edgeKey(u, v)
        if (!edgeToTris.has(k)) edgeToTris.set(k, [])
        edgeToTris.get(k).push(ti)
      }
    })
    let seed = -1
    for (let ti = 0; ti < tris.length; ti++) {
      const [a, b, c] = tris[ti]
      if (orient2d(pts2d[a], pts2d[b], holePt) >= -1e-6 &&
          orient2d(pts2d[b], pts2d[c], holePt) >= -1e-6 &&
          orient2d(pts2d[c], pts2d[a], holePt) >= -1e-6) { seed = ti; break }
    }
    if (seed >= 0) {
      const kill = new Set([seed]), stack = [seed]
      while (stack.length) {
        const t = tris[stack.pop()]
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          const k = edgeKey(u, v)
          if (locked.has(k)) continue
          for (const nb of edgeToTris.get(k) || []) if (!kill.has(nb)) { kill.add(nb); stack.push(nb) }
        }
      }
      tris = tris.filter((_, ti) => !kill.has(ti))
    }
  }
  return tris
}

// ---------- 3. Mesh Builder ----------
const V = [], F = [], M = []
const vidMap = new Map()
const r5 = n => Math.round(n * 1e5) / 1e5
function indexPt(p) {
  const x = r5(p[0]), y = r5(p[1]), z = r5(p[2])
  const k = `${x}|${y}|${z}`
  if (!vidMap.has(k)) { vidMap.set(k, V.length); V.push([x, y, z]) }
  return vidMap.get(k)
}
function addFace(a, b, c, m = 0) {
  const i0 = indexPt(a), i1 = indexPt(b), i2 = indexPt(c)
  if (i0 === i1 || i1 === i2 || i2 === i0) return
  F.push([i0, i1, i2]); M.push(m)
}
function addStrip(a, b, m = 0, loop = false) {
  for (let i = loop ? 0 : 1; i < a.length; i++) {
    const prev = (i - 1 + a.length) % a.length
    addFace(a[prev], b[prev], a[i], m)
    addFace(b[prev], b[i], a[i], m)
  }
}
function patch3D(border, paths, points, plane, mat = 0, hole = null) {
  const pts3 = [], pMap = new Map()
  const put = p => {
    const k = `${r5(p[0])}|${r5(p[1])}|${r5(p[2])}`
    if (!pMap.has(k)) { pMap.set(k, pts3.length); pts3.push([p[0], p[1], p[2]]) }
    return pMap.get(k)
  }
  const outerIdx = border.map(put)
  const segs = outerIdx.map((idx, i) => [idx, outerIdx[(i + 1) % outerIdx.length]])
  for (const line of paths) {
    const ii = line.map(put)
    for (let i = 1; i < ii.length; i++) if (ii[i - 1] !== ii[i]) segs.push([ii[i - 1], ii[i]])
  }
  for (const p of points) put(p)
  const tris = cdtTriangulate(pts3.map(p => [p[plane[0]], p[plane[1]]]), outerIdx, segs, hole)
  for (const [a, b, c] of tris) addFace(pts3[a], pts3[b], pts3[c], mat)
}

// ---------- 4. Surface Functions ----------
const border = D.contorno.map(([x, y], i) => [x, y, Z.tangente[i]])
const w = makePchip(D.contorno.map(p => p[1]), D.contorno.map(p => p[0]))
const tan = makePchip(border.map(p => p[1]), Z.tangente)
const front = makePchip(Z.face.map(p => p[0]), Z.face.map(p => p[1]))
const back = makePchip(Z.posterior.map(p => p[0]), Z.posterior.map(p => p[1]))
const dArr = Z.dorso.map(p => p[0])
const nose = makePchip(dArr, Z.dorso.map(p => p[1]))
const span = makePchip(dArr, Z.dorso.map(p => p[2]))
const [ox, oy, sk, gx, gy, rx, ry, gainOlho] = Z.olho
const [cx, cy, cz, fundo] = Z.centroOrelha
const corte = Z.corte

function mark(x, y) {
  const t = Math.min(1, x / Math.max(1, w(y)))
  const q = Math.pow(Math.max(0, 1 - Math.pow(t, Z.potencias[0])), Z.potencias[1])
  let height = tan(y) + (front(y) - tan(y)) * q
  for (const [a, b, u, v, dz] of [...Z.arcos, ...Z.asas, ...Z.labios]) {
    height += dz * Math.exp(-(((x - a) / u) ** 2) - (((y - b) / v) ** 2)) * Math.min(1, q * 2)
  }
  if (y >= dArr[0] && y <= dArr[dArr.length - 1]) {
    height += nose(y) * Math.exp(-Math.pow(x / span(y), Z.potencias[2]))
  }
  return [x, y, height]
}
const draw = pts => pts.map(([x, y]) => mark(x, y))
function ocular(x, y, h) {
  const [a, b, z] = mark(x, y)
  return [a, b, z + gainOlho * Math.exp(-(((x - gx) / rx) ** 2) - (((y - gy) / ry) ** 2)) + h]
}

// ---------- 5. Front Half ----------
const limb = [...D.palpebraSuperior, ...D.palpebraInferior.slice(1, -1).reverse()]
const rings = Z.dobrasOlho.map(([sx, sy, h]) =>
  limb.map(([x, y]) => ocular(ox + sx * (x - ox), oy + (y - oy + sk * (x - ox)) * sy - sk * (x - ox), h))
)
const strokes = [
  [...rings[rings.length - 1], rings[rings.length - 1][0]],
  draw(D.nariz), draw(D.labio), draw(D.centro), draw(D.inferior),
  ...Z.tracos.map(draw),
]
const axis = draw(Z.eixo.map(y => [0, y]))
const fPts = []
for (const y of Z.testa) for (const u of [0.18, 0.38, 0.57, 0.74, 0.87, 0.96]) if (w(y) * u > 10) fPts.push(mark(w(y) * u, y))
for (const [y, xx] of Z.amostras) for (const x of xx) fPts.push(mark(x, y))

patch3D([...border, ...axis.slice().reverse()], strokes, fPts, [0, 1], 0, Z.furos[0])
for (let i = 1; i < rings.length; i++) addStrip(rings[i - 1], rings[i], 0, true)
patch3D(rings[0], [], Z.esclera.map(([x, y]) => ocular(x, y, 0)), [0, 1], 1)

// ---------- 6. Posterior Half + Small Free Ear ----------
const ear = Z.orelha.map(p => [...p])
const helix = Z.helice.map(p => [...p])
const outer = Z.borda.map(p => [...p])
const root = [border[corte], ...Z.raiz.map(p => [...p])]
const pPts = []
for (const y of Z.posteriorY) {
  for (const a of [12, 25, 38, 52, 66, 79]) {
    const t = (a * Math.PI) / 180
    const z = tan(y) + (back(y) - tan(y)) * Math.cos(t)
    if (y > Z.excluir[0] && z > Z.excluir[1]) continue
    pPts.push([w(y) * Math.sin(t), y, z])
  }
}
for (const p of Z.temporal) pPts.push([...p])

patch3D(
  [...border.slice(0, corte), ...root, ...Z.posterior.slice(1, -1).reverse().map(([y, z]) => [0, y, z])],
  [[...ear, ear[0]]],
  pPts, [2, 1], 2, Z.furos[1]
)

addStrip(ear, helix, 5, true)
addStrip(helix, outer, 3, true)
let prevEar = outer
for (const [sc, dz] of Z.dobrasOrelha) {
  const row = outer.map(([x, y, z]) => [cx + (x - cx) * sc, cy + (y - cy) * sc, cz + (z - cz) * sc + dz])
  addStrip(prevEar, row, 3, true)
  prevEar = row
}
for (let i = 0; i < prevEar.length; i++) addFace(prevEar[(i - 1 + prevEar.length) % prevEar.length], prevEar[i], [cx, cy, fundo], 3)

// ---------- 7. Slim Youthful Neck ----------
const jaw = border.slice(corte + 1)
const underside = Z.submento.map(p => [...p])
const throat = Z.garganta.map(p => [...p])
for (const [a, b] of [[jaw, underside], [underside, throat]]) {
  addFace(root[0], a[0], b[0], 4); addStrip(a, b, 4)
}
let prevNeck = [...throat.slice().reverse(), ...root]
const neckCz = Z.pescoco[0][3]
const neckAngles = prevNeck.map(p => Math.atan2(p[0], p[2] - neckCz))
neckAngles[0] = 0; neckAngles[neckAngles.length - 1] = Math.PI
for (let i = 1; i < neckAngles.length - 1; i++) neckAngles[i] = Math.max(neckAngles[i], neckAngles[i - 1] + 0.04)
for (let j = 0; j < Z.pescoco.length; j++) {
  const [y, rxN, rzN, zN] = Z.pescoco[j]
  const row = prevNeck.map((p, i) => {
    const a = neckAngles[i]
    const q = [rxN * Math.sin(a), y, zN + rzN * Math.cos(a)]
    if (j === 0) {
      q[0] = 0.60 * q[0] + 0.40 * p[0]
      q[1] = Math.max(p[1] + 15, 0.66 * q[1] + 0.34 * p[1] + 12)
      q[2] = 0.60 * q[2] + 0.40 * p[2]
    }
    return q
  })
  addStrip(prevNeck, row, 4); prevNeck = row
}
const lastNeck = Z.pescoco[Z.pescoco.length - 1]
for (let i = 1; i < prevNeck.length; i++) addFace(prevNeck[i - 1], prevNeck[i], [0, lastNeck[0], lastNeck[3]], 4)

// Mirror
const halfF = F.slice(), halfM = M.slice()
for (let i = 0; i < halfF.length; i++) {
  const [a, b, c] = halfF[i]
  addFace([-V[a][0], V[a][1], V[a][2]], [-V[c][0], V[c][1], V[c][2]], [-V[b][0], V[b][1], V[b][2]], halfM[i])
}

// ---------- 8. Topology & Normals ----------
function checkMesh(verts, faces, label) {
  const edges = new Map(), used = new Set()
  let vol6 = 0, minArea = Infinity
  for (const [a, b, c] of faces) {
    used.add(a); used.add(b); used.add(c)
    const A = verts[a], B = verts[b], C = verts[c]
    const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2]
    const cx = C[0] - A[0], cy = C[1] - A[1], cz = C[2] - A[2]
    minArea = Math.min(minArea, 0.5 * Math.hypot(by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx))
    vol6 += A[0] * (B[1] * C[2] - B[2] * C[1]) + B[0] * (C[1] * A[2] - C[2] * A[1]) + C[0] * (A[1] * B[2] - A[2] * B[1])
    for (const [u, v] of [[a, b], [b, c], [c, a]]) edges.set(edgeKey(u, v), (edges.get(edgeKey(u, v)) || 0) + 1)
  }
  let bnd = 0, nonm = 0
  for (const c of edges.values()) { if (c === 1) bnd++; else if (c > 2) nonm++ }
  const euler = used.size - edges.size + faces.length
  console.log(`${label}: V=${used.size} E=${edges.size} F=${faces.length} Euler=${euler} bnd=${bnd} nonm=${nonm} vol6=${vol6.toFixed(0)} minArea=${minArea.toFixed(4)}`)
  return { euler, bnd, nonm }
}
function fixConsistentNormals(verts, faces) {
  const edgeMap = new Map()
  for (let i = 0; i < faces.length; i++) {
    const [a, b, c] = faces[i]
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = edgeKey(u, v)
      if (!edgeMap.has(k)) edgeMap.set(k, [])
      edgeMap.get(k).push([i, u, v])
    }
  }
  const visited = new Uint8Array(faces.length)
  for (let start = 0; start < faces.length; start++) {
    if (visited[start]) continue
    visited[start] = 1
    const q = [start]
    while (q.length) {
      const fi = q.pop()
      const [a, b, c] = faces[fi]
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        for (const [ni, nu, nv] of edgeMap.get(edgeKey(u, v))) {
          if (visited[ni]) continue
          if (nu === u && nv === v) { const t = faces[ni][1]; faces[ni][1] = faces[ni][2]; faces[ni][2] = t }
          visited[ni] = 1; q.push(ni)
        }
      }
    }
  }
  let vol6 = 0
  for (const [a, b, c] of faces) {
    const A = verts[a], B = verts[b], C = verts[c]
    vol6 += A[0] * (B[1] * C[2] - B[2] * C[1]) + B[0] * (C[1] * A[2] - C[2] * A[1]) + C[0] * (A[1] * B[2] - A[2] * B[1])
  }
  if (vol6 > 0) for (const f of faces) { const t = f[1]; f[1] = f[2]; f[2] = t }
}

fixConsistentNormals(V, F)
const bc = checkMesh(V, F, 'Base')
if (bc.euler !== 2 || bc.bnd !== 0 || bc.nonm !== 0) throw new Error('Base not watertight!')

// ---------- 9. 2× Loop Subdivision ----------
function loopSubdiv(verts, faces, mats, limite = 759) {
  const edges = new Map(), nb = Array.from({ length: verts.length }, () => new Set())
  for (const [a, b, c] of faces) {
    for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const ek = edgeKey(i, j)
      if (!edges.has(ek)) edges.set(ek, [i, j, []])
      edges.get(ek)[2].push(k); nb[i].add(j); nb[j].add(i)
    }
  }
  const newV = verts.map((p, i) => {
    const n = nb[i].size
    if (n === 0 || p[1] > limite) return [...p]
    const wt = 0.625 - Math.pow(0.375 + 0.25 * Math.cos((2 * Math.PI) / n), 2)
    let sx = 0, sy = 0, sz = 0
    for (const j of nb[i]) { sx += verts[j][0]; sy += verts[j][1]; sz += verts[j][2] }
    return [p[0] * (1 - wt) + (wt * sx) / n, p[1] * (1 - wt) + (wt * sy) / n, p[2] * (1 - wt) + (wt * sz) / n]
  })
  const eMid = new Map()
  for (const [ek, [i, j, opp]] of edges.entries()) {
    eMid.set(ek, newV.length)
    if (opp.length === 2 && Math.min(verts[i][1], verts[j][1]) < limite) {
      const [k, l] = opp
      newV.push([
        0.375 * (verts[i][0] + verts[j][0]) + 0.125 * (verts[k][0] + verts[l][0]),
        0.375 * (verts[i][1] + verts[j][1]) + 0.125 * (verts[k][1] + verts[l][1]),
        0.375 * (verts[i][2] + verts[j][2]) + 0.125 * (verts[k][2] + verts[l][2]),
      ])
    } else newV.push([0.5 * (verts[i][0] + verts[j][0]), 0.5 * (verts[i][1] + verts[j][1]), 0.5 * (verts[i][2] + verts[j][2])])
  }
  const outF = [], outM = []
  for (let fi = 0; fi < faces.length; fi++) {
    const [a, b, c] = faces[fi]
    const d = eMid.get(edgeKey(a, b)), e = eMid.get(edgeKey(b, c)), h = eMid.get(edgeKey(c, a))
    outF.push([a, d, h], [b, e, d], [c, h, e], [d, e, h])
    outM.push(mats[fi], mats[fi], mats[fi], mats[fi])
  }
  return { v: newV, f: outF, m: outM }
}

let mesh = loopSubdiv(V, F, M, 759)
mesh = loopSubdiv(mesh.v, mesh.f, mesh.m, 759)

// ---------- 10. Youthful 14yo Soft Round Sculpting & Skull Smoothing ----------
const mv = mesh.v, mf = mesh.f, mm = mesh.m
const earVert = new Uint8Array(mv.length), eyeVert = new Uint8Array(mv.length), faceVert = new Uint8Array(mv.length)
const adj = Array.from({ length: mv.length }, () => new Set())
for (let i = 0; i < mf.length; i++) {
  const [a, b, c] = mf[i]
  adj[a].add(b); adj[a].add(c); adj[b].add(a); adj[b].add(c); adj[c].add(a); adj[c].add(b)
  if (mm[i] === 3 || mm[i] === 5) earVert[a] = earVert[b] = earVert[c] = 1
  if (mm[i] === 1) eyeVert[a] = eyeVert[b] = eyeVert[c] = 1
  if (mm[i] === 0) faceVert[a] = faceVert[b] = faceVert[c] = 1
}

// Smooth round teenage cranium (center 0, 306, -8, radii 192, 180, 190)
for (let i = 0; i < mv.length; i++) {
  if (earVert[i] || eyeVert[i]) continue
  const [x, y, z] = mv[i]
  if (y < 368 && z < 78) {
    const tSkull = clamp((78 - z) / 76, 0, 1) * clamp((368 - y) / 140, 0, 1)
    const dx = x / 192, dy = (y - 306) / 180, dz = (z + 8) / 190
    const r = Math.hypot(dx, dy, dz)
    if (r > 0.1) {
      const pull = tSkull * 0.22 * (1.0 - r)
      mv[i][0] += dx * pull * 192
      mv[i][1] += dy * pull * 180
      mv[i][2] += dz * pull * 190
    }
  }
}

function taubinPass(lambda, mu, iters) {
  const tmp = mv.map(p => [...p])
  for (let it = 0; it < iters; it++) {
    for (const s of [lambda, mu]) {
      for (let i = 0; i < mv.length; i++) {
        if (earVert[i] || eyeVert[i]) { tmp[i][0] = mv[i][0]; tmp[i][1] = mv[i][1]; tmp[i][2] = mv[i][2]; continue }
        const [x, y, z] = mv[i], ax = Math.abs(x)
        const noseProtect = smoothstep(34, 16, ax) * smoothstep(406, 420, y) * smoothstep(474, 462, y) * smoothstep(130, 158, z)
        const eyeProtect = smoothstep(140, 124, ax) * smoothstep(374, 386, y) * smoothstep(424, 412, y) * smoothstep(125, 155, z)
        const lipProtect = smoothstep(54, 36, ax) * smoothstep(490, 500, y) * smoothstep(540, 530, y) * smoothstep(125, 155, z)
        const bottomProtect = smoothstep(758, 744, y)
        const wt = (1 - Math.max(noseProtect * 0.88, eyeProtect * 0.82, lipProtect * 0.78)) * bottomProtect
        if (wt < 0.02 || adj[i].size === 0) { tmp[i][0] = x; tmp[i][1] = y; tmp[i][2] = z; continue }
        let sx = 0, sy = 0, sz = 0
        for (const j of adj[i]) { sx += mv[j][0]; sy += mv[j][1]; sz += mv[j][2] }
        const n = adj[i].size, f = s * wt
        tmp[i][0] = x + f * (sx / n - x); tmp[i][1] = y + f * (sy / n - y); tmp[i][2] = z + f * (sz / n - z)
      }
      for (let i = 0; i < mv.length; i++) { mv[i][0] = tmp[i][0]; mv[i][1] = tmp[i][1]; mv[i][2] = tmp[i][2] }
    }
  }
}

taubinPass(0.48, -0.50, 4)

// Soft plump adolescent facial cushions (NO wrinkles, NO hollows, NO nasolabial folds!)
for (let i = 0; i < mv.length; i++) {
  if (!faceVert[i] || eyeVert[i] || earVert[i]) continue
  const x = mv[i][0], y = mv[i][1], z = mv[i][2]
  if (z < 75) continue
  const ax = Math.abs(x)
  const frontMask = smoothstep(75, 136, z)
  let dz = 0

  // Soft smooth youthful cheek fullness (gentle — ZERO swollen chipmunk bulge!)
  dz += 1.4 * Math.exp(-(((ax - 92) / 56) ** 2) - (((y - 442) / 42) ** 2))
  dz += 0.4 * Math.exp(-(((ax - 110) / 56) ** 2) - (((y - 478) / 42) ** 2))

  // Smooth youthful rounded forehead (zero heavy brow ridge)
  dz += 1.1 * Math.exp(-((ax / 110) ** 2) - (((y - 296) / 68) ** 2))

  // Soft small button nose: gentle upturned tip & tiny crisp nostrils (ZERO hump!)
  if (ax < 34 && y > 396 && y < 474) {
    dz += 3.0 * Math.exp(-((ax / 10.5) ** 2) - (((y - 456) / 8.5) ** 2))
    dz -= 1.2 * Math.exp(-(((ax - 23.5) / 4.2) ** 2) - (((y - 456) / 8.5) ** 2))
    dz -= 3.6 * Math.exp(-(((ax - 10.5) / 3.8) ** 2) - (((y - 463.0) / 2.5) ** 2))
  }

  // Gentle soft lower-lip fullness & smooth small rounded chin (no pinched groove!)
  dz += 1.0 * Math.exp(-((ax / 24) ** 2) - (((y - 522) / 10) ** 2))
  dz -= 0.35 * Math.exp(-((ax / 24) ** 2) - (((y - 538) / 8) ** 2))
  dz += 0.8 * Math.exp(-((ax / 30) ** 2) - (((y - 556) / 16) ** 2))

  mv[i][2] += dz * frontMask
}

taubinPass(0.46, -0.47, 7)
fixConsistentNormals(mv, mf)
const sc = checkMesh(mv, mf, 'Subdiv2')
if (sc.euler !== 2 || sc.bnd !== 0 || sc.nonm !== 0) throw new Error('Subdiv2 not watertight!')

fs.writeFileSync(path.join(__dirname, 'forma.json'), JSON.stringify({
  v: mv.map(p => [r5(p[0]), r5(p[1]), r5(p[2])]),
  uv: mv.map(p => [r5(p[0]), r5(p[1]), r5(p[2])]),
  f: mf, m: mm,
}))
console.log('Saved Hana/forma.json successfully!')
