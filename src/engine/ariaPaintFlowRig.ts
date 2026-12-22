import * as THREE from 'three';
import {
  EXPERIMENT_UNIT,
  FEMALE_JACKET_ZIP_BOT_Y,
  FEMALE_JACKET_ZIP_TOP_Y,
  type ExperimentAction,
  type ExperimentGroup,
  type ExperimentRigPoseState,
  type MotionSample,
  sampleFemaleJacketHemAnchor,
  sampleFemaleJacketZipperCenter,
  sampleFemaleJacketZipperTabCenter,
} from './experimentIdentityEngine';
import { sampleCentripetalCurve3D } from './studioFidelityToolkit';

/**
 * Aria Paint-Flow Rig ("Rig Pensando em Tintas" — ZERO THREE.Bone, ZERO Skeleton, ZERO LBS).
 *
 * Instead of bending rigid stick bones at hinge joints, every paint droplet on Aria's body,
 * hands, hair, and burgundy zippered jacket is parameterized along continuous 3D Brushstroke
 * Curves (Spine Flow, Left/Right Arm Brushstrokes, 10 Calligraphic Finger Ink-Strokes, and
 * Jacket Front Lapel Paint-Parting Ribbons) using twist-free Parallel-Transport (Bishop) frames.
 *
 * All 180 live flow-frame matrices are packed into a single 4×192 RGBA Float GPU DataTexture
 * (`uFlowTex`) so Aria's 600k+ spatial pigment drops and sculpted 5-finger hands reposition
 * directly on the GPU at 60 FPS with zero shoulder holes, zero elbow pinches, and optional
 * painterly brushstroke velocity smear.
 */

const FEMALE_FLOOR = 1092;

const SPINE_STEPS = 32; // Rows 0..31 (y = 580 pelvis -> y = 248 neck)
const ROW_HEAD = 32; // Row 32: Head tip frame
const ROW_IDENTITY = 33; // Row 33: Ground-pinned sole identity
const ARM_L_BASE = 34; // Rows 34..65 (32 stations)
const ARM_R_BASE = 66; // Rows 66..97 (32 stations)
const ARM_STEPS = 32;
const FINGER_L_BASE = 98; // Rows 98..137 (5 fingers × 8 stations)
const FINGER_R_BASE = 138; // Rows 138..177 (5 fingers × 8 stations)
const FINGER_STEPS = 8;
const VEL_BASE = 178; // Rows 178..183: Painterly velocity smear vectors
const FLOW_TEX_H = 192;

const clamp = (x: number, lo = 0, hi = 1): number => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
const ramp = (t: number, a: number, b: number): number => smooth((t - a) / Math.max(0.0001, b - a));
const phase = (t: number, a: number, b: number, c: number, d: number): number =>
  ramp(t, a, b) * (1 - ramp(t, c, d));
const gauss = (t: number, c: number, w: number): number => Math.exp(-Math.pow((t - c) / w, 2));

const toWorld = (x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 =>
  out.set(x * EXPERIMENT_UNIT, (FEMALE_FLOOR - y) * EXPERIMENT_UNIT, z * EXPERIMENT_UNIT);

// Aria's exact rest finger centerline rails (mirrors femaleExtremitiesV1.ts FEMALE_FINGER_RAILS)
const REST_FINGER_RAILS: readonly (readonly [number, number, number])[][] = [
  // 0: Thumb
  [
    [155.0, 588.0, 5.8],
    [163.0, 595.0, 7.0],
    [170.2, 602.4, 8.0],
    [176.2, 609.0, 8.8],
    [181.0, 614.6, 9.4],
    [184.4, 619.0, 9.8],
    [186.4, 621.8, 10.1],
    [187.5, 623.2, 10.2],
  ],
  // 1: Index
  [
    [160.8, 610.0, 4.6],
    [164.6, 621.0, 5.1],
    [167.8, 631.5, 5.6],
    [170.6, 640.5, 6.2],
    [173.0, 647.8, 6.8],
    [174.6, 653.0, 7.2],
    [175.4, 655.8, 7.5],
    [175.8, 657.2, 7.6],
  ],
  // 2: Middle
  [
    [152.2, 613.0, 4.6],
    [154.0, 626.0, 5.0],
    [155.8, 638.0, 5.5],
    [157.4, 648.0, 6.0],
    [158.8, 656.0, 6.6],
    [159.8, 661.8, 7.1],
    [160.4, 665.0, 7.4],
    [160.7, 666.5, 7.5],
  ],
  // 3: Ring
  [
    [143.6, 612.2, 4.6],
    [143.8, 624.8, 5.0],
    [144.0, 636.0, 5.5],
    [144.3, 645.2, 6.0],
    [144.6, 652.5, 6.5],
    [144.9, 657.8, 7.0],
    [145.1, 660.5, 7.3],
    [145.2, 662.0, 7.4],
  ],
  // 4: Pinky
  [
    [136.4, 608.0, 4.8],
    [134.8, 618.4, 5.2],
    [133.4, 628.0, 5.7],
    [132.2, 636.0, 6.2],
    [131.2, 642.2, 6.7],
    [130.4, 646.6, 7.1],
    [130.0, 648.9, 7.4],
    [129.8, 650.2, 7.5],
  ],
];

// Aria's exact rest arm stroke knots in Aria units (Left side +1; Right mirrors X)
const ARM_REST_KNOTS: readonly [number, number, number][] = [
  [58, 294, -3], // Clavicle-deltoid blend root
  [80, 304, -4], // Shoulder / deltoid crest
  [97, 372, -4], // Mid upper arm
  [115, 440, -4], // Elbow
  [127, 500, -1], // Mid forearm
  [140, 558, 2], // Wrist
];

function evalCatmullOpen(pts: readonly THREE.Vector3[], t: number, out: THREE.Vector3): THREE.Vector3 {
  return sampleCentripetalCurve3D(pts, t, out, 0.5);
}

interface StrokeFrame {
  origin: THREE.Vector3;
  T: THREE.Vector3;
  N: THREE.Vector3;
  B: THREE.Vector3;
}

function makeEmptyFrames(count: number): StrokeFrame[] {
  return Array.from({ length: count }, () => ({
    origin: new THREE.Vector3(),
    T: new THREE.Vector3(0, -1, 0),
    N: new THREE.Vector3(0, 0, 1),
    B: new THREE.Vector3(1, 0, 0),
  }));
}

// Scratch vectors for zero-GC Bishop parallel transport
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vAxis = new THREE.Vector3();
const _qStep = new THREE.Quaternion();
const _mRestInv = new THREE.Matrix4();
const _mPose = new THREE.Matrix4();
const _mTmp = new THREE.Matrix4();
const _mTmp2 = new THREE.Matrix4();
const _eulTmp = new THREE.Euler();
const _ptTmp = new THREE.Vector3();
const _ptTmp2 = new THREE.Vector3();
const _ptTmp3 = new THREE.Vector3();

function computeBishopFrames(
  curvePts: readonly THREE.Vector3[],
  initialN: THREE.Vector3,
  outFrames: StrokeFrame[],
  twistFn?: (t01: number) => number
) {
  const n = curvePts.length;
  for (let i = 0; i < n; i++) {
    const f = outFrames[i];
    f.origin.copy(curvePts[i]);
    if (i === 0) {
      f.T.subVectors(curvePts[1], curvePts[0]).normalize();
    } else if (i === n - 1) {
      f.T.subVectors(curvePts[n - 1], curvePts[n - 2]).normalize();
    } else {
      f.T.subVectors(curvePts[i + 1], curvePts[i - 1]).normalize();
    }
  }

  // Initial orthogonal normal N0
  const f0 = outFrames[0];
  f0.N.copy(initialN).addScaledVector(f0.T, -initialN.dot(f0.T));
  if (f0.N.lengthSq() < 1e-6) f0.N.set(0, 0, 1).addScaledVector(f0.T, -f0.T.z);
  f0.N.normalize();
  f0.B.crossVectors(f0.T, f0.N).normalize();

  // Twist-free Parallel Transport along brushstroke
  for (let i = 1; i < n; i++) {
    const prev = outFrames[i - 1];
    const cur = outFrames[i];
    const dot = clamp(prev.T.dot(cur.T), -1, 1);
    if (dot > 0.99999) {
      cur.N.copy(prev.N);
    } else {
      _vAxis.crossVectors(prev.T, cur.T);
      const len = _vAxis.length();
      if (len < 1e-6) {
        cur.N.copy(prev.N);
      } else {
        _vAxis.divideScalar(len);
        _qStep.setFromAxisAngle(_vAxis, Math.acos(dot));
        cur.N.copy(prev.N).applyQuaternion(_qStep);
      }
    }
    cur.N.addScaledVector(cur.T, -cur.N.dot(cur.T)).normalize();
    cur.B.crossVectors(cur.T, cur.N).normalize();
  }

  // Optional smooth calligraphic twist distribution around T
  if (twistFn) {
    for (let i = 0; i < n; i++) {
      const ang = twistFn(i / Math.max(1, n - 1));
      if (Math.abs(ang) < 1e-6) continue;
      const cur = outFrames[i];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      _vA.copy(cur.N).multiplyScalar(ca).addScaledVector(cur.B, sa);
      _vB.copy(cur.B).multiplyScalar(ca).addScaledVector(cur.N, -sa);
      cur.N.copy(_vA).normalize();
      cur.B.copy(_vB).normalize();
    }
  }
}

// Exact rigid transform mapping Rest Bishop Frame -> Posed Bishop Frame
function computeFrameTransport(restF: StrokeFrame, poseF: StrokeFrame, outMat: THREE.Matrix4) {
  // M_rest = [T_r, N_r, B_r, O_r], orthonormal rotation -> inverse is transpose!
  const tr = restF.T;
  const nr = restF.N;
  const br = restF.B;
  const or = restF.origin;
  _mRestInv.set(
    tr.x, tr.y, tr.z, -(tr.x * or.x + tr.y * or.y + tr.z * or.z),
    nr.x, nr.y, nr.z, -(nr.x * or.x + nr.y * or.y + nr.z * or.z),
    br.x, br.y, br.z, -(br.x * or.x + br.y * or.y + br.z * or.z),
    0, 0, 0, 1
  );
  const tp = poseF.T;
  const np = poseF.N;
  const bp = poseF.B;
  const op = poseF.origin;
  _mPose.set(
    tp.x, np.x, bp.x, op.x,
    tp.y, np.y, bp.y, op.y,
    tp.z, np.z, bp.z, op.z,
    0, 0, 0, 1
  );
  outMat.multiplyMatrices(_mPose, _mRestInv);
}

// 2-arc geometric elbow locator in the brushstroke plane (exact length conservation, zero bone hierarchy!)
function solveStrokeElbow(
  shoulder: THREE.Vector3,
  wrist: THREE.Vector3,
  pole: THREE.Vector3,
  l1: number,
  l2: number,
  outElbow: THREE.Vector3
) {
  _vA.subVectors(wrist, shoulder);
  const distRaw = _vA.length();
  const maxD = (l1 + l2) * 0.996;
  const minD = Math.abs(l1 - l2) + 0.004;
  const d = clamp(distRaw, minD, maxD);
  if (distRaw > 1e-6) _vA.divideScalar(distRaw);
  else _vA.set(0, -1, 0);

  // Tangent projection onto pole plane
  _vB.subVectors(pole, shoulder);
  _vB.addScaledVector(_vA, -_vB.dot(_vA));
  if (_vB.lengthSq() < 1e-8) _vB.set(0, 0, -1);
  _vB.normalize();

  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const perp = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  outElbow.copy(shoulder).addScaledVector(_vA, along).addScaledVector(_vB, perp);
}

export interface AriaPaintFlowFrameState {
  zipOpen: number;
  zipPullTilt: number;
  zipFlutter: number;
  zipHold: number;
  zipTravel: number;
  zipPull: number;
  armElbowBend: [number, number];
  lapelLag: number;
  pinchRight: number;
  pinchLeft: number;
  faceOverride?: {
    blink?: number;
    gaze?: number;
    open?: number;
    smile?: number;
  };
  lean: number;
  travel: number;
}

export interface AriaPaintFlowRig {
  flowTex: THREE.DataTexture;
  uSmear: { value: number };
  headMatrix: THREE.Matrix4;
  torsoMatrix: THREE.Matrix4;
  neckPivotRest: THREE.Vector3;
  handCenterWorld: (side: 1 | -1, out: THREE.Vector3) => THREE.Vector3;
  zipperTabWorld: (out: THREE.Vector3) => THREE.Vector3;
  buildFlowBinding: (rest: Float32Array, groups: ExperimentGroup[], extraStart: number) => Float32Array;
  update: (action: ExperimentAction, timeSec: number, state: ExperimentRigPoseState) => AriaPaintFlowFrameState;
  evalMatrixAtFlow: (
    px: number,
    py: number,
    pz: number,
    flowX: number,
    flowY: number,
    flowZ: number,
    flowW: number,
    out: THREE.Vector3
  ) => THREE.Vector3;
  evalWardrobePoint: (
    px: number,
    py: number,
    pz: number,
    zone: string,
    out: THREE.Vector3
  ) => THREE.Vector3;
  syncCpu: (rest: Float32Array, binding: Float32Array, out: Float32Array) => void;
  getOverlayCurves: () => {
    spine: THREE.Vector3[];
    armL: THREE.Vector3[];
    armR: THREE.Vector3[];
    fingersL: THREE.Vector3[][];
    fingersR: THREE.Vector3[][];
    zipRail: THREE.Vector3[];
    zipTab: THREE.Vector3;
    lapelL: THREE.Vector3[];
    lapelR: THREE.Vector3[];
  };
  dispose: () => void;
}

export const PAINT_FLOW_GLSL = `
uniform sampler2D uFlowTex;
uniform float uSmear;
attribute vec4 aFlow;

mat4 readFlowRow(float row) {
  float v = (row + 0.5) / 192.0;
  return mat4(
    texture2D(uFlowTex, vec2(0.125, v)),
    texture2D(uFlowTex, vec2(0.375, v)),
    texture2D(uFlowTex, vec2(0.625, v)),
    texture2D(uFlowTex, vec2(0.875, v))
  );
}

vec3 evalFlowSpline(float baseRow, float maxStep, float sIdx, vec4 p) {
  float clamped = clamp(sIdx, 0.0, maxStep);
  float k0 = floor(clamped);
  float k1 = min(maxStep, k0 + 1.0);
  float f = clamped - k0;
  vec3 p0 = (readFlowRow(baseRow + k0) * p).xyz;
  if (f < 0.0001) return p0;
  vec3 p1 = (readFlowRow(baseRow + k1) * p).xyz;
  return mix(p0, p1, f);
}

vec3 evalPaintFlow(vec3 pos, vec4 fl) {
  vec4 p = vec4(pos, 1.0);
  float mode = floor(fl.x + 0.5);
  vec3 outPos = pos;
  float smearGroup = -1.0;

  if (mode < 0.5) {
    // 0: Head tip of neck brushstroke
    vec3 pHead = (readFlowRow(32.0) * p).xyz;
    if (fl.w > 0.001) {
      vec3 pNeck = evalFlowSpline(0.0, 31.0, fl.y, p);
      outPos = mix(pHead, pNeck, fl.w);
    } else {
      outPos = pHead;
    }
  } else if (mode < 1.5) {
    // 1: Spine brushstroke (with optional wet-paint deltoid feather into L/R arm brushstroke!)
    vec3 pSpine = evalFlowSpline(0.0, 31.0, fl.y, p);
    if (abs(fl.z) > 0.01 && fl.w > 0.001) {
      float armBase = fl.z > 0.0 ? 34.0 : 66.0;
      float armStation = abs(fl.z) - 1.0;
      vec3 pArm = evalFlowSpline(armBase, 31.0, armStation, p);
      outPos = mix(pSpine, pArm, fl.w);
      smearGroup = fl.z > 0.0 ? 1.0 : 2.0;
    } else {
      outPos = pSpine;
    }
  } else if (mode < 2.5) {
    // 2: Ground-pinned leg flow (smooth anchor at Y=0 -> pelvis row 0)
    vec3 pPelvis = (readFlowRow(0.0) * p).xyz;
    outPos = mix(pos, pPelvis, fl.y);
  } else if (mode < 4.5) {
    // 3: Left Arm brushstroke (34..65), 4: Right Arm brushstroke (66..97)
    float armBase = mode < 3.5 ? 34.0 : 66.0;
    vec3 pArm = evalFlowSpline(armBase, 31.0, fl.y, p);
    if (fl.w < 0.999) {
      vec3 pSpine = evalFlowSpline(0.0, 31.0, fl.z, p);
      outPos = mix(pSpine, pArm, fl.w);
    } else {
      outPos = pArm;
    }
    smearGroup = mode < 3.5 ? 1.0 : 2.0;
  } else {
    // 5: Left Hand calligraphic finger strokes (98..137), 6: Right Hand (138..177)
    float isRight = mode > 5.5 ? 1.0 : 0.0;
    float fingerBase = (isRight > 0.5 ? 138.0 : 98.0) + floor(fl.z + 0.5) * 8.0;
    vec3 pFinger = evalFlowSpline(fingerBase, 7.0, fl.y, p);
    if (fl.w < 0.999) {
      float wristRow = isRight > 0.5 ? 97.0 : 65.0;
      vec3 pPalm = (readFlowRow(wristRow) * p).xyz;
      outPos = mix(pPalm, pFinger, fl.w);
    } else {
      outPos = pFinger;
    }
    smearGroup = isRight > 0.5 ? 2.0 : 1.0;
  }

  // Optional painterly brushstroke velocity smear on fast arm sweeps (hash-dithered trailing pigment drops)
  if (uSmear > 0.001 && smearGroup > 0.5) {
    float vRow = (178.0 + smearGroup + 0.5) / 192.0;
    vec4 vel = texture2D(uFlowTex, vec2(0.125, vRow));
    float h = fract(sin(dot(pos.xy * 137.3 + pos.z * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
    float trail = smoothstep(0.68, 1.0, h) * uSmear * vel.w;
    outPos -= vel.xyz * trail * 0.48;
  }

  return outPos;
}
`;

export function createPaintFlowPointMaterial(rig: AriaPaintFlowRig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      scale: { value: 1 },
      uFlowTex: { value: rig.flowTex },
      uSmear: rig.uSmear,
    },
    vertexShader: `
    attribute float diameter;
    attribute vec3 pigment;
    uniform float scale;
    varying vec3 ink;
    ${PAINT_FLOW_GLSL}
    void main() {
      ink = pigment;
      vec3 posed = evalPaintFlow(position, aFlow);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
      gl_PointSize = max(1.8, diameter * scale + 0.65);
    }`,
    fragmentShader: `
    varying vec3 ink;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      if (dot(uv, uv) > 0.25) discard;
      gl_FragColor = vec4(ink, 1.0);
    }`,
  });
}

export function createPaintFlowMeshMaterial(rig: AriaPaintFlowRig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uFlowTex: { value: rig.flowTex },
      uSmear: rig.uSmear,
    },
    vertexShader: `
    attribute vec3 pigment;
    varying vec3 ink;
    ${PAINT_FLOW_GLSL}
    void main() {
      ink = pigment;
      vec3 posed = evalPaintFlow(position, aFlow);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
    }`,
    fragmentShader: `
    varying vec3 ink;
    void main() {
      gl_FragColor = vec4(ink, 1.0);
    }`,
  });
}

export function createAriaPaintFlowRig(): AriaPaintFlowRig {
  const texData = new Float32Array(4 * FLOW_TEX_H * 4);
  const flowTex = new THREE.DataTexture(texData, 4, FLOW_TEX_H, THREE.RGBAFormat, THREE.FloatType);
  flowTex.minFilter = THREE.NearestFilter;
  flowTex.magFilter = THREE.NearestFilter;
  flowTex.generateMipmaps = false;

  const mats: THREE.Matrix4[] = Array.from({ length: FLOW_TEX_H }, () => new THREE.Matrix4());
  const headMatrix = mats[ROW_HEAD];
  const torsoMatrix = new THREE.Matrix4();
  const uSmear = { value: 0.55 };

  const writeRow = (row: number, m: THREE.Matrix4) => {
    const e = m.elements;
    const base = row * 16;
    for (let k = 0; k < 16; k++) texData[base + k] = e[k];
  };

  // Precompute rest arm brushstroke curves & Bishop frames (Left = side 0 (+1), Right = side 1 (-1))
  const armRestPts: [THREE.Vector3[], THREE.Vector3[]] = [[], []];
  const armPosePts: [THREE.Vector3[], THREE.Vector3[]] = [[], []];
  const armRestFrames: [StrokeFrame[], StrokeFrame[]] = [makeEmptyFrames(ARM_STEPS), makeEmptyFrames(ARM_STEPS)];
  const armPoseFrames: [StrokeFrame[], StrokeFrame[]] = [makeEmptyFrames(ARM_STEPS), makeEmptyFrames(ARM_STEPS)];
  const armKnotsRest: [THREE.Vector3[], THREE.Vector3[]] = [[], []];
  const armKnotsPose: [THREE.Vector3[], THREE.Vector3[]] = [[], []];

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const s = sideIdx === 0 ? 1 : -1;
    for (const [kx, ky, kz] of ARM_REST_KNOTS) {
      armKnotsRest[sideIdx].push(toWorld(kx * s, ky, kz));
      armKnotsPose[sideIdx].push(toWorld(kx * s, ky, kz));
    }
    for (let k = 0; k < ARM_STEPS; k++) {
      const t = k / (ARM_STEPS - 1);
      const p = evalCatmullOpen(armKnotsRest[sideIdx], t, new THREE.Vector3());
      armRestPts[sideIdx].push(p);
      armPosePts[sideIdx].push(p.clone());
    }
    computeBishopFrames(armRestPts[sideIdx], new THREE.Vector3(0, 0, 1), armRestFrames[sideIdx]);
    computeBishopFrames(armPosePts[sideIdx], new THREE.Vector3(0, 0, 1), armPoseFrames[sideIdx]);
  }

  // Exact segment lengths in meters (shoulder [1] -> elbow [3] -> wrist [5])
  const L_UPPER = armKnotsRest[0][1].distanceTo(armKnotsRest[0][3]);
  const L_LOWER = armKnotsRest[0][3].distanceTo(armKnotsRest[0][5]);

  // Precompute rest finger calligraphic stroke frames (5 fingers × 8 slices per hand, in world rest coords!)
  const fingerRestPts: THREE.Vector3[][][] = [[], []];
  const fingerPosePts: THREE.Vector3[][][] = [[], []];
  const fingerRestFrames: StrokeFrame[][][] = [[], []];
  const fingerPoseFrames: StrokeFrame[][][] = [[], []];
  const fingerRestLengths: [number[], number[]] = [[], []];

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const s = sideIdx === 0 ? 1 : -1;
    for (let f = 0; f < 5; f++) {
      const pts: THREE.Vector3[] = [];
      const pPts: THREE.Vector3[] = [];
      const rail = REST_FINGER_RAILS[f];
      let totalLen = 0;
      for (let k = 0; k < FINGER_STEPS; k++) {
        const pt = toWorld(rail[k][0] * s, rail[k][1], rail[k][2]);
        pts.push(pt);
        pPts.push(pt.clone());
        if (k > 0) totalLen += pt.distanceTo(pts[k - 1]);
      }
      fingerRestPts[sideIdx].push(pts);
      fingerPosePts[sideIdx].push(pPts);
      fingerRestLengths[sideIdx].push(totalLen);
      const rf = makeEmptyFrames(FINGER_STEPS);
      const pf = makeEmptyFrames(FINGER_STEPS);
      computeBishopFrames(pts, new THREE.Vector3(0, 0, 1), rf);
      computeBishopFrames(pPts, new THREE.Vector3(0, 0, 1), pf);
      fingerRestFrames[sideIdx].push(rf);
      fingerPoseFrames[sideIdx].push(pf);
    }
  }

  // Spine rest curve points (32 stations y = 580 -> 248) for overlay & matrix building
  const spineRestPts: THREE.Vector3[] = [];
  const spinePosePts: THREE.Vector3[] = [];
  for (let k = 0; k < SPINE_STEPS; k++) {
    const t = k / (SPINE_STEPS - 1);
    const y = lerp(580, 248, t);
    const z = lerp(-5, -6, t) + 3.2 * Math.sin(t * Math.PI);
    const p = toWorld(0, y, z);
    spineRestPts.push(p);
    spinePosePts.push(p.clone());
  }
  const neckPivotRest = toWorld(0, 248, -6);

  // Zipper overlay & live tab tracking
  const liveZipTabWorld = new THREE.Vector3();
  const overlayZipRail: THREE.Vector3[] = Array.from({ length: 16 }, () => new THREE.Vector3());
  const overlayLapelL: THREE.Vector3[] = Array.from({ length: 12 }, () => new THREE.Vector3());
  const overlayLapelR: THREE.Vector3[] = Array.from({ length: 12 }, () => new THREE.Vector3());

  // Previous wrist world positions for subtle painterly velocity smear
  const prevWrist: [THREE.Vector3, THREE.Vector3] = [
    armRestPts[0][ARM_STEPS - 1].clone(),
    armRestPts[1][ARM_STEPS - 1].clone(),
  ];
  const wristVel: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  let prevSampleTime = -1;
  let lapelLagVal = 0;
  let prevZipOpen = 0;

  // Project a 3D world point onto rest arm brushstroke curve (returns station float in [0, ARM_STEPS-1])
  function projectOntoArmRest(sideIdx: 0 | 1, px: number, py: number, pz: number): number {
    const pts = armRestPts[sideIdx];
    let bestSeg = 0;
    let bestFrac = 0;
    let bestD2 = Infinity;
    for (let k = 0; k < ARM_STEPS - 1; k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len2 = dx * dx + dy * dy + dz * dz;
      const t = len2 > 1e-10 ? clamp(((px - a.x) * dx + (py - a.y) * dy + (pz - a.z) * dz) / len2, 0, 1) : 0;
      const cx = a.x + dx * t - px;
      const cy = a.y + dy * t - py;
      const cz = a.z + dz * t - pz;
      const d2 = cx * cx + cy * cy + cz * cz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestSeg = k;
        bestFrac = t;
      }
    }
    return bestSeg + bestFrac;
  }

  // Project a hand vertex onto nearest rest finger stroke
  function projectOntoFingerRest(
    sideIdx: 0 | 1,
    px: number,
    py: number,
    pz: number
  ): { finger: number; station: number; dist: number } {
    let bestF = 0;
    let bestS = 0;
    let bestD2 = Infinity;
    for (let f = 0; f < 5; f++) {
      const pts = fingerRestPts[sideIdx][f];
      for (let k = 0; k < FINGER_STEPS - 1; k++) {
        const a = pts[k];
        const b = pts[k + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const len2 = dx * dx + dy * dy + dz * dz;
        const t = len2 > 1e-10 ? clamp(((px - a.x) * dx + (py - a.y) * dy + (pz - a.z) * dz) / len2, 0, 1) : 0;
        const cx = a.x + dx * t - px;
        const cy = a.y + dy * t - py;
        const cz = a.z + dz * t - pz;
        const d2 = cx * cx + cy * cy + cz * cz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestF = f;
          bestS = k + t;
        }
      }
    }
    return { finger: bestF, station: bestS, dist: Math.sqrt(bestD2) };
  }

  function spineParamFromY(yUnits: number): number {
    return clamp((580 - yUnits) / (580 - 248), 0, 1) * (SPINE_STEPS - 1);
  }

  function buildFlowBinding(rest: Float32Array, groups: ExperimentGroup[], extraStart: number): Float32Array {
    const count = Math.floor(rest.length / 3);
    const binding = new Float32Array(count * 4);

    for (const [zone, start, end] of groups) {
      const isHead = zone === 'Rosto' || zone === 'Crânio' || zone === 'Orelhas';
      const isArm = zone.startsWith('Braços');
      const isHand = zone.startsWith('Dedo');
      const isLeg = zone.startsWith('Pernas');
      const isTorso = zone === 'Tronco' || zone === 'Flancos' || zone === 'Costas';

      for (let i = start; i < end; i++) {
        const px = rest[3 * i];
        const py = rest[3 * i + 1];
        const pz = rest[3 * i + 2];
        const ax = Math.abs(px) / EXPERIMENT_UNIT;
        const y = FEMALE_FLOOR - py / EXPERIMENT_UNIT;
        const o = 4 * i;

        if (isHead) {
          binding[o] = 0;
          binding[o + 1] = spineParamFromY(y);
          binding[o + 2] = 0;
          binding[o + 3] = y > 228 ? smooth((y - 228) / 30) : 0;
        } else if (isHand && i >= extraStart) {
          const sideIdx: 0 | 1 = px >= 0 ? 0 : 1;
          const proj = projectOntoFingerRest(sideIdx, px, py, pz);
          const isPalm = y < 582 || (proj.finger > 0 && y < 606) || proj.dist > 0.028;
          if (isPalm) {
            // Smooth palm anchored to wrist brushstroke tip (station 31)
            binding[o] = sideIdx === 0 ? 3 : 4;
            binding[o + 1] = ARM_STEPS - 1;
            binding[o + 2] = spineParamFromY(310);
            binding[o + 3] = 1.0;
          } else {
            binding[o] = sideIdx === 0 ? 5 : 6;
            binding[o + 1] = proj.station;
            binding[o + 2] = proj.finger;
            binding[o + 3] = smooth(proj.station / 0.85);
          }
        } else if (isArm) {
          const sideIdx: 0 | 1 = px >= 0 ? 0 : 1;
          const st = projectOntoArmRest(sideIdx, px, py, pz);
          const spS = spineParamFromY(y);
          // Smooth painterly deltoid feathering into torso so shoulder NEVER creases or opens a hole!
          const latW = smooth((ax - 58) / 26);
          const downW = smooth((y - 294) / 48) * smooth((ax - 54) / 20);
          const wArm = clamp(Math.max(latW, downW), 0, 1);
          binding[o] = sideIdx === 0 ? 3 : 4;
          binding[o + 1] = st;
          binding[o + 2] = spS;
          binding[o + 3] = wArm;
        } else if (isLeg) {
          binding[o] = 2;
          binding[o + 1] = smooth((1052 - y) / (1052 - 574));
          binding[o + 2] = 0;
          binding[o + 3] = 0;
        } else if (isTorso) {
          if (y < 252) {
            // Smooth neck transition into Head tip frame
            binding[o] = 0;
            binding[o + 1] = spineParamFromY(y);
            binding[o + 2] = 0;
            binding[o + 3] = smooth((y - 216) / 38);
          } else if (y > 580) {
            binding[o] = 2;
            binding[o + 1] = smooth((1052 - y) / (1052 - 574));
            binding[o + 2] = 0;
            binding[o + 3] = 0;
          } else {
            binding[o] = 1;
            binding[o + 1] = spineParamFromY(y);
            // Outer torso deltoid/axilla paint drops feather smoothly into the arm brushstroke!
            if (ax > 56 && y > 264 && y < 358) {
              const sideIdx: 0 | 1 = px >= 0 ? 0 : 1;
              const st = projectOntoArmRest(sideIdx, px, py, pz);
              const latW = smooth((ax - 58) / 24);
              const vertW = smooth((y - 266) / 18) * (1 - smooth((y - 332) / 26));
              const wShoulder = latW * vertW * 0.85;
              binding[o + 2] = (sideIdx === 0 ? 1 : -1) * (1 + st);
              binding[o + 3] = wShoulder;
            } else {
              binding[o + 2] = 0;
              binding[o + 3] = 0;
            }
          }
        } else {
          binding[o] = 1;
          binding[o + 1] = spineParamFromY(y);
          binding[o + 2] = 0;
          binding[o + 3] = 0;
        }
      }
    }

    return binding;
  }

  // Sample spine flow matrix at continuous Aria Y coordinate
  function sampleSpineMatrix(yUnits: number, outMat: THREE.Matrix4) {
    const s = spineParamFromY(yUnits);
    const k0 = Math.floor(s);
    const k1 = Math.min(SPINE_STEPS - 1, k0 + 1);
    const f = s - k0;
    const e0 = mats[k0].elements;
    const e1 = mats[k1].elements;
    const eo = outMat.elements;
    for (let i = 0; i < 16; i++) eo[i] = e0[i] + (e1[i] - e0[i]) * f;
  }

  // Build 1 curved calligraphic finger stroke in wrist-local space -> transform into world space!
  const _fLocalK = new THREE.Vector3();
  const _fLocalTip = new THREE.Vector3();
  const _fLocalMid = new THREE.Vector3();
  const _fLocalPip = new THREE.Vector3();
  const _fLocalDip = new THREE.Vector3();
  const _fLocalTarget = new THREE.Vector3();
  const _fPoleLocal = new THREE.Vector3();
  const _fKnotPts: THREE.Vector3[] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const _fCurvePts: THREE.Vector3[] = Array.from({ length: FINGER_STEPS }, () => new THREE.Vector3());
  const _mWristInv = new THREE.Matrix4();

  function buildHandFingerStrokes(
    sideIdx: 0 | 1,
    wristMat: THREE.Matrix4,
    curlBase: number,
    pinchWeight: number,
    thumbTargetWorld: THREE.Vector3 | null,
    indexTargetWorld: THREE.Vector3 | null,
    otherFingerTuck = 0.84
  ) {
    const s = sideIdx === 0 ? 1 : -1;
    const baseRow = sideIdx === 0 ? FINGER_L_BASE : FINGER_R_BASE;
    _mWristInv.copy(wristMat).invert();

    for (let f = 0; f < 5; f++) {
      const restPts = fingerRestPts[sideIdx][f];
      const posePts = fingerPosePts[sideIdx][f];
      const restFrames = fingerRestFrames[sideIdx][f];
      const poseFrames = fingerPoseFrames[sideIdx][f];
      const fingerLen = fingerRestLengths[sideIdx][f];

      const kRest = restPts[0];
      const tipRest = restPts[FINGER_STEPS - 1];
      _fLocalK.copy(kRest);

      // Natural progressive palm-tucked finger curl for middle/ring/pinky (f>=2)
      const curl =
        f === 0
          ? curlBase * 0.34
          : clamp(
              curlBase * (0.62 + 0.14 * f) +
                (pinchWeight > 0.01 && f >= 2 ? pinchWeight * (otherFingerTuck + 0.09 * (f - 2)) : 0),
              0,
              1.0
            );

      _vA.subVectors(tipRest, kRest);
      const restDx = _vA.x;
      const restDz = _vA.z;
      let has3Phalanx = false;

      if (f === 0) {
        _fLocalTip.set(
          kRest.x + restDx * (1 - 0.50 * curl) - s * fingerLen * 0.36 * curl,
          kRest.y + _vA.y * (1 - 0.16 * curl),
          kRest.z + restDz + fingerLen * 0.46 * curl
        );
        _fLocalPip.addVectors(_fLocalK, _fLocalTip).multiplyScalar(0.5);
        _fLocalPip.x += s * fingerLen * 0.15 * (0.4 + 0.6 * curl);
        _fLocalPip.z += fingerLen * 0.09 * curl;
      } else {
        // Realistic anatomical 3-phalanx C-curl (MCP -> PIP -> DIP -> Tip) tucked cleanly into the palm pad!
        has3Phalanx = true;
        const l1 = fingerLen * 0.44;
        const l2 = fingerLen * 0.32;
        const l3 = fingerLen * 0.24;
        const a1 = curl * 1.38;
        const a2 = a1 + curl * 1.48;
        const a3 = a2 + curl * 0.92;
        const pipX = kRest.x + restDx * 0.44 * (1 - 0.28 * curl);
        const pipY = kRest.y - l1 * Math.cos(a1);
        const pipZ = kRest.z + restDz * 0.44 + l1 * Math.sin(a1);
        const dipX = pipX + restDx * 0.32 * (1 - 0.48 * curl);
        const dipY = pipY - l2 * Math.cos(a2);
        const dipZ = pipZ + restDz * 0.32 + l2 * Math.sin(a2);
        const tipX = dipX + restDx * 0.24 * (1 - 0.65 * curl);
        const tipY = dipY - l3 * Math.cos(a3);
        const tipZ = dipZ + restDz * 0.24 + l3 * Math.sin(a3);
        _fLocalPip.set(pipX, pipY, pipZ);
        _fLocalDip.set(dipX, dipY, dipZ);
        _fLocalTip.set(tipX, tipY, tipZ);
      }

      // Exact 2-segment analytical knuckle IK when pinching brass pull tab OR anchoring left jacket hem!
      const liveTargetWorld = f === 0 ? thumbTargetWorld : f === 1 ? indexTargetWorld : null;
      if (pinchWeight > 0.002 && liveTargetWorld) {
        has3Phalanx = false;
        _fLocalTarget.copy(liveTargetWorld).applyMatrix4(_mWristInv);
        _vB.subVectors(_fLocalTarget, _fLocalK);
        const rawDist = _vB.length();
        const maxReach = fingerLen * 0.98;
        const minReach = fingerLen * 0.46;
        if (rawDist > maxReach && rawDist > 1e-6) {
          _fLocalTarget.copy(_fLocalK).addScaledVector(_vB, maxReach / rawDist);
        } else if (rawDist < minReach && rawDist > 1e-6) {
          _fLocalTarget.copy(_fLocalK).addScaledVector(_vB, minReach / rawDist);
        }
        _fLocalTip.lerp(_fLocalTarget, pinchWeight);

        if (f === 0) {
          _fPoleLocal.set(_fLocalK.x + s * 0.034, _fLocalK.y + 0.010, _fLocalK.z + 0.036);
        } else {
          _fPoleLocal.set(_fLocalK.x + s * 0.006, _fLocalK.y + 0.010, _fLocalK.z - 0.060);
        }
        solveStrokeElbow(_fLocalK, _fLocalTip, _fPoleLocal, fingerLen * 0.54, fingerLen * 0.46, _fLocalMid);
        _fLocalPip.lerp(_fLocalMid, pinchWeight);
      }

      // 5-knot Catmull-Rom spline: crisp anatomical phalanges for both 3-phalanx curl and 2-segment pinch IK!
      if (has3Phalanx) {
        _fKnotPts[0].copy(_fLocalK);
        _fKnotPts[1].copy(_fLocalPip);
        _fKnotPts[2].lerpVectors(_fLocalPip, _fLocalDip, 0.52);
        _fKnotPts[3].copy(_fLocalDip);
        _fKnotPts[4].copy(_fLocalTip);
      } else {
        _fKnotPts[0].copy(_fLocalK);
        _fKnotPts[1].lerpVectors(_fLocalK, _fLocalPip, 0.52);
        _fKnotPts[2].copy(_fLocalPip);
        _fKnotPts[3].lerpVectors(_fLocalPip, _fLocalTip, 0.52);
        _fKnotPts[4].copy(_fLocalTip);
      }
      for (let k = 0; k < FINGER_STEPS; k++) {
        evalCatmullOpen(_fKnotPts, k / (FINGER_STEPS - 1), _fCurvePts[k]);
        posePts[k].copy(_fCurvePts[k]).applyMatrix4(wristMat);
      }

      // Compute Bishop parallel-transport frames in world space starting from wrist-transformed initial normal
      _vC.set(0, 0, 1).transformDirection(wristMat).normalize();
      computeBishopFrames(posePts, _vC, poseFrames);

      for (let k = 0; k < FINGER_STEPS; k++) {
        const row = baseRow + f * FINGER_STEPS + k;
        computeFrameTransport(restFrames[k], poseFrames[k], mats[row]);
        writeRow(row, mats[row]);
      }
    }
  }

  // Reusable scratch points for exact pad-centered arm & two-hand zipper solving
  const _shPose = new THREE.Vector3();
  const _clPose = new THREE.Vector3();
  const _wrTarget = new THREE.Vector3();
  const _wrRestPose = new THREE.Vector3();
  const _wrAimPose = new THREE.Vector3();
  const _poleWorld = new THREE.Vector3();
  const _elPose = new THREE.Vector3();
  const _uMid = new THREE.Vector3();
  const _fMid = new THREE.Vector3();
  const _nChest = new THREE.Vector3();
  const _nIdealWrist = new THREE.Vector3();
  const _tEst = new THREE.Vector3();
  const _nEst = new THREE.Vector3();
  const _bEst = new THREE.Vector3();
  const _thumbSocketW = new THREE.Vector3();
  const _indexSocketW = new THREE.Vector3();
  const _leftThumbSocketW = new THREE.Vector3();
  const _leftIndexSocketW = new THREE.Vector3();
  const _liveHemAnchorW = new THREE.Vector3();
  const _mSpineChest = new THREE.Matrix4();
  const _mSpineZip = new THREE.Matrix4();
  const _mSpineHem = new THREE.Matrix4();

  // Exact 2-pass pad-centered wrist solver:
  // Places the wrist so the hand's natural pinch midpoint (uT, uN, uThumb) lands directly on `aimWorld`
  // while keeping the palm cleanly outside the jacket fabric!
  function solvePadCenteredWrist(
    s: 1 | -1,
    shoulder: THREE.Vector3,
    aimWorld: THREE.Vector3,
    palmNormal: THREE.Vector3,
    pole: THREE.Vector3,
    uT: number,
    uN: number,
    uThumb: number,
    outWrist: THREE.Vector3,
    outElbow: THREE.Vector3
  ) {
    _tEst.set(-s * 0.88, -0.26, 0.34).normalize();
    _nEst.copy(palmNormal).addScaledVector(_tEst, -palmNormal.dot(_tEst));
    if (_nEst.lengthSq() < 1e-6) _nEst.set(0, 0, -1);
    _nEst.normalize();
    _bEst.crossVectors(_tEst, _nEst).normalize();
    outWrist
      .copy(aimWorld)
      .addScaledVector(_tEst, -uT)
      .addScaledVector(_nEst, -uN)
      .addScaledVector(_bEst, s * uThumb);

    for (let iter = 0; iter < 2; iter++) {
      solveStrokeElbow(shoulder, outWrist, pole, L_UPPER, L_LOWER, outElbow);
      _tEst.subVectors(outWrist, outElbow);
      if (_tEst.lengthSq() < 1e-8) _tEst.set(-s * 0.88, -0.26, 0.34);
      _tEst.normalize();
      _nEst.copy(palmNormal).addScaledVector(_tEst, -palmNormal.dot(_tEst));
      if (_nEst.lengthSq() < 1e-6) _nEst.set(0, 0, -1);
      _nEst.normalize();
      _bEst.crossVectors(_tEst, _nEst).normalize();
      outWrist
        .copy(aimWorld)
        .addScaledVector(_tEst, -uT)
        .addScaledVector(_nEst, -uN)
        .addScaledVector(_bEst, s * uThumb);
    }
    solveStrokeElbow(shoulder, outWrist, pole, L_UPPER, L_LOWER, outElbow);
  }

  function update(action: ExperimentAction, timeSec: number, state: ExperimentRigPoseState): AriaPaintFlowFrameState {
    const PERIOD = 7.0;
    const isZipper = action === 'zipper';
    const t = ((timeSec % PERIOD) + PERIOD) % PERIOD;
    const u = t / PERIOD;
    const breath = Math.sin(u * Math.PI * 2);

    // 1. Evaluate Luna-grade 7.0s human zipper choreography
    let zipOpen = clamp(state.zipOpen ?? 0, 0, 1);
    let zipPullTilt = 0;
    let zipFlutter = 0;
    let zipHold = 0;
    let zipTravel = 0;
    let zipPull = 0;
    let pinchRight = 0;
    let pinchLeft = 0;
    let reachR = 0;
    let reachL = 0;
    let nearR = 0;
    let nearL = 0;
    let pauseOpen = 0;
    let faceOverride: AriaPaintFlowFrameState['faceOverride'];

    if (isZipper) {
      zipHold = phase(u, 0.114, 0.180, 0.839, 0.915);
      zipPull = phase(u, 0.169, 0.226, 0.796, 0.850);
      zipOpen = clamp(
        0.065 * phase(u, 0.227, 0.269, 0.754, 0.794) +
          0.935 * ramp(u, 0.269, 0.456) -
          0.40 * ramp(u, 0.539, 0.653) -
          0.535 * ramp(u, 0.647, 0.754),
        0,
        1
      );
      zipTravel = phase(u, 0.218, 0.248, 0.422, 0.484) - phase(u, 0.511, 0.561, 0.764, 0.807);
      reachR = phase(u, 0.038, 0.178, 0.845, 0.985);
      reachL = phase(u, 0.022, 0.121, 0.895, 0.982);
      nearR = phase(u, 0.135, 0.190, 0.830, 0.880);
      nearL = phase(u, 0.090, 0.133, 0.892, 0.940);

      pinchRight = zipPull;
      pinchLeft = zipHold;
      pauseOpen = phase(u, 0.435, 0.485, 0.525, 0.575);
      zipPullTilt = clamp(zipPull * 0.92 + Math.abs(zipTravel) * 0.22, 0, 1);
      zipFlutter = pauseOpen * 0.55 * Math.sin((t - 3.0) * 6.5);

      const blinkW = Math.min(
        1,
        1.18 * (gauss(u, 0.096, 0.013) + gauss(u, 0.477, 0.014) + gauss(u, 0.862, 0.013))
      );
      faceOverride = {
        blink: blinkW,
        gaze: clamp(-0.18 * zipPull + 0.24 * pauseOpen - 0.12 * zipTravel, -0.5, 0.5),
        open: clamp(0.08 * pauseOpen, 0, 0.16),
        smile: clamp(0.24 * zipHold + 0.52 * pauseOpen, 0, 0.78),
      };
    } else if (zipOpen > 0.01) {
      zipPullTilt = 0.24 * Math.sin(zipOpen * Math.PI);
    }

    const zipVel = zipOpen - prevZipOpen;
    prevZipOpen = zipOpen;
    lapelLagVal = clamp(lapelLagVal * 0.84 + zipVel * 2.8, -0.4, 0.4);

    // 2. Continuous C² Spine Brushstroke
    const attention = isZipper ? Math.max(reachL, reachR) : 0;
    const brace = isZipper ? zipHold : 0;
    const down = isZipper ? zipOpen * zipPull : 0;
    const sway = isZipper ? Math.sin(u * Math.PI * 2) * 0.006 * (0.4 + 0.6 * attention) : 0;
    const shiftX = isZipper ? 0.008 * brace - 0.005 * pauseOpen + sway : 0;
    const dropY = isZipper ? 0.003 * brace + 0.004 * down + 0.0018 * breath : 0.0018 * breath;
    const pelvisYaw = isZipper ? -0.028 * brace + 0.026 * pauseOpen : 0;
    const pelvisRoll = isZipper ? -0.012 * brace + 0.014 * pauseOpen : 0;
    const leanTotal = isZipper ? 0.026 * attention + 0.032 * down - 0.018 * pauseOpen + 0.006 * breath : 0.007 * breath;
    const spineYawTotal = isZipper
      ? 0.056 * brace - 0.044 * pauseOpen + 0.024 * zipTravel + state.head * 0.18
      : state.head * 0.18;
    const spineRollTotal = isZipper ? -0.018 * brace + 0.024 * pauseOpen : 0;

    const pelvisPivot = spineRestPts[0];
    for (let k = 0; k < SPINE_STEPS; k++) {
      const sU = k / (SPINE_STEPS - 1);
      const uCurve = sU * sU * (2.2 - 1.2 * sU);
      const rx = leanTotal * uCurve;
      const ry = pelvisYaw + spineYawTotal * uCurve;
      const rz = pelvisRoll + spineRollTotal * uCurve;
      _eulTmp.set(rx, ry, rz, 'YXZ');
      _mTmp.makeRotationFromEuler(_eulTmp);
      _ptTmp.copy(pelvisPivot).applyMatrix4(_mTmp).negate().add(pelvisPivot);
      _ptTmp.x += shiftX * (1 - 0.15 * sU);
      _ptTmp.y -= dropY;
      _mTmp.setPosition(_ptTmp);
      mats[k].copy(_mTmp);
      writeRow(k, mats[k]);
      spinePosePts[k].copy(spineRestPts[k]).applyMatrix4(mats[k]);
    }

    torsoMatrix.copy(mats[24]);
    mats[ROW_IDENTITY].identity();
    writeRow(ROW_IDENTITY, mats[ROW_IDENTITY]);

    // 3. Head Tip Frame
    const headPitch = isZipper ? 0.12 * attention + 0.15 * down - 0.07 * pauseOpen : 0;
    const headYaw = state.head * 0.82 + (isZipper ? -0.048 * zipPull + 0.078 * pauseOpen : 0);
    const headRoll = isZipper ? 0.042 * brace - 0.052 * pauseOpen : 0;
    _eulTmp.set(headPitch, headYaw, headRoll, 'YXZ');
    _mTmp.makeRotationFromEuler(_eulTmp);
    _ptTmp.copy(neckPivotRest).applyMatrix4(_mTmp).negate().add(neckPivotRest);
    _mTmp.setPosition(_ptTmp);
    headMatrix.multiplyMatrices(mats[SPINE_STEPS - 1], _mTmp);
    writeRow(ROW_HEAD, headMatrix);

    // 4. Compute exact live world-space brass pull tab AND left bottom hem anchor!
    const tabRest = sampleFemaleJacketZipperTabCenter(zipOpen, zipPullTilt, zipTravel);
    const curZipY = lerp(FEMALE_JACKET_ZIP_TOP_Y, FEMALE_JACKET_ZIP_BOT_Y, zipOpen);
    sampleSpineMatrix(curZipY, _mSpineZip);
    toWorld(tabRest[0], tabRest[1], tabRest[2], liveZipTabWorld).applyMatrix4(_mSpineZip);

    // Exact front & back clamp faces of the hollowed 3D brass pull tab (in live world space!)
    toWorld(tabRest[0] - 0.9, tabRest[1] + 0.4, tabRest[2] + 1.6, _thumbSocketW).applyMatrix4(_mSpineZip);
    toWorld(tabRest[0] + 0.7, tabRest[1] - 0.7, tabRest[2] - 1.5, _indexSocketW).applyMatrix4(_mSpineZip);

    // Exact live left jacket bottom hem anchor (where Aria's left hand holds & tensions the jacket!)
    const hemRest = sampleFemaleJacketHemAnchor(zipHold, zipOpen, zipTravel);
    sampleSpineMatrix(hemRest[1], _mSpineHem);
    toWorld(hemRest[0], hemRest[1], hemRest[2], _liveHemAnchorW).applyMatrix4(_mSpineHem);

    // Exact outer front burgundy hem & tucked lower/inner hem lip for left thumb & index clamp!
    toWorld(hemRest[0] - 2.0, hemRest[1] - 4.0, hemRest[2] + 2.4, _leftThumbSocketW).applyMatrix4(_mSpineHem);
    toWorld(hemRest[0] - 1.0, hemRest[1] + 2.8, hemRest[2] - 2.6, _leftIndexSocketW).applyMatrix4(_mSpineHem);

    // 5. Solve Left & Right Arm Brushstrokes
    sampleSpineMatrix(304, _mSpineChest);
    _nChest.set(0, 0, 1).transformDirection(_mSpineChest).normalize();

    const manualRaise = state.raise ?? 0;
    const manualBend = state.bend ?? 0;
    const manualArmTwist = state.armTwist ?? 0;
    const manualForearmTwist = state.forearmTwist ?? 0;
    const hasManualArm =
      !isZipper &&
      (Math.abs(manualRaise) > 0.001 ||
        Math.abs(manualBend) > 0.001 ||
        Math.abs(manualArmTwist) > 0.001 ||
        Math.abs(manualForearmTwist) > 0.001);

    const armElbowBend: [number, number] = [0, 0];

    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const s: 1 | -1 = sideIdx === 0 ? 1 : -1;
      const isRight = sideIdx === 1;
      const baseRow = isRight ? ARM_R_BASE : ARM_L_BASE;

      const clavLift = isZipper
        ? isRight
          ? 0.012 * reachR * (1 - 0.55 * zipOpen) + 0.004 * Math.abs(zipTravel)
          : 0.006 * reachL + 0.004 * zipHold
        : clamp(manualRaise * 0.016, -0.005, 0.025);
      _clPose.copy(armKnotsRest[sideIdx][0]).applyMatrix4(_mSpineChest);
      _shPose.copy(armKnotsRest[sideIdx][1]).applyMatrix4(_mSpineChest);
      _clPose.y += clavLift * 0.45;
      _shPose.y += clavLift;

      let wristRollExtra = manualForearmTwist * s;
      let useIdealPalm = 0;

      if (isZipper) {
        toWorld(s * 141, 554 + 2.2 * breath, 10, _wrRestPose).applyMatrix4(_mSpineChest);

        if (isRight) {
          const archR = 4 * reachR * (1 - reachR);
          const preClearR = 1 - nearR;
          _wrAimPose.copy(liveZipTabWorld);
          _ptTmp
            .set(-18 * preClearR - 14 * archR, -10 * preClearR + 18 * archR, 24 * preClearR + 36 * archR)
            .multiplyScalar(EXPERIMENT_UNIT)
            .transformDirection(_mSpineChest);
          _wrAimPose.add(_ptTmp);

          _nIdealWrist
            .set(-0.14 - 0.06 * zipOpen, -0.20 - 0.12 * zipOpen, -0.96)
            .transformDirection(_mSpineChest)
            .normalize();
          toWorld(-232, lerp(418, 526, zipOpen), -42 - 14 * archR, _poleWorld).applyMatrix4(_mSpineChest);

          solvePadCenteredWrist(
            -1,
            _shPose,
            _wrAimPose,
            _nIdealWrist,
            _poleWorld,
            70 * EXPERIMENT_UNIT,
            25 * EXPERIMENT_UNIT,
            11 * EXPERIMENT_UNIT,
            _wrTarget,
            _elPose
          );
          if (reachR < 0.999) {
            _wrTarget.lerpVectors(_wrRestPose, _wrTarget, reachR);
            _ptTmp
              .set(-14 * archR, 14 * archR, 34 * archR)
              .multiplyScalar(EXPERIMENT_UNIT)
              .transformDirection(_mSpineChest);
            _wrTarget.add(_ptTmp);
            solveStrokeElbow(_shPose, _wrTarget, _poleWorld, L_UPPER, L_LOWER, _elPose);
          }
          useIdealPalm = smooth(clamp(reachR * 1.15, 0, 1));
        } else {
          const archL = 4 * reachL * (1 - reachL);
          const preClearL = 1 - nearL;
          _wrAimPose.copy(_liveHemAnchorW);
          _ptTmp
            .set(16 * preClearL + 12 * archL, -8 * preClearL + 10 * archL, 22 * preClearL + 28 * archL)
            .multiplyScalar(EXPERIMENT_UNIT)
            .transformDirection(_mSpineChest);
          _wrAimPose.add(_ptTmp);

          _nIdealWrist
            .set(-0.18, 0.16 + 0.04 * zipHold, -0.97)
            .transformDirection(_mSpineChest)
            .normalize();
          toWorld(186, 434, -46 - 10 * archL, _poleWorld).applyMatrix4(_mSpineChest);

          solvePadCenteredWrist(
            1,
            _shPose,
            _wrAimPose,
            _nIdealWrist,
            _poleWorld,
            66 * EXPERIMENT_UNIT,
            22 * EXPERIMENT_UNIT,
            10 * EXPERIMENT_UNIT,
            _wrTarget,
            _elPose
          );
          if (reachL < 0.999) {
            _wrTarget.lerpVectors(_wrRestPose, _wrTarget, reachL);
            _ptTmp
              .set(12 * archL, 10 * archL, 28 * archL)
              .multiplyScalar(EXPERIMENT_UNIT)
              .transformDirection(_mSpineChest);
            _wrTarget.add(_ptTmp);
            solveStrokeElbow(_shPose, _wrTarget, _poleWorld, L_UPPER, L_LOWER, _elPose);
          }
          useIdealPalm = smooth(clamp(reachL * 1.15, 0, 1));
        }
      } else if (hasManualArm) {
        _eulTmp.set(0, s * manualArmTwist, s * manualRaise, 'YXZ');
        _mTmp.makeRotationFromEuler(_eulTmp);
        _ptTmp.subVectors(armKnotsRest[sideIdx][3], armKnotsRest[sideIdx][1]).applyMatrix4(_mTmp);
        _ptTmp.transformDirection(_mSpineChest).multiplyScalar(L_UPPER);
        _elPose.copy(_shPose).add(_ptTmp);

        _eulTmp.set(-manualBend, s * manualArmTwist, s * manualRaise, 'YXZ');
        _mTmp2.makeRotationFromEuler(_eulTmp);
        _ptTmp2.subVectors(armKnotsRest[sideIdx][5], armKnotsRest[sideIdx][3]).applyMatrix4(_mTmp2);
        _ptTmp2.transformDirection(_mSpineChest).multiplyScalar(L_LOWER);
        _wrTarget.copy(_elPose).add(_ptTmp2);
      } else {
        _elPose.copy(armKnotsRest[sideIdx][3]).applyMatrix4(_mSpineChest);
        _wrTarget.copy(armKnotsRest[sideIdx][5]).applyMatrix4(_mSpineChest);
      }

      _vA.subVectors(_elPose, _shPose).normalize();
      _vB.subVectors(_wrTarget, _elPose).normalize();
      const bendRad = Math.acos(clamp(_vA.dot(_vB), -1, 1));
      armElbowBend[sideIdx] = clamp(bendRad / 1.75, 0, 1);

      _uMid.addVectors(_shPose, _elPose).multiplyScalar(0.5);
      _fMid.addVectors(_elPose, _wrTarget).multiplyScalar(0.5);

      const knots = armKnotsPose[sideIdx];
      knots[0].copy(_clPose);
      knots[1].copy(_shPose);
      knots[2].copy(_uMid);
      knots[3].copy(_elPose);
      knots[4].copy(_fMid);
      knots[5].copy(_wrTarget);

      const posePts = armPosePts[sideIdx];
      for (let k = 0; k < ARM_STEPS; k++) {
        evalCatmullOpen(knots, k / (ARM_STEPS - 1), posePts[k]);
      }

      const poseFrames = armPoseFrames[sideIdx];
      computeBishopFrames(posePts, _nChest, poseFrames);

      if (useIdealPalm > 0.001 || Math.abs(wristRollExtra) > 0.001) {
        const wFrame = poseFrames[ARM_STEPS - 1];
        let deltaRoll = wristRollExtra;
        if (useIdealPalm > 0.001) {
          _vC.copy(_nIdealWrist).addScaledVector(wFrame.T, -_nIdealWrist.dot(wFrame.T));
          if (_vC.lengthSq() > 1e-6) {
            _vC.normalize();
            const ang = Math.atan2(_vC.dot(wFrame.B), _vC.dot(wFrame.N));
            deltaRoll += ang * useIdealPalm;
          }
        }
        if (Math.abs(deltaRoll) > 1e-5) {
          computeBishopFrames(posePts, _nChest, poseFrames, (sU) => deltaRoll * smooth((sU - 0.36) / 0.64));
        }
      }

      const restFrames = armRestFrames[sideIdx];
      for (let k = 0; k < ARM_STEPS; k++) {
        const row = baseRow + k;
        computeFrameTransport(restFrames[k], poseFrames[k], mats[row]);
        writeRow(row, mats[row]);
      }

      const curWrist = posePts[ARM_STEPS - 1];
      if (prevSampleTime >= 0 && Math.abs(timeSec - prevSampleTime) < 0.25) {
        wristVel[sideIdx].subVectors(curWrist, prevWrist[sideIdx]);
      } else {
        wristVel[sideIdx].set(0, 0, 0);
      }
      prevWrist[sideIdx].copy(curWrist);

      const speed = wristVel[sideIdx].length();
      const smearAmp = clamp((speed - 0.0012) * 16.0, 0, 1);
      const vBase = (VEL_BASE + (isRight ? 2 : 1)) * 16;
      texData[vBase] = wristVel[sideIdx].x;
      texData[vBase + 1] = wristVel[sideIdx].y;
      texData[vBase + 2] = wristVel[sideIdx].z;
      texData[vBase + 3] = smearAmp;

      // 6. Sculpt 5 Calligraphic Finger Ink-Strokes — BOTH hands with exact 2-segment pinch IK + palm-tucked curl!
      const wristMat = mats[baseRow + ARM_STEPS - 1];
      if (isRight) {
        buildHandFingerStrokes(
          1,
          wristMat,
          isZipper ? 0.30 : 0.26,
          pinchRight,
          pinchRight > 0.002 ? _thumbSocketW : null,
          pinchRight > 0.002 ? _indexSocketW : null,
          0.88
        );
      } else {
        buildHandFingerStrokes(
          0,
          wristMat,
          isZipper ? 0.30 : 0.26,
          pinchLeft,
          pinchLeft > 0.002 ? _leftThumbSocketW : null,
          pinchLeft > 0.002 ? _leftIndexSocketW : null,
          0.92
        );
      }
    }

    prevSampleTime = timeSec;

    // 7. Update Zipper Rail & Burgundy Lapel Paint-Parting Overlay Curves
    for (let i = 0; i < overlayZipRail.length; i++) {
      const f = i / (overlayZipRail.length - 1);
      const y = lerp(FEMALE_JACKET_ZIP_TOP_Y, FEMALE_JACKET_ZIP_BOT_Y, f);
      const { z } = sampleFemaleJacketZipperCenter(y);
      sampleSpineMatrix(y, _mSpineZip);
      toWorld(0, y, z + 3.0, overlayZipRail[i]).applyMatrix4(_mSpineZip);
    }
    for (let i = 0; i < overlayLapelL.length; i++) {
      const f = i / (overlayLapelL.length - 1);
      const y = lerp(FEMALE_JACKET_ZIP_TOP_Y, FEMALE_JACKET_ZIP_BOT_Y, f);
      const { z } = sampleFemaleJacketZipperCenter(y);
      const openZ = clamp(smooth((curZipY - y) / 44), 0, 1);
      const flare = smooth((382 - y) / 108);
      const dx = openZ * (26.0 + 14.0 * flare) + zipFlutter * 6.5 * openZ;
      const dz = 5.0 + openZ * (6.5 + 3.0 * flare);
      sampleSpineMatrix(y, _mSpineZip);
      toWorld(dx, y, z + dz, overlayLapelL[i]).applyMatrix4(_mSpineZip);
      toWorld(-dx, y, z + dz, overlayLapelR[i]).applyMatrix4(_mSpineZip);
    }

    flowTex.needsUpdate = true;

    return {
      zipOpen,
      zipPullTilt,
      zipFlutter,
      zipHold,
      zipTravel,
      zipPull,
      armElbowBend,
      lapelLag: lapelLagVal,
      pinchRight,
      pinchLeft,
      faceOverride,
      lean: leanTotal,
      travel: 0,
    };
  }

  // Exact CPU mirror of evalPaintFlow GLSL (for 3D brush painting & PLY export)
  function evalFlowSplineCpu(baseRow: number, maxStep: number, sIdx: number, px: number, py: number, pz: number, out: THREE.Vector3) {
    const c = clamp(sIdx, 0, maxStep);
    const k0 = Math.floor(c);
    const k1 = Math.min(maxStep, k0 + 1);
    const f = c - k0;
    const e0 = mats[baseRow + k0].elements;
    const x0 = e0[0] * px + e0[4] * py + e0[8] * pz + e0[12];
    const y0 = e0[1] * px + e0[5] * py + e0[9] * pz + e0[13];
    const z0 = e0[2] * px + e0[6] * py + e0[10] * pz + e0[14];
    if (f < 0.0001) return out.set(x0, y0, z0);
    const e1 = mats[baseRow + k1].elements;
    const x1 = e1[0] * px + e1[4] * py + e1[8] * pz + e1[12];
    const y1 = e1[1] * px + e1[5] * py + e1[9] * pz + e1[13];
    const z1 = e1[2] * px + e1[6] * py + e1[10] * pz + e1[14];
    return out.set(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f);
  }

  function evalMatrixAtFlow(
    px: number,
    py: number,
    pz: number,
    flowX: number,
    flowY: number,
    flowZ: number,
    flowW: number,
    out: THREE.Vector3
  ): THREE.Vector3 {
    const mode = Math.round(flowX);
    if (mode === 0) {
      evalFlowSplineCpu(ROW_HEAD, 0, 0, px, py, pz, out);
      if (flowW > 0.001) {
        evalFlowSplineCpu(0, SPINE_STEPS - 1, flowY, px, py, pz, _ptTmp3);
        out.lerp(_ptTmp3, flowW);
      }
      return out;
    }
    if (mode === 1) {
      evalFlowSplineCpu(0, SPINE_STEPS - 1, flowY, px, py, pz, out);
      if (Math.abs(flowZ) > 0.01 && flowW > 0.001) {
        const armBase = flowZ > 0 ? ARM_L_BASE : ARM_R_BASE;
        evalFlowSplineCpu(armBase, ARM_STEPS - 1, Math.abs(flowZ) - 1, px, py, pz, _ptTmp3);
        out.lerp(_ptTmp3, flowW);
      }
      return out;
    }
    if (mode === 2) {
      evalFlowSplineCpu(0, 0, 0, px, py, pz, _ptTmp3);
      return out.set(lerp(px, _ptTmp3.x, flowY), lerp(py, _ptTmp3.y, flowY), lerp(pz, _ptTmp3.z, flowY));
    }
    if (mode === 3 || mode === 4) {
      const armBase = mode === 3 ? ARM_L_BASE : ARM_R_BASE;
      evalFlowSplineCpu(armBase, ARM_STEPS - 1, flowY, px, py, pz, out);
      if (flowW < 0.999) {
        evalFlowSplineCpu(0, SPINE_STEPS - 1, flowZ, px, py, pz, _ptTmp3);
        out.lerp(_ptTmp3, 1 - flowW);
      }
      return out;
    }
    const isR = mode === 6;
    const fingerBase = (isR ? FINGER_R_BASE : FINGER_L_BASE) + Math.round(flowZ) * FINGER_STEPS;
    evalFlowSplineCpu(fingerBase, FINGER_STEPS - 1, flowY, px, py, pz, out);
    if (flowW < 0.999) {
      const wristRow = isR ? ARM_R_BASE + ARM_STEPS - 1 : ARM_L_BASE + ARM_STEPS - 1;
      evalFlowSplineCpu(wristRow, 0, 0, px, py, pz, _ptTmp3);
      out.lerp(_ptTmp3, 1 - flowW);
    }
    return out;
  }

  // Zero-GC Paint-Flow evaluator for Aria's V2 Wardrobe pieces (jacket torso, sleeves, collar, slider, top, skirt, boots!)
  function evalWardrobePoint(px: number, py: number, pz: number, zone: string, out: THREE.Vector3): THREE.Vector3 {
    const ax = Math.abs(px) / EXPERIMENT_UNIT;
    const y = FEMALE_FLOOR - py / EXPERIMENT_UNIT;

    if (zone === 'Pés') {
      const w = smooth((1052 - y) / (1052 - 574));
      return evalMatrixAtFlow(px, py, pz, 2, w, 0, 0, out);
    }
    if (zone === 'Saia' || zone === 'Pernas') {
      if (y > 580) {
        const w = smooth((1052 - y) / (1052 - 574));
        return evalMatrixAtFlow(px, py, pz, 2, w, 0, 0, out);
      }
      return evalMatrixAtFlow(px, py, pz, 1, spineParamFromY(y), 0, 0, out);
    }
    if (zone === 'Braços') {
      const sideIdx: 0 | 1 = px >= 0 ? 0 : 1;
      const st = projectOntoArmRest(sideIdx, px, py, pz);
      const spS = spineParamFromY(y);
      const latW = smooth((ax - 58) / 26);
      const downW = smooth((y - 294) / 48) * smooth((ax - 54) / 20);
      const wArm = clamp(Math.max(latW, downW), 0, 1);
      return evalMatrixAtFlow(px, py, pz, sideIdx === 0 ? 3 : 4, st, spS, wArm, out);
    }
    // Tronco (mock-neck top, burgundy jacket flaps, collar, zipper slider!)
    const spS = spineParamFromY(y);
    if (ax > 58 && y > 266 && y < 358) {
      const sideIdx: 0 | 1 = px >= 0 ? 0 : 1;
      const st = projectOntoArmRest(sideIdx, px, py, pz);
      const latW = smooth((ax - 58) / 24);
      const vertW = smooth((y - 266) / 18) * (1 - smooth((y - 332) / 26));
      return evalMatrixAtFlow(px, py, pz, 1, spS, (sideIdx === 0 ? 1 : -1) * (1 + st), latW * vertW * 0.85, out);
    }
    return evalMatrixAtFlow(px, py, pz, 1, spS, 0, 0, out);
  }

  function syncCpu(rest: Float32Array, binding: Float32Array, out: Float32Array) {
    const count = Math.floor(rest.length / 3);
    for (let i = 0; i < count; i++) {
      const j = 3 * i;
      const o = 4 * i;
      evalMatrixAtFlow(
        rest[j],
        rest[j + 1],
        rest[j + 2],
        binding[o],
        binding[o + 1],
        binding[o + 2],
        binding[o + 3],
        _ptTmp
      );
      out[j] = _ptTmp.x;
      out[j + 1] = _ptTmp.y;
      out[j + 2] = _ptTmp.z;
    }
  }

  // Initialize identity pose
  for (let i = 0; i < FLOW_TEX_H; i++) writeRow(i, mats[i]);
  flowTex.needsUpdate = true;

  return {
    flowTex,
    uSmear,
    headMatrix,
    torsoMatrix,
    neckPivotRest,
    handCenterWorld: (side, out) => {
      const pts = side > 0 ? armPosePts[0] : armPosePts[1];
      return out.copy(pts[ARM_STEPS - 1]);
    },
    zipperTabWorld: (out) => out.copy(liveZipTabWorld),
    buildFlowBinding,
    update,
    evalMatrixAtFlow,
    evalWardrobePoint,
    syncCpu,
    getOverlayCurves: () => ({
      spine: spinePosePts,
      armL: armPosePts[0],
      armR: armPosePts[1],
      fingersL: fingerPosePts[0],
      fingersR: fingerPosePts[1],
      zipRail: overlayZipRail,
      zipTab: liveZipTabWorld,
      lapelL: overlayLapelL,
      lapelR: overlayLapelR,
    }),
    dispose: () => {
      flowTex.dispose();
    },
  };
}

/**
 * 3D Visual Overlay for Aria's Paint-Flow Rig ("Fluxo Tinta" — replaces skeleton sticks!).
 * Draws glowing brushstroke splines (gold spine, cyan arm curves, mint finger curves,
 * coral-gold zipper rail + parting lapel flow ribbons) directly over the character.
 */
export function createAriaPaintFlowOverlay(
  rig: AriaPaintFlowRig,
  dpr: number
): {
  scene: THREE.Scene;
  sync: (visible: boolean, currentDpr: number) => void;
  setVisible: (v: boolean) => void;
  dispose: () => void;
} {
  const overlayScene = new THREE.Scene();

  // Segment counts: spine(31) + armL(31) + armR(31) + 10 fingers(70) + zipRail(15) + lapelL(11) + lapelR(11) = 200 segments
  const MAX_SEGS = 220;
  const linePos = new Float32Array(MAX_SEGS * 2 * 3);
  const lineCol = new Float32Array(MAX_SEGS * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));
  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    depthTest: false,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.visible = false;
  overlayScene.add(lines);

  // Control/tip dots (wrist anchors, fingertips, live brass zipper tab)
  const MAX_DOTS = 24;
  const dotPos = new Float32Array(MAX_DOTS * 3);
  const dotCol = new Float32Array(MAX_DOTS * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
  dotGeo.setAttribute('dCol', new THREE.BufferAttribute(dotCol, 3));
  const dotMat = new THREE.ShaderMaterial({
    uniforms: { dpr: { value: dpr } },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `attribute vec3 dCol; uniform float dpr; varying vec3 vCol;
    void main() {
      vCol = dCol;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = 9.0 * dpr;
    }`,
    fragmentShader: `varying vec3 vCol;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float r = length(uv);
      if (r > 0.5) discard;
      float rim = smoothstep(0.30, 0.48, r);
      gl_FragColor = vec4(mix(vCol, vec3(0.08, 0.09, 0.14), rim * 0.85), 0.98);
    }`,
  });
  const dots = new THREE.Points(dotGeo, dotMat);
  dots.frustumCulled = false;
  dots.visible = false;
  overlayScene.add(dots);

  const sync = (visible: boolean, currentDpr: number) => {
    lines.visible = visible;
    dots.visible = visible;
    if (!visible) return;

    const c = rig.getOverlayCurves();
    let segIdx = 0;
    const pushPolyline = (pts: readonly THREE.Vector3[], r: number, g: number, b: number) => {
      for (let i = 0; i < pts.length - 1 && segIdx < MAX_SEGS; i++) {
        const o = segIdx * 6;
        linePos[o] = pts[i].x;
        linePos[o + 1] = pts[i].y;
        linePos[o + 2] = pts[i].z;
        linePos[o + 3] = pts[i + 1].x;
        linePos[o + 4] = pts[i + 1].y;
        linePos[o + 5] = pts[i + 1].z;
        lineCol[o] = r;
        lineCol[o + 1] = g;
        lineCol[o + 2] = b;
        lineCol[o + 3] = r;
        lineCol[o + 4] = g;
        lineCol[o + 5] = b;
        segIdx++;
      }
    };

    // Warm gold spine flow (waist->neck), cyan arm brushstrokes, mint finger ink-strokes, coral lapel parting & bright brass zipper rail
    pushPolyline(c.spine.slice(8), 1.0, 0.84, 0.45);
    pushPolyline(c.armL, 0.34, 0.90, 0.96);
    pushPolyline(c.armR, 0.34, 0.90, 0.96);
    for (let f = 0; f < 5; f++) {
      pushPolyline(c.fingersL[f], 0.48, 0.98, 0.78);
      pushPolyline(c.fingersR[f], 0.48, 0.98, 0.78);
    }
    pushPolyline(c.zipRail, 1.0, 0.88, 0.40);
    pushPolyline(c.lapelL, 0.98, 0.48, 0.56);
    pushPolyline(c.lapelR, 0.98, 0.48, 0.56);

    lineGeo.setDrawRange(0, segIdx * 2);
    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.attributes.color.needsUpdate = true;

    let dIdx = 0;
    const pushDot = (p: THREE.Vector3, r: number, g: number, b: number) => {
      if (dIdx >= MAX_DOTS) return;
      const o = dIdx * 3;
      dotPos[o] = p.x;
      dotPos[o + 1] = p.y;
      dotPos[o + 2] = p.z;
      dotCol[o] = r;
      dotCol[o + 1] = g;
      dotCol[o + 2] = b;
      dIdx++;
    };

    // Highlight live zipper pull tab + pinching fingertips + wrists
    pushDot(c.zipTab, 1.0, 0.86, 0.32);
    pushDot(c.armR[c.armR.length - 1], 0.34, 0.92, 1.0);
    pushDot(c.armL[c.armL.length - 1], 0.34, 0.92, 1.0);
    for (let f = 0; f < 5; f++) {
      pushDot(c.fingersR[f][FINGER_STEPS - 1], f <= 1 ? 1.0 : 0.48, f <= 1 ? 0.52 : 0.98, f <= 1 ? 0.58 : 0.78);
    }

    dotGeo.setDrawRange(0, dIdx);
    dotGeo.attributes.position.needsUpdate = true;
    dotGeo.attributes.dCol.needsUpdate = true;
    dotMat.uniforms.dpr.value = currentDpr;
  };

  return {
    scene: overlayScene,
    sync,
    setVisible: (v) => {
      lines.visible = v;
      dots.visible = v;
    },
    dispose: () => {
      lineGeo.dispose();
      lineMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
    },
  };
}
