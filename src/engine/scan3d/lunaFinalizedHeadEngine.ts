/**
 * Finalized 3D Anime Head Engine — Built DIRECTLY on the Real MediaPipe 478-Point Mesh
 *
 * Unlike any generic parametric egg/sphere, this engine uses the ACTUAL captured
 * MediaPipe 468/478 face vertices (`lm`) and canonical `tesselationTris`:
 *  1. Keeps the real captured front-face mesh (cheeks, brow ridge, eye openings,
 *     nose bridge/tip, philtrum, lips, jawline, chin) with gentle Taubin Z smoothing
 *     so high-frequency capture jitter disappears while preserving identity.
 *  2. Completes the bald cranium, temples, sides, occiput, and nape as a continuous
 *     manifold grown DIRECTLY from the exact 36 shared vertices of MediaPipe's OVAL_IDS
 *     boundary loop (zero detached cube-sphere, zero seam crack, zero unused mesh!).
 *  3. Attaches sculpted 3D C-pinna ears directly at the real captured side-face
 *     landmarks (`lm[234]`/`lm[454]` -> `lm[132]`/`lm[361]`) and grows a slender
 *     concave neck directly underneath the real captured jaw & occiput.
 *  4. Models Sora-style layered 3D eyes (sclera, lid shadow, radial iris, glowing
 *     lower crescent, pupil, dual catchlights, winged lashes, outer flicks, crease,
 *     brows) strictly anchored to MediaPipe's real captured eye & brow landmark loops.
 *  5. Contours & articulates the 3D mouth (recessed oral cavity, ivory upper teeth,
 *     curved rosy tongue, feathered coral-peach lips, lower highlight, sepia contour)
 *     strictly anchored to MediaPipe's real captured outer & inner lip loops.
 *
 * ZERO Three.js primitives, ZERO cube-sphere bypass, ZERO stacked 2*PI rings,
 * ZERO UV-spheres, ZERO 2D cut-out balloons, ZERO pixel-readback image cutouts.
 */

import * as THREE from 'three';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { buildLunaFullAnatomicalBody, type BodyActionMode } from './lunaAnatomicalBodyEngine';

export type { BodyActionMode };

export type FinalizedVisualStyle = 'cel' | 'wire' | 'clay';
export type IrisPresetId = 'luna-slate' | 'sora-amber' | 'emerald' | 'violet';

export interface SampledFacePalette {
  skin: [number, number, number];
  skinShadow: [number, number, number];
  blush: [number, number, number];
  lip: [number, number, number];
  brow: [number, number, number];
  irisDark: [number, number, number];
  irisMid: [number, number, number];
  irisGlow: [number, number, number];
}

export interface FinalizedHeadPose {
  blink: number;
  gazeX: number;
  gazeY: number;
  mouth: number;
  smile: number;
  brow: number;
  bodyAction?: BodyActionMode;
  timeSec?: number;
}

export const IRIS_PRESETS: Record<
  IrisPresetId,
  { label: string; dark: [number, number, number]; mid: [number, number, number]; glow: [number, number, number] }
> = {
  'luna-slate': {
    label: 'Cinza Luna',
    dark: [36, 46, 62],
    mid: [96, 120, 148],
    glow: [198, 218, 238],
  },
  'sora-amber': {
    label: 'Âmbar Sora',
    dark: [74, 39, 31],
    mid: [168, 96, 48],
    glow: [242, 186, 98],
  },
  emerald: {
    label: 'Esmeralda',
    dark: [22, 68, 52],
    mid: [58, 152, 114],
    glow: [152, 232, 188],
  },
  violet: {
    label: 'Violeta',
    dark: [56, 36, 78],
    mid: [132, 92, 178],
    glow: [212, 182, 245],
  },
};

export const DEFAULT_LUNA_PALETTE: SampledFacePalette = {
  skin: [252, 224, 202],
  skinShadow: [224, 162, 138],
  blush: [242, 162, 148],
  lip: [238, 144, 126],
  brow: [176, 134, 92],
  irisDark: IRIS_PRESETS['luna-slate'].dark,
  irisMid: IRIS_PRESETS['luna-slate'].mid,
  irisGlow: IRIS_PRESETS['luna-slate'].glow,
};

// Canonical MediaPipe FaceMesh boundary & feature landmark loops
const OVAL_IDS = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109,
] as const;

// Ordered inner -> outer for both eyes so u=0 is inner corner, u=1 is outer corner
const EYE_DEFS = [
  {
    s: -1, // viewer's left eye (character's right eye)
    upper: [133, 173, 157, 158, 159, 160, 161, 246, 33],
    lower: [133, 155, 154, 153, 145, 144, 163, 7, 33],
    brow: [107, 66, 105, 63, 70],
    irisCenter: 468,
    irisRing: [469, 470, 471, 472],
    cheekAnchor: 118,
  },
  {
    s: 1, // viewer's right eye (character's left eye)
    upper: [362, 398, 384, 385, 386, 387, 388, 466, 263],
    lower: [362, 382, 381, 380, 374, 373, 390, 249, 263],
    brow: [336, 296, 334, 293, 300],
    irisCenter: 473,
    irisRing: [474, 475, 476, 477],
    cheekAnchor: 347,
  },
] as const;

// Ordered left corner (61) -> right corner (291) (used only to pin real captured lip landmarks)
const LIP_UPPER_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291] as const;
const LIP_LOWER_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291] as const;

type Vec3 = [number, number, number];

// Reusable scratch buffers (zero GC in render/update loops)
const _out = new Float64Array(7); // x, y, z, r, g, b (0..255), skinShade (0..1)
const _m = new Float64Array(12);
const _pA: Vec3 = [0, 0, 0];
const _pB: Vec3 = [0, 0, 0];
const _pC: Vec3 = [0, 0, 0];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function bell(x: number): number {
  return Math.exp(-x * x);
}

/**
 * Evaluates a smooth polyline (Catmull-Rom) over an array of 3D control points.
 */
function samplePolyline3(pts: ReadonlyArray<Vec3>, uRaw: number, target: Vec3): Vec3 {
  const n = pts.length;
  if (n === 0) {
    target[0] = 0; target[1] = 0; target[2] = 0;
    return target;
  }
  if (n === 1) {
    target[0] = pts[0][0]; target[1] = pts[0][1]; target[2] = pts[0][2];
    return target;
  }
  const u = clamp01(uRaw) * (n - 1);
  const idx = Math.min(n - 2, Math.floor(u));
  const f = u - idx;
  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[idx + 1];
  const p3 = pts[Math.min(n - 1, idx + 2)];
  const f2 = f * f;
  const f3 = f2 * f;
  for (let c = 0; c < 3; c++) {
    target[c] =
      0.5 *
      (2 * p1[c] +
        (-p0[c] + p2[c]) * f +
        (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f2 +
        (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f3);
  }
  return target;
}

function slerpDir(a: Vec3, b: Vec3, t: number, out: Vec3): Vec3 {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  dot = clamp(dot, -1, 1);
  const theta = Math.acos(dot);
  if (theta < 1e-4) {
    out[0] = lerp(a[0], b[0], t);
    out[1] = lerp(a[1], b[1], t);
    out[2] = lerp(a[2], b[2], t);
    const len = Math.max(1e-6, Math.hypot(out[0], out[1], out[2]));
    out[0] /= len; out[1] /= len; out[2] /= len;
    return out;
  }
  const sinT = Math.sin(theta);
  const wA = Math.sin((1 - t) * theta) / sinT;
  const wB = Math.sin(t * theta) / sinT;
  out[0] = a[0] * wA + b[0] * wB;
  out[1] = a[1] * wA + b[1] * wB;
  out[2] = a[2] * wA + b[2] * wB;
  return out;
}

function buildWireEdgesFromTriangles(indices: ArrayLike<number>): Uint32Array {
  const seen = new Set<number>();
  const out: number[] = [];
  const pushEdge = (a: number, b: number) => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const key = lo * 65536 + hi;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(lo, hi);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    pushEdge(a, b); pushEdge(b, c); pushEdge(c, a);
  }
  return new Uint32Array(out);
}

/**
 * Clean 2-tone anime cel-shading GLSL shader + continuous sepia outer ink outline.
 */
function createAnimeCelMaterial(isFeature: boolean, outline = false): THREE.ShaderMaterial {
  if (outline) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uOutlineColor: { value: new THREE.Color(0x3a2219) },
        uThickness: { value: 0.0056 },
      },
      vertexShader: `
        attribute float aOutlineScale;
        varying float vOutlineScale;
        uniform float uThickness;
        void main() {
          vOutlineScale = aOutlineScale;
          vec3 n = normalize(normal);
          vec3 displaced = position + n * (uThickness * aOutlineScale);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: `
        varying float vOutlineScale;
        uniform vec3 uOutlineColor;
        void main() {
          if (vOutlineScale < 0.08) discard;
          gl_FragColor = vec4(uOutlineColor, 1.0);
        }
      `,
    });
  }

  return new THREE.ShaderMaterial({
    side: isFeature ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uLightDir: { value: new THREE.Vector3(0.32, 0.44, 0.84).normalize() },
      uClayMode: { value: 0.0 },
      uIsFeature: { value: isFeature ? 1.0 : 0.0 },
      uShadowTint: { value: new THREE.Color(0.95, 0.80, 0.76) },
      uRimColor: { value: new THREE.Color(1.0, 0.96, 0.92) },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aSkinShade;
      varying vec3 vColor;
      varying float vSkinShade;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vColor = color;
        vSkinShade = aSkinShade;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform float uClayMode;
      uniform float uIsFeature;
      uniform vec3 uShadowTint;
      uniform vec3 uRimColor;
      varying vec3 vColor;
      varying float vSkinShade;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormalV);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        float ndl = dot(N, normalize(uLightDir));

        if (uClayMode > 0.5) {
          float diff = 0.22 + 0.78 * smoothstep(-0.32, 0.92, ndl);
          float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.8) * 0.22;
          gl_FragColor = vec4(vec3(0.86, 0.84, 0.82) * diff + vec3(0.98, 0.96, 0.94) * rim, 1.0);
          return;
        }

        float band = smoothstep(-0.20, 0.16, ndl);
        float deepBand = smoothstep(-0.68, -0.24, ndl);
        vec3 lit = vColor * 1.02;
        vec3 mid = vColor * mix(vec3(0.93, 0.80, 0.77), uShadowTint, 0.60);
        vec3 deep = vColor * vec3(0.86, 0.71, 0.68);
        vec3 celCol = mix(deep, mid, deepBand);
        celCol = mix(celCol, lit, band);

        float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.6);
        float rimMask = fres * smoothstep(-0.15, 0.60, N.y + 0.35) * 0.12;
        celCol = mix(celCol, uRimColor, rimMask);

        if (uIsFeature > 0.5) {
          float soft = 0.86 + 0.14 * smoothstep(-0.55, 0.85, ndl);
          vec3 featCol = vColor * soft;
          vec3 outCol = mix(featCol, celCol, clamp(vSkinShade, 0.0, 1.0));
          gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
          return;
        }

        gl_FragColor = vec4(clamp(celCol, 0.0, 1.0), 1.0);
      }
    `,
  });
}

interface PatchSpec {
  name: string;
  start: number;
  n: number;
  m: number;
  evalPt: (u: number, v: number, pose: FinalizedHeadPose) => void;
}

export interface FinalizedHeadHandle {
  group: THREE.Group;
  updatePose: (pose: FinalizedHeadPose) => void;
  setVisualStyle: (style: FinalizedVisualStyle) => void;
  setIrisPreset: (preset: IrisPresetId) => void;
  setShowOutline: (show: boolean) => void;
  dispose: () => void;
  stats: {
    headVertices: number;
    headTriangles: number;
    featureVertices: number;
    featureTriangles: number;
    bodyVertices: number;
    bodyTriangles: number;
  };
  metrics: {
    centerX: number;
    crownTopY: number;
    chinY: number;
    headH: number;
    neckZ: number;
    floorY: number;
  };
}

/**
 * Computes signed normal-alignment check and pushes oriented triangle (a, b, c)
 * so its face normal points outward relative to `center` (or along +Z when `frontOnly`).
 */
function pushOrientedTri(
  indices: number[],
  pos: number[],
  a: number,
  b: number,
  c: number,
  cx: number,
  cy: number,
  cz: number,
  frontOnly = false
): void {
  const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
  const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
  const dx = pos[c * 3], dy = pos[c * 3 + 1], dz = pos[c * 3 + 2];
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = dx - ax, e2y = dy - ay, e2z = dz - az;
  const nx = e1y * e2z - e1z * e2y;
  const ny = e1z * e2x - e1x * e2z;
  const nz = e1x * e2y - e1y * e2x;
  if (frontOnly) {
    if (nz >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
    return;
  }
  const tx = (ax + bx + dx) / 3 - cx;
  const ty = (ay + by + dy) / 3 - cy;
  const tz = (az + bz + dz) / 3 - cz;
  if (nx * tx + ny * ty + nz * tz >= 0) {
    indices.push(a, b, c);
  } else {
    indices.push(a, c, b);
  }
}

/**
 * Builds the finalized 3D anime head directly from the captured 478 MediaPipe landmarks
 * and canonical `tesselationTris`:
 *  - Real front face = smoothed MediaPipe 468 mesh (exact identity preserved!)
 *  - Bald cranium, sides, occiput & nape = manifold strips grown directly off OVAL_IDS
 *    (shared vertex indices — zero seam, zero detached cube-sphere!)
 *  - Ears & neck anchored to actual captured landmark positions
 *  - Sora-grade layered eyes & contoured articulating mouth projected onto real loops
 */
export function buildFinalizedAnimeHead(
  lm: NormalizedLandmark[],
  aspect: number,
  tesselationTris: ReadonlyArray<number>,
  paletteInput: Partial<SampledFacePalette> = {},
  initialIrisPreset: IrisPresetId = 'luna-slate'
): FinalizedHeadHandle {
  // Guard against desaturated grayscale DoG video palette sampling
  const rgbSat = (c: [number, number, number]) => {
    const mx = Math.max(c[0], c[1], c[2]);
    const mn = Math.min(c[0], c[1], c[2]);
    return mx > 1 ? (mx - mn) / mx : 0;
  };
  const blendWarm = (
    sampled: [number, number, number] | undefined,
    fallback: [number, number, number],
    minSat: number,
    maxWeight: number
  ): [number, number, number] => {
    if (!sampled || rgbSat(sampled) < minSat) return fallback;
    return [
      lerp(fallback[0], sampled[0], maxWeight),
      lerp(fallback[1], sampled[1], maxWeight),
      lerp(fallback[2], sampled[2], maxWeight),
    ];
  };

  const palette: SampledFacePalette = {
    skin: blendWarm(paletteInput.skin, DEFAULT_LUNA_PALETTE.skin, 0.10, 0.55),
    skinShadow: blendWarm(paletteInput.skinShadow, DEFAULT_LUNA_PALETTE.skinShadow, 0.12, 0.42),
    blush: blendWarm(paletteInput.blush, DEFAULT_LUNA_PALETTE.blush, 0.16, 0.40),
    lip: blendWarm(paletteInput.lip, DEFAULT_LUNA_PALETTE.lip, 0.22, 0.38),
    brow: blendWarm(paletteInput.brow, DEFAULT_LUNA_PALETTE.brow, 0.20, 0.35),
    irisDark: IRIS_PRESETS[initialIrisPreset].dark,
    irisMid: IRIS_PRESETS[initialIrisPreset].mid,
    irisGlow: IRIS_PRESETS[initialIrisPreset].glow,
  };
  let activeIris = IRIS_PRESETS[initialIrisPreset];

  // ---------------------------------------------------------------------------
  // 1. REAL CAPTURED MEDIAPIPE 468 FACE MESH (upright-aligned, gently smoothed)
  // ---------------------------------------------------------------------------
  let minX = 1, maxX = 0, minY = 1, maxY = 0, czSum = 0;
  for (let i = 0; i < 468; i++) {
    const p = lm[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    czSum += p.z;
  }
  const cxN = (minX + maxX) * 0.5;
  const cyN = (minY + maxY) * 0.5;
  const czN = czSum / 468;
  const faceSpanY = Math.max(0.08, maxY - minY);
  // Real captured face occupies ~0.88 world units tall (full bald head+neck ~1.58)
  const scaleY = 0.88 / faceSpanY;
  const scaleX = scaleY * aspect;
  // Balanced anime profile depth (avoid exaggerated snout from monocular Z)
  const scaleZ = scaleX * 0.88;

  const rawPts: Vec3[] = Array.from({ length: Math.min(478, lm.length) }, (_, i) => {
    const p = lm[i];
    return [
      (p.x - cxN) * scaleX,
      -(p.y - cyN) * scaleY - 0.14, // sit face lower so the bald anime dome centers cleanly
      -(p.z - czN) * scaleZ + 0.24,
    ];
  });

  // Softly align monocular forward pitch using real forehead (10) -> chin (152) axis
  const rawFore = rawPts[10];
  const rawChin = rawPts[152];
  const pitchDy = rawFore[1] - rawChin[1];
  const pitchDz = rawFore[2] - rawChin[2];
  const rawPitch = Math.atan2(pitchDz, Math.max(0.1, pitchDy));
  const fixPitch = clamp(-rawPitch * 0.65, -0.24, 0.24);
  const cosP = Math.cos(fixPitch);
  const sinP = Math.sin(fixPitch);
  const pivY = (rawFore[1] + rawChin[1]) * 0.5;
  const pivZ = (rawFore[2] + rawChin[2]) * 0.5;
  for (let i = 0; i < rawPts.length; i++) {
    const dy = rawPts[i][1] - pivY;
    const dz = rawPts[i][2] - pivZ;
    rawPts[i][1] = pivY + dy * cosP - dz * sinP;
    rawPts[i][2] = pivZ + dy * sinP + dz * cosP;
  }

  // Build adjacency for real 468 face triangles (excluding iris fan vertices >= 468)
  const frontTris: number[] = [];
  const adj: Set<number>[] = Array.from({ length: 468 }, () => new Set<number>());
  for (let i = 0; i < tesselationTris.length; i += 3) {
    const a = tesselationTris[i];
    const b = tesselationTris[i + 1];
    const c = tesselationTris[i + 2];
    if (a >= 468 || b >= 468 || c >= 468) continue;
    frontTris.push(a, b, c);
    adj[a].add(b); adj[a].add(c);
    adj[b].add(a); adj[b].add(c);
    adj[c].add(a); adj[c].add(b);
  }

  // Mark boundary + feature vertices so Taubin smoothing preserves crisp captured identity
  const pinned = new Uint8Array(468);
  const isOvalSet = new Set<number>(OVAL_IDS);
  for (const id of OVAL_IDS) pinned[id] = 1;
  for (const ed of EYE_DEFS) {
    for (const id of ed.upper) pinned[id] = 1;
    for (const id of ed.lower) pinned[id] = 1;
    for (const id of ed.brow) pinned[id] = 1;
  }
  for (const id of LIP_UPPER_OUTER) pinned[id] = 1;
  for (const id of LIP_LOWER_OUTER) pinned[id] = 1;
  pinned[1] = 1;
  pinned[4] = 1;
  pinned[152] = 1;
  pinned[10] = 1;

  const pts: Vec3[] = rawPts.map((p) => [p[0], p[1], p[2]]);
  const tmp: Vec3[] = pts.map((p) => [p[0], p[1], p[2]]);
  const smoothPass = (w: number, allowPinnedZ: boolean) => {
    for (let i = 0; i < 468; i++) {
      const nb = adj[i];
      if (nb.size === 0) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) {
        sx += pts[j][0];
        sy += pts[j][1];
        sz += pts[j][2];
      }
      const inv = 1 / nb.size;
      if (!pinned[i]) {
        tmp[i][0] = pts[i][0] + (sx * inv - pts[i][0]) * (w * 0.42);
        tmp[i][1] = pts[i][1] + (sy * inv - pts[i][1]) * (w * 0.42);
        tmp[i][2] = pts[i][2] + (sz * inv - pts[i][2]) * w;
      } else if (allowPinnedZ && !isOvalSet.has(i)) {
        tmp[i][2] = pts[i][2] + (sz * inv - pts[i][2]) * (w * 0.25);
      } else {
        tmp[i][0] = pts[i][0];
        tmp[i][1] = pts[i][1];
        tmp[i][2] = pts[i][2];
      }
    }
    for (let i = 0; i < 468; i++) {
      pts[i][0] = tmp[i][0];
      pts[i][1] = tmp[i][1];
      pts[i][2] = tmp[i][2];
    }
  };
  // Gentle 2-cycle Taubin smoothing removes monocular cheek/mouth jitter with zero shrinkage
  smoothPass(0.48, true);
  smoothPass(-0.44, false);
  smoothPass(0.44, true);
  smoothPass(-0.40, false);

  // Snapshot un-carved face landmarks so outer eyelid seams match the exact captured cheek/brow contour
  const origPts: Vec3[] = pts.map((p) => [p[0], p[1], p[2]]);

  // Measure real captured anatomical landmarks in world space
  const foreTop = origPts[10];
  const chinPt = origPts[152];
  const leftCheek = origPts[234];
  const rightCheek = origPts[454];
  const noseTip = origPts[1];
  const noseBridge = origPts[6];

  const faceTopY = foreTop[1];
  const faceBotY = chinPt[1];
  const faceH = Math.max(0.4, faceTopY - faceBotY);
  const faceHW = Math.max(0.22, (Math.abs(rightCheek[0]) + Math.abs(leftCheek[0])) * 0.5);
  const cheekCenterZ = (leftCheek[2] + rightCheek[2]) * 0.5;
  const faceCenterX = (leftCheek[0] + rightCheek[0]) * 0.5;
  const faceCenterY = (faceTopY + faceBotY) * 0.5;

  // True anatomical cranium proportions matched to real human skull & Luna 360° turnarounds:
  // eyes sit near the vertical midpoint (chin->eyes ≈ eyes->crown), ear sits near horizontal midpoint!
  const crownTopY = faceTopY + faceH * 0.41;
  const skullCenterY = faceCenterY + faceH * 0.135;
  const skullRX = faceHW * 1.16;
  const skullRYUp = crownTopY - skullCenterY;
  const skullRYDown = skullCenterY - (faceBotY - faceH * 0.01);
  const skullCenterZ = cheekCenterZ - faceHW * 0.20;
  const skullRZ = faceHW * 1.18;
  const backApexY = skullCenterY + faceH * 0.07;
  const backApexZ = skullCenterZ - skullRZ;
  const headVolCenterZ = skullCenterZ;

  // Build lookup helper for real eye centers (from origPts)
  const eyeCenters: Vec3[] = EYE_DEFS.map((ed) => {
    if (ed.irisCenter < origPts.length) {
      return [origPts[ed.irisCenter][0], origPts[ed.irisCenter][1], origPts[ed.irisCenter][2]];
    }
    const a = origPts[ed.upper[0]];
    const b = origPts[ed.upper[ed.upper.length - 1]];
    return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
  });

  // Open & sculpt gentle anatomical orbital sockets in pts so headGeo's eye rim aligns
  // directly with the Sora eye silhouette (zero folded cheek triangles, zero jagged ring seam!)
  const eyeRimSet = new Set<number>();
  const protectedOrbitSet = new Set<number>(OVAL_IDS);
  for (const id of LIP_UPPER_OUTER) protectedOrbitSet.add(id);
  for (const id of LIP_LOWER_OUTER) protectedOrbitSet.add(id);
  protectedOrbitSet.add(1);
  protectedOrbitSet.add(4);
  for (const ed of EYE_DEFS) {
    for (const id of ed.upper) eyeRimSet.add(id);
    for (const id of ed.lower) eyeRimSet.add(id);
    for (const id of ed.brow) protectedOrbitSet.add(id);
  }

  const evalOrbSora = (keys: ReadonlyArray<number>, tRaw: number): number => {
    const n = keys.length;
    const p = clamp01(tRaw) * (n - 1);
    const i = Math.min(Math.floor(p), n - 2);
    const f = p - i;
    const a = keys[i > 0 ? i - 1 : 0];
    const b = keys[i];
    const c = keys[i + 1];
    const d = keys[i + 2 < n ? i + 2 : n - 1];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
  const ORB_TOP_REL = [0, 0.125, 0.210, 0.258, 0.285, 0.296, 0.282, 0.205, 0.078];
  const ORB_BOT_REL = [0, -0.175, -0.255, -0.305, -0.325, -0.320, -0.302, -0.218, 0.078];

  const orbitSmoothSet = new Set<number>();

  for (let eIdx = 0; eIdx < 2; eIdx++) {
    const ed = EYE_DEFS[eIdx];
    const pIn = origPts[ed.upper[0]];
    const pOut = origPts[ed.upper[ed.upper.length - 1]];
    const dxSpan = Math.abs(pOut[0] - pIn[0]) > 1e-4 ? pOut[0] - pIn[0] : (ed.s * 0.1);
    const eyeW = Math.max(0.08, Math.hypot(pOut[0] - pIn[0], pOut[1] - pIn[1]));
    const eyeMidX = (pIn[0] + pOut[0]) * 0.5;
    const eyeMidY = (pIn[1] + pOut[1]) * 0.5 - eyeW * 0.02;

    const rimZAt = (u: number) => lerp(pIn[2], pOut[2], u) + Math.sin(Math.PI * u) * eyeW * 0.055;

    // Fit upper & lower MediaPipe eye-rim vertices straight onto the Sora almond contour
    for (let k = 1; k < ed.upper.length - 1; k++) {
      const uid = ed.upper[k];
      const u = clamp01((origPts[uid][0] - pIn[0]) / dxSpan);
      const arch = Math.sin(Math.PI * u);
      pts[uid][1] = pIn[1] + (evalOrbSora(ORB_TOP_REL, u) + 0.014 * arch) * eyeW;
      pts[uid][2] = rimZAt(u) - 0.006 * arch;
    }
    for (let k = 1; k < ed.lower.length - 1; k++) {
      const lid = ed.lower[k];
      const u = clamp01((origPts[lid][0] - pIn[0]) / dxSpan);
      const arch = Math.sin(Math.PI * u);
      pts[lid][1] = pIn[1] + (evalOrbSora(ORB_BOT_REL, u) - 0.014 * arch) * eyeW;
      pts[lid][2] = rimZAt(u) - 0.006 * arch;
    }

    // Collect 1-ring & 2-ring neighborhood around this eye socket to relax cleanly without folds
    const ring1 = new Set<number>();
    const localOrbit = new Set<number>();
    for (const id of [...ed.upper, ...ed.lower]) {
      for (const n1 of adj[id]) {
        ring1.add(n1);
        for (const n2 of adj[n1]) ring1.add(n2);
      }
    }
    for (const v of ring1) {
      if (eyeRimSet.has(v) || protectedOrbitSet.has(v)) continue;
      if (Math.abs(origPts[v][0] - faceCenterX) < faceHW * 0.14) continue;
      localOrbit.add(v);
      orbitSmoothSet.add(v);
    }

    // Push any 1-ring/2-ring vertex that would cross inside the taller Sora aperture outward cleanly
    for (const v of localOrbit) {
      const uRaw = (pts[v][0] - pIn[0]) / dxSpan;
      if (uRaw >= -0.15 && uRaw <= 1.15) {
        const u = clamp01(uRaw);
        const topLim = pIn[1] + (evalOrbSora(ORB_TOP_REL, u) + 0.042) * eyeW;
        const botLim = pIn[1] + (evalOrbSora(ORB_BOT_REL, u) - 0.042) * eyeW;
        if (origPts[v][1] >= eyeMidY) {
          if (pts[v][1] < topLim) pts[v][1] = topLim;
        } else {
          if (pts[v][1] > botLim) pts[v][1] = botLim;
        }
      }
    }

    // Gentle anatomical orbital hollow (never a sharp step or crater)
    const rx = eyeW * 0.64;
    const ry = eyeW * 0.54;
    for (let i = 0; i < 468; i++) {
      if (eyeRimSet.has(i) || protectedOrbitSet.has(i)) continue;
      if (Math.abs(origPts[i][0] - faceCenterX) < faceHW * 0.14) continue;
      const ux = (origPts[i][0] - eyeMidX) / rx;
      const uy = (origPts[i][1] - eyeMidY) / ry;
      const r2 = ux * ux + uy * uy;
      if (r2 >= 1.0) continue;
      const w = smooth01((1.0 - r2) / 0.85);
      pts[i][2] -= w * 0.014;
    }
  }

  // Relax unlocked 1-ring/2-ring orbital skin vertices so brow->lid and lid->cheek flow seamlessly
  for (let pass = 0; pass < 4; pass++) {
    for (const v of orbitSmoothSet) {
      const nb = adj[v];
      if (nb.size === 0) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) {
        sx += pts[j][0];
        sy += pts[j][1];
        sz += pts[j][2];
      }
      const inv = 1 / nb.size;
      pts[v][0] = lerp(pts[v][0], sx * inv, 0.25);
      pts[v][1] = lerp(pts[v][1], sy * inv, 0.25);
      pts[v][2] = lerp(pts[v][2], sz * inv, 0.45);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. UNIFIED WATERTIGHT SHELL = REAL 468 FACE + CONTINUOUS OVAL_IDS SKULL!
  // ---------------------------------------------------------------------------
  const positions: number[] = [];
  const colors: number[] = [];
  const outlineScale: number[] = [];
  const indices: number[] = [];

  const paintSkinColor = (x: number, y: number, z: number, nzApprox: number): [number, number, number] => {
    const [sr, sg, sb] = palette.skin;
    const [hr, hg, hb] = palette.skinShadow;
    const [br, bg, bb] = palette.blush;

    // Soft rosy blush anchored directly to MediaPipe's REAL cheek landmarks (118, 347)!
    const cheekL = pts[118];
    const cheekR = pts[347];
    const blushL = bell((x - cheekL[0]) / (faceHW * 0.32)) * bell((y - cheekL[1]) / (faceH * 0.14));
    const blushR = bell((x - cheekR[0]) / (faceHW * 0.32)) * bell((y - cheekR[1]) / (faceH * 0.14));
    const noseGlow = bell((x - noseTip[0]) / (faceHW * 0.11)) * bell((y - noseTip[1]) / (faceH * 0.08)) * 0.18;
    const blushAmt = Math.min(0.36, (blushL + blushR) * 0.22 * smooth01((nzApprox + 0.1) / 0.5) + noseGlow * smooth01(nzApprox));

    // Delicate vertical shadow right beside the real captured nose bridge -> tip!
    const bridgeT = clamp01((y - noseTip[1]) / Math.max(0.04, noseBridge[1] - noseTip[1]));
    const noseLineX = lerp(noseTip[0], noseBridge[0], bridgeT) + faceHW * 0.042;
    const noseBridgeSh =
      bell((x - noseLineX) / (faceHW * 0.036)) *
      smooth01(bridgeT / 0.22) *
      (1 - smooth01((bridgeT - 0.78) / 0.22)) *
      smooth01((nzApprox - 0.45) / 0.45) *
      0.24;
    const subNasalSh =
      bell((x - noseTip[0]) / (faceHW * 0.075)) *
      bell((y - (noseTip[1] - faceH * 0.030)) / (faceH * 0.022)) *
      smooth01(nzApprox) *
      0.22;
    // Soft jaw underside + smooth rear occiput depth gradient (no horizontal step band)
    const underJawSh =
      (1 - smooth01((y - (faceBotY - faceH * 0.02)) / (faceH * 0.24))) *
      smooth01((-nzApprox + 0.05) / 0.75) *
      0.16;
    const occiputSh =
      smooth01((-nzApprox - 0.30) / 0.65) *
      (0.05 + 0.09 * (1 - smooth01((y - faceBotY) / (faceH * 0.65))));
    const shAmt = clamp01(noseBridgeSh + subNasalSh + underJawSh + occiputSh);

    // Upper-right bald dome highlight matching Luna studio turnarounds
    const hiX = faceCenterX + faceHW * 0.34;
    const hiY = lerp(faceTopY, crownTopY, 0.56);
    const hiSpot =
      bell((x - hiX) / (faceHW * 0.28)) *
      bell((y - hiY) / (faceH * 0.22)) *
      smooth01((nzApprox + 0.15) / 0.6) *
      0.24;

    let r = lerp(sr, br, blushAmt);
    let g = lerp(sg, bg, blushAmt);
    let b = lerp(sb, bb, blushAmt);
    r = lerp(r, hr, shAmt) + hiSpot * 30;
    g = lerp(g, hg, shAmt) + hiSpot * 28;
    b = lerp(b, hb, shAmt) + hiSpot * 24;
    return [r, g, b];
  };

  // Push vertices 0..467 directly from the REAL captured MediaPipe face mesh!
  for (let i = 0; i < 468; i++) {
    const p = pts[i];
    positions.push(p[0], p[1], p[2]);
    const dx = p[0] - faceCenterX;
    const dz = p[2] - headVolCenterZ;
    const len = Math.max(1e-5, Math.hypot(dx, p[1] - faceCenterY, dz));
    const [r, g, b] = paintSkinColor(p[0], p[1], p[2], dz / len);
    colors.push(clamp255(r) / 255, clamp255(g) / 255, clamp255(b) / 255);
    outlineScale.push(isOvalSet.has(i) ? 0.92 : 0.0);
  }

  // Push REAL captured MediaPipe face triangles oriented outward:
  // center face (eyes/nose/lips) uses +Z check; curled outer cheek bands use radial outward
  // normal from skull center so steeply wrapped side-cheek triangles NEVER flip inside-out!
  for (let i = 0; i < frontTris.length; i += 3) {
    const a = frontTris[i], b = frontTris[i + 1], c = frontTris[i + 2];
    const cx = (positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3;
    const isOuterCheek = Math.abs(cx - faceCenterX) > faceHW * 0.56;
    pushOrientedTri(
      indices,
      positions,
      a,
      b,
      c,
      faceCenterX,
      skullCenterY,
      skullCenterZ,
      !isOuterCheek
    );
  }

  // Determine exact winding sign of OVAL_IDS in XY so EVERY continuation strip
  // and apex triangle is 100% outward-facing (ZERO black flipped cheek bands or apex hole!).
  const OVAL_N = OVAL_IDS.length; // 36
  let ovalSignedArea = 0;
  for (let k = 0; k < OVAL_N; k++) {
    const a = pts[OVAL_IDS[k]];
    const b = pts[OVAL_IDS[(k + 1) % OVAL_N]];
    ovalSignedArea += (a[0] - faceCenterX) * (b[1] - faceCenterY) - (b[0] - faceCenterX) * (a[1] - faceCenterY);
  }
  const ovalIsCW = ovalSignedArea < 0;

  // Map every REAL captured OVAL_IDS vertex onto the unit direction sphere centered at
  // (faceCenterX, skullCenterY, skullCenterZ), then subdivide cleanly 36 -> 72 around the
  // cranial vault (100% manifold, zero T-junctions) for a butter-smooth anatomical silhouette!
  const ovalSphDirs: Vec3[] = [];
  const ovalRadii: number[] = [];
  const ovalElevs: number[] = [];
  for (let k = 0; k < OVAL_N; k++) {
    const p0 = pts[OVAL_IDS[k]];
    const ux = (p0[0] - faceCenterX) / skullRX;
    const ry = p0[1] >= skullCenterY ? skullRYUp : skullRYDown;
    const uy = (p0[1] - skullCenterY) / ry;
    const uz = (p0[2] - skullCenterZ) / skullRZ;
    const r0 = Math.max(1e-4, Math.hypot(ux, uy, uz));
    ovalRadii.push(r0);
    ovalSphDirs.push([ux / r0, uy / r0, uz / r0]);
    ovalElevs.push(clamp01((p0[1] - faceBotY) / Math.max(0.05, faceTopY - faceBotY)));
  }

  const poleLen = Math.hypot(0.0, 0.06, -0.9982);
  const rearPoleDir: Vec3 = [0, 0.06 / poleLen, -0.9982 / poleLen];
  const _dir: Vec3 = [0, 0, -1];

  // Smooth cyclic midpoint interpolation (Catmull-Rom) so the 72-segment cranial rings have
  // zero polygonal faceting in Frente / Perfil / Costas silhouettes
  const DOME_N = OVAL_N * 2; // 72
  const domeSphDirs: Vec3[] = [];
  const domeRadii: number[] = [];
  const domeElevs: number[] = [];
  const evalCyclic = (arr: number[], k: number) => {
    const a = arr[(k - 1 + OVAL_N) % OVAL_N];
    const b = arr[k];
    const c = arr[(k + 1) % OVAL_N];
    const d = arr[(k + 2) % OVAL_N];
    return 0.5625 * (b + c) - 0.0625 * (a + d);
  };
  for (let k = 0; k < OVAL_N; k++) {
    domeSphDirs.push(ovalSphDirs[k]);
    domeRadii.push(ovalRadii[k]);
    domeElevs.push(ovalElevs[k]);

    const d0 = ovalSphDirs[(k - 1 + OVAL_N) % OVAL_N];
    const d1 = ovalSphDirs[k];
    const d2 = ovalSphDirs[(k + 1) % OVAL_N];
    const d3 = ovalSphDirs[(k + 2) % OVAL_N];
    const mx = 0.5625 * (d1[0] + d2[0]) - 0.0625 * (d0[0] + d3[0]);
    const my = 0.5625 * (d1[1] + d2[1]) - 0.0625 * (d0[1] + d3[1]);
    const mz = 0.5625 * (d1[2] + d2[2]) - 0.0625 * (d0[2] + d3[2]);
    const mLen = Math.max(1e-5, Math.hypot(mx, my, mz));
    domeSphDirs.push([mx / mLen, my / mLen, mz / mLen]);
    domeRadii.push(evalCyclic(ovalRadii, k));
    domeElevs.push(evalCyclic(ovalElevs, k));
  }

  const RING_STEPS = 24;
  const ring0Ids = OVAL_IDS.map((id) => id); // EXACT shared 36 MediaPipe OVAL_IDS!
  const domeRings: number[][] = [];
  const rearApexCenter: Vec3 = [
    faceCenterX,
    backApexY,
    backApexZ,
  ];

  for (let s = 1; s < RING_STEPS; s++) {
    const t = s / RING_STEPS;
    const ring: number[] = [];
    const rBlend = smooth01(t / 0.34);
    const symBlend = smooth01(t / 0.38);

    for (let m = 0; m < DOME_N; m++) {
      const d0 = domeSphDirs[m];
      const r0 = domeRadii[m];
      slerpDir(d0, rearPoleDir, t, _dir);

      const elev = domeElevs[m];
      const archEnv = Math.sin(Math.PI * t);

      // Gentle frontal bone arc from brow into crown (no boxy/steep forehead corner!)
      const frontalEnv =
        smooth01((_dir[1] - 0.16) / 0.52) *
        smooth01((_dir[2] + 0.12) / 0.68) *
        Math.sin(Math.PI * clamp01(t / 0.52));
      // Broad parietal bosses above temples/ears so cranium rounds out smoothly
      const parietalEnv =
        smooth01(_dir[1] / 0.45) *
        smooth01((Math.abs(_dir[0]) - 0.18) / 0.55) *
        archEnv;
      // Smooth continuous occipital vault curving gently into the nape (zero sharp elbow bump!)
      const crownSoft = 1 - 0.025 * smooth01((_dir[1] - 0.74) / 0.26);
      const occiputFull =
        bell((_dir[1] - 0.10) / 0.55) *
        smooth01((-_dir[2] - 0.25) / 0.65) *
        0.018;
      const napeInward =
        1 -
        0.12 *
          smooth01((-_dir[1] - 0.06) / 0.62) *
          smooth01((-_dir[2] - 0.10) / 0.65);

      const rad =
        lerp(r0, 1.0, rBlend) *
        (1 + 0.072 * parietalEnv + occiputFull) *
        crownSoft *
        napeInward;

      const ry = _dir[1] >= 0 ? skullRYUp : skullRYDown;
      const fx = faceCenterX + _dir[0] * skullRX * rad * (1 + 0.02 * (elev - 0.5) * archEnv);
      const fy = skullCenterY + _dir[1] * ry * rad + faceH * 0.024 * frontalEnv;
      const fz = skullCenterZ + _dir[2] * skullRZ * rad + faceHW * 0.045 * frontalEnv;

      // Blend horizontal & top crown slightly toward mirror-symmetric skull silhouette as dome wraps back
      const symTargetY = skullCenterY + _dir[1] * ry * (1 + 0.072 * parietalEnv) * crownSoft * napeInward;
      const symY = lerp(fy, symTargetY, symBlend * smooth01(_dir[1] / 0.35) * 0.55);

      const [r, g, b] = paintSkinColor(fx, symY, fz, _dir[2]);
      const idx = positions.length / 3;
      positions.push(fx, symY, fz);
      colors.push(clamp255(r) / 255, clamp255(g) / 255, clamp255(b) / 255);
      outlineScale.push(1.0);
      ring.push(idx);
    }
    domeRings.push(ring);
  }

  // Final rear apex vertex sealing the unified skull manifold watertight!
  const apexIdx = positions.length / 3;
  positions.push(rearApexCenter[0], backApexY, backApexZ);
  const [ar, ag, ab] = paintSkinColor(rearApexCenter[0], backApexY, backApexZ, -1);
  colors.push(clamp255(ar) / 255, clamp255(ag) / 255, clamp255(ab) / 255);
  outlineScale.push(1.0);

  // Manifold transition strip: 36-vertex real OVAL_IDS -> 72-vertex smooth cranial vault (3 tris/edge, zero T-junctions!)
  const firstDome = domeRings[0];
  for (let k = 0; k < OVAL_N; k++) {
    const kNext = (k + 1) % OVAL_N;
    const m0 = (k * 2) % DOME_N;
    const m1 = (k * 2 + 1) % DOME_N;
    const m2 = (k * 2 + 2) % DOME_N;
    pushOrientedTri(indices, positions, ring0Ids[k], ring0Ids[kNext], firstDome[m1], faceCenterX, skullCenterY, skullCenterZ);
    pushOrientedTri(indices, positions, ring0Ids[k], firstDome[m1], firstDome[m0], faceCenterX, skullCenterY, skullCenterZ);
    pushOrientedTri(indices, positions, ring0Ids[kNext], firstDome[m2], firstDome[m1], faceCenterX, skullCenterY, skullCenterZ);
  }

  // Stitch consecutive 72-vertex cranial bands + apex fan with outward winding!
  for (let s = 0; s < domeRings.length - 1; s++) {
    const rA = domeRings[s];
    const rB = domeRings[s + 1];
    for (let m = 0; m < DOME_N; m++) {
      const mNext = (m + 1) % DOME_N;
      if (ovalIsCW) {
        indices.push(rA[m], rA[mNext], rB[mNext]);
        indices.push(rA[m], rB[mNext], rB[m]);
      } else {
        indices.push(rA[m], rB[mNext], rA[mNext]);
        indices.push(rA[m], rB[m], rB[mNext]);
      }
    }
  }
  const lastRing = domeRings[domeRings.length - 1];
  for (let m = 0; m < DOME_N; m++) {
    const mNext = (m + 1) % DOME_N;
    if (ovalIsCW) {
      indices.push(lastRing[m], lastRing[mNext], apexIdx);
    } else {
      indices.push(lastRing[m], apexIdx, lastRing[mNext]);
    }
  }

  // Taubin-smooth generated rear continuation loops + gentle C1 hairline blending across top forehead OVAL_IDS
  const rearStart = 468;
  const totalHeadVerts = positions.length / 3;
  const foreheadSeamIds = [10, 338, 297, 332, 109, 67, 103];
  const foreheadSeamSet = new Set<number>(foreheadSeamIds);
  const rearAdj: Set<number>[] = Array.from({ length: totalHeadVerts - rearStart }, () => new Set<number>());
  const seamAdj: Map<number, Set<number>> = new Map(foreheadSeamIds.map((id) => [id, new Set<number>()]));
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]];
    for (let u = 0; u < 3; u++) {
      const a = tri[u];
      if (a >= rearStart) {
        const set = rearAdj[a - rearStart];
        for (let v = 0; v < 3; v++) if (v !== u) set.add(tri[v]);
      } else if (foreheadSeamSet.has(a)) {
        const set = seamAdj.get(a)!;
        for (let v = 0; v < 3; v++) if (v !== u) set.add(tri[v]);
      }
    }
  }
  const smoothRear = (w: number, blendSeam = false) => {
    const copy = positions.slice(rearStart * 3);
    for (let v = rearStart; v < totalHeadVerts; v++) {
      const nb = rearAdj[v - rearStart];
      if (nb.size === 0) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) {
        sx += positions[j * 3];
        sy += positions[j * 3 + 1];
        sz += positions[j * 3 + 2];
      }
      const inv = 1 / nb.size;
      const base = (v - rearStart) * 3;
      copy[base] = positions[v * 3] + (sx * inv - positions[v * 3]) * w;
      copy[base + 1] = positions[v * 3 + 1] + (sy * inv - positions[v * 3 + 1]) * w;
      copy[base + 2] = positions[v * 3 + 2] + (sz * inv - positions[v * 3 + 2]) * w;
    }
    if (blendSeam) {
      for (const sid of foreheadSeamIds) {
        const nb = seamAdj.get(sid)!;
        if (nb.size === 0) continue;
        let sy = 0, sz = 0;
        for (const j of nb) {
          sy += positions[j * 3 + 1];
          sz += positions[j * 3 + 2];
        }
        const inv = 1 / nb.size;
        positions[sid * 3 + 1] += (sy * inv - positions[sid * 3 + 1]) * 0.28;
        positions[sid * 3 + 2] += (sz * inv - positions[sid * 3 + 2]) * 0.42;
      }
    }
    for (let i = 0; i < copy.length; i++) {
      positions[rearStart * 3 + i] = copy[i];
    }
  };
  for (let pass = 0; pass < 10; pass++) {
    smoothRear(0.50, pass < 3);
    smoothRear(-0.45, false);
  }
  // Re-evaluate vertex colors on smoothed rear dome so shading flows seamlessly without seams
  for (let v = rearStart; v < totalHeadVerts; v++) {
    const x = positions[v * 3];
    const y = positions[v * 3 + 1];
    const z = positions[v * 3 + 2];
    const dx = x - faceCenterX;
    const dy = y - skullCenterY;
    const dz = z - skullCenterZ;
    const len = Math.max(1e-5, Math.hypot(dx, dy, dz));
    const [r, g, b] = paintSkinColor(x, y, z, dz / len);
    colors[v * 3] = clamp255(r) / 255;
    colors[v * 3 + 1] = clamp255(g) / 255;
    colors[v * 3 + 2] = clamp255(b) / 255;
  }

  // ---------------------------------------------------------------------------
  // 2B. SCULPTED ORBITAL POCKET BEVEL AROUND REAL MEDIAPIPE EYE OPENINGS
  //     MediaPipe `frontTris` (<468) leaves real open eye sockets bounded by upper+lower loops.
  //     We extrude a narrow skin-tinted inner eyelid cuff inward (-Z) from the exact captured
  //     eye rim vertices so the recessed concave 3D eye sits INSIDE the socket with ZERO gap!
  // ---------------------------------------------------------------------------
  const eyeLoopOrdered = [
    // Character's right eye (viewer's left, s = -1), counter-clockwise viewed from +Z
    [133, 155, 154, 153, 145, 144, 163, 7, 33, 246, 161, 160, 159, 158, 157, 173],
    // Character's left eye (viewer's right, s = +1), counter-clockwise viewed from +Z
    [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382],
  ] as const;

  for (let eIdx = 0; eIdx < 2; eIdx++) {
    const loop = eyeLoopOrdered[eIdx];
    const ec = eyeCenters[eIdx];
    const innerRing: number[] = [];

    // Tuck inner orbital cuff cleanly behind the concave eye so zero void shows from oblique angles
    for (let k = 0; k < loop.length; k++) {
      const vid = loop[k];
      const p = pts[vid];
      const rx = lerp(p[0], ec[0], 0.14);
      const ry = lerp(p[1], ec[1], 0.12);
      const rz = p[2] - 0.036;
      const [sr, sg, sb] = palette.skin;
      const [hr, hg, hb] = palette.skinShadow;
      const rIdx = positions.length / 3;
      positions.push(rx, ry, rz);
      colors.push(
        clamp255(lerp(sr, hr, 0.22)) / 255,
        clamp255(lerp(sg, hg, 0.22)) / 255,
        clamp255(lerp(sb, hb, 0.22)) / 255
      );
      outlineScale.push(0.0);
      innerRing.push(rIdx);
    }

    const socketTargetZ = ec[2] + 0.04;
    for (let k = 0; k < loop.length; k++) {
      const a = loop[k];
      const b = loop[(k + 1) % loop.length];
      const c = innerRing[(k + 1) % loop.length];
      const d = innerRing[k];
      pushOrientedTri(indices, positions, a, b, c, ec[0], ec[1], socketTargetZ);
      pushOrientedTri(indices, positions, a, c, d, ec[0], ec[1], socketTargetZ);
    }
  }

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  headGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  headGeo.setAttribute('aOutlineScale', new THREE.Float32BufferAttribute(outlineScale, 1));
  headGeo.setAttribute('aSkinShade', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3).fill(1.0), 1));
  headGeo.setIndex(indices);
  headGeo.computeVertexNormals();

  // ---------------------------------------------------------------------------
  // 3. REFINED C-PINNA EARS ANCHORED TO REAL CAPTURED LANDMARKS
  //    (Neck & full anatomical body are constructed seamlessly below in §3B)
  // ---------------------------------------------------------------------------
  const auxPos: number[] = [];
  const auxCol: number[] = [];
  const auxOut: number[] = [];
  const auxIdx: number[] = [];

  // Evaluates a smooth rounded-diamond/superellipse cross-section on 4 Bézier quadrants (t in 0..1)
  const evalQuadrantOval = (tRaw: number, rx: number, rz: number): [number, number] => {
    const t = ((tRaw % 1) + 1) % 1;
    const q = Math.floor(t * 4);
    const s = t * 4 - q;
    const k = 0.55228475; // cubic Bézier circle factor
    const bez = (p0: number, p1: number, p2: number, p3: number) => {
      const m = 1 - s;
      return m * m * m * p0 + 3 * m * m * s * p1 + 3 * m * s * s * p2 + s * s * s * p3;
    };
    // Traverses clockwise viewed from +Y: front (0,+1) -> right (+1,0) -> back (0,-1) -> left (-1,0)
    if (q === 0) return [bez(0, k, 1, 1) * rx, bez(1, 1, k, 0) * rz];
    if (q === 1) return [bez(1, 1, k, 0) * rx, bez(0, -k, -1, -1) * rz];
    if (q === 2) return [bez(0, -k, -1, -1) * rx, bez(-1, -1, -k, 0) * rz];
    return [bez(-1, -1, -k, 0) * rx, bez(0, k, 1, 1) * rz];
  };

  // Left & Right refined anatomical C-pinna ears positioned at the cranial horizontal midpoint
  // (eye corner top -> upper-lip lobe bottom, behind mandible ramus)
  for (const side of [-1, 1] as const) {
    const anchorTop = side < 0 ? pts[234] : pts[454];
    const anchorBot = side < 0 ? pts[132] : pts[361];
    const earCenterY = (anchorTop[1] + anchorBot[1]) * 0.5 + faceH * 0.015;
    const earH = Math.max(faceH * 0.27, Math.abs(anchorTop[1] - anchorBot[1]) * 1.18);
    const earW = faceHW * 0.155;
    const earD = faceHW * 0.135;
    // Seat ear cleanly at horizontal midpoint behind the cheekbone/jaw hinge
    const earBaseX = faceCenterX + side * skullRX * 0.90;
    const earBaseZ = cheekCenterZ - faceHW * 0.22;

    const NU = 26;
    const NV = 18;
    const start = auxPos.length / 3;
    const tilt = 0.24;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const earCenter: Vec3 = [earBaseX + side * earW * 0.30, earCenterY, earBaseZ];

    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const [ru, rz] = evalQuadrantOval(u, 1, 1);
      const reachFactor = 0.5 + 0.5 * ru;
      const isFront = rz >= 0 ? 1 : 0;

      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        const vRound = Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.48);
        const topFull = 0.66 + 0.42 * smooth01(v / 0.54);
        const outReach = reachFactor * earW * vRound * topFull;
        const thickness = rz * earD * (0.24 + 0.76 * vRound);
        const concha = isFront * bell((reachFactor - 0.48) / 0.24) * bell((v - 0.46) / 0.24) * earD * 0.54;
        const helixRim = isFront * bell((reachFactor - 0.86) / 0.14) * smooth01((v - 0.22) / 0.25) * vRound * earD * 0.14;
        const lx = side * (outReach - earW * 0.10);
        const ly = (v - 0.5) * earH;
        const lz = thickness - concha + helixRim - reachFactor * earD * 0.28;

        const ry = ly * cosT - lz * sinT;
        const rzW = ly * sinT + lz * cosT;

        const [sr, sg, sb] = palette.skin;
        const [hr, hg, hb] = palette.skinShadow;
        const [br, bg, bb] = palette.blush;
        const conchaSh = isFront * bell((reachFactor - 0.48) / 0.24) * bell((v - 0.46) / 0.24) * 0.40;
        const backSh = (1 - isFront) * 0.08;
        const blushAmt = isFront * vRound * reachFactor * 0.22;
        const shAmt = clamp01(conchaSh + backSh);

        auxPos.push(earBaseX + lx, earCenterY + ry, earBaseZ + rzW);
        auxCol.push(
          clamp255(lerp(lerp(sr, br, blushAmt), hr, shAmt)) / 255,
          clamp255(lerp(lerp(sg, bg, blushAmt), hg, shAmt)) / 255,
          clamp255(lerp(lerp(sb, bb, blushAmt), hb, shAmt)) / 255
        );
        // Apply outline ONLY along the outer helix rim away from jaw/earlobe tip
        auxOut.push(
          smooth01((reachFactor - 0.68) / 0.24) *
            smooth01((v - 0.18) / 0.18) *
            smooth01((0.92 - v) / 0.18) *
            0.76
        );
      }
    }
    const stride = NV + 1;
    for (let i = 0; i < NU; i++) {
      for (let j = 0; j < NV; j++) {
        const a = start + i * stride + j;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        pushOrientedTri(auxIdx, auxPos, a, b, c, earCenter[0], earCenter[1], earCenter[2]);
        pushOrientedTri(auxIdx, auxPos, a, c, d, earCenter[0], earCenter[1], earCenter[2]);
      }
    }
  }

  const auxGeo = new THREE.BufferGeometry();
  auxGeo.setAttribute('position', new THREE.Float32BufferAttribute(auxPos, 3));
  auxGeo.setAttribute('color', new THREE.Float32BufferAttribute(auxCol, 3));
  auxGeo.setAttribute('aOutlineScale', new THREE.Float32BufferAttribute(auxOut, 1));
  auxGeo.setAttribute('aSkinShade', new THREE.Float32BufferAttribute(new Float32Array(auxPos.length / 3).fill(1.0), 1));
  auxGeo.setIndex(auxIdx);
  auxGeo.computeVertexNormals();

  const headMat = createAnimeCelMaterial(false, false);
  const outlineMat = createAnimeCelMaterial(false, true);
  outlineMat.uniforms.uThickness.value = 0.0066;
  outlineMat.uniforms.uOutlineColor.value.setHex(0x3b2219);

  const headMesh = new THREE.Mesh(headGeo, headMat);
  const headOutline = new THREE.Mesh(headGeo, outlineMat);
  const auxMesh = new THREE.Mesh(auxGeo, headMat);
  const auxOutline = new THREE.Mesh(auxGeo, outlineMat);

  for (const m of [headMesh, headOutline, auxMesh, auxOutline]) {
    m.frustumCulled = false;
  }

  const wireMat = new THREE.LineBasicMaterial({ color: 0x00e5a8, transparent: true, opacity: 0.34 });
  const wireGroup = new THREE.Group();
  wireGroup.visible = false;
  const wireGeos: THREE.BufferGeometry[] = [];
  for (const g of [headGeo, auxGeo]) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', g.getAttribute('position'));
    wg.setIndex(new THREE.BufferAttribute(buildWireEdgesFromTriangles(g.getIndex()!.array), 1));
    wireGeos.push(wg);
    wireGroup.add(new THREE.LineSegments(wg, wireMat));
  }

  // ---------------------------------------------------------------------------
  // 4. CONCAVE, INWARD-ALIGNED SORA-STYLE 3D EYES INSIDE REAL ORBITAL SOCKETS
  // ---------------------------------------------------------------------------
  const featIndices: number[] = [];
  const pieces: PatchSpec[] = [];
  let featCount = 0;

  const addFeaturePatch = (
    name: string,
    n: number,
    m: number,
    evalPt: (u: number, v: number, pose: FinalizedHeadPose) => void
  ) => {
    const start = featCount;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) {
        const k = featCount++;
        if (i > 0 && j > 0) {
          featIndices.push(k - m - 2, k - m - 1, k, k - m - 2, k, k - 1);
        }
      }
    }
    pieces.push({ name, start, n, m, evalPt });
  };

  const sampleCarvedSurfaceZ = (qx: number, qy: number): number => {
    for (let i = 0; i < frontTris.length; i += 3) {
      const a = pts[frontTris[i]];
      const b = pts[frontTris[i + 1]];
      const c = pts[frontTris[i + 2]];
      const v0x = c[0] - a[0], v0y = c[1] - a[1];
      const v1x = b[0] - a[0], v1y = b[1] - a[1];
      const v2x = qx - a[0], v2y = qy - a[1];
      const dot00 = v0x * v0x + v0y * v0y;
      const dot01 = v0x * v1x + v0y * v1y;
      const dot02 = v0x * v2x + v0y * v2y;
      const dot11 = v1x * v1x + v1y * v1y;
      const dot12 = v1x * v2x + v1y * v2y;
      const denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-10) continue;
      const inv = 1 / denom;
      const u = (dot11 * dot02 - dot01 * dot12) * inv;
      const v = (dot00 * dot12 - dot01 * dot02) * inv;
      if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) {
        const w = 1 - u - v;
        return w * a[2] + v * b[2] + u * c[2];
      }
    }
    let wSum = 0, zSum = 0;
    for (let i = 0; i < 468; i++) {
      const dx = qx - pts[i][0];
      const dy = qy - pts[i][1];
      const d2 = dx * dx + dy * dy + 1e-6;
      const w = 1 / (d2 * d2);
      wSum += w;
      zSum += w * pts[i][2];
    }
    return zSum / Math.max(1e-8, wSum);
  };

  const sampleOrigIds = (ids: ReadonlyArray<number>): Vec3[] => ids.map((id) => origPts[id]);
  const sampleCarvedIds = (ids: ReadonlyArray<number>): Vec3[] => ids.map((id) => pts[id]);

  // Calibrated Sora anime eye curves (normalized to eyeW):
  // Tall expressive arch (+0.296*eyeW up, -0.325*eyeW down) with lifted outer wing (+0.078*eyeW).
  const SORA_TOP_REL = [0, 0.125, 0.210, 0.258, 0.285, 0.296, 0.282, 0.205, 0.078] as const;
  const SORA_BOT_REL = [0, -0.175, -0.255, -0.305, -0.325, -0.320, -0.302, -0.218, 0.078] as const;
  const SORA_SHUT_REL = [-0.04, -0.14, -0.17, -0.13, 0.01] as const;
  const SORA_LASH_W = [0.004, 0.028, 0.038, 0.042, 0.045, 0.047, 0.050, 0.052, 0.055] as const;
  const SORA_FOLD_REL = [0.330, 0.405, 0.455, 0.475, 0.465, 0.425] as const;

  const evalScalar = (keys: ReadonlyArray<number>, tRaw: number): number => {
    const n = keys.length;
    const p = clamp01(tRaw) * (n - 1);
    const i = Math.min(Math.floor(p), n - 2);
    const s = p - i;
    const a = keys[i > 0 ? i - 1 : 0];
    const b = keys[i];
    const c = keys[i + 1];
    const d = keys[i + 2 < n ? i + 2 : n - 1];
    return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
  };

  EYE_DEFS.forEach((ed, idx) => {
    const s = ed.s;
    const upRimCurve = sampleCarvedIds(ed.upper);
    const loRimCurve = sampleCarvedIds(ed.lower);
    const browCurve = sampleOrigIds(ed.brow);
    const eCenter = eyeCenters[idx];
    const templeAnchor = origPts[s < 0 ? 127 : 356];

    const pIn = upRimCurve[0];
    const pOut = upRimCurve[upRimCurve.length - 1];
    const eyeW = Math.max(0.08, Math.hypot(pOut[0] - pIn[0], pOut[1] - pIn[1]));
    const eyeMidX = (pIn[0] + pOut[0]) * 0.5;
    const templeDropZ = templeAnchor[2] - pOut[2];

    // Anchor outer edge of pálpebra STRICTLY onto the real carved MediaPipe eye rim (pts[ed.upper/lower])
    // so there is ZERO jagged patch seam over cheek/brow triangles in clay/cel views!
    const ORB_N = 60;
    const upperOuterSurf: Vec3[] = [];
    const lowerOuterSurf: Vec3[] = [];
    for (let i = 0; i <= ORB_N; i++) {
      const u = i / ORB_N;
      const pU: Vec3 = [0, 0, 0];
      const pL: Vec3 = [0, 0, 0];
      samplePolyline3(upRimCurve, u, pU);
      samplePolyline3(loRimCurve, u, pL);
      upperOuterSurf.push(pU);
      lowerOuterSurf.push(pL);
    }

    // Centered, straight-ahead Sora iris proportions
    const irisHomeX = lerp(eyeMidX, eCenter[0], 0.36);
    const irisHomeY = pIn[1] - eyeW * 0.025;
    const irisRX = eyeW * 0.305;
    const irisRY = eyeW * 0.340;

    // Smooth curved Z across the eye opening following real captured inner->outer face depth
    const eyeBaseZ = (u: number) => {
      const bow = Math.sin(Math.PI * u) * eyeW * 0.055;
      return lerp(pIn[2], pOut[2], u) + bow;
    };

    const evalEyeArc = (u: number, blink: number, smile: number) => {
      const x = lerp(pIn[0], pOut[0], u);
      const f = 4 * u * (1 - u);
      const baseUpY = pIn[1] + evalScalar(SORA_TOP_REL, u) * eyeW;
      const baseLoY = pIn[1] + evalScalar(SORA_BOT_REL, u) * eyeW;
      const shutY = pIn[1] + evalScalar(SORA_SHUT_REL, u) * eyeW;
      const upY = lerp(baseUpY, shutY, blink) - f * smile * eyeW * 0.02;
      const loY = lerp(baseLoY, shutY, blink) + f * smile * eyeW * 0.08 * (1 - blink);
      _m[0] = x;
      _m[1] = f;
      _m[2] = upY;
      _m[3] = loY;
      _m[4] = eyeBaseZ(u);
    };

    const writeSoraIris = (x: number, y: number, upY: number, pose: FinalizedHeadPose) => {
      const cx = irisHomeX + pose.gazeX * eyeW * 0.085;
      const cy = irisHomeY + pose.gazeY * eyeW * 0.075;
      const a = (x - cx) / irisRX;
      const b = (y - cy) / irisRY;
      const r = Math.hypot(a, b);

      // Clean warm-white sclera with delicate cast shadow strictly under the upper eyelid
      const scT = smooth01((upY - y - eyeW * 0.015) / (eyeW * 0.055));
      const scR = lerp(192, 253, scT);
      const scG = lerp(182, 249, scT);
      const scB = lerp(186, 244, scT);

      if (r >= 1.02) {
        _out[3] = scR; _out[4] = scG; _out[5] = scB;
        return;
      }

      const [dkR, dkG, dkB] = activeIris.dark;
      const [mdR, mdG, mdB] = activeIris.mid;
      const [glR, glG, glB] = activeIris.glow;

      // Vertical gradient: rich deep top -> luminous mid -> glowing golden/ice lower crescent
      const vNorm = clamp01(0.5 - b * 0.5);
      const spoke = 0.5 + 0.5 * Math.sin(Math.atan2(b, a) * 20.0);

      let cr = lerp(dkR * 0.86, mdR, smooth01((vNorm - 0.14) / 0.40));
      let cg = lerp(dkG * 0.86, mdG, smooth01((vNorm - 0.14) / 0.40));
      let cb = lerp(dkB * 0.86, glB * 0.78, smooth01((vNorm - 0.14) / 0.42));

      const fiberW = Math.max(0, 1 - Math.abs(r - 0.62) / 0.34) * 0.24;
      cr = lerp(cr, glR, spoke * fiberW * 0.46);
      cg = lerp(cg, glG, spoke * fiberW * 0.46);
      cb = lerp(cb, glB, spoke * fiberW * 0.46);

      // Luminous lower anime glow crescent
      const crescent = bell((r - 0.56) / 0.24) * smooth01((vNorm - 0.50) / 0.30);
      cr = lerp(cr, glR, crescent * 0.92);
      cg = lerp(cg, glG, crescent * 0.92);
      cb = lerp(cb, glB, crescent * 0.92);

      // Crisp centered pupil
      const pupil = 1 - smooth01((r - 0.26) / 0.08);
      cr = lerp(cr, dkR * 0.35, pupil);
      cg = lerp(cg, dkG * 0.35, pupil);
      cb = lerp(cb, dkB * 0.42, pupil);

      // Soft upper eyelid cast shadow across top 35% of iris
      const topSh = (1 - smooth01((vNorm - 0.10) / 0.34)) * 0.56;
      cr = lerp(cr, dkR * 0.50, topSh);
      cg = lerp(cg, dkG * 0.50, topSh);
      cb = lerp(cb, dkB * 0.60, topSh);

      // Crisp Sora-style limbal rim
      const rimW = smooth01((r - 0.82) / 0.10) * (1 - smooth01((-b - 0.66) / 0.31) * 0.45);
      cr = lerp(cr, dkR * 0.44, rimW * 0.92);
      cg = lerp(cg, dkG * 0.44, rimW * 0.92);
      cb = lerp(cb, dkB * 0.54, rimW * 0.92);

      // Sora's crisp top-left oval specular highlight + subtle tiny bottom-right jewel sparkle
      const hlMain = 1 - smooth01((Math.hypot((a + 0.56) / 0.24, (b - 0.42) / 0.21) - 0.72) / 0.34);
      const hlSub = 1 - smooth01((Math.hypot((a - 0.42) / 0.14, (b + 0.46) / 0.14) - 0.55) / 0.32);
      const hl = Math.max(hlMain, hlSub * 0.75);
      cr = lerp(cr, 255, hl);
      cg = lerp(cg, 255, hl);
      cb = lerp(cb, 246, hl);

      const edgeW = smooth01((r - 0.95) / 0.06);
      _out[3] = lerp(cr, scR, edgeW);
      _out[4] = lerp(cg, scG, edgeW);
      _out[5] = lerp(cb, scB, edgeW);
    };

    // 1. HIGH-RES (148x72) CONCAVE & GENTLY RECESSED SORA EYE SURFACE
    addFeaturePatch('olho', 148, 72, (uRaw, vRaw, pose) => {
      const u = clamp01(uRaw);
      const v = clamp01(vRaw);
      evalEyeArc(u, pose.blink, pose.smile);
      const padX = s * (u - 0.5) * eyeW * 0.032;
      const x = _m[0] + padX;
      const span = Math.max(0.002, _m[2] - _m[3]);
      const y = lerp(_m[2] + span * 0.04, _m[3] - span * 0.04, v);
      const dish = Math.sin(Math.PI * u) * (0.20 + 0.80 * 4 * v * (1 - v));
      const z = _m[4] - 0.007 - 0.016 * dish * (1 - 0.65 * pose.blink);
      _out[0] = x; _out[1] = y; _out[2] = z;
      writeSoraIris(x, y, _m[2], pose);
    });

    // 2. SEAMLESS RIM-JOINED EYELID BRIDGES (pálpebra superior / inferior) + SUBTLE INNER MARGIN (margem)
    for (const up of [true, false]) {
      const surfRing = up ? upperOuterSurf : lowerOuterSurf;
      addFeaturePatch(up ? 'pálpebra superior' : 'pálpebra inferior', ORB_N, 10, (u, v, pose) => {
        evalEyeArc(u, pose.blink, pose.smile);
        samplePolyline3(surfRing, u, _pC);
        const edgeX = _m[0];
        const f = _m[1];
        const edgeY = up ? _m[2] : _m[3];
        const px = lerp(edgeX, _pC[0], v);
        const py = lerp(edgeY, _pC[1], v);

        const edgeZ = _m[4] - (up ? 0.0025 : 0.0035) * (1 - pose.blink) + pose.blink * f * 0.0035;
        const pz = lerp(edgeZ, _pC[2], smooth01(v));

        const [sr, sg, sb] = paintSkinColor(px, py, pz, 0.92);
        const [hr, hg, hb] = palette.skinShadow;
        const foldShade = f * (up ? 0.14 : 0.04) * (1 - v);
        _out[0] = px; _out[1] = py; _out[2] = pz;
        _out[3] = lerp(sr, hr, foldShade);
        _out[4] = lerp(sg, hg, foldShade);
        _out[5] = lerp(sb, hb, foldShade);
        _out[6] = 1.0;
      });

      addFeaturePatch('margem', ORB_N, 4, (u, v, pose) => {
        evalEyeArc(u, pose.blink, pose.smile);
        const f = _m[1];
        const x = _m[0];
        const y = up ? _m[2] : _m[3];
        const backZ = _m[4] - 0.009;
        const frontZ = _m[4] - (up ? 0.0025 : 0.0035) * (1 - pose.blink) + pose.blink * f * 0.0035;
        const pz = lerp(backZ, frontZ, v);
        const [hr, hg, hb] = palette.skinShadow;
        const tr = up ? 48 : hr;
        const tg = up ? 28 : hg;
        const tb = up ? 24 : hb;
        _out[0] = x; _out[1] = y; _out[2] = pz;
        _out[3] = lerp(hr, tr, up ? v : v * 0.35);
        _out[4] = lerp(hg, tg, up ? v : v * 0.35);
        _out[5] = lerp(hb, tb, up ? v : v * 0.35);
      });
    }

    // 3. SLEEK SORA UPPER EYELASH RIBBON (cílios) — razor-thin inner corner -> bold outer arch
    addFeaturePatch('cílios', 64, 5, (u, v, pose) => {
      evalEyeArc(u, pose.blink, pose.smile);
      const thick = evalScalar(SORA_LASH_W, u) * eyeW * (1 - 0.54 * pose.blink);
      const px = _m[0] + s * eyeW * 0.010 * u * v;
      const py = _m[2] + thick * (v * 0.90 - 0.10);
      const baseZ = _m[4] + 0.001 + _m[1] * 0.0035;
      const pz = Math.max(baseZ, sampleCarvedSurfaceZ(px, py) + 0.0032);
      _out[0] = px; _out[1] = py; _out[2] = pz;
      _out[3] = lerp(45, 92, 0.36 * v);
      _out[4] = lerp(26, 54, 0.36 * v);
      _out[5] = lerp(23, 39, 0.36 * v);
    });

    // 4. DELICATE LOWER EYELASH ACCENT (linha inferior) — subtle center-outer curve only!
    addFeaturePatch('linha inferior', 64, 4, (u, v, pose) => {
      evalEyeArc(u, pose.blink, pose.smile);
      const thick = (0.006 * bell((u - 0.51) / 0.26) + 0.001) * eyeW;
      const px = _m[0];
      const py = _m[3] - thick * v;
      const baseZ = _m[4] + 0.0005 + _m[1] * 0.0015;
      const pz = Math.max(baseZ, sampleCarvedSurfaceZ(px, py) + 0.0028);
      const t = smooth01((u - 0.18) / 0.14) * smooth01((0.78 - u) / 0.08) * (1 - 0.85 * pose.blink);
      _out[0] = px; _out[1] = py; _out[2] = pz;
      _out[3] = lerp(palette.skin[0], 61, t * 0.85);
      _out[4] = lerp(palette.skin[1], 34, t * 0.85);
      _out[5] = lerp(palette.skin[2], 27, t * 0.85);
    });

    // 5. DELICATE SORA DOUBLE-EYELID CREASE (dobra superior)
    addFeaturePatch('dobra superior', 44, 4, (u, v, pose) => {
      const uu = 0.06 + 0.68 * u;
      evalEyeArc(uu, pose.blink, pose.smile);
      const yBase = pIn[1] + evalScalar(SORA_FOLD_REL, u) * eyeW;
      const px = _m[0];
      const py = lerp(yBase, _m[2] + eyeW * 0.05, pose.blink * 0.72) + v * eyeW * 0.007;
      const pz = Math.max(_m[4] + 0.0015, sampleCarvedSurfaceZ(px, py) + 0.0024);
      const t = 0.76 * (1 - u * u) * smooth01(u / 0.14) * (1 - 0.65 * pose.blink);
      _out[0] = px; _out[1] = py; _out[2] = pz;
      _out[3] = lerp(palette.skin[0], 112, t);
      _out[4] = lerp(palette.skin[1], 59, t);
      _out[5] = lerp(palette.skin[2], 45, t);
    });

    // 6. SORA SHARP UPSWEPT WING + CLEAN OUTER CORNER RETURN (canto externo + retorno externo)
    addFeaturePatch('canto externo', 28, 6, (u, v, pose) => {
      evalEyeArc(0.985, pose.blink, pose.smile);
      const bx = _m[0], by = _m[2];
      const h = evalScalar(SORA_LASH_W, 0.985) * eyeW * (1 - 0.54 * pose.blink);
      const tip = by + h * 1.32;
      const upper = by + h + eyeW * (0.005 + 0.015 * u);
      const lower = by - eyeW * 0.022 * (1 - pose.blink) + eyeW * 0.045 * u;
      const t = Math.pow(u, 0.78);
      const px = bx + s * eyeW * 0.155 * u;
      const py = lerp(lerp(upper, lower, v), tip, t);
      const baseZ = _m[4] + 0.003 + templeDropZ * (0.12 * u * u);
      const pz = Math.max(baseZ, sampleCarvedSurfaceZ(px, py) + 0.0042);
      _out[0] = px; _out[1] = py; _out[2] = pz;
      _out[3] = 45; _out[4] = 26; _out[5] = 23;
    });

    addFeaturePatch('retorno externo', 20, 4, (u, v, pose) => {
      evalEyeArc(0.90 + 0.10 * u, pose.blink, pose.smile);
      const x = _m[0];
      const upY = _m[2];
      const loY = _m[3];
      const width = eyeW * (0.003 + 0.022 * u);
      const t = pose.blink;
      const px = x + s * width * v;
      const py = loY + (upY - loY) * v * u + eyeW * 0.003;
      const pz = Math.max(_m[4] + 0.002, sampleCarvedSurfaceZ(px, py) + 0.0035);
      _out[0] = px;
      _out[1] = py;
      _out[2] = pz;
      _out[3] = lerp(45, palette.skin[0], t);
      _out[4] = lerp(26, palette.skin[1], t);
      _out[5] = lerp(23, palette.skin[2], t);
    });

    // 7. 2 SORA FEATHERY UPPER LASH TIPS + 2 DELICATE LOWER LASHES (ponta de cílio + cílio inferior)
    for (const k of [0, 1]) {
      addFeaturePatch('ponta de cílio', 16, 4, (u, v, pose) => {
        const uu = 0.69 + 0.125 * k;
        evalEyeArc(uu, pose.blink, pose.smile);
        const h = evalScalar(SORA_LASH_W, uu) * eyeW * (1 - 0.54 * pose.blink);
        const root = _m[2] + h * 0.45;
        const arc = eyeW * 0.052 * u * u * (1 - 0.48 * pose.blink);
        const px = _m[0] + s * eyeW * 0.105 * u;
        const py = root + arc - v * Math.max(h * 0.72, eyeW * 0.028) * (1 - u);
        const pz = Math.max(_m[4] + 0.003, sampleCarvedSurfaceZ(px, py) + 0.0042);
        _out[0] = px; _out[1] = py; _out[2] = pz;
        _out[3] = 45; _out[4] = 26; _out[5] = 23;
      });

      addFeaturePatch('cílio inferior', 10, 3, (u, v, pose) => {
        const uu = 0.71 + 0.09 * k;
        evalEyeArc(uu, pose.blink, pose.smile);
        const px = _m[0] + s * eyeW * (0.026 * u + 0.004 * v);
        const py = _m[3] - eyeW * (0.006 + 0.024 * u - 0.007 * v) - eyeW * 0.04 * pose.blink;
        const pz = Math.max(_m[4] + 0.002, sampleCarvedSurfaceZ(px, py) + 0.0035);
        const t = 0.16 + pose.blink * 0.84;
        _out[0] = px; _out[1] = py; _out[2] = pz;
        _out[3] = lerp(45, palette.skin[0], t);
        _out[4] = lerp(26, palette.skin[1], t);
        _out[5] = lerp(23, palette.skin[2], t);
      });
    }

    // 8. TAPERED EYEBROWS OVER CAPTURED LANDMARKS (sobrancelha)
    addFeaturePatch('sobrancelha', 60, 6, (u, v, pose) => {
      samplePolyline3(browCurve, u, _pC);
      const lift = pose.brow * eyeW * 0.12 * (1 - 0.4 * u);
      const thick = eyeW * 0.055 * (0.35 + 0.75 * Math.sin(Math.PI * Math.pow(u, 0.62)));
      const bx = _pC[0];
      const py = _pC[1] + lift + (v - 0.5) * thick;
      const pz = Math.max(_pC[2] + 0.0035, sampleCarvedSurfaceZ(bx, py) + 0.0035);
      const core = 4 * v * (1 - v);
      _out[0] = bx; _out[1] = py; _out[2] = pz;
      _out[3] = lerp(palette.brow[0] * 0.72, palette.brow[0] * 1.12, core);
      _out[4] = lerp(palette.brow[1] * 0.72, palette.brow[1] * 1.12, core);
      _out[5] = lerp(palette.brow[2] * 0.72, palette.brow[2] * 1.12, core);
    });
  });

  // Real sculpted MediaPipe nose already carries baked subNasalSh shading (no floating sliver!)
  // Fake overlay mouth patches removed so the REAL captured 3D MediaPipe mouth mesh is visible directly.

  const featPos = new Float32Array(featCount * 3);
  const featCol = new Float32Array(featCount * 3);
  const featSkin = new Float32Array(featCount);
  const featGeo = new THREE.BufferGeometry();
  const featPosAttr = new THREE.BufferAttribute(featPos, 3);
  const featColAttr = new THREE.BufferAttribute(featCol, 3);
  const featSkinAttr = new THREE.BufferAttribute(featSkin, 1);
  featGeo.setAttribute('position', featPosAttr);
  featGeo.setAttribute('color', featColAttr);
  featGeo.setAttribute('aSkinShade', featSkinAttr);
  featGeo.setIndex(featIndices);

  const featMat = createAnimeCelMaterial(true, false);
  const featMesh = new THREE.Mesh(featGeo, featMat);
  featMesh.renderOrder = 3;
  featMesh.frustumCulled = false;

  const headAttachGroup = new THREE.Group();
  headAttachGroup.add(headOutline, headMesh, auxOutline, auxMesh, wireGroup, featMesh);

  const bodyHandle = buildLunaFullAnatomicalBody({
    faceCenterX,
    faceBotY,
    crownTopY,
    faceH,
    faceHW,
    cheekCenterZ,
    skullCenterZ,
    palette,
    material: headMat,
    outlineMaterial: outlineMat,
    wireMaterial: wireMat,
  });

  const group = new THREE.Group();
  group.add(headAttachGroup, bodyHandle.group);

  let lastKey = '';
  const updatePose = (pose: FinalizedHeadPose, force = false) => {
    bodyHandle.updateBodyPose({
      action: pose.bodyAction ?? 'idle',
      timeSec: pose.timeSec ?? 0,
      headAttachGroup,
    });

    const key = `${pose.blink.toFixed(3)}_${pose.gazeX.toFixed(3)}_${pose.gazeY.toFixed(3)}_${pose.mouth.toFixed(3)}_${pose.smile.toFixed(3)}_${pose.brow.toFixed(3)}`;
    if (!force && key === lastKey) return;
    lastKey = key;

    for (const p of pieces) {
      let ptr = p.start;
      for (let i = 0; i <= p.n; i++) {
        const u = i / p.n;
        for (let j = 0; j <= p.m; j++) {
          const v = j / p.m;
          _out[6] = 0.0;
          p.evalPt(u, v, pose);
          const p3 = ptr * 3;
          featPos[p3] = _out[0];
          featPos[p3 + 1] = _out[1];
          featPos[p3 + 2] = _out[2];
          featCol[p3] = clamp255(_out[3]) / 255;
          featCol[p3 + 1] = clamp255(_out[4]) / 255;
          featCol[p3 + 2] = clamp255(_out[5]) / 255;
          featSkin[ptr] = _out[6];
          ptr++;
        }
      }
    }
    featPosAttr.needsUpdate = true;
    featColAttr.needsUpdate = true;
    featSkinAttr.needsUpdate = true;
    featGeo.computeVertexNormals();
  };

  let lastPose: FinalizedHeadPose = { blink: 0, gazeX: 0, gazeY: 0, mouth: 0, smile: 0.18, brow: 0, bodyAction: 'idle', timeSec: 0 };
  updatePose(lastPose, true);

  const outlines = [headOutline, auxOutline];
  const setVisualStyle = (style: FinalizedVisualStyle) => {
    headMat.uniforms.uClayMode.value = style === 'clay' ? 1.0 : 0.0;
    featMat.uniforms.uClayMode.value = style === 'clay' ? 1.0 : 0.0;
    wireGroup.visible = style === 'wire';
    for (const o of outlines) o.visible = style === 'cel';
    bodyHandle.setVisualStyle(style);
  };

  const setIrisPreset = (preset: IrisPresetId) => {
    activeIris = IRIS_PRESETS[preset];
    updatePose(lastPose, true);
  };

  const setShowOutline = (show: boolean) => {
    for (const o of outlines) o.visible = show;
    bodyHandle.setShowOutline(show);
  };

  const headVertices = headGeo.getAttribute('position').count + auxGeo.getAttribute('position').count;
  const headTriangles = headGeo.getIndex()!.count / 3 + auxGeo.getIndex()!.count / 3;
  const headH = Math.max(0.75, crownTopY - faceBotY);

  return {
    group,
    updatePose: (pose: FinalizedHeadPose) => {
      lastPose = { ...pose };
      updatePose(lastPose);
    },
    setVisualStyle,
    setIrisPreset,
    setShowOutline,
    dispose: () => {
      bodyHandle.dispose();
      headGeo.dispose();
      auxGeo.dispose();
      for (const wg of wireGeos) wg.dispose();
      headMat.dispose();
      outlineMat.dispose();
      wireMat.dispose();
      featGeo.dispose();
      featMat.dispose();
    },
    stats: {
      headVertices,
      headTriangles,
      featureVertices: featCount,
      featureTriangles: featIndices.length / 3,
      bodyVertices: bodyHandle.stats.vertices,
      bodyTriangles: bodyHandle.stats.triangles,
    },
    metrics: {
      centerX: faceCenterX,
      crownTopY,
      chinY: faceBotY,
      headH,
      neckZ: cheekCenterZ - faceHW * 0.34,
      floorY: bodyHandle.floorY,
    },
  };
}
