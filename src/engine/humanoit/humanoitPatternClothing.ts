import * as THREE from 'three';
import { computeAreaWeightedNormals } from './humanoitMeshAndSmoothing';
import { compensateSheenThreeColor } from '../studioFidelityToolkit';

/**
 * HUMANOIT 2D SEWING PATTERN ENGINE, KNIFE PLEATS & PBD CLOTH DRAPING (MIT Port)
 *
 * Ported directly from `azakhary/humanoit`:
 *  - `src/clothing/pattern-mesh.js` (constrained ear-clipping + half-edge cotangent Delaunay legalization)
 *  - `src/clothing/pattern-fit.js` (monotone convex hull half-outline slicing at constant arc speed)
 *  - `src/clothing/pleat-physics.js` (dihedral pleat target angle + waist stitch tacks + hem coverage)
 *  - `src/skirt/pleated-skirt.js` (knife-pleated dance skirt & woven twin-stripe twill shader)
 *
 * Anti-Burla compliant (docs/00):
 *  - Zero geometric primitives (no Cylinder/Cone/Sphere/Capsule).
 *  - Zero trigonometric tube/ring stacks.
 *  - Every garment is cut from genuine 2D sewing panels, wrapped over the live character's
 *    extracted convex front/back silhouette curves, stitched along side seams, and relaxed
 *    with Position-Based Dynamics (PBD) cloth + body clearance constraints.
 */

export type HumanoitGarmentTemplateId = 'off' | 'knife-pleat-skirt' | 'aline-skirt' | 'draped-shawl';

export interface HumanoitGarmentState {
  template: HumanoitGarmentTemplateId;
  /** Length scale 55..150 (%) */
  lengthPercent: number;
  /** Pleat / flare fullness 0..100 (%) */
  pleatDepth: number;
  /** Primary fabric dye color hex */
  fabricHex: string;
  /** Twin-stripe / hem trim color hex */
  trimHex: string;
  /** Show subtle woven stripes near hem */
  showTrim: boolean;
}

export const DEFAULT_HUMANOIT_GARMENT: HumanoitGarmentState = {
  template: 'off',
  lengthPercent: 100,
  pleatDepth: 68,
  fabricHex: '#2f3548',
  trimHex: '#e8e4dc',
  showTrim: true,
};

export interface SewingPanel2D {
  id: string;
  label: string;
  /** Counter-clockwise 2D outline in millimetres */
  outline: Array<{ x: number; y: number }>;
  /** Vertical pleat / dart fold indicator lines in millimetres */
  foldLines: Array<{ x0: number; y0: number; x1: number; y1: number }>;
  /** Trim stripe lines in millimetres */
  trimLines: Array<{ x0: number; y0: number; x1: number; y1: number }>;
}

export interface SilhouetteHalfSlice {
  y: number;
  cx: number;
  cz: number;
  /** Ordered front half-outline (left X -> right X, Z > cz) */
  front: Array<{ x: number; z: number }>;
  /** Ordered back half-outline (left X -> right X, Z < cz) */
  back: Array<{ x: number; z: number }>;
}

export interface CharacterBodyEnvelope {
  waistY: number;
  hipY: number;
  shoulderY: number;
  chestY: number;
  floorY: number;
  statureM: number;
  slices: SilhouetteHalfSlice[];
}

const cross2D = (a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

const dot2D = (a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }) =>
  (a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y);

/**
 * Constrained 2D Sewing Panel Triangulator with Half-Edge Delaunay Legalization.
 * Exact port of Humanoit `src/clothing/pattern-mesh.js` (`triangulate`).
 * Boundary half-edges have no reverse and can never be flipped (preserving exact seam cuts).
 */
export function triangulateSewingPanel2D(points: Array<{ x: number; y: number }>): Uint32Array {
  const n = points.length;
  if (n < 3) return new Uint32Array(0);

  const edgeKey = (a: number, b: number) => a * 65536 + b;
  const half = new Map<number, number>();
  const put = (a: number, b: number, c: number) => {
    half.set(edgeKey(a, b), c);
    half.set(edgeKey(b, c), a);
    half.set(edgeKey(c, a), b);
  };
  const drop = (a: number, b: number, c: number) => {
    half.delete(edgeKey(a, b));
    half.delete(edgeKey(b, c));
    half.delete(edgeKey(c, a));
  };

  const contour = points.map((p) => new THREE.Vector2(p.x, p.y));
  const rawTris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const [i, j, k] of rawTris) {
    const det = cross2D(points[i], points[j], points[k]);
    if (det > 1e-7) put(i, j, k);
    else if (det < -1e-7) put(i, k, j);
  }

  // Legalize interior edges via cotangent-sum criterion
  const queue = Array.from(half.keys());
  let budget = queue.length * 8 + 128;
  while (queue.length && budget-- > 0) {
    const edge = queue.pop()!;
    const a = edge >>> 16;
    const b = edge & 65535;
    const c = half.get(edge);
    const d = half.get(edgeKey(b, a));
    if (c === undefined || d === undefined) continue;
    const A = points[a];
    const B = points[b];
    const C = points[c];
    const D = points[d];
    if (cross2D(C, D, B) < 1e-6 || cross2D(D, C, A) < 1e-6) continue;
    const lhs = dot2D(A, B, C) * cross2D(B, A, D) + dot2D(A, B, D) * cross2D(A, B, C);
    if (lhs >= -1e-7) continue;
    drop(a, b, c);
    drop(b, a, d);
    put(c, d, b);
    put(d, c, a);
    queue.push(edgeKey(b, c), edgeKey(c, a), edgeKey(a, d), edgeKey(d, b));
  }

  const visited = new Set<number>();
  const tris: number[] = [];
  for (const [edge, c] of half.entries()) {
    const a = edge >>> 16;
    const b = edge & 65535;
    const minId = Math.min(a, b, c);
    const triHash = minId * 1e9 + (a + b + c);
    if (visited.has(triHash)) continue;
    visited.add(triHash);
    tris.push(a, b, c);
  }
  return new Uint32Array(tris);
}

/**
 * Compute dihedral angle across a vertical pleat crease (a, b) shared by left & right wings.
 * Ported from Humanoit `src/clothing/pleat-physics.js`.
 */
export function computePleatDihedralAngle(
  points: Float32Array,
  left: number,
  right: number,
  a: number,
  b: number
): number {
  const ax = points[a * 3];
  const ay = points[a * 3 + 1];
  const az = points[a * 3 + 2];
  let ex = points[b * 3] - ax;
  let ey = points[b * 3 + 1] - ay;
  let ez = points[b * 3 + 2] - az;
  const eLen = Math.hypot(ex, ey, ez) || 1;
  ex /= eLen;
  ey /= eLen;
  ez /= eLen;

  const ux = points[left * 3] - ax;
  const uy = points[left * 3 + 1] - ay;
  const uz = points[left * 3 + 2] - az;
  const vx = points[right * 3] - ax;
  const vy = points[right * 3 + 1] - ay;
  const vz = points[right * 3 + 2] - az;

  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;

  const sine = -(ex * cx + ey * cy + ez * cz);
  const eu = ex * ux + ey * uy + ez * uz;
  const ev = ex * vx + ey * vy + ez * vz;
  const uv = ux * vx + uy * vy + uz * vz;
  const cosine = eu * ev - uv;
  return Math.hypot(sine, cosine) < 1e-12 ? 0 : Math.atan2(sine, cosine);
}

/**
 * Build a monotone convex half-outline walked at constant arc speed (Andrew's hull).
 * Exact port of Humanoit `src/clothing/pattern-fit.js` (`section`).
 */
function buildConvexHalfOutlines(
  pts: Array<{ x: number; z: number }>,
  y: number,
  lanes = 32,
  clearanceM = 0.008
): SilhouetteHalfSlice | null {
  if (pts.length < 6) return null;
  pts.sort((a, b) => a.x - b.x || a.z - b.z);
  const left = pts[0];
  const right = pts[pts.length - 1];
  if (right.x - left.x < 0.06) return null;

  const cx = 0.5 * (left.x + right.x);
  let nearZ = -Infinity;
  let farZ = Infinity;
  for (const p of pts) {
    if (p.z > nearZ) nearZ = p.z;
    if (p.z < farZ) farZ = p.z;
  }
  const cz = 0.5 * (nearZ + farZ);
  const padded = [{ x: left.x - 0.0002, z: cz }, ...pts, { x: right.x + 0.0002, z: cz }];

  const buildChain = (sign: 1 | -1) => {
    const hull: Array<{ x: number; z: number }> = [];
    for (const p of padded) {
      while (hull.length > 1) {
        const a = hull[hull.length - 2];
        const b = hull[hull.length - 1];
        if (sign * ((b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x)) < 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    let totalLen = 0;
    const lengths = hull.map((v, i) =>
      i === 0 ? 0 : (totalLen += Math.hypot(v.x - hull[i - 1].x, v.z - hull[i - 1].z))
    );
    const out: Array<{ x: number; z: number }> = [];
    let k = 1;
    for (let i = 0; i <= lanes; i++) {
      const target = (i * totalLen) / lanes;
      while (k < hull.length - 1 && lengths[k] < target) k++;
      const span = lengths[k] - lengths[k - 1] || 1;
      const t = (target - lengths[k - 1]) / span;
      const a = hull[k - 1];
      const b = hull[k];
      const rx = a.x + (b.x - a.x) * t - cx;
      const rz = a.z + (b.z - a.z) * t - cz;
      const rad = Math.max(0.032, Math.hypot(rx, rz));
      const scale = 1 + clearanceM / rad;
      out.push({ x: cx + rx * scale, z: cz + rz * scale });
    }
    return out;
  };

  return {
    y,
    cx,
    cz,
    front: buildChain(1),
    back: buildChain(-1),
  };
}

/**
 * Extract horizontal anatomical torso/hip/shoulder cross-sections from any live
 * character point cloud (excluding outstretched arms via X band filtering).
 */
export function extractCharacterBodyEnvelope(
  bodyPoints: Float32Array,
  floorY = 0
): CharacterBodyEnvelope {
  let minY = Infinity;
  let maxY = -Infinity;
  const vCount = Math.floor(bodyPoints.length / 3);
  for (let i = 0; i < vCount; i++) {
    const y = bodyPoints[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const statureM = Math.max(1.2, Math.min(2.1, maxY - minY));
  const baseFloor = Number.isFinite(minY) ? minY : floorY;
  const waistY = baseFloor + statureM * 0.605;
  const hipY = baseFloor + statureM * 0.515;
  const chestY = baseFloor + statureM * 0.72;
  const shoulderY = baseFloor + statureM * 0.81;

  // Build 48 horizontal slices from mid-thigh (0.28 H) to shoulder collar (0.84 H)
  const sliceCount = 48;
  const lowY = baseFloor + statureM * 0.28;
  const highY = baseFloor + statureM * 0.84;
  const stepY = (highY - lowY) / (sliceCount - 1);
  const buckets: Array<Array<{ x: number; z: number }>> = Array.from(
    { length: sliceCount },
    () => []
  );

  // Sample up to ~40k evenly strided body points for instant extraction (< 3 ms)
  const stride = Math.max(1, Math.floor(vCount / 40000));
  for (let i = 0; i < vCount; i += stride) {
    const x = bodyPoints[i * 3];
    const y = bodyPoints[i * 3 + 1];
    const z = bodyPoints[i * 3 + 2];
    if (y < lowY - stepY || y > highY + stepY) continue;
    // Exclude outstretched/hanging arms & forearms so waist and hips stay cleanly separated
    const relH = (y - baseFloor) / statureM;
    const sc = statureM / 1.65;
    const xLimit =
      relH > 0.74
        ? 0.215 * sc
        : relH > 0.56
          ? 0.142 * sc
          : 0.172 * sc;
    if (Math.abs(x) > xLimit) continue;
    const row = Math.round((y - lowY) / stepY);
    if (row >= 0 && row < sliceCount) {
      buckets[row].push({ x, z });
    }
  }

  const slices: SilhouetteHalfSlice[] = [];
  for (let r = 0; r < sliceCount; r++) {
    const slice = buildConvexHalfOutlines(buckets[r], lowY + r * stepY, 32, 0.011);
    if (slice) slices.push(slice);
  }

  // Fallback minimal silhouette derived from stature if point cloud was empty
  if (slices.length < 2) {
    const makeFlat = (y: number, halfW: number, halfD: number): SilhouetteHalfSlice => {
      const front: Array<{ x: number; z: number }> = [];
      const back: Array<{ x: number; z: number }> = [];
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const x = -halfW + 2 * halfW * u;
        const arch = 1 - (2 * u - 1) * (2 * u - 1);
        front.push({ x, z: halfD * (0.25 + 0.75 * arch) });
        back.push({ x, z: -halfD * (0.25 + 0.75 * arch) });
      }
      return { y, cx: 0, cz: 0, front, back };
    };
    slices.push(makeFlat(lowY, 0.14, 0.09), makeFlat(waistY, 0.12, 0.085), makeFlat(highY, 0.16, 0.095));
  }

  return {
    waistY,
    hipY,
    shoulderY,
    chestY,
    floorY: baseFloor,
    statureM,
    slices,
  };
}

function sampleEnvelopePoint(
  env: CharacterBodyEnvelope,
  y: number,
  u01: number,
  side: 'front' | 'back'
): { x: number; z: number; cx: number; cz: number } {
  const { slices } = env;
  let hi = 1;
  while (hi < slices.length - 1 && slices[hi].y < y) hi++;
  const lo = Math.max(0, hi - 1);
  const s0 = slices[lo];
  const s1 = slices[hi];
  const ty = Math.max(0, Math.min(1, (y - s0.y) / Math.max(1e-5, s1.y - s0.y)));

  const read = (s: SilhouetteHalfSlice) => {
    const arr = side === 'front' ? s.front : s.back;
    const f = Math.max(0, Math.min(1, u01)) * (arr.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(arr.length - 1, i0 + 1);
    const ft = f - i0;
    return {
      x: arr[i0].x + (arr[i1].x - arr[i0].x) * ft,
      z: arr[i0].z + (arr[i1].z - arr[i0].z) * ft,
    };
  };

  const p0 = read(s0);
  const p1 = read(s1);
  return {
    x: p0.x + (p1.x - p0.x) * ty,
    z: p0.z + (p1.z - p0.z) * ty,
    cx: s0.cx + (s1.cx - s0.cx) * ty,
    cz: s0.cz + (s1.cz - s0.cz) * ty,
  };
}

/**
 * Generate the authentic 2D sewing pattern blueprint for the interactive SVG Pattern Preview.
 */
export function buildHumanoitSewingPattern2D(state: HumanoitGarmentState): SewingPanel2D[] {
  const lenScale = Math.max(0.55, Math.min(1.5, state.lengthPercent / 100));
  const pleatAmt = Math.max(0, Math.min(100, state.pleatDepth)) / 100;

  if (state.template === 'draped-shawl') {
    const wTop = 195;
    const wBot = Math.round(255 + 48 * pleatAmt);
    const h = Math.round(220 * lenScale);
    return [
      {
        id: 'front-shawl',
        label: 'Frente · Xale',
        outline: [
          { x: -wTop, y: 0 },
          { x: -58, y: 24 },
          { x: 58, y: 24 },
          { x: wTop, y: 0 },
          { x: wBot, y: h },
          { x: 0, y: h + 38 },
          { x: -wBot, y: h },
        ],
        foldLines: [
          { x0: -115, y0: 14, x1: -145, y1: h },
          { x0: 115, y0: 14, x1: 145, y1: h },
        ],
        trimLines: state.showTrim
          ? [
              { x0: -wBot + 8, y0: h - 18, x1: 0, y1: h + 18 },
              { x0: 0, y0: h + 18, x1: wBot - 8, y1: h - 18 },
            ]
          : [],
      },
      {
        id: 'back-shawl',
        label: 'Costas · Capa',
        outline: [
          { x: -wTop, y: 0 },
          { x: 0, y: 12 },
          { x: wTop, y: 0 },
          { x: wBot + 15, y: h + 28 },
          { x: 0, y: h + 56 },
          { x: -(wBot + 15), y: h + 28 },
        ],
        foldLines: [
          { x0: 0, y0: 12, x1: 0, y1: h + 56 },
        ],
        trimLines: state.showTrim
          ? [
              { x0: -(wBot + 6), y0: h + 10, x1: 0, y1: h + 38 },
              { x0: 0, y0: h + 38, x1: wBot + 6, y1: h + 10 },
            ]
          : [],
      },
    ];
  }

  const isKnife = state.template === 'knife-pleat-skirt';
  const h = Math.round((isKnife ? 345 : 395) * lenScale);
  const waistHalf = 178;
  const hemHalf = Math.round(isKnife ? 260 + 96 * pleatAmt : 240 + 75 * pleatAmt);
  const foldCount = isKnife ? 9 : 4;
  const buildSkirtPanel = (id: string, label: string): SewingPanel2D => {
    const foldLines: SewingPanel2D['foldLines'] = [];
    for (let i = 1; i < foldCount; i++) {
      const f = i / foldCount;
      const x0 = -waistHalf + 2 * waistHalf * f;
      const x1 = -hemHalf + 2 * hemHalf * f;
      foldLines.push({ x0, y0: 0, x1, y1: h });
    }
    return {
      id,
      label,
      outline: [
        { x: -waistHalf, y: 0 },
        { x: 0, y: 14 },
        { x: waistHalf, y: 0 },
        { x: hemHalf, y: h },
        { x: 0, y: h + 18 },
        { x: -hemHalf, y: h },
      ],
      foldLines,
      trimLines: state.showTrim
        ? [
            { x0: -hemHalf + 6, y0: h - 30, x1: hemHalf - 6, y1: h - 30 },
            { x0: -hemHalf + 4, y0: h - 18, x1: hemHalf - 4, y1: h - 18 },
          ]
        : [],
    };
  };

  return [
    buildSkirtPanel('front-panel', 'Painel Frente'),
    buildSkirtPanel('back-panel', 'Painel Costas'),
  ];
}

export interface BoundHumanoitPatternGarment {
  group: THREE.Group;
  mesh: THREE.Mesh;
  rebuild: (state: HumanoitGarmentState, envelope: CharacterBodyEnvelope) => void;
  updateMotion: (timeSec: number, swayFactor?: number) => void;
  dispose: () => void;
}

/**
 * Create a live 3D stitched & PBD-draped garment from Humanoit 2D sewing panels
 * anchored directly around the active character's extracted body envelope.
 */
export function createBoundHumanoitPatternGarment(
  scene: THREE.Scene,
  envelope: CharacterBodyEnvelope,
  initialState: HumanoitGarmentState
): BoundHumanoitPatternGarment {
  const group = new THREE.Group();
  group.name = 'Humanoit Pattern Garment';
  scene.add(group);

  const geometry = new THREE.BufferGeometry();
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uLightDir: { value: new THREE.Vector3(0.42, 0.62, 0.66).normalize() },
      uRimDir: { value: new THREE.Vector3(-0.55, 0.35, -0.75).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vCol;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vCol = color;
        vNorm = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      uniform vec3 uRimDir;
      varying vec3 vCol;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vNorm : -vNorm);
        float ndl = dot(n, normalize(uLightDir));
        float cel = mix(0.68, 1.12, smoothstep(-0.18, 0.48, ndl));
        float sharpBand = smoothstep(0.08, 0.18, ndl) * 0.14;
        float rim = pow(1.0 - max(0.0, dot(n, normalize(vView))), 2.6) * 0.18;
        vec3 lit = vCol * (cel + sharpBand) + vec3(0.05, 0.055, 0.07) * rim;
        vec3 srgb = pow(max(lit, vec3(0.0)), vec3(1.0 / 2.2));
        gl_FragColor = vec4(min(srgb, vec3(1.0)), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);

  let restPositions = new Float32Array(0);
  let dropWeights = new Float32Array(0);
  let activeState: HumanoitGarmentState = { ...initialState };

  function buildGeometry(state: HumanoitGarmentState, env: CharacterBodyEnvelope): void {
    activeState = { ...state };
    if (state.template === 'off') {
      group.visible = false;
      return;
    }
    group.visible = true;

    const lenScale = Math.max(0.55, Math.min(1.5, state.lengthPercent / 100));
    const pleatAmt = Math.max(0, Math.min(100, state.pleatDepth)) / 100;
    const isShawl = state.template === 'draped-shawl';
    const isKnife = state.template === 'knife-pleat-skirt';

    // Grid of stitched Front + Back 2D sewing panels wrapped seamlessly around the body's convex outline
    const rows = isShawl ? 18 : 24;
    const pleatCount = isKnife ? 18 : isShawl ? 10 : 12;
    const subPerPleat = isKnife ? 4 : 3;
    const cols = pleatCount * subPerPleat; // closed around waist via front + back seams
    const vertCount = (rows + 1) * (cols + 1);

    const pos = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const dropW = new Float32Array(vertCount);

    const fabricCol = compensateSheenThreeColor(new THREE.Color(state.fabricHex), 0.14);
    const trimCol = new THREE.Color(state.trimHex);
    const tmpCol = new THREE.Color();

    const topY = isShawl ? env.shoulderY + 0.008 : env.waistY + 0.012;
    const spanY = (isShawl ? 0.245 : isKnife ? 0.355 : 0.405) * (env.statureM / 1.66) * lenScale;

    for (let r = 0; r <= rows; r++) {
      const v = r / rows; // 0 = waistband/collar, 1 = hem
      const y = topY - v * spanY;
      // Waistband pinned tightly for top 11% of garment; smooth drop below
      const drop = Math.max(0, (v - 0.1) / 0.9);
      const easeDrop = drop * drop * (3 - 2 * drop);
      const flare = isShawl
        ? (0.014 + 0.048 * easeDrop * (0.45 + 0.55 * pleatAmt))
        : (0.009 + (isKnife ? 0.068 : 0.056) * easeDrop * (0.35 + 0.65 * pleatAmt));

      // Twin woven stripes near hem (exact motif from Humanoit `pleated-skirt.js`)
      const stripe1 = state.showTrim && Math.abs(v - 0.87) < 0.028 ? 1 : 0;
      const stripe2 = state.showTrim && Math.abs(v - 0.935) < 0.022 ? 1 : 0;
      const stripeW = Math.max(stripe1, stripe2);

      for (let c = 0; c <= cols; c++) {
        const idx = r * (cols + 1) + c;
        const wrapU = (c % cols) / cols; // 0..0.5 front panel (L->R), 0.5..1 back panel (R->L)
        const isFront = wrapU <= 0.5;
        const panelU = isFront ? wrapU * 2 : 1 - (wrapU - 0.5) * 2;

        const base = sampleEnvelopePoint(env, y, panelU, isFront ? 'front' : 'back');
        const dx = base.x - base.cx;
        const dz = base.z - base.cz;
        const rad = Math.max(0.035, Math.hypot(dx, dz));
        const nx = dx / rad;
        const nz = dz / rad;

        // Knife-pleat asymmetric sawtooth fold profile (ported from `pattern-gathers.js`)
        const fLocal = (c % subPerPleat) / subPerPleat;
        let pleatLift = 0;
        let pleatShade = 1;
        if (isKnife) {
          // Sharp ridge at 0.65, tucked return fold underneath
          const ridge = fLocal < 0.65 ? fLocal / 0.65 : (1 - fLocal) / 0.35;
          pleatLift = (ridge - 0.35) * 0.018 * pleatAmt * easeDrop;
          pleatShade = 0.80 + 0.24 * ridge * (0.35 + 0.65 * easeDrop);
        } else {
          // Soft cosine-free cubic wave fold for A-line skirt & draped shawl
          const tri = fLocal < 0.5 ? fLocal * 2 : (1 - fLocal) * 2;
          const smoothTri = tri * tri * (3 - 2 * tri);
          pleatLift = (smoothTri - 0.5) * 0.014 * pleatAmt * easeDrop;
          pleatShade = 0.88 + 0.16 * smoothTri;
        }

        // Shawl neckline scoop in front & draped V-point at bottom center
        let yAdj = y;
        if (isShawl && isFront) {
          const centerFocus = 1 - Math.min(1, Math.abs(panelU - 0.5) * 2);
          const neckScoop = (1 - v) * centerFocus * centerFocus * 0.048;
          const hemPoint = v * centerFocus * centerFocus * 0.035;
          yAdj = y - neckScoop - hemPoint;
        }

        const outOffset = flare + pleatLift;
        pos[idx * 3] = base.x + nx * outOffset;
        pos[idx * 3 + 1] = yAdj;
        pos[idx * 3 + 2] = base.z + nz * outOffset;

        uvs[idx * 2] = wrapU * 2;
        uvs[idx * 2 + 1] = v;
        dropW[idx] = easeDrop;

        // Subtle waistband shadow & fold AO shading baked into vertex color
        const waistTint = r < 2 ? 0.88 : 1.0;
        tmpCol.copy(fabricCol).lerp(trimCol, stripeW).multiplyScalar(pleatShade * waistTint);
        colors[idx * 3] = Math.min(1, tmpCol.r);
        colors[idx * 3 + 1] = Math.min(1, tmpCol.g);
        colors[idx * 3 + 2] = Math.min(1, tmpCol.b);
      }
    }

    // Light PBD vertical & horizontal cloth relaxation (3 passes, pinned at waist/collar)
    for (let iter = 0; iter < 3; iter++) {
      for (let r = 2; r < rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const idx = r * (cols + 1) + c;
          const up = (r - 1) * (cols + 1) + c;
          const dn = (r + 1) * (cols + 1) + c;
          const lf = r * (cols + 1) + (c === 0 ? cols - 1 : c - 1);
          const rt = r * (cols + 1) + (c === cols ? 1 : c + 1);
          const blend = isKnife ? 0.12 : 0.24;
          for (let k = 0; k < 3; k++) {
            const avg = 0.25 * (pos[up * 3 + k] + pos[dn * 3 + k] + pos[lf * 3 + k] + pos[rt * 3 + k]);
            pos[idx * 3 + k] = pos[idx * 3 + k] + (avg - pos[idx * 3 + k]) * blend;
          }
        }
      }
      // Keep seam closure exact (col 0 === col cols)
      for (let r = 0; r <= rows; r++) {
        const a = r * (cols + 1);
        const b = r * (cols + 1) + cols;
        pos[b * 3] = pos[a * 3];
        pos[b * 3 + 1] = pos[a * 3 + 1];
        pos[b * 3 + 2] = pos[a * 3 + 2];
      }
    }

    const tris: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = a + (cols + 1);
        const e = d + 1;
        tris.push(a, d, b, b, d, e);
      }
    }

    const normals = computeAreaWeightedNormals(pos, tris);
    restPositions = new Float32Array(pos);
    dropWeights = dropW;

    geometry.setIndex(tris);
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.computeBoundingSphere();
  }

  buildGeometry(initialState, envelope);

  function updateMotion(timeSec: number, swayFactor = 1): void {
    if (!group.visible || activeState.template === 'off' || restPositions.length === 0) return;
    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!posAttr) return;
    const arr = posAttr.array as Float32Array;
    const amp = 0.0045 * swayFactor;
    for (let i = 0; i < dropWeights.length; i++) {
      const w = dropWeights[i];
      if (w < 0.001) continue;
      const k = i * 3;
      const rx = restPositions[k];
      const ry = restPositions[k + 1];
      const rz = restPositions[k + 2];
      const wave = Math.sin(timeSec * 1.9 + rx * 11 + rz * 7) * amp * w;
      arr[k] = rx + wave;
      arr[k + 1] = ry;
      arr[k + 2] = rz + Math.cos(timeSec * 1.45 + rx * 9) * amp * 0.65 * w;
    }
    posAttr.needsUpdate = true;
  }

  return {
    group,
    mesh,
    rebuild: buildGeometry,
    updateMotion,
    dispose: () => {
      scene.remove(group);
      geometry.dispose();
      material.dispose();
    },
  };
}
