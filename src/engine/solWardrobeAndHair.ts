import * as THREE from 'three';
import {
  EXPERIMENT_STRIDE,
  EXPERIMENT_UNIT,
  type ExperimentArmGuide,
  type ExperimentLegGuide,
  type ExperimentRigPoseState,
  type MotionSample,
  createExperimentMotion,
  createPigmentMesh,
} from './experimentIdentityEngine';
import {
  HAIR_STYLIZED_CONTRACT,
  sampleCentripetalCurve2D,
  sampleCentripetalRailND,
} from './studioFidelityToolkit';

/**
 * Sol V2 — Stylized Wardrobe & Hair Rebuilt From Scratch (docs/17)
 *
 * Built strictly under our Studio Fidelity Toolkit (`studioFidelityToolkit.ts`):
 *  - All anatomical/garment/hair curves use Centripetal Catmull-Rom (alpha = 0.5)
 *    for zero cusp/overshoot on uneven spans.
 *  - Hair follows `HAIR_STYLIZED_CONTRACT`: fitted crown base + separated wispy feathered
 *    fringe (10 tapered spikes + long front collarbone locks) + 14 primary back/side locks
 *    + 12 sweeping outer wing-strands flaring gracefully past her arms (Sheet #1 & #2).
 *  - White cropped athletic tank top: crisp square-scoop neckline, slim straps, full bust
 *    drape, horizontal tension folds, and flat cropped hem.
 *  - High-waisted light-wash denim shorts: de-lit sky-blue denim, warm ochre topstitching,
 *    5 belt loops, silver button, J-fly, curved pockets + right coin pocket, compact crotch
 *    arch (zero hanging V-flap), and jagged frayed white-cotton fringe hem.
 */

export type SolWardrobeSlot = 'shirt' | 'shorts';
export type SolHairZone = 'cap' | 'fringe' | 'waves';
export type SolHairMode = 'full' | 'short' | 'cap' | 'off';

export interface SolWardrobePieceData {
  slot: SolWardrobeSlot;
  zone: string;
  rest: Float32Array;
  colors: Uint8Array;
  indices: number[];
}

export interface BoundSolWardrobePiece {
  slot: SolWardrobeSlot;
  zone: string;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  pose: (state: ExperimentRigPoseState, movement: MotionSample) => void;
  dispose: () => void;
}

export interface SolHairPartData {
  zone: SolHairZone;
  rest: Float32Array;
  colors: Uint8Array;
  indices: number[];
}

export interface BoundSolHair {
  pieces: Array<{ zone: SolHairZone; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }>;
  show: (mode: SolHairMode, flow: boolean) => void;
  pose: (
    state: ExperimentRigPoseState,
    movement: MotionSample,
    rig: { head: THREE.Matrix4; torsoMatrix?: THREE.Matrix4; bones?: THREE.Bone[]; skeleton?: THREE.Skeleton }
  ) => void;
  tick: (dt: number) => boolean;
  dispose: () => void;
}

const SOL_FLOOR = 1092;

const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => {
  const s = clamp(t);
  return s * s * (3 - 2 * s);
};
const ridge = (x: number): number => Math.exp(-(x * x));
const mix3 = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] => [
  Math.round(clamp(mix(a[0], b[0], t), 0, 255)),
  Math.round(clamp(mix(a[1], b[1], t), 0, 255)),
  Math.round(clamp(mix(a[2], b[2], t), 0, 255)),
];

function toMeters(xyz: number[]): Float32Array {
  return Float32Array.from(xyz, (v, i) => EXPERIMENT_UNIT * (i % 3 === 1 ? SOL_FLOOR - v : v));
}

function curve2D(points: Array<[number, number]>, t: number, closed = false): [number, number] {
  return sampleCentripetalCurve2D(points, t, closed, 0.5);
}

function sampleSection(
  table: Array<[number, Array<[number, number]>]>,
  y: number
): Array<[number, number]> {
  const n = table.length;
  if (y <= table[0][0]) return table[0][1];
  if (y >= table[n - 1][0]) return table[n - 1][1];
  let j = 1;
  while (j < n - 1 && table[j][0] < y) j++;
  const [y0] = table[j - 1];
  const [y1] = table[j];
  const k = clamp((y - y0) / Math.max(0.0001, y1 - y0));
  const flatTable = table.map(([, pts]) => pts.flatMap(([px, pz]) => [px, pz]));
  const tGlobal = (j - 1 + k) / Math.max(1, n - 1);
  const flatOut = sampleCentripetalRailND(flatTable, tGlobal, 0.5);
  const count = table[0][1].length;
  const out: Array<[number, number]> = new Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = [flatOut[2 * i], flatOut[2 * i + 1]];
  }
  return out;
}

function evalScalarCurve(keys: Array<[number, number]>, t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
  let j = 1;
  while (j < keys.length - 1 && keys[j][0] < t) j++;
  const [t0, v0] = keys[j - 1];
  const [t1, v1] = keys[j];
  return mix(v0, v1, smooth((t - t0) / Math.max(0.0001, t1 - t0)));
}

function buildPanels(
  slot: SolWardrobeSlot,
  zone: string,
  n: number,
  rows: number[],
  sides: number[],
  pointFn: (t: number, v: number, sign: number) => [number, number, number, [number, number, number]]
): SolWardrobePieceData {
  const xyz: number[] = [];
  const rgb: number[] = [];
  const indices: number[] = [];
  const welded = new Map<string, number>();

  for (const sign of sides) {
    let prior: number[] | null = null;
    for (const v of rows) {
      const curr: number[] = [];
      for (let i = 0; i <= n; i++) {
        const [x, y, z, c] = pointFn(i / n, v, sign);
        let key: string | null = null;
        if (i === 0 || i === n) {
          key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
        }
        let k = key !== null ? welded.get(key) : undefined;
        if (k === undefined) {
          k = xyz.length / 3;
          xyz.push(x, y, z);
          rgb.push(c[0], c[1], c[2]);
          if (key !== null) welded.set(key, k);
        }
        curr.push(k);
        if (prior && i > 0) {
          const a = prior[i - 1];
          const b = prior[i];
          const d = curr[i - 1];
          if (sign > 0) indices.push(a, b, k, a, k, d);
          else indices.push(a, k, b, a, d, k);
        }
      }
      prior = curr;
    }
  }

  return {
    slot,
    zone,
    rest: toMeters(xyz),
    colors: new Uint8Array(new Uint8ClampedArray(rgb).buffer),
    indices,
  };
}

// =========================================================================
// 1. SOL V2 WHITE CROPPED ATHLETIC TANK TOP (Sheets #1-#4: Square-scoop neck, slim straps, crisp folds)
// =========================================================================
const TANK_BASE: [number, number, number] = [248, 249, 252];
const TANK_HIGH: [number, number, number] = [255, 255, 255];
const TANK_SHADE: [number, number, number] = [212, 217, 226];
const TANK_FOLD: [number, number, number] = [184, 191, 204];
const TANK_TRIM: [number, number, number] = [164, 171, 184];
const TANK_INNER: [number, number, number] = [144, 150, 162];

const SOL_TANK_RAILS: Array<[number, Array<[number, number]>]> = [
  [264, [[0, 24.0], [13.0, 23.0], [26.8, 19.0], [38.0, 10.5], [44.5, -11.5], [36.0, -35.0], [24.2, -41.5], [12.5, -44.8], [0, -46.5]]],
  [286, [[0, 31.0], [19.0, 29.8], [40.5, 24.5], [63.5, 11.8], [79.5, -12.0], [62.0, -45.0], [42.0, -50.0], [21.5, -52.8], [0, -53.8]]],
  [308, [[0, 44.5], [26.5, 44.0], [54.5, 36.2], [81.5, 15.8], [94.8, -12.5], [78.5, -50.5], [52.5, -54.5], [26.5, -57.2], [0, -58.2]]],
  [336, [[0, 61.5], [30.5, 68.5], [58.0, 54.0], [79.5, 19.0], [91.5, -10.5], [76.5, -49.5], [51.0, -53.5], [25.5, -56.2], [0, -57.2]]],
  [364, [[0, 71.0], [32.5, 81.8], [58.0, 70.5], [75.0, 22.0], [82.0, -8.5], [68.0, -47.5], [45.0, -51.0], [22.8, -53.2], [0, -54.2]]],
  [388, [[0, 61.5], [29.0, 70.2], [51.5, 58.8], [66.5, 19.5], [73.0, -6.5], [59.0, -44.2], [39.2, -47.5], [19.8, -49.6], [0, -50.6]]],
  [410, [[0, 50.0], [24.8, 52.0], [44.5, 43.5], [59.0, 17.0], [66.0, -5.5], [53.0, -41.2], [35.5, -44.2], [18.0, -46.2], [0, -47.2]]],
  [424, [[0, 47.8], [23.2, 49.4], [42.0, 40.8], [56.0, 15.8], [62.5, -5.0], [50.2, -39.6], [33.5, -42.5], [17.0, -44.2], [0, -45.2]]],
];

// Square-scoop neckline matching Sheets #1 & #3 (flatter clean horizontal chest line + crisp slim straps!)
const SOL_TANK_TOP_CURVE: Array<[number, number]> = [
  [0.00, 320],
  [0.08, 319],
  [0.16, 315],
  [0.215, 302],
  [0.250, 279], // inner slim strap edge
  [0.278, 275.5], // strap crest
  [0.306, 279], // outer slim strap edge
  [0.375, 322], // sculpted front armhole
  [0.50, 362], // underarm cutout
  [0.625, 322], // back armhole
  [0.694, 279], // outer back strap
  [0.722, 275.5],
  [0.750, 279], // inner back strap
  [0.88, 300],
  [1.00, 304], // clean U-scoop back
];

function buildSolTankTop(): SolWardrobePieceData[] {
  const outerRows = Array.from({ length: 66 }, (_, i) => i / 65);
  const hemLipRows = [1.02, 1.05, 1.09];
  const allRows = [...outerRows, ...hemLipRows];

  const mainShell = buildPanels('shirt', 'Tronco', 88, allRows, [1, -1], (t, vRaw, sign) => {
    const upper = evalScalarCurve(SOL_TANK_TOP_CURVE, t);
    const lower = 421;
    const isLip = vRaw > 1;
    const lipT = isLip ? (vRaw - 1) / 0.09 : 0;
    const v = Math.min(1, vRaw);

    const yBase = mix(upper, lower, v);
    const y = isLip ? lower - lipT * 4.2 : yBase;
    const pts = sampleSection(SOL_TANK_RAILS, clamp(y, 264, 424));
    const [x0, z0] = curve2D(pts, t, false);

    const front = 1 - smooth((t - 0.36) / 0.28);
    const side = smooth(t / 0.45) * (1 - smooth((t - 0.55) / 0.45));

    // Crisp horizontal cotton tension folds across under-bust and midriff band (Sheets #1 & #2)
    const bustTensionFolds =
      !isLip && front > 0.25 && yBase > 376
        ? (ridge((yBase - (390 - 0.14 * Math.abs(x0 - 27))) / 3.5) * 0.65 +
            ridge((yBase - (403 - 0.08 * x0)) / 2.9) * 0.56 +
            ridge((yBase - (413 + 0.07 * x0)) / 2.6) * 0.46) *
          smooth((55 - x0) / 18) *
          smooth((yBase - 376) / 10)
        : 0;
    const subtleRib = !isLip ? Math.sin(t * 140) * 0.06 : 0;
    const hemWave = !isLip ? smooth((y - 406) / 14) * Math.sin(t * 18 + sign * 0.35) * 0.24 : 0;
    const uDist = yBase - upper;
    const bDist = lower - yBase;
    const topBinding = !isLip ? ridge((uDist - 1.6) / 1.35) : 0;
    const hemStitch = !isLip ? ridge((bDist - 1.6) / 1.35) : 0;
    const sideSeam = ridge((t - 0.50) * 95);

    const foldPush = (hemWave + topBinding * 0.28 + hemStitch * 0.28 + subtleRib) * (isLip ? 0 : 1);
    const lipInset = isLip ? 6.0 * lipT : 0;

    const len = Math.hypot(x0, z0) || 1;
    const xx = Math.max(0, x0 + (x0 / len) * (foldPush - lipInset));
    const zz = z0 + (z0 / len) * (foldPush - lipInset);

    if (isLip) {
      return [sign * xx, y, zz, mix3(TANK_TRIM, TANK_INNER, lipT)];
    }

    const bustLit =
      front * smooth((378 - y) / 28) * 0.42 +
      front * ridge((x0 - 26) / 30) * ridge((y - 354) / 26) * 0.48;
    const underBust =
      front * ridge((y - (388 - 0.08 * Math.abs(x0 - 29))) / 9.5) * smooth((58 - x0) / 20) * 0.58;
    const sideTurn = smooth((t - 0.34) / 0.18) * side * 0.26 + (1 - front) * 0.24;
    const trim = clamp(topBinding * 0.42 + hemStitch * 0.46 + sideSeam * 0.22);

    let col = mix3(TANK_BASE, TANK_HIGH, clamp(bustLit));
    col = mix3(col, TANK_SHADE, clamp(underBust + sideTurn));
    col = mix3(col, TANK_FOLD, clamp(bustTensionFolds * 0.62));
    col = mix3(col, TANK_TRIM, trim * 0.42);
    return [sign * xx, y, zz, col];
  });

  const capRows = Array.from({ length: 18 }, (_, i) => i / 17);
  const strapCaps = buildPanels('shirt', 'Tronco', 11, capRows, [1, -1], (u, v, sign) => {
    const tFront = mix(0.250, 0.306, u);
    const tBack = mix(0.750, 0.694, u);
    const yFront = evalScalarCurve(SOL_TANK_TOP_CURVE, tFront);
    const yBack = evalScalarCurve(SOL_TANK_TOP_CURVE, tBack);

    const [fx, fz] = curve2D(sampleSection(SOL_TANK_RAILS, yFront), tFront, false);
    const [bx, bz] = curve2D(sampleSection(SOL_TANK_RAILS, yBack), tBack, false);

    const arch = Math.sin(Math.PI * v);
    const x = mix(fx, bx, v) + arch * 1.8;
    const z = mix(fz, bz, v);
    const y = mix(yFront, yBack, v) - arch * mix(8.8, 6.4, u);

    const edgeRib = ridge(u / 0.16) * 0.42 + ridge((1 - u) / 0.16) * 0.42;
    let col = mix3(TANK_BASE, TANK_HIGH, arch * 0.38);
    col = mix3(col, TANK_SHADE, v * 0.18);
    col = mix3(col, TANK_TRIM, clamp(edgeRib) * 0.40);
    return [sign * x, y, z, col];
  });

  return [mainShell, strapCaps];
}

// =========================================================================
// 2. SOL ORIGINAL HIGH-WAISTED FRAYED LIGHT-BLUE DENIM SHORTS (Sheets #1-#4)
//    Refitted 100% to Sol's cinched waist (x=+-64.5) -> wide lush hips (x=+-107)
//    & rounded athletic glutes (backZ=-66) + fuller upper thighs!
// =========================================================================
const DENIM_BASE: [number, number, number] = [174, 200, 224];
const DENIM_WASH: [number, number, number] = [204, 224, 240];
const DENIM_SHADE: [number, number, number] = [124, 152, 182];
const DENIM_FOLD: [number, number, number] = [104, 132, 162];
const DENIM_SEAM: [number, number, number] = [80, 106, 136];
const DENIM_STITCH: [number, number, number] = [178, 138, 92];
const DENIM_FRINGE: [number, number, number] = [240, 244, 248];
const DENIM_INNER: [number, number, number] = [74, 92, 114];
const METAL_BTN: [number, number, number] = [214, 220, 228];
const METAL_BTN_RIM: [number, number, number] = [110, 120, 132];

const SOL_SHORTS_PELVIS_RAILS: Array<[number, Array<[number, number]>]> = [
  [484, [[0, 49.5], [24.0, 49.0], [46.5, 41.0], [60.5, 18.0], [69.5, -5.0], [56.5, -42.0], [32.0, -46.8], [0, -48.2]]],
  [512, [[0, 54.0], [28.0, 53.2], [54.5, 45.2], [73.5, 20.5], [85.0, -7.0], [69.5, -49.5], [39.5, -54.5], [0, -56.0]]],
  [546, [[0, 58.2], [31.5, 57.5], [62.0, 49.5], [86.0, 24.0], [99.0, -9.0], [82.0, -59.5], [47.0, -64.5], [0, -66.2]]],
  [580, [[0, 59.6], [33.5, 59.0], [66.5, 52.0], [93.5, 26.5], [107.8, -10.0], [89.5, -65.5], [51.0, -70.5], [0, -72.0]]],
  [604, [[0, 55.2], [26.0, 57.5], [63.5, 57.2], [95.0, 31.5], [111.2, -9.5], [92.5, -64.5], [47.0, -67.5], [0, -68.5]]],
  [620, [[0, 48.0], [21.5, 53.5], [61.5, 55.5], [94.5, 31.0], [110.2, -9.5], [91.0, -60.5], [40.0, -59.5], [0, -58.5]]],
];

const SOL_SHORTS_LEG_RAILS: Array<[number, Array<[number, number]>]> = [
  [580, [[0, 48.0], [26.0, 57.2], [64.0, 58.5], [93.2, 31.5], [107.8, 3.0], [107.0, -14.0], [90.5, -54.0], [60.0, -67.5], [24.0, -64.5], [0, -60.5]]],
  [598, [[1.8, 43.0], [27.0, 55.2], [63.5, 58.0], [94.5, 33.5], [109.5, 4.0], [108.8, -15.0], [92.2, -53.0], [61.0, -64.0], [25.0, -60.0], [1.8, -48.5]]],
  [616, [[3.6, 39.0], [29.0, 52.0], [62.5, 56.2], [93.8, 33.0], [109.2, 4.0], [108.4, -14.5], [91.5, -51.5], [60.8, -60.5], [27.5, -56.5], [3.6, -42.0]]],
];

function buildSolDenimShorts(): SolWardrobePieceData[] {
  const pelvisRows = Array.from({ length: 44 }, (_, i) => i / 43);
  const pelvis = buildPanels('shorts', 'Pernas', 80, pelvisRows, [1, -1], (t, v, sign) => {
    const frontDip = (1 - smooth((t - 0.25) / 0.25)) * ridge(t / 0.16) * 4.8;
    const upper = 484 + frontDip;
    // Compact neat crotch arch matching Sheet #1 (zero hanging V-flap!)
    const centerInseam = smooth((0.20 - Math.min(t, 1 - t)) / 0.20);
    const backDip = smooth((t - 0.56) / 0.44) * 14.5;
    const lower = mix(600 + backDip, 619, centerInseam);
    const y = mix(upper, lower, v);

    const pts = sampleSection(SOL_SHORTS_PELVIS_RAILS, clamp(y, 484, 620));
    const [x, z] = curve2D(pts, t, false);
    const front = smooth((z + 18) / 58);
    const back = smooth((-z - 16) / 48);
    const outer = smooth((x - 48) / 58);

    const wbMask = 1 - smooth((y - (upper + 18.0)) / 2.4);
    const wbTopSeam = ridge((y - (upper + 1.4)) / 1.3);
    const wbBotSeam = ridge((y - (upper + 18.2)) / 1.3);
    const wbOchreStitch =
      (ridge((y - (upper + 3.0)) / 1.0) + ridge((y - (upper + 16.2)) / 1.0)) * 0.72;

    // 5 authentic belt loops (2 front, 2 side-hips, 1 back center)
    const beltLoop =
      wbMask *
      (ridge((x - 30) / 2.3) * front +
        ridge((x - 67) / 2.4) * smooth(0.45 - Math.abs(t - 0.5)) +
        ridge(x / 2.5) * back +
        ridge((x - 38) / 2.3) * back);

    // Brushed metallic center button + rim + J-stitch fly seam (offset toward right hip sign = -1)
    const buttonDist = Math.hypot(x, y - (upper + 9.4));
    const buttonCore = front * (1 - smooth((buttonDist - 3.5) / 0.7));
    const buttonRim = front * ridge((buttonDist - 3.9) / 0.65);
    const flyMain =
      front *
      smooth((y - (upper + 17)) / 3) *
      (1 - smooth((y - 562) / 3)) *
      ridge((x - 0.5) / 0.9);
    const flyJCurve =
      sign < 0 && front > 0.35
        ? smooth((y - (upper + 18)) / 3) *
          (1 - smooth((y - 560) / 4)) *
          ridge((x - (9.4 - 7.2 * smooth((y - 546) / 14))) / 1.0)
        : 0;

    // Curved front scoop pockets + mini coin pocket on right hip (sign = -1, Sheet #1!)
    const fPocketY = 507 + 0.0092 * Math.max(0, 82 - x) * Math.max(0, 82 - x);
    const fPocketSeam = front * ridge((y - fPocketY) / 1.5) * smooth((x - 40) / 4) * smooth((92 - x) / 5);
    const fPocketStitch = front * ridge((y - (fPocketY + 2.2)) / 1.1) * smooth((x - 41) / 4) * smooth((91 - x) / 5);
    const coinPocket =
      sign < 0 && front > 0.3
        ? (ridge((y - 520) / 1.3) * smooth((x - 56) / 3) * smooth((79 - x) / 3) +
            ridge((x - 58) / 1.2) * smooth((y - 520) / 2) * smooth((532 - y) / 2)) *
          0.9
        : 0;

    // Back pentagonal patch pockets with ochre topstitching
    const bPocket =
      back *
      ((ridge((y - 522) / 1.5) + ridge((y - 568) / 1.5)) * smooth((x - 18) / 4) * smooth((64 - x) / 4) +
        (ridge((x - 20) / 1.35) + ridge((x - 62) / 1.35)) * smooth((y - 520) / 4) * smooth((570 - y) / 4));

    // Authentic diagonal tension whiskers radiating from fly/crotch across upper thighs (Sheet #1!)
    const whiskerFolds =
      front *
      smooth((y - 550) / 12) *
      (1 - smooth((y - 598) / 10)) *
      (ridge((y - (568 + 0.16 * x)) / 3.3) * 0.55 + ridge((y - (584 + 0.13 * x)) / 3.1) * 0.62) *
      smooth((x - 8) / 10) *
      smooth((92 - x) / 12);

    const sideSeam = ridge((t - 0.50) * 90) * 0.78;
    const easeRelief = wbMask * 1.15 + beltLoop * 0.95 + buttonCore * 1.45;
    const len = Math.hypot(x, z) || 1;
    const xx = x + (x / len) * easeRelief * (x < 6 ? 0.2 : 1);
    const zz = z + (z / len) * easeRelief;

    // Fine denim twill micro-weave
    const twill = 0.04 * Math.sin(x * 1.7 + y * 1.7);
    let col = mix3(
      DENIM_BASE,
      DENIM_WASH,
      clamp(front * 0.36 * (1 - outer * 0.38) + ridge((y - 556) / 28) * 0.16 + twill)
    );
    col = mix3(col, DENIM_SHADE, clamp((1 - front) * 0.34 + outer * 0.22 + wbMask * 0.10));
    col = mix3(col, DENIM_FOLD, clamp(whiskerFolds * 0.68));
    col = mix3(col, DENIM_SEAM, clamp(wbTopSeam * 0.65 + wbBotSeam * 0.72 + flyMain * 0.85 + fPocketSeam * 0.78 + bPocket * 0.65 + sideSeam));
    col = mix3(col, DENIM_STITCH, clamp(wbOchreStitch * 0.55 + flyJCurve * 0.72 + fPocketStitch * 0.65 + coinPocket * 0.75 + bPocket * 0.35));
    col = mix3(col, DENIM_WASH, beltLoop * 0.48);
    col = mix3(col, METAL_BTN_RIM, buttonRim * 0.85);
    col = mix3(col, METAL_BTN, buttonCore);
    return [sign * xx, y, zz, col];
  });

  const outerLegSteps = Array.from({ length: 26 }, (_, i) => i / 25);
  const cuffSteps = [1.03, 1.09, 1.18, 1.32];
  const legVSteps = [...outerLegSteps, ...cuffSteps];

  const legs = buildPanels('shorts', 'Pernas', 64, legVSteps, [1, -1], (t, sRaw, sign) => {
    const isInner = sRaw > 1;
    const innerT = isInner ? clamp((sRaw - 1) / 0.32) : 0;
    const yBase = isInner ? mix(614, 588, smooth(innerT)) : mix(582, 614, sRaw);
    const pts = sampleSection(SOL_SHORTS_LEG_RAILS, yBase);

    let cx = 0;
    let cz = 0;
    for (const [px, pz] of pts) {
      cx += px;
      cz += pz;
    }
    cx /= pts.length;
    cz /= pts.length;
    const [bx, bz] = curve2D(pts, t, true);

    // Graceful upward curve toward outer hips + rich jagged frayed white-cotton fringe (Sheets #1 & #2!)
    const sideLift = smooth((bx - 64) / 36) * Math.max(0, 1 - Math.abs(bz) / 36) * smooth((yBase - 584) / 28) * 9.0;
    const frayTooth =
      !isInner && sRaw > 0.74
        ? (1.55 * Math.sin(t * 78 + sign * 1.4) +
            1.00 * Math.cos(t * 146 - sign * 0.7) +
            0.60 * Math.sin(t * 214 + sign * 2.1)) *
          smooth((sRaw - 0.74) / 0.26)
        : 0;
    const y = yBase - sideLift * (isInner ? 0.55 : 1) + frayTooth;

    const hemFrac = smooth((yBase - 588) / 24);
    const dx = bx - cx;
    const dz = bz - cz;
    const dLen = Math.hypot(dx, dz) || 1;
    const inset = isInner ? mix(1.8, 5.4, smooth(innerT * 1.4)) : -1.1 * hemFrac;

    const x = bx - (dx / dLen) * inset;
    const z = bz - (dz / dLen) * inset;
    if (isInner) {
      return [sign * x, y, z, DENIM_INNER];
    }

    const front = smooth((z + 20) / 58);
    const outer = smooth((x - 56) / 48);
    const frayBand = smooth((sRaw - 0.75) / 0.16);
    const fraySeam = ridge((sRaw - 0.74) / 0.045) * 0.86;
    const frayThreads = frayBand * (0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * 135 + sign)));
    const sideSeam = ridge((t - 0.45) * 85) * 0.78;

    let col = mix3(DENIM_BASE, DENIM_WASH, front * 0.36 * (1 - outer * 0.36));
    col = mix3(col, DENIM_SHADE, clamp((1 - front) * 0.36 + outer * 0.22 + smooth((30 - x) / 22) * 0.24));
    col = mix3(col, DENIM_SEAM, clamp(sideSeam + fraySeam));
    col = mix3(col, DENIM_FRINGE, clamp(frayThreads));
    return [sign * x, y, z, col];
  });

  // Compact tucked crotch gusset (zero hanging V-flap between thighs!)
  const gussetRows = Array.from({ length: 14 }, (_, i) => i / 13);
  const gusset = buildPanels('shorts', 'Pernas', 18, gussetRows, [1, -1], (u, v, sign) => {
    const x = mix(0, 26, v);
    const z = mix(44, -52, u);
    const sag = Math.sin(Math.PI * u) * 2.2;
    const y = mix(621, 610, smooth(v)) + sag * (1 - v * 0.3);
    return [sign * x, y, z, DENIM_SHADE];
  });

  return [pelvis, legs, gusset];
}

export function buildSolWardrobeData(): SolWardrobePieceData[] {
  return [...buildSolTankTop(), ...buildSolDenimShorts()];
}

export function bindSolWardrobe(
  scene: THREE.Scene,
  piecesData: SolWardrobePieceData[],
  armGuide: ExperimentArmGuide,
  legGuide?: ExperimentLegGuide,
  maxLegAdduction = 0,
  faceOffsetY = 0
): BoundSolWardrobePiece[] {
  return piecesData.map((p) => {
    const out = p.rest.slice();
    const mesh = createPigmentMesh(out, p.colors, p.indices);
    mesh.name = `sol · ${p.slot} · ${p.zone}`;
    scene.add(mesh);

    const rig = createExperimentMotion(
      p.rest,
      [[p.zone, 0, p.rest.length / 3]],
      armGuide,
      legGuide,
      maxLegAdduction,
      faceOffsetY
    );

    return {
      slot: p.slot,
      zone: p.zone,
      mesh,
      pose: (state, movement) => {
        if (!mesh.visible) return;
        rig.pose(state, p.rest, out, movement);
        mesh.geometry.attributes.position.needsUpdate = true;
      },
      dispose: () => {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      },
    };
  });
}

// =========================================================================
// 3. SOL V2 LONG SWEEPING CHESTNUT HAIR (HAIR_STYLIZED_CONTRACT — docs/17 §2)
// =========================================================================
const HAIR_BASE: [number, number, number] = [94, 48, 22];
const HAIR_MID: [number, number, number] = [66, 30, 13];
const HAIR_SHADE: [number, number, number] = [36, 15, 7];
const HAIR_SHEEN: [number, number, number] = [156, 98, 56];

function evalChestnutColor(
  xSigned: number,
  y: number,
  z: number,
  strandWave: number,
  edgeDark = 0,
  extraShade = 0
): [number, number, number] {
  const ang = Math.atan2(xSigned, z);
  const fiber = 0.5 + 0.5 * Math.sin(ang * 24 + y * 0.048 + strandWave * 3.2);
  const fine = 0.5 + 0.5 * Math.cos(ang * 44 - y * 0.036 + strandWave * 5.0);
  const isBangZone = smooth((z - 36) / 14) * smooth((y - 134) / 20);
  // Crisp sunlit chestnut halo across crown & upper wave bend (Sheets #1 & #2)
  const crownHalo =
    ridge((y - 127) / 12.5) * (0.56 + 0.44 * fiber) * smooth((z + 52) / 76) * (1 - isBangZone * 0.65);
  const midSheen =
    ridge((y - 275) / 38) * (0.48 + 0.46 * fiber) * (0.34 + 0.44 * smooth((-z + 18) / 56));
  const lowerWarmth = ridge((y - 385) / 48) * (0.42 + 0.48 * fine) * 0.24;
  const napeShade = smooth((y - 216) / 76) * (0.16 + 0.28 * smooth((-z + 10) / 58));

  let c = mix3(HAIR_BASE, HAIR_MID, 0.20 + 0.30 * (1 - fiber) + 0.14 * (1 - fine));
  c = mix3(c, HAIR_SHEEN, clamp(crownHalo * 0.54 + midSheen * 0.34 + lowerWarmth));
  c = mix3(c, HAIR_SHADE, clamp(napeShade * 0.50 + edgeDark + extraShade));
  return c;
}

const CAP_PROFILE: number[][] = [
  [99.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [104.5, 0, 23.0, 7.2, 22.0, 15.2, 18.4, 20.2, 11.2, 22.8, 1.2, 18.4, -15.4, 0, -25.0],
  [114.5, 0, 42.5, 14.2, 41.4, 27.2, 35.8, 37.6, 22.6, 40.4, 2.2, 34.4, -29.5, 0, -43.2],
  [128.0, 0, 53.8, 17.5, 52.8, 34.2, 46.0, 45.8, 29.4, 49.6, 2.2, 43.8, -38.5, 0, -54.6],
  [146.0, 0, 59.5, 19.6, 58.5, 38.4, 51.8, 50.4, 32.8, 54.0, 1.2, 48.2, -45.2, 0, -61.8],
  [166.0, 0, 60.4, 20.6, 59.4, 39.4, 52.8, 51.8, 33.8, 54.2, 1.2, 49.2, -47.2, 0, -63.8],
  [186.0, 0, 58.6, 19.4, 57.6, 37.8, 51.0, 50.4, 32.2, 51.6, 2.2, 46.8, -44.8, 0, -60.2],
  [206.0, 0, 56.0, 18.2, 55.0, 35.4, 48.6, 48.0, 29.8, 49.0, 3.2, 44.0, -41.4, 0, -56.4],
  [224.0, 0, 53.0, 16.8, 51.4, 32.8, 45.0, 44.4, 27.4, 45.2, 4.2, 39.6, -36.8, 0, -49.6],
  [240.0, 0, 48.5, 14.6, 46.5, 28.4, 40.2, 40.0, 24.0, 40.2, 4.2, 34.0, -31.2, 0, -42.8],
];

const CAP_HAIRLINE: Array<[number, number]> = [
  [0.00, 155],
  [0.14, 156],
  [0.28, 160],
  [0.38, 171],
  [0.48, 182],
  [0.58, 180], // clean ear tuck (reveals sculpted ear & silver stud in side profile, Sheet #2!)
  [0.68, 200],
  [0.78, 224],
  [1.00, 238],
];

function samplePairTable(keys: Array<[number, number]>, u: number): number {
  let j = 1;
  while (j < keys.length - 1 && u > keys[j][0]) j++;
  const t = clamp((u - keys[j - 1][0]) / Math.max(0.0001, keys[j][0] - keys[j - 1][0]));
  return mix(keys[j - 1][1], keys[j][1], t);
}

function evalCapScalp(u: number, y: number): [number, number] {
  let j = 1;
  while (j < CAP_PROFILE.length - 1 && y > CAP_PROFILE[j][0]) j++;
  const t = clamp((y - CAP_PROFILE[j - 1][0]) / Math.max(0.0001, CAP_PROFILE[j][0] - CAP_PROFILE[j - 1][0]));
  const toPts = (row: number[]): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let k = 0; k < 7; k++) out.push([row[2 * k + 1], row[2 * k + 2]]);
    return out;
  };
  const [x0, z0] = curve2D(toPts(CAP_PROFILE[j - 1]), u, false);
  const [x1, z1] = curve2D(toPts(CAP_PROFILE[j]), u, false);
  return [mix(x0, x1, t), mix(z0, z1, t)];
}

function buildSolCap(): SolHairPartData {
  const xyz: number[] = [0, 99.0, 0];
  const rgb: number[] = [...evalChestnutColor(0, 99.0, 0, 0, 0, 0)];
  const indices: number[] = [];
  const n = 60;
  const m = 32;
  const center: [number[], number[]] = [[], []];

  for (const sign of [1, -1]) {
    let prev = Array<number>(n + 1).fill(0);
    for (let j = 1; j <= m; j++) {
      const row: number[] = [];
      for (let i = 0; i <= n; i++) {
        const weld = i === 0 ? center[0] : i === n ? center[1] : null;
        let id = weld?.[j];
        if (id === undefined) {
          const u = i / n;
          const v = j / m;
          const edge = samplePairTable(CAP_HAIRLINE, u);
          const y = mix(99.0, edge, v * (0.24 + 0.76 * v));
          const tuck = clamp((u - 0.60) / 0.22);
          // Only tuck the rear/nape rim inward; keep the front forehead hairline cleanly outside Rosto
          const turn = 1 - 0.26 * tuck * Math.pow(Math.max(0, (v - 0.94) / 0.06), 2);
          const [sx, sz] = evalCapScalp(u, y);
          const x = sign * sx * turn;
          const z = sz * turn;
          id = xyz.length / 3;
          xyz.push(x, y, z);
          const edgeDark = 0.20 * ridge((v - 1) / 0.09);
          const col = evalChestnutColor(x, y, z, u * 3.8, edgeDark, 0.04 * v * v);
          rgb.push(col[0], col[1], col[2]);
          if (weld) weld[j] = id;
        }
        row.push(id);
        if (i > 0) {
          const a = prev[i - 1];
          const b = prev[i];
          const c = row[i - 1];
          const d = id;
          if (sign === 1) {
            indices.push(a, c, d);
            if (j > 1) indices.push(a, d, b);
          } else {
            indices.push(a, d, c);
            if (j > 1) indices.push(a, b, d);
          }
        }
      }
      prev = row;
    }
  }

  return {
    zone: 'cap',
    rest: toMeters(xyz),
    colors: new Uint8Array(new Uint8ClampedArray(rgb).buffer),
    indices,
  };
}

function evalRibbonPath(keys: number[][], t: number): number[] {
  return sampleCentripetalRailND(keys, t, 0.5);
}

function addSculptedRibbon(
  xyz: number[],
  rgb: number[],
  indices: number[],
  keys: number[][],
  side: number,
  widthSegs: number,
  lenSegs: number,
  phase: number,
  gain = 1,
  taperTip = 0.85,
  archLift = 1.25,
  taperStart = 0.68
) {
  const start = xyz.length / 3;
  const taperSpan = Math.max(0.08, 1 - taperStart);
  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs;
    const row = evalRibbonPath(keys, t);
    const strength = 4 * t * (1 - t);
    const tipPinch = 1 - taperTip * smooth((t - taperStart) / taperSpan);
    for (let j = 0; j <= widthSegs; j++) {
      const uRaw = j / widthSegs;
      const u = 0.5 + (uRaw - 0.5) * tipPinch;
      const v = 1 - u;
      const px = v * v * row[0] + 2 * u * v * (2 * row[3] - 0.5 * (row[0] + row[6])) + u * u * row[6];
      const py = v * v * row[1] + 2 * u * v * (2 * row[4] - 0.5 * (row[1] + row[7])) + u * u * row[7];
      const pz = v * v * row[2] + 2 * u * v * (2 * row[5] - 0.5 * (row[2] + row[8])) + u * u * row[8];
      const crest = ridge((uRaw - 0.5) / 0.34);
      const sx = side * px;
      const sz = pz + crest * strength * archLift;
      xyz.push(sx, py, sz);

      const edgeShade = 0.24 * (ridge(uRaw / 0.08) + ridge((1 - uRaw) / 0.08));
      const tipShade = smooth((t - 0.74) / 0.26) * 0.14;
      const col = evalChestnutColor(sx, py, sz, phase + uRaw * 2.4, edgeShade, tipShade);
      const tone = gain * (0.95 + 0.09 * crest);
      rgb.push(
        Math.round(clamp(col[0] * tone, 0, 255)),
        Math.round(clamp(col[1] * tone, 0, 255)),
        Math.round(clamp(col[2] * tone, 0, 255))
      );

      const n = start + i * (widthSegs + 1) + j;
      if (i > 0 && j > 0) {
        if (side > 0) indices.push(n - widthSegs - 2, n - widthSegs - 1, n, n - widthSegs - 2, n, n - 1);
        else indices.push(n - widthSegs - 2, n, n - widthSegs - 1, n - widthSegs - 2, n - 1, n);
      }
    }
  }
}

/**
 * Separated Front Fringe Subgroup (HAIR_STYLIZED_CONTRACT.fringeSubgroupSeparated):
 *  - Wispy feathered anime bangs (10 crisp tapered spikes with delicate forehead & eyebrow peeks, Sheet #1!)
 *  - 2 cheek-framing temple locks tucked neatly beside ears
 *  - 2 dramatic long front collarbone locks cascading cleanly outside Sol's fuller bust down to waist!
 */
function buildSolFringeAndFrontLocks(): SolHairPartData {
  const xyz: number[] = [];
  const rgb: number[] = [];
  const indices: number[] = [];

  // 5 mirrored pairs = 10 wispy feathered bangs hovering smoothly from crown across eyebrows (y = 171..185)
  const bangSpike1: number[][] = [
    [0.0, 104, 24, 3.0, 104, 23.5, 6.0, 105, 22.5],
    [0.0, 126, 54.0, 3.3, 126, 53.4, 6.6, 127, 52.2],
    [0.0, 146, 60.4, 3.3, 146, 59.8, 6.6, 147, 58.6],
    [0.2, 168, 61.4, 3.3, 168, 60.8, 6.4, 168.5, 59.6],
    [1.0, 185.0, 59.8, 3.1, 185.5, 59.4, 5.2, 185.0, 58.6],
  ];
  const bangSpike2: number[][] = [
    [5.4, 105, 23.5, 9.4, 106.5, 22.5, 13.4, 108, 20.8],
    [6.2, 127, 53.6, 10.2, 128, 52.8, 14.2, 129.4, 51.4],
    [6.6, 147, 60.2, 10.6, 148, 59.4, 14.6, 149.2, 57.8],
    [7.2, 168.5, 60.8, 10.8, 169.2, 60.0, 14.4, 170.0, 58.4],
    [8.2, 181.5, 59.4, 10.6, 182.2, 58.8, 13.0, 181.5, 57.6],
  ];
  const bangSpike3: number[][] = [
    [12.2, 107.5, 22.0, 16.8, 109.5, 20.0, 21.4, 112, 17.5],
    [13.4, 129.2, 52.4, 18.2, 131.0, 50.8, 23.0, 133.2, 48.6],
    [14.0, 149.2, 59.0, 18.8, 150.8, 57.4, 23.6, 152.8, 55.2],
    [14.8, 169.5, 59.6, 19.4, 170.6, 58.0, 24.0, 171.8, 55.6],
    [15.8, 184.5, 58.0, 19.2, 185.4, 56.8, 22.6, 184.5, 54.8],
  ];
  const bangSpike4: number[][] = [
    [19.6, 111.5, 19.0, 25.0, 114.8, 16.0, 30.4, 118.4, 12.4],
    [21.4, 132.4, 49.8, 27.0, 135.2, 46.8, 32.6, 138.4, 43.0],
    [22.4, 151.8, 56.6, 28.0, 154.2, 53.4, 33.6, 157.2, 49.4],
    [23.4, 171.2, 56.6, 29.0, 172.8, 53.4, 34.6, 174.8, 49.2],
    [24.4, 184.0, 54.8, 28.8, 185.2, 52.0, 33.2, 184.6, 48.6],
  ];
  const bangCorner: number[][] = [
    [27.2, 116.0, 15.4, 33.0, 120.0, 11.4, 38.8, 124.4, 7.0],
    [29.8, 136.8, 45.2, 36.0, 140.4, 40.2, 42.0, 144.4, 33.8],
    [31.2, 155.2, 51.6, 37.4, 158.4, 46.2, 43.4, 162.2, 39.0],
    [32.6, 174.8, 51.4, 38.8, 177.2, 46.0, 44.8, 180.5, 38.6],
    [33.8, 192.0, 49.2, 38.8, 194.2, 44.2, 43.6, 195.2, 38.0],
  ];

  // Swept temple framing locks tucked gently beside cheeks/ears
  const templeSide: number[][] = [
    [32.5, 124, 20.5, 38.5, 128, 14.5, 44.2, 132, 7.5],
    [38.2, 158, 42.5, 44.2, 162, 34.8, 50.0, 166, 24.5],
    [40.8, 192, 40.5, 46.2, 195, 31.5, 51.2, 199, 21.5],
    [40.0, 226, 35.0, 44.4, 228, 26.2, 48.4, 230, 16.8],
    [36.0, 258, 30.5, 39.0, 260, 24.8, 41.8, 260, 18.0],
  ];

  // Dramatic long tapered front-chest locks draping cleanly OUTSIDE Sol's fuller bust (zero tank clipping!)
  const frontChestPrimary: number[][] = [
    [36.5, 136, 16, 44.0, 140, 8, 51.2, 146, -1],
    [46.0, 188, 23, 53.4, 190, 12, 59.8, 194, 2],
    [55.0, 246, 26, 62.0, 248, 16, 68.0, 250, 6],
    [71.0, 302, 40, 77.2, 304, 31, 83.2, 304, 21],
    [79.5, 362, 62, 85.5, 364, 51, 91.0, 362, 38],
    [70.0, 418, 52, 75.2, 420, 43, 80.0, 418, 32],
    [61.0, 464, 40, 64.6, 466, 34, 68.0, 464, 27],
    [55.0, 494, 33, 56.8, 496, 30, 58.6, 494, 26],
  ];

  // Inner wispy companion strand draping cleanly over outer bust slope (never dipping behind tank front!)
  const frontChestWisp: number[][] = [
    [38.0, 148, 15, 42.0, 151, 10, 45.8, 154, 4],
    [47.5, 204, 23, 51.8, 206, 17, 56.0, 208, 12],
    [59.5, 266, 31, 63.8, 268, 25, 67.6, 268, 19],
    [69.0, 328, 56, 72.8, 330, 50, 76.5, 329, 43],
    [68.5, 382, 66, 71.8, 384, 60, 74.8, 382, 53],
    [60.0, 428, 48, 62.5, 430, 44, 65.0, 428, 40],
  ];

  for (const s of [1, -1]) {
    addSculptedRibbon(xyz, rgb, indices, bangSpike1, s, 7, 20, s > 0 ? 0.5 : 1.9, 1.05, 0.90, 1.1, 0.56);
    addSculptedRibbon(xyz, rgb, indices, bangSpike2, s, 7, 20, s > 0 ? 1.3 : 2.7, 1.01, 0.90, 1.05, 0.54);
    addSculptedRibbon(xyz, rgb, indices, bangSpike3, s, 7, 20, s > 0 ? 2.1 : 3.5, 1.04, 0.90, 1.15, 0.54);
    addSculptedRibbon(xyz, rgb, indices, bangSpike4, s, 7, 20, s > 0 ? 2.9 : 4.3, 1.00, 0.88, 1.05, 0.58);
    addSculptedRibbon(xyz, rgb, indices, bangCorner, s, 7, 22, s > 0 ? 3.7 : 5.1, 1.02, 0.86, 1.1, 0.62);
    addSculptedRibbon(xyz, rgb, indices, templeSide, s, 8, 24, s > 0 ? 4.4 : 5.8, 0.99, 0.86, 1.1, 0.62);
    addSculptedRibbon(xyz, rgb, indices, frontChestPrimary, s, 11, 44, s > 0 ? 5.2 : 6.6, 1.08, 0.91, 1.35, 0.58);
    addSculptedRibbon(xyz, rgb, indices, frontChestWisp, s, 7, 32, s > 0 ? 6.1 : 7.5, 1.10, 0.92, 1.0, 0.58);
  }

  return {
    zone: 'fringe',
    rest: toMeters(xyz),
    colors: new Uint8Array(new Uint8ClampedArray(rgb).buffer),
    indices,
  };
}

// Wide sweeping wing-like chestnut hair curtain & layered back cascade (Sheets #1 & #2!)
// Measured: FRONT_HAIR outer wings reach x=+-164, SIDE_HAIR back sweeps to z=-102 at y=360..420!
const WAVES_RAILS: number[][] = [
  [104, 16, 7, 23, 0, 22, -13, 12, -22, 0, -25],
  [120, 34, 8, 44, -2, 43, -24, 25, -42, 0, -49],
  [142, 44, 5, 55, -5, 54, -31, 33, -53, 0, -62],
  [168, 46, -2, 58, -10, 58, -36, 37, -57, 0, -67],
  [192, 48, -13, 60, -18, 60, -40, 39, -61, 0, -71],
  [216, 49, -18, 62, -22, 62, -43, 40, -64, 0, -75],
  [244, 54, -17, 68, -22, 67, -47, 44, -69, 0, -80],
  [280, 66, -18, 86, -24, 78, -54, 50, -78, 0, -89],
  [326, 86, -20, 110, -27, 90, -60, 56, -86, 0, -96],
  [378, 104, -21, 130, -28, 98, -62, 60, -88, 0, -99],
  [436, 114, -19, 142, -26, 98, -58, 58, -81, 0, -92],
  [496, 106, -14, 132, -21, 86, -48, 50, -66, 0, -75],
  [530, 96, -10, 118, -17, 74, -38, 42, -52, 0, -60],
];

function evalWaveGuide(y: number): number[] {
  const n = WAVES_RAILS.length;
  if (y <= WAVES_RAILS[0][0]) return WAVES_RAILS[0];
  if (y >= WAVES_RAILS[n - 1][0]) return WAVES_RAILS[n - 1];
  let i = 0;
  while (i < n - 2 && WAVES_RAILS[i + 1][0] < y) i++;
  const y0 = WAVES_RAILS[i][0];
  const y1 = WAVES_RAILS[i + 1][0];
  const local = clamp((y - y0) / Math.max(0.0001, y1 - y0));
  return sampleCentripetalRailND(WAVES_RAILS, (i + local) / (n - 1), 0.5);
}

function evalWaveCross(row: number[], u: number): [number, number] {
  if (u < 0) return [row[1] + u * 2.2 * (row[3] - row[1]), row[2] + u * 2.2 * (row[4] - row[2])];
  if (u > 1) {
    const [x, z] = evalWaveCross(row, 2 - u);
    return [-x, z];
  }
  const ctrl: Array<[number, number]> = [
    [row[1], row[2]],
    [row[3], row[4]],
    [row[5], row[6]],
    [row[7], row[8]],
    [row[9], row[10]],
  ];
  return curve2D(ctrl, u, false);
}

/**
 * Primary Back Curtain + 14 Sculpted Tapered Locks + 12 Sweeping Outer Wing-Strands
 */
function buildSolLongCurtain(): SolHairPartData {
  const xyz: number[] = [];
  const rgb: number[] = [];
  const indices: number[] = [];

  function addLock(
    side: number,
    center: number,
    half: number,
    endY: number,
    phase: number,
    rise: number,
    isBase = false
  ) {
    const n = isBase ? 28 : 10;
    const m = isBase ? 54 : 58;
    const baseIndex = xyz.length / 3;

    for (let j = 0; j <= m; j++) {
      const v = j / m;
      const y = mix(106, endY, v);
      const row = evalWaveGuide(y);
      const root = smooth(v / 0.16);
      const taper = isBase ? 1 : 1 - 0.92 * smooth((v - 0.72) / 0.28);
      const drift = isBase ? 0 : 0.018 * Math.sin(v * 5.2 + phase);

      for (let i = 0; i <= n; i++) {
        const f = i / n;
        const w = 2 * f - 1;
        const u = isBase ? f : center + drift + half * w * taper * (0.78 + 0.22 * root);
        const [x, z] = evalWaveCross(row, u);
        const [ax, az] = evalWaveCross(row, u - 0.01);
        const [bx, bz] = evalWaveCross(row, u + 0.01);
        const len = Math.max(0.001, Math.hypot(bx - ax, bz - az));

        const crest = ridge((w + 0.05) / 0.62) + 0.16 * ridge((w - 0.55) / 0.22);
        const flute = 0.28 * Math.sin(14 * f + phase);
        const h = isBase ? -1.4 : (rise * crest + flute + 1.2) * root * (0.28 + 0.72 * taper);

        // Clean ear tuck at Sol's new ear height (y = 194, Sheet #2) + slight inward tip curl
        const earPush = smooth((0.32 - u) / 0.28) * ridge((y - 194) / 20);
        const tipCurlZ = !isBase ? smooth((v - 0.76) / 0.24) * 9.5 : 0;
        const sx = x - h * ((bz - az) / len) - earPush * 2.8;
        const sz = z + h * ((bx - ax) / len) - earPush * 6.0 + tipCurlZ;
        const sy = isBase ? y : y + smooth((v - 0.84) / 0.16) * w * taper * 2.2;

        xyz.push(side * sx, sy, sz);

        const edge = isBase ? 0 : ridge((Math.abs(w) - 1) / 0.16) * 0.24;
        const col = evalChestnutColor(
          side * sx,
          sy,
          sz,
          phase + f * 2.1,
          edge,
          isBase ? 0.24 : 0.08 * (1 - crest)
        );
        rgb.push(col[0], col[1], col[2]);

        if (i > 0 && j > 0) {
          const k = baseIndex + j * (n + 1) + i;
          if (side > 0) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
          else indices.push(k - n - 2, k, k - n - 1, k - n - 2, k - 1, k);
        }
      }
    }
  }

  // Sweeping outer wing-ribbons flaring cleanly to x = +-164 behind Sol's fuller arms (Sheet #1!)
  const wingOuterWide: number[][] = [
    [48, 178, -16, 54, 180, -20, 60, 182, -25],
    [66, 244, -18, 74, 246, -24, 82, 248, -30],
    [98, 306, -20, 108, 308, -26, 118, 310, -33],
    [132, 366, -23, 142, 368, -29, 152, 370, -36],
    [152, 422, -24, 159, 424, -29, 165, 426, -34],
    [150, 466, -22, 155, 468, -26, 159, 469, -30],
    [138, 498, -18, 141, 499, -20, 143, 500, -23],
  ];
  const wingMidSweep: number[][] = [
    [50, 186, -20, 56, 188, -25, 62, 190, -30],
    [68, 252, -22, 76, 254, -28, 84, 256, -34],
    [94, 316, -24, 104, 318, -31, 114, 320, -37],
    [122, 378, -27, 132, 380, -33, 142, 382, -40],
    [136, 438, -28, 145, 440, -33, 153, 441, -38],
    [130, 486, -25, 135, 488, -29, 140, 489, -33],
    [116, 514, -20, 119, 515, -22, 121, 516, -25],
  ];
  const wingUpperWisp: number[][] = [
    [52, 194, -18, 57, 196, -22, 62, 198, -26],
    [74, 260, -20, 80, 262, -24, 86, 264, -29],
    [108, 324, -21, 115, 326, -25, 122, 328, -30],
    [144, 382, -22, 151, 384, -26, 158, 386, -30],
    [160, 432, -21, 164, 434, -24, 167, 435, -27],
    [154, 466, -18, 156, 467, -20, 158, 468, -22],
  ];

  const primaryPerSide = Math.floor(HAIR_STYLIZED_CONTRACT.primaryClumpsRange[1] / 2) - 1; // 7 per side = 14 primary clumps!

  for (const side of [1, -1]) {
    // Solid inner depth curtain so zero background gaps ever peek through
    addLock(side, 0.5, 0.5, 498, 0, 0, true);

    // 14 primary sculpted locks (7 per side) covering outer-side to center-back
    const ends = side > 0 ? [468, 492, 512, 526, 530, 522, 508] : [474, 496, 516, 528, 524, 516, 504];
    for (let k = 0; k < primaryPerSide; k++) {
      addLock(side, 0.11 + k * 0.135, 0.125, ends[k], 1.7 * k + (side > 0 ? 0.8 : 2.9), 3.4 + 0.9 * (k % 3));
    }

    // 6 fine secondary back strands (3 per side) + 6 sweeping outer wing ribbons (3 per side) = 12 secondary strands!
    for (let k = 0; k < 3; k++) {
      addLock(side, 0.20 + k * 0.24, 0.044, 496 + (k % 2) * 18, 5.2 + k + side, 4.6);
    }
    addSculptedRibbon(xyz, rgb, indices, wingOuterWide, side, 9, 36, side > 0 ? 1.1 : 3.4, 1.03, 0.93, 1.4);
    addSculptedRibbon(xyz, rgb, indices, wingMidSweep, side, 9, 36, side > 0 ? 2.2 : 4.5, 0.98, 0.92, 1.3);
    addSculptedRibbon(xyz, rgb, indices, wingUpperWisp, side, 7, 30, side > 0 ? 3.3 : 5.6, 1.06, 0.94, 1.1);
  }

  return {
    zone: 'waves',
    rest: toMeters(xyz),
    colors: new Uint8Array(new Uint8ClampedArray(rgb).buffer),
    indices,
  };
}

export function buildSolHairData(): SolHairPartData[] {
  return [buildSolCap(), buildSolFringeAndFrontLocks(), buildSolLongCurtain()];
}

const GUIDE_STEPS = 56;

export function bindSolHair(scene: THREE.Scene, parts: SolHairPartData[]): BoundSolHair {
  const layers = parts.map((part) => {
    const out = part.rest.slice();
    const mesh = createPigmentMesh(out, part.colors, part.indices);
    mesh.name = `sol · hair · ${part.zone}`;
    scene.add(mesh);

    const fixed = part.zone === 'cap';
    const isFringe = part.zone === 'fringe';
    const guide = new Float32Array((GUIDE_STEPS + 1) * 3);
    const weights = new Float32Array(part.rest.length);

    for (let i = 0; i < part.rest.length; i += 3) {
      const y = SOL_FLOOR - part.rest[i + 1] / EXPERIMENT_UNIT;
      weights[i] = isFringe ? smooth((y - 204) / 140) * 0.56 : smooth((y - 186) / 160) * 0.82;
      weights[i + 1] = Math.min(0.999999, Math.max(0, (y - 140) / (isFringe ? 320 : 380))) * GUIDE_STEPS;
      weights[i + 2] = clamp(part.rest[i] / 0.18, -1, 1);
    }

    const deform = (
      head: THREE.Matrix4,
      torso: THREE.Matrix4,
      phase: number,
      walk: number,
      lag: number,
      lean: number
    ) => {
      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const a = head.elements;
      const b = torso.elements;

      if (fixed) {
        arr.set(part.rest);
        posAttr.applyMatrix4(head);
        posAttr.needsUpdate = true;
        return;
      }

      const scale = isFringe ? 0.54 : 1.08;
      for (let j = 0; j <= GUIDE_STEPS; j++) {
        const t = j / GUIDE_STEPS;
        const w = t * t * (2 - t) * scale;
        const rhythm = phase - 2.3 * t + (isFringe ? 1.1 : 0);
        guide[3 * j] = w * ((isFringe ? -1 : 1) * lag * 0.048 + walk * 0.015 * Math.sin(rhythm));
        guide[3 * j + 1] = w * (walk * 0.005 * (1 + Math.cos(2 * rhythm)) + Math.abs(lag) * 0.006);
        guide[3 * j + 2] = w * (walk * 0.012 * Math.cos(2 * rhythm) + lean * (isFringe ? 0.032 : -0.026));
      }

      for (let i = 0; i < part.rest.length; i += 3) {
        const x = part.rest[i];
        const y = part.rest[i + 1];
        const z = part.rest[i + 2];
        const w = weights[i];
        const tIdx = weights[i + 1];
        const k = Math.floor(tIdx);
        const u = tIdx - k;
        const amp = 1 + 0.14 * weights[i + 2];
        for (let d = 0; d < 3; d++) {
          const root = a[d] * x + a[4 + d] * y + a[8 + d] * z + a[12 + d];
          const ends = b[d] * x + b[4 + d] * y + b[8 + d] * z + b[12 + d];
          const g = k * 3 + d;
          arr[i + d] = root + w * (ends - root) + amp * (guide[g] + u * (guide[g + 3] - guide[g]));
        }
      }
      posAttr.needsUpdate = true;
    };

    return { zone: part.zone, mesh, deform };
  });

  const torso = new THREE.Matrix4();
  const head = new THREE.Matrix4();
  let moving = true;
  let target = 0;
  let angle = 0;
  let speed = 0;
  let phase = 0;
  let walk = 0;
  let lean = 0;

  const show = (mode: SolHairMode, flow: boolean) => {
    moving = flow && (mode === 'full' || mode === 'short');
    for (const l of layers) {
      l.mesh.visible =
        mode === 'full' ||
        (mode !== 'off' && l.zone === 'cap') ||
        (mode === 'short' && l.zone === 'fringe');
    }
  };

  const draw = (dynamicOnly = false) => {
    const lag = clamp(angle - target, -0.35, 0.35);
    for (const l of layers) {
      if (!l.mesh.visible || (dynamicOnly && l.zone === 'cap')) continue;
      l.deform(head, torso, phase, walk, lag, lean);
    }
  };

  const pose: BoundSolHair['pose'] = (state, m, rig) => {
    head.copy(rig.head);
    if (rig.torsoMatrix) {
      torso.copy(rig.torsoMatrix);
    } else if (rig.bones && rig.skeleton) {
      torso.multiplyMatrices(rig.bones[1].matrixWorld, rig.skeleton.boneInverses[1]);
    } else {
      torso.identity();
    }
    target = state.head;
    if (!moving) {
      angle = target;
      speed = 0;
    }
    phase = (2 * Math.PI * m.travel) / EXPERIMENT_STRIDE;
    walk = moving && m.feet.some(([z, lift, pitch]) => z || lift || pitch) ? 1 : 0;
    lean = moving ? m.lean : 0;
    draw(false);
  };

  const tick = (dt: number): boolean => {
    if (!moving || (angle === target && speed === 0)) return false;
    let remaining = Math.min(0.08, Math.max(0, dt));
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      speed += ((target - angle) * 100 - 13 * speed) * h;
      angle += speed * h;
      remaining -= h;
    }
    if (Math.abs(angle - target) < 0.0002 && Math.abs(speed) < 0.001) {
      angle = target;
      speed = 0;
    }
    draw(true);
    return true;
  };

  const dispose = () => {
    for (const l of layers) {
      scene.remove(l.mesh);
      l.mesh.geometry.dispose();
      l.mesh.material.dispose();
    }
  };

  return {
    pieces: layers.map(({ zone, mesh }) => ({ zone, mesh })),
    show,
    pose,
    tick,
    dispose,
  };
}
