import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dna = JSON.parse(fs.readFileSync(path.join(__dirname, 'DNA.json'), 'utf8'))
const D = dna.frente
const Z = dna.profundidade

// ---------- 1. PCHIP (Fritsch-Carlson monotone cubic Hermite) ----------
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
  if (n === 2) {
    m[0] = m[1] = d[0]
  } else {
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

// ---------- 2. Pure-Node Constrained Delaunay Triangulation (CDT) ----------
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
  const dx = maxX - minX, dy = maxY - minY, dmax = Math.max(dx, dy)
  const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5

  const allPts = pts2d.slice()
  const st0 = allPts.length; allPts.push([midX - 20 * dmax, midY - dmax])
  const st1 = allPts.length; allPts.push([midX, midY + 20 * dmax])
  const st2 = allPts.length; allPts.push([midX + 20 * dmax, midY - dmax])

  let tris = [[st0, st1, st2]]

  // Bowyer-Watson point insertion
  for (let pi = 0; pi < n; pi++) {
    const p = allPts[pi]
    const bad = []
    const good = []
    for (let ti = 0; ti < tris.length; ti++) {
      const t = tris[ti]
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

  // Drop super-triangle vertices
  tris = tris.filter(t => t[0] < n && t[1] < n && t[2] < n)

  // Recover constrained segments using iterative edge flips
  const locked = new Set(allSegments.map(([u, v]) => edgeKey(u, v)))
  function hasEdge(u, v) {
    for (const [a, b, c] of tris) {
      if ((a === u && b === v) || (b === u && a === v) ||
          (b === u && c === v) || (c === u && b === v) ||
          (c === u && a === v) || (a === u && c === v)) return true
    }
    return false
  }
  function oppositeVert(t, u, v) {
    for (const x of t) if (x !== u && x !== v) return x
    return -1
  }
  function findTriPair(u, v) {
    const found = []
    for (let i = 0; i < tris.length; i++) {
      const t = tris[i]
      if (t.includes(u) && t.includes(v)) found.push(i)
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
          const tA = tris[pair[0]], tB = tris[pair[1]]
          const oA = oppositeVert(tA, u, v), oB = oppositeVert(tB, u, v)
          if (oA < 0 || oB < 0 || oA === oB) continue
          // Ensure strictly convex quad before flipping
          if (orient2d(pts2d[oA], pts2d[oB], pts2d[u]) * orient2d(pts2d[oA], pts2d[oB], pts2d[v]) < -1e-9) {
            const nt1 = [oA, oB, u]
            const nt2 = [oB, oA, v]
            if (orient2d(pts2d[nt1[0]], pts2d[nt1[1]], pts2d[nt1[2]]) < 0) nt1.reverse()
            if (orient2d(pts2d[nt2[0]], pts2d[nt2[1]], pts2d[nt2[2]]) < 0) nt2.reverse()
            if (orient2d(pts2d[nt1[0]], pts2d[nt1[1]], pts2d[nt1[2]]) > 1e-8 &&
                orient2d(pts2d[nt2[0]], pts2d[nt2[1]], pts2d[nt2[2]]) > 1e-8) {
              tris[pair[0]] = nt1
              tris[pair[1]] = nt2
              flipped = true
              break
            }
          }
        }
      }
      if (!flipped) break
    }
    if (!hasEdge(su, sv)) {
      throw new Error(`CDT failed to recover segment ${su}-${sv} (${pts2d[su]} -> ${pts2d[sv]})`)
    }
  }

  // Filter triangles strictly inside outer polygon
  const outerPoly = outerLoop.map(i => pts2d[i])
  tris = tris.filter(([a, b, c]) => {
    const cx = (pts2d[a][0] + pts2d[b][0] + pts2d[c][0]) / 3
    const cy = (pts2d[a][1] + pts2d[b][1] + pts2d[c][1]) / 3
    return pointInPoly(cx, cy, outerPoly)
  })

  // Flood-fill removal across non-locked edges for hole seed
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
      const A = pts2d[a], B = pts2d[b], C = pts2d[c]
      const o1 = orient2d(A, B, holePt), o2 = orient2d(B, C, holePt), o3 = orient2d(C, A, holePt)
      if (o1 >= -1e-6 && o2 >= -1e-6 && o3 >= -1e-6) { seed = ti; break }
    }
    if (seed >= 0) {
      const kill = new Set([seed])
      const stack = [seed]
      while (stack.length) {
        const cur = stack.pop()
        const t = tris[cur]
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          const k = edgeKey(u, v)
          if (locked.has(k)) continue
          for (const nb of edgeToTris.get(k) || []) {
            if (!kill.has(nb)) { kill.add(nb); stack.push(nb) }
          }
        }
      }
      tris = tris.filter((_, ti) => !kill.has(ti))
    } else {
      console.warn('Hole seed not found:', holePt)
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
  const start = loop ? 0 : 1
  for (let i = start; i < a.length; i++) {
    const prev = (i - 1 + a.length) % a.length
    addFace(a[prev], b[prev], a[i], m)
    addFace(b[prev], b[i], a[i], m)
  }
}
function patch3D(border, paths, points, plane, mat = 0, hole = null) {
  const pts3 = []
  const pMap = new Map()
  function put(p) {
    const k = `${r5(p[0])}|${r5(p[1])}|${r5(p[2])}`
    if (!pMap.has(k)) { pMap.set(k, pts3.length); pts3.push([p[0], p[1], p[2]]) }
    return pMap.get(k)
  }
  const outerIdx = border.map(put)
  const segs = []
  for (let i = 0; i < outerIdx.length; i++) segs.push([outerIdx[i], outerIdx[(i + 1) % outerIdx.length]])
  for (const line of paths) {
    const ii = line.map(put)
    for (let i = 1; i < ii.length; i++) {
      if (ii[i - 1] !== ii[i]) segs.push([ii[i - 1], ii[i]])
    }
  }
  for (const p of points) put(p)
  const pts2 = pts3.map(p => [p[plane[0]], p[plane[1]]])
  const tris = cdtTriangulate(pts2, outerIdx, segs, hole)
  for (const [a, b, c] of tris) addFace(pts3[a], pts3[b], pts3[c], mat)
}

// ---------- 4. Interpolators & Surface Functions ----------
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
  const bumps = [...Z.arcos, ...Z.asas, ...Z.labios]
  for (const [a, b, u, v, dz] of bumps) {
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

// ---------- 5. Build Front Half (Face + Eyelids + Sclera) ----------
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
for (const y of Z.testa) {
  for (const u of [0.18, 0.38, 0.57, 0.74, 0.87, 0.96]) {
    if (w(y) * u > 10) fPts.push(mark(w(y) * u, y))
  }
}
for (const [y, xx] of Z.amostras) for (const x of xx) fPts.push(mark(x, y))

patch3D([...border, ...axis.slice().reverse()], strokes, fPts, [0, 1], 0, Z.furos[0])
for (let i = 1; i < rings.length; i++) addStrip(rings[i - 1], rings[i], 0, true)
patch3D(rings[0], [], Z.esclera.map(([x, y]) => ocular(x, y, 0)), [0, 1], 1)

// ---------- 6. Build Posterior Half + Ear ----------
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
  pPts,
  [2, 1],
  2,
  Z.furos[1]
)

addStrip(ear, helix, 5, true)
addStrip(helix, outer, 3, true)
let prevEar = outer
for (const [sc, dz] of Z.dobrasOrelha) {
  const row = outer.map(([x, y, z]) => [cx + (x - cx) * sc, cy + (y - cy) * sc, cz + (z - cz) * sc + dz])
  addStrip(prevEar, row, 3, true)
  prevEar = row
}
for (let i = 0; i < prevEar.length; i++) {
  const prev = (i - 1 + prevEar.length) % prevEar.length
  addFace(prevEar[prev], prevEar[i], [cx, cy, fundo], 3)
}

// ---------- 7. Build Submentum, Throat & Strictly Monotonic Neck ----------
const jaw = border.slice(corte + 1)
const underside = Z.submento.map(p => [...p])
const throat = Z.garganta.map(p => [...p])
for (const [a, b] of [[jaw, underside], [underside, throat]]) {
  addFace(root[0], a[0], b[0], 4)
  addStrip(a, b, 4)
}
let prevNeck = [...throat.slice().reverse(), ...root]
const neckCz = Z.pescoco[0][3]
const neckAngles = prevNeck.map(p => Math.atan2(p[0], p[2] - neckCz))
neckAngles[0] = 0
neckAngles[neckAngles.length - 1] = Math.PI
for (let i = 1; i < neckAngles.length - 1; i++) {
  neckAngles[i] = Math.max(neckAngles[i], neckAngles[i - 1] + 0.04)
}
for (let j = 0; j < Z.pescoco.length; j++) {
  const [y, rxN, rzN, zN] = Z.pescoco[j]
  const row = prevNeck.map((p, i) => {
    const a = neckAngles[i]
    const q = [rxN * Math.sin(a), y, zN + rzN * Math.cos(a)]
    if (j === 0) {
      q[0] = 0.62 * q[0] + 0.38 * p[0]
      q[1] = Math.max(p[1] + 18, 0.66 * q[1] + 0.34 * p[1] + 14)
      q[2] = 0.62 * q[2] + 0.38 * p[2]
    }
    return q
  })
  addStrip(prevNeck, row, 4)
  prevNeck = row
}
const lastNeck = Z.pescoco[Z.pescoco.length - 1]
for (let i = 1; i < prevNeck.length; i++) {
  addFace(prevNeck[i - 1], prevNeck[i], [0, lastNeck[0], lastNeck[3]], 4)
}

// Mirror to left side
const halfF = F.slice(), halfM = M.slice()
for (let i = 0; i < halfF.length; i++) {
  const [a, b, c] = halfF[i]
  const pa = V[a], pb = V[b], pc = V[c]
  addFace([-pa[0], pa[1], pa[2]], [-pc[0], pc[1], pc[2]], [-pb[0], pb[1], pb[2]], halfM[i])
}

// ---------- 8. Topology & Normal Helpers ----------
function checkMesh(verts, faces, label) {
  const edges = new Map()
  const used = new Set()
  let vol6 = 0
  let minArea = Infinity
  for (const [a, b, c] of faces) {
    used.add(a); used.add(b); used.add(c)
    const A = verts[a], B = verts[b], C = verts[c]
    const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2]
    const cx = C[0] - A[0], cy = C[1] - A[1], cz = C[2] - A[2]
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx
    minArea = Math.min(minArea, 0.5 * Math.hypot(nx, ny, nz))
    vol6 += A[0] * (B[1] * C[2] - B[2] * C[1]) + B[0] * (C[1] * A[2] - C[2] * A[1]) + C[0] * (A[1] * B[2] - A[2] * B[1])
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = edgeKey(u, v)
      edges.set(k, (edges.get(k) || 0) + 1)
    }
  }
  let bnd = 0, nonm = 0
  for (const c of edges.values()) {
    if (c === 1) bnd++
    else if (c > 2) nonm++
  }
  const euler = used.size - edges.size + faces.length
  console.log(`${label}: V=${used.size} E=${edges.size} F=${faces.length} Euler=${euler} bnd=${bnd} nonm=${nonm} vol6=${vol6.toFixed(0)} minArea=${minArea.toFixed(4)}`)
  return { euler, bnd, nonm, vol6, minArea, usedV: used.size }
}

function fixConsistentNormals(verts, faces) {
  const nF = faces.length
  const edgeMap = new Map()
  for (let i = 0; i < nF; i++) {
    const [a, b, c] = faces[i]
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = edgeKey(u, v)
      if (!edgeMap.has(k)) edgeMap.set(k, [])
      edgeMap.get(k).push([i, u, v])
    }
  }
  const visited = new Uint8Array(nF)
  for (let start = 0; start < nF; start++) {
    if (visited[start]) continue
    visited[start] = 1
    const q = [start]
    while (q.length) {
      const fi = q.pop()
      const [a, b, c] = faces[fi]
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const list = edgeMap.get(edgeKey(u, v))
        for (const [ni, nu, nv] of list) {
          if (visited[ni]) continue
          if (nu === u && nv === v) {
            const tmp = faces[ni][1]; faces[ni][1] = faces[ni][2]; faces[ni][2] = tmp
          }
          visited[ni] = 1
          q.push(ni)
        }
      }
    }
  }
  let vol6 = 0
  for (const [a, b, c] of faces) {
    const A = verts[a], B = verts[b], C = verts[c]
    vol6 += A[0] * (B[1] * C[2] - B[2] * C[1]) + B[0] * (C[1] * A[2] - C[2] * A[1]) + C[0] * (A[1] * B[2] - A[2] * B[1])
  }
  // Viewer uses y_three = 384 - y_atlas (reflection), so negative vol6 in atlas space => outward in Three.js
  if (vol6 > 0) for (const f of faces) { const t = f[1]; f[1] = f[2]; f[2] = t }
}

fixConsistentNormals(V, F)
const baseCheck = checkMesh(V, F, 'Base')
if (baseCheck.euler !== 2 || baseCheck.bnd !== 0 || baseCheck.nonm !== 0) {
  throw new Error('Base mesh is not watertight Euler=2!')
}

// ---------- 9. 2× Loop Subdivision ----------
function loopSubdiv(verts, faces, mats, limite = 785) {
  const nV = verts.length
  const edges = new Map()
  const nb = Array.from({ length: nV }, () => new Set())
  for (const [a, b, c] of faces) {
    for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const ek = edgeKey(i, j)
      if (!edges.has(ek)) edges.set(ek, [i, j, []])
      edges.get(ek)[2].push(k)
      nb[i].add(j); nb[j].add(i)
    }
  }
  const newV = verts.map((p, i) => {
    const n = nb[i].size
    if (n === 0 || p[1] > limite) return [...p]
    const wt = 0.625 - Math.pow(0.375 + 0.25 * Math.cos((2 * Math.PI) / n), 2)
    let sx = 0, sy = 0, sz = 0
    for (const j of nb[i]) { sx += verts[j][0]; sy += verts[j][1]; sz += verts[j][2] }
    return [
      p[0] * (1 - wt) + (wt * sx) / n,
      p[1] * (1 - wt) + (wt * sy) / n,
      p[2] * (1 - wt) + (wt * sz) / n,
    ]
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
    } else {
      newV.push([
        0.5 * (verts[i][0] + verts[j][0]),
        0.5 * (verts[i][1] + verts[j][1]),
        0.5 * (verts[i][2] + verts[j][2]),
      ])
    }
  }
  const outF = [], outM = []
  for (let fi = 0; fi < faces.length; fi++) {
    const [a, b, c] = faces[fi]
    const d = eMid.get(edgeKey(a, b))
    const e = eMid.get(edgeKey(b, c))
    const h = eMid.get(edgeKey(c, a))
    outF.push([a, d, h], [b, e, d], [c, h, e], [d, e, h])
    const m = mats[fi]
    outM.push(m, m, m, m)
  }
  return { v: newV, f: outF, m: outM }
}

let mesh = { v: V, f: F, m: M }
mesh = loopSubdiv(mesh.v, mesh.f, mesh.m, 785)
mesh = loopSubdiv(mesh.v, mesh.f, mesh.m, 785)

// ---------- 10. Mature 60s Skull Refinement & Sculpting ----------
const mv = mesh.v, mf = mesh.f, mm = mesh.m
const earVert = new Uint8Array(mv.length)
const eyeVert = new Uint8Array(mv.length)
const faceVert = new Uint8Array(mv.length)
const adj = Array.from({ length: mv.length }, () => new Set())
for (let i = 0; i < mf.length; i++) {
  const [a, b, c] = mf[i]
  adj[a].add(b); adj[a].add(c)
  adj[b].add(a); adj[b].add(c)
  adj[c].add(a); adj[c].add(b)
  if (mm[i] === 3 || mm[i] === 5) { earVert[a] = earVert[b] = earVert[c] = 1 }
  if (mm[i] === 1) { eyeVert[a] = eyeVert[b] = eyeVert[c] = 1 }
  if (mm[i] === 0) { faceVert[a] = faceVert[b] = faceVert[c] = 1 }
}

// 10a. Smooth mature cranial dome (zero flat facets on top/back)
for (let i = 0; i < mv.length; i++) {
  if (earVert[i] || eyeVert[i]) continue
  const [x, y, z] = mv[i]
  if (y < 368 && z < 84) {
    const tSkull = clamp((84 - z) / 80, 0, 1) * clamp((368 - y) / 140, 0, 1)
    const dx = x / 192, dy = (y - 300) / 198, dz = (z + 6) / 206
    const r = Math.hypot(dx, dy, dz)
    if (r > 0.1) {
      const targetR = 1.0
      const pull = tSkull * 0.18 * (targetR - r)
      mv[i][0] += dx * pull * 192
      mv[i][1] += dy * pull * 198
      mv[i][2] += dz * pull * 206
    }
  }
}

// 10b. 4-stage Taubin smoothing protecting ear, eye, nose & nasolabial crease
function taubinPass(lambda, mu, iters) {
  const tmp = mv.map(p => [...p])
  const steps = [lambda, mu]
  for (let it = 0; it < iters; it++) {
    for (const s of steps) {
      for (let i = 0; i < mv.length; i++) {
        if (earVert[i] || eyeVert[i]) { tmp[i][0] = mv[i][0]; tmp[i][1] = mv[i][1]; tmp[i][2] = mv[i][2]; continue }
        const [x, y, z] = mv[i]
        const ax = Math.abs(x)
        // Protect sharp sculpted facial features (eyes, nose bridge/tip/nostrils, lips)
        const noseProtect = smoothstep(46, 22, ax) * smoothstep(392, 412, y) * smoothstep(506, 488, y) * smoothstep(130, 165, z)
        const eyeProtect = smoothstep(138, 120, ax) * smoothstep(382, 396, y) * smoothstep(428, 414, y) * smoothstep(130, 160, z)
        const lipProtect = smoothstep(68, 46, ax) * smoothstep(524, 534, y) * smoothstep(568, 558, y) * smoothstep(130, 160, z)
        const bottomProtect = smoothstep(784, 770, y)
        const wt = (1 - Math.max(noseProtect * 0.9, eyeProtect * 0.85, lipProtect * 0.8)) * bottomProtect
        if (wt < 0.02 || adj[i].size === 0) {
          tmp[i][0] = x; tmp[i][1] = y; tmp[i][2] = z; continue
        }
        // Extra calm behind ear so rear ear seam is silky smooth
        const rearEar = Math.hypot((y - 428) / 76, (z + 26) / 68)
        const earCalm = ax > 130 && rearEar < 1.25 ? 0.65 : 1.0
        let sx = 0, sy = 0, sz = 0
        for (const j of adj[i]) { sx += mv[j][0]; sy += mv[j][1]; sz += mv[j][2] }
        const n = adj[i].size
        const f = s * wt * earCalm
        tmp[i][0] = x + f * (sx / n - x)
        tmp[i][1] = y + f * (sy / n - y)
        tmp[i][2] = z + f * (sz / n - z)
      }
      for (let i = 0; i < mv.length; i++) {
        mv[i][0] = tmp[i][0]; mv[i][1] = tmp[i][1]; mv[i][2] = tmp[i][2]
      }
    }
  }
}

taubinPass(0.46, -0.48, 3)

// 10c. Authentic ~60-year-old facial plane sculpting (unmistakable in CLAY!)
const NL_PTS = [[34, 482], [45, 504], [58, 532], [65, 556]]
function distToPoly(px, py, pts) {
  let best = Infinity, bestSign = 1, bestT = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    const vx = x1 - x0, vy = y1 - y0
    const len2 = vx * vx + vy * vy || 1
    const t = clamp(((px - x0) * vx + (py - y0) * vy) / len2, 0, 1)
    const cxP = x0 + t * vx, cyP = y0 + t * vy
    const d = Math.hypot(px - cxP, py - cyP)
    if (d < best) {
      best = d
      // lateral side (positive x outward) is positive sign
      bestSign = px >= cxP ? 1 : -1
      bestT = (i - 1 + t) / (pts.length - 1)
    }
  }
  return { d: best, sign: bestSign, t: bestT }
}

for (let i = 0; i < mv.length; i++) {
  if (!faceVert[i] || eyeVert[i] || earVert[i]) continue
  const x = mv[i][0], y = mv[i][1], z = mv[i][2]
  if (z < 75) continue
  const ax = Math.abs(x)
  const frontMask = smoothstep(75, 138, z)
  let dz = 0

  // Pronounced mature brow ridge + gentle glabella frown crease
  dz += 4.2 * Math.exp(-(((ax - 74) / 50) ** 2) - (((y - 368) / 14) ** 2))
  dz -= 2.2 * Math.exp(-((ax / 11) ** 2) - (((y - 360) / 18) ** 2))
  // Horizontal forehead crease relief (subtle in clay, reinforced in paint)
  dz -= 0.9 * Math.exp(-((ax / 108) ** 2) - (((y - 266) / 6.5) ** 2))
  dz -= 1.0 * Math.exp(-((ax / 104) ** 2) - (((y - 298) / 6.5) ** 2))
  dz -= 1.1 * Math.exp(-((ax / 98) ** 2) - (((y - 328) / 6.0) ** 2))

  // Deep upper-lid hood + under-eye tear trough (mature eye structure!)
  dz += 3.0 * Math.exp(-(((ax - 88) / 36) ** 2) - (((y - 391) / 8.5) ** 2))
  dz -= 3.4 * Math.exp(-(((ax - 86) / 38) ** 2) - (((y - 424) / 9.5) ** 2))
  // Subtle lower eye bag cushion just under the inner-mid tear trough
  dz += 1.6 * Math.exp(-(((ax - 78) / 24) ** 2) - (((y - 417) / 6.0) ** 2))

  // High sculpted cheekbones + gentle mature sub-malar hollowing
  dz += 3.8 * Math.exp(-(((ax - 112) / 36) ** 2) - (((y - 442) / 20) ** 2))
  dz -= 4.0 * Math.exp(-(((ax - 116) / 28) ** 2) - (((y - 498) / 28) ** 2))

  // Real nasolabial folds (soft overhanging mound laterally + crisp groove medially)
  const nl = distToPoly(ax, y, NL_PTS)
  if (nl.d < 28) {
    const endFade = Math.sin(Math.PI * clamp(nl.t * 0.9 + 0.05, 0, 1))
    const groove = -3.8 * Math.exp(-(((nl.d - (nl.sign < 0 ? 1.5 : 0.8)) / 5.2) ** 2))
    const mound = nl.sign > 0 ? 3.2 * Math.exp(-(((nl.d - 10.5) / 8.5) ** 2)) : 0
    dz += (groove + mound) * endFade
  }

  // Subtle marionette lines descending from mouth corners + firm mature jowl fullness
  dz -= 2.2 * Math.exp(-(((ax - (56 + (y - 544) * 0.14)) / 6.5) ** 2) - (((y - 568) / 22) ** 2))
  dz += 4.2 * Math.exp(-(((ax - 98) / 28) ** 2) - (((y - 560) / 18) ** 2))

  // Refine aquiline nose: subtle dorsal hump, fuller slightly drooping tip, crisp nostril cavity
  if (ax < 42 && y > 400 && y < 504) {
    // Dorsal hump reinforcement at y=448
    dz += 2.6 * Math.exp(-((ax / 11.5) ** 2) - (((y - 448) / 13.5) ** 2))
    // Fuller tip slightly lower at y=482
    dz += 3.2 * Math.exp(-((ax / 13.5) ** 2) - (((y - 481) / 10.5) ** 2))
    // Soft alar crease wrapping sides of wings
    dz -= 1.9 * Math.exp(-(((ax - 32) / 5.2) ** 2) - (((y - 479) / 11.0) ** 2))
    // Crisp dark nostril recess
    dz -= 5.0 * Math.exp(-(((ax - 14.2) / 4.8) ** 2) - (((y - 489.5) / 3.2) ** 2))
  }

  // Firm chin subtle cleft + mental crease under lower lip
  dz -= 2.6 * Math.exp(-((ax / 24) ** 2) - (((y - 570) / 7.5) ** 2))
  dz += 2.4 * Math.exp(-((ax / 26) ** 2) - (((y - 594) / 14) ** 2))

  mv[i][2] += dz * frontMask
}

// Gentle final micro-smooth on face to remove any aliasing after sculpting
taubinPass(0.28, -0.29, 1)

// Soft ear-back polish only on skull vertices directly flanking the ear perimeter
const earPos = []
for (let i = 0; i < mv.length; i++) if (earVert[i]) earPos.push(mv[i])
for (let i = 0; i < mv.length; i++) {
  if (earVert[i] || eyeVert[i] || faceVert[i]) continue
  const [x, y, z] = mv[i]
  if (Math.abs(x) > 125 && y > 362 && y < 498 && z > -68 && z < 8) {
    // Keep wall gently flush behind ear lobe with zero tenting
    mv[i][0] *= 0.992
  }
}

fixConsistentNormals(mv, mf)
const subCheck = checkMesh(mv, mf, 'Subdiv2')
if (subCheck.euler !== 2 || subCheck.bnd !== 0 || subCheck.nonm !== 0) {
  throw new Error('Subdiv2 mesh is not watertight Euler=2!')
}

// Save forma.json (matching motor/contornos.py format exactly!)
const out = {
  v: mv.map(p => [r5(p[0]), r5(p[1]), r5(p[2])]),
  uv: mv.map(p => [r5(p[0]), r5(p[1]), r5(p[2])]),
  f: mf,
  m: mm,
}
fs.writeFileSync(path.join(__dirname, 'forma.json'), JSON.stringify(out))
console.log('Saved forma.json successfully!')
