/**
 * Automatic Studio Motion & 5-Finger 3D Choreography Engine.
 *
 * Resolves ANY YouTube link (via zero-key oEmbed title) or natural Portuguese/English
 * motion prompt into clean, studio-grade 3D animations with ZERO user screen-sharing,
 * ZERO webcam, ZERO API key, and ZERO tracking jitter:
 *  - Hand / finger close-ups (e.g. "Hand Test II") -> crisp 24fps procedural 5-finger + wrist 3D clips
 *  - Full-body actions (e.g. "Boxer raw mocap", dance, walk, kick, sword, jump...)
 *    -> real optical studio mocap from CMU's 2,548-clip catalog (instant pack + live FBX retarget)
 */
import * as THREE from 'three';
import {
  DEFAULT_ROOT_SCALE_M,
  UNIVERSAL_HAND_STRIDE,
  UNIVERSAL_JOINT_COUNT,
  UNIVERSAL_STRIDE,
  decodeUniversalClip,
  fetchAndRetargetCmuFbx,
  loadUniversalCmuCatalog,
  loadUniversalCmuPack,
  type CmuCatalogEntry,
  type UniversalClip,
  type UniversalClipJson,
} from './universalSkeleton';
import {
  formatTimeMMSS,
  type CompiledYouTubeClip,
  type SavedYouTubeClipRecord,
} from './youtubeMotionCompiler';

export type StudioHandChoreographyId =
  | 'hand_test_showcase'
  | 'hand_pinch_precision'
  | 'hand_count_five'
  | 'hand_fist_flex';

export interface StudioMotionTake {
  id: string;
  label: string;
  subtitle: string;
  kind: 'cmu' | 'hand';
  cmuFile?: string;
  handChoreoId?: StudioHandChoreographyId;
}

export interface ResolvedStudioMotion {
  compiled: CompiledYouTubeClip;
  takes: StudioMotionTake[];
  activeTakeId: string;
  kind: 'cmu' | 'hand';
}

const V_X = new THREE.Vector3(1, 0, 0);
const V_Y = new THREE.Vector3(0, 1, 0);
const V_Z = new THREE.Vector3(0, 0, 1);

function rotAxisDeg(axis: THREE.Vector3, deg: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function pulseBell(t: number, center: number, halfWidth: number): number {
  const d = Math.abs(t - center) / Math.max(1e-4, halfWidth);
  if (d >= 1) return 0;
  const u = 1 - d;
  return u * u * (3 - 2 * u);
}

interface HandPoseFrame {
  lCurl: [number, number, number, number, number];
  lSplay: [number, number, number, number, number];
  rCurl: [number, number, number, number, number];
  rSplay: [number, number, number, number, number];
  wristPitchDeg: number;
  wristYawDeg: number;
  wristRollDeg: number;
  forearmTwistDeg: number;
  twoHands: boolean;
}

function evalStudioHandChoreography(id: StudioHandChoreographyId, t: number, dur: number): HandPoseFrame {
  const u = (t % dur) / dur; // 0..1
  const lCurl: [number, number, number, number, number] = [0.14, 0.14, 0.18, 0.22, 0.26];
  const lSplay: [number, number, number, number, number] = [0.04, 0.03, 0, -0.03, -0.05];
  const rCurl: [number, number, number, number, number] = [0.16, 0.2, 0.25, 0.3, 0.35];
  const rSplay: [number, number, number, number, number] = [0.02, 0.015, 0, -0.015, -0.025];
  let wristPitchDeg = 0;
  let wristYawDeg = 0;
  let wristRollDeg = 0;
  let forearmTwistDeg = 0;
  let twoHands = false;

  if (id === 'hand_test_showcase') {
    // Inspired by Chris Jones's Hand Test II:
    // 1) Wide anatomical open & splay  2) Individual finger wave cascade
    // 3) Thumb-to-finger precision opposition  4) Full fist squeeze & slow bloom
    const splayW = pulseBell(u, 0.09, 0.09);
    const waveW = smoothstep(0.16, 0.21, u) * (1 - smoothstep(0.45, 0.50, u));
    const pinchW = smoothstep(0.48, 0.52, u) * (1 - smoothstep(0.74, 0.78, u));
    const fistW = pulseBell(u, 0.87, 0.11);

    // Base open-to-relaxed contour
    for (let f = 0; f < 5; f++) {
      lCurl[f] = THREE.MathUtils.lerp(0.10 + f * 0.035, 0.02, splayW);
      lSplay[f] = (2 - f) * THREE.MathUtils.lerp(0.035, 0.115, splayW);
    }

    // Phase 2: crisp sequential finger roll (pinky -> ring -> middle -> index -> thumb)
    if (waveW > 0.001) {
      const order = [4, 3, 2, 1, 0];
      for (let idx = 0; idx < 5; idx++) {
        const f = order[idx];
        const cCenter = 0.22 + idx * 0.045;
        const bend = pulseBell(u, cCenter, 0.085) * waveW;
        lCurl[f] = Math.max(lCurl[f], 0.08 + bend * (f === 0 ? 0.78 : 0.90));
        lSplay[f] *= 1 - bend * 0.85;
      }
      wristPitchDeg += Math.sin((u - 0.18) * Math.PI * 3.2) * 14 * waveW;
      wristRollDeg += Math.cos((u - 0.18) * Math.PI * 2.2) * 18 * waveW;
    }

    // Phase 3: thumb opposition tapping index -> middle -> ring -> pinky
    if (pinchW > 0.001) {
      let thumbOpp = 0;
      for (let f = 1; f <= 4; f++) {
        const pCenter = 0.53 + (f - 1) * 0.055;
        const tap = pulseBell(u, pCenter, 0.048) * pinchW;
        thumbOpp = Math.max(thumbOpp, tap);
        lCurl[f] = THREE.MathUtils.lerp(lCurl[f], 0.74 + f * 0.04, tap);
        lSplay[f] *= 1 - tap;
      }
      lCurl[0] = THREE.MathUtils.lerp(lCurl[0], 0.82, thumbOpp);
      wristYawDeg += Math.sin((u - 0.5) * Math.PI * 4) * 10 * pinchW;
      forearmTwistDeg += 16 * pinchW;
    }

    // Phase 4: clean power fist + slow anatomical release with wrist inspection roll
    if (fistW > 0.001) {
      for (let f = 0; f < 5; f++) {
        lCurl[f] = THREE.MathUtils.lerp(lCurl[f], f === 0 ? 0.86 : 0.96, fistW);
        lSplay[f] = THREE.MathUtils.lerp(lSplay[f], 0, fistW);
      }
      wristPitchDeg += -12 * fistW;
      wristRollDeg += -26 * fistW;
      forearmTwistDeg += -20 * fistW;
    }

    // Subtle organic studio breathing across full cycle
    wristPitchDeg += Math.sin(u * Math.PI * 2) * 6;
    wristRollDeg += Math.sin(u * Math.PI * 4) * 8;
  } else if (id === 'hand_pinch_precision') {
    for (let f = 0; f < 5; f++) {
      lCurl[f] = f === 0 ? 0.22 : f === 1 ? 0.18 : 0.34 + (f - 2) * 0.12;
      lSplay[f] = (2 - f) * 0.03;
    }
    const p1 = pulseBell(u, 0.22, 0.14);
    const p2 = pulseBell(u, 0.52, 0.14);
    const p3 = pulseBell(u, 0.80, 0.14);
    const anyPinch = Math.max(p1, p2, p3);
    lCurl[0] = THREE.MathUtils.lerp(0.22, 0.84, anyPinch);
    lCurl[1] = THREE.MathUtils.lerp(0.16, 0.78, Math.max(p1, p3));
    lCurl[2] = THREE.MathUtils.lerp(0.26, 0.82, p2);
    wristPitchDeg = -8 * anyPinch + Math.sin(u * Math.PI * 2) * 8;
    wristRollDeg = Math.sin(u * Math.PI * 2) * 20;
    forearmTwistDeg = Math.sin(u * Math.PI * 2) * 14;
  } else if (id === 'hand_count_five') {
    // Count 1 (index) -> 2 (V) -> 3 -> 4 -> 5 (open) -> fist
    const closed: [number, number, number, number, number] = [0.82, 0.95, 0.96, 0.96, 0.95];
    const openAt = [0.68, 0.12, 0.26, 0.40, 0.54]; // thumb opens last for count 5
    const resetW = smoothstep(0.82, 0.94, u);
    for (let f = 0; f < 5; f++) {
      const raised = smoothstep(openAt[f], openAt[f] + 0.08, u) * (1 - resetW);
      lCurl[f] = THREE.MathUtils.lerp(closed[f], f === 0 ? 0.06 : 0.04, raised);
      lSplay[f] = (2 - f) * 0.09 * raised;
    }
    wristPitchDeg = Math.sin(u * Math.PI * 2) * 7;
    wristYawDeg = Math.sin(u * Math.PI * 4) * 6;
    wristRollDeg = Math.sin(u * Math.PI * 2) * 12;
  } else {
    // hand_fist_flex: wide open splay -> slow tight fist -> wrist turn -> bloom open
    twoHands = true;
    const fist = pulseBell(u, 0.45, 0.28);
    const splay = pulseBell(u, 0.12, 0.12) + pulseBell(u, 0.86, 0.14);
    for (let f = 0; f < 5; f++) {
      const c = THREE.MathUtils.lerp(0.06, f === 0 ? 0.88 : 0.97, fist);
      const sp = (2 - f) * THREE.MathUtils.clamp(0.04 + splay * 0.09, 0, 0.13) * (1 - fist);
      lCurl[f] = c;
      lSplay[f] = sp;
      rCurl[f] = c;
      rSplay[f] = sp;
    }
    wristPitchDeg = -14 * fist + 6 * splay;
    wristRollDeg = Math.sin(u * Math.PI * 2) * 28;
    forearmTwistDeg = Math.sin(u * Math.PI * 2) * 22;
  }

  return {
    lCurl,
    lSplay,
    rCurl,
    rSplay,
    wristPitchDeg,
    wristYawDeg,
    wristRollDeg,
    forearmTwistDeg,
    twoHands,
  };
}

export const STUDIO_HAND_TAKES: StudioMotionTake[] = [
  {
    id: 'hand_test_showcase',
    label: 'Hand Test · 5 Dedos',
    subtitle: 'Onda nos dedos, pinça e punho',
    kind: 'hand',
    handChoreoId: 'hand_test_showcase',
  },
  {
    id: 'hand_pinch_precision',
    label: 'Pinça & Oposição',
    subtitle: 'Polegar encontrando os dedos',
    kind: 'hand',
    handChoreoId: 'hand_pinch_precision',
  },
  {
    id: 'hand_count_five',
    label: 'Contagem 1 a 5',
    subtitle: 'Cada dedo erguendo por vez',
    kind: 'hand',
    handChoreoId: 'hand_count_five',
  },
  {
    id: 'hand_fist_flex',
    label: 'Abrir e Fechar Punho',
    subtitle: 'Duas mãos · leque e punho',
    kind: 'hand',
    handChoreoId: 'hand_fist_flex',
  },
];

/**
 * Generates a butter-smooth, studio-grade 24fps 3D hand & 5-finger clip
 * with zero tracking noise and automatic camera focus on Sol's hand.
 */
export function buildCleanStudioHandClip(
  choreoId: StudioHandChoreographyId,
  meta: {
    videoId: string;
    youtubeUrl: string;
    videoTitle: string;
    startSec: number;
    endSec: number;
  }
): CompiledYouTubeClip {
  const durations: Record<StudioHandChoreographyId, number> = {
    hand_test_showcase: 7.2,
    hand_pinch_precision: 5.0,
    hand_count_five: 5.6,
    hand_fist_flex: 4.4,
  };
  const take = STUDIO_HAND_TAKES.find((t) => t.handChoreoId === choreoId) ?? STUDIO_HAND_TAKES[0];
  const duration = durations[choreoId];
  const fps = 24;
  const frameCount = Math.round(duration * fps);

  const i16 = new Int16Array(frameCount * UNIVERSAL_STRIDE);
  const handI16 = new Int16Array(frameCount * UNIVERSAL_HAND_STRIDE);
  const clampI16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  const qTtoDownL = rotAxisDeg(V_Z, -90);
  const qTtoDownR = rotAxisDeg(V_Z, 90);
  let prevQuats: THREE.Quaternion[] | null = null;

  for (let f = 0; f < frameCount; f++) {
    const t = (f / frameCount) * duration;
    const hp = evalStudioHandChoreography(choreoId, t, duration);
    const breath = Math.sin((t / duration) * Math.PI * 2);

    const quats: THREE.Quaternion[] = Array.from({ length: UNIVERSAL_JOINT_COUNT }, () => new THREE.Quaternion());
    quats[0] = rotAxisDeg(V_Y, breath * 1.4);
    quats[1] = rotAxisDeg(V_X, 1.5 + breath * 0.7);
    quats[2] = rotAxisDeg(V_X, 2.5 + breath * 1.1);
    quats[3] = rotAxisDeg(V_X, 4).multiply(rotAxisDeg(V_Y, hp.twoHands ? 0 : 7));
    quats[4] = rotAxisDeg(V_X, 7).multiply(rotAxisDeg(V_Y, hp.twoHands ? 0 : 12));

    // Left Arm (joints 9..12): clean raised showcase pose so every finger is crystal-clear
    const qUpperLFromDown = rotAxisDeg(V_Z, 18)
      .multiply(rotAxisDeg(V_X, -36))
      .multiply(rotAxisDeg(V_Y, -10))
      .normalize();
    const qForeLFromDown = qUpperLFromDown
      .clone()
      .multiply(rotAxisDeg(V_X, -76))
      .multiply(rotAxisDeg(V_Y, 16 + hp.forearmTwistDeg))
      .normalize();
    const qHandLFromDown = qForeLFromDown
      .clone()
      .multiply(rotAxisDeg(V_X, -hp.wristPitchDeg))
      .multiply(rotAxisDeg(V_Z, hp.wristYawDeg))
      .multiply(rotAxisDeg(V_Y, hp.wristRollDeg))
      .normalize();

    quats[9] = quats[2].clone().multiply(rotAxisDeg(V_Z, 5)).normalize();
    quats[10] = qUpperLFromDown.clone().multiply(qTtoDownL).normalize();
    quats[11] = qForeLFromDown.clone().multiply(qTtoDownL).normalize();
    quats[12] = qHandLFromDown.clone().multiply(qTtoDownL).normalize();

    // Right Arm (joints 5..8)
    if (hp.twoHands) {
      const qUpperRFromDown = rotAxisDeg(V_Z, -18)
        .multiply(rotAxisDeg(V_X, -36))
        .multiply(rotAxisDeg(V_Y, 10))
        .normalize();
      const qForeRFromDown = qUpperRFromDown
        .clone()
        .multiply(rotAxisDeg(V_X, -76))
        .multiply(rotAxisDeg(V_Y, -16 - hp.forearmTwistDeg))
        .normalize();
      const qHandRFromDown = qForeRFromDown
        .clone()
        .multiply(rotAxisDeg(V_X, -hp.wristPitchDeg))
        .multiply(rotAxisDeg(V_Z, -hp.wristYawDeg))
        .multiply(rotAxisDeg(V_Y, -hp.wristRollDeg))
        .normalize();

      quats[5] = quats[2].clone().multiply(rotAxisDeg(V_Z, -5)).normalize();
      quats[6] = qUpperRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[7] = qForeRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[8] = qHandRFromDown.clone().multiply(qTtoDownR).normalize();
    } else {
      const qUpperRFromDown = rotAxisDeg(V_Z, -8).multiply(rotAxisDeg(V_X, -3)).normalize();
      const qForeRFromDown = qUpperRFromDown.clone().multiply(rotAxisDeg(V_X, -12)).normalize();
      quats[5] = quats[2].clone();
      quats[6] = qUpperRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[7] = qForeRFromDown.clone().multiply(qTtoDownR).normalize();
      quats[8] = quats[7].clone();
    }

    const base = f * UNIVERSAL_STRIDE;
    i16[base] = 0;
    i16[base + 1] = 0;
    i16[base + 2] = 0;
    for (let j = 0; j < UNIVERSAL_JOINT_COUNT; j++) {
      const q = quats[j];
      if (prevQuats && prevQuats[j].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const o = base + 3 + j * 4;
      i16[o] = clampI16(q.x);
      i16[o + 1] = clampI16(q.y);
      i16[o + 2] = clampI16(q.z);
      i16[o + 3] = clampI16(q.w);
    }
    prevQuats = quats;

    const hBase = f * UNIVERSAL_HAND_STRIDE;
    for (let k = 0; k < 5; k++) {
      handI16[hBase + k] = clampI16(hp.lCurl[k]);
      handI16[hBase + 5 + k] = clampI16(hp.lSplay[k]);
      handI16[hBase + 10 + k] = clampI16(hp.rCurl[k]);
      handI16[hBase + 15 + k] = clampI16(hp.rSplay[k]);
    }
  }

  const clipName = meta.videoTitle
    ? `${take.label}`
    : take.label;
  const id = `studio_hand_${choreoId}_${meta.videoId || 'prompt'}_${Date.now().toString(36)}`;
  const clipJson: UniversalClipJson = {
    id,
    file: `studio-hand:${choreoId}`,
    name: clipName,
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
    videoId: meta.videoId || choreoId,
    youtubeUrl: meta.youtubeUrl,
    videoTitle: meta.videoTitle || take.label,
    startSec: meta.startSec,
    endSec: meta.endSec,
    summary: `Animação 3D limpa de estúdio aplicada: ${take.label} (${take.subtitle}).`,
    createdAt: new Date().toISOString(),
    clipJson,
  };

  return {
    record,
    clip: decodeUniversalClip(clipJson, DEFAULT_ROOT_SCALE_M),
  };
}

// ============================================================================
// Automatic Bilingual PT <-> EN Matcher over 2,548 Real CMU Optical Mocap Clips
// ============================================================================

const HAND_INTENT_RE =
  /\b(hand|hands|finger|fingers|m[aã]o|m[aã]os|dedo|dedos|punho|pin[cç]a|libras|sign language|asl|palm|knuckle)\b/i;

const PT_EN_SYNONYMS: ReadonlyArray<[RegExp, string[]]> = [
  [/\b(boxe|boxer|boxing|boxeador|jab|uppercut|guarda|luva)\b/i, ['boxing', 'punch', 'strike']],
  [/\b(soco|socar|golpe|luta|lutar|combate|mma|ufc|karate|kung|taekwondo|chute|chutar|kick|fight|martial)\b/i, ['boxing', 'punch', 'kick', 'martial', 'strike', 'fight']],
  [/\b(dan[cç]a|dan[cç]ar|dan[cç]ando|dance|ballet|bal[eé]|salsa|hip hop|break|disco|valsa|coreografia|pirouette)\b/i, ['dance', 'ballet', 'pirouette', 'salsa', 'modern', 'charleston']],
  [/\b(andar|caminhar|caminhada|passarela|desfile|walk|strut|marcha)\b/i, ['walk', 'stroll', 'march']],
  [/\b(correr|corrida|correndo|sprint|run|running|jog)\b/i, ['run', 'jog', 'sprint']],
  [/\b(pular|pulo|salto|saltar|jump|jumping|hop|acrobacia|mortal|flip|estrelinha|cartwheel)\b/i, ['jump', 'leap', 'cartwheel', 'hop', 'backflip']],
  [/\b(sentar|sentado|cadeira|banco|sit|sitting|chair)\b/i, ['sit', 'chair', 'stool']],
  [/\b(acenar|aceno|tchau|oi|ol[aá]|wave|waving|hello|greet|sauda[cç][aã]o)\b/i, ['wave', 'direct', 'point', 'bow']],
  [/\b(espada|esgrima|katana|sword|fencing)\b/i, ['sword', 'fencing', 'swing']],
  [/\b(basquete|basketball|enterrada|dribble)\b/i, ['basketball', 'dribble', 'shoot']],
  [/\b(futebol|soccer|chutar bola|gol)\b/i, ['soccer', 'kick']],
  [/\b(golfe|golf|t[eê]nis|baseball|beisebol|arremesso)\b/i, ['golf', 'baseball', 'swing', 'throw']],
  [/\b(espregui[cç]ar|alongar|yoga|stretch|equil[ií]brio|balance)\b/i, ['stretch', 'balance', 'bend', 'tiptoe']],
  [/\b(rever[eê]ncia|cumprimento|bow)\b/i, ['bow', 'greet']],
  [/\b(rir|risada|chorar|pensar|conversar|falar|atuar|laugh|talk|think|acting|pantomime)\b/i, ['laugh', 'talk', 'pantomime', 'gesture', 'act']],
];

const CURATED_TOP_BY_TAG: Record<string, Array<{ file: string; label: string; subtitle: string }>> = {
  boxing: [
    { file: '14_01.fbx', label: 'Boxe · Mocap Estúdio 1', subtitle: 'Guarda, jabs e esquivas (CMU 14_01)' },
    { file: '14_02.fbx', label: 'Boxe · Mocap Estúdio 2', subtitle: 'Combinação de golpes (CMU 14_02)' },
    { file: '13_17.fbx', label: 'Boxe · Mocap Estúdio 3', subtitle: 'Movimentação e socos (CMU 13_17)' },
    { file: '02_05.fbx', label: 'Soco / Golpe Direto', subtitle: 'Impacto frontal (CMU 02_05)' },
    { file: '111_19.fbx', label: 'Soco e Chute', subtitle: 'Combinação marcial (CMU 111_19)' },
  ],
  dance: [
    { file: '05_02.fbx', label: 'Dança · Pirueta Expressiva', subtitle: 'Braços expressivos e giro (CMU 05_02)' },
    { file: '05_03.fbx', label: 'Dança · Passo Lateral', subtitle: 'Arabesque e giro (CMU 05_03)' },
    { file: '05_06.fbx', label: 'Dança · Acrobática', subtitle: 'Pirueta e salto (CMU 05_06)' },
    { file: '05_11.fbx', label: 'Dança · Giro Clássico', subtitle: 'Passos leves e giro (CMU 05_11)' },
  ],
};

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function chooseHandChoreography(query: string): StudioHandChoreographyId {
  const q = normalizeQuery(query);
  if (/\b(count|contar|contagem|1|2|3|4|5|numero)\b/.test(q)) return 'hand_count_five';
  if (/\b(pinch|pinca|oposicao|segurar|pegar)\b/.test(q)) return 'hand_pinch_precision';
  if (/\b(fist|punho|fechar|abrir|grip|duas maos)\b/.test(q)) return 'hand_fist_flex';
  return 'hand_test_showcase';
}

function matchCmuCatalog(query: string, catalog: CmuCatalogEntry[]): StudioMotionTake[] {
  const norm = normalizeQuery(query);
  const expandedTokens = new Set<string>();

  for (const [re, syns] of PT_EN_SYNONYMS) {
    if (re.test(query) || re.test(norm)) {
      for (const s of syns) expandedTokens.add(s);
    }
  }

  // Also include meaningful raw words from the YouTube title / prompt
  const stop = new Set([
    'raw', 'mocap', 'motion', 'capture', 'video', 'youtube', '4k', '60fps', 'hd', 'test', 'ii',
    'studio', 'vataga', 'chris', 'jones', 'de', 'da', 'do', 'com', 'para', 'em', 'na', 'no', 'um', 'uma',
    'the', 'and', 'for', 'with', 'official', 'clip', 'shorts',
  ]);
  for (const w of norm.split(/[^a-z0-9]+/)) {
    if (w.length >= 3 && !stop.has(w)) expandedTokens.add(w);
  }

  // Curated fast-path for boxing & dance so top takes are guaranteed gold quality
  if (expandedTokens.has('boxing')) {
    return CURATED_TOP_BY_TAG.boxing.map((c) => ({
      id: `cmu_${c.file.replace(/\.fbx$/i, '')}`,
      label: c.label,
      subtitle: c.subtitle,
      kind: 'cmu',
      cmuFile: c.file,
    }));
  }
  if (expandedTokens.has('dance') && !expandedTokens.has('kick') && !expandedTokens.has('punch')) {
    return CURATED_TOP_BY_TAG.dance.map((c) => ({
      id: `cmu_${c.file.replace(/\.fbx$/i, '')}`,
      label: c.label,
      subtitle: c.subtitle,
      kind: 'cmu',
      cmuFile: c.file,
    }));
  }

  const tokens = Array.from(expandedTokens);
  const scored: Array<{ entry: CmuCatalogEntry; score: number }> = [];

  for (const entry of catalog) {
    const d = normalizeQuery(entry.description);
    let score = 0;
    for (const tok of tokens) {
      if (d === tok) score += 12;
      else if (new RegExp(`\\b${tok}\\b`).test(d)) score += 7;
      else if (d.includes(tok)) score += 3;
    }
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const picked: StudioMotionTake[] = [];
  const seenDesc = new Set<string>();
  for (const item of scored) {
    const descKey = item.entry.description.slice(0, 42);
    if (seenDesc.has(descKey) && picked.length >= 2) continue;
    seenDesc.add(descKey);
    const cleanLabel = item.entry.description
      .replace(/^\s*[-–:]+\s*/, '')
      .slice(0, 32);
    picked.push({
      id: `cmu_${item.entry.file.replace(/\.fbx$/i, '')}`,
      label: cleanLabel.charAt(0).toUpperCase() + cleanLabel.slice(1),
      subtitle: `Mocap estúdio (${item.entry.file.replace(/\.fbx$/i, '')})`,
      kind: 'cmu',
      cmuFile: item.entry.file,
    });
    if (picked.length >= 5) break;
  }

  // Fallback to signature studio mocap takes if video title was completely generic
  if (picked.length === 0) {
    return [
      { id: 'cmu_05_02', label: 'Dança Expressiva', subtitle: 'Mocap estúdio (05_02)', kind: 'cmu', cmuFile: '05_02.fbx' },
      { id: 'cmu_14_01', label: 'Boxe', subtitle: 'Mocap estúdio (14_01)', kind: 'cmu', cmuFile: '14_01.fbx' },
      { id: 'cmu_02_01', label: 'Caminhada Natural', subtitle: 'Mocap estúdio (02_01)', kind: 'cmu', cmuFile: '02_01.fbx' },
      { id: 'cmu_111_37', label: 'Aceno', subtitle: 'Mocap estúdio (111_37)', kind: 'cmu', cmuFile: '111_37.fbx' },
    ];
  }

  return picked;
}

/** Loads a specific studio take (either clean 3D hand choreo or real CMU optical mocap). */
export async function loadStudioTakeClip(
  take: StudioMotionTake,
  meta: {
    videoId: string;
    youtubeUrl: string;
    videoTitle: string;
    startSec: number;
    endSec: number;
    inPlace: boolean;
  }
): Promise<CompiledYouTubeClip> {
  if (take.kind === 'hand') {
    return buildCleanStudioHandClip(take.handChoreoId ?? 'hand_test_showcase', meta);
  }

  const file = take.cmuFile ?? '14_01.fbx';
  // Prefer instant pre-compiled studio pack when available!
  let clip: UniversalClip | undefined;
  try {
    const pack = await loadUniversalCmuPack();
    clip = pack.find((c) => c.file === file);
  } catch {
    // fall through to live fetch
  }
  if (!clip) {
    clip = await fetchAndRetargetCmuFbx(file, take.label, meta.inPlace);
  }

  const id = `studio_cmu_${file.replace(/\.fbx$/i, '')}_${meta.videoId || 'prompt'}_${Date.now().toString(36)}`;
  const clipJson: UniversalClipJson = {
    ...clip.raw,
    id,
    name: take.label,
    category: 'Estúdio 3D',
    focusHint: 'body',
  };

  const record: SavedYouTubeClipRecord = {
    id,
    videoId: meta.videoId || file,
    youtubeUrl: meta.youtubeUrl,
    videoTitle: meta.videoTitle || take.label,
    startSec: meta.startSec,
    endSec: meta.endSec,
    summary: `Mocap 3D limpo de estúdio aplicado: ${take.label} (${take.subtitle} · ${formatTimeMMSS(clip.duration)}).`,
    createdAt: new Date().toISOString(),
    clipJson,
  };

  return {
    record,
    clip: decodeUniversalClip(clipJson, clip.rootScaleMeters || DEFAULT_ROOT_SCALE_M),
  };
}

/**
 * Main 1-click automatic resolver: takes a YouTube video title + optional user text,
 * picks the cleanest matching 3D studio animation (hands/fingers OR real optical body mocap),
 * and returns the compiled clip + alternative studio takes ready for instant switching.
 */
export async function resolveStudioMotionAutomatically(opts: {
  queryText: string;
  videoId: string;
  youtubeUrl: string;
  videoTitle: string;
  startSec: number;
  endSec: number;
  inPlace: boolean;
  forceMode?: 'auto' | 'body' | 'hands';
}): Promise<ResolvedStudioMotion> {
  const combined = `${opts.videoTitle} ${opts.queryText}`.trim();
  const isHands =
    opts.forceMode === 'hands' ||
    (opts.forceMode !== 'body' && HAND_INTENT_RE.test(combined));

  if (isHands) {
    const choreoId = chooseHandChoreography(combined);
    const activeTake =
      STUDIO_HAND_TAKES.find((t) => t.handChoreoId === choreoId) ?? STUDIO_HAND_TAKES[0];
    const compiled = await loadStudioTakeClip(activeTake, opts);
    return {
      compiled,
      takes: STUDIO_HAND_TAKES,
      activeTakeId: activeTake.id,
      kind: 'hand',
    };
  }

  const catalog = await loadUniversalCmuCatalog();
  const takes = matchCmuCatalog(combined, catalog);
  const firstTake = takes[0];
  const compiled = await loadStudioTakeClip(firstTake, opts);
  return {
    compiled,
    takes,
    activeTakeId: firstTake.id,
    kind: 'cmu',
  };
}
