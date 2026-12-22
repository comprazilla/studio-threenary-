/**
 * 100% Free, Zero-API-Key Local 3D Motion Capture Engine (Full Body + 21-Point Hands/Fingers).
 *
 * Uses MediaPipe Pose Landmarker & Hand Landmarker (`@mediapipe/tasks-vision`)
 * running locally in WebAssembly/WebGL to extract real 3D world landmarks directly
 * from any video frame (embedded YouTube player OR local video file), then solves
 * orthonormal 3D joint bases + 5-finger curls/splays into Space Painted's canonical
 * 19-joint `UniversalClip` format.
 */
import * as THREE from 'three';
import {
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
  type Landmark,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { withQuietMediaPipeInit } from './mediapipeLog';
import {
  DEFAULT_ROOT_SCALE_M,
  UNIVERSAL_HAND_STRIDE,
  UNIVERSAL_JOINT_COUNT,
  UNIVERSAL_STRIDE,
  decodeUniversalClip,
  type UniversalClipJson,
} from './universalSkeleton';
import {
  formatTimeMMSS,
  type CompiledYouTubeClip,
  type SavedYouTubeClipRecord,
} from './youtubeMotionCompiler';

export interface CapturedPoseSample {
  /** Relative time in seconds from start of captured clip */
  tSec: number;
  /** 33 MediaPipe 3D world landmarks in meters (hip-centered) */
  worldLandmarks: Landmark[];
  /** 33 MediaPipe 2D normalized image landmarks (0..1) */
  landmarks: NormalizedLandmark[];
}

export interface CapturedSingleHand {
  handedness: 'Left' | 'Right';
  worldLandmarks: Landmark[];
  landmarks: NormalizedLandmark[];
}

export interface CapturedHandSample {
  tSec: number;
  hands: CapturedSingleHand[];
}

export interface CompileMediaPipeClipOptions {
  videoId: string;
  youtubeUrl: string;
  videoTitle: string;
  startSec: number;
  endSec: number;
  inPlace: boolean;
  title?: string;
}

const LOCAL_WASM_ROOT = '/mediapipe-wasm';
const CDN_WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const POSE_MODEL_FULL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const POSE_MODEL_LITE_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let _visionPromise: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>> | null = null;
let _poseLandmarkerPromise: Promise<PoseLandmarker> | null = null;
let _handLandmarkerPromise: Promise<HandLandmarker> | null = null;

async function getVisionFileset() {
  if (!_visionPromise) {
    _visionPromise = FilesetResolver.forVisionTasks(LOCAL_WASM_ROOT).catch(() =>
      FilesetResolver.forVisionTasks(CDN_WASM_ROOT)
    );
  }
  return _visionPromise;
}

async function initPoseLandmarker(): Promise<PoseLandmarker> {
  const vision = await getVisionFileset();
  const attempts: Array<{ model: string; delegate: 'GPU' | 'CPU' }> = [
    { model: POSE_MODEL_FULL_URL, delegate: 'GPU' },
    { model: POSE_MODEL_FULL_URL, delegate: 'CPU' },
    { model: POSE_MODEL_LITE_URL, delegate: 'CPU' },
  ];

  let lastErr: unknown = null;
  for (const cfg of attempts) {
    try {
      return await withQuietMediaPipeInit(() =>
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: cfg.model,
            delegate: cfg.delegate,
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        })
      );
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error('Não foi possível inicializar o rastreador 3D corporal MediaPipe neste navegador.');
}

async function initHandLandmarker(): Promise<HandLandmarker> {
  const vision = await getVisionFileset();
  const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
  let lastErr: unknown = null;
  for (const delegate of delegates) {
    try {
      return await withQuietMediaPipeInit(() =>
        HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate,
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.35,
        })
      );
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error('Não foi possível inicializar o rastreador 3D de mãos MediaPipe neste navegador.');
}

/** Lazy singleton loader for the local MediaPipe PoseLandmarker (zero API key). */
export function getLocalPoseLandmarker(): Promise<PoseLandmarker> {
  if (!_poseLandmarkerPromise) {
    _poseLandmarkerPromise = initPoseLandmarker().catch((err) => {
      _poseLandmarkerPromise = null;
      throw err;
    });
  }
  return _poseLandmarkerPromise;
}

/** Lazy singleton loader for the local MediaPipe HandLandmarker (21 3D landmarks/hand, zero API key). */
export function getLocalHandLandmarker(): Promise<HandLandmarker> {
  if (!_handLandmarkerPromise) {
    _handLandmarkerPromise = initHandLandmarker().catch((err) => {
      _handLandmarkerPromise = null;
      throw err;
    });
  }
  return _handLandmarkerPromise;
}

/** Body-segment edges for the live 2D tracking skeleton preview overlay. */
const POSE_PREVIEW_EDGES: ReadonlyArray<[number, number]> = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [27, 31],
  [24, 26],
  [26, 28],
  [28, 32],
  [0, 11],
  [0, 12],
];

const POSE_PREVIEW_KEYPOINTS: readonly number[] = [
  0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32,
];

/** 21-point hand edges for live finger skeleton overlay. */
const HAND_PREVIEW_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

/** Draws a crisp studio-orange live body tracking skeleton over the captured video canvas. */
export function drawPoseSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number
): void {
  if (landmarks.length < 33) return;
  ctx.save();
  ctx.lineWidth = Math.max(2, width * 0.008);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#f45831';

  for (const [a, b] of POSE_PREVIEW_EDGES) {
    const la = landmarks[a];
    const lb = landmarks[b];
    if (!la || !lb) continue;
    const vis = Math.min(la.visibility ?? 1, lb.visibility ?? 1);
    if (vis < 0.25) continue;
    ctx.beginPath();
    ctx.moveTo(la.x * width, la.y * height);
    ctx.lineTo(lb.x * width, lb.y * height);
    ctx.stroke();
  }

  const r = Math.max(2.5, width * 0.011);
  for (const idx of POSE_PREVIEW_KEYPOINTS) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 1) < 0.25) continue;
    ctx.beginPath();
    ctx.arc(lm.x * width, lm.y * height, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#f45831';
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws crisp 21-point hand & finger skeletons over the captured video canvas. */
export function drawHandSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  hands: NormalizedLandmark[][],
  width: number,
  height: number
): void {
  if (!hands.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const hand of hands) {
    if (hand.length < 21) continue;
    ctx.lineWidth = Math.max(1.8, width * 0.007);
    ctx.strokeStyle = '#f45831';
    for (const [a, b] of HAND_PREVIEW_EDGES) {
      const la = hand[a];
      const lb = hand[b];
      ctx.beginPath();
      ctx.moveTo(la.x * width, la.y * height);
      ctx.lineTo(lb.x * width, lb.y * height);
      ctx.stroke();
    }
    const r = Math.max(2.2, width * 0.009);
    for (let i = 0; i < 21; i++) {
      const lm = hand[i];
      ctx.beginPath();
      ctx.arc(lm.x * width, lm.y * height, i === 0 || i % 4 === 0 ? r * 1.2 : r * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 && i > 0 ? '#ffd166' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = '#f45831';
      ctx.stroke();
    }
  }
  ctx.restore();
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Convert MediaPipe 3D world landmark (+X viewer-right/subject-left, +Y down, +Z away)
 * into Space Painted right-handed world space (+X character left, +Y up, +Z forward).
 * Determinant of diag(1, -1, -1) = +1 (proper rotation, preserves handedness).
 */
function mpToWorld(lm: Landmark): THREE.Vector3 {
  return new THREE.Vector3(lm.x, -lm.y, -lm.z);
}

function safeNormalize(v: THREE.Vector3, fallback: THREE.Vector3): THREE.Vector3 {
  const len = v.length();
  if (!Number.isFinite(len) || len < 1e-5) return fallback.clone();
  return v.multiplyScalar(1 / len);
}

function basisToQuat(xAxis: THREE.Vector3, yAxis: THREE.Vector3, zAxis: THREE.Vector3): THREE.Quaternion {
  const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  return new THREE.Quaternion().setFromRotationMatrix(m).normalize();
}

const V_X = new THREE.Vector3(1, 0, 0);
const V_Y = new THREE.Vector3(0, 1, 0);
const V_Z = new THREE.Vector3(0, 0, 1);

interface SolvedFrame {
  tSec: number;
  quats: THREE.Quaternion[];
  hipToFloorM: number;
  imgHipX: number;
  imgScaleMPerNorm: number;
  hipDepthZ: number;
}

/**
 * Solves all 19 canonical Space Painted world-delta quaternions from 33 MediaPipe worldLandmarks.
 * Verified to match `createUniversalExperimentsRetargeter` (T-pose arm convention, hanging -Y leg convention).
 */
function solveFrameFromMediaPipe(sample: CapturedPoseSample): SolvedFrame {
  const wl = sample.worldLandmarks;
  const il = sample.landmarks;
  const P = (i: number) => mpToWorld(wl[i]);
  const vis = (i: number) => wl[i]?.visibility ?? il[i]?.visibility ?? 1;

  const pHipL = P(23);
  const pHipR = P(24);
  const hipMid = pHipL.clone().add(pHipR).multiplyScalar(0.5);

  const pShL = P(11);
  const pShR = P(12);
  const shMid = pShL.clone().add(pShR).multiplyScalar(0.5);

  const torsoUp = safeNormalize(shMid.clone().sub(hipMid), V_Y);

  // 0: Hips basis (X = Left, Y = Up, Z = Forward)
  const pelvisXRaw = safeNormalize(pHipL.clone().sub(pHipR), V_X);
  const pelvisZ = safeNormalize(new THREE.Vector3().crossVectors(pelvisXRaw, torsoUp), V_Z);
  const pelvisY = safeNormalize(new THREE.Vector3().crossVectors(pelvisZ, pelvisXRaw), V_Y);
  const pelvisX = safeNormalize(new THREE.Vector3().crossVectors(pelvisY, pelvisZ), V_X);
  const qHips = basisToQuat(pelvisX, pelvisY, pelvisZ);

  // 2: Chest basis
  const chestXRaw = safeNormalize(pShL.clone().sub(pShR), pelvisX);
  const chestZ = safeNormalize(new THREE.Vector3().crossVectors(chestXRaw, torsoUp), pelvisZ);
  const chestY = safeNormalize(new THREE.Vector3().crossVectors(chestZ, chestXRaw), pelvisY);
  const chestX = safeNormalize(new THREE.Vector3().crossVectors(chestY, chestZ), pelvisX);
  const qChest = basisToQuat(chestX, chestY, chestZ);

  // 1: Lumbar (midpoint slerp between Hips and Chest)
  const qLumbar = qHips.clone().slerp(qChest, 0.5).normalize();

  // 4: Head & 3: Neck
  const pNose = P(0);
  const pEarL = P(7);
  const pEarR = P(8);
  const earVis = Math.min(vis(7), vis(8), vis(0));
  let qHead = qChest.clone();
  if (earVis > 0.25) {
    const earMid = pEarL.clone().add(pEarR).multiplyScalar(0.5);
    const headXRaw = safeNormalize(pEarL.clone().sub(pEarR), chestX);
    const headZRaw = safeNormalize(pNose.clone().sub(earMid), chestZ);
    const headY = safeNormalize(new THREE.Vector3().crossVectors(headZRaw, headXRaw), chestY);
    const headZ = safeNormalize(new THREE.Vector3().crossVectors(headXRaw, headY), chestZ);
    const headX = safeNormalize(new THREE.Vector3().crossVectors(headY, headZ), chestX);
    const solvedHead = basisToQuat(headX, headY, headZ);
    const blend = THREE.MathUtils.clamp((earVis - 0.25) / 0.45, 0.2, 1);
    qHead = qChest.clone().slerp(solvedHead, blend).normalize();
  }
  const qNeck = qChest.clone().slerp(qHead, 0.45).normalize();

  const quats: THREE.Quaternion[] = new Array(UNIVERSAL_JOINT_COUNT);
  quats[0] = qHips;
  quats[1] = qLumbar;
  quats[2] = qChest;
  quats[3] = qNeck;
  quats[4] = qHead;

  // Arms: Right (side = -1 -> joints 5..8, landmarks 12,14,16,18,20)
  //       Left  (side = +1 -> joints 9..12, landmarks 11,13,15,17,19)
  const solveArm = (
    baseIdx: number,
    side: 1 | -1,
    shI: number,
    elI: number,
    wrI: number,
    pkI: number,
    inI: number
  ) => {
    const pSh = P(shI);
    const pEl = P(elI);
    const pWr = P(wrI);
    const uDir = safeNormalize(pEl.clone().sub(pSh), new THREE.Vector3(side * 0.2, -0.98, 0));
    const fDir = safeNormalize(pWr.clone().sub(pEl), uDir);

    const armX = side === 1 ? uDir.clone() : uDir.clone().negate();

    let fallbackY: THREE.Vector3;
    if (Math.abs(armX.dot(chestZ)) < 0.85) {
      fallbackY = safeNormalize(new THREE.Vector3().crossVectors(chestZ, armX), chestY);
    } else {
      fallbackY = chestY.clone();
    }

    const hingeRaw =
      side === 1
        ? new THREE.Vector3().crossVectors(fDir, uDir)
        : new THREE.Vector3().crossVectors(uDir, fDir);
    const bendSin = hingeRaw.length();

    let armY = fallbackY.clone();
    if (bendSin > 0.14) {
      const hingeUnit = hingeRaw.clone().multiplyScalar(1 / bendSin);
      if (hingeUnit.dot(fallbackY) < -0.75 && bendSin < 0.35) {
        hingeUnit.negate();
      }
      const w = THREE.MathUtils.smoothstep(bendSin, 0.14, 0.42);
      armY = safeNormalize(fallbackY.clone().lerp(hingeUnit, w), fallbackY);
    }

    const armZ = safeNormalize(new THREE.Vector3().crossVectors(armX, armY), chestZ);
    armY = safeNormalize(new THREE.Vector3().crossVectors(armZ, armX), fallbackY);
    const qUpper = basisToQuat(armX, armY, armZ);

    const liftDot = THREE.MathUtils.clamp(uDir.dot(chestY), -0.4, 0.9);
    const clavAngle = side * liftDot * 0.24;
    const qClav = qChest
      .clone()
      .multiply(new THREE.Quaternion().setFromAxisAngle(V_Z, clavAngle))
      .normalize();

    const foreX = side === 1 ? fDir.clone() : fDir.clone().negate();
    let foreY = armY.clone();
    if (Math.abs(foreX.dot(foreY)) > 0.92) {
      foreY = fallbackY.clone();
    }
    const foreZ = safeNormalize(new THREE.Vector3().crossVectors(foreX, foreY), armZ);
    foreY = safeNormalize(new THREE.Vector3().crossVectors(foreZ, foreX), armY);
    const qFore = basisToQuat(foreX, foreY, foreZ);

    let qHand = qFore.clone();
    const handVis = Math.min(vis(pkI), vis(inI), vis(wrI));
    if (handVis > 0.35) {
      const fingerMid = P(pkI).add(P(inI)).multiplyScalar(0.5);
      const hDir = safeNormalize(fingerMid.sub(pWr), fDir);
      if (hDir.dot(fDir) > 0.2) {
        const handX = side === 1 ? hDir.clone() : hDir.clone().negate();
        const handZ = safeNormalize(new THREE.Vector3().crossVectors(handX, foreY), foreZ);
        const handY = safeNormalize(new THREE.Vector3().crossVectors(handZ, handX), foreY);
        const solvedHand = basisToQuat(handX, handY, handZ);
        qHand = qFore.clone().slerp(solvedHand, 0.65).normalize();
      }
    }

    quats[baseIdx] = qClav;
    quats[baseIdx + 1] = qUpper;
    quats[baseIdx + 2] = qFore;
    quats[baseIdx + 3] = qHand;
  };

  solveArm(5, -1, 12, 14, 16, 18, 20);
  solveArm(9, 1, 11, 13, 15, 17, 19);

  // Legs: Right (joints 13..15), Left (joints 16..18)
  const solveLeg = (
    baseIdx: number,
    hipI: number,
    kneeI: number,
    ankleI: number,
    heelI: number,
    toeI: number
  ) => {
    const legVis = Math.min(vis(hipI), vis(kneeI));
    const pHip = P(hipI);
    const pKnee = P(kneeI);
    const pAnkle = P(ankleI);

    const tDir =
      legVis > 0.2
        ? safeNormalize(pKnee.clone().sub(pHip), pelvisY.clone().negate())
        : pelvisY.clone().negate();
    const sDir =
      vis(ankleI) > 0.2
        ? safeNormalize(pAnkle.clone().sub(pKnee), tDir)
        : tDir.clone();

    const thighY = tDir.clone().negate();
    const fallbackX = pelvisX.clone();

    const kneeAxisRaw = new THREE.Vector3().crossVectors(tDir, sDir);
    const kneeSin = kneeAxisRaw.length();
    let thighX = fallbackX.clone();
    if (kneeSin > 0.14) {
      const kUnit = kneeAxisRaw.clone().multiplyScalar(1 / kneeSin);
      if (kUnit.dot(fallbackX) > -0.2) {
        const w = THREE.MathUtils.smoothstep(kneeSin, 0.14, 0.42);
        thighX = safeNormalize(fallbackX.clone().lerp(kUnit, w), fallbackX);
      }
    }

    const thighZ = safeNormalize(new THREE.Vector3().crossVectors(thighX, thighY), pelvisZ);
    thighX = safeNormalize(new THREE.Vector3().crossVectors(thighY, thighZ), fallbackX);
    const qThigh = basisToQuat(thighX, thighY, thighZ);

    const shinY = sDir.clone().negate();
    const shinZ = safeNormalize(new THREE.Vector3().crossVectors(thighX, shinY), thighZ);
    const shinX = safeNormalize(new THREE.Vector3().crossVectors(shinY, shinZ), thighX);
    const qShin = basisToQuat(shinX, shinY, shinZ);

    let qFoot = qShin.clone();
    const footVis = Math.min(vis(heelI), vis(toeI), vis(ankleI));
    if (footVis > 0.35) {
      const footFwd = safeNormalize(P(toeI).sub(P(heelI)), shinZ);
      const footY = safeNormalize(new THREE.Vector3().crossVectors(footFwd, shinX), shinY);
      const footZ = safeNormalize(new THREE.Vector3().crossVectors(shinX, footY), footFwd);
      const footX = safeNormalize(new THREE.Vector3().crossVectors(footY, footZ), shinX);
      const solvedFoot = basisToQuat(footX, footY, footZ);
      const blend = THREE.MathUtils.clamp((footVis - 0.35) / 0.45, 0.2, 0.85);
      qFoot = qShin.clone().slerp(solvedFoot, blend).normalize();
    }

    quats[baseIdx] = qThigh;
    quats[baseIdx + 1] = qShin;
    quats[baseIdx + 2] = qFoot;
  };

  solveLeg(13, 24, 26, 28, 30, 32);
  solveLeg(16, 23, 25, 27, 29, 31);

  const pAnkleL = P(27);
  const pAnkleR = P(28);
  const lowestAnkleY = Math.min(pAnkleL.y, pAnkleR.y);
  const hipToFloorM = Math.max(0.35, Math.min(1.25, hipMid.y - lowestAnkleY));

  const imgHipX = il.length >= 25 ? (il[23].x + il[24].x) * 0.5 : 0.5;
  const imgShY = il.length >= 13 ? (il[11].y + il[12].y) * 0.5 : 0.3;
  const imgAnkleY = il.length >= 29 ? Math.max(il[27].y, il[28].y) : 0.85;
  const imgBodyHeight = Math.max(0.18, Math.abs(imgAnkleY - imgShY));
  const imgScaleMPerNorm = 1.38 / imgBodyHeight;
  const hipDepthZ = hipMid.z - (pAnkleL.z + pAnkleR.z) * 0.5;

  return {
    tSec: sample.tSec,
    quats,
    hipToFloorM,
    imgHipX,
    imgScaleMPerNorm,
    hipDepthZ,
  };
}

function sampleSolvedFrame(frames: SolvedFrame[], tSec: number): {
  quats: THREE.Quaternion[];
  hipToFloorM: number;
  imgHipX: number;
  imgScaleMPerNorm: number;
  hipDepthZ: number;
} {
  const n = frames.length;
  if (tSec <= frames[0].tSec) return frames[0];
  if (tSec >= frames[n - 1].tSec) return frames[n - 1];

  let i = 0;
  while (i < n - 2 && tSec > frames[i + 1].tSec) i++;
  const a = frames[i];
  const b = frames[i + 1];
  const span = Math.max(1e-4, b.tSec - a.tSec);
  const u = Math.max(0, Math.min(1, (tSec - a.tSec) / span));

  const quats = new Array<THREE.Quaternion>(UNIVERSAL_JOINT_COUNT);
  for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
    quats[j] = a.quats[j].clone().slerp(b.quats[j], u).normalize();
  }
  return {
    quats,
    hipToFloorM: THREE.MathUtils.lerp(a.hipToFloorM, b.hipToFloorM, u),
    imgHipX: THREE.MathUtils.lerp(a.imgHipX, b.imgHipX, u),
    imgScaleMPerNorm: THREE.MathUtils.lerp(a.imgScaleMPerNorm, b.imgScaleMPerNorm, u),
    hipDepthZ: THREE.MathUtils.lerp(a.hipDepthZ, b.hipDepthZ, u),
  };
}

/**
 * Compiles captured local MediaPipe 3D full-body pose samples into a smooth, 24fps
 * canonical `UniversalClip` ready to animate Sol, Luna, and every Experiments character.
 */
export function compileMediaPipeFramesToUniversalClip(
  samples: CapturedPoseSample[],
  opts: CompileMediaPipeClipOptions
): CompiledYouTubeClip {
  if (samples.length < 4) {
    throw new Error('Poucas poses 3D detectadas. Certifique-se de que a pessoa aparece bem no player.');
  }

  const sorted = [...samples].sort((a, b) => a.tSec - b.tSec);
  const t0 = sorted[0].tSec;
  const rawDuration = sorted[sorted.length - 1].tSec - t0;
  const duration = Math.max(0.8, rawDuration > 0.35 ? rawDuration : Math.max(1, opts.endSec - opts.startSec));

  const solved: SolvedFrame[] = sorted.map((s, idx) => {
    const sf = solveFrameFromMediaPipe(s);
    sf.tSec = rawDuration > 0.35 ? s.tSec - t0 : (idx / Math.max(1, sorted.length - 1)) * duration;
    return sf;
  });

  const heights = solved.map((s) => s.hipToFloorM).sort((a, b) => a - b);
  const refHipHeight = heights[Math.min(heights.length - 1, Math.floor(heights.length * 0.75))] || 0.85;
  const startHipX = solved[0].imgHipX;
  const endHipX = solved[solved.length - 1].imgHipX;
  const startDepthZ = solved[0].hipDepthZ;

  const fps = 24;
  const frameCount = Math.max(16, Math.round(duration * fps));
  const resampledQuats: THREE.Quaternion[][] = new Array(frameCount);
  const resampledRoots: THREE.Vector3[] = new Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const u = frameCount > 1 ? f / (frameCount - 1) : 0;
    const t = u * duration;
    const s = sampleSolvedFrame(solved, t);
    resampledQuats[f] = s.quats;

    const driftHipX = opts.inPlace ? startHipX + (endHipX - startHipX) * u : startHipX;
    const rawRx = (s.imgHipX - driftHipX) * s.imgScaleMPerNorm;
    const rx = THREE.MathUtils.clamp(opts.inPlace ? rawRx * 0.55 : rawRx, -0.75, 0.75);
    const ry = THREE.MathUtils.clamp(s.hipToFloorM - refHipHeight, -0.45, 0.55);
    const rz = THREE.MathUtils.clamp((s.hipDepthZ - startDepthZ) * (opts.inPlace ? 0.35 : 0.7), -0.45, 0.45);
    resampledRoots[f] = new THREE.Vector3(rx, ry, rz);
  }

  for (let f = 1; f < frameCount; f++) {
    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      if (resampledQuats[f - 1][j].dot(resampledQuats[f][j]) < 0) {
        const q = resampledQuats[f][j];
        q.set(-q.x, -q.y, -q.z, -q.w);
      }
    }
  }

  const kernel = [0.1, 0.22, 0.36, 0.22, 0.1];
  const smoothedQuats: THREE.Quaternion[][] = new Array(frameCount);
  const smoothedRoots: THREE.Vector3[] = new Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const rSum = new THREE.Vector3();
    const fq: THREE.Quaternion[] = new Array(UNIVERSAL_JOINT_COUNT);

    for (let k = -2; k <= 2; k++) {
      const idx = Math.max(0, Math.min(frameCount - 1, f + k));
      rSum.addScaledVector(resampledRoots[idx], kernel[k + 2]);
    }
    smoothedRoots[f] = rSum;

    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      let sw = 0;
      const refQ = resampledQuats[f][j];
      for (let k = -2; k <= 2; k++) {
        const idx = Math.max(0, Math.min(frameCount - 1, f + k));
        const q = resampledQuats[idx][j];
        const sign = refQ.dot(q) < 0 ? -1 : 1;
        const w = kernel[k + 2] * sign;
        sx += q.x * w;
        sy += q.y * w;
        sz += q.z * w;
        sw += q.w * w;
      }
      fq[j] = new THREE.Quaternion(sx, sy, sz, sw).normalize();
    }
    smoothedQuats[f] = fq;
  }

  const i16 = new Int16Array(frameCount * UNIVERSAL_STRIDE);
  const clampI16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  for (let f = 0; f < frameCount; f++) {
    const rp = smoothedRoots[f];
    const base = f * UNIVERSAL_STRIDE;
    i16[base] = clampI16(THREE.MathUtils.clamp(rp.x / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 1] = clampI16(THREE.MathUtils.clamp(rp.y / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 2] = clampI16(THREE.MathUtils.clamp(rp.z / DEFAULT_ROOT_SCALE_M, -1, 1));

    const fq = smoothedQuats[f];
    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      const q = fq[j];
      if (f > 0 && smoothedQuats[f - 1][j].dot(q) < 0) {
        q.set(-q.x, -q.y, -q.z, -q.w);
      }
      const o = base + 3 + j * 4;
      i16[o] = clampI16(q.x);
      i16[o + 1] = clampI16(q.y);
      i16[o + 2] = clampI16(q.z);
      i16[o + 3] = clampI16(q.w);
    }
  }

  const cleanTitle = (opts.title || opts.videoTitle || 'Movimento YouTube').trim().slice(0, 34);
  const id = `mp_${opts.videoId}_${Math.round(opts.startSec * 10)}_${Math.round(opts.endSec * 10)}_${Date.now().toString(36)}`;
  const clipJson: UniversalClipJson = {
    id,
    file: `mediapipe:${opts.videoId}@${formatTimeMMSS(opts.startSec)}-${formatTimeMMSS(opts.endSec)}`,
    name: cleanTitle,
    category: 'YouTube 3D',
    duration: Number(duration.toFixed(3)),
    frames: frameCount,
    fps,
    inPlace: opts.inPlace,
    focusHint: 'body',
    data: bytesToBase64(new Uint8Array(i16.buffer)),
  };

  const record: SavedYouTubeClipRecord = {
    id,
    videoId: opts.videoId,
    youtubeUrl: opts.youtubeUrl,
    videoTitle: opts.videoTitle || cleanTitle,
    startSec: Number(opts.startSec.toFixed(1)),
    endSec: Number(opts.endSec.toFixed(1)),
    summary: `Captura corporal 3D local concluída (${samples.length} poses em ${duration.toFixed(1)}s · 100% gratuito).`,
    createdAt: new Date().toISOString(),
    clipJson,
  };

  return {
    record,
    clip: decodeUniversalClip(clipJson, DEFAULT_ROOT_SCALE_M),
  };
}

// ============================================================================
// 21-Point Hand & Finger 3D Retargeter (Close-Up Hands / Sign / Finger Tests)
// ============================================================================

interface SolvedHandMetrics {
  curl: [number, number, number, number, number];
  splay: [number, number, number, number, number];
  palmQuat: THREE.Quaternion;
}

function vecAngle(a: THREE.Vector3, b: THREE.Vector3): number {
  return Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
}

function solveSingleHandMetrics(hand: CapturedSingleHand): SolvedHandMetrics {
  const pts = hand.worldLandmarks.map(mpToWorld);
  const wrist = pts[0];
  const idxMcp = pts[5];
  const midMcp = pts[9];
  const ringMcp = pts[13];
  const pinkyMcp = pts[17];

  const palmLen = Math.max(0.03, midMcp.distanceTo(wrist));
  const palmUp = safeNormalize(midMcp.clone().sub(wrist), V_Y);
  const palmAcrossRaw = safeNormalize(idxMcp.clone().sub(pinkyMcp), V_X);
  const palmNorm = safeNormalize(new THREE.Vector3().crossVectors(palmAcrossRaw, palmUp), V_Z);
  const palmAcross = safeNormalize(new THREE.Vector3().crossVectors(palmUp, palmNorm), V_X);
  const palmQuat = basisToQuat(palmAcross, palmUp, palmNorm);

  const curl: [number, number, number, number, number] = [0.15, 0.15, 0.15, 0.15, 0.15];
  const splay: [number, number, number, number, number] = [0.03, 0.02, 0, -0.02, -0.03];

  // Thumb (1,2,3,4): combine joint flexion + opposition distance to ring MCP
  const t0 = safeNormalize(pts[2].clone().sub(pts[1]), palmUp);
  const t1 = safeNormalize(pts[3].clone().sub(pts[2]), t0);
  const t2 = safeNormalize(pts[4].clone().sub(pts[3]), t1);
  const thumbBend = vecAngle(t0, t1) + vecAngle(t1, t2);
  const thumbDistRatio = pts[4].distanceTo(ringMcp) / palmLen;
  const thumbFromDist = THREE.MathUtils.clamp((1.18 - thumbDistRatio) / 0.72, 0, 1);
  const thumbFromBend = THREE.MathUtils.clamp((thumbBend - 0.18) / 1.45, 0, 1);
  curl[0] = THREE.MathUtils.clamp(thumbFromBend * 0.55 + thumbFromDist * 0.45, 0, 1);

  const thumbDir = safeNormalize(pts[3].clone().sub(pts[1]), palmAcross);
  splay[0] = THREE.MathUtils.clamp(thumbDir.dot(palmAcross) * 0.22, -0.18, 0.25);

  // Fingers 1..4: Index, Middle, Ring, Pinky
  const chains: ReadonlyArray<[number, number, number, number]> = [
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ];

  // Reference middle-finger lateral angle in palm plane for relative splay
  const midProx = safeNormalize(pts[10].clone().sub(pts[9]), palmUp);
  const midLat = Math.atan2(midProx.dot(palmAcross), Math.max(0.15, midProx.dot(palmUp)));

  for (let k = 0; k < 4; k++) {
    const [mcp, pip, dip, tip] = chains[k];
    const vPalm = safeNormalize(pts[mcp].clone().sub(wrist), palmUp);
    const v1 = safeNormalize(pts[pip].clone().sub(pts[mcp]), vPalm);
    const v2 = safeNormalize(pts[dip].clone().sub(pts[pip]), v1);
    const v3 = safeNormalize(pts[tip].clone().sub(pts[dip]), v2);

    const bendSum = vecAngle(vPalm, v1) * 0.85 + vecAngle(v1, v2) + vecAngle(v2, v3) * 0.9;
    curl[k + 1] = THREE.MathUtils.clamp((bendSum - 0.28) / 3.15, 0, 1);

    const lat = Math.atan2(v1.dot(palmAcross), Math.max(0.15, v1.dot(palmUp)));
    const rel = lat - midLat;
    splay[k + 1] = THREE.MathUtils.clamp(rel * 0.55, -0.25, 0.25);
  }
  splay[2] = 0;

  return { curl, splay, palmQuat };
}

function rotAxisDeg(axis: THREE.Vector3, deg: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180);
}

/**
 * Compiles captured 21-point MediaPipe Hand samples into a 24fps `UniversalClip`
 * with real per-frame 5-finger curl/splay (`handData`) + expressive wrist motion
 * and `focusHint: 'hands'` so Sol automatically zooms smoothly onto her hand!
 */
export function compileMediaPipeHandsToUniversalClip(
  samples: CapturedHandSample[],
  opts: CompileMediaPipeClipOptions
): CompiledYouTubeClip {
  if (samples.length < 4) {
    throw new Error('Poucas poses de mão detectadas. Deixe a mão bem visível no player e tente novamente.');
  }

  const sorted = [...samples].sort((a, b) => a.tSec - b.tSec);
  const t0 = sorted[0].tSec;
  const rawDuration = sorted[sorted.length - 1].tSec - t0;
  const duration = Math.max(0.8, rawDuration > 0.35 ? rawDuration : Math.max(1, opts.endSec - opts.startSec));

  // Detect if video has 2 hands or is a 1-hand close-up (like Chris Jones's Hand Test II)
  const twoHandFrames = sorted.filter((s) => s.hands.length >= 2).length;
  const isTwoHandVideo = twoHandFrames >= Math.max(3, sorted.length * 0.25);

  interface SolvedHandFrame {
    tSec: number;
    lCurl: [number, number, number, number, number];
    lSplay: [number, number, number, number, number];
    lPalm: THREE.Quaternion | null;
    rCurl: [number, number, number, number, number];
    rSplay: [number, number, number, number, number];
    rPalm: THREE.Quaternion | null;
  }

  const relaxedCurl: [number, number, number, number, number] = [0.16, 0.2, 0.25, 0.31, 0.36];
  const relaxedSplay: [number, number, number, number, number] = [0.02, 0.015, 0, -0.015, -0.025];

  let lastL: SolvedHandMetrics | null = null;
  let lastR: SolvedHandMetrics | null = null;

  const solved: SolvedHandFrame[] = sorted.map((s, idx) => {
    const tSec = rawDuration > 0.35 ? s.tSec - t0 : (idx / Math.max(1, sorted.length - 1)) * duration;

    if (isTwoHandVideo) {
      let leftH = s.hands.find((h) => h.handedness === 'Left');
      let rightH = s.hands.find((h) => h.handedness === 'Right');
      if (!leftH && !rightH && s.hands.length > 0) leftH = s.hands[0];
      if (leftH) lastL = solveSingleHandMetrics(leftH);
      if (rightH) lastR = solveSingleHandMetrics(rightH);
    } else if (s.hands[0]) {
      // Single-hand close-up: drive Sol's Left hand (default `hands` camera focus!) directly
      lastL = solveSingleHandMetrics(s.hands[0]);
    }

    return {
      tSec,
      lCurl: lastL ? [...lastL.curl] : [...relaxedCurl],
      lSplay: lastL ? [...lastL.splay] : [...relaxedSplay],
      lPalm: lastL ? lastL.palmQuat.clone() : null,
      rCurl: lastR ? [...lastR.curl] : [...relaxedCurl],
      rSplay: lastR ? [...lastR.splay] : [...relaxedSplay],
      rPalm: lastR ? lastR.palmQuat.clone() : null,
    };
  });

  const baseLPalmInv = solved.find((s) => s.lPalm)?.lPalm?.clone().invert() ?? new THREE.Quaternion();
  const baseRPalmInv = solved.find((s) => s.rPalm)?.rPalm?.clone().invert() ?? new THREE.Quaternion();

  const fps = 24;
  const frameCount = Math.max(16, Math.round(duration * fps));
  const rawQuats: THREE.Quaternion[][] = new Array(frameCount);
  const rawHandTrack: Float32Array[] = new Array(frameCount);

  const qTtoDownL = rotAxisDeg(V_Z, -90);
  const qTtoDownR = rotAxisDeg(V_Z, 90);
  const qIdentity = new THREE.Quaternion();

  for (let f = 0; f < frameCount; f++) {
    const u = frameCount > 1 ? f / (frameCount - 1) : 0;
    const t = u * duration;

    let seg = 0;
    while (seg < solved.length - 2 && t > solved[seg + 1].tSec) seg++;
    const a = solved[seg];
    const b = solved[Math.min(solved.length - 1, seg + 1)];
    const span = Math.max(1e-4, b.tSec - a.tSec);
    const alpha = THREE.MathUtils.clamp((t - a.tSec) / span, 0, 1);

    const ht = new Float32Array(UNIVERSAL_HAND_STRIDE);
    for (let k = 0; k < 5; k++) {
      ht[k] = THREE.MathUtils.lerp(a.lCurl[k], b.lCurl[k], alpha);
      ht[5 + k] = THREE.MathUtils.lerp(a.lSplay[k], b.lSplay[k], alpha);
      ht[10 + k] = THREE.MathUtils.lerp(a.rCurl[k], b.rCurl[k], alpha);
      ht[15 + k] = THREE.MathUtils.lerp(a.rSplay[k], b.rSplay[k], alpha);
    }
    rawHandTrack[f] = ht;

    const lPalmA = a.lPalm ?? qIdentity;
    const lPalmB = b.lPalm ?? lPalmA;
    const qLPalmDelta = lPalmA.clone().slerp(lPalmB, alpha).multiply(baseLPalmInv).normalize();
    // Dampen extreme close-up camera rotations to natural anatomical wrist range
    const qLWristDelta = qIdentity.clone().slerp(qLPalmDelta, 0.52).normalize();

    const rPalmA = a.rPalm ?? qIdentity;
    const rPalmB = b.rPalm ?? rPalmA;
    const qRPalmDelta = rPalmA.clone().slerp(rPalmB, alpha).multiply(baseRPalmInv).normalize();
    const qRWristDelta = qIdentity.clone().slerp(qRPalmDelta, 0.52).normalize();

    // Subtle alive breathing in torso & head while showcasing the active hand(s) clearly forward
    const breath = Math.sin(t * 1.8);
    const quats: THREE.Quaternion[] = Array.from({ length: UNIVERSAL_JOINT_COUNT }, () => new THREE.Quaternion());
    quats[0] = rotAxisDeg(V_Y, breath * 1.2);
    quats[1] = rotAxisDeg(V_X, 1.5 + breath * 0.8);
    quats[2] = rotAxisDeg(V_X, 2.5 + breath * 1.2);
    quats[3] = rotAxisDeg(V_X, 3.5).multiply(rotAxisDeg(V_Y, isTwoHandVideo ? 0 : 8));
    quats[4] = rotAxisDeg(V_X, 6.5).multiply(rotAxisDeg(V_Y, isTwoHandVideo ? 0 : 14));

    // Left Arm (joints 9..12): lifted cleanly forward in hand-showcase pose
    const qUpperLFromDown = rotAxisDeg(V_Z, 18)
      .multiply(rotAxisDeg(V_X, -38))
      .multiply(rotAxisDeg(V_Y, -12))
      .normalize();
    const qForeLFromDown = qUpperLFromDown
      .clone()
      .multiply(rotAxisDeg(V_X, -76))
      .multiply(rotAxisDeg(V_Y, 18))
      .normalize();
    quats[9] = quats[2].clone().multiply(rotAxisDeg(V_Z, 5)).normalize();
    quats[10] = qUpperLFromDown.clone().multiply(qTtoDownL).normalize();
    quats[11] = qForeLFromDown.clone().multiply(qTtoDownL).normalize();
    quats[12] = qLWristDelta.clone().multiply(quats[11]).normalize();

    // Right Arm (joints 5..8): lifted if 2-hand video, otherwise relaxed natural pose
    if (isTwoHandVideo) {
      const qUpperRFromDown = rotAxisDeg(V_Z, -18)
        .multiply(rotAxisDeg(V_X, -38))
        .multiply(rotAxisDeg(V_Y, 12))
        .normalize();
      const qForeRFromDown = qUpperRFromDown
        .clone()
        .multiply(rotAxisDeg(V_X, -76))
        .multiply(rotAxisDeg(V_Y, -18))
        .normalize();
      quats[5] = quats[2].clone().multiply(rotAxisDeg(V_Z, -5)).normalize();
      quats[6] = qUpperRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[7] = qForeRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[8] = qRWristDelta.clone().multiply(quats[7]).normalize();
    } else {
      const qUpperRFromDown = rotAxisDeg(V_Z, -9).multiply(rotAxisDeg(V_X, -4)).normalize();
      const qForeRFromDown = qUpperRFromDown.clone().multiply(rotAxisDeg(V_X, -12)).normalize();
      quats[5] = quats[2].clone();
      quats[6] = qUpperRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[7] = qForeRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[8] = quats[7].clone();
    }

    rawQuats[f] = quats;
  }

  // Smooth finger tracks & quaternions with 5-tap Gaussian kernel
  const kernel = [0.1, 0.22, 0.36, 0.22, 0.1];
  const i16 = new Int16Array(frameCount * UNIVERSAL_STRIDE);
  const handI16 = new Int16Array(frameCount * UNIVERSAL_HAND_STRIDE);
  const clampI16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  let prevQuats: THREE.Quaternion[] | null = null;
  for (let f = 0; f < frameCount; f++) {
    const base = f * UNIVERSAL_STRIDE;
    i16[base] = 0;
    i16[base + 1] = 0;
    i16[base + 2] = 0;

    const fq: THREE.Quaternion[] = new Array(UNIVERSAL_JOINT_COUNT);
    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      let sx = 0, sy = 0, sz = 0, sw = 0;
      const refQ = rawQuats[f][j];
      for (let k = -2; k <= 2; k++) {
        const idx = Math.max(0, Math.min(frameCount - 1, f + k));
        const q = rawQuats[idx][j];
        const sign = refQ.dot(q) < 0 ? -1 : 1;
        const w = kernel[k + 2] * sign;
        sx += q.x * w;
        sy += q.y * w;
        sz += q.z * w;
        sw += q.w * w;
      }
      const sq = new THREE.Quaternion(sx, sy, sz, sw).normalize();
      if (prevQuats && prevQuats[j].dot(sq) < 0) sq.set(-sq.x, -sq.y, -sq.z, -sq.w);
      fq[j] = sq;
      const o = base + 3 + j * 4;
      i16[o] = clampI16(sq.x);
      i16[o + 1] = clampI16(sq.y);
      i16[o + 2] = clampI16(sq.z);
      i16[o + 3] = clampI16(sq.w);
    }
    prevQuats = fq;

    const hBase = f * UNIVERSAL_HAND_STRIDE;
    for (let c = 0; c < UNIVERSAL_HAND_STRIDE; c++) {
      let sum = 0;
      for (let k = -2; k <= 2; k++) {
        const idx = Math.max(0, Math.min(frameCount - 1, f + k));
        sum += rawHandTrack[idx][c] * kernel[k + 2];
      }
      handI16[hBase + c] = clampI16(THREE.MathUtils.clamp(sum, -1, 1));
    }
  }

  const cleanTitle = (opts.title || opts.videoTitle || 'Mãos YouTube').trim().slice(0, 34);
  const id = `mph_${opts.videoId}_${Math.round(opts.startSec * 10)}_${Math.round(opts.endSec * 10)}_${Date.now().toString(36)}`;
  const clipJson: UniversalClipJson = {
    id,
    file: `mediapipe-hand:${opts.videoId}@${formatTimeMMSS(opts.startSec)}-${formatTimeMMSS(opts.endSec)}`,
    name: cleanTitle,
    category: 'Mãos 3D',
    duration: Number(duration.toFixed(3)),
    frames: frameCount,
    fps,
    inPlace: true,
    focusHint: 'hands',
    data: bytesToBase64(new Uint8Array(i16.buffer)),
    handData: bytesToBase64(new Uint8Array(handI16.buffer)),
  };

  const record: SavedYouTubeClipRecord = {
    id,
    videoId: opts.videoId,
    youtubeUrl: opts.youtubeUrl,
    videoTitle: opts.videoTitle || cleanTitle,
    startSec: Number(opts.startSec.toFixed(1)),
    endSec: Number(opts.endSec.toFixed(1)),
    summary: `Captura 3D de mãos e 5 dedos concluída (${samples.length} quadros em ${duration.toFixed(1)}s · 100% gratuito).`,
    createdAt: new Date().toISOString(),
    clipJson,
  };

  return {
    record,
    clip: decodeUniversalClip(clipJson, DEFAULT_ROOT_SCALE_M),
  };
}
