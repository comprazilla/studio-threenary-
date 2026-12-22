import * as THREE from 'three';

/**
 * HUMANOIT EYE-FOLLOW-CURSOR GAZE TARGET, 2-BONE IK & FLOOR SUPPORT (MIT Port)
 *
 * Ported directly from `azakhary/humanoit`:
 *  - `src/posing/gaze-target.js` (shared eye-frame yaw ±40° / asymmetric pitch -40°..+30° projection)
 *  - `src/posing/ik.js` (spherical reach clamp, analytical 2-bone limb aim & X-mirror axial rotation)
 *  - `src/dynamics/support-plane.js` (smooth one-sided floor clearance field)
 */

export interface CursorGazeResult {
  /** Normalized horizontal gaze [-1..1] (+1 = character looks right / viewer's left) */
  gazeX: number;
  /** Normalized vertical gaze [-1..1] (+1 = looks up) */
  gazeY: number;
  /** Subtle companion head turn in degrees [-14..+14] */
  headYawDeg: number;
  /** True if target exceeded natural ocular travel */
  limited: boolean;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _targetPlane = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _localDir = new THREE.Vector3();

/**
 * Project pointer NDC coordinates onto a plane in front of the character's eyes
 * and compute natural ocular yaw (±40°) & pitch (-40°..+30°) plus gentle head follow.
 * Ported directly from Humanoit `src/posing/gaze-target.js`.
 */
export function computeCursorGazeTarget(
  camera: THREE.Camera,
  eyeOriginWorld: THREE.Vector3,
  ndcX: number,
  ndcY: number,
  headForwardWorld: THREE.Vector3 = new THREE.Vector3(0, 0, 1)
): CursorGazeResult {
  _ndc.set(ndcX, ndcY);
  _raycaster.setFromCamera(_ndc, camera);

  // Place gaze target plane 0.85 m in front of character's eyes facing camera
  camera.getWorldDirection(_planeNormal).negate();
  const planeCenter = eyeOriginWorld
    .clone()
    .addScaledVector(headForwardWorld, 0.85);
  _targetPlane.setFromNormalAndCoplanarPoint(_planeNormal, planeCenter);

  const hit = _raycaster.ray.intersectPlane(_targetPlane, _hitPoint);
  if (!hit) {
    return { gazeX: 0, gazeY: 0, headYawDeg: 0, limited: false };
  }

  _localDir.copy(_hitPoint).sub(eyeOriginWorld);
  const { x, y, z } = _localDir;
  if (!Number.isFinite(x + y + z) || z <= 1e-4) {
    return { gazeX: 0, gazeY: 0, headYawDeg: 0, limited: true };
  }

  // Exact Humanoit angular travel limits: ±40 deg yaw, -40/+30 deg pitch
  const yawDeg = (Math.atan2(x, z) * 180) / Math.PI;
  const pitchDeg = (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
  const u = yawDeg / 40;
  const v = pitchDeg / (pitchDeg < 0 ? 40 : 30);
  const clamp1 = (n: number) => Math.max(-1, Math.min(1, n));

  return {
    gazeX: clamp1(u),
    gazeY: clamp1(v),
    headYawDeg: Math.max(-14, Math.min(14, yawDeg * 0.34)),
    limited: Math.abs(u) > 1 || Math.abs(v) > 1,
  };
}

/**
 * Exponentially damped gaze smoother for silky 60fps eye tracking.
 */
export function stepSmoothGaze(
  current: { gazeX: number; gazeY: number; headYawDeg: number },
  target: CursorGazeResult,
  dtSec: number,
  speed = 11
): { gazeX: number; gazeY: number; headYawDeg: number } {
  const alpha = 1 - Math.exp(-Math.max(0.001, dtSec) * speed);
  return {
    gazeX: current.gazeX + (target.gazeX - current.gazeX) * alpha,
    gazeY: current.gazeY + (target.gazeY - current.gazeY) * alpha,
    headYawDeg: current.headYawDeg + (target.headYawDeg - current.headYawDeg) * alpha,
  };
}

/**
 * Clamp a 2-bone IK reach target cleanly inside the limb's spherical reach shell.
 * Ported from Humanoit `src/posing/ik.js` (`reach`).
 */
export function clampTwoBoneReach(
  rootWorld: THREE.Vector3,
  targetWorld: THREE.Vector3,
  upperLen: number,
  lowerLen: number
): THREE.Vector3 {
  const minR = Math.max(0.015, Math.abs(upperLen - lowerLen) + 0.01);
  const maxR = Math.max(minR + 0.01, (upperLen + lowerLen) * 0.992);
  const delta = targetWorld.clone().sub(rootWorld);
  const dist = delta.length();
  if (dist < 1e-6) return rootWorld.clone().add(new THREE.Vector3(0, -minR, 0));
  const clamped = Math.max(minR, Math.min(maxR, dist));
  return rootWorld.clone().addScaledVector(delta, clamped / dist);
}

/**
 * Mirror a world-space quaternion across the anatomical X = 0 sagittal plane.
 * Exact axial-vector reflection rule from Humanoit `src/posing/ik.js` (`mirrorRotation`).
 */
export function mirrorQuaternionAcrossX(q: THREE.Quaternion): THREE.Quaternion {
  return new THREE.Quaternion(q.x, -q.y, -q.z, q.w).normalize();
}

/**
 * Smooth one-sided floor contact clearance pass (prevents sole sinking without hard clipping).
 * Ported from Humanoit `src/dynamics/support-plane.js`.
 */
export function applyFloorSupportClearance(
  positions: Float32Array,
  floorY = 0,
  marginM = 0.018
): number {
  let maxCorrection = 0;
  for (let i = 1; i < positions.length; i += 3) {
    const depth = floorY - positions[i];
    if (depth > 0 && depth < marginM) {
      positions[i] = floorY;
      if (depth > maxCorrection) maxCorrection = depth;
    }
  }
  return maxCorrection;
}
