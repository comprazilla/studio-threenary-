import * as THREE from 'three';

/**
 * Studio Fidelity Toolkit — Distilled Engineering Utilities (docs/17)
 *
 * Adapted from `img2threejs` research strictly for our Space Painted 3D pipeline:
 *  1. Centripetal Catmull-Rom (alpha = 0.5, Barry-Goldman) — eliminates cusp/overshoot
 *     on unevenly spaced anatomical, garment, hair, and animation control points.
 *  2. Three.js `MeshPhysicalMaterial` Sheen Energy-Compensation Law
 *     (`1 - 0.157 * sheen * max3(sheenColor)`) + explicit `sheenColor` guard.
 *  3. Reference De-Lighting & Perceptual CIE Lab Delta-E76 color fidelity utilities.
 *  4. Stylized 3D Hair Clump Hierarchy Contract.
 */

export type RgbTriplet = [number, number, number];
export type Vec2Tuple = readonly [number, number];

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampByte = (v: number): number => Math.round(v < 0 ? 0 : v > 255 ? 255 : v);

/**
 * Centripetal Catmull-Rom (Barry-Goldman) on a single 2D span [p1 -> p2].
 * With alpha = 0.5, knots are weighted by sqrt(distance), preventing cusps and
 * reducing curve overshoot (~6mm vs ~31mm for uniform Catmull-Rom).
 */
export function centripetalCatmullRom2D(
  p0: Vec2Tuple,
  p1: Vec2Tuple,
  p2: Vec2Tuple,
  p3: Vec2Tuple,
  u: number,
  alpha = 0.5
): [number, number] {
  const s = clamp01(u);
  const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);

  if (d12 < 1e-6) return [p1[0], p1[1]];

  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, Math.pow(d01, alpha));
  const t2 = t1 + Math.max(1e-4, Math.pow(d12, alpha));
  const t3 = t2 + Math.max(1e-4, Math.pow(d23, alpha));
  const t = t1 + (t2 - t1) * s;

  const inv10 = 1 / (t1 - t0);
  const inv21 = 1 / (t2 - t1);
  const inv32 = 1 / (t3 - t2);
  const inv20 = 1 / (t2 - t0);
  const inv31 = 1 / (t3 - t1);

  const a1x = ((t1 - t) * p0[0] + (t - t0) * p1[0]) * inv10;
  const a1y = ((t1 - t) * p0[1] + (t - t0) * p1[1]) * inv10;
  const a2x = ((t2 - t) * p1[0] + (t - t1) * p2[0]) * inv21;
  const a2y = ((t2 - t) * p1[1] + (t - t1) * p2[1]) * inv21;
  const a3x = ((t3 - t) * p2[0] + (t - t2) * p3[0]) * inv32;
  const a3y = ((t3 - t) * p2[1] + (t - t2) * p3[1]) * inv32;

  const b1x = ((t2 - t) * a1x + (t - t0) * a2x) * inv20;
  const b1y = ((t2 - t) * a1y + (t - t0) * a2y) * inv20;
  const b2x = ((t3 - t) * a2x + (t - t1) * a3x) * inv31;
  const b2y = ((t3 - t) * a2y + (t - t1) * a3y) * inv31;

  return [
    ((t2 - t) * b1x + (t - t1) * b2x) * inv21,
    ((t2 - t) * b1y + (t - t1) * b2y) * inv21,
  ];
}

/**
 * Samples an open or closed 2D polyline using centripetal Catmull-Rom (alpha = 0.5).
 * Drop-in replacement for uniform Catmull-Rom curve evaluators with identical control points.
 */
export function sampleCentripetalCurve2D(
  points: readonly Vec2Tuple[],
  t: number,
  closed = false,
  alpha = 0.5
): [number, number] {
  const n = points.length;
  if (n === 0) return [0, 0];
  if (n === 1) return [points[0][0], points[0][1]];

  const spans = closed ? n : n - 1;
  const scaled = clamp01(t) * spans;
  const k = closed ? Math.floor(scaled) % n : Math.min(spans - 1, Math.floor(scaled));
  const localU = closed ? scaled - Math.floor(scaled) : scaled - k;

  const at = (i: number): Vec2Tuple =>
    points[closed ? ((i % n) + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i];

  return centripetalCatmullRom2D(at(k - 1), at(k), at(k + 1), at(k + 2), localU, alpha);
}

/**
 * Zero-allocation 3D centripetal Catmull-Rom (alpha = 0.5) for open splines
 * (arms, fingers, spine, and hair locks). Safe for 60 FPS animation loops.
 */
export function sampleCentripetalCurve3D(
  pts: readonly THREE.Vector3[],
  t: number,
  out: THREE.Vector3,
  alpha = 0.5
): THREE.Vector3 {
  const n = pts.length - 1;
  if (n <= 0) {
    if (pts.length === 1) out.copy(pts[0]);
    else out.set(0, 0, 0);
    return out;
  }

  const scaled = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(scaled));
  const s = scaled - i;

  const p0 = pts[i > 0 ? i - 1 : 0];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[i + 2 <= n ? i + 2 : n];

  const d01 = p0.distanceTo(p1);
  const d12 = p1.distanceTo(p2);
  const d23 = p2.distanceTo(p3);
  if (d12 < 1e-6) return out.copy(p1);

  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, Math.pow(d01, alpha));
  const t2 = t1 + Math.max(1e-4, Math.pow(d12, alpha));
  const t3 = t2 + Math.max(1e-4, Math.pow(d23, alpha));
  const u = t1 + (t2 - t1) * s;

  const inv10 = 1 / (t1 - t0);
  const inv21 = 1 / (t2 - t1);
  const inv32 = 1 / (t3 - t2);
  const inv20 = 1 / (t2 - t0);
  const inv31 = 1 / (t3 - t1);

  const a1x = ((t1 - u) * p0.x + (u - t0) * p1.x) * inv10;
  const a1y = ((t1 - u) * p0.y + (u - t0) * p1.y) * inv10;
  const a1z = ((t1 - u) * p0.z + (u - t0) * p1.z) * inv10;

  const a2x = ((t2 - u) * p1.x + (u - t1) * p2.x) * inv21;
  const a2y = ((t2 - u) * p1.y + (u - t1) * p2.y) * inv21;
  const a2z = ((t2 - u) * p1.z + (u - t1) * p2.z) * inv21;

  const a3x = ((t3 - u) * p2.x + (u - t2) * p3.x) * inv32;
  const a3y = ((t3 - u) * p2.y + (u - t2) * p3.y) * inv32;
  const a3z = ((t3 - u) * p2.z + (u - t2) * p3.z) * inv32;

  const b1x = ((t2 - u) * a1x + (u - t0) * a2x) * inv20;
  const b1y = ((t2 - u) * a1y + (u - t0) * a2y) * inv20;
  const b1z = ((t2 - u) * a1z + (u - t0) * a2z) * inv20;

  const b2x = ((t3 - u) * a2x + (u - t1) * a3x) * inv31;
  const b2y = ((t3 - u) * a2y + (u - t1) * a3y) * inv31;
  const b2z = ((t3 - u) * a2z + (u - t1) * a3z) * inv31;

  out.set(
    ((t2 - u) * b1x + (u - t1) * b2x) * inv21,
    ((t2 - u) * b1y + (u - t1) * b2y) * inv21,
    ((t2 - u) * b1z + (u - t1) * b2z) * inv21
  );
  return out;
}

/**
 * N-dimensional centripetal Catmull-Rom evaluator for multi-channel anatomical rails
 * (e.g., foot/hand profile rails).
 */
export function sampleCentripetalRailND(keys: readonly (readonly number[])[], t: number, alpha = 0.5): number[] {
  const n = keys.length - 1;
  if (n <= 0) return keys.length ? [...keys[0]] : [];
  const scaled = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(scaled));
  const s = scaled - i;

  const p0 = keys[i > 0 ? i - 1 : 0];
  const p1 = keys[i];
  const p2 = keys[i + 1];
  const p3 = keys[i + 2 <= n ? i + 2 : n];
  const dims = p1.length;

  const dist = (a: readonly number[], b: readonly number[]): number => {
    let sum = 0;
    for (let k = 0; k < dims; k++) {
      const d = b[k] - a[k];
      sum += d * d;
    }
    return Math.sqrt(sum);
  };

  const d01 = dist(p0, p1);
  const d12 = dist(p1, p2);
  const d23 = dist(p2, p3);
  if (d12 < 1e-6) return [...p1];

  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, Math.pow(d01, alpha));
  const t2 = t1 + Math.max(1e-4, Math.pow(d12, alpha));
  const t3 = t2 + Math.max(1e-4, Math.pow(d23, alpha));
  const u = t1 + (t2 - t1) * s;

  const inv10 = 1 / (t1 - t0);
  const inv21 = 1 / (t2 - t1);
  const inv32 = 1 / (t3 - t2);
  const inv20 = 1 / (t2 - t0);
  const inv31 = 1 / (t3 - t1);

  const res = new Array<number>(dims);
  for (let k = 0; k < dims; k++) {
    const a1 = ((t1 - u) * p0[k] + (u - t0) * p1[k]) * inv10;
    const a2 = ((t2 - u) * p1[k] + (u - t1) * p2[k]) * inv21;
    const a3 = ((t3 - u) * p2[k] + (u - t2) * p3[k]) * inv32;
    const b1 = ((t2 - u) * a1 + (u - t0) * a2) * inv20;
    const b2 = ((t3 - u) * a2 + (u - t1) * a3) * inv31;
    res[k] = ((t2 - u) * b1 + (u - t1) * b2) * inv21;
  }
  return res;
}

/**
 * Three.js `MeshPhysicalMaterial` Sheen Energy-Compensation Law:
 * Three.js attenuates diffuse albedo by `1 - 0.157 * sheen * max3(sheenColor)`.
 * Returns the inverse multiplier to preserve exact reference pigment brightness.
 */
export function sheenCompensationFactor(sheen: number, sheenColorLinearMax = 1): number {
  const effective = clamp01(sheen) * clamp01(sheenColorLinearMax);
  const attenuation = Math.max(0.55, 1 - 0.157 * effective);
  return 1 / attenuation;
}

/**
 * Compensates an sRGB [0..255] pigment triplet for Three.js `MeshPhysicalMaterial` sheen darkening.
 */
export function compensateSheenAlbedoRgb(
  rgb: readonly [number, number, number],
  sheen: number,
  sheenColorRgb: readonly [number, number, number] = [255, 255, 255]
): RgbTriplet {
  const maxSheen = Math.max(sheenColorRgb[0], sheenColorRgb[1], sheenColorRgb[2]) / 255;
  const gain = Math.pow(sheenCompensationFactor(sheen, maxSheen), 1 / 2.2);
  return [clampByte(rgb[0] * gain), clampByte(rgb[1] * gain), clampByte(rgb[2] * gain)];
}

/**
 * Compensates a `THREE.Color` in linear space so a `MeshPhysicalMaterial` with `sheen > 0`
 * renders at the exact target reference luminance.
 */
export function compensateSheenThreeColor(
  targetColor: THREE.ColorRepresentation,
  sheen: number,
  sheenColor: THREE.ColorRepresentation = 0xffffff
): THREE.Color {
  const base = new THREE.Color(targetColor);
  const sCol = new THREE.Color(sheenColor);
  const maxSheen = Math.max(sCol.r, sCol.g, sCol.b);
  const gain = sheenCompensationFactor(sheen, maxSheen);
  base.multiplyScalar(gain);
  base.r = clamp01(base.r);
  base.g = clamp01(base.g);
  base.b = clamp01(base.b);
  return base;
}

/**
 * Reference De-Lighting Helper:
 * Lifts shadowed/cool-tinted reference photo samples toward a clean neutral diffuse albedo
 * without clipping highlights or oversaturating skin/fabric pigments.
 */
export function delightSampleRgb(
  rgb: readonly [number, number, number],
  shadowLift = 0.16,
  saturationGuard = 0.94
): RgbTriplet {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const lift = shadowLift * Math.max(0, 1 - luma) * (0.4 + 0.6 * luma);
  const lr = clamp01(r + lift * (0.95 - r));
  const lg = clamp01(g + lift * (0.95 - g));
  const lb = clamp01(b + lift * (0.95 - b));
  const newLuma = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  return [
    clampByte((newLuma + (lr - newLuma) * saturationGuard) * 255),
    clampByte((newLuma + (lg - newLuma) * saturationGuard) * 255),
    clampByte((newLuma + (lb - newLuma) * saturationGuard) * 255),
  ];
}

/**
 * Converts sRGB [0..255] to CIE L*a*b* (D65 illuminant) for perceptual color fidelity scoring.
 */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const toLinear = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = toLinear(r);
  const gl = toLinear(g);
  const bl = toLinear(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Perceptual CIE Lab Delta-E76 color distance between two sRGB [0..255] triplets.
 * < 6: imperceptible / studio-locked; 6-14: good match; > 22: critical color mismatch.
 */
export function deltaE76(rgbA: readonly [number, number, number], rgbB: readonly [number, number, number]): number {
  const [l1, a1, b1] = rgbToLab(rgbA[0], rgbA[1], rgbA[2]);
  const [l2, a2, b2] = rgbToLab(rgbB[0], rgbB[1], rgbB[2]);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/**
 * Stylized 3D Hair Clump Hierarchy Contract (adapted from img2threejs stylized hair guide).
 */
export const HAIR_STYLIZED_CONTRACT = {
  crownBaseRequired: true,
  primaryClumpsRange: [10, 16] as const,
  fringeSubgroupSeparated: true,
  secondaryStrandsRange: [8, 20] as const,
  recommendedRoughness: 0.52,
  recommendedSheen: 0.28,
} as const;
