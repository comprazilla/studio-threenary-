/**
 * Canonical Universal Humanoid Skeleton & CMU-FBX Motion Retargeting Engine.
 *
 * All characters across Space Painted (Luna, Sora, Aria, Maya, Kira, Elfa, Masculino, Mecha)
 * inherit ONE canonical 19-joint humanoid pose stream derived from `gbionics/cmu-fbx`.
 * Each character supplies only its rest bone pivots/proportions — zero per-character animation code.
 */
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

export const UNIVERSAL_JOINT_NAMES = [
  'hips',
  'lumbar',
  'chest',
  'neck',
  'head',
  'clavicle.R',
  'upperArm.R',
  'forearm.R',
  'hand.R',
  'clavicle.L',
  'upperArm.L',
  'forearm.L',
  'hand.L',
  'thigh.R',
  'shin.R',
  'foot.R',
  'thigh.L',
  'shin.L',
  'foot.L',
] as const;

export type UniversalJointName = (typeof UNIVERSAL_JOINT_NAMES)[number];

const CMU_BONE_NAMES: readonly string[] = [
  'hip',
  'abdomen',
  'chest',
  'neck',
  'head',
  'rCollar',
  'rShldr',
  'rForeArm',
  'rHand',
  'lCollar',
  'lShldr',
  'lForeArm',
  'lHand',
  'rThigh',
  'rShin',
  'rFoot',
  'lThigh',
  'lShin',
  'lFoot',
];

export const UNIVERSAL_JOINT_COUNT = UNIVERSAL_JOINT_NAMES.length; // 19
export const UNIVERSAL_STRIDE = 3 + UNIVERSAL_JOINT_COUNT * 4; // 79 int16s per frame
/** Optional per-frame hand track: [L_curl(5), L_splay(5), R_curl(5), R_splay(5)] = 20 int16s per frame */
export const UNIVERSAL_HAND_STRIDE = 20;
export const DEFAULT_ROOT_SCALE_M = 2.5;
const HF_CMU_ANIM_BASE = 'https://huggingface.co/datasets/gbionics/cmu-fbx/resolve/main/animations';

export interface UniversalClipJson {
  id: string;
  file: string;
  name: string;
  category: string;
  duration: number;
  frames: number;
  fps: number;
  inPlace: boolean;
  data: string;
  /** Optional base64 Int16Array of per-frame finger curls & splays (20 int16s/frame) */
  handData?: string;
  /** Optional preferred camera focus when applying this clip */
  focusHint?: 'body' | 'hands';
}

export interface UniversalPackJson {
  schema: string;
  source: string;
  rootScaleMeters: number;
  joints: string[];
  clips: UniversalClipJson[];
}

export interface UniversalClip {
  id: string;
  file: string;
  name: string;
  category: string;
  duration: number;
  frames: number;
  fps: number;
  inPlace: boolean;
  rootScaleMeters: number;
  values: Float32Array;
  handValues?: Float32Array;
  focusHint?: 'body' | 'hands';
  raw: UniversalClipJson;
}

export interface CmuCatalogEntry {
  file: string;
  description: string;
}

export interface UniversalPose {
  rootOffset: THREE.Vector3;
  quats: THREE.Quaternion[];
}

export function createEmptyUniversalPose(): UniversalPose {
  return {
    rootOffset: new THREE.Vector3(),
    quats: Array.from({ length: UNIVERSAL_JOINT_COUNT }, () => new THREE.Quaternion()),
  };
}

function decodeBase64Int16(b64: string): Float32Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const len = Math.floor(bytes.length / 2);
  const values = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    values[i] = view.getInt16(i * 2, true) / 32767;
  }
  return values;
}

export function decodeUniversalClip(raw: UniversalClipJson, rootScaleMeters = DEFAULT_ROOT_SCALE_M): UniversalClip {
  const values = decodeBase64Int16(raw.data);
  const handValues = raw.handData ? decodeBase64Int16(raw.handData) : undefined;
  return {
    id: raw.id,
    file: raw.file,
    name: raw.name,
    category: raw.category,
    duration: raw.duration,
    frames: raw.frames,
    fps: raw.fps,
    inPlace: raw.inPlace,
    rootScaleMeters,
    values,
    handValues,
    focusHint: raw.focusHint,
    raw,
  };
}

let _packPromise: Promise<UniversalClip[]> | null = null;
let _catalogPromise: Promise<CmuCatalogEntry[]> | null = null;
const _liveClipCache = new Map<string, UniversalClip>();

export function loadUniversalCmuPack(): Promise<UniversalClip[]> {
  if (!_packPromise) {
    _packPromise = fetch('/assets/cmu-universal-pack.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Falha ao carregar pacote CMU (${res.status})`);
        return res.json() as Promise<UniversalPackJson>;
      })
      .then((pack) => {
        const scale = pack.rootScaleMeters || DEFAULT_ROOT_SCALE_M;
        return pack.clips.map((c) => {
          const decoded = decodeUniversalClip(c, scale);
          _liveClipCache.set(c.file, decoded);
          return decoded;
        });
      });
  }
  return _packPromise;
}

export function loadUniversalCmuCatalog(): Promise<CmuCatalogEntry[]> {
  if (!_catalogPromise) {
    _catalogPromise = fetch('/assets/cmu-catalog.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Falha ao carregar catálogo CMU (${res.status})`);
        return res.json() as Promise<Array<[string, string]>>;
      })
      .then((rows) => rows.map(([file, description]) => ({ file, description })));
  }
  return _catalogPromise;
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
 * Fetches ANY `.fbx` animation live from Hugging Face `gbionics/cmu-fbx` and converts it
 * into the Canonical Universal Humanoid Pose format ready for every character in the studio.
 */
export async function fetchAndRetargetCmuFbx(
  fileName: string,
  label?: string,
  inPlace = true
): Promise<UniversalClip> {
  const cached = _liveClipCache.get(fileName);
  if (cached) return cached;

  const url = `${HF_CMU_ANIM_BASE}/${encodeURIComponent(fileName)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erro ${res.status} ao baixar ${fileName} do CMU-FBX`);
  const buf = await res.arrayBuffer();

  const loader = new FBXLoader();
  const group = loader.parse(buf, '');
  const clip = group.animations?.[0];
  if (!clip) throw new Error(`O arquivo ${fileName} não contém faixas de animação.`);

  group.updateMatrixWorld(true);
  const boneObjs = CMU_BONE_NAMES.map((n) => group.getObjectByName(n) ?? null);
  const bindQuats = boneObjs.map((obj) => {
    const q = new THREE.Quaternion();
    if (obj) obj.getWorldQuaternion(q);
    return q;
  });
  const bindQuatsInv = bindQuats.map((q) => q.clone().invert());

  const hipObj = boneObjs[0];
  const rFootObj = boneObjs[15];
  const lFootObj = boneObjs[18];
  const bindHipPos = new THREE.Vector3();
  const rFootPos = new THREE.Vector3();
  const lFootPos = new THREE.Vector3();
  if (hipObj) hipObj.getWorldPosition(bindHipPos);
  if (rFootObj) rFootObj.getWorldPosition(rFootPos);
  if (lFootObj) lFootObj.getWorldPosition(lFootPos);

  const cmuLegHeight = Math.max(100, bindHipPos.y - Math.min(rFootPos.y, lFootPos.y));
  const metersPerUnit = 0.86 / cmuLegHeight;

  const mixer = new THREE.AnimationMixer(group);
  mixer.clipAction(clip).play();

  const fps = 24;
  const rawDuration = Math.max(0.25, clip.duration);
  const startT = rawDuration > 0.6 ? 0.08 : 0;
  const usableDuration = Math.min(6.0, Math.max(0.25, rawDuration - startT));
  const frameCount = Math.max(6, Math.round(usableDuration * fps));

  mixer.setTime(startT);
  group.updateMatrixWorld(true);
  const qFirstHip = new THREE.Quaternion();
  if (hipObj) hipObj.getWorldQuaternion(qFirstHip).multiply(bindQuatsInv[0]);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qFirstHip);
  const yaw0 = Math.atan2(fwd.x, fwd.z);
  const qYawAlign = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0);

  const rawRoots: THREE.Vector3[] = [];
  const rawQuats: THREE.Quaternion[][] = [];
  const tmpPos = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  for (let f = 0; f < frameCount; f++) {
    const t = startT + (f / frameCount) * usableDuration;
    mixer.setTime(t);
    group.updateMatrixWorld(true);

    if (hipObj) hipObj.getWorldPosition(tmpPos);
    else tmpPos.copy(bindHipPos);
    rawRoots.push(tmpPos.clone());

    const fq: THREE.Quaternion[] = [];
    for (let j = 0; j < boneObjs.length; j++) {
      const obj = boneObjs[j];
      if (!obj) {
        fq.push(new THREE.Quaternion());
        continue;
      }
      obj.getWorldQuaternion(tmpQ);
      tmpQ.multiply(bindQuatsInv[j]).premultiply(qYawAlign).normalize();
      if (f > 0 && rawQuats[f - 1][j].dot(tmpQ) < 0) {
        tmpQ.set(-tmpQ.x, -tmpQ.y, -tmpQ.z, -tmpQ.w);
      }
      fq.push(tmpQ.clone());
    }
    rawQuats.push(fq);
  }

  const rootStart = rawRoots[0];
  const rootEnd = rawRoots[rawRoots.length - 1];
  const i16 = new Int16Array(frameCount * UNIVERSAL_STRIDE);
  const clampI16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  for (let f = 0; f < frameCount; f++) {
    const u = frameCount > 1 ? f / (frameCount - 1) : 0;
    const rp = rawRoots[f].clone();
    if (inPlace) {
      rp.x -= rootStart.x + (rootEnd.x - rootStart.x) * u;
      rp.z -= rootStart.z + (rootEnd.z - rootStart.z) * u;
    } else {
      rp.x -= rootStart.x;
      rp.z -= rootStart.z;
    }
    rp.y -= bindHipPos.y;
    rp.multiplyScalar(metersPerUnit).applyQuaternion(qYawAlign);

    const base = f * UNIVERSAL_STRIDE;
    i16[base] = clampI16(THREE.MathUtils.clamp(rp.x / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 1] = clampI16(THREE.MathUtils.clamp(rp.y / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 2] = clampI16(THREE.MathUtils.clamp(rp.z / DEFAULT_ROOT_SCALE_M, -1, 1));

    const fq = rawQuats[f];
    for (let j = 0; j < fq.length; j++) {
      const q = fq[j];
      const o = base + 3 + j * 4;
      i16[o] = clampI16(q.x);
      i16[o + 1] = clampI16(q.y);
      i16[o + 2] = clampI16(q.z);
      i16[o + 3] = clampI16(q.w);
    }
  }

  const raw: UniversalClipJson = {
    id: `cmu_${fileName.replace(/\.fbx$/i, '')}`,
    file: fileName,
    name: label ? label.slice(0, 34) : fileName.replace(/\.fbx$/i, ''),
    category: 'CMU Ao Vivo',
    duration: Number(usableDuration.toFixed(3)),
    frames: frameCount,
    fps,
    inPlace,
    data: bytesToBase64(new Uint8Array(i16.buffer)),
  };

  const decoded = decodeUniversalClip(raw, DEFAULT_ROOT_SCALE_M);
  _liveClipCache.set(fileName, decoded);
  return decoded;
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();

/** Zero-allocation continuous SLERP sampling of any UniversalClip. */
export function sampleUniversalClip(clip: UniversalClip, timeSec: number, out: UniversalPose): UniversalPose {
  const dur = Math.max(0.001, clip.duration);
  const phase = ((timeSec % dur) + dur) % dur / dur;
  const fFloat = phase * clip.frames;
  const f0 = Math.floor(fFloat) % clip.frames;
  const f1 = (f0 + 1) % clip.frames;
  const u = fFloat - Math.floor(fFloat);

  const vals = clip.values;
  const b0 = f0 * UNIVERSAL_STRIDE;
  const b1 = f1 * UNIVERSAL_STRIDE;
  const s = clip.rootScaleMeters;

  out.rootOffset.set(
    ((1 - u) * vals[b0] + u * vals[b1]) * s,
    ((1 - u) * vals[b0 + 1] + u * vals[b1 + 1]) * s,
    ((1 - u) * vals[b0 + 2] + u * vals[b1 + 2]) * s
  );

  for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
    const o0 = b0 + 3 + j * 4;
    const o1 = b1 + 3 + j * 4;
    _qA.set(vals[o0], vals[o0 + 1], vals[o0 + 2], vals[o0 + 3]).normalize();
    _qB.set(vals[o1], vals[o1 + 1], vals[o1 + 2], vals[o1 + 3]).normalize();
    out.quats[j].copy(_qA).slerp(_qB, u).normalize();
  }
  return out;
}

/**
 * Zero-allocation linear sampling of optional per-frame 5-finger curls & splays
 * stored on a `UniversalClip` (`handValues`: 20 floats/frame = [L_curl(5), L_splay(5), R_curl(5), R_splay(5)]).
 * Returns `true` if the clip carries real captured hand tracks.
 */
export function sampleUniversalClipHands(
  clip: UniversalClip,
  timeSec: number,
  outCurl: [[number, number, number, number, number], [number, number, number, number, number]],
  outSplay: [[number, number, number, number, number], [number, number, number, number, number]]
): boolean {
  const hv = clip.handValues;
  if (!hv || hv.length < clip.frames * UNIVERSAL_HAND_STRIDE) return false;
  const dur = Math.max(0.001, clip.duration);
  const phase = (((timeSec % dur) + dur) % dur) / dur;
  const fFloat = phase * clip.frames;
  const f0 = Math.floor(fFloat) % clip.frames;
  const f1 = (f0 + 1) % clip.frames;
  const u = fFloat - Math.floor(fFloat);
  const b0 = f0 * UNIVERSAL_HAND_STRIDE;
  const b1 = f1 * UNIVERSAL_HAND_STRIDE;
  const w0 = 1 - u;

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const sOff = sideIdx * 10;
    const dstC = outCurl[sideIdx];
    const dstS = outSplay[sideIdx];
    for (let f = 0; f < 5; f++) {
      const c = w0 * hv[b0 + sOff + f] + u * hv[b1 + sOff + f];
      const sp = w0 * hv[b0 + sOff + 5 + f] + u * hv[b1 + sOff + 5 + f];
      dstC[f] = THREE.MathUtils.clamp(c, 0, 1);
      dstS[f] = THREE.MathUtils.clamp(sp, -0.35, 0.35);
    }
  }
  return true;
}

/**
 * Computes pure Z-plane A-pose -> T-pose lift quaternion for a character's rest arm vector
 * without introducing any axial twist.
 *   side = +1 (Left, target +X) | side = -1 (Right, target -X)
 */
export function computeArmAtoTQuaternion(fromPivot: THREE.Vector3, toPivot: THREE.Vector3, side: 1 | -1): THREE.Quaternion {
  const dx = toPivot.x - fromPivot.x;
  const dy = toPivot.y - fromPivot.y;
  const horiz = side * dx;
  if (Math.hypot(horiz, dy) < 1e-4) return new THREE.Quaternion();
  const angleFromHoriz = Math.atan2(dy, Math.max(1e-4, horiz));
  // Left (+1): rotate by -angleFromHoriz around +Z to lift onto +X
  // Right (-1): rotate by +angleFromHoriz around +Z to lift onto -X
  const liftZ = side === 1 ? -angleFromHoriz : angleFromHoriz;
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), liftZ);
}

export interface ExperimentsSkeletonHandles {
  bones: THREE.Bone[];
  origin: THREE.Vector3[];
  thoracicIdx: number;
  chestIdx: number;
  clavIndices: [number, number];
  forearmIndices: [number, number];
  footBallIndices: [number, number];
}

/**
 * Universal Skeleton Retargeter for ALL Experiments characters
 * (Aria, Sora, Maya, Kira, Elfa, Elfa V2, Masculino, Masculino V2, Mecha, Robô Tático, Estudo Real).
 *
 * Automatically measures each character's rest A-pose angles, leg height, and floor contact —
 * so ANY CMU-FBX animation works on ANY character without per-character tuning.
 */
export function createUniversalExperimentsRetargeter(h: ExperimentsSkeletonHandles) {
  const { bones, origin, thoracicIdx, chestIdx, clavIndices, forearmIndices, footBallIndices } = h;

  // Measure character's exact A-pose arm angles from rest pivots (sideIdx 0 = Left +1, sideIdx 1 = Right -1)
  const qUpperAtoT: [THREE.Quaternion, THREE.Quaternion] = [
    computeArmAtoTQuaternion(origin[4], origin[5], 1),
    computeArmAtoTQuaternion(origin[7], origin[8], -1),
  ];
  const qForeAtoT: [THREE.Quaternion, THREE.Quaternion] = [
    computeArmAtoTQuaternion(origin[5], origin[6], 1),
    computeArmAtoTQuaternion(origin[8], origin[9], -1),
  ];

  const hipRestPos = origin[0].clone();
  const footRestY = Math.min(origin[12].y, origin[15].y);
  const legScale = Math.max(0.45, Math.min(1.6, (hipRestPos.y - footRestY) / 0.86));
  const soleOffset = Math.min(origin[footBallIndices[0]]?.y ?? 0, origin[footBallIndices[1]]?.y ?? 0);

  // Pre-allocated scratch math (zero per-frame allocations)
  const _wParent = new THREE.Quaternion();
  const _wTarget = new THREE.Quaternion();
  const _qMid = new THREE.Quaternion();
  const _wUpper = new THREE.Quaternion();
  const _wFore = new THREE.Quaternion();
  const _wHand = new THREE.Quaternion();
  const _wTwist = new THREE.Quaternion();
  const _yAxis = new THREE.Vector3(0, 1, 0);
  const _pL = new THREE.Vector3();
  const _pR = new THREE.Vector3();
  const _pBallL = new THREE.Vector3();
  const _pBallR = new THREE.Vector3();
  const _qDamp = new THREE.Quaternion();

  // Map world delta quaternion onto a Three.js bone given its parent's current world quaternion
  const setBoneWorldDelta = (boneIdx: number, parentWorldQ: THREE.Quaternion, desiredWorldQ: THREE.Quaternion) => {
    _wParent.copy(parentWorldQ).invert();
    bones[boneIdx].quaternion.copy(_wParent).multiply(desiredWorldQ).normalize();
  };

  return {
    applyUniversalPose(pose: UniversalPose, headExtraYaw = 0) {
      // Reset non-core secondary bones to identity before writing universal pose
      for (let i = 0; i < bones.length; i++) {
        bones[i].quaternion.identity();
      }

      const Q = pose.quats;
      // 0: Hips (Pelve)
      bones[0].quaternion.copy(Q[0]);
      bones[0].position.set(
        hipRestPos.x + pose.rootOffset.x * legScale,
        hipRestPos.y + pose.rootOffset.y * legScale,
        hipRestPos.z + pose.rootOffset.z * legScale
      );

      // Spine chain: 1 (Tronco/lumbar) -> thoracicIdx (mid) -> chestIdx (Peito/chest) -> 2 (Pescoço) -> 3 (Cabeça)
      setBoneWorldDelta(1, Q[0], Q[1]);
      _qMid.copy(Q[1]).slerp(Q[2], 0.5).normalize();
      setBoneWorldDelta(thoracicIdx, Q[1], _qMid);
      setBoneWorldDelta(chestIdx, _qMid, Q[2]);
      setBoneWorldDelta(2, Q[2], Q[3]);

      if (Math.abs(headExtraYaw) > 1e-4) {
        _wTarget.setFromAxisAngle(_yAxis, headExtraYaw).multiply(Q[4]);
        setBoneWorldDelta(3, Q[3], _wTarget);
      } else {
        setBoneWorldDelta(3, Q[3], Q[4]);
      }

      // Arms: sideIdx 0 = Left (CMU joints 9,10,11,12; bones clav0, 4, 5, fa0, 6)
      //       sideIdx 1 = Right (CMU joints 5,6,7,8; bones clav1, 7, 8, fa1, 9)
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const cmuBase = sideIdx === 0 ? 9 : 5; // 9=clavicle.L, 5=clavicle.R
        const clavIdx = clavIndices[sideIdx];
        const shIdx = 4 + 3 * sideIdx;
        const elIdx = 5 + 3 * sideIdx;
        const faIdx = forearmIndices[sideIdx];
        const wrIdx = 6 + 3 * sideIdx;

        // Clavicle: blend gently (55%) from chest to CMU collar so shoulders stay anatomical
        _qDamp.copy(Q[2]).slerp(Q[cmuBase], 0.55).normalize();
        setBoneWorldDelta(clavIdx, Q[2], _qDamp);

        // UpperArm: deltaWorld(CMU) * A-to-T(char)
        _wUpper.copy(Q[cmuBase + 1]).multiply(qUpperAtoT[sideIdx]).normalize();
        setBoneWorldDelta(shIdx, _qDamp, _wUpper);

        // Forearm: deltaWorld(CMU) * A-to-T(char)
        _wFore.copy(Q[cmuBase + 2]).multiply(qForeAtoT[sideIdx]).normalize();
        setBoneWorldDelta(elIdx, _wUpper, _wFore);

        // Forearm twist bone (Antebraço) shares 45% of wrist rotation cleanly
        _wHand.copy(Q[cmuBase + 3]).multiply(qForeAtoT[sideIdx]).normalize();
        _wTwist.copy(_wFore).slerp(_wHand, 0.45).normalize();
        setBoneWorldDelta(faIdx, _wFore, _wTwist);
        setBoneWorldDelta(wrIdx, _wTwist, _wHand);
      }

      // Legs: sideIdx 0 = Left (CMU joints 16,17,18; bones 10,11,12)
      //       sideIdx 1 = Right (CMU joints 13,14,15; bones 13,14,15)
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const cmuBase = sideIdx === 0 ? 16 : 13;
        const hipIdx = 10 + 3 * sideIdx;
        const kneeIdx = 11 + 3 * sideIdx;
        const ankleIdx = 12 + 3 * sideIdx;

        setBoneWorldDelta(hipIdx, Q[0], Q[cmuBase]);
        setBoneWorldDelta(kneeIdx, Q[cmuBase], Q[cmuBase + 1]);
        // Dampen extreme ankle roll slightly for cleaner cartoon/stylized foot planting
        _qDamp.copy(Q[cmuBase + 1]).slerp(Q[cmuBase + 2], 0.82).normalize();
        setBoneWorldDelta(ankleIdx, Q[cmuBase + 1], _qDamp);
      }

      // Automatic floor grounding: keep lowest foot/toe sole resting cleanly on Y = 0 (never floating or sinking!)
      bones[0].updateMatrixWorld(true);
      bones[12].getWorldPosition(_pL);
      bones[15].getWorldPosition(_pR);
      bones[footBallIndices[0]].getWorldPosition(_pBallL);
      bones[footBallIndices[1]].getWorldPosition(_pBallR);
      const minSoleY = Math.min(_pL.y - footRestY, _pR.y - footRestY, _pBallL.y - soleOffset, _pBallR.y - soleOffset);
      // Allow real jumps upward (when rootOffset.y > 0.06m), otherwise plant firmly on floor
      const jumpLift = Math.max(0, pose.rootOffset.y * legScale - 0.035);
      bones[0].position.y += jumpLift - minSoleY;
    },
  };
}
