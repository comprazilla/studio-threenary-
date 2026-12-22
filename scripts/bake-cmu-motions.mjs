/**
 * Downloads curated real motion-capture `.fbx` clips and `metadata.csv` from
 * `https://huggingface.co/datasets/gbionics/cmu-fbx`, converts them into the
 * Space Painted Canonical Universal Humanoid Pose format (19 world-space T-pose
 * delta quaternions + normalized root translation), and writes:
 *   - public/assets/cmu-universal-pack.json  (instant curated mocap pack)
 *   - public/assets/cmu-catalog.json         (full 2,500+ searchable CMU catalog)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const HF_BASE = 'https://huggingface.co/datasets/gbionics/cmu-fbx/resolve/main';
const OUT_DIR = path.resolve(process.cwd(), 'public', 'assets');

const CMU_BONE_MAP = [
  ['hips', 'hip'],
  ['lumbar', 'abdomen'],
  ['chest', 'chest'],
  ['neck', 'neck'],
  ['head', 'head'],
  ['clavicle.R', 'rCollar'],
  ['upperArm.R', 'rShldr'],
  ['forearm.R', 'rForeArm'],
  ['hand.R', 'rHand'],
  ['clavicle.L', 'lCollar'],
  ['upperArm.L', 'lShldr'],
  ['forearm.L', 'lForeArm'],
  ['hand.L', 'lHand'],
  ['thigh.R', 'rThigh'],
  ['shin.R', 'rShin'],
  ['foot.R', 'rFoot'],
  ['thigh.L', 'lThigh'],
  ['shin.L', 'lShin'],
  ['foot.L', 'lFoot'],
];

const CURATED = [
  { id: 'cmu_02_01', file: '02_01.fbx', name: 'Caminhada CMU', category: 'Locomoção', inPlace: true, maxSec: 3.2 },
  { id: 'cmu_02_03', file: '02_03.fbx', name: 'Corrida', category: 'Locomoção', inPlace: true, maxSec: 2.4 },
  { id: 'cmu_02_04', file: '02_04.fbx', name: 'Salto e Equilíbrio', category: 'Ação', inPlace: true, maxSec: 4.5 },
  { id: 'cmu_02_05', file: '02_05.fbx', name: 'Soco / Golpe', category: 'Combate', inPlace: false, maxSec: 4.5 },
  { id: 'cmu_05_02', file: '05_02.fbx', name: 'Dança Pirueta', category: 'Dança', inPlace: true, maxSec: 5.5 },
  { id: 'cmu_14_01', file: '14_01.fbx', name: 'Boxe', category: 'Combate', inPlace: false, maxSec: 5.0 },
  { id: 'cmu_111_19', file: '111_19.fbx', name: 'Soco e Chute', category: 'Combate', inPlace: false, maxSec: 4.8 },
  { id: 'cmu_111_32', file: '111_32.fbx', name: 'Espreguiçar', category: 'Expressão', inPlace: false, maxSec: 5.5 },
  { id: 'cmu_111_37', file: '111_37.fbx', name: 'Aceno', category: 'Expressão', inPlace: false, maxSec: 4.5 },
  { id: 'cmu_111_02', file: '111_02.fbx', name: 'Reverência', category: 'Expressão', inPlace: false, maxSec: 4.8 },
];

const FPS = 24;
const ROOT_SCALE_M = 2.5; // int16 covers +/- 2.5m with <0.08mm resolution

function encodeCanonicalClip(group, meta) {
  const clip = group.animations?.[0];
  if (!clip) throw new Error(`Sem animações em ${meta.file}`);

  group.updateMatrixWorld(true);

  const boneObjs = CMU_BONE_MAP.map(([, cmuName]) => group.getObjectByName(cmuName) || null);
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
  const action = mixer.clipAction(clip);
  action.play();

  const rawDuration = Math.max(0.25, clip.duration);
  // Skip the initial CMU T-pose calibration frame (~0.08s)
  const startT = rawDuration > 0.6 ? 0.08 : 0;
  const usableDuration = Math.min(meta.maxSec ?? 5.5, Math.max(0.25, rawDuration - startT));
  const frameCount = Math.max(6, Math.round(usableDuration * FPS));

  // Sample first motion frame to align initial horizontal facing yaw to +Z
  mixer.setTime(startT);
  group.updateMatrixWorld(true);
  const qFirstHip = new THREE.Quaternion();
  if (hipObj) hipObj.getWorldQuaternion(qFirstHip).multiply(bindQuatsInv[0]);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qFirstHip);
  const yaw0 = Math.atan2(fwd.x, fwd.z);
  const qYawAlign = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0);

  const rawRoots = [];
  const rawQuats = []; // [frame][joint]
  const tmpPos = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  for (let f = 0; f < frameCount; f++) {
    const t = startT + (f / frameCount) * usableDuration;
    mixer.setTime(t);
    group.updateMatrixWorld(true);

    if (hipObj) hipObj.getWorldPosition(tmpPos);
    else tmpPos.copy(bindHipPos);
    rawRoots.push(tmpPos.clone());

    const frameQuats = [];
    for (let j = 0; j < boneObjs.length; j++) {
      const obj = boneObjs[j];
      if (!obj) {
        frameQuats.push(new THREE.Quaternion());
        continue;
      }
      obj.getWorldQuaternion(tmpQ);
      // Delta world rotation from CMU bind T-pose, aligned so clip starts facing +Z
      tmpQ.multiply(bindQuatsInv[j]).premultiply(qYawAlign).normalize();
      if (f > 0 && frameQuats && rawQuats[f - 1][j].dot(tmpQ) < 0) {
        tmpQ.set(-tmpQ.x, -tmpQ.y, -tmpQ.z, -tmpQ.w);
      }
      frameQuats.push(tmpQ.clone());
    }
    rawQuats.push(frameQuats);
  }

  // Normalize root positions into meters relative to clip start/center
  const rootStart = rawRoots[0];
  const rootEnd = rawRoots[rawRoots.length - 1];
  const stride = 3 + CMU_BONE_MAP.length * 4;
  const i16 = new Int16Array(frameCount * stride);

  const clampI16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

  for (let f = 0; f < frameCount; f++) {
    const u = frameCount > 1 ? f / (frameCount - 1) : 0;
    const rp = rawRoots[f].clone();
    if (meta.inPlace) {
      // Remove linear runway progression in XZ so walk/run stays centered on stage
      const driftX = rootStart.x + (rootEnd.x - rootStart.x) * u;
      const driftZ = rootStart.z + (rootEnd.z - rootStart.z) * u;
      rp.x -= driftX;
      rp.z -= driftZ;
    } else {
      rp.x -= rootStart.x;
      rp.z -= rootStart.z;
    }
    rp.y -= bindHipPos.y;
    rp.multiplyScalar(metersPerUnit).applyQuaternion(qYawAlign);

    const base = f * stride;
    i16[base] = clampI16(THREE.MathUtils.clamp(rp.x / ROOT_SCALE_M, -1, 1));
    i16[base + 1] = clampI16(THREE.MathUtils.clamp(rp.y / ROOT_SCALE_M, -1, 1));
    i16[base + 2] = clampI16(THREE.MathUtils.clamp(rp.z / ROOT_SCALE_M, -1, 1));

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

  return {
    id: meta.id,
    file: meta.file,
    name: meta.name,
    category: meta.category,
    duration: Number(usableDuration.toFixed(3)),
    frames: frameCount,
    fps: FPS,
    inPlace: Boolean(meta.inPlace),
    data: Buffer.from(i16.buffer).toString('base64'),
  };
}

function parseMetadataCsv(csv) {
  const lines = csv.split(/\r?\n/);
  const items = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const comma = line.indexOf(',');
    if (comma <= 0) continue;
    const file = line.slice(0, comma).trim();
    if (!file.endsWith('.fbx')) continue;
    let desc = line.slice(comma + 1).trim();
    if (desc.startsWith('"') && desc.endsWith('"')) {
      desc = desc.slice(1, -1).replace(/""/g, '"');
    }
    if (!desc) continue;
    items.push([file, desc]);
  }
  return items;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const loader = new FBXLoader();

  console.log(`Downloading and baking ${CURATED.length} curated CMU-FBX clips from gbionics/cmu-fbx...`);
  const clips = [];
  for (const item of CURATED) {
    const url = `${HF_BASE}/animations/${item.file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    const buf = await res.arrayBuffer();
    const group = loader.parse(buf, '');
    const encoded = encodeCanonicalClip(group, item);
    clips.push(encoded);
    console.log(`  OK ${item.file} -> ${item.name} (${encoded.duration}s, ${encoded.frames}f, ${(encoded.data.length / 1024).toFixed(1)} KB b64)`);
  }

  const pack = {
    schema: 'space-painted/universal-cmu/1',
    source: 'gbionics/cmu-fbx',
    rootScaleMeters: ROOT_SCALE_M,
    joints: CMU_BONE_MAP.map(([id]) => id),
    clips,
  };
  const packPath = path.join(OUT_DIR, 'cmu-universal-pack.json');
  await fs.writeFile(packPath, JSON.stringify(pack));
  const packStat = await fs.stat(packPath);
  console.log(`Wrote ${packPath} (${(packStat.size / 1024).toFixed(1)} KB)`);

  // Also cache searchable metadata catalog
  const csvRes = await fetch(`${HF_BASE}/metadata.csv`);
  if (!csvRes.ok) throw new Error(`HTTP ${csvRes.status} fetching metadata.csv`);
  const csvText = await csvRes.text();
  const catalog = parseMetadataCsv(csvText);
  const catalogPath = path.join(OUT_DIR, 'cmu-catalog.json');
  await fs.writeFile(catalogPath, JSON.stringify(catalog));
  const catStat = await fs.stat(catalogPath);
  console.log(`Wrote ${catalogPath} (${catalog.length} motions, ${(catStat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
