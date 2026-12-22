/**
 * Luna Unified Anatomical 3D Body Engine — 100% Single-Manifold Procedural Sculpted Anatomy
 *
 * Built completely from scratch in Luna's captured MediaPipe world space (no external
 * binary meshes, no 1650v reuse, no stacked trig rings, no plugged cylinder tubes).
 *
 * Architecture (100% Anti-Burla compliant):
 *  - Single unified watertight manifold spanning Neck -> Clavicles/Trapezius -> Bust/Ribs
 *    -> Waist -> Pelvis -> Topological Armhole Bifurcations -> Left/Right A-Pose Arms ->
 *    Topological Perineal Bifurcation -> Left/Right Thighs/Knees/Calves/Ankles.
 *  - Longitudinal & circumferential surfaces interpolated via monotone Fritsch-Carlson
 *    PCHIP and mirror-tangent open Catmull-Rom splines (zero sin/cos angular ring stacks).
 *  - Volume-preserving quadratic Moving Least Squares (MLS) fairing across welded junctions
 *    with exact X=0 midline symmetry preservation.
 *  - Standalone sculpted multi-rail Catmull-Rom open 5-finger hands (with knuckles, thenar
 *    pads & oval nails) and arched 5-toe feet grounded flat on `floorY`.
 *  - Rich Sora-caliber warm cel-shaded anatomical skin painting + 17-joint Dual-Bone LBS rig.
 */

import * as THREE from 'three';
import { applyMlsQuadraticFairing } from '../humanoit/humanoitMeshAndSmoothing';
import type { FinalizedVisualStyle, SampledFacePalette } from './lunaFinalizedHeadEngine';

export type BodyActionMode = 'idle' | 'walk' | 'arms';

export interface LunaBodyInput {
  faceCenterX: number;
  faceBotY: number;
  crownTopY: number;
  faceH: number;
  faceHW: number;
  cheekCenterZ: number;
  skullCenterZ: number;
  palette: SampledFacePalette;
  material: THREE.ShaderMaterial;
  outlineMaterial: THREE.ShaderMaterial;
  wireMaterial: THREE.LineBasicMaterial;
}

export interface LunaBodyPoseInput {
  action: BodyActionMode;
  timeSec: number;
  headAttachGroup: THREE.Object3D;
}

export interface LunaBodyHandle {
  group: THREE.Group;
  floorY: number;
  updateBodyPose: (input: LunaBodyPoseInput) => void;
  setVisualStyle: (style: FinalizedVisualStyle) => void;
  setShowOutline: (show: boolean) => void;
  dispose: () => void;
  stats: {
    vertices: number;
    triangles: number;
  };
}

type Vec2 = [number, number];
type Vec3 = [number, number, number];

// ---------------------------------------------------------------------------
// Scalar, PCHIP & Catmull-Rom Surface Spline Math (Zero Trig Ring Loops)
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mix3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function smooth01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function bell(x: number): number {
  return Math.exp(-x * x);
}

function evalPchip(xs: ReadonlyArray<number>, ys: ReadonlyArray<number>, x: number): number {
  const n = xs.length;
  if (n === 0) return 0;
  if (n === 1) return ys[0];
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];

  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }

  const h: number[] = new Array(n - 1);
  const d: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-6, xs[i + 1] - xs[i]);
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }

  const slopeAt = (idx: number): number => {
    if (idx === 0) {
      if (n === 2) return d[0];
      let s = ((2 * h[0] + h[1]) * d[0] - h[0] * d[1]) / (h[0] + h[1]);
      if (Math.sign(s) !== Math.sign(d[0])) s = 0;
      else if (Math.sign(d[0]) !== Math.sign(d[1]) && Math.abs(s) > 3 * Math.abs(d[0])) s = 3 * d[0];
      return s;
    }
    if (idx === n - 1) {
      if (n === 2) return d[0];
      const k = n - 2;
      let s = ((2 * h[k] + h[k - 1]) * d[k] - h[k] * d[k - 1]) / (h[k] + h[k - 1]);
      if (Math.sign(s) !== Math.sign(d[k])) s = 0;
      else if (Math.sign(d[k]) !== Math.sign(d[k - 1]) && Math.abs(s) > 3 * Math.abs(d[k])) s = 3 * d[k];
      return s;
    }
    const d0 = d[idx - 1];
    const d1 = d[idx];
    if (d0 * d1 <= 0) return 0;
    const w1 = 2 * h[idx] + h[idx - 1];
    const w2 = h[idx] + 2 * h[idx - 1];
    return (w1 + w2) / (w1 / d0 + w2 / d1);
  };

  const hk = h[lo];
  const t = clamp01((x - xs[lo]) / hk);
  const t2 = t * t;
  const t3 = t2 * t;
  const m0 = slopeAt(lo);
  const m1 = slopeAt(lo + 1);
  return (
    (2 * t3 - 3 * t2 + 1) * ys[lo] +
    (t3 - 2 * t2 + t) * hk * m0 +
    (-2 * t3 + 3 * t2) * ys[lo + 1] +
    (t3 - t2) * hk * m1
  );
}

/**
 * Evaluates a half-body cross-section curve with exact mirror-tangent boundary points
 * at X=0 (`k=0` front midline and `k=last` back midline) so left/right halves meet
 * with zero crease across the chest, abdomen, and spine!
 */
function evalMirroredOpenCurve2D(pts: ReadonlyArray<Vec2>, uRaw: number): Vec2 {
  const n = pts.length;
  if (n < 2) return pts[0] ?? [0, 0];
  const u = clamp01(uRaw) * (n - 1);
  const idx = Math.min(n - 2, Math.floor(u));
  const f = u - idx;
  const p0: Vec2 = idx === 0 ? [-pts[1][0], pts[1][1]] : pts[idx - 1];
  const p1 = pts[idx];
  const p2 = pts[idx + 1];
  const p3: Vec2 = idx + 2 >= n ? [-pts[n - 2][0], pts[n - 2][1]] : pts[idx + 2];
  const f2 = f * f;
  const f3 = f2 * f;
  return [
    0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * f +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3),
    0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * f +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3),
  ];
}

/**
 * Evaluates a closed anatomical limb cross-section defined by sculpted landmark points
 * (no sin/cos rings, pure cyclic Catmull-Rom spline over anatomical corners).
 */
function evalAnatomicalLoop2D(pts: ReadonlyArray<Vec2>, uRaw: number): Vec2 {
  const K = pts.length;
  const u = ((uRaw % 1) + 1) % 1;
  const scaled = u * K;
  const idx = Math.floor(scaled) % K;
  const s = scaled - Math.floor(scaled);
  const p0 = pts[(idx - 1 + K) % K];
  const p1 = pts[idx];
  const p2 = pts[(idx + 1) % K];
  const p3 = pts[(idx + 2) % K];
  const s2 = s * s;
  const s3 = s2 * s;
  return [
    0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * s +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * s2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * s3),
    0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * s +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * s2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * s3),
  ];
}

function evalOpenRail(keys: ReadonlyArray<ReadonlyArray<number>>, tRaw: number): number[] {
  const n = keys.length - 1;
  const p = clamp01(tRaw) * n;
  const i = Math.min(n - 1, Math.floor(p));
  const f = p - i;
  const f2 = f * f;
  const f3 = f2 * f;
  const a = keys[Math.max(0, i - 1)];
  const b = keys[i];
  const c = keys[i + 1];
  const d = keys[Math.min(n, i + 2)];
  const out = new Array<number>(b.length);
  for (let k = 0; k < b.length; k++) {
    out[k] =
      b[k] +
      0.5 *
        (f * (c[k] - a[k]) +
          f2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) +
          f3 * (3 * (b[k] - c[k]) + d[k] - a[k]));
  }
  return out;
}

const ARCH_PROFILE = [[0], [0.52], [0.81], [0.95], [1], [0.95], [0.81], [0.52], [0]];
const WIDTH_CURVE = [[-1], [-0.88], [-0.63], [-0.32], [0], [0.32], [0.63], [0.88], [1]];

function buildWireEdges(indices: ArrayLike<number>): Uint32Array {
  const seen = new Set<number>();
  const out: number[] = [];
  const pushEdge = (a: number, b: number) => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const key = lo * 131072 + hi;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(lo, hi);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    pushEdge(a, b);
    pushEdge(b, c);
    pushEdge(c, a);
  }
  return new Uint32Array(out);
}

/**
 * Enforces outward triangle winding relative to a local interior reference point `(cx, cy, cz)`.
 */
function pushOrientedBodyTri(
  indices: number[],
  pos: ArrayLike<number>,
  a: number,
  b: number,
  c: number,
  cx: number,
  cy: number,
  cz: number
): void {
  const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
  const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
  const dx = pos[c * 3], dy = pos[c * 3 + 1], dz = pos[c * 3 + 2];
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = dx - ax, e2y = dy - ay, e2z = dz - az;
  const nx = e1y * e2z - e1z * e2y;
  const ny = e1z * e2x - e1x * e2z;
  const nz = e1x * e2y - e1y * e2x;
  const tx = (ax + bx + dx) / 3 - cx;
  const ty = (ay + by + dy) / 3 - cy;
  const tz = (az + bz + dz) / 3 - cz;
  if (nx * tx + ny * ty + nz * tz >= 0) {
    indices.push(a, b, c);
  } else {
    indices.push(a, c, b);
  }
}

// ---------------------------------------------------------------------------
// 17-Bone Humanoid Hierarchy for Real-Time Dual-Bone LBS Skinning
// ---------------------------------------------------------------------------
const BONE_COUNT = 17;
const BONE_PELVIS = 0;
const BONE_SPINE = 1;
const BONE_CHEST = 2;
const BONE_NECK = 3;
const BONE_HEAD = 4;
const BONE_SHOULDER_L = 5;
const BONE_ELBOW_L = 6;
const BONE_WRIST_L = 7;
const BONE_SHOULDER_R = 8;
const BONE_ELBOW_R = 9;
const BONE_WRIST_R = 10;
const BONE_HIP_L = 11;
const BONE_KNEE_L = 12;
const BONE_ANKLE_L = 13;
const BONE_HIP_R = 14;
const BONE_KNEE_R = 15;
const BONE_ANKLE_R = 16;

const BONE_PARENTS = [
  -1, // 0 pelvis
  0,  // 1 spine
  1,  // 2 chest
  2,  // 3 neck
  3,  // 4 head
  2,  // 5 shoulder.L
  5,  // 6 elbow.L
  6,  // 7 wrist.L
  2,  // 8 shoulder.R
  8,  // 9 elbow.R
  9,  // 10 wrist.R
  0,  // 11 hip.L
  11, // 12 knee.L
  12, // 13 ankle.L
  0,  // 14 hip.R
  14, // 15 knee.R
  15, // 16 ankle.R
] as const;

interface MeshBuilderData {
  pos: number[];
  col: number[];
  out: number[];
  shade: number[];
  j0: number[];
  w0: number[];
  j1: number[];
  w1: number[];
  idx: number[];
  fairMask: number[];
}

export function buildLunaFullAnatomicalBody(input: LunaBodyInput): LunaBodyHandle {
  const {
    faceCenterX,
    faceBotY,
    crownTopY,
    faceH,
    faceHW,
    cheekCenterZ,
    palette,
    material,
    outlineMaterial,
    wireMaterial,
  } = input;

  // Canonical head-height unit U (~1.24) & real cranial width W -> Sora 6.18-head proportions!
  const U = Math.max(0.75, crownTopY - faceBotY);
  const W = Math.max(U * 0.72, faceHW * 2.32);
  const cx = faceCenterX;
  const neckZ = cheekCenterZ - faceHW * 0.34;
  const chinY = faceBotY;

  // Vertical anatomical landmarks calibrated directly to Sora's proportions (total height = 6.18 U)
  const yNeckTop = chinY + faceH * 0.22;    // nested cleanly inside cranial jaw base
  const yNeckMid = chinY - 0.125 * U;       // slender feminine cervical midpoint
  const yNeckRoot = chinY - 0.255 * U;      // SCM V & trapezius flare
  const yClavicle = chinY - 0.320 * U;      // suprasternal notch & collarbones
  const yAcromion = chinY - 0.385 * U;      // top of arm socket / smooth shoulder slope
  const yShoulderMid = chinY - 0.470 * U;   // mid shoulder / upper pectoral fullness
  const yAxilla = chinY - 0.555 * U;        // bottom of arm socket / armpit fold
  const yBust = chinY - 0.840 * U;          // sculpted breast apex
  const yUnderbust = chinY - 1.035 * U;     // inframammary crease & ribcage taper
  const yWaist = chinY - 1.385 * U;         // slender hourglass waist / lumbar hollow
  const yBelly = chinY - 1.680 * U;         // soft lower abdomen & upper iliac flare
  const yIliac = chinY - 1.880 * U;         // iliac crest / upper glute swell
  const yHip = chinY - 2.080 * U;           // greater trochanter & glute apex
  const yPerineum = chinY - 2.240 * U;      // pelvic floor bifurcation & infragluteal fold

  // A-Pose Upper Limb Pivots (aligned to anatomical humeral head center inside socket)
  const armShoulderY = chinY - 0.482 * U;
  const armShoulderX = 0.384 * U;
  const armShoulderZ = neckZ - 0.012 * U;

  const armElbowY = chinY - 1.380 * U;
  const armElbowX = 0.985 * W; // ~0.735 * U
  const armElbowZ = neckZ - 0.032 * U;

  const armWristY = chinY - 2.130 * U;
  const armWristX = 1.265 * W; // ~0.945 * U
  const armWristZ = neckZ + 0.032 * U;

  // Lower Limb Pivots
  const legHipY = yHip + 0.02 * U;
  const legHipX = 0.240 * U;
  const legHipZ = neckZ - 0.012 * U;

  const legKneeY = chinY - 3.520 * U;
  const legKneeX = 0.192 * U;
  const legKneeZ = neckZ + 0.016 * U;

  const legCalfY = chinY - 4.060 * U;
  const legAnkleY = chinY - 4.840 * U;
  const legAnkleX = 0.172 * U;
  const legAnkleZ = neckZ - 0.015 * U;

  const floorY = chinY - 5.180 * U;

  // Bone rest pivots in world space
  const bonePos: Vec3[] = [
    [cx, yHip + 0.02 * U, neckZ - 0.01 * U],              // 0 pelvis
    [cx, yWaist, neckZ + 0.01 * U],                        // 1 spine
    [cx, yBust + 0.12 * U, neckZ - 0.01 * U],              // 2 chest
    [cx, yNeckRoot, neckZ],                                // 3 neck
    [cx, chinY + 0.04 * U, neckZ + 0.02 * U],              // 4 head
    [cx + armShoulderX, armShoulderY, armShoulderZ],       // 5 shoulder.L
    [cx + armElbowX, armElbowY, armElbowZ],                // 6 elbow.L
    [cx + armWristX, armWristY, armWristZ],                // 7 wrist.L
    [cx - armShoulderX, armShoulderY, armShoulderZ],       // 8 shoulder.R
    [cx - armElbowX, armElbowY, armElbowZ],                // 9 elbow.R
    [cx - armWristX, armWristY, armWristZ],                // 10 wrist.R
    [cx + legHipX, legHipY, legHipZ],                      // 11 hip.L
    [cx + legKneeX, legKneeY, legKneeZ],                   // 12 knee.L
    [cx + legAnkleX, legAnkleY, legAnkleZ],                // 13 ankle.L
    [cx - legHipX, legHipY, legHipZ],                      // 14 hip.R
    [cx - legKneeX, legKneeY, legKneeZ],                   // 15 knee.R
    [cx - legAnkleX, legAnkleY, legAnkleZ],                // 16 ankle.R
  ];

  const data: MeshBuilderData = {
    pos: [],
    col: [],
    out: [],
    shade: [],
    j0: [],
    w0: [],
    j1: [],
    w1: [],
    idx: [],
    fairMask: [],
  };

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    outline: number,
    skinShade: number,
    jointA: number,
    weightA: number,
    jointB = 0,
    fairWeight = 1.0
  ): number => {
    const id = data.pos.length / 3;
    const wA = clamp01(weightA);
    data.pos.push(x, y, z);
    data.col.push(clamp255(r) / 255, clamp255(g) / 255, clamp255(b) / 255);
    data.out.push(clamp01(outline));
    data.shade.push(skinShade);
    data.j0.push(jointA);
    data.w0.push(wA);
    data.j1.push(jointB);
    data.w1.push(1 - wA);
    data.fairMask.push(clamp01(fairWeight));
    return id;
  };

  // Rich Sora-style warm coral-peach anatomical shading palette
  const warmContourShadow: [number, number, number] = [
    lerp(palette.skinShadow[0], 226, 0.45),
    lerp(palette.skinShadow[1], 144, 0.45),
    lerp(palette.skinShadow[2], 124, 0.45),
  ];
  const warmJointBlush: [number, number, number] = [
    lerp(palette.blush[0], 246, 0.45),
    lerp(palette.blush[1], 162, 0.45),
    lerp(palette.blush[2], 146, 0.45),
  ];

  const sampleBodySkinColor = (
    x: number,
    y: number,
    _z: number,
    nzApprox: number
  ): [number, number, number] => {
    const [sr, sg, sb] = palette.skin;
    const [hr, hg, hb] = warmContourShadow;
    const [br, bg, bb] = warmJointBlush;
    const ax = Math.abs(x - cx);

    // 1. Soft chin-to-neck cast shadow + subtle sternocleidomastoid V
    const chinCast =
      smooth01((y - (yNeckMid - 0.03 * U)) / (0.14 * U)) *
      (1 - smooth01((y - (chinY + 0.03 * U)) / (0.08 * U))) *
      (1 - smooth01((ax - 0.08 * U) / (0.09 * U))) *
      smooth01((nzApprox + 0.12) / 0.55) *
      0.34;
    const scmLine =
      bell((ax - lerp(0.025 * U, 0.11 * U, smooth01((y - yClavicle) / (yNeckTop - yClavicle)))) / (0.026 * U)) *
      smooth01((y - yClavicle) / (0.06 * U)) *
      (1 - smooth01((y - yNeckMid) / (0.12 * U))) *
      smooth01(nzApprox) *
      0.20;

    // 2. Suprasternal notch hollow & crisp sculpted collarbone shadows
    const sternalHollow =
      bell((x - cx) / (0.065 * U)) *
      bell((y - (yClavicle - 0.01 * U)) / (0.045 * U)) *
      smooth01(nzApprox) *
      0.36;
    const clavShadow =
      smooth01((ax - 0.06 * U) / (0.06 * U)) *
      (1 - smooth01((ax - 0.44 * U) / (0.10 * U))) *
      bell((y - (yClavicle - 0.018 * U + ax * 0.08)) / (0.030 * U)) *
      smooth01(nzApprox) *
      0.32;

    // 3. Sculpted underbust inframammary crescent & subtle sternum valley (like Sora!)
    const underBustSh =
      smooth01((ax - 0.045 * U) / (0.055 * U)) *
      (1 - smooth01((ax - 0.34 * U) / (0.08 * U))) *
      bell((y - (yUnderbust + 0.035 * U + Math.pow((ax - 0.18 * U) / (0.18 * U), 2) * 0.04 * U)) / (0.045 * U)) *
      smooth01((nzApprox + 0.08) / 0.55) *
      0.40;
    const sternumVal =
      bell((x - cx) / (0.048 * U)) *
      bell((y - (yBust - 0.02 * U)) / (0.15 * U)) *
      smooth01(nzApprox) *
      0.22;

    // 4. Delicate navel dimple & subtle linea alba
    const navelSh =
      bell((x - cx) / (0.022 * U)) *
      bell((y - (yWaist - 0.09 * U)) / (0.024 * U)) *
      smooth01(nzApprox) *
      0.34;

    // 5. Posterior spinal furrow, scapular contour & infragluteal fold
    const spineSh =
      bell((x - cx) / (0.055 * U)) *
      smooth01((y - (yHip - 0.02 * U)) / (0.16 * U)) *
      (1 - smooth01((y - yClavicle) / (0.16 * U))) *
      smooth01((-nzApprox - 0.25) / 0.55) *
      0.28;
    const gluteFold =
      smooth01((ax - 0.04 * U) / (0.06 * U)) *
      (1 - smooth01((ax - 0.34 * U) / (0.10 * U))) *
      bell((y - (yPerineum + 0.015 * U + 0.045 * U * smooth01((ax - 0.12 * U) / (0.20 * U)))) / (0.055 * U)) *
      smooth01((-nzApprox - 0.12) / 0.55) *
      0.22;

    // 6. Warm knee blush, deltoid blush, popliteal hollow, elbow & groin occlusion
    const kneeBlush =
      bell((y - legKneeY) / (0.09 * U)) *
      smooth01((ax - 0.11 * U) / (0.05 * U)) *
      (1 - smooth01((ax - 0.28 * U) / (0.05 * U))) *
      smooth01(nzApprox) *
      0.26;
    const shoulderBlush =
      bell((y - (armShoulderY - 0.02 * U)) / (0.12 * U)) *
      smooth01((ax - 0.44 * U) / (0.14 * U)) *
      0.16;
    const elbowCrease =
      bell((y - armElbowY) / (0.07 * U)) *
      smooth01((ax - 0.62 * U) / (0.14 * U)) *
      smooth01(nzApprox) *
      0.20;
    const poplitealSh =
      bell((y - legKneeY) / (0.08 * U)) *
      smooth01((-nzApprox - 0.22) / 0.5) *
      0.26;
    const axillaSh =
      bell((y - (yAxilla - 0.02 * U)) / (0.09 * U)) *
      bell((ax - 0.42 * U) / (0.09 * U)) *
      0.22;
    const groinSh =
      bell((y - (yPerineum + 0.02 * U)) / (0.09 * U)) *
      bell((ax - 0.06 * U) / (0.07 * U)) *
      0.16;

    const blushAmt = clamp01(kneeBlush + shoulderBlush);
    const shAmt = clamp01(
      chinCast +
        scmLine +
        sternalHollow +
        clavShadow +
        underBustSh +
        sternumVal +
        navelSh +
        spineSh +
        gluteFold +
        elbowCrease +
        poplitealSh +
        axillaSh +
        groinSh
    );

    const r = lerp(lerp(sr, br, blushAmt), hr, shAmt);
    const g = lerp(lerp(sg, bg, blushAmt), hg, shAmt);
    const b = lerp(lerp(sb, bb, blushAmt), hb, shAmt);
    return [r, g, b];
  };

  // =========================================================================
  // 1. UNIFIED SINGLE-MANIFOLD TORSO + NECK + TOPOLOGICAL BIFURCATIONS
  //    (Arm sockets at rows 14..24 + Perineal bifurcation at row 0)
  // =========================================================================
  // 9 anatomical half-section landmarks from Front Midline (0) -> Side (4) -> Back Midline (8)
  interface TorsoHalfSpec {
    y: number;
    ctrl9: Vec2[];
  }

  const nRXTop = faceHW * 0.45;
  const nRZTop = faceHW * 0.45;
  const nRXMid = faceHW * 0.43;
  const nRZMid = faceHW * 0.41;

  const torsoSpecs: TorsoHalfSpec[] = [
    {
      y: yNeckTop,
      ctrl9: [
        [0, neckZ + nRZTop * 0.96 + 0.022 * U],
        [nRXTop * 0.36, neckZ + nRZTop * 0.88 + 0.020 * U],
        [nRXTop * 0.72, neckZ + nRZTop * 0.62 + 0.018 * U],
        [nRXTop * 0.95, neckZ + nRZTop * 0.24 + 0.016 * U],
        [nRXTop, neckZ + 0.015 * U],
        [nRXTop * 0.92, neckZ - nRZTop * 0.36 + 0.012 * U],
        [nRXTop * 0.68, neckZ - nRZTop * 0.72 + 0.010 * U],
        [nRXTop * 0.34, neckZ - nRZTop * 0.94 + 0.010 * U],
        [0, neckZ - nRZTop + 0.010 * U],
      ],
    },
    {
      y: chinY + faceH * 0.05,
      ctrl9: [
        [0, neckZ + nRZTop * 0.98 + 0.014 * U],
        [nRXTop * 0.38, neckZ + nRZTop * 0.90 + 0.012 * U],
        [nRXTop * 0.74, neckZ + nRZTop * 0.64 + 0.010 * U],
        [nRXTop * 0.98, neckZ + nRZTop * 0.24 + 0.008 * U],
        [nRXTop * 1.02, neckZ + 0.006 * U],
        [nRXTop * 0.94, neckZ - nRZTop * 0.38 + 0.004 * U],
        [nRXTop * 0.70, neckZ - nRZTop * 0.74 + 0.004 * U],
        [nRXTop * 0.35, neckZ - nRZTop * 0.95 + 0.004 * U],
        [0, neckZ - nRZTop + 0.004 * U],
      ],
    },
    {
      y: yNeckMid,
      ctrl9: [
        [0, neckZ + nRZMid * 0.98 + 0.006 * U],
        [nRXMid * 0.38, neckZ + nRZMid * 0.90 + 0.005 * U],
        [nRXMid * 0.74, neckZ + nRZMid * 0.64 + 0.004 * U],
        [nRXMid * 0.98, neckZ + nRZMid * 0.22 + 0.002 * U],
        [nRXMid, neckZ],
        [nRXMid * 0.94, neckZ - nRZMid * 0.38],
        [nRXMid * 0.70, neckZ - nRZMid * 0.74],
        [nRXMid * 0.35, neckZ - nRZMid * 0.96],
        [0, neckZ - nRZMid],
      ],
    },
    {
      y: yNeckRoot,
      ctrl9: [
        [0, neckZ + 0.132 * U],
        [0.075 * U, neckZ + 0.126 * U],
        [0.140 * U, neckZ + 0.094 * U],
        [0.185 * U, neckZ + 0.038 * U],
        [0.210 * U, neckZ - 0.015 * U], // slender Sora-like neck-to-trapezius base
        [0.188 * U, neckZ - 0.088 * U],
        [0.140 * U, neckZ - 0.138 * U],
        [0.068 * U, neckZ - 0.156 * U],
        [0, neckZ - 0.155 * U],
      ],
    },
    {
      y: yClavicle,
      ctrl9: [
        [0, neckZ + 0.146 * U],          // suprasternal notch dip
        [0.140 * U, neckZ + 0.166 * U],  // clavicle ridge
        [0.244 * U, neckZ + 0.134 * U],
        [0.300 * U, neckZ + 0.068 * U],
        [0.318 * U, neckZ - 0.010 * U],  // graceful continuous trapezius slope
        [0.296 * U, neckZ - 0.102 * U],
        [0.220 * U, neckZ - 0.154 * U],
        [0.112 * U, neckZ - 0.170 * U],
        [0, neckZ - 0.164 * U],
      ],
    },
    {
      y: yAcromion,
      ctrl9: [
        [0, neckZ + 0.178 * U],
        [0.158 * U, neckZ + 0.192 * U],
        [0.278 * U, neckZ + 0.154 * U],
        [0.364 * U, neckZ + 0.082 * U],
        [0.402 * U, neckZ - 0.010 * U],  // anatomical acromion apex aligned with deltoid flow
        [0.360 * U, neckZ - 0.112 * U],
        [0.252 * U, neckZ - 0.168 * U],
        [0.120 * U, neckZ - 0.184 * U],
        [0, neckZ - 0.172 * U],
      ],
    },
    {
      y: yShoulderMid,
      ctrl9: [
        [0, neckZ + 0.194 * U],
        [0.158 * U, neckZ + 0.214 * U],
        [0.272 * U, neckZ + 0.170 * U],
        [0.346 * U, neckZ + 0.092 * U],
        [0.376 * U, neckZ - 0.010 * U],  // glenoid tilt midpoint
        [0.340 * U, neckZ - 0.114 * U],
        [0.244 * U, neckZ - 0.172 * U],
        [0.118 * U, neckZ - 0.186 * U],
        [0, neckZ - 0.172 * U],
      ],
    },
    {
      y: yAxilla,
      ctrl9: [
        [0, neckZ + 0.204 * U],
        [0.152 * U, neckZ + 0.236 * U],
        [0.264 * U, neckZ + 0.184 * U],
        [0.324 * U, neckZ + 0.092 * U],
        [0.348 * U, neckZ - 0.010 * U],  // tucked axilla floor (convex chest->arm transition)
        [0.318 * U, neckZ - 0.110 * U],
        [0.230 * U, neckZ - 0.172 * U],
        [0.108 * U, neckZ - 0.184 * U],
        [0, neckZ - 0.166 * U],
      ],
    },
    {
      y: yBust,
      ctrl9: [
        [0, neckZ + 0.206 * U],          // center sternum valley
        [0.145 * U, neckZ + 0.296 * U],  // smooth rounded Sora breast fullness
        [0.245 * U, neckZ + 0.284 * U],
        [0.345 * U, neckZ + 0.142 * U],
        [0.378 * U, neckZ - 0.005 * U],
        [0.335 * U, neckZ - 0.118 * U],
        [0.235 * U, neckZ - 0.174 * U],
        [0.105 * U, neckZ - 0.182 * U],
        [0, neckZ - 0.158 * U],
      ],
    },
    {
      y: yUnderbust,
      ctrl9: [
        [0, neckZ + 0.178 * U],
        [0.135 * U, neckZ + 0.194 * U],
        [0.245 * U, neckZ + 0.165 * U],
        [0.325 * U, neckZ + 0.092 * U],
        [0.355 * U, neckZ - 0.002 * U],
        [0.315 * U, neckZ - 0.106 * U],
        [0.220 * U, neckZ - 0.152 * U],
        [0.098 * U, neckZ - 0.160 * U],
        [0, neckZ - 0.142 * U],
      ],
    },
    {
      y: yWaist,
      ctrl9: [
        [0, neckZ + 0.158 * U],
        [0.125 * U, neckZ + 0.155 * U],
        [0.225 * U, neckZ + 0.128 * U],
        [0.295 * U, neckZ + 0.068 * U],
        [0.322 * U, neckZ + 0.004 * U],  // slender Sora-style hourglass waist
        [0.285 * U, neckZ - 0.082 * U],
        [0.195 * U, neckZ - 0.122 * U],  // lumbar lordosis inward curve!
        [0.088 * U, neckZ - 0.128 * U],
        [0, neckZ - 0.112 * U],
      ],
    },
    {
      y: yBelly,
      ctrl9: [
        [0, neckZ + 0.178 * U],          // soft lower abdomen curve
        [0.140 * U, neckZ + 0.175 * U],
        [0.265 * U, neckZ + 0.144 * U],
        [0.355 * U, neckZ + 0.076 * U],
        [0.388 * U, neckZ - 0.008 * U],
        [0.350 * U, neckZ - 0.112 * U],
        [0.240 * U, neckZ - 0.162 * U],
        [0.105 * U, neckZ - 0.170 * U],
        [0, neckZ - 0.146 * U],
      ],
    },
    {
      y: yIliac,
      ctrl9: [
        [0, neckZ + 0.180 * U],
        [0.160 * U, neckZ + 0.178 * U],
        [0.300 * U, neckZ + 0.146 * U],
        [0.405 * U, neckZ + 0.076 * U],
        [0.448 * U, neckZ - 0.015 * U],  // graceful iliac flare matching Sora
        [0.400 * U, neckZ - 0.135 * U],
        [0.270 * U, neckZ - 0.208 * U],  // smooth upper glute projection
        [0.120 * U, neckZ - 0.216 * U],
        [0, neckZ - 0.168 * U],
      ],
    },
    {
      y: yHip,
      ctrl9: [
        [0, neckZ + 0.166 * U],          // lower abdominal taper
        [0.168 * U, neckZ + 0.170 * U],
        [0.320 * U, neckZ + 0.144 * U],
        [0.435 * U, neckZ + 0.070 * U],
        [0.482 * U, neckZ - 0.022 * U],  // clean Sora outer trochanter (~0.48*U)
        [0.432 * U, neckZ - 0.152 * U],
        [0.285 * U, neckZ - 0.242 * U],  // full rounded glute apex!
        [0.125 * U, neckZ - 0.246 * U],
        [0, neckZ - 0.184 * U],          // soft gluteal cleft
      ],
    },
    {
      y: yPerineum,
      ctrl9: [
        [0, neckZ + 0.120 * U],          // pubic arch
        [0.125 * U, neckZ + 0.144 * U],  // inguinal front thigh blend
        [0.270 * U, neckZ + 0.142 * U],  // upper quad front
        [0.405 * U, neckZ + 0.068 * U],
        [0.456 * U, neckZ - 0.020 * U],  // seamless hip->thigh flow
        [0.408 * U, neckZ - 0.138 * U],
        [0.260 * U, neckZ - 0.208 * U],  // natural rounded infragluteal fold
        [0.115 * U, neckZ - 0.206 * U],
        [0, neckZ - 0.162 * U],          // soft posterior perineal transition
      ],
    },
  ];

  // Reverse bottom-to-top for monotone PCHIP evaluation
  const revSpecs = [...torsoSpecs].reverse();
  const revYs = revSpecs.map((s) => s.y);
  const K_CTRL = 9;
  const ctrlXs: number[][] = Array.from({ length: K_CTRL }, (_, k) =>
    revSpecs.map((s) => s.ctrl9[k][0])
  );
  const ctrlZs: number[][] = Array.from({ length: K_CTRL }, (_, k) =>
    revSpecs.map((s) => s.ctrl9[k][1])
  );

  // Explicit row schedule so rows 14 and 24 sit EXACTLY on yAxilla and yAcromion!
  const torsoRowYs: number[] = [];
  const pushBand = (y0: number, y1: number, steps: number, includeEnd: boolean) => {
    for (let s = 0; s < steps; s++) {
      torsoRowYs.push(lerp(y0, y1, s / steps));
    }
    if (includeEnd) torsoRowYs.push(y1);
  };
  pushBand(yPerineum, yWaist, 7, false);   // rows 0..6
  pushBand(yWaist, yAxilla, 7, false);     // rows 7..13
  const rArmBot = torsoRowYs.length;       // row 14 = yAxilla
  pushBand(yAxilla, yAcromion, 10, false); // rows 14..23
  const rArmTop = torsoRowYs.length;       // row 24 = yAcromion
  pushBand(yAcromion, yNeckTop, 8, true);   // rows 24..32

  const R_TOTAL = torsoRowYs.length;
  const K_SIDE = 10;
  const K_MAX = 20; // columns 0..10 front->side, 10..20 side->back

  const evalTorsoWeight = (x: number, y: number): [number, number, number] => {
    const ax = Math.abs(x - cx);
    const armProx =
      y >= yAxilla - 0.04 * U && y <= yAcromion + 0.05 * U
        ? smooth01((ax - 0.25 * U) / (0.14 * U)) *
          (1 - smooth01((y - (yAcromion + 0.01 * U)) / (0.04 * U)))
        : 0;
    if (armProx > 0.02) {
      return [x >= cx ? BONE_SHOULDER_L : BONE_SHOULDER_R, armProx * 0.40, BONE_CHEST];
    }
    if (y >= chinY - 0.04 * U) {
      return [BONE_HEAD, smooth01((y - (chinY - 0.04 * U)) / (0.16 * U)), BONE_NECK];
    }
    if (y >= yNeckRoot) {
      return [BONE_NECK, smooth01((y - yNeckRoot) / Math.max(0.05, chinY - 0.04 * U - yNeckRoot)), BONE_CHEST];
    }
    if (y >= yUnderbust) {
      return [BONE_CHEST, smooth01((y - yUnderbust) / Math.max(0.05, yNeckRoot - yUnderbust)), BONE_SPINE];
    }
    if (y >= yWaist) {
      return [BONE_CHEST, smooth01((y - yWaist) / Math.max(0.05, yUnderbust - yWaist)) * 0.55, BONE_SPINE];
    }
    return [BONE_SPINE, smooth01((y - yHip) / Math.max(0.05, yWaist - yHip)), BONE_PELVIS];
  };

  // Store exact shared vertex IDs for symmetric torso + split armhole walls
  // sideIdx: 0 => right (-1), 1 => left (+1)
  const frontGrid: number[][][] = Array.from({ length: R_TOTAL }, () => [[], []]);
  const backGrid: number[][][] = Array.from({ length: R_TOTAL }, () => [[], []]);

  for (let r = 0; r < R_TOTAL; r++) {
    const y = torsoRowYs[r];
    const rowCtrl: Vec2[] = new Array(K_CTRL);
    for (let k = 0; k < K_CTRL; k++) {
      rowCtrl[k] = [evalPchip(revYs, ctrlXs[k], y), evalPchip(revYs, ctrlZs[k], y)];
    }

    const inArmHole = r > rArmBot && r < rArmTop;
    const holeEnv = inArmHole
      ? Math.sin(Math.PI * ((r - rArmBot) / (rArmTop - rArmBot)))
      : 0;

    const topFade = 1 - smooth01((y - (chinY + 0.03 * U)) / (0.10 * U));
    const outAmt = 0.88 * topFade;
    const fairW = r === 0 || r === R_TOTAL - 1 ? 0.0 : 1.0;

    // 1) Front Midline vertex (k = 0, shared between Left & Right!)
    const [fx0, fz0] = evalMirroredOpenCurve2D(rowCtrl, 0);
    const [fr0, fg0, fb0] = sampleBodySkinColor(cx + fx0, y, fz0, 1.0);
    const [jAF, wAF, jBF] = evalTorsoWeight(cx, y);
    const midFrontId = pushVertex(cx, y, fz0, fr0, fg0, fb0, outAmt, 1.0, jAF, wAF, jBF, fairW);

    // 2) Back Midline vertex (k = 20, shared between Left & Right!)
    const [bx0, bz0] = evalMirroredOpenCurve2D(rowCtrl, 1);
    const [br0, bg0, bb0] = sampleBodySkinColor(cx + bx0, y, bz0, -1.0);
    const midBackId = pushVertex(cx, y, bz0, br0, bg0, bb0, outAmt, 1.0, jAF, wAF, jBF, fairW);

    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 1 ? 1 : -1;
      frontGrid[r][sideIdx] = new Array(K_SIDE + 1);
      backGrid[r][sideIdx] = new Array(K_SIDE + 1);
      frontGrid[r][sideIdx][0] = midFrontId;
      backGrid[r][sideIdx][K_SIDE] = midBackId;

      for (let c = 1; c <= K_SIDE; c++) {
        // Front side u in [0 .. 0.5]
        const uF = (c / K_SIDE) * 0.5;
        const [oxF, ozF] = evalMirroredOpenCurve2D(rowCtrl, uF);
        // Mathematically convex Z progression: +0.072 (c=8) -> +0.060 (c=9) -> +0.048 (c=10)
        const holeSpreadZ = c === K_SIDE ? 1.0 : c === K_SIDE - 1 ? 0.48 : c === K_SIDE - 2 ? 0.14 : 0.0;
        const holeSpreadX = c === K_SIDE ? 1.0 : c === K_SIDE - 1 ? 0.45 : c === K_SIDE - 2 ? 0.14 : 0;
        const zShiftF = holeSpreadZ * holeEnv * 0.058 * U;
        const xShiftF = holeSpreadX * holeEnv * 0.016 * U;
        const vxF = cx + side * (oxF + xShiftF);
        const vzF = ozF + zShiftF;
        // Suppress interior front/back shoulder seam outline cleanly across rows rArmBot..rArmTop (except top acromion ridge c=K_SIDE at rArmTop)
        const onFrontSeamWall =
          (inArmHole && c >= K_SIDE - 1) ||
          ((r === rArmBot || r === rArmTop) && c === K_SIDE - 1);
        const holeOutFade = onFrontSeamWall ? 0.0 : 1.0;
        const [rF, gF, bF] = sampleBodySkinColor(vxF, y, vzF, (vzF - neckZ) / Math.max(0.06 * U, Math.hypot(oxF, vzF - neckZ)));
        const [jA1, wA1, jB1] = evalTorsoWeight(vxF, y);
        const vFrontId = pushVertex(vxF, y, vzF, rF, gF, bF, outAmt * holeOutFade, 1.0, jA1, wA1, jB1, fairW);
        frontGrid[r][sideIdx][c] = vFrontId;

        if (c < K_SIDE) {
          // Back side u in [0.5 .. 1.0]
          const uB = 0.5 + (c / K_SIDE) * 0.5;
          const [oxB, ozB] = evalMirroredOpenCurve2D(rowCtrl, uB);
          const backSpreadZ = c === 1 ? 0.48 : c === 2 ? 0.14 : 0.0;
          const backSpreadX = c === 1 ? 0.45 : c === 2 ? 0.14 : 0;
          const vxB = cx + side * (oxB + backSpreadX * holeEnv * 0.016 * U);
          const vzB = ozB - backSpreadZ * holeEnv * 0.058 * U;
          const onBackSeamWall =
            (inArmHole && c <= 1) ||
            ((r === rArmBot || r === rArmTop) && c === 1);
          const backOutFade = onBackSeamWall ? 0.0 : 1.0;
          const [rB, gB, bB] = sampleBodySkinColor(vxB, y, vzB, (vzB - neckZ) / Math.max(0.06 * U, Math.hypot(oxB, vzB - neckZ)));
          const [jA2, wA2, jB2] = evalTorsoWeight(vxB, y);
          backGrid[r][sideIdx][c] = pushVertex(vxB, y, vzB, rB, gB, bB, outAmt * backOutFade, 1.0, jA2, wA2, jB2, fairW);
        } else if (inArmHole) {
          // Split lateral vertex for posterior edge of armhole (outline suppressed inside seam)!
          const zShiftB = -holeEnv * 0.058 * U;
          const xShiftB = holeEnv * 0.016 * U;
          const vxB = cx + side * (oxF + xShiftB);
          const vzB = ozF + zShiftB;
          const [rB, gB, bB] = sampleBodySkinColor(vxB, y, vzB, (vzB - neckZ) / Math.max(0.06 * U, Math.hypot(oxF, vzB - neckZ)));
          const [jA2, wA2, jB2] = evalTorsoWeight(vxB, y);
          backGrid[r][sideIdx][0] = pushVertex(vxB, y, vzB, rB, gB, bB, 0.0, 1.0, jA2, wA2, jB2, fairW);
        } else {
          // Outside armhole: front & back share exact welded lateral vertex!
          backGrid[r][sideIdx][0] = vFrontId;
        }
      }
    }
  }

  // Stitch Torso Front & Back walls cleanly (armhole rows open automatically at k=10!)
  for (let r = 0; r < R_TOTAL - 1; r++) {
    const midY = (torsoRowYs[r] + torsoRowYs[r + 1]) * 0.5;
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      for (let c = 0; c < K_SIDE; c++) {
        // Front panel quad
        const f00 = frontGrid[r][sideIdx][c];
        const f10 = frontGrid[r][sideIdx][c + 1];
        const f01 = frontGrid[r + 1][sideIdx][c];
        const f11 = frontGrid[r + 1][sideIdx][c + 1];
        pushOrientedBodyTri(data.idx, data.pos, f00, f10, f11, cx, midY, neckZ);
        pushOrientedBodyTri(data.idx, data.pos, f00, f11, f01, cx, midY, neckZ);

        // Back panel quad
        const b00 = backGrid[r][sideIdx][c];
        const b10 = backGrid[r][sideIdx][c + 1];
        const b01 = backGrid[r + 1][sideIdx][c];
        const b11 = backGrid[r + 1][sideIdx][c + 1];
        pushOrientedBodyTri(data.idx, data.pos, b00, b10, b11, cx, midY, neckZ);
        pushOrientedBodyTri(data.idx, data.pos, b00, b11, b01, cx, midY, neckZ);
      }
    }
  }

  // Seal top of neck inside cranial base cleanly
  {
    const topR = R_TOTAL - 1;
    const [sr, sg, sb] = palette.skin;
    const topApex = pushVertex(cx, yNeckTop + 0.025 * U, neckZ + 0.01 * U, sr, sg, sb, 0, 1.0, BONE_HEAD, 1.0, 0, 0.0);
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      for (let c = 0; c < K_SIDE; c++) {
        pushOrientedBodyTri(
          data.idx,
          data.pos,
          frontGrid[topR][sideIdx][c],
          frontGrid[topR][sideIdx][c + 1],
          topApex,
          cx,
          yNeckTop - 0.08 * U,
          neckZ
        );
        pushOrientedBodyTri(
          data.idx,
          data.pos,
          backGrid[topR][sideIdx][c],
          backGrid[topR][sideIdx][c + 1],
          topApex,
          cx,
          yNeckTop - 0.08 * U,
          neckZ
        );
      }
    }
  }

  // =========================================================================
  // 2. SEAMLESS TOPOLOGICAL ARMS GROWN DIRECTLY FROM TORSO ARMHOLE LOOPS
  //    + ARTICULATED FEMININE OPEN 5-FINGER HANDS
  // =========================================================================
  const buildUnifiedArmAndHand = (sideIdx: 0 | 1) => {
    const side: -1 | 1 = sideIdx === 1 ? 1 : -1;
    const jShoulder = side > 0 ? BONE_SHOULDER_L : BONE_SHOULDER_R;
    const jElbow = side > 0 ? BONE_ELBOW_L : BONE_ELBOW_R;
    const jWrist = side > 0 ? BONE_WRIST_L : BONE_WRIST_R;

    // 20-vertex shared arm socket perimeter directly from torso!
    // Ordering: 0 = axilla bottom, 1..9 = front ascending to acromion, 10 = acromion top, 11..19 = back descending
    const armSocketIds: number[] = [frontGrid[rArmBot][sideIdx][K_SIDE]];
    for (let r = rArmBot + 1; r < rArmTop; r++) armSocketIds.push(frontGrid[r][sideIdx][K_SIDE]);
    armSocketIds.push(frontGrid[rArmTop][sideIdx][K_SIDE]);
    for (let r = rArmTop - 1; r > rArmBot; r--) armSocketIds.push(backGrid[r][sideIdx][0]);

    const ARM_NU = armSocketIds.length; // 20 (1:1 zero T-junctions!)
    const socketCenter: Vec3 = [0, 0, 0];
    for (const vid of armSocketIds) {
      socketCenter[0] += data.pos[vid * 3];
      socketCenter[1] += data.pos[vid * 3 + 1];
      socketCenter[2] += data.pos[vid * 3 + 2];
    }
    socketCenter[0] /= ARM_NU;
    socketCenter[1] /= ARM_NU;
    socketCenter[2] /= ARM_NU;

    const armStations = [
      // 0: 1:1 flush match to glenoid-tilted torso armhole
      { t: 0.00, x: socketCenter[0], y: socketCenter[1], z: socketCenter[2], rx: 0.080 * U, rz: 0.062 * U },
      // 1: Sora-smooth slender deltoid arch continuing the shoulder slope cleanly without pinch
      { t: 0.11, x: cx + side * 0.452 * U, y: armShoulderY - 0.026 * U, z: armShoulderZ - 0.003 * U, rx: 0.075 * U, rz: 0.067 * U },
      // 2: Lateral deltoid contour flowing into upper arm
      { t: 0.22, x: cx + side * 0.518 * U, y: armShoulderY - 0.102 * U, z: armShoulderZ - 0.008 * U, rx: 0.072 * U, rz: 0.069 * U },
      // 3: Mid-upper arm (slender Sora-like proportion)
      { t: 0.37, x: cx + side * lerp(0.510 * U, armElbowX, 0.42), y: lerp(armShoulderY - 0.04 * U, armElbowY, 0.42), z: lerp(armShoulderZ, armElbowZ, 0.42), rx: 0.070 * U, rz: 0.070 * U },
      // 4: Elbow (natural slender contour + olecranon)
      { t: 0.54, x: cx + side * armElbowX, y: armElbowY, z: armElbowZ, rx: 0.066 * U, rz: 0.068 * U },
      // 5: Proximal forearm brachioradialis curve
      { t: 0.68, x: cx + side * lerp(armElbowX, armWristX, 0.32), y: lerp(armElbowY, armWristY, 0.32), z: lerp(armElbowZ, armWristZ, 0.32), rx: 0.068 * U, rz: 0.064 * U },
      // 6: Mid-distal forearm taper
      { t: 0.84, x: cx + side * lerp(armElbowX, armWristX, 0.72), y: lerp(armElbowY, armWristY, 0.72), z: lerp(armElbowZ, armWristZ, 0.72), rx: 0.052 * U, rz: 0.045 * U },
      // 7: Slender wrist (matches palm root cleanly!)
      { t: 1.00, x: cx + side * armWristX, y: armWristY, z: armWristZ, rx: 0.043 * U, rz: 0.031 * U },
    ];

    const ts = armStations.map((s) => s.t);
    const xs = armStations.map((s) => s.x);
    const ys = armStations.map((s) => s.y);
    const zs = armStations.map((s) => s.z);
    const rxs = armStations.map((s) => s.rx);
    const rzs = armStations.map((s) => s.rz);

    const ARM_ROWS = 30;
    const armLoops: number[][] = [armSocketIds];
    const armCenters: Vec3[] = [socketCenter];

    for (let r = 1; r <= ARM_ROWS; r++) {
      const t = r / ARM_ROWS;
      const ax = evalPchip(ts, xs, t);
      const ay = evalPchip(ts, ys, t);
      const az = evalPchip(ts, zs, t);
      const rx = evalPchip(ts, rxs, t);
      const rz = evalPchip(ts, rzs, t);

      const dt = 0.015;
      const t0 = Math.max(0, t - dt);
      const t1 = Math.min(1, t + dt);
      const tx = evalPchip(ts, xs, t1) - evalPchip(ts, xs, t0);
      const ty = evalPchip(ts, ys, t1) - evalPchip(ts, ys, t0);
      const tz = evalPchip(ts, zs, t1) - evalPchip(ts, zs, t0);
      const tLen = Math.max(1e-5, Math.hypot(tx, ty, tz));
      const T: Vec3 = [tx / tLen, ty / tLen, tz / tLen];

      // Continuous Gram-Schmidt anatomical frame:
      // L ALWAYS points upward-outward toward acromion/deltoid (i=10), NEVER flips 180 deg!
      const ux = side * 0.28;
      const uy = 1.0;
      const uDotT = ux * T[0] + uy * T[1];
      let lx = ux - T[0] * uDotT;
      let ly = uy - T[1] * uDotT;
      let lz = -T[2] * uDotT;
      const lLen = Math.max(1e-5, Math.hypot(lx, ly, lz));
      lx /= lLen; ly /= lLen; lz /= lLen;

      // F = side * (T x L) ALWAYS points anterior (+Z) symmetrically on both arms!
      let fx = side * (T[1] * lz - T[2] * ly);
      let fy = side * (T[2] * lx - T[0] * lz);
      let fz = side * (T[0] * ly - T[1] * lx);
      const fLen = Math.max(1e-5, Math.hypot(fx, fy, fz));
      fx /= fLen; fy /= fLen; fz /= fLen;

      // Natural supination twist toward open forward-facing palm at wrist
      const palmTwist = smooth01((t - 0.50) / 0.50) * 0.44;
      const cosTw = Math.cos(palmTwist);
      const sinTw = Math.sin(palmTwist);

      const bic = 1 + 0.08 * bell((t - 0.36) / 0.14);
      const tri = 1 + 0.07 * bell((t - 0.34) / 0.14);
      const fore = 1 + 0.08 * bell((t - 0.68) / 0.12);
      // Ordered to align 1:1 with armSocketIds: 0=-L(axilla), 5=+F(front), 10=+L(deltoid), 15=-F(back)
      const ctrl8: Vec2[] = [
        [-rx * 0.96, 0],
        [-rx * 0.72, rz * 0.72 * bic],
        [0, rz * bic],
        [rx * 0.72 * fore, rz * 0.72 * bic],
        [rx * fore, 0],
        [rx * 0.72, -rz * 0.72 * tri],
        [0, -rz * tri],
        [-rx * 0.72, -rz * 0.72 * tri],
      ];

      let jA = jShoulder;
      let wA = 1.0;
      let jB = BONE_CHEST;
      if (t < 0.36) {
        jA = jShoulder;
        jB = BONE_CHEST;
        wA = lerp(0.38, 1.0, smooth01(t / 0.36));
      } else if (t < 0.44) {
        jA = jShoulder;
        jB = jElbow;
        wA = 1.0;
      } else if (t < 0.62) {
        jA = jElbow;
        jB = jShoulder;
        wA = smooth01((t - 0.44) / 0.18);
      } else if (t < 0.92) {
        jA = jElbow;
        jB = jWrist;
        wA = 1.0;
      } else {
        jA = jWrist;
        jB = jElbow;
        wA = smooth01((t - 0.92) / 0.08);
      }

      const blendFromSocket = smooth01(t / 0.14);
      const fairW = r === ARM_ROWS ? 0.0 : 1.0;
      const ringIds: number[] = [];

      for (let i = 0; i < ARM_NU; i++) {
        const u = i / ARM_NU;
        const [oxRaw, ozRaw] = evalAnatomicalLoop2D(ctrl8, u);
        const ox = oxRaw * cosTw - ozRaw * sinTw;
        const oz = oxRaw * sinTw + ozRaw * cosTw;
        const pSurfX = ax + lx * ox + fx * oz;
        const pSurfY = ay + ly * ox + fy * oz;
        const pSurfZ = az + lz * ox + fz * oz;

        const sId = armSocketIds[i];
        const sx = data.pos[sId * 3];
        const sy = data.pos[sId * 3 + 1];
        const sz = data.pos[sId * 3 + 2];

        const vx = lerp(sx, pSurfX, blendFromSocket);
        const vy = lerp(sy, pSurfY, blendFromSocket);
        const vz = lerp(sz, pSurfZ, blendFromSocket);

        // Suppress interior front/back shoulder seam outline cleanly (< 0.08 shader cutoff) while keeping top/axilla silhouette continuous
        const isTopDeltoid = Math.abs(u - 0.5) < 0.08;
        const isAxillaSil = u < 0.06 || u > 0.94;
        const creaseMask = isTopDeltoid
          ? 0.96
          : isAxillaSil
            ? smooth01((t - 0.04) / 0.10)
            : smooth01((t - 0.13) / 0.14);
        const outAmt = 0.86 * (1 - smooth01((t - 0.93) / 0.07)) * creaseMask;

        const [cr, cg, cb] = sampleBodySkinColor(vx, vy, vz, (vz - az) / Math.max(1e-4, rz));
        ringIds.push(pushVertex(vx, vy, vz, cr, cg, cb, outAmt, 1.0, jA, wA, jB, fairW));
      }
      armLoops.push(ringIds);
      armCenters.push([ax, ay, az]);
    }

    // Connect consecutive arm bands with outward normal orientation
    for (let r = 0; r < armLoops.length - 1; r++) {
      const aL = armLoops[r];
      const bL = armLoops[r + 1];
      const cA = armCenters[r];
      const cB = armCenters[r + 1];
      const mcx = (cA[0] + cB[0]) * 0.5;
      const mcy = (cA[1] + cB[1]) * 0.5;
      const mcz = (cA[2] + cB[2]) * 0.5;
      for (let i = 0; i < ARM_NU; i++) {
        const iNext = i + 1 < ARM_NU ? i + 1 : 0;
        pushOrientedBodyTri(data.idx, data.pos, aL[i], aL[iNext], bL[iNext], mcx, mcy, mcz);
        pushOrientedBodyTri(data.idx, data.pos, aL[i], bL[iNext], bL[i], mcx, mcy, mcz);
      }
    }

    // -----------------------------------------------------------------------
    // 2B. FEMININE ARTICULATED HAND (Multi-Rail ARCH_PROFILE Palm + 5 Spread
    //     Fingers + 5 Oval Nails — palms face softly forward like Sora!)
    // -----------------------------------------------------------------------
    const handScale = U * 0.145;
    const wx = cx + side * armWristX;
    const wy = armWristY + 0.025 * U;
    const wz = armWristZ;

    // Sora-like open palm orientation: palm faces forward (+Z) & subtly inward
    const hAngle = 0.28;
    const palmIn: Vec3 = [-side * Math.sin(hAngle), 0.04, Math.cos(hAngle)];
    const pLen = Math.hypot(palmIn[0], palmIn[1], palmIn[2]);
    palmIn[0] /= pLen; palmIn[1] /= pLen; palmIn[2] /= pLen;

    const handDown: Vec3 = [side * 0.34, -0.935, 0.10];
    const dLen = Math.hypot(handDown[0], handDown[1], handDown[2]);
    handDown[0] /= dLen; handDown[1] /= dLen; handDown[2] /= dLen;

    let thX = palmIn[1] * handDown[2] - palmIn[2] * handDown[1];
    let thY = palmIn[2] * handDown[0] - palmIn[0] * handDown[2];
    let thZ = palmIn[0] * handDown[1] - palmIn[1] * handDown[0];
    if (thX * side > 0) { thX = -thX; thY = -thY; thZ = -thZ; } // thumb points medially!
    const thLen = Math.max(1e-5, Math.hypot(thX, thY, thZ));
    const thumbAxis: Vec3 = [thX / thLen, thY / thLen, thZ / thLen];

    const toHandWorld = (alongThumb: number, alongDown: number, alongPalmIn: number): Vec3 => [
      wx + thumbAxis[0] * alongThumb * handScale + handDown[0] * alongDown * handScale + palmIn[0] * alongPalmIn * handScale,
      wy + thumbAxis[1] * alongThumb * handScale + handDown[1] * alongDown * handScale + palmIn[1] * alongPalmIn * handScale,
      wz + thumbAxis[2] * alongThumb * handScale + handDown[2] * alongDown * handScale + palmIn[2] * alongPalmIn * handScale,
    ];

    const handPatchCenter = toHandWorld(0.0, 0.55, 0.0);

    const emitHandSurfacePatch = (
      n: number,
      m: number,
      ptFn: (u: number, v: number) => Vec3,
      colFn: (u: number, v: number) => [number, number, number],
      refCenter: Vec3,
      outAmtFn: (u: number, v: number) => number
    ) => {
      const gridIds: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        for (let j = 0; j <= m; j++) {
          const v = j / m;
          const [vx, vy, vz] = ptFn(u, v);
          const [r, g, b] = colFn(u, v);
          gridIds[i][j] = pushVertex(vx, vy, vz, r, g, b, outAmtFn(u, v), 1.0, jWrist, 1.0, jElbow, 0.0);
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          const a = gridIds[i][j];
          const b = gridIds[i + 1][j];
          const c = gridIds[i + 1][j + 1];
          const d = gridIds[i][j + 1];
          pushOrientedBodyTri(data.idx, data.pos, a, b, c, refCenter[0], refCenter[1], refCenter[2]);
          pushOrientedBodyTri(data.idx, data.pos, a, c, d, refCenter[0], refCenter[1], refCenter[2]);
        }
      }
    };

    const evalPalmLocal = (u: number, v: number, dorsal: boolean): Vec3 => {
      const down = lerp(-0.18, 0.88, v);
      const halfW = evalOpenRail([[0.30], [0.37], [0.45], [0.50], [0.48], [0.38]], v)[0];
      const halfT = evalOpenRail([[0.23], [0.21], [0.19], [0.17], [0.15], [0.12]], v)[0];
      const thumbShift = evalOpenRail([[0.0], [0.02], [0.04], [0.05], [0.04], [0.02]], v)[0];
      const edge = evalOpenRail(WIDTH_CURVE, u)[0];
      const arch = evalOpenRail(ARCH_PROFILE, u)[0];
      const alongTh = thumbShift + halfW * edge;
      const thenar = 0.08 * bell((v - 0.44) / 0.24) * bell((edge - 0.52) / 0.42);
      const hypo = 0.05 * bell((v - 0.48) / 0.24) * bell((edge + 0.58) / 0.36);
      const hollow = 0.04 * bell((v - 0.58) / 0.22) * bell(edge / 0.45);
      const knuck = 0.04 * bell((v - 0.90) / 0.10) * arch;
      const aPa = dorsal
        ? -(halfT + knuck) * arch
        : (halfT + thenar + hypo - hollow) * arch;
      return toHandWorld(alongTh, down, aPa);
    };

    for (const dorsal of [false, true]) {
      emitHandSurfacePatch(
        18,
        16,
        (u, v) => evalPalmLocal(u, v, dorsal),
        (u, v) => {
          if (dorsal) {
            const kSh = bell((v - 0.88) / 0.08) * bell((u - 0.5) / 0.38) * 0.15;
            return mix3(palette.skin, warmContourShadow, kSh);
          }
          const heart = bell((v - 0.72 + 0.06 * u) / 0.03) * 0.22;
          const life = bell((u - 0.66 + 0.10 * (v - 0.45)) / 0.06) * smooth01((v - 0.22) / 0.2) * 0.18;
          const centerHollow = bell((u - 0.5) / 0.24) * bell((v - 0.58) / 0.2) * 0.12;
          return mix3(palette.skin, warmContourShadow, clamp01(heart + life + centerHollow));
        },
        handPatchCenter,
        (_u, v) => 0.72 * smooth01((v - 0.08) / 0.16)
      );
    }
    // Seal knuckle web edge between palmar & dorsal palm surfaces
    emitHandSurfacePatch(
      18,
      3,
      (u, v) => mix3(evalPalmLocal(u, 1, false), evalPalmLocal(u, 1, true), v),
      () => palette.skin,
      handPatchCenter,
      () => 0.65
    );
    // Seal wrist cap tucked inside arm cuff
    emitHandSurfacePatch(
      18,
      3,
      (u, v) => mix3(evalPalmLocal(u, 0, true), evalPalmLocal(u, 0, false), v),
      () => palette.skin,
      handPatchCenter,
      () => 0.0
    );

    const fingerRails: number[][][] = [
      // 0: Thumb (spread outward nicely like Sora!)
      [
        [0.34, 0.26, 0.04, 0.155, 0.135],
        [0.56, 0.42, 0.10, 0.135, 0.120],
        [0.72, 0.60, 0.16, 0.112, 0.102],
        [0.82, 0.78, 0.21, 0.094, 0.086],
        [0.87, 0.92, 0.25, 0.072, 0.066],
        [0.89, 0.98, 0.27, 0.008, 0.008],
      ],
      // 1: Index
      [
        [0.31, 0.80, 0.01, 0.108, 0.100],
        [0.35, 1.04, 0.04, 0.096, 0.090],
        [0.37, 1.26, 0.08, 0.085, 0.080],
        [0.38, 1.44, 0.13, 0.074, 0.068],
        [0.38, 1.56, 0.17, 0.058, 0.054],
        [0.38, 1.62, 0.19, 0.006, 0.006],
      ],
      // 2: Middle
      [
        [0.10, 0.82, 0.01, 0.112, 0.104],
        [0.11, 1.09, 0.04, 0.100, 0.094],
        [0.11, 1.33, 0.09, 0.088, 0.082],
        [0.11, 1.53, 0.14, 0.076, 0.070],
        [0.11, 1.67, 0.19, 0.060, 0.056],
        [0.11, 1.73, 0.21, 0.006, 0.006],
      ],
      // 3: Ring
      [
        [-0.12, 0.81, 0.01, 0.104, 0.098],
        [-0.14, 1.06, 0.04, 0.092, 0.086],
        [-0.16, 1.28, 0.09, 0.082, 0.076],
        [-0.17, 1.46, 0.15, 0.072, 0.066],
        [-0.18, 1.58, 0.19, 0.056, 0.052],
        [-0.18, 1.64, 0.21, 0.006, 0.006],
      ],
      // 4: Pinky
      [
        [-0.33, 0.76, 0.01, 0.090, 0.084],
        [-0.38, 0.96, 0.05, 0.080, 0.074],
        [-0.43, 1.13, 0.10, 0.070, 0.066],
        [-0.46, 1.27, 0.15, 0.060, 0.056],
        [-0.48, 1.37, 0.19, 0.046, 0.042],
        [-0.49, 1.42, 0.21, 0.005, 0.005],
      ],
    ];

    for (let fId = 0; fId < fingerRails.length; fId++) {
      const fCenMid = evalOpenRail(fingerRails[fId], 0.5);
      const fRefCenter = toHandWorld(fCenMid[0], fCenMid[1], fCenMid[2]);

      const evalFingerSurf = (u: number, v: number, dorsal: boolean): Vec3 => {
        const [cTh, cDn, cPa, rw, rt] = evalOpenRail(fingerRails[fId], v);
        const edge = evalOpenRail(WIDTH_CURVE, u)[0];
        const arch = evalOpenRail(ARCH_PROFILE, u)[0];
        const pip = 1 + 0.09 * bell((v - 0.36) / 0.10);
        const dip = 1 + 0.07 * bell((v - 0.68) / 0.09);
        const aTh = cTh + rw * pip * edge;
        const aPa = cPa + (dorsal ? -1 : 1) * rt * pip * dip * arch;
        return toHandWorld(aTh, cDn, aPa);
      };

      for (const dorsal of [false, true]) {
        emitHandSurfacePatch(
          10,
          16,
          (u, v) => evalFingerSurf(u, v, dorsal),
          (u, v) => {
            const crease =
              (bell((v - 0.36) / 0.03) + 0.75 * bell((v - 0.66) / 0.03)) *
              bell((u - 0.5) / 0.42) *
              (dorsal ? 0.16 : 0.28);
            const isNail =
              dorsal
                ? smooth01((v - 0.74) / 0.08) *
                  (1 - smooth01((v - 0.96) / 0.04)) *
                  bell((u - 0.5) / 0.28)
                : 0;
            const skinTone = mix3(palette.skin, warmContourShadow, clamp01(0.14 * v + crease));
            return mix3(skinTone, [255, 238, 232], isNail * 0.85);
          },
          fRefCenter,
          (_u, v) => 0.58 * smooth01((v - (fId === 0 ? 0.22 : 0.10)) / 0.18)
        );
      }
    }
  };

  buildUnifiedArmAndHand(1);
  buildUnifiedArmAndHand(0);

  // =========================================================================
  // 3. SEAMLESS TOPOLOGICAL LEGS GROWN FROM PERINEAL BIFURCATION
  //    (Zero diaper seam! Front abdomen -> quads & glutes -> hamstrings flow!)
  //    + SCULPTED ARCHED 5-TOE ANATOMICAL FEET ON `floorY`
  // =========================================================================
  const perMidZ = (data.pos[frontGrid[0][1][0] * 3 + 2] + data.pos[backGrid[0][1][K_SIDE] * 3 + 2]) * 0.5;
  const pSad1Id = pushVertex(cx, yPerineum - 0.012 * U, lerp(data.pos[frontGrid[0][1][0] * 3 + 2], perMidZ, 0.55), palette.skin[0], palette.skin[1], palette.skin[2], 0.0, 1.0, BONE_PELVIS, 1.0, 0, 1.0);
  const pSad2Id = pushVertex(cx, yPerineum - 0.012 * U, lerp(data.pos[backGrid[0][1][K_SIDE] * 3 + 2], perMidZ, 0.55), palette.skinShadow[0], palette.skinShadow[1], palette.skinShadow[2], 0.0, 1.0, BONE_PELVIS, 1.0, 0, 1.0);

  const buildUnifiedLegAndFoot = (sideIdx: 0 | 1) => {
    const side: -1 | 1 = sideIdx === 1 ? 1 : -1;
    const jHip = side > 0 ? BONE_HIP_L : BONE_HIP_R;
    const jKnee = side > 0 ? BONE_KNEE_L : BONE_KNEE_R;
    const jAnkle = side > 0 ? BONE_ANKLE_L : BONE_ANKLE_R;

    // Exact 23-vertex starting loop from Pelvis Row 0 (front midline -> outer thigh -> back midline -> perineal saddle):
    const legStartLoop: number[] = [];
    for (let c = 0; c <= K_SIDE; c++) legStartLoop.push(frontGrid[0][sideIdx][c]); // 0..10 (c=0 front X=0, c=10 outer hip)
    for (let c = 1; c <= K_SIDE; c++) legStartLoop.push(backGrid[0][sideIdx][c]);  // 1..10 (c=10 back X=0)
    legStartLoop.push(pSad2Id, pSad1Id); // saddle return to front X=0!

    const LEG_NU = legStartLoop.length; // 23
    const legRootCenter: Vec3 = [cx + side * 0.23 * U, yPerineum, neckZ - 0.02 * U];

    // 8 anatomical leg stations from just below perineum -> ankle (evaluated by PCHIP!)
    const legStations = [
      { t: 0.00, cx: cx + side * 0.236 * U, y: yPerineum - 0.065 * U, cz: legHipZ - 0.008 * U, rxIn: 0.205 * U, rxOut: 0.224 * U, rzF: 0.162 * U, rzB: 0.175 * U, patella: 0.0, calf: 0.0 },
      { t: 0.18, cx: cx + side * 0.224 * U, y: lerp(yPerineum, legKneeY, 0.28), cz: legHipZ + 0.014 * U, rxIn: 0.178 * U, rxOut: 0.186 * U, rzF: 0.158 * U, rzB: 0.162 * U, patella: 0.0, calf: 0.0 },
      { t: 0.40, cx: cx + side * 0.205 * U, y: lerp(yPerineum, legKneeY, 0.72), cz: legKneeZ + 0.010 * U, rxIn: 0.128 * U, rxOut: 0.135 * U, rzF: 0.132 * U, rzB: 0.132 * U, patella: 0.04, calf: 0.0 },
      { t: 0.50, cx: cx + side * legKneeX, y: legKneeY, cz: legKneeZ, rxIn: 0.110 * U, rxOut: 0.115 * U, rzF: 0.106 * U, rzB: 0.106 * U, patella: 0.12, calf: -0.04 },
      { t: 0.62, cx: cx + side * 0.185 * U, y: lerp(legKneeY, legCalfY, 0.52), cz: legKneeZ - 0.008 * U, rxIn: 0.110 * U, rxOut: 0.114 * U, rzF: 0.098 * U, rzB: 0.128 * U, patella: 0.02, calf: 0.10 },
      { t: 0.71, cx: cx + side * 0.182 * U, y: legCalfY, cz: legKneeZ - 0.018 * U, rxIn: 0.116 * U, rxOut: 0.122 * U, rzF: 0.098 * U, rzB: 0.154 * U, patella: 0.0, calf: 0.18 },
      { t: 0.87, cx: cx + side * 0.175 * U, y: lerp(legCalfY, legAnkleY, 0.58), cz: legAnkleZ - 0.004 * U, rxIn: 0.078 * U, rxOut: 0.080 * U, rzF: 0.080 * U, rzB: 0.094 * U, patella: 0.0, calf: 0.05 },
      { t: 0.94, cx: cx + side * legAnkleX, y: legAnkleY - 0.015 * U, cz: legAnkleZ + 0.002 * U, rxIn: 0.060 * U, rxOut: 0.062 * U, rzF: 0.068 * U, rzB: 0.072 * U, patella: 0.0, calf: 0.0 },
      { t: 1.00, cx: cx + side * legAnkleX, y: legAnkleY - 0.125 * U, cz: legAnkleZ + 0.004 * U, rxIn: 0.056 * U, rxOut: 0.058 * U, rzF: 0.066 * U, rzB: 0.062 * U, patella: 0.0, calf: 0.0 },
    ];

    const ts = legStations.map((s) => s.t);
    const cxs = legStations.map((s) => s.cx);
    const ys = legStations.map((s) => s.y);
    const czs = legStations.map((s) => s.cz);
    const rxIns = legStations.map((s) => s.rxIn);
    const rxOuts = legStations.map((s) => s.rxOut);
    const rzFs = legStations.map((s) => s.rzF);
    const rzBs = legStations.map((s) => s.rzB);
    const pats = legStations.map((s) => s.patella);
    const calfs = legStations.map((s) => s.calf);

    const LEG_ROWS = 38;
    const legLoops: number[][] = [legStartLoop];
    const legCenters: Vec3[] = [legRootCenter];

    for (let r = 1; r <= LEG_ROWS; r++) {
      const t = (r - 1) / (LEG_ROWS - 1);
      const lx = evalPchip(ts, cxs, t);
      const ly = evalPchip(ts, ys, t);
      const lz = evalPchip(ts, czs, t);
      const rxI = evalPchip(ts, rxIns, t);
      const rxO = evalPchip(ts, rxOuts, t);
      const rzF = evalPchip(ts, rzFs, t);
      const rzB = evalPchip(ts, rzBs, t);
      const pat = evalPchip(ts, pats, t);
      const clf = evalPchip(ts, calfs, t);

      // Asymmetric anatomical thigh/knee/calf 8-landmark contour
      // Ordered clockwise from front-inner -> front-outer -> outer -> back-outer -> back-inner -> inner
      const ctrl8: Vec2[] = [
        [-rxI * 0.28 * side, rzF * 0.94],
        [rxO * 0.58 * side, rzF * (0.86 + pat * 0.5)],
        [rxO * side, 0],
        [rxO * 0.68 * side, -rzB * (0.78 + clf * 0.35)],
        [-rxI * 0.24 * side, -rzB * (0.94 + clf * 0.45)],
        [-rxI * 0.80 * side, -rzB * 0.64],
        [-rxI * side, 0],
        [-rxI * 0.78 * side, rzF * 0.62],
      ];

      let jA = jHip;
      let wA = 1.0;
      let jB = BONE_PELVIS;
      if (r <= 6) {
        jA = jHip;
        jB = BONE_PELVIS;
        wA = smooth01(r / 6);
      } else if (t < 0.42) {
        jA = jHip;
        jB = jKnee;
        wA = 1.0;
      } else if (t < 0.58) {
        jA = jKnee;
        jB = jHip;
        wA = smooth01((t - 0.42) / 0.16);
      } else if (t < 0.91) {
        jA = jKnee;
        jB = jAnkle;
        wA = 1.0;
      } else {
        jA = jAnkle;
        jB = jKnee;
        wA = smooth01((t - 0.91) / 0.09);
      }

      const blendRoot = r === 1 ? 0.52 : r === 2 ? 0.85 : 1.0;
      const outAmt = 0.88 * (1 - smooth01((t - 0.95) / 0.04));
      const fairW = r === LEG_ROWS ? 0.0 : 1.0;
      const ringIds: number[] = [];

      for (let i = 0; i < LEG_NU; i++) {
        // Exact piecewise alignment with legStartLoop:
        //  0 (front X=0) -> 10 (outer hip) -> 20 (back X=0) -> 21 (inner back saddle) -> 22 (inner front saddle)
        let u: number;
        if (i <= K_SIDE) {
          u = (i / K_SIDE) * 0.25;
        } else if (i <= K_SIDE * 2) {
          u = 0.25 + ((i - K_SIDE) / K_SIDE) * 0.25;
        } else if (i === K_SIDE * 2 + 1) {
          u = 0.68;
        } else {
          u = 0.84;
        }
        const [ox, oz] = evalAnatomicalLoop2D(ctrl8, u);
        let vx = lx + ox;
        let vz = lz + oz;
        let vy = ly;

        if (blendRoot < 1.0) {
          const sId = legStartLoop[i];
          vx = lerp(data.pos[sId * 3], vx, blendRoot);
          vy = lerp(data.pos[sId * 3 + 1], vy, blendRoot);
          vz = lerp(data.pos[sId * 3 + 2], vz, blendRoot);
        }

        const [cr, cg, cb] = sampleBodySkinColor(vx, vy, vz, (vz - lz) / Math.max(1e-4, rzF));
        ringIds.push(pushVertex(vx, vy, vz, cr, cg, cb, outAmt, 1.0, jA, wA, jB, fairW));
      }
      legLoops.push(ringIds);
      legCenters.push([lx, ly, lz]);
    }

    for (let r = 0; r < legLoops.length - 1; r++) {
      const aL = legLoops[r];
      const bL = legLoops[r + 1];
      const cA = legCenters[r];
      const cB = legCenters[r + 1];
      const mcx = (cA[0] + cB[0]) * 0.5;
      const mcy = (cA[1] + cB[1]) * 0.5;
      const mcz = (cA[2] + cB[2]) * 0.5;
      for (let i = 0; i < LEG_NU; i++) {
        const iNext = i + 1 < LEG_NU ? i + 1 : 0;
        pushOrientedBodyTri(data.idx, data.pos, aL[i], aL[iNext], bL[iNext], mcx, mcy, mcz);
        pushOrientedBodyTri(data.idx, data.pos, aL[i], bL[iNext], bL[i], mcx, mcy, mcz);
      }
    }

    // -----------------------------------------------------------------------
    // 3B. SCULPTED ANATOMICAL FEMININE FOOT + MEDIAL ARCH + MALLEOLI + 5 TOES
    //     Built cleanly via multi-rail ARCH_PROFILE & WIDTH_CURVE grounded on floorY
    // -----------------------------------------------------------------------
    const footYaw = side * 0.068;
    const cosY = Math.cos(footYaw);
    const sinY = Math.sin(footYaw);
    const fx0 = cx + side * legAnkleX;
    const fz0 = legAnkleZ;
    const footH = Math.max(0.08, legAnkleY - floorY);
    const footLen = footH * 1.98;
    const footHalfW = footH * 0.43;

    const toFootWorld = (lx: number, ly: number, lz: number): Vec3 => [
      fx0 + lx * cosY + lz * sinY,
      ly,
      fz0 - lx * sinY + lz * cosY,
    ];
    const footPatchCenter = toFootWorld(0, floorY + 0.30 * footH, footLen * 0.14);

    const emitFootSurfacePatch = (
      n: number,
      m: number,
      ptFn: (u: number, v: number) => Vec3,
      colFn: (u: number, v: number) => [number, number, number],
      refCenter: Vec3,
      outAmtFn: (u: number, v: number) => number
    ) => {
      const gridIds: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        for (let j = 0; j <= m; j++) {
          const v = j / m;
          const [vx, vy, vz] = ptFn(u, v);
          const [r, g, b] = colFn(u, v);
          gridIds[i][j] = pushVertex(vx, vy, vz, r, g, b, outAmtFn(u, v), 1.0, jAnkle, 1.0, jKnee, 0.0);
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          const a = gridIds[i][j];
          const b = gridIds[i + 1][j];
          const c = gridIds[i + 1][j + 1];
          const d = gridIds[i][j + 1];
          pushOrientedBodyTri(data.idx, data.pos, a, b, c, refCenter[0], refCenter[1], refCenter[2]);
          pushOrientedBodyTri(data.idx, data.pos, a, c, d, refCenter[0], refCenter[1], refCenter[2]);
        }
      }
    };

    // Rails along foot length v in [0..1] (snug upper ankle nestled cleanly inside lower shin -> heel -> instep -> forefoot)
    const evalFootMain = (u: number, v: number, sole: boolean): Vec3 => {
      const edge = evalOpenRail(WIDTH_CURVE, u)[0];
      const arch = evalOpenRail(ARCH_PROFILE, u)[0];
      const [zMid, halfW, topH, botH] = evalOpenRail(
        [
          [0.01, 0.32, 0.94, 0.72],  // upper ankle tucked completely inside shin (zero lateral lip!)
          [-0.02, 0.39, 0.82, 0.24], // smooth shin-to-talus contour
          [-0.06, 0.54, 0.70, 0.00], // gentle heel transition below ankle
          [0.10, 0.76, 0.62, 0.04],  // midfoot arch
          [0.28, 0.92, 0.44, 0.00],  // forefoot instep
          [0.45, 0.96, 0.28, 0.00],  // metatarsal pad
          [0.50, 0.90, 0.21, 0.02],  // base of toes
        ],
        v
      );
      const lx = edge * halfW * footHalfW * side;
      const archLift = sole ? bell((v - 0.52) / 0.15) * smooth01((-edge + 0.3) / 0.7) * 0.11 * footH : 0;
      const malleolus = !sole ? bell((v - 0.24) / 0.10) * bell((Math.abs(edge) - 0.72) / 0.28) * 0.03 * footH : 0;
      const rimY = floorY + lerp(botH, topH, 0.44) * footH;
      const targetY = floorY + (sole ? botH * footH + archLift : topH * footH + malleolus);
      const ly = lerp(rimY, targetY, arch);
      const lz = zMid * footLen;
      return toFootWorld(lx, ly, lz);
    };

    for (const sole of [false, true]) {
      emitFootSurfacePatch(
        20,
        24,
        (u, v) => evalFootMain(u, v, sole),
        (u, v) => {
          const tendon = !sole ? bell((v - 0.62) / 0.14) * bell((u - 0.38) / 0.26) * 0.08 : 0;
          const ankleBone = !sole ? bell((v - 0.22) / 0.10) * (bell((u - 0.16) / 0.12) + bell((u - 0.84) / 0.12)) * 0.08 : 0;
          const soleShade = sole ? 0.22 * smooth01((v - 0.28) / 0.32) : 0;
          return mix3(palette.skin, warmContourShadow, clamp01(soleShade + tendon + ankleBone));
        },
        footPatchCenter,
        (_u, v) => 0.54 * smooth01((v - 0.32) / 0.18)
      );
    }
    // Seal heel/ankle top & toe-base junction cleanly
    emitFootSurfacePatch(
      20,
      3,
      (u, v) => mix3(evalFootMain(u, 0, true), evalFootMain(u, 0, false), v),
      () => palette.skin,
      footPatchCenter,
      () => 0.0
    );
    emitFootSurfacePatch(
      20,
      3,
      (u, v) => mix3(evalFootMain(u, 1, false), evalFootMain(u, 1, true), v),
      () => palette.skin,
      footPatchCenter,
      () => 0.45
    );

    const toeSpecs = [
      { lat: -0.53, zStart: 0.43, zLen: 0.145, rX: 0.25, rY: 0.145 },
      { lat: -0.15, zStart: 0.44, zLen: 0.132, rX: 0.19, rY: 0.12 },
      { lat: 0.17, zStart: 0.43, zLen: 0.115, rX: 0.175, rY: 0.11 },
      { lat: 0.47, zStart: 0.42, zLen: 0.098, rX: 0.165, rY: 0.102 },
      { lat: 0.72, zStart: 0.40, zLen: 0.082, rX: 0.152, rY: 0.095 },
    ];

    for (let tId = 0; tId < toeSpecs.length; tId++) {
      const sp = toeSpecs[tId];
      const toeCenter = toFootWorld(sp.lat * footHalfW * side, floorY + sp.rY * footH * 0.52, (sp.zStart + sp.zLen * 0.48) * footLen);

      const evalToeSurf = (u: number, v: number, dorsal: boolean): Vec3 => {
        const edge = evalOpenRail(WIDTH_CURVE, u)[0];
        const arch = evalOpenRail(ARCH_PROFILE, u)[0];
        // Plump hemispherical rounded pad curve (zero pointed claw tip!)
        const tipRound = evalOpenRail([[1.00], [0.99], [0.97], [0.93], [0.85], [0.68], [0.06]], v)[0];
        const zCurve = evalOpenRail([[0.0], [0.22], [0.44], [0.65], [0.83], [0.95], [1.00]], v)[0];
        const rx = sp.rX * footHalfW * tipRound;
        const ry = sp.rY * footH * Math.max(0.10, tipRound);
        const lx = sp.lat * footHalfW * side + edge * rx;
        const ly = floorY + (dorsal ? (0.38 + 0.90 * arch) : (0.38 - 0.38 * arch)) * ry;
        const lz = (sp.zStart + sp.zLen * zCurve) * footLen;
        return toFootWorld(lx, ly, lz);
      };

      for (const dorsal of [false, true]) {
        emitFootSurfacePatch(
          10,
          14,
          (u, v) => evalToeSurf(u, v, dorsal),
          (u, v) => {
            const crease = bell((v - 0.48) / 0.06) * bell((u - 0.5) / 0.4) * 0.14;
            const isNail =
              dorsal
                ? smooth01((v - 0.56) / 0.10) *
                  (1 - smooth01((v - 0.84) / 0.08)) *
                  bell((u - 0.5) / 0.24)
                : 0;
            const skinTone = mix3(palette.skin, warmContourShadow, clamp01(0.14 * v + crease));
            return mix3(skinTone, [252, 224, 214], isNail * 0.38);
          },
          toeCenter,
          (_u, v) => 0.32 * smooth01((v - 0.32) / 0.24)
        );
      }
    }
  };

  buildUnifiedLegAndFoot(1);
  buildUnifiedLegAndFoot(0);

  // =========================================================================
  // 4. QUADRATIC MLS FAIRING + X=0 SYMMETRY SNAP + GPU BUFFER BUILD
  // =========================================================================
  const vCount = data.pos.length / 3;
  const restPosRaw = new Float32Array(data.pos);
  const fairMaskArr = new Float32Array(data.fairMask);
  const fairedPos = applyMlsQuadraticFairing(restPosRaw, data.idx, {
    sigmaMeters: 0.048 * U,
    strength: 0.48,
    passes: 3,
    mask: fairMaskArr,
  });

  // Preserve exact X=0 centerline alignment on midline vertices
  for (let i = 0; i < vCount; i++) {
    if (fairMaskArr[i] > 0.5 && Math.abs(restPosRaw[i * 3] - cx) < 1e-5) {
      fairedPos[i * 3] = cx;
    }
  }

  const posAttr = new THREE.Float32BufferAttribute(new Float32Array(fairedPos), 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
  geo.setAttribute('aOutlineScale', new THREE.Float32BufferAttribute(data.out, 1));
  geo.setAttribute('aSkinShade', new THREE.Float32BufferAttribute(data.shade, 1));
  geo.setIndex(data.idx);
  geo.computeVertexNormals();
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const restNorm = new Float32Array(normAttr.array as Float32Array);

  const joint0 = new Uint8Array(data.j0);
  const weight0 = new Float32Array(data.w0);
  const joint1 = new Uint8Array(data.j1);
  const weight1 = new Float32Array(data.w1);

  const bodyMesh = new THREE.Mesh(geo, material);
  const bodyOutline = new THREE.Mesh(geo, outlineMaterial);
  bodyMesh.frustumCulled = false;
  bodyOutline.frustumCulled = false;

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', posAttr);
  wireGeo.setIndex(new THREE.BufferAttribute(buildWireEdges(data.idx), 1));
  const wireMesh = new THREE.LineSegments(wireGeo, wireMaterial);
  wireMesh.visible = false;
  wireMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(bodyOutline, bodyMesh, wireMesh);

  // Pre-allocated CPU LBS buffers (zero per-frame heap allocations!)
  const localQuats = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
  const worldPos = Array.from({ length: BONE_COUNT }, () => new THREE.Vector3());
  const worldQuat = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
  const skinMat = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
  const _rel = new THREE.Vector3();
  const _tmpEul = new THREE.Euler();
  const _tmpInv = new THREE.Matrix4();
  const _invBind = Array.from({ length: BONE_COUNT }, (_, b) =>
    new THREE.Matrix4().makeTranslation(-bonePos[b][0], -bonePos[b][1], -bonePos[b][2])
  );
  const _rootOffset = new THREE.Vector3();
  let lastPoseSignature = '';

  const setJointEuler = (bone: number, rx: number, ry: number, rz: number) => {
    _tmpEul.set(rx, ry, rz, 'XYZ');
    localQuats[bone].setFromEuler(_tmpEul);
  };

  const updateBodyPose = ({ action, timeSec, headAttachGroup }: LunaBodyPoseInput) => {
    const breath = Math.sin(timeSec * 2.1);
    const sig = `${action}_${timeSec.toFixed(3)}`;
    if (sig === lastPoseSignature) return;
    lastPoseSignature = sig;

    for (let b = 0; b < BONE_COUNT; b++) localQuats[b].identity();
    _rootOffset.set(0, 0, 0);

    if (action === 'idle') {
      setJointEuler(BONE_SPINE, breath * 0.010, 0, 0);
      setJointEuler(BONE_CHEST, -breath * 0.012, 0, 0);
      setJointEuler(BONE_NECK, breath * 0.006, 0, 0);
      setJointEuler(BONE_SHOULDER_L, 0, 0, 0.010 + breath * 0.008);
      setJointEuler(BONE_SHOULDER_R, 0, 0, -0.010 - breath * 0.008);
      setJointEuler(BONE_ELBOW_L, -0.04, 0, -0.02);
      setJointEuler(BONE_ELBOW_R, -0.04, 0, 0.02);
    } else if (action === 'walk') {
      const ph = timeSec * 4.2;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const bob = Math.abs(c) * 0.040 * U;

      _rootOffset.set(c * 0.020 * U, -0.022 * U + bob, 0);
      setJointEuler(BONE_PELVIS, 0.03, s * 0.11, -c * 0.04);
      setJointEuler(BONE_SPINE, 0.02, -s * 0.07, c * 0.025);
      setJointEuler(BONE_CHEST, 0.01, -s * 0.09, c * 0.025);
      setJointEuler(BONE_NECK, -0.02, s * 0.04, 0);
      setJointEuler(BONE_HEAD, -0.01, s * 0.04, 0);

      const hipL = -s * 0.42;
      const hipR = s * 0.42;
      const kneeL = Math.max(0.05, c * 0.48 + 0.18 * (1 + s));
      const kneeR = Math.max(0.05, -c * 0.48 + 0.18 * (1 - s));
      setJointEuler(BONE_HIP_L, hipL, 0, 0.02);
      setJointEuler(BONE_KNEE_L, kneeL, 0, 0);
      setJointEuler(BONE_ANKLE_L, -kneeL * 0.45 - hipL * 0.35, 0, 0);

      setJointEuler(BONE_HIP_R, hipR, 0, -0.02);
      setJointEuler(BONE_KNEE_R, kneeR, 0, 0);
      setJointEuler(BONE_ANKLE_R, -kneeR * 0.45 - hipR * 0.35, 0, 0);

      setJointEuler(BONE_SHOULDER_L, s * 0.36, 0, 0.04);
      setJointEuler(BONE_ELBOW_L, -0.26 - Math.max(0, -s) * 0.25, 0, 0);
      setJointEuler(BONE_SHOULDER_R, -s * 0.36, 0, -0.04);
      setJointEuler(BONE_ELBOW_R, -0.26 - Math.max(0, s) * 0.25, 0, 0);
    } else if (action === 'arms') {
      const wave = 0.5 - 0.5 * Math.cos(timeSec * 2.4);
      const lift = lerp(0.28, 0.92, wave);
      setJointEuler(BONE_SPINE, -0.025 * wave, 0, 0);
      setJointEuler(BONE_CHEST, -0.035 * wave, 0, 0);
      setJointEuler(BONE_SHOULDER_L, -0.08 * wave, 0.06 * wave, lift);
      setJointEuler(BONE_ELBOW_L, -0.14 - 0.16 * wave, 0, -0.06 * wave);
      setJointEuler(BONE_SHOULDER_R, -0.08 * wave, -0.06 * wave, -lift);
      setJointEuler(BONE_ELBOW_R, -0.14 - 0.16 * wave, 0, 0.06 * wave);
    }

    for (let b = 0; b < BONE_COUNT; b++) {
      const p = BONE_PARENTS[b];
      if (p < 0) {
        worldPos[b].set(
          bonePos[b][0] + _rootOffset.x,
          bonePos[b][1] + _rootOffset.y,
          bonePos[b][2] + _rootOffset.z
        );
        worldQuat[b].copy(localQuats[b]);
      } else {
        _rel.set(
          bonePos[b][0] - bonePos[p][0],
          bonePos[b][1] - bonePos[p][1],
          bonePos[b][2] - bonePos[p][2]
        );
        _rel.applyQuaternion(worldQuat[p]);
        worldPos[b].copy(worldPos[p]).add(_rel);
        worldQuat[b].copy(worldQuat[p]).multiply(localQuats[b]);
      }
      _tmpInv.compose(worldPos[b], worldQuat[b], _rel.set(1, 1, 1));
      skinMat[b].multiplyMatrices(_tmpInv, _invBind[b]);
    }

    const headMat = skinMat[BONE_HEAD];
    headAttachGroup.matrixAutoUpdate = false;
    headAttachGroup.matrix.copy(headMat);
    headAttachGroup.matrixWorldNeedsUpdate = true;

    const dstPos = posAttr.array as Float32Array;
    const dstNorm = normAttr.array as Float32Array;
    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const rx = fairedPos[i3];
      const ry = fairedPos[i3 + 1];
      const rz = fairedPos[i3 + 2];
      const nx = restNorm[i3];
      const ny = restNorm[i3 + 1];
      const nz = restNorm[i3 + 2];

      const bA = joint0[i];
      const wA = weight0[i];
      const mA = skinMat[bA].elements;

      if (wA >= 0.999) {
        dstPos[i3] = mA[0] * rx + mA[4] * ry + mA[8] * rz + mA[12];
        dstPos[i3 + 1] = mA[1] * rx + mA[5] * ry + mA[9] * rz + mA[13];
        dstPos[i3 + 2] = mA[2] * rx + mA[6] * ry + mA[10] * rz + mA[14];
        dstNorm[i3] = mA[0] * nx + mA[4] * ny + mA[8] * nz;
        dstNorm[i3 + 1] = mA[1] * nx + mA[5] * ny + mA[9] * nz;
        dstNorm[i3 + 2] = mA[2] * nx + mA[6] * ny + mA[10] * nz;
      } else {
        const bB = joint1[i];
        const wB = weight1[i];
        const mB = skinMat[bB].elements;
        dstPos[i3] =
          (mA[0] * rx + mA[4] * ry + mA[8] * rz + mA[12]) * wA +
          (mB[0] * rx + mB[4] * ry + mB[8] * rz + mB[12]) * wB;
        dstPos[i3 + 1] =
          (mA[1] * rx + mA[5] * ry + mA[9] * rz + mA[13]) * wA +
          (mB[1] * rx + mB[5] * ry + mB[9] * rz + mB[13]) * wB;
        dstPos[i3 + 2] =
          (mA[2] * rx + mA[6] * ry + mA[10] * rz + mA[14]) * wA +
          (mB[2] * rx + mB[6] * ry + mB[10] * rz + mB[14]) * wB;
        dstNorm[i3] =
          (mA[0] * nx + mA[4] * ny + mA[8] * nz) * wA +
          (mB[0] * nx + mB[4] * ny + mB[8] * nz) * wB;
        dstNorm[i3 + 1] =
          (mA[1] * nx + mA[5] * ny + mA[9] * nz) * wA +
          (mB[1] * nx + mB[5] * ny + mB[9] * nz) * wB;
        dstNorm[i3 + 2] =
          (mA[2] * nx + mA[6] * ny + mA[10] * nz) * wA +
          (mB[2] * nx + mB[6] * ny + mB[10] * nz) * wB;
      }
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  return {
    group,
    floorY,
    updateBodyPose,
    setVisualStyle: (style: FinalizedVisualStyle) => {
      wireMesh.visible = style === 'wire';
      bodyOutline.visible = style === 'cel';
    },
    setShowOutline: (show: boolean) => {
      bodyOutline.visible = show;
    },
    dispose: () => {
      geo.dispose();
      wireGeo.dispose();
    },
    stats: {
      vertices: vCount,
      triangles: data.idx.length / 3,
    },
  };
}
