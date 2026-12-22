/**
 * HUMANOIT MESH MATH, CONFORMING SUBDIVISION & QUADRATIC MLS FAIRING (MIT Port)
 *
 * Ported from `azakhary/humanoit`:
 *  - `src/math/mesh.js` (area-weighted normals, welded topology, bounds)
 *  - `src/dynamics/refine.js` (conforming zero-T-junction selective subdivision)
 *  - `src/head/fairing.js` (quadratic Moving Least Squares tangent-frame fairing)
 *  - `src/studio/anime-lighting.js` (animeNormalPass + geodesic animeReliefPass)
 *
 * Anti-Burla compliant (docs/00): 100% pure topological mesh operators, zero primitives.
 */

export interface MeshTopology {
  offsets: Uint32Array;
  neighbors: Uint32Array;
}

export interface ConformingSubdivideResult {
  positions: Float32Array;
  triangles: Uint32Array;
  parents: Uint32Array;
  baseVertexCount: number;
}

export const clampScalar = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(hi, v));

export function smoothRange(a: number, b: number, x: number): number {
  const denom = b - a;
  if (Math.abs(denom) < 1e-12) return x >= b ? 1 : 0;
  const u = clampScalar((x - a) / denom, 0, 1);
  return u * u * (3 - 2 * u);
}

/**
 * Compute smooth area-weighted vertex normals (right-handed, Y-up).
 */
export function computeAreaWeightedNormals(
  positions: Float32Array,
  triangles: ArrayLike<number>,
  out: Float32Array = new Float32Array(positions.length)
): Float32Array {
  out.fill(0);
  for (let k = 0; k < triangles.length; k += 3) {
    const i = 3 * triangles[k];
    const j = 3 * triangles[k + 1];
    const l = 3 * triangles[k + 2];
    const ax = positions[j] - positions[i];
    const ay = positions[j + 1] - positions[i + 1];
    const az = positions[j + 2] - positions[i + 2];
    const bx = positions[l] - positions[i];
    const by = positions[l + 1] - positions[i + 1];
    const bz = positions[l + 2] - positions[i + 2];
    const x = ay * bz - az * by;
    const y = az * bx - ax * bz;
    const z = ax * by - ay * bx;
    out[i] += x;
    out[i + 1] += y;
    out[i + 2] += z;
    out[j] += x;
    out[j + 1] += y;
    out[j + 2] += z;
    out[l] += x;
    out[l + 1] += y;
    out[l + 2] += z;
  }
  for (let i = 0; i < out.length; i += 3) {
    const x = out[i];
    const y = out[i + 1];
    const z = out[i + 2];
    const inv = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    out[i] *= inv;
    out[i + 1] *= inv;
    out[i + 2] *= inv;
  }
  return out;
}

export function computeMeshExtent(
  positions: Float32Array,
  axis: 0 | 1 | 2 = 1
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = axis; i < positions.length; i += 3) {
    const v = positions[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

/**
 * Build compact CSR 1-ring adjacency table in triangle winding order.
 */
export function buildMeshTopology(
  vertexCount: number,
  triangles: ArrayLike<number>
): MeshTopology {
  const offsets = new Uint32Array(vertexCount + 1);
  for (let k = 0; k < triangles.length; k++) {
    offsets[triangles[k] + 1] += 2;
  }
  for (let i = 1; i <= vertexCount; i++) {
    offsets[i] += offsets[i - 1];
  }
  const neighbors = new Uint32Array(offsets[vertexCount]);
  const cursor = offsets.slice();
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i];
    const b = triangles[i + 1];
    const c = triangles[i + 2];
    neighbors[cursor[a]++] = b;
    neighbors[cursor[a]++] = c;
    neighbors[cursor[b]++] = c;
    neighbors[cursor[b]++] = a;
    neighbors[cursor[c]++] = a;
    neighbors[cursor[c]++] = b;
  }
  return { offsets, neighbors };
}

/**
 * Conforming selective subdivision (zero T-junctions).
 * Ported from Humanoit `src/dynamics/refine.js`.
 * Keeps base vertices as a stable prefix [0..baseVertexCount-1].
 */
export function subdivideConformingMask(
  positions: Float32Array,
  triangles: ArrayLike<number>,
  mask: Uint8Array | boolean[],
  levels = 1
): ConformingSubdivideResult {
  const count = mask.length;
  const parents: number[] = [];
  const edges = new Map<number, number>();
  const out = new Uint32Array(triangles.length);
  const tail: number[] = [];

  const pairKey = (a: number, b: number) =>
    a < b ? a * 4294967296 + b : b * 4294967296 + a;
  const isActive = (i: number) => i >= count || Boolean(mask[i]);

  function midpoint(a: number, b: number): number {
    const key = pairKey(a, b);
    let idx = edges.get(key);
    if (idx === undefined) {
      idx = count + parents.length / 2;
      parents.push(a, b);
      edges.set(key, idx);
    }
    return idx;
  }

  for (let k = 0; k < triangles.length; k += 3) {
    const a = triangles[k];
    const b = triangles[k + 1];
    const c = triangles[k + 2];
    if (!mask[a] && !mask[b] && !mask[c]) {
      out[k] = a;
      out[k + 1] = b;
      out[k + 2] = c;
      continue;
    }
    let first = true;
    const emit = (i0: number, i1: number, i2: number) => {
      if (first) {
        out[k] = i0;
        out[k + 1] = i1;
        out[k + 2] = i2;
        first = false;
      } else {
        tail.push(i0, i1, i2);
      }
    };
    const split = (i0: number, i1: number, i2: number, depth: number) => {
      if (!depth) return emit(i0, i1, i2);
      const x = isActive(i0);
      const y = isActive(i1);
      const z = isActive(i2);
      if (x && y && z) {
        const d = midpoint(i0, i1);
        const e = midpoint(i1, i2);
        const f = midpoint(i2, i0);
        split(i0, d, f, depth - 1);
        split(d, i1, e, depth - 1);
        split(f, e, i2, depth - 1);
        split(d, e, f, depth - 1);
      } else if ((x && y) || (y && z) || (z && x)) {
        let p0 = i0;
        let p1 = i1;
        let p2 = i2;
        if (!x) {
          p0 = i1;
          p1 = i2;
          p2 = i0;
        } else if (!y) {
          p0 = i2;
          p1 = i0;
          p2 = i1;
        }
        const d = midpoint(p0, p1);
        split(p0, d, p2, depth - 1);
        split(d, p1, p2, depth - 1);
      } else {
        emit(i0, i1, i2);
      }
    };
    split(a, b, c, levels);
  }

  const totalVerts = count + parents.length / 2;
  const newPos = new Float32Array(totalVerts * 3);
  newPos.set(positions);
  for (let i = 0; i < parents.length; i += 2) {
    const a = parents[i] * 3;
    const b = parents[i + 1] * 3;
    const dst = (count + i / 2) * 3;
    newPos[dst] = 0.5 * (newPos[a] + newPos[b]);
    newPos[dst + 1] = 0.5 * (newPos[a + 1] + newPos[b + 1]);
    newPos[dst + 2] = 0.5 * (newPos[a + 2] + newPos[b + 2]);
  }

  const allTris = new Uint32Array(out.length + tail.length);
  allTris.set(out);
  allTris.set(tail, out.length);

  return {
    positions: newPos,
    triangles: allTris,
    parents: new Uint32Array(parents),
    baseVertexCount: count,
  };
}

/**
 * Solve 6x6 symmetric normal equations with partial pivoting and Tikhonov ridge
 * for the quadratic intercept h(0,0) = a[6] in tangent-plane MLS fairing.
 * Ported directly from Humanoit `src/head/fairing.js`.
 */
function solveQuadraticIntercept6x6(a: Float64Array): number {
  for (let i = 0; i < 6; i++) {
    const row = i * 7;
    a[row + i] += 1e-8;
    for (let k = 0; k < i; k++) {
      a[row + k] = a[7 * k + i];
    }
  }
  for (let k = 0; k < 6; k++) {
    let pivot = k;
    for (let i = k + 1; i < 6; i++) {
      if (Math.abs(a[i * 7 + k]) > Math.abs(a[pivot * 7 + k])) pivot = i;
    }
    if (pivot !== k) {
      for (let j = k; j < 7; j++) {
        const tmp = a[7 * k + j];
        a[7 * k + j] = a[7 * pivot + j];
        a[7 * pivot + j] = tmp;
      }
    }
    const diag = a[k * 7 + k];
    if (Math.abs(diag) < 1e-12) return 0;
    for (let i = k + 1; i < 6; i++) {
      const f = a[i * 7 + k] / diag;
      for (let j = k + 1; j < 7; j++) {
        a[i * 7 + j] -= f * a[k * 7 + j];
      }
    }
  }
  for (let k = 5; k >= 0; k--) {
    for (let j = k + 1; j < 6; j++) {
      a[k * 7 + 6] -= a[k * 7 + j] * a[j * 7 + 6];
    }
    a[k * 7 + 6] /= a[k * 7 + k];
  }
  return a[6];
}

/**
 * Moving Least Squares (MLS) Quadratic Tangent-Frame Fairing.
 * Smooths surface chatter WITHOUT the volume shrinkage of naive Laplacian averaging.
 * Ported from Humanoit `src/head/fairing.js`.
 */
export function applyMlsQuadraticFairing(
  positions: Float32Array,
  triangles: ArrayLike<number>,
  options: {
    sigmaMeters?: number;
    strength?: number;
    passes?: number;
    mask?: Float32Array;
  } = {}
): Float32Array {
  const sigma = options.sigmaMeters ?? 0.012;
  const strength = clampScalar(options.strength ?? 0.5, 0, 1);
  const passes = Math.max(1, Math.min(4, Math.round(options.passes ?? 1)));
  const mask = options.mask;
  const vCount = Math.floor(positions.length / 3);
  const cur = new Float32Array(positions);
  const next = new Float32Array(positions.length);
  const area = new Float64Array(vCount);
  const norms = new Float32Array(positions.length);
  const mat = new Float64Array(42);
  const basis = new Float64Array(6);

  const radius = 2.6 * sigma;
  const inv2Sig2 = 0.5 / (sigma * sigma);
  const cellSize = Math.max(0.002, radius);

  for (let pass = 0; pass < passes; pass++) {
    computeAreaWeightedNormals(cur, triangles, norms);
    area.fill(0);
    for (let f = 0; f < triangles.length; f += 3) {
      const i0 = triangles[f];
      const i1 = triangles[f + 1];
      const i2 = triangles[f + 2];
      const p0 = i0 * 3;
      const p1 = i1 * 3;
      const p2 = i2 * 3;
      const ux = cur[p1] - cur[p0];
      const uy = cur[p1 + 1] - cur[p0 + 1];
      const uz = cur[p1 + 2] - cur[p0 + 2];
      const vx = cur[p2] - cur[p0];
      const vy = cur[p2 + 1] - cur[p0 + 1];
      const vz = cur[p2 + 2] - cur[p0 + 2];
      const a = Math.hypot(
        uy * vz - uz * vy,
        uz * vx - ux * vz,
        ux * vy - uy * vx
      );
      area[i0] += a;
      area[i1] += a;
      area[i2] += a;
    }

    const buckets = new Map<string, number[]>();
    for (let v = 0; v < vCount; v++) {
      const k = v * 3;
      const key = `${Math.floor(cur[k] / cellSize)},${Math.floor(cur[k + 1] / cellSize)},${Math.floor(cur[k + 2] / cellSize)}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(v);
    }

    next.set(cur);
    const r2 = radius * radius;

    for (let v = 0; v < vCount; v++) {
      const m = mask ? mask[v] : 1;
      if (m <= 1e-4) continue;
      const k = v * 3;
      const px = cur[k];
      const py = cur[k + 1];
      const pz = cur[k + 2];
      const nx = norms[k];
      const ny = norms[k + 1];
      const nz = norms[k + 2];

      // Build orthonormal tangent frame (t1, t2, n)
      const refX = Math.abs(ny) < 0.9 ? 0 : 1;
      const refY = Math.abs(ny) < 0.9 ? 1 : 0;
      const refZ = 0;
      let t1x = refY * nz - refZ * ny;
      let t1y = refZ * nx - refX * nz;
      let t1z = refX * ny - refY * nx;
      const t1Inv = 1 / (Math.hypot(t1x, t1y, t1z) || 1);
      t1x *= t1Inv;
      t1y *= t1Inv;
      t1z *= t1Inv;
      const t2x = ny * t1z - nz * t1y;
      const t2y = nz * t1x - nx * t1z;
      const t2z = nx * t1y - ny * t1x;

      mat.fill(0);
      let count = 0;
      const cx = Math.floor(px / cellSize);
      const cy = Math.floor(py / cellSize);
      const cz = Math.floor(pz / cellSize);

      for (let dz = -1; dz <= 1; dz++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const list = buckets.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!list) continue;
            for (let li = 0; li < list.length; li++) {
              const q = list[li];
              const qk = q * 3;
              const rx = cur[qk] - px;
              const ry = cur[qk + 1] - py;
              const rz = cur[qk + 2] - pz;
              const d2 = rx * rx + ry * ry + rz * rz;
              if (d2 > r2) continue;
              // Reject opposite-facing sheet vertices
              const nd = nx * norms[qk] + ny * norms[qk + 1] + nz * norms[qk + 2];
              if (nd < 0.25) continue;

              const u = rx * t1x + ry * t1y + rz * t1z;
              const wCoord = rx * t2x + ry * t2y + rz * t2z;
              const h = rx * nx + ry * ny + rz * nz;
              const weight = Math.exp(-d2 * inv2Sig2) * (area[q] + 1e-8);

              basis[0] = 1;
              basis[1] = u;
              basis[2] = wCoord;
              basis[3] = u * u;
              basis[4] = u * wCoord;
              basis[5] = wCoord * wCoord;

              for (let r = 0; r < 6; r++) {
                const wr = weight * basis[r];
                const rowOff = r * 7;
                for (let c = r; c < 6; c++) {
                  mat[rowOff + c] += wr * basis[c];
                }
                mat[rowOff + 6] += wr * h;
              }
              count++;
            }
          }
        }
      }

      if (count >= 7) {
        const h0 = solveQuadraticIntercept6x6(mat);
        if (Number.isFinite(h0) && Math.abs(h0) < sigma * 0.75) {
          const shift = h0 * strength * m;
          next[k] = px + nx * shift;
          next[k + 1] = py + ny * shift;
          next[k + 2] = pz + nz * shift;
        }
      }
    }
    cur.set(next);
  }
  return cur;
}

/**
 * Broad-shape anime normal guide diffuser (9 passes over welded neighbors).
 * Ported from Humanoit `src/studio/anime-lighting.js` (`animeNormalPass`).
 * Produces additive normal delta keeping creases intact on the geometry while
 * giving smooth illustrated light planes across torso, limbs, and fabric.
 */
export function buildAnimeNormalGuidePass(
  vertexCount: number,
  topology: MeshTopology,
  regionWeights?: Float32Array
): (sourceNormals: Float32Array, outDelta: Float32Array) => void {
  const { offsets, neighbors } = topology;
  const ids: number[] = [];
  const weights: number[] = [];
  for (let v = 0; v < vertexCount; v++) {
    if (offsets[v] === offsets[v + 1]) continue;
    const w = regionWeights ? regionWeights[v] : 1;
    if (w <= 0) continue;
    ids.push(v);
    weights.push(w);
  }
  const bufA = new Float32Array(vertexCount * 3);
  const bufB = new Float32Array(vertexCount * 3);

  return (sourceNormals: Float32Array, outDelta: Float32Array) => {
    bufA.set(sourceNormals);
    bufB.set(sourceNormals);
    let inp = bufA;
    let out = bufB;
    for (let pass = 0; pass < 9; pass++) {
      for (let i = 0; i < ids.length; i++) {
        const v = ids[i];
        const start = offsets[v];
        const end = offsets[v + 1];
        const k = v * 3;
        let x = 0;
        let y = 0;
        let z = 0;
        for (let q = start; q < end; q++) {
          const j = neighbors[q] * 3;
          x += inp[j];
          y += inp[j + 1];
          z += inp[j + 2];
        }
        const avg = 0.76 / (end - start);
        out[k] = 0.24 * inp[k] + avg * x;
        out[k + 1] = 0.24 * inp[k + 1] + avg * y;
        out[k + 2] = 0.24 * inp[k + 2] + avg * z;
      }
      const tmp = inp;
      inp = out;
      out = tmp;
    }

    outDelta.fill(0);
    for (let i = 0; i < ids.length; i++) {
      const v = ids[i];
      const k = v * 3;
      const x = inp[k];
      const y = inp[k + 1];
      const z = inp[k + 2];
      const len = Math.hypot(x, y, z);
      const w = weights[i] * smoothRange(0.16, 0.45, len);
      const gain = w / Math.max(len, 0.001);
      outDelta[k] = x * gain - sourceNormals[k] * w;
      outDelta[k + 1] = y * gain - sourceNormals[k + 1] * w;
      outDelta[k + 2] = z * gain - sourceNormals[k + 2] * w;
    }
  };
}

/**
 * Camera-independent geodesic curvature hollowness pass (anime back/clavicle relief).
 * Ported from Humanoit `src/studio/anime-lighting.js` (`animeReliefPass`).
 */
export function buildGeodesicReliefPass(
  vertexCount: number,
  topology: MeshTopology
): (positions: Float32Array, normals: Float32Array, outRelief: Float32Array) => void {
  const { offsets, neighbors } = topology;
  const score = new Float32Array(vertexCount);

  return (positions: Float32Array, normals: Float32Array, outRelief: Float32Array) => {
    for (let v = 0; v < vertexCount; v++) {
      const start = offsets[v];
      const end = offsets[v + 1];
      if (start === end) {
        score[v] = 0;
        continue;
      }
      const k = v * 3;
      let sum = 0;
      for (let r = start; r < end; r++) {
        const j = neighbors[r] * 3;
        const dx = positions[j] - positions[k];
        const dy = positions[j + 1] - positions[k + 1];
        const dz = positions[j + 2] - positions[k + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 1e-10) continue;
        const bend =
          (normals[k] - normals[j]) * dx +
          (normals[k + 1] - normals[j + 1]) * dy +
          (normals[k + 2] - normals[j + 2]) * dz;
        sum += Math.min(0.48, Math.max(0, bend / Math.sqrt(d2) - 0.022));
      }
      score[v] = Math.min(0.55, (3.9 * sum) / Math.max(1, end - start));
    }

    for (let v = 0; v < vertexCount; v++) {
      const start = offsets[v];
      const end = offsets[v + 1];
      let val = score[v] * 2;
      for (let j = start; j < end; j++) val += score[neighbors[j]];
      outRelief[v] = val / (2 + (end - start));
    }
  };
}
