import * as THREE from 'three';
import {
  DEFAULT_ROOT_SCALE_M,
  UNIVERSAL_JOINT_COUNT,
  UNIVERSAL_STRIDE,
  decodeUniversalClip,
  type UniversalClip,
  type UniversalClipJson,
} from './universalSkeleton';

export interface YouTubePoseKeyframe {
  t: number;
  hipX: number;
  hipY: number;
  hipZ: number;
  hipPitch: number;
  hipYaw: number;
  hipRoll: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  rArmPitch: number;
  rArmAbduct: number;
  rArmTwist: number;
  rElbowBend: number;
  rWristPitch: number;
  rWristYaw: number;
  lArmPitch: number;
  lArmAbduct: number;
  lArmTwist: number;
  lElbowBend: number;
  lWristPitch: number;
  lWristYaw: number;
  rHipPitch: number;
  rHipAbduct: number;
  rHipYaw: number;
  rKneeBend: number;
  rAnklePitch: number;
  lHipPitch: number;
  lHipAbduct: number;
  lHipYaw: number;
  lKneeBend: number;
  lAnklePitch: number;
}

export interface YouTubeMotionPayload {
  videoId: string;
  youtubeUrl: string;
  startSec: number;
  endSec: number;
  duration: number;
  title: string;
  category: string;
  summary: string;
  inPlace: boolean;
  keyframes: YouTubePoseKeyframe[];
}

export interface SavedYouTubeClipRecord {
  id: string;
  videoId: string;
  youtubeUrl: string;
  videoTitle: string;
  startSec: number;
  endSec: number;
  summary: string;
  createdAt: string;
  clipJson: UniversalClipJson;
}

export interface CompiledYouTubeClip {
  record: SavedYouTubeClipRecord;
  clip: UniversalClip;
}

const STORAGE_KEY = 'space-painted-youtube-clips-v1';
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DEG = Math.PI / 180;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

export function extractYouTubeIdClient(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YT_ID_RE.test(trimmed)) return trimmed;
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      return YT_ID_RE.test(seg) ? seg : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = parsed.searchParams.get('v');
      if (v && YT_ID_RE.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live')) {
        return YT_ID_RE.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Parses `?t=19`, `?t=1m20s`, `&start=19`, or `#t=19s` from a YouTube URL. */
export function extractYouTubeStartSeconds(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  try {
    const parsed = new URL(candidate);
    const param =
      parsed.searchParams.get('t') ??
      parsed.searchParams.get('start') ??
      (parsed.hash.startsWith('#t=') ? parsed.hash.slice(3) : null);
    if (!param) return null;
    const clean = param.trim().toLowerCase();
    if (/^\d+(\.\d+)?s?$/.test(clean)) {
      const n = Number(clean.replace(/s$/, ''));
      return Number.isFinite(n) && n >= 0 ? n : null;
    }
    const hms = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s?)?$/.exec(clean);
    if (hms && (hms[1] || hms[2] || hms[3])) {
      const secs = (Number(hms[1] || 0) * 3600) + (Number(hms[2] || 0) * 60) + Number(hms[3] || 0);
      return Number.isFinite(secs) && secs >= 0 ? secs : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatTimeMMSS(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.round((rem - whole) * 10);
  const adjWhole = tenths === 10 ? whole + 1 : whole;
  const adjTenths = tenths === 10 ? 0 : tenths;
  const finalMins = mins + Math.floor(adjWhole / 60);
  const finalSec = adjWhole % 60;
  return `${finalMins}:${String(finalSec).padStart(2, '0')}${adjTenths > 0 ? `.${adjTenths}` : ''}`;
}

export function parseTimeInput(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  if (cleaned.includes(':')) {
    const parts = cleaned.split(':').map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function catmullScalar(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

const SCALAR_KEYS: Array<keyof YouTubePoseKeyframe> = [
  'hipX',
  'hipY',
  'hipZ',
  'hipPitch',
  'hipYaw',
  'hipRoll',
  'spinePitch',
  'spineYaw',
  'spineRoll',
  'headPitch',
  'headYaw',
  'headRoll',
  'rArmPitch',
  'rArmAbduct',
  'rArmTwist',
  'rElbowBend',
  'rWristPitch',
  'rWristYaw',
  'lArmPitch',
  'lArmAbduct',
  'lArmTwist',
  'lElbowBend',
  'lWristPitch',
  'lWristYaw',
  'rHipPitch',
  'rHipAbduct',
  'rHipYaw',
  'rKneeBend',
  'rAnklePitch',
  'lHipPitch',
  'lHipAbduct',
  'lHipYaw',
  'lKneeBend',
  'lAnklePitch',
];

function sampleKeyframeAt(keyframes: YouTubePoseKeyframe[], t: number): YouTubePoseKeyframe {
  const n = keyframes.length;
  if (t <= keyframes[0].t) return keyframes[0];
  if (t >= keyframes[n - 1].t) return keyframes[n - 1];

  let seg = 0;
  while (seg < n - 2 && t > keyframes[seg + 1].t) seg++;
  const k0 = keyframes[Math.max(0, seg - 1)];
  const k1 = keyframes[seg];
  const k2 = keyframes[seg + 1];
  const k3 = keyframes[Math.min(n - 1, seg + 2)];
  const span = Math.max(1e-4, k2.t - k1.t);
  const u = Math.max(0, Math.min(1, (t - k1.t) / span));

  const out: YouTubePoseKeyframe = { ...k1, t };
  for (const key of SCALAR_KEYS) {
    out[key] = catmullScalar(k0[key], k1[key], k2[key], k3[key], u);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function unwrapYawChannel(keyframes: YouTubePoseKeyframe[]): YouTubePoseKeyframe[] {
  if (keyframes.length < 2) return keyframes;
  const out = keyframes.map((k) => ({ ...k }));
  for (let i = 1; i < out.length; i++) {
    let diff = out[i].hipYaw - out[i - 1].hipYaw;
    while (diff > 180) {
      out[i].hipYaw -= 360;
      diff -= 360;
    }
    while (diff < -180) {
      out[i].hipYaw += 360;
      diff += 360;
    }
  }
  return out;
}

function rotAxis(axis: THREE.Vector3, deg: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, deg * DEG);
}

function evalPoseQuaternions(kf: YouTubePoseKeyframe): THREE.Quaternion[] {
  const quats: THREE.Quaternion[] = new Array(UNIVERSAL_JOINT_COUNT);

  // 0: Hips
  const qHips = rotAxis(Y_AXIS, kf.hipYaw)
    .multiply(rotAxis(X_AXIS, kf.hipPitch))
    .multiply(rotAxis(Z_AXIS, kf.hipRoll))
    .normalize();
  quats[0] = qHips;

  // 1: Lumbar (45% spine), 2: Chest (100% spine)
  const qLumbar = qHips
    .clone()
    .multiply(rotAxis(Y_AXIS, kf.spineYaw * 0.45))
    .multiply(rotAxis(X_AXIS, kf.spinePitch * 0.45))
    .multiply(rotAxis(Z_AXIS, kf.spineRoll * 0.45))
    .normalize();
  quats[1] = qLumbar;

  const qChest = qHips
    .clone()
    .multiply(rotAxis(Y_AXIS, kf.spineYaw))
    .multiply(rotAxis(X_AXIS, kf.spinePitch))
    .multiply(rotAxis(Z_AXIS, kf.spineRoll))
    .normalize();
  quats[2] = qChest;

  // 3: Neck (35% head), 4: Head (100% head)
  const qNeck = qChest
    .clone()
    .multiply(rotAxis(Y_AXIS, kf.headYaw * 0.35))
    .multiply(rotAxis(X_AXIS, kf.headPitch * 0.35))
    .multiply(rotAxis(Z_AXIS, kf.headRoll * 0.35))
    .normalize();
  quats[3] = qNeck;

  const qHead = qChest
    .clone()
    .multiply(rotAxis(Y_AXIS, kf.headYaw))
    .multiply(rotAxis(X_AXIS, kf.headPitch))
    .multiply(rotAxis(Z_AXIS, kf.headRoll))
    .normalize();
  quats[4] = qHead;

  // Arms: Right (side=-1 -> indices 5..8), Left (side=+1 -> indices 9..12)
  const buildArm = (
    baseIdx: number,
    side: 1 | -1,
    pitch: number,
    abduct: number,
    twist: number,
    elbow: number,
    wPitch: number,
    wYaw: number
  ) => {
    const qTtoDown = rotAxis(Z_AXIS, -side * 90);
    const clavLift = THREE.MathUtils.clamp(abduct * 0.16, -6, 22);
    const clavFwd = THREE.MathUtils.clamp(pitch * 0.08, -8, 14);
    const qClav = qChest
      .clone()
      .multiply(rotAxis(Z_AXIS, side * clavLift))
      .multiply(rotAxis(X_AXIS, -clavFwd))
      .normalize();
    quats[baseIdx] = qClav;

    const qUpperFromDown = qChest
      .clone()
      .multiply(rotAxis(Z_AXIS, side * abduct))
      .multiply(rotAxis(X_AXIS, -pitch))
      .multiply(rotAxis(Y_AXIS, side * twist))
      .normalize();
    quats[baseIdx + 1] = qUpperFromDown.clone().multiply(qTtoDown).normalize();

    const safeElbow = Math.max(0, Math.min(155, elbow));
    const qForeFromDown = qUpperFromDown.clone().multiply(rotAxis(X_AXIS, -safeElbow)).normalize();
    quats[baseIdx + 2] = qForeFromDown.clone().multiply(qTtoDown).normalize();

    const qHandFromDown = qForeFromDown
      .clone()
      .multiply(rotAxis(X_AXIS, -wPitch))
      .multiply(rotAxis(Z_AXIS, side * wYaw))
      .normalize();
    quats[baseIdx + 3] = qHandFromDown.clone().multiply(qTtoDown).normalize();
  };

  buildArm(5, -1, kf.rArmPitch, kf.rArmAbduct, kf.rArmTwist, kf.rElbowBend, kf.rWristPitch, kf.rWristYaw);
  buildArm(9, 1, kf.lArmPitch, kf.lArmAbduct, kf.lArmTwist, kf.lElbowBend, kf.lWristPitch, kf.lWristYaw);

  // Legs: Right (side=-1 -> indices 13..15), Left (side=+1 -> indices 16..18)
  const buildLeg = (
    baseIdx: number,
    side: 1 | -1,
    hipPitch: number,
    hipAbduct: number,
    hipYaw: number,
    kneeBend: number,
    anklePitch: number
  ) => {
    const qThigh = qHips
      .clone()
      .multiply(rotAxis(Y_AXIS, side * hipYaw))
      .multiply(rotAxis(Z_AXIS, side * hipAbduct))
      .multiply(rotAxis(X_AXIS, -hipPitch))
      .normalize();
    quats[baseIdx] = qThigh;

    const safeKnee = Math.max(0, Math.min(150, kneeBend));
    const qShin = qThigh.clone().multiply(rotAxis(X_AXIS, safeKnee)).normalize();
    quats[baseIdx + 1] = qShin;

    const qFoot = qShin.clone().multiply(rotAxis(X_AXIS, -anklePitch)).normalize();
    quats[baseIdx + 2] = qFoot;
  };

  buildLeg(13, -1, kf.rHipPitch, kf.rHipAbduct, kf.rHipYaw, kf.rKneeBend, kf.rAnklePitch);
  buildLeg(16, 1, kf.lHipPitch, kf.lHipAbduct, kf.lHipYaw, kf.lKneeBend, kf.lAnklePitch);

  return quats;
}

export function compileYouTubeMotionToUniversalClip(
  payload: YouTubeMotionPayload,
  videoTitle = ''
): CompiledYouTubeClip {
  const fps = 24;
  const duration = Math.max(0.8, payload.duration);
  const frameCount = Math.max(12, Math.round(duration * fps));
  const unwrapped = unwrapYawChannel(payload.keyframes);

  const i16 = new Int16Array(frameCount * UNIVERSAL_STRIDE);
  const clampI16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  let prevQuats: THREE.Quaternion[] | null = null;
  const rootStart = sampleKeyframeAt(unwrapped, 0);

  for (let f = 0; f < frameCount; f++) {
    const t = frameCount > 1 ? (f / (frameCount - 1)) * duration : 0;
    const kf = sampleKeyframeAt(unwrapped, t);
    const quats = evalPoseQuaternions(kf);

    if (prevQuats) {
      for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
        if (prevQuats[j].dot(quats[j]) < 0) {
          quats[j].set(-quats[j].x, -quats[j].y, -quats[j].z, -quats[j].w);
        }
      }
    }
    prevQuats = quats;

    const rx = payload.inPlace ? (kf.hipX - rootStart.hipX) * 0.45 : kf.hipX - rootStart.hipX;
    const ry = kf.hipY;
    const rz = payload.inPlace ? (kf.hipZ - rootStart.hipZ) * 0.35 : kf.hipZ - rootStart.hipZ;

    const base = f * UNIVERSAL_STRIDE;
    i16[base] = clampI16(THREE.MathUtils.clamp(rx / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 1] = clampI16(THREE.MathUtils.clamp(ry / DEFAULT_ROOT_SCALE_M, -1, 1));
    i16[base + 2] = clampI16(THREE.MathUtils.clamp(rz / DEFAULT_ROOT_SCALE_M, -1, 1));

    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      const q = quats[j];
      const o = base + 3 + j * 4;
      i16[o] = clampI16(q.x);
      i16[o + 1] = clampI16(q.y);
      i16[o + 2] = clampI16(q.z);
      i16[o + 3] = clampI16(q.w);
    }
  }

  const id = `yt_${payload.videoId}_${Math.round(payload.startSec * 10)}_${Math.round(payload.endSec * 10)}_${Date.now().toString(36)}`;
  const clipJson: UniversalClipJson = {
    id,
    file: `youtube:${payload.videoId}@${formatTimeMMSS(payload.startSec)}-${formatTimeMMSS(payload.endSec)}`,
    name: payload.title || 'Trecho YouTube',
    category: payload.category || 'YouTube',
    duration: Number(duration.toFixed(3)),
    frames: frameCount,
    fps,
    inPlace: payload.inPlace,
    data: bytesToBase64(new Uint8Array(i16.buffer)),
  };

  const record: SavedYouTubeClipRecord = {
    id,
    videoId: payload.videoId,
    youtubeUrl: payload.youtubeUrl,
    videoTitle: videoTitle || payload.title || `YouTube (${payload.videoId})`,
    startSec: payload.startSec,
    endSec: payload.endSec,
    summary: payload.summary,
    createdAt: new Date().toISOString(),
    clipJson,
  };

  return {
    record,
    clip: decodeUniversalClip(clipJson, DEFAULT_ROOT_SCALE_M),
  };
}

export function loadSavedYouTubeClips(): CompiledYouTubeClip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedYouTubeClipRecord[];
    if (!Array.isArray(list)) return [];
    const out: CompiledYouTubeClip[] = [];
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || !item.clipJson?.data) continue;
      try {
        out.push({
          record: item,
          clip: decodeUniversalClip(item.clipJson, DEFAULT_ROOT_SCALE_M),
        });
      } catch {
        // skip corrupted record
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveYouTubeClipRecord(record: SavedYouTubeClipRecord): void {
  try {
    const existing = loadSavedYouTubeClips().map((c) => c.record);
    const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 12);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function removeYouTubeClipRecord(id: string): void {
  try {
    const existing = loadSavedYouTubeClips().map((c) => c.record);
    const next = existing.filter((r) => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}
