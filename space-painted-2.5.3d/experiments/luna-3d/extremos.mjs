/**
 * Etapa 5 (extremos): Reconstrução completa das Mãos e Pés no padrão de qualidade
 * dos módulos solo `mao-teste` (mao-livre.mjs / anatomia-mao.mjs / rig-mao.mjs) e
 * `pe-teste` (pe-livre.mjs / anatomia-pe.mjs), triangulada em malhas fechadas 3D reais
 * com equador único compartilhado (zero vinco lateral), comissuras interdigitais,
 * eminência tenar contínua, 5 dedos/artelhos anatômicos (dedão do pé com 2 falanges),
 * leitos ungueais côncavos + unhas squoval 3D e morph 'fechar' com polegar opositor.
 *
 * ZERO primitivas, ZERO anéis 2*PI + sin/cos empilhados, ZERO reuso de malha 1650v.
 */
import {
  PchipMulti, periodicSection, smooth, bell, clamp, mix1, mix3,
} from './math_png.mjs';
import { LUNA_PAL as PAL, paintLunaSkin as paintBodySkin } from './paleta.mjs';
import { SOLE_Y } from './corpo.mjs';
import { buildOneSneaker } from './tenis.mjs';

const DEG = Math.PI / 180;

// ---------- Utilitários vetoriais e interpolação cúbica (portados de paleta-mao/pe) ----------
const fade = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vNorm = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
function rotAxis(v, k, rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  const d = vDot(k, v);
  const cr = vCross(k, v);
  return [
    v[0] * c + cr[0] * s + k[0] * d * (1 - c),
    v[1] * c + cr[1] * s + k[1] * d * (1 - c),
    v[2] * c + cr[2] * s + k[2] * d * (1 - c),
  ];
}
function interpKeys(keys, s) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < s) i++;
  const l = keys[Math.max(0, i - 2)];
  const a = keys[i - 1];
  const b = keys[i];
  const r = keys[Math.min(keys.length - 1, i + 1)];
  const h = Math.max(1e-6, b[0] - a[0]);
  const t = clamp((s - a[0]) / h, 0, 1);
  const out = new Array(a.length - 1);
  for (let j = 0; j < out.length; j++) {
    const k = j + 1;
    out[j] = mix1(a[k], b[k], fade(t)) + h * (
      t * (1 - t) * (1 - t) * (b[k] - l[k]) / Math.max(1e-6, b[0] - l[0])
      - t * t * (1 - t) * (r[k] - a[k]) / Math.max(1e-6, r[0] - a[0])
    );
  }
  return out;
}
function smoothRange(a, b, x) {
  return fade((x - a) / Math.max(1e-6, b - a));
}

// ---------- Paleta anatômica harmonizada com PAL de corpo.mjs (zero costura de cor) ----------
const NAIL_PAL = {
  bed: [228, 174, 162],
  lunula: [246, 234, 226],
  tip: [244, 236, 228],
  cuticle: [198, 138, 122],
  shine: [255, 248, 244],
};
const VEIN_TONE = [164, 152, 148];
const SOLE_TONE = [226, 182, 162];

function shadeHandFootSkin(wx, wy, wz, info) {
  const {
    nx = 0, ny = 0, nz = 0,
    blush = 0,
    sole = 0,
    ao = 0,
    crease = 0,
    vein = 0,
    hi = 0,
    sideShade = 0,
  } = info;
  const frontness = 0.50 + 0.34 * clamp(nx * 0.28 + ny * 0.32 + nz * 0.58, -1, 1);
  let col = paintBodySkin(wx, wy, wz, frontness, clamp(blush, 0, 0.55));
  if (sole > 0.01) col = mix3(col, SOLE_TONE, clamp(sole, 0, 0.52));
  if (sideShade > 0.01) col = mix3(col, PAL.skinShadow, clamp(sideShade * 0.24, 0, 0.30));
  if (hi > 0.01) col = mix3(col, PAL.skinLight, clamp(hi * 0.28, 0, 0.32));
  if (vein > 0.02) col = mix3(col, VEIN_TONE, clamp(vein * 0.14, 0, 0.16));
  if (ao > 0.01) col = mix3(col, PAL.skinDeep, clamp(ao, 0, 0.42));
  if (crease > 0.01) col = mix3(col, PAL.skinDeep, clamp(crease * 0.30, 0, 0.34));
  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

// ---------- Orientador e emissor de malha fechada (equador único, zero T-junction) ----------
function orientTrisOutward(pos, tri) {
  const n = pos.length / 3;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2];
  }
  cx /= Math.max(1, n); cy /= Math.max(1, n); cz /= Math.max(1, n);
  let vote = 0;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (pos[a] + pos[b] + pos[c]) / 3 - cx;
    const my = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3 - cy;
    const mz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - cz;
    vote += nx * mx + ny * my + nz * mz;
  }
  if (vote < 0) {
    for (let t = 0; t < tri.length; t += 3) {
      const tmp = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = tmp;
    }
  }
}

function emitClosedLoft(emit, name, nSlices, loopLen, posArr, colArr, deltaArr = null, capStart = true, capEnd = true) {
  const nBody = nSlices * loopLen;
  const nCaps = (capStart ? 1 : 0) + (capEnd ? 1 : 0);
  const nTotal = nBody + nCaps;
  const pos = new Float64Array(nTotal * 3);
  const col = new Float64Array(nTotal * 3);
  pos.set(posArr);
  col.set(colArr);

  const startIdx = capStart ? nBody : -1;
  const endIdx = capEnd ? (capStart ? nBody + 1 : nBody) : -1;

  const avgSlice = (sliceIdx, outIdx, srcPos, srcCol) => {
    let sx = 0, sy = 0, sz = 0, sr = 0, sg = 0, sb = 0;
    const base = sliceIdx * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const p = (base + k) * 3;
      sx += srcPos[p]; sy += srcPos[p + 1]; sz += srcPos[p + 2];
      if (srcCol) { sr += srcCol[p]; sg += srcCol[p + 1]; sb += srcCol[p + 2]; }
    }
    const inv = 1 / loopLen;
    pos[outIdx * 3] = sx * inv; pos[outIdx * 3 + 1] = sy * inv; pos[outIdx * 3 + 2] = sz * inv;
    if (srcCol) {
      col[outIdx * 3] = sr * inv; col[outIdx * 3 + 1] = sg * inv; col[outIdx * 3 + 2] = sb * inv;
    }
  };
  if (capStart) avgSlice(0, startIdx, posArr, colArr);
  if (capEnd) avgSlice(nSlices - 1, endIdx, posArr, colArr);

  const poses = {};
  if (deltaArr) {
    const dOut = new Float64Array(nTotal * 3);
    dOut.set(deltaArr);
    const avgDelta = (sliceIdx, outIdx) => {
      let sx = 0, sy = 0, sz = 0;
      const base = sliceIdx * loopLen;
      for (let k = 0; k < loopLen; k++) {
        const p = (base + k) * 3;
        sx += deltaArr[p]; sy += deltaArr[p + 1]; sz += deltaArr[p + 2];
      }
      const inv = 1 / loopLen;
      dOut[outIdx * 3] = sx * inv; dOut[outIdx * 3 + 1] = sy * inv; dOut[outIdx * 3 + 2] = sz * inv;
    };
    if (capStart) avgDelta(0, startIdx);
    if (capEnd) avgDelta(nSlices - 1, endIdx);
    poses.fechar = dOut;
  }

  const nTris = (nSlices - 1) * loopLen * 2 + nCaps * loopLen;
  const tri = new Uint32Array(nTris * 3);
  let p = 0;
  for (let i = 0; i < nSlices - 1; i++) {
    const oA = i * loopLen;
    const oB = (i + 1) * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const kn = k + 1 < loopLen ? k + 1 : 0;
      const a0 = oA + k, a1 = oA + kn;
      const b0 = oB + k, b1 = oB + kn;
      tri[p++] = a0; tri[p++] = a1; tri[p++] = b0;
      tri[p++] = a1; tri[p++] = b1; tri[p++] = b0;
    }
  }
  if (capStart) {
    for (let k = 0; k < loopLen; k++) {
      const kn = k + 1 < loopLen ? k + 1 : 0;
      tri[p++] = startIdx; tri[p++] = kn; tri[p++] = k;
    }
  }
  if (capEnd) {
    const last = (nSlices - 1) * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const kn = k + 1 < loopLen ? k + 1 : 0;
      tri[p++] = endIdx; tri[p++] = last + k; tri[p++] = last + kn;
    }
  }
  orientTrisOutward(pos, tri);
  emit(name, pos, col, 0, 0, tri, poses);
}

// ============================================================================
// PARTE 1: MÃO ANATÔMICA (portada de mao-teste/anatomia-mao.mjs + mao-livre.mjs)
// ============================================================================

function palmArchZ(x) {
  const t = x / 38;
  return -3.2 * t * t;
}

function buildFingerFrame(origin, splayDeg, pitchDeg, rollDeg = 0) {
  const splay = splayDeg * DEG;
  const pitch = pitchDeg * DEG;
  let dir = vNorm([-Math.sin(splay), Math.cos(splay), 0]);
  dir = vNorm([dir[0], dir[1] * Math.cos(pitch), Math.sin(pitch)]);
  let rad = vNorm(vCross(dir, [0, 0, -1]));
  if (rad[0] < 0) rad = vScale(rad, -1);
  if (Math.abs(rollDeg) > 1e-4) rad = vNorm(rotAxis(rad, dir, rollDeg * DEG));
  let palm = vNorm(vCross(rad, dir));
  if (palm[2] < 0) palm = vScale(palm, -1);
  return { origin, dir, rad, palm };
}

function makeHandDigit(id, frame, segs, widths, depths, restCurlDeg, nail, isThumb = false) {
  let curDir = frame.dir;
  let curPalm = frame.palm;
  const rad = frame.rad;
  const joints = [frame.origin];
  const dirs = [];
  const palms = [];
  let cur = frame.origin;
  for (let i = 0; i < segs.length; i++) {
    const a = (restCurlDeg[i] || 0) * DEG;
    curDir = vNorm(rotAxis(curDir, rad, a));
    curPalm = vNorm(rotAxis(curPalm, rad, a));
    dirs.push(curDir);
    palms.push(curPalm);
    cur = vAdd(cur, vScale(curDir, segs[i]));
    joints.push(cur);
  }
  return {
    id, isThumb, frame, rad, segs, widths, depths, joints, dirs, palms,
    totalLen: segs.reduce((a, b) => a + b, 0),
    nail,
  };
}

function createHandDigits() {
  // Polegar opositor real saindo fundo da eminência tenar
  const cmc = [21.5, 25.5, 4.0];
  const dir0 = vNorm([0.56, 0.76, 0.33]);
  const targetPalm = vNorm([-0.74, -0.10, 0.66]);
  const palmT = vNorm(vSub(targetPalm, vScale(dir0, vDot(targetPalm, dir0))));
  const radT = vNorm(vCross(dir0, palmT));

  const thumb = makeHandDigit(
    'thumb',
    { origin: cmc, dir: dir0, rad: radT, palm: palmT },
    [34.0, 29.0, 24.5],
    [13.4, 10.6, 9.2, 8.0],
    [12.0, 9.6, 8.1, 6.7],
    [0, 8, 12],
    { len: 13.8, halfW: 6.5, tipOff: 0.7 },
    true,
  );

  // Curvatura relaxada elegante (como REF MAO) + proporções áureas de anatomia-mao.mjs
  return [
    thumb,
    makeHandDigit(
      'index',
      buildFingerFrame([24.8, 88.5, palmArchZ(24.8) + 0.4], -3.6, 6.0, -3.5),
      [41.5, 24.5, 20.5],
      [9.4, 8.2, 7.2, 6.1],
      [9.2, 7.8, 6.7, 5.4],
      [10, 16, 10],
      { len: 12.6, halfW: 4.85, tipOff: 0.65 },
    ),
    makeHandDigit(
      'middle',
      buildFingerFrame([6.0, 93.2, palmArchZ(6.0) + 0.1], -0.4, 5.5, 0.0),
      [46.5, 28.0, 22.0],
      [9.8, 8.6, 7.5, 6.3],
      [9.5, 8.2, 7.0, 5.6],
      [11, 18, 11],
      { len: 13.4, halfW: 5.15, tipOff: 0.65 },
    ),
    makeHandDigit(
      'ring',
      buildFingerFrame([-13.0, 89.2, palmArchZ(-13.0) + 0.3], 2.8, 6.5, 2.8),
      [43.0, 26.0, 21.0],
      [9.1, 8.0, 6.9, 5.8],
      [9.0, 7.7, 6.6, 5.3],
      [13, 20, 12],
      { len: 12.8, halfW: 4.75, tipOff: 0.65 },
    ),
    makeHandDigit(
      'pinky',
      buildFingerFrame([-30.0, 80.2, palmArchZ(-30.0) + 1.0], 6.4, 8.5, 6.5),
      [32.5, 19.5, 18.0],
      [7.9, 6.9, 6.0, 5.0],
      [7.8, 6.7, 5.8, 4.7],
      [15, 22, 13],
      { len: 10.6, halfW: 3.95, tipOff: 0.6 },
    ),
  ];
}

function topCrestY(x) {
  const pts = [
    [-37.5, 73.5],
    [-30.0, 81.2],
    [-21.5, 84.0],
    [-13.0, 90.0],
    [-3.5, 90.6],
    [6.0, 94.2],
    [15.8, 90.4],
    [24.8, 89.6],
    [34.4, 82.8],
  ];
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  return interpKeys(pts, x)[0];
}

const HAND_PALM_KEYS = [
  [-38.0, -20.0, 20.0, 16.5, -17.5], // embutida sob a faixa de pulso (zero linha clara!)
  [-18.0, -22.2, 22.4, 15.8, -16.8],
  [0.0, -23.0, 23.6, 14.4, -15.2],
  [10.0, -25.4, 27.0, 14.2, -15.0],
  [22.0, -28.4, 32.8, 14.4, -15.4],
  [36.0, -31.8, 36.2, 13.8, -15.4],
  [50.0, -34.2, 35.8, 13.2, -15.2],
  [62.0, -35.8, 34.8, 12.6, -14.8],
  [72.0, -36.8, 34.0, 11.8, -14.2],
  [80.5, -35.4, 33.4, 10.8, -13.2],
  [88.0, -27.5, 31.8, 9.6, -11.6],
  [94.2, -11.0, 20.5, 8.6, -10.4],
];

function palmTopBounds(y, xMin, xMax) {
  if (y <= 73.5) return [xMin, xMax];
  let lo = xMin, hi = xMax;
  while (lo < hi && topCrestY(lo) < y) lo += 0.2;
  while (hi > lo && topCrestY(hi) < y) hi -= 0.2;
  return [lo, hi];
}

function palmRelief(x, y) {
  const arch = palmArchZ(x);
  const tx = (x - 20.8) / 18.2;
  const ty = (y - 36.0) / 23.0;
  const thenar = 6.2 * bell(Math.hypot(tx * 0.90, ty - 0.14 * tx)) * smoothRange(4, 18, y) * (1 - smoothRange(62, 78, y));
  const hypothenar = 3.7 * bell(Math.hypot((x + 21.8) / 13.2, (y - 44.0) / 29.0)) * smoothRange(4, 16, y) * (1 - smoothRange(72, 84, y));
  const hollow = -2.6 * bell(Math.hypot((x - 1.5) / 15.8, (y - 52.0) / 21.5)) * smoothRange(14, 30, y) * (1 - smoothRange(74, 86, y));
  const padY = smoothRange(64, 78, y) * (1 - smoothRange(88, 95, y));
  const pad = 2.0 * (
    bell((x - 24.8) / 9.2) * bell((y - 80.5) / 8.0)
    + bell((x - 6.0) / 9.5) * bell((y - 84.5) / 8.0)
    + bell((x + 13.0) / 9.0) * bell((y - 81.2) / 7.8)
    + bell((x + 29.0) / 8.0) * bell((y - 74.5) / 7.2)
  ) * padY;

  const tLife = clamp((y - 16) / 56, 0, 1);
  const lifeCrease = bell((x - (3.5 + 17.5 * Math.sin(tLife * Math.PI * 0.72) + 2.0 * tLife)) / 2.0)
    * smoothRange(15, 28, y) * (1 - smoothRange(60, 74, y)) * 0.72;
  const tHeart = clamp((x + 32) / 48, 0, 1);
  const heartCrease = bell((y - (67.5 + 10.5 * Math.pow(tHeart, 1.35) + 1.5 * Math.sin(tHeart * Math.PI))) / 1.9)
    * smoothRange(-34, -22, x) * (1 - smoothRange(8, 20, x)) * 0.68;
  const tHead = clamp((18 - x) / 42, 0, 1);
  const headCrease = bell((y - (66.5 - 12.0 * Math.sin(tHead * Math.PI * 0.68))) / 1.9)
    * smoothRange(-24, -10, x) * (1 - smoothRange(10, 22, x)) * 0.52;
  const wristC = bell((y - 0.5) / 1.9) * bell(x / 22.0) * 0.48 + bell((y - 7.5) / 1.8) * bell(x / 21.0) * 0.34;
  const palmarCrease = clamp(lifeCrease + heartCrease + headCrease + wristC, 0, 0.85);
  const zP = arch + thenar + hypothenar + hollow + pad - palmarCrease * 0.52;

  const tMask = smoothRange(4, 20, y) * (1 - smoothRange(78, 92, y));
  const tendonRidge = (x0, x1, y1) => {
    const f = clamp((y - 2) / Math.max(1, y1 - 2), 0, 1);
    return bell((x - mix1(x0, x1, f)) / 2.8) * smoothRange(0, 0.28, f) * (1 - smoothRange(0.84, 1.0, f));
  };
  const extensor = (
    tendonRidge(5.5, 24.8, 88.5)
    + tendonRidge(2.0, 6.0, 93.2)
    + tendonRidge(-2.0, -13.0, 89.2)
    + tendonRidge(-6.0, -29.5, 80.2)
  ) * tMask * 0.92;
  const knuckle = (
    bell(Math.hypot((x - 24.8) / 8.0, (y - 87.5) / 7.4)) * 1.9
    + bell(Math.hypot((x - 6.0) / 8.4, (y - 92.0) / 7.8)) * 2.2
    + bell(Math.hypot((x + 13.0) / 7.8, (y - 88.2) / 7.4)) * 1.8
    + bell(Math.hypot((x + 29.8) / 7.0, (y - 79.6) / 6.8)) * 1.5
  );
  const ulnarStyloid = 1.65 * bell(Math.hypot((x + 19.5) / 5.8, (y - 1.5) / 6.8));
  const radialStyloid = 1.10 * bell(Math.hypot((x - 20.5) / 5.8, (y - 4.5) / 6.8));
  const interVal = (
    bell((x - 15.5) / 4.4) + bell((x + 3.5) / 4.6) + bell((x + 21.5) / 4.2)
  ) * smoothRange(34, 52, y) * (1 - smoothRange(72, 86, y)) * 0.62;
  const tv = clamp((y - 12) / 60, 0, 1);
  const veinW = clamp(
    Math.max(
      bell((x - (4.0 + 13.5 * Math.pow(tv, 1.15) + 3.2 * Math.sin(tv * Math.PI * 1.4))) / 2.2),
      bell((x - (-1.5 - 11.5 * Math.pow(tv, 1.05) + 2.8 * Math.sin(tv * Math.PI * 1.6 + 0.8))) / 2.1),
    ) * 0.65 * smoothRange(18, 30, y) * (1 - smoothRange(60, 72, y)),
    0, 1,
  );
  const zD = arch - extensor - knuckle - ulnarStyloid - radialStyloid + interVal - veinW * 0.16;
  return { zP, zD, thenar, hypothenar, hollow, pad, palmarCrease, extensor, knuckle, interVal, veinW, ulnarStyloid };
}

function palmSurfaceAt(x, y) {
  const [xMinRaw, xMaxRaw, zpBase, zdBase] = interpKeys(HAND_PALM_KEYS, y);
  const [lo, hi] = palmTopBounds(y, xMinRaw, xMaxRaw);
  const xMin = Math.max(xMinRaw, lo);
  const xMax = Math.min(xMaxRaw, hi);
  const topTuck = y > 76 ? smoothRange(76, 94, y) : 0;
  const capBlend = mix1(1.0, 0.82, topTuck);
  const f = clamp((x - xMin) / Math.max(1e-4, xMax - xMin), 0, 1);
  const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.35));
  const edgeDrop = Math.pow(e, 0.52);
  const rel = palmRelief(x, y);
  const zMid = palmArchZ(x);
  const zP = zMid + (zpBase * capBlend + rel.zP - zMid) * edgeDrop;
  const zD = zMid + (zdBase * capBlend + rel.zD - zMid) * edgeDrop;
  return { zMid: (zP + zD) * 0.5, zP, zD, zHalf: Math.max(0.8, (zP - zD) * 0.5), xMin, xMax };
}

function sampleHandDigitAxis(d, s) {
  const { joints, dirs, palms, rad, segs } = d;
  const s0 = segs[0];
  const s1 = s0 + segs[1];
  if (s <= s0) {
    return { p: vAdd(joints[0], vScale(dirs[0], s)), dir: dirs[0], rad, palm: palms[0] };
  }
  if (s <= s1) {
    const local = s - s0;
    const blend = smoothRange(0, 7.0, local);
    return {
      p: vAdd(joints[1], vScale(dirs[1], local)),
      dir: vNorm(vAdd(vScale(dirs[0], 1 - blend), vScale(dirs[1], blend))),
      rad,
      palm: vNorm(vAdd(vScale(palms[0], 1 - blend), vScale(palms[1], blend))),
    };
  }
  const local = Math.min(s - s1, segs[2]);
  const blend = smoothRange(0, 6.0, local);
  return {
    p: vAdd(joints[2], vScale(dirs[2], local)),
    dir: vNorm(vAdd(vScale(dirs[1], 1 - blend), vScale(dirs[2], blend))),
    rad,
    palm: vNorm(vAdd(vScale(palms[1], 1 - blend), vScale(palms[2], blend))),
  };
}

// Transformação direta da mão direita `mao-teste` (mm) -> espaço da folha `luna-3d` (px, Y-down)
function makeHandMapper(sideSign) {
  const sScale = 0.78;
  const wrist = [-266.0, 906.0, -12.0]; // alinhada 1:1 com WRIST_STATION de corpo.mjs
  // Abre e expõe os 5 dedos elegantemente abertos como `luna_frente_careca.png` e `luna_perfil.png`
  const eDirW = vNorm([-0.34, -0.94, -0.05]);
  const rawPalmW = vNorm([0.52, -0.20, 0.83]);
  const ePalmW = vNorm(vSub(rawPalmW, vScale(eDirW, vDot(rawPalmW, eDirW))));
  const eRadW = vNorm(vCross(eDirW, ePalmW));

  return (lx, ly, lz) => {
    const px = sScale * (lx * eRadW[0] + ly * eDirW[0] + lz * ePalmW[0]);
    const pyUp = sScale * (lx * eRadW[1] + ly * eDirW[1] + lz * ePalmW[1]);
    const pz = sScale * (lx * eRadW[2] + ly * eDirW[2] + lz * ePalmW[2]);
    const rx = wrist[0] + px;
    const ry = wrist[1] - pyUp;
    const rz = wrist[2] + pz;
    // Espelha X para a mão esquerda (s = +1)
    return [sideSign < 0 ? rx : -rx, ry, rz];
  };
}

// Rotação em cadeia hierárquica idêntica a rig-mao.mjs para gerar o morph 'fechar'
function makeFistCurledDigit(d) {
  const bends = d.isThumb
    ? [22 * DEG, 30 * DEG, 26 * DEG]
    : [76 * DEG, 84 * DEG, 58 * DEG];
  const joints = d.joints.map(j => [...j]);
  const dirs = d.dirs.map(v => [...v]);
  const palms = d.palms.map(v => [...v]);
  const rad = [...d.rad];
  for (let j = 0; j < 3; j++) {
    const piv = joints[j];
    const ang = bends[j];
    for (let k = j + 1; k < joints.length; k++) {
      joints[k] = vAdd(piv, rotAxis(vSub(joints[k], piv), rad, ang));
    }
    for (let k = j; k < dirs.length; k++) {
      dirs[k] = vNorm(rotAxis(dirs[k], rad, ang));
      palms[k] = vNorm(rotAxis(palms[k], rad, ang));
    }
  }
  return { ...d, joints, dirs, palms, rad };
}

function buildOneHand(emit, sideSign, suffix) {
  const mapPt = makeHandMapper(sideSign);
  const digits = createHandDigits();
  const curled = digits.map(makeFistCurledDigit);

  // ---- 1. Palma + punho contínuos (equador único compartilhado, zero vinco!) ----
  {
    const ys = [];
    for (let i = 0; i < 34; i++) {
      const f = i / 33;
      ys.push(-38.0 + (93.8 + 38.0) * f);
    }
    const halfPts = 22;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(ys.length * loopLen * 3);
    const col = new Float64Array(ys.length * loopLen * 3);

    for (let ir = 0; ir < ys.length; ir++) {
      const y = ys[ir];
      const [xMinRaw, xMaxRaw, zpBase, zdBase] = interpKeys(HAND_PALM_KEYS, y);
      const [lo, hi] = palmTopBounds(y, xMinRaw, xMaxRaw);
      const xMin = Math.max(xMinRaw, lo);
      const xMax = Math.min(xMaxRaw, hi);
      const topTuck = y > 76 ? smoothRange(76, 94, y) : 0;
      const capBlend = mix1(1.0, 0.82, topTuck);
      const w = Math.max(1.2, (xMax - xMin) * 0.5);
      const cx = (xMin + xMax) * 0.5;
      const zP0 = zpBase * capBlend;
      const zD0 = zdBase * capBlend;

      const wristTaper = y < 4 ? mix1(0.76, 1.0, smoothRange(-38, 4, y)) : 1.0;
      const evalRingPt = (isPalm, f) => {
        const xBase = isPalm ? (xMax - (xMax - xMin) * f) : (xMin + (xMax - xMin) * f);
        const x = cx + (xBase - cx) * wristTaper;
        const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.35));
        const edgeDrop = Math.pow(e, 0.52);
        const rel = palmRelief(xBase, y);
        const zMid = palmArchZ(x);
        const z = isPalm
          ? zMid + (zP0 + rel.zP - zMid) * edgeDrop * wristTaper
          : zMid + (zD0 + rel.zD - zMid) * edgeDrop * wristTaper;
        return { x, z, rel, f, isPalm };
      };

      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(true, i / (halfPts - 1)));
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(false, i / (halfPts - 1)));

      for (let ic = 0; ic < loopLen; ic++) {
        const { x, z, rel, f, isPalm } = ring[ic];
        const pt = mapPt(x, y, z);
        const side = Math.abs(2 * f - 1);
        const nx = (x - cx) / Math.max(1, w);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];

        const handMask = smoothRange(-10, 16, y);
        const rgb = isPalm
          ? shadeHandFootSkin(pt[0], pt[1], pt[2], {
            nx: nx * 0.65, ny: 0.25, nz: 0.72 - 0.50 * side,
            blush: (0.14 * smoothRange(0, 4.8, rel.thenar) + 0.12 * smoothRange(0, 3.2, rel.hypothenar) + 0.14 * smoothRange(0.4, 2.0, rel.pad)) * handMask,
            ao: (0.14 * Math.max(0, -rel.hollow / 2.6) + 0.10 * smoothRange(0.76, 1.0, side)) * handMask,
            crease: rel.palmarCrease * 0.65 * handMask,
            hi: 0.18 * smoothRange(0.4, 2.0, rel.thenar) * handMask,
            sideShade: smoothRange(0.70, 1.0, side) * handMask,
          })
          : shadeHandFootSkin(pt[0], pt[1], pt[2], {
            nx: nx * 0.65, ny: 0.30, nz: -0.68 + 0.46 * side,
            blush: 0.18 * smoothRange(0.4, 2.0, rel.knuckle) * handMask,
            ao: (0.12 * rel.interVal + 0.08 * smoothRange(0.78, 1.0, side)) * handMask,
            vein: rel.veinW * handMask,
            hi: (0.34 * smoothRange(0.3, 1.8, rel.knuckle) + 0.28 * rel.extensor + 0.24 * rel.ulnarStyloid) * handMask,
            sideShade: smoothRange(0.70, 1.0, side) * handMask,
          });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, 'mao.palma' + suffix, ys.length, loopLen, pos, col, null, true, true);
  }

  // ---- 2. Três comissuras interdigitais estancas (entre dedos 1-2, 2-3, 3-4) ----
  const webPairs = [[1, 2], [2, 3], [3, 4]];
  for (let wi = 0; wi < webPairs.length; wi++) {
    const leftD = digits[webPairs[wi][0]];
    const rightD = digits[webPairs[wi][1]];
    const pA = leftD.joints[0], pB = rightD.joints[0];
    const dA = leftD.dirs[0], dB = rightD.dirs[0];
    const yLow = Math.min(pA[1], pB[1]) - 6.8;
    const yHigh = Math.min(pA[1], pB[1]) - 1.2;
    const nRows = 10, halfPts = 8;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);

    for (let ir = 0; ir < nRows; ir++) {
      const f = ir / (nRows - 1);
      const yWeb = mix1(yLow, yHigh, Math.sin(f * Math.PI * 0.5));
      const zP = mix1(6.6, -1.0, Math.pow(f, 0.9));
      const zD = mix1(-2.0, -7.0, Math.pow(f, 0.9));
      const xL = pA[0] + dA[0] * (yWeb - pA[1]) - leftD.widths[0] * 0.08;
      const xR = pB[0] + dB[0] * (yWeb - pB[1]) + rightD.widths[0] * 0.08;
      const ring = [];
      const evalPt = (sgn, s) => {
        const x = mix1(xR, xL, s);
        const env = Math.sin(s * Math.PI);
        const y = yWeb - 2.8 * env * (1 - 0.45 * f);
        const zMid = mix1(zP, zD, f) + palmArchZ(x) * 0.45;
        const rHalf = mix1(3.3, 2.1, env) * (0.45 + 0.55 * Math.sin(f * Math.PI)) * env;
        return { x, y, z: zMid + sgn * rHalf, sgn, env, s };
      };
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalPt(1, i / (halfPts - 1)));
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalPt(-1, 1 - i / (halfPts - 1)));
      for (let ic = 0; ic < loopLen; ic++) {
        const { x, y, z, sgn, env, s } = ring[ic];
        const pt = mapPt(x, y, z);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];
        const rgb = shadeHandFootSkin(pt[0], pt[1], pt[2], {
          nx: (s - 0.5) * 0.30, ny: 0.38, nz: sgn * 0.62,
          blush: 0.14 * (1 - f * 0.5), ao: 0.16 + 0.10 * env,
        });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, `mao.web${wi + 1}${suffix}`, nRows, loopLen, pos, col, null, true, true);
  }

  // ---- 3. Primeira comissura + ponte tenar contínua (funde o polegar sem corte!) ----
  {
    const thumb = digits[0];
    const thumbC = curled[0];
    const nRows = 18, halfPts = 10;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);
    const delta = new Float64Array(nRows * loopLen * 3);

    const evalWeb = (thumbObj, ir, s, sgn) => {
      const f = ir / (nRows - 1);
      const yA = mix1(26.0, 81.5, f);
      const xA = interpKeys(HAND_PALM_KEYS, yA)[1] - mix1(6.2, 3.6, f);
      const ps = palmSurfaceAt(xA, yA);

      const sT = mix1(-4.0, thumbObj.segs[0] + 5.0, f);
      const axT = sampleHandDigitAxis(thumbObj, sT);
      const b = vAdd(axT.p, vScale(axT.rad, -mix1(3.4, 2.0, f)));
      const bHalf = mix1(thumbObj.depths[0] * 0.86, thumbObj.depths[1] * 0.72, f);

      const freeEdge = smoothRange(0.35, 1.0, f);
      const saddleDip = 10.6 * Math.pow(f, 1.45);
      const topBlend = smoothRange(0.72, 1.0, f);
      const zClose = Math.pow(Math.max(0.08, 1 - topBlend * topBlend), 0.55);
      const env = Math.sin(s * Math.PI);
      const x = mix1(xA, b[0], smoothRange(0, 1, s));
      const y = mix1(yA, b[1], s) - saddleDip * env + topBlend * topBlend * 1.4 * mix1(0.95, 0.45, env);
      const zMid = mix1(ps.zMid, b[2], smoothRange(0, 1, s));
      const zHalf = mix1(ps.zHalf * 0.90, bHalf, s) * mix1(1.0, 0.58 + 0.42 * (1 - env), freeEdge) * zClose;
      return { x, y, z: zMid + sgn * zHalf, f, env, topBlend, freeEdge };
    };

    for (let ir = 0; ir < nRows; ir++) {
      const ring = [], ringC = [];
      for (let i = 0; i < halfPts - 1; i++) {
        const s = i / (halfPts - 1);
        ring.push(evalWeb(digits[0], ir, s, 1));
        ringC.push(evalWeb(thumbC, ir, s, 1));
      }
      for (let i = 0; i < halfPts - 1; i++) {
        const s = 1 - i / (halfPts - 1);
        ring.push(evalWeb(digits[0], ir, s, -1));
        ringC.push(evalWeb(thumbC, ir, s, -1));
      }
      for (let ic = 0; ic < loopLen; ic++) {
        const r = ring[ic], rc = ringC[ic];
        const pt = mapPt(r.x, r.y, r.z);
        const ptC = mapPt(rc.x, rc.y, rc.z);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];
        delta[idx] = ptC[0] - pt[0]; delta[idx + 1] = ptC[1] - pt[1]; delta[idx + 2] = ptC[2] - pt[2];
        const sgn = ic < halfPts - 1 ? 1 : -1;
        const rgb = shadeHandFootSkin(pt[0], pt[1], pt[2], {
          nx: 0.36, ny: 0.25 + 0.38 * r.topBlend, nz: sgn * (0.70 - 0.48 * r.topBlend),
          blush: 0.12 * (1 - r.f * 0.35) + 0.06 * r.env,
          ao: 0.10 * r.env * r.freeEdge,
        });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, 'mao.tenar' + suffix, nRows, loopLen, pos, col, delta, true, true);
  }

  // ---- 4. Cinco dedos completos + unhas 3D squoval (raiz funda -12mm, zero degrau!) ----
  for (let di = 0; di < digits.length; di++) {
    const d = digits[di];
    const dc = curled[di];
    const { segs, widths, depths, nail, isThumb } = d;
    const s0 = segs[0], s1 = s0 + segs[1], total = d.totalLen;
    const sStart = isThumb ? -13.0 : -11.5;

    const widthKeys = isThumb ? [
      [-13.0, widths[0] * 0.68], [0.0, widths[0] * 0.96], [14.0, widths[0] * 1.02],
      [s0 * 0.72, widths[0] * 0.94], [s0, widths[1] * 1.04],
      [s0 + segs[1] * 0.50, mix1(widths[1], widths[2], 0.5) * 0.92], [s1, widths[2] * 1.02],
      [total - nail.len * 0.52, widths[3] * 0.99], [total - 2.8, widths[3] * 0.84], [total, 0.3],
    ] : [
      [-11.5, widths[0] * 0.84], [0.0, widths[0] * 0.98], [s0 * 0.48, widths[0] * 0.88],
      [s0, widths[1] * 1.04], [s0 + segs[1] * 0.50, mix1(widths[1], widths[2], 0.5) * 0.91],
      [s1, widths[2] * 1.03], [total - nail.len * 0.52, widths[3] * 0.99],
      [total - 2.8, widths[3] * 0.84], [total, 0.3],
    ];
    const depthKeys = isThumb ? [
      [-13.0, depths[0] * 0.64], [0.0, depths[0] * 0.94], [14.0, depths[0] * 1.02],
      [s0 * 0.72, depths[0] * 0.95], [s0, depths[1] * 1.04],
      [s0 + segs[1] * 0.50, mix1(depths[1], depths[2], 0.5) * 0.91], [s1, depths[2] * 1.02],
      [total - nail.len * 0.50, depths[3] * 0.98], [total - 2.8, depths[3] * 0.83], [total, 0.3],
    ] : [
      [-11.5, depths[0] * 0.80], [0.0, depths[0] * 0.98], [s0 * 0.48, depths[0] * 0.90],
      [s0, depths[1] * 1.03], [s0 + segs[1] * 0.50, mix1(depths[1], depths[2], 0.5) * 0.90],
      [s1, depths[2] * 1.02], [total - nail.len * 0.50, depths[3] * 0.98],
      [total - 2.8, depths[3] * 0.83], [total, 0.3],
    ];

    const nailStart = total - nail.len - nail.tipOff;
    const nailEnd = total - nail.tipOff;
    const tipBase = total - 6.8;
    const hwTipBase = interpKeys(widthKeys, tipBase)[0];
    const hdTipBase = interpKeys(depthKeys, tipBase)[0];

    // Estações adaptativas concentradas nos nós articulares e domo da ponta
    const sVals = [];
    const nRows = 28;
    for (let i = 0; i < nRows; i++) {
      const u = i / (nRows - 1);
      // Concentra ligeiramente na ponta para domo perfeitamente fechado
      const warped = 1 - Math.pow(1 - u, 0.86);
      sVals.push(sStart + (total - 0.15 - sStart) * warped);
    }
    const halfPts = 13;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);
    const delta = new Float64Array(nRows * loopLen * 3);

    for (let ir = 0; ir < nRows; ir++) {
      const s = sVals[ir];
      const tipDist = total - s;
      const isTipDome = tipDist < 6.8;
      let hw = Math.max(0.32, interpKeys(widthKeys, s)[0]);
      let hd = Math.max(0.32, interpKeys(depthKeys, s)[0]);
      if (isTipDome) {
        const k = Math.pow(clamp(tipDist / 6.8, 0.03, 1), 0.52);
        hw = Math.max(0.28, hwTipBase * k);
        hd = Math.max(0.28, hdTipBase * k);
      }
      const dPIP = Math.abs(s - s0), dDIP = Math.abs(s - s1);
      const knuckleBumpD = (0.95 * bell(dPIP / 4.4) + 0.65 * bell(dDIP / 3.8)) * (1 - smoothRange(total - nail.len - 2, total - nail.len + 1, s));
      const dorsalWrinkle = (bell((dPIP - 1.6) / 1.1) * 0.42 + bell((dDIP - 1.4) / 0.95) * 0.34) * smoothRange(0.4, 3.0, tipDist);
      const palmarCrease = (
        bell((s - (isThumb ? s0 : 3.5)) / 1.4) * 0.38
        + bell((s - (s0 - 1.3)) / 1.2) * 0.58
        + bell((s - (s1 - 0.3)) / 1.15) * 0.54
      );
      const padPuff = 1.05 * bell((s - (total - nail.len * 0.56)) / (nail.len * 0.54)) * smoothRange(0.2, 4.2, tipDist);

      const ax = sampleHandDigitAxis(d, s);
      const axC = sampleHandDigitAxis(dc, s);

      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) {
        const f = i / (halfPts - 1);
        const u = 1 - 2 * f;
        const arch = Math.pow(Math.max(0, 1 - u * u), 0.54);
        ring.push({ lx: u * hw, lz: (hd * 1.04 + padPuff - palmarCrease * 0.36) * arch, u: Math.abs(u), isPalm: true });
      }
      for (let i = 0; i < halfPts - 1; i++) {
        const f = i / (halfPts - 1);
        const u = 2 * f - 1;
        const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.30)), 0.50);
        let lz = -(hd * 0.95 + knuckleBumpD - dorsalWrinkle * 0.18) * arch;
        if (s > nailStart - 2.2 && s < nailEnd + 0.5) {
          const vN = (s - nailStart) / nail.len;
          const halfWAtV = nail.halfW * (0.86 + 0.14 * Math.sin(clamp(vN, 0, 1) * Math.PI * 0.85));
          const uN = Math.abs(u * hw) / Math.max(1e-4, halfWAtV);
          const bed = smoothRange(-0.02, 0.04, vN) * (1 - smoothRange(0.95, 1.02, vN)) * (1 - smoothRange(0.90, 1.06, uN));
          const cuticleRim = bell(vN / 0.10) * (1 - smoothRange(0.88, 1.15, uN));
          const latWall = bell((uN - 1.06) / 0.16) * smoothRange(-0.05, 0.12, vN) * (1 - smoothRange(0.80, 0.96, vN));
          lz += bed * 0.72 - cuticleRim * 0.30 - latWall * 0.24;
        }
        ring.push({ lx: u * hw, lz, u: Math.abs(u), isPalm: false });
      }

      for (let ic = 0; ic < loopLen; ic++) {
        const { lx, lz, u, isPalm } = ring[ic];
        const lPt = vAdd(ax.p, vAdd(vScale(ax.rad, lx), vScale(ax.palm, lz)));
        const lPtC = vAdd(axC.p, vAdd(vScale(axC.rad, lx), vScale(axC.palm, lz)));
        const pt = mapPt(lPt[0], lPt[1], lPt[2]);
        const ptC = mapPt(lPtC[0], lPtC[1], lPtC[2]);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];
        delta[idx] = ptC[0] - pt[0]; delta[idx + 1] = ptC[1] - pt[1]; delta[idx + 2] = ptC[2] - pt[2];

        const isCuticle = !isPalm && s > nailStart - 1.6 && s < nailStart + 1.0 && Math.abs(lx) < nail.halfW * 1.08;
        const rgb = shadeHandFootSkin(pt[0], pt[1], pt[2], isPalm ? {
          nx: (lx / Math.max(1, hw)) * 0.62, ny: 0.25, nz: 0.70 - 0.48 * u,
          blush: 0.16 * smoothRange(total - 20, total - 3, s) + 0.08 * smoothRange(0.3, 0.9, u),
          ao: 0.14 * smoothRange(0.68, 1.0, u) + 0.10 * (1 - smoothRange(-6, 10, s)),
          crease: palmarCrease * 0.62 * (1 - u * 0.45),
          sideShade: smoothRange(0.64, 1.0, u),
        } : {
          nx: (lx / Math.max(1, hw)) * 0.62, ny: 0.30, nz: -0.66 + 0.46 * u,
          blush: 0.22 * (bell(dPIP / 4.6) + bell(dDIP / 4.2)) + 0.15 * smoothRange(total - 16, total - 4, s) + (isCuticle ? 0.22 : 0),
          ao: 0.12 * smoothRange(0.70, 1.0, u),
          crease: dorsalWrinkle * 0.40 * (1 - u * 0.5),
          hi: 0.34 * (bell(dPIP / 4.2) + bell(dDIP / 3.8)),
          sideShade: smoothRange(0.64, 1.0, u),
        });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, `mao.dedo${di + 1}${suffix}`, nRows, loopLen, pos, col, delta, true, true);

    // ---- 4b. Unha 3D squoval esculpida (lúnula + ponta livre perolada + brilho!) ----
    const nRowsN = 10, halfPtsN = 9;
    const loopLenN = halfPtsN * 2 - 2;
    const nPos = new Float64Array(nRowsN * loopLenN * 3);
    const nCol = new Float64Array(nRowsN * loopLenN * 3);
    const nDelta = new Float64Array(nRowsN * loopLenN * 3);
    const nLen = nail.len - 0.65;

    for (let ir = 0; ir < nRowsN; ir++) {
      const vN = ir / (nRowsN - 1);
      const sPos = nailStart + vN * nLen;
      const tipDistN = total - sPos;
      const kDome = tipDistN < 6.8 ? Math.pow(clamp(tipDistN / 6.8, 0.08, 1), 0.52) : 1.0;
      const hdBase = Math.max(2.0, interpKeys(depthKeys, Math.min(sPos, tipBase))[0]);
      const hd = tipDistN < 6.8 ? Math.max(1.8, hdTipBase * (0.35 + 0.65 * kDome)) : hdBase;
      const proxRound = smoothRange(0.0, 0.22, vN);
      const distCurve = Math.max(0.0, 1 - Math.pow(smoothRange(0.62, 1.0, vN), 1.65));
      const halfW = nail.halfW * (0.80 + 0.20 * proxRound) * Math.max(0.14, Math.pow(distCurve, 0.48));
      const longLift = 0.46 * Math.sin(vN * Math.PI * 0.90);

      const ax = sampleHandDigitAxis(d, Math.min(sPos, total - 1.3));
      const axC = sampleHandDigitAxis(dc, Math.min(sPos, total - 1.3));

      const ring = [];
      for (let i = 0; i < halfPtsN - 1; i++) {
        const u = 2 * (i / (halfPtsN - 1)) - 1;
        const lx = u * halfW;
        const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.55);
        const zBase = -(hd * 0.90) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lx / Math.max(1, widths[3])), 2.3)), 0.5);
        const edgeTuck = 0.24 * Math.pow(Math.abs(u), 4) + 0.26 * smoothRange(0.76, 1.0, vN);
        ring.push({ lx, lz: zBase - 0.58 - longLift * (0.42 + 0.58 * arch) + edgeTuck, u: Math.abs(u), top: true });
      }
      for (let i = 0; i < halfPtsN - 1; i++) {
        const u = 1 - 2 * (i / (halfPtsN - 1));
        const lx = u * halfW;
        const zBase = -(hd * 0.90) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lx / Math.max(1, widths[3])), 2.3)), 0.5);
        ring.push({ lx, lz: zBase - 0.16, u: Math.abs(u), top: false });
      }

      for (let ic = 0; ic < loopLenN; ic++) {
        const { lx, lz, u } = ring[ic];
        const lPt = vAdd(ax.p, vAdd(vScale(ax.rad, lx), vScale(ax.palm, lz)));
        const lPtC = vAdd(axC.p, vAdd(vScale(axC.rad, lx), vScale(axC.palm, lz)));
        const pt = mapPt(lPt[0], lPt[1], lPt[2]);
        const ptC = mapPt(lPtC[0], lPtC[1], lPtC[2]);
        const idx = (ir * loopLenN + ic) * 3;
        nPos[idx] = pt[0]; nPos[idx + 1] = pt[1]; nPos[idx + 2] = pt[2];
        nDelta[idx] = ptC[0] - pt[0]; nDelta[idx + 1] = ptC[1] - pt[1]; nDelta[idx + 2] = ptC[2] - pt[2];

        const lunulaMask = (1 - smoothRange(0.10, 0.28, vN + 0.14 * u * u)) * (1 - smoothRange(0.55, 0.85, u));
        const freeEdge = smoothRange(0.76, 0.92, vN - 0.04 * (1 - u * u));
        let nc = mix3(NAIL_PAL.bed, NAIL_PAL.cuticle, (1 - smoothRange(0.0, 0.14, vN)) * 0.45);
        nc = mix3(nc, NAIL_PAL.lunula, lunulaMask * 0.82);
        nc = mix3(nc, NAIL_PAL.tip, freeEdge * 0.80);
        nc = mix3(nc, PAL.skinDeep, smoothRange(0.84, 1.0, u) * 0.20);
        const spec = bell((lx + halfW * 0.22) / (halfW * 0.34)) * bell((vN - 0.46) / 0.32);
        nc = mix3(nc, NAIL_PAL.shine, clamp(spec * 0.65, 0, 0.72));
        nCol[idx] = clamp(nc[0], 0, 255); nCol[idx + 1] = clamp(nc[1], 0, 255); nCol[idx + 2] = clamp(nc[2], 0, 255);
      }
    }
    emitClosedLoft(emit, `mao.dedo${di + 1}.unha${suffix}`, nRowsN, loopLenN, nPos, nCol, nDelta, true, true);
  }
}

// ============================================================================
// PARTE 2: PÉ FEMININO DESCALÇO (portado de pe-teste/anatomia-pe.mjs + pe-livre.mjs)
// ============================================================================

function buildToeFrame(origin, yawDeg, pitchDeg, rollDeg = 0) {
  const yaw = yawDeg * DEG, pitch = pitchDeg * DEG;
  let dir = vNorm([Math.sin(yaw), 0, Math.cos(yaw)]);
  dir = vNorm([dir[0] * Math.cos(pitch), Math.sin(pitch), dir[2] * Math.cos(pitch)]);
  let med = vNorm(vCross([0, 1, 0], dir));
  if (med[0] < 0) med = vScale(med, -1);
  if (Math.abs(rollDeg) > 1e-4) med = vNorm(rotAxis(med, dir, rollDeg * DEG));
  let up = vNorm(vCross(dir, med));
  if (up[1] < 0) up = vScale(up, -1);
  return { origin, dir, med, up };
}

function makeToe(id, frame, segs, widths, depths, restCurlDeg, nail, isBig = false) {
  let curDir = frame.dir, curUp = frame.up;
  const med = frame.med;
  const joints = [frame.origin];
  const dirs = [], ups = [];
  let cur = frame.origin;
  for (let i = 0; i < segs.length; i++) {
    const a = (restCurlDeg[i] || 0) * DEG;
    curDir = vNorm(rotAxis(curDir, med, a));
    curUp = vNorm(rotAxis(curUp, med, a));
    dirs.push(curDir);
    ups.push(curUp);
    cur = vAdd(cur, vScale(curDir, segs[i]));
    joints.push(cur);
  }
  return { id, isBig, frame, med, segs, widths, depths, joints, dirs, ups, totalLen: segs.reduce((a, b) => a + b, 0), nail };
}

const FOOT_TOES = [
  makeToe('big', buildToeFrame([23.8, 11.4, 131.5], -0.8, -4.4, 0.8),
    [23.5, 22.0], [10.6, 9.8, 9.0], [10.6, 9.1, 7.8], [-3.2, 2.5],
    { len: 9.6, halfW: 5.2, tipOff: 0.65 }, true),
  makeToe('second', buildToeFrame([5.8, 10.8, 134.5], -1.4, -4.8, 0.0),
    [20.0, 11.2, 9.8], [7.3, 6.4, 5.6, 5.0], [8.7, 7.2, 6.2, 5.3], [3.6, 10.5, 5.5],
    { len: 6.6, halfW: 3.4, tipOff: 0.55 }),
  makeToe('third', buildToeFrame([-8.6, 10.2, 131.5], -3.2, -5.6, -1.6),
    [18.2, 10.0, 8.8], [6.8, 6.0, 5.2, 4.6], [8.2, 6.8, 5.8, 4.9], [4.4, 11.5, 6.0],
    { len: 6.0, halfW: 3.1, tipOff: 0.55 }),
  makeToe('fourth', buildToeFrame([-20.8, 9.4, 125.0], -5.6, -6.2, -3.6),
    [16.2, 8.8, 7.6], [6.3, 5.5, 4.8, 4.2], [7.4, 6.1, 5.3, 4.5], [5.0, 12.5, 6.5],
    { len: 5.3, halfW: 2.8, tipOff: 0.5 }),
  makeToe('fifth', buildToeFrame([-31.4, 8.6, 116.5], -8.8, -6.8, -6.8),
    [13.8, 7.6, 6.4], [5.7, 4.9, 4.3, 3.7], [6.7, 5.5, 4.7, 4.0], [5.6, 13.5, 7.0],
    { len: 4.5, halfW: 2.4, tipOff: 0.48 }),
];

function frontCrestZ(x) {
  const pts = [
    [-37.5, 108.5], [-31.2, 118.0], [-20.6, 126.8], [-8.6, 133.2],
    [5.2, 136.2], [13.8, 135.2], [23.8, 133.8], [30.8, 129.0], [35.4, 120.0],
  ];
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  return interpKeys(pts, x)[0];
}

const FOOT_KEYS = [
  [-48.0, -1.8, 1.8, 19.2, 17.6],
  [-46.2, -9.6, 9.6, 26.8, 11.4],
  [-42.5, -16.8, 16.8, 34.8, 6.2],
  [-36.5, -22.2, 22.0, 43.2, 2.4],
  [-28.5, -25.6, 25.2, 50.8, 0.6],
  [-18.0, -27.2, 26.8, 56.2, 0.1],
  [-4.0, -27.6, 27.0, 59.8, 0.0],
  [14.0, -26.6, 26.0, 61.8, 0.4],
  [34.0, -27.2, 25.0, 56.6, 1.1],
  [58.0, -29.6, 26.0, 48.2, 1.4],
  [84.0, -34.0, 30.0, 39.2, 1.1],
  [108.0, -37.2, 33.6, 30.2, 0.2],
  [124.0, -37.8, 34.4, 24.8, 0.0],
  [133.0, -33.2, 33.2, 21.6, 0.2],
  [137.0, -14.5, 27.8, 20.0, 0.8],
];

// Topo da canela (y_pe = 132 -> y_sheet = 1590) coincide EXATO com corpo.mjs (x: ±[64..108], z: [-68..-8])
const LEG_KEYS = [
  [34.0, -23.6, 23.4, -36.5, 48.0],
  [44.0, -25.4, 25.0, -34.5, 41.2],
  [54.0, -28.6, 27.2, -31.8, 33.0], // maléolo lateral mais baixo
  [64.0, -26.2, 29.6, -30.5, 27.8], // maléolo medial mais alto
  [78.0, -24.4, 24.8, -30.2, 25.4], // garganta feminina do tornozelo
  [96.0, -25.6, 25.8, -35.8, 27.2],
  [118.0, -26.0, 26.0, -42.5, 31.2],
  [132.0, -26.1, 26.1, -46.8, 33.5],
  [148.0, -26.1, 26.1, -46.9, 33.5],
];

function footFrontBounds(z, xMin, xMax) {
  if (z <= 108.0) return [xMin, xMax];
  let lo = xMin, hi = xMax;
  while (lo < hi && frontCrestZ(lo) < z) lo += 0.2;
  while (hi > lo && frontCrestZ(hi) < z) hi -= 0.2;
  return [lo, hi];
}

function footRelief(x, z) {
  const archZ = smoothRange(-2.0, 28.0, z) * (1 - smoothRange(72.0, 108.0, z));
  const archLift = 19.0 * archZ * Math.pow(smoothRange(-16.0, 24.0, x), 1.35);
  const ballHollow = 1.5 * bell((z - 122.0) / 14.0) * bell(x / 18.0) * smoothRange(108, 120, z) * (1 - smoothRange(130, 140, z));
  const heelPad = -1.4 * bell(Math.hypot(x / 18.0, (z + 20.0) / 16.0));
  const ballPad = -1.3 * (
    bell(Math.hypot((x - 21.0) / 13.0, (z - 122.0) / 12.0))
    + bell(Math.hypot((x + 6.0) / 16.0, (z - 122.0) / 12.0)) * 0.72
    + bell(Math.hypot((x + 27.0) / 10.0, (z - 110.0) / 10.0)) * 0.65
  );
  const instepBias = 3.0 * smoothRange(-22, 20, x) * smoothRange(14, 48, z) * (1 - smoothRange(92, 134, z));
  const tMask = smoothRange(20, 42, z) * (1 - smoothRange(122, 140, z));
  const tendonLine = (x0, x1, z1) => {
    const f = clamp((z - 16) / Math.max(1, z1 - 16), 0, 1);
    return bell((x - mix1(x0, x1, f)) / 2.6) * smoothRange(0, 0.25, f) * (1 - smoothRange(0.84, 1.0, f));
  };
  const extensor = (
    tendonLine(8.0, 22.4, 131.5) * 1.10
    + tendonLine(3.2, 5.2, 134.5) * 0.88
    + tendonLine(-2.0, -8.6, 131.5) * 0.78
    + tendonLine(-6.0, -20.6, 125.0) * 0.66
  ) * tMask * 0.80;
  const metKnuckle = (
    bell(Math.hypot((x - 22.4) / 8.2, (z - 126.5) / 8.2)) * 1.0
    + bell(Math.hypot((x - 5.2) / 7.5, (z - 130.0) / 7.8)) * 0.80
    + bell(Math.hypot((x + 8.6) / 7.0, (z - 126.5) / 7.4)) * 0.68
    + bell(Math.hypot((x + 20.6) / 6.3, (z - 119.5) / 6.8)) * 0.58
  );
  const tv = clamp((z - 32) / 88, 0, 1);
  const veinW = clamp(
    (bell((x - (12.0 + 7.5 * Math.sin(tv * Math.PI * 1.25))) / 1.9)
      + bell((x - (-6.0 - 9.0 * Math.pow(tv, 0.95) + 2.5 * Math.sin(tv * Math.PI * 1.5))) / 1.8) * 0.8)
    * smoothRange(34, 52, z) * (1 - smoothRange(104, 126, z)) * 0.50,
    0, 1,
  );
  const sideHollow = -1.0 * bell(Math.hypot((x - 23.0) / 8.0, (z - 52.0) / 22.0));
  const ankleCrease = bell((z - 22.0) / 3.6) * bell(x / 21.0) * 0.34;
  return { archLift, ballHollow, heelPad, ballPad, instepBias, extensor, metKnuckle, veinW, sideHollow, ankleCrease };
}

function sampleToeAxis(t, s) {
  const { joints, dirs, ups, med, segs } = t;
  const nSeg = segs.length;
  let run = 0;
  for (let k = 0; k < nSeg; k++) {
    const len = segs[k];
    if (s <= run + len || k === nSeg - 1) {
      const local = s - run;
      if (k === 0 || s <= 0) {
        return { p: vAdd(joints[0], vScale(dirs[0], s)), dir: dirs[0], med, up: ups[0] };
      }
      const blend = smoothRange(0, 8.0, local);
      return {
        p: vAdd(joints[k], vScale(dirs[k], Math.min(local, len))),
        dir: vNorm(vAdd(vScale(dirs[k - 1], 1 - blend), vScale(dirs[k], blend))),
        med,
        up: vNorm(vAdd(vScale(ups[k - 1], 1 - blend), vScale(ups[k], blend))),
      };
    }
    run += len;
  }
  return { p: joints[nSeg], dir: dirs[nSeg - 1], med, up: ups[nSeg - 1] };
}

function buildOneFoot(emit, sideSign, suffix) {
  const sx = 0.84, sy = 0.82, sz = 0.745, zShift = -33.0;
  // +x_pe (dedão/arco medial) aponta para o centro do corpo (x=0)!
  const mapPt = (lx, ly, lz) => [
    sideSign * (86.0 - lx * sx),
    Math.min(SOLE_Y, SOLE_Y - ly * sy),
    zShift + lz * sz,
  ];

  // ---- 1. Canela distal + tornozelo (encontra exato o final de perna em y=1590, ZERO banda de sobreposição!) ----
  {
    const nRows = 28, halfPts = 24;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);

    // Seção exata de perna em corpo.mjs (y = 1590: x = ±[64..108], zc = -38, zf = 29, zb = 30)
    const cxSh = 86.0, rxSh = 22.0, zcSh = -38.0, zfSh = 29.0, zbSh = 30.0;
    const yTopPe = (SOLE_Y - 1589.6) / sy; // ≈ 132.2mm -> encontra perna exato em y = 1590!

    for (let ir = 0; ir < nRows; ir++) {
      const y = 34.0 + (yTopPe - 34.0) * (ir / (nRows - 1));
      const [xMin, xMax, zBackBase, zFrontBase] = interpKeys(LEG_KEYS, y);
      const w = (xMax - xMin) * 0.5;
      const cx = (xMin + xMax) * 0.5;
      const zMid = (zFrontBase + zBackBase) * 0.5;
      const baseBlend = 1 - smoothRange(34.0, 50.0, y);
      const tuckX = mix1(1.0, 0.88, baseBlend);
      const xL = cx - w * tuckX, xR = cx + w * tuckX;
      const instepTilt = smoothRange(72.0, 38.0, y);
      const legBlend = smoothRange(94.0, yTopPe, y);

      const evalRingPt = (isFront, f) => {
        const x = isFront ? (xR - (xR - xL) * f) : (xL + (xR - xL) * f);
        const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), 2.22));
        const edge = Math.pow(e, 0.50);
        let z;
        if (isFront) {
          const tibRidge = 1.5 * bell(x / 8.5) * smoothRange(42, 74, y) * (1 - legBlend);
          const medMal = 2.6 * bell(Math.hypot((x - (xR - 4.0)) / 9.0, (y - 64.0) / 10.5)) * (1 - legBlend);
          const latMal = 2.2 * bell(Math.hypot((x - (xL + 4.0)) / 8.5, (y - 54.0) / 9.5)) * (1 - legBlend);
          z = zMid + (zFrontBase + tibRidge - zMid) * edge + (medMal + latMal) * 0.26;
        } else {
          const achilles = 2.8 * bell(x / 7.2) * (1 - smoothRange(96, 128, y));
          const hollow = -2.4 * (bell((x - 14.0) / 5.5) + bell((x + 14.0) / 5.5)) * smoothRange(48, 64, y) * (1 - smoothRange(86, 108, y));
          z = zMid + (zBackBase - achilles - hollow - zMid) * edge;
        }
        const ptRaw = mapPt(x, y, z);
        // Mistura diretamente na seção elíptica exata de corpo.mjs!
        const u = isFront ? (1 - 2 * f) : (2 * f - 1); // +1 medial.. -1 lateral
        const xSh = sideSign * (cxSh - u * rxSh);
        const zEnv = Math.pow(Math.max(0, 1 - u * u), 0.50);
        const zSh = zcSh + (isFront ? zfSh : -zbSh) * zEnv;
        return {
          x, z, isFront, f,
          px: mix1(ptRaw[0], xSh, legBlend),
          py: ptRaw[1],
          pz: mix1(ptRaw[2], zSh, legBlend),
        };
      };

      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(true, i / (halfPts - 1)));
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(false, i / (halfPts - 1)));

      for (let ic = 0; ic < loopLen; ic++) {
        const { x, isFront, f, px, py, pz } = ring[ic];
        const side = Math.abs(2 * f - 1);
        const nx = (x - cx) / Math.max(1, w);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = px; pos[idx + 1] = py; pos[idx + 2] = pz;

        // Calcula a cor exata da base de `perna` em corpo.mjs (zero degrau de cor em y = 1590!)
        const uSh = isFront ? (1 - 2 * f) : (2 * f - 1); // +1 medial .. -1 lateral
        const xLegSec = -uSh; // em corpo.mjs, +1 = lateral, -1 = medial
        const zEnvSh = Math.pow(Math.max(0, 1 - uSh * uSh), 0.50);
        const zLegSec = isFront ? zEnvSh : -zEnvSh;
        const pernaRGB = paintBodySkin(px, py, pz, zLegSec * 0.85 + xLegSec * 0.20, 0);

        const ankleRGB = isFront
          ? shadeHandFootSkin(px, py, pz, {
            nx: nx * 0.62, ny: mix1(0.32, 0.72, instepTilt) - 0.28 * side, nz: mix1(0.66, 0.28, instepTilt) - 0.36 * side,
            blush: 0.14 * (bell(Math.hypot((x - 23.0) / 10.0, (y - 64.0) / 12.0)) + bell(Math.hypot((x + 23.0) / 9.5, (y - 54.0) / 11.0))) * (1 - legBlend),
            hi: 0.18 * bell(x / 9.0) * (1 - legBlend),
            ao: 0.05 * smoothRange(0.78, 1.0, side) * (1 - legBlend),
            sideShade: smoothRange(0.72, 1.0, side) * (1 - legBlend),
          })
          : shadeHandFootSkin(px, py, pz, {
            nx: nx * 0.62, ny: mix1(0.28, 0.62, instepTilt) - 0.24 * side, nz: mix1(-0.66, -0.30, instepTilt) + 0.36 * side,
            blush: 0.12 * bell(x / 6.8) * (1 - smoothRange(96, 128, y)),
            hi: 0.20 * bell(x / 6.8) * (1 - smoothRange(96, 128, y)),
            ao: 0.14 * (bell((x - 14.0) / 6.0) + bell((x + 14.0) / 6.0)) * smoothRange(48, 64, y) * (1 - smoothRange(86, 108, y)),
            sideShade: smoothRange(0.72, 1.0, side) * (1 - legBlend),
          });
        const rgb = mix3(ankleRGB, pernaRGB, legBlend);
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, 'pe.tornozelo' + suffix, nRows, loopLen, pos, col, null, true, false);
  }

  // ---- 2. Corpo do pé (calcanhar -> arco medial alto -> dorso -> antepé, equador único!) ----
  {
    const nRows = 42, halfPts = 24;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);

    for (let ir = 0; ir < nRows; ir++) {
      const uZ = ir / (nRows - 1);
      // Mais estações no calcanhar e na crista anterior dos metatarsos
      const z = -48.0 + (136.6 + 48.0) * uZ;
      const [xMinRaw, xMaxRaw, yTopBase, ySoleBase] = interpKeys(FOOT_KEYS, z);
      const [lo, hi] = footFrontBounds(z, xMinRaw, xMaxRaw);
      const xMin = Math.max(xMinRaw, lo);
      const xMax = Math.min(Math.max(xMin + 1.2, xMaxRaw), Math.max(xMin + 1.2, hi));
      const w = (xMax - xMin) * 0.5;
      const cx = (xMin + xMax) * 0.5;
      const frontScaleAt = x => {
        const dFront = frontCrestZ(x) - z;
        return dFront >= 14.0 ? 1.0 : mix1(0.84, 1.0, smoothRange(0.0, 14.0, dFront));
      };
      const yMidAt = (x, rel) => mix1(Math.max(0.0, ySoleBase + rel.archLift * 0.56), yTopBase, 0.46);

      const evalRingPt = (isTop, f) => {
        const x = isTop ? (xMax - (xMax - xMin) * f) : (xMin + (xMax - xMin) * f);
        const e = Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), isTop ? 2.15 : 2.38));
        const edge = Math.pow(e, 0.50);
        const rel = footRelief(x, z);
        const yMid = yMidAt(x, rel);
        const y = isTop
          ? yMid + ((yTopBase + rel.instepBias + rel.extensor + rel.metKnuckle + rel.sideHollow - rel.ankleCrease) - yMid) * edge * frontScaleAt(x)
          : yMid + (Math.max(0.0, ySoleBase + rel.archLift + rel.ballHollow + rel.heelPad + rel.ballPad) - yMid) * edge * frontScaleAt(x);
        return { x, y, rel, f, isTop };
      };

      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(true, i / (halfPts - 1)));
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalRingPt(false, i / (halfPts - 1)));

      for (let ic = 0; ic < loopLen; ic++) {
        const { x, y, rel, f, isTop } = ring[ic];
        const pt = mapPt(x, y, z);
        const side = Math.abs(2 * f - 1);
        const nx = (x - cx) / Math.max(1, w);
        const edgeRound = Math.pow(smoothRange(0.65, 1.0, side), 1.2);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];

        const rgb = isTop
          ? shadeHandFootSkin(pt[0], pt[1], pt[2], {
            nx: nx * 0.68, ny: mix1(0.72, 0.0, edgeRound), nz: mix1(0.28, 0.05, edgeRound),
            blush: 0.16 * smoothRange(-53, -32, z) * (1 - smoothRange(-26, 0, z)) + 0.14 * smoothRange(0.4, 1.2, rel.metKnuckle),
            sole: 0.12 * edgeRound * (1 - smoothRange(95, 128, z)) * 0.6,
            vein: rel.veinW * (1 - edgeRound),
            hi: (0.30 * rel.extensor + 0.22 * rel.metKnuckle) * (1 - edgeRound),
            crease: rel.ankleCrease * 0.55,
            ao: 0.08 * smoothRange(0.80, 1.0, side),
            sideShade: smoothRange(0.72, 1.0, side) * 0.65,
          })
          : shadeHandFootSkin(pt[0], pt[1], pt[2], {
            nx: nx * 0.68, ny: mix1(-0.68, 0.0, edgeRound), nz: mix1(0.15, 0.05, edgeRound),
            sole: 0.44 * (1 - edgeRound * 0.82),
            blush: 0.20 * (1 - smoothRange(-22, 6, z)) + 0.22 * smoothRange(98, 118, z) * (1 - smoothRange(130, 142, z)),
            ao: 0.20 * smoothRange(0, 14.0, rel.archLift) * (1 - side * 0.40) + 0.08 * smoothRange(0.80, 1.0, side),
            sideShade: smoothRange(0.72, 1.0, side) * 0.65,
          });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, 'pe.arco' + suffix, nRows, loopLen, pos, col, null, true, true);
  }

  // ---- 3. Comissuras interdigitais rentes entre os 5 dedos do pé ----
  for (let ti = 0; ti < FOOT_TOES.length - 1; ti++) {
    const a = FOOT_TOES[ti], b = FOOT_TOES[ti + 1];
    const zLow = Math.min(a.joints[0][2], b.joints[0][2]) - 5.2;
    const zHigh = Math.min(a.joints[0][2], b.joints[0][2]) - 0.5;
    const yMidBase = (a.joints[0][1] + b.joints[0][1]) * 0.5 - 0.8;
    const xL = a.joints[0][0] - a.widths[0] * 0.20;
    const xR = b.joints[0][0] + b.widths[0] * 0.20;
    const nRows = 10, halfPts = 8;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);

    for (let ir = 0; ir < nRows; ir++) {
      const f = ir / (nRows - 1);
      const z = mix1(zLow, zHigh, Math.sin(f * Math.PI * 0.5));
      const yCenter = yMidBase + mix1(-3.4, 2.0, f);
      const evalPt = (sgn, s) => {
        const env = Math.sin(s * Math.PI);
        const rHalf = mix1(2.2, 1.2, f) * (0.45 + 0.55 * Math.sin(f * Math.PI)) * env;
        return { x: mix1(xR, xL, s), y: yCenter + sgn * rHalf, z: z - 1.6 * env * (1 - 0.4 * f), sgn, env, s };
      };
      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalPt(1, i / (halfPts - 1)));
      for (let i = 0; i < halfPts - 1; i++) ring.push(evalPt(-1, 1 - i / (halfPts - 1)));
      for (let ic = 0; ic < loopLen; ic++) {
        const { x, y, z: zz, sgn, env, s } = ring[ic];
        const pt = mapPt(x, y, zz);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];
        const rgb = shadeHandFootSkin(pt[0], pt[1], pt[2], {
          nx: (s - 0.5) * 0.30, ny: sgn * 0.65, nz: 0.38,
          blush: 0.14 * (1 - f * 0.5), ao: 0.18 + 0.12 * env,
        });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, `pe.web${ti + 1}${suffix}`, nRows, loopLen, pos, col, null, true, true);
  }

  // ---- 4. Cinco artelhos em curva egípcia (hálux 2 falanges) + unhas 3D squoval ----
  for (let ti = 0; ti < FOOT_TOES.length; ti++) {
    const t = FOOT_TOES[ti];
    const { segs, widths, depths, nail, isBig } = t;
    const total = t.totalLen;
    const sStart = -13.0;
    const widthKeys = [[sStart, widths[0] * (isBig ? 0.90 : 0.88)], [-3.0, widths[0] * 0.97], [2.0, widths[0] * 0.99]];
    const depthKeys = [[sStart, depths[0] * (isBig ? 0.92 : 0.90)], [-3.0, depths[0] * 0.97], [2.0, depths[0] * 0.99]];
    let acc = 0;
    for (let k = 0; k < segs.length; k++) {
      const len = segs[k];
      widthKeys.push([acc + len * 0.50, mix1(widths[k], widths[k + 1], 0.5) * 0.96]);
      depthKeys.push([acc + len * 0.50, mix1(depths[k], depths[k + 1], 0.5) * 0.96]);
      if (k < segs.length - 1) {
        widthKeys.push([acc + len, widths[k + 1] * 1.005]);
        depthKeys.push([acc + len, depths[k + 1] * 1.005]);
      } else {
        widthKeys.push([total - nail.len * 0.52, widths[k + 1] * 1.01]);
        widthKeys.push([total - 2.2, widths[k + 1] * 0.84]);
        widthKeys.push([total, 0.30]);
        depthKeys.push([total - nail.len * 0.52, depths[k + 1] * 1.00]);
        depthKeys.push([total - 2.2, depths[k + 1] * 0.82]);
        depthKeys.push([total, 0.30]);
      }
      acc += len;
    }

    const nailStart = total - nail.len - nail.tipOff;
    const nailEnd = total - nail.tipOff;
    const domeLen = isBig ? 5.6 : 4.2;
    const tipBase = total - domeLen;
    const hwTipBase = interpKeys(widthKeys, tipBase)[0];
    const hdTipBase = interpKeys(depthKeys, tipBase)[0];

    const nRows = 24, halfPts = 12;
    const loopLen = halfPts * 2 - 2;
    const pos = new Float64Array(nRows * loopLen * 3);
    const col = new Float64Array(nRows * loopLen * 3);

    for (let ir = 0; ir < nRows; ir++) {
      const u = ir / (nRows - 1);
      const s = sStart + (total - 0.12 - sStart) * (1 - Math.pow(1 - u, 0.85));
      const tipDist = total - s;
      const isTipDome = tipDist < domeLen;
      const ax = sampleToeAxis(t, s);
      let hw = Math.max(0.32, interpKeys(widthKeys, s)[0]);
      let hd = Math.max(0.32, interpKeys(depthKeys, s)[0]);
      if (isTipDome) {
        const k = Math.pow(clamp(tipDist / domeLen, 0.04, 1), 0.50);
        hw = Math.max(0.28, hwTipBase * k);
        hd = Math.max(0.28, hdTipBase * k);
      }
      const j1Dist = Math.abs(s - segs[0]);
      const knuckleD = 0.45 * bell(j1Dist / 4.2) * (1 - smoothRange(nailStart - 2, nailStart + 1, s));
      const dorsalCrease = bell((j1Dist - 1.2) / 1.3) * 0.22;
      const padPuff = 0.85 * bell((s - (total - nail.len * 0.55)) / (nail.len * 0.52)) * smoothRange(0.2, 3.2, tipDist);

      const ring = [];
      for (let i = 0; i < halfPts - 1; i++) {
        const uu = 2 * (i / (halfPts - 1)) - 1;
        const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(uu), 2.25)), 0.50);
        let ly = (hd * 0.95 + knuckleD - dorsalCrease * 0.12) * arch;
        if (s > nailStart - 1.8 && s < nailEnd + 0.4) {
          const vN = (s - nailStart) / nail.len;
          const halfWAtV = nail.halfW * (0.86 + 0.14 * Math.sin(clamp(vN, 0, 1) * Math.PI * 0.85));
          const uN = Math.abs(uu * hw) / Math.max(1e-4, halfWAtV);
          const bed = smoothRange(-0.02, 0.05, vN) * (1 - smoothRange(0.95, 1.02, vN)) * (1 - smoothRange(0.90, 1.06, uN));
          const cuticleRim = bell(vN / 0.13) * (1 - smoothRange(0.88, 1.15, uN));
          const latWall = bell((uN - 1.06) / 0.16) * smoothRange(-0.05, 0.12, vN) * (1 - smoothRange(0.80, 0.96, vN));
          ly = ly - bed * 0.34 + cuticleRim * 0.22 + latWall * 0.16;
        }
        ring.push({ lx: uu * hw, ly, u: Math.abs(uu), isTop: true });
      }
      for (let i = 0; i < halfPts - 1; i++) {
        const uu = 1 - 2 * (i / (halfPts - 1));
        const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(uu), 2.20)), 0.50);
        ring.push({ lx: uu * hw, ly: -(hd * 0.96 + padPuff) * arch, u: Math.abs(uu), isTop: false });
      }

      for (let ic = 0; ic < loopLen; ic++) {
        const { lx, ly, u: uu, isTop } = ring[ic];
        const lPt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)));
        const pt = mapPt(lPt[0], lPt[1], lPt[2]);
        const idx = (ir * loopLen + ic) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];

        const isCuticle = isTop && s > nailStart - 1.4 && s < nailStart + 0.9 && Math.abs(lx) < nail.halfW * 1.08;
        const rgb = shadeHandFootSkin(pt[0], pt[1], pt[2], isTop ? {
          nx: (lx / Math.max(1, hw)) * 0.64, ny: 0.72 - 0.52 * uu, nz: 0.30,
          blush: 0.16 * bell(j1Dist / 4.4) + 0.18 * smoothRange(total - 14, total - 3, s) + (isCuticle ? 0.18 : 0),
          ao: 0.10 * smoothRange(0.72, 1.0, uu),
          crease: dorsalCrease * 0.32 * (1 - uu * 0.5),
          hi: 0.28 * bell(j1Dist / 4.2),
          sideShade: smoothRange(0.68, 1.0, uu) * 0.85,
        } : {
          nx: (lx / Math.max(1, hw)) * 0.60, ny: -0.68 + 0.50 * uu, nz: 0.22,
          sole: 0.32 * (1 - uu * 0.5),
          blush: 0.22 * smoothRange(total - 16, total - 2, s),
          ao: 0.14 * smoothRange(0.70, 1.0, uu) + 0.10 * (1 - smoothRange(-6, 8, s)),
          sideShade: smoothRange(0.68, 1.0, uu) * 0.85,
        });
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emitClosedLoft(emit, `pe.dedo${ti + 1}${suffix}`, nRows, loopLen, pos, col, null, true, true);

    // ---- 4b. Unha 3D squoval do dedo do pé ----
    const nRowsN = 9, halfPtsN = 8;
    const loopLenN = halfPtsN * 2 - 2;
    const nPos = new Float64Array(nRowsN * loopLenN * 3);
    const nCol = new Float64Array(nRowsN * loopLenN * 3);
    const nLen = Math.max(2.6, nail.len - 0.50);
    const wLast = widths[widths.length - 1];

    for (let ir = 0; ir < nRowsN; ir++) {
      const vN = ir / (nRowsN - 1);
      const sPos = nailStart + vN * nLen;
      const tipDistN = total - sPos;
      const kDome = tipDistN < domeLen ? Math.pow(clamp(tipDistN / domeLen, 0.08, 1), 0.50) : 1.0;
      const hdBase = Math.max(1.8, interpKeys(depthKeys, Math.min(sPos, tipBase))[0]);
      const hd = tipDistN < domeLen ? Math.max(1.6, hdTipBase * (0.38 + 0.62 * kDome)) : hdBase;
      const proxRound = smoothRange(0.0, 0.24, vN);
      const distCurve = Math.max(0.0, 1 - Math.pow(smoothRange(0.66, 1.0, vN), 1.85));
      const halfW = nail.halfW * (0.80 + 0.20 * proxRound) * Math.max(0.16, Math.pow(distCurve, 0.44));
      const longLift = 0.36 * Math.sin(vN * Math.PI * 0.90);
      const ax = sampleToeAxis(t, Math.min(sPos, total - 1.15));

      const ring = [];
      for (let i = 0; i < halfPtsN - 1; i++) {
        const uu = 2 * (i / (halfPtsN - 1)) - 1;
        const lx = uu * halfW;
        const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(uu), 2.25)), 0.52);
        const yBase = hd * 0.91 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lx / Math.max(1, wLast)), 2.25)), 0.5);
        const edgeTuck = 0.16 * Math.pow(Math.abs(uu), 4) + 0.12 * smoothRange(0.84, 1.0, vN);
        ring.push({ lx, ly: yBase + 0.50 + longLift * (0.45 + 0.55 * arch) - edgeTuck, u: Math.abs(uu) });
      }
      for (let i = 0; i < halfPtsN - 1; i++) {
        const uu = 1 - 2 * (i / (halfPtsN - 1));
        const lx = uu * halfW;
        const yBase = hd * 0.91 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lx / Math.max(1, wLast)), 2.25)), 0.5);
        ring.push({ lx, ly: yBase + 0.14, u: Math.abs(uu) });
      }

      for (let ic = 0; ic < loopLenN; ic++) {
        const { lx, ly, u: uu } = ring[ic];
        const lPt = vAdd(ax.p, vAdd(vScale(ax.med, lx), vScale(ax.up, ly)));
        const pt = mapPt(lPt[0], lPt[1], lPt[2]);
        const idx = (ir * loopLenN + ic) * 3;
        nPos[idx] = pt[0]; nPos[idx + 1] = pt[1]; nPos[idx + 2] = pt[2];

        const lunulaMask = (1 - smoothRange(0.10, 0.28, vN + 0.14 * uu * uu)) * (1 - smoothRange(0.55, 0.85, uu));
        const freeEdge = smoothRange(0.76, 0.92, vN - 0.04 * (1 - uu * uu));
        let nc = mix3(NAIL_PAL.bed, NAIL_PAL.cuticle, (1 - smoothRange(0.0, 0.14, vN)) * 0.42);
        nc = mix3(nc, NAIL_PAL.lunula, lunulaMask * 0.80);
        nc = mix3(nc, NAIL_PAL.tip, freeEdge * 0.80);
        nc = mix3(nc, PAL.skinDeep, smoothRange(0.86, 1.0, uu) * 0.18);
        const spec = bell((lx + halfW * 0.22) / (halfW * 0.34)) * bell((vN - 0.46) / 0.32);
        nc = mix3(nc, NAIL_PAL.shine, clamp(spec * 0.65, 0, 0.72));
        nCol[idx] = clamp(nc[0], 0, 255); nCol[idx + 1] = clamp(nc[1], 0, 255); nCol[idx + 2] = clamp(nc[2], 0, 255);
      }
    }
    emitClosedLoft(emit, `pe.dedo${ti + 1}.unha${suffix}`, nRowsN, loopLenN, nPos, nCol, null, true, true);
  }
}

export function buildExtremos(emit) {
  for (const [s, suffix] of [[-1, '.D'], [1, '.E']]) {
    buildOneHand(emit, s, suffix);
    buildOneSneaker(emit, s, suffix);
  }
}
