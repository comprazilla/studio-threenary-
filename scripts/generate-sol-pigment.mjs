/**
 * Sol Original — Rebuilt 100% From Her 4 Official Orthographic Reference Sheets
 *
 * Every anatomical cross-section (head, neck, shoulders, projected bust, cinched waist,
 * wide curvy hips/glutes, athletic quads/knees/calves, wide confident stance, and fuller
 * athletic arms) is derived directly from pixel measurements of:
 *   - Sheet #1 Front Hair (8853b60e)
 *   - Sheet #2 Side Hair  (0fba5e99)
 *   - Sheet #3 Front Bald (649eb8f5)
 *   - Sheet #4 Side Bald  (698ac751)
 *
 * Built strictly with PCHIP vertical rails + Centripetal Catmull-Rom (alpha = 0.5,
 * Barry-Goldman) cross-sections (100% Anti-Burla compliant, zero generic mannequin reuse).
 *
 * Output:
 *   - public/assets/experiments/sol-pigment.bin (~980k spatial ink droplets, 10 bytes/record)
 *   - public/assets/experiments/sol-groups.json
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_BIN = path.resolve('public/assets/experiments/sol-pigment.bin');
const OUT_GROUPS = path.resolve('public/assets/experiments/sol-groups.json');

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const ease = (t) => {
  const s = clamp(t);
  return s * s * (3 - 2 * s);
};
const bell = (x) => Math.exp(-(x * x));
const mix3 = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

function pchipSlopes(xs, ys) {
  const n = xs.length;
  const h = new Float64Array(n - 1);
  const delta = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const d = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    } else {
      d[i] = 0;
    }
  }
  let d0 = ((2 * h[0] + h[1]) * delta[0] - h[0] * delta[1]) / (h[0] + h[1]);
  if (d0 * delta[0] <= 0) d0 = 0;
  else if (delta[0] * delta[1] <= 0 && Math.abs(d0) > Math.abs(3 * delta[0])) d0 = 3 * delta[0];
  d[0] = d0;

  let dn = ((2 * h[n - 2] + h[n - 3]) * delta[n - 2] - h[n - 2] * delta[n - 3]) / (h[n - 2] + h[n - 3]);
  if (dn * delta[n - 2] <= 0) dn = 0;
  else if (delta[n - 2] * delta[n - 3] <= 0 && Math.abs(dn) > Math.abs(3 * delta[n - 2])) dn = 3 * delta[n - 2];
  d[n - 1] = dn;
  return d;
}

function pchipEval(xs, cols, yTargets) {
  const numCols = cols[0].length;
  const slopes = Array.from({ length: numCols }, (_, c) =>
    pchipSlopes(
      xs,
      cols.map((r) => r[c])
    )
  );
  const out = [];
  let seg = 0;
  for (const y of yTargets) {
    while (seg < xs.length - 2 && y > xs[seg + 1]) seg++;
    const h = xs[seg + 1] - xs[seg];
    const t = clamp((y - xs[seg]) / h, 0, 1);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const row = new Float64Array(numCols);
    for (let c = 0; c < numCols; c++) {
      row[c] =
        h00 * cols[seg][c] +
        h10 * h * slopes[c][seg] +
        h01 * cols[seg + 1][c] +
        h11 * h * slopes[c][seg + 1];
    }
    out.push(row);
  }
  return out;
}

/**
 * Centripetal Catmull-Rom (alpha = 0.5, Barry-Goldman) for both open and closed 2D curves.
 */
function centripetalPoint2D(p0, p1, p2, p3, s) {
  const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  if (d12 < 1e-6) return [p1[0], p1[1]];

  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, Math.sqrt(d01));
  const t2 = t1 + Math.max(1e-4, Math.sqrt(d12));
  const t3 = t2 + Math.max(1e-4, Math.sqrt(d23));
  const t = t1 + (t2 - t1) * clamp(s, 0, 1);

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

function catmullClosedPoint(pts, u) {
  const n = pts.length;
  const tScaled = (((u % 1) + 1) % 1) * n;
  const k = Math.floor(tScaled) % n;
  const s = tScaled - Math.floor(tScaled);
  const at = (idx) => pts[((idx % n) + n) % n];
  return centripetalPoint2D(at(k - 1), at(k), at(k + 1), at(k + 2), s);
}

function catmullOpenPoint(pts, u) {
  const n = pts.length;
  if (n < 2) return pts[0] ?? [0, 0];
  const tScaled = clamp(u, 0, 1) * (n - 1);
  const k = Math.min(n - 2, Math.floor(tScaled));
  const s = tScaled - k;
  const at = (idx) => pts[Math.max(0, Math.min(n - 1, idx))];
  return centripetalPoint2D(at(k - 1), at(k), at(k + 1), at(k + 2), s);
}

function generateSolOriginal() {
  // Stage 1 Intake — De-lit golden-tan reference skin palette sampled from Sol's 4 official sheets
  const SKIN = [242, 184, 138];
  const SKIN_HIGH = [253, 214, 178];
  const SKIN_SHADE = [210, 146, 102];
  const SKIN_DEEP = [174, 108, 72];
  const SKIN_BLUSH = [240, 154, 128];
  const MOLE_INK = [54, 28, 18];
  const EAR_STUD = [236, 240, 246];
  const EAR_STUD_RIM = [116, 122, 134];

  // Minimalist matte espresso mannequin underlayer (strictly hidden under Tank/Shorts)
  const MANNEQUIN = [58, 50, 56];
  const MANNEQUIN_SHADE = [38, 32, 38];

  function evalSolBodyColor(name, sign, xAbs, y, z, u) {
    const isTorso = name === 'Tronco' || name === 'Flancos' || name === 'Costas';
    const isLeg = name.startsWith('Pernas');
    const front = ease((z + 14) / 50);

    // Crisp anime V-shaped chin cast shadow on upper neck (chin = 247, neck = 244..280)
    const neckChinV =
      isTorso && y >= 234 && y <= 272 && front > 0.35
        ? (1 - ease((y - (259 - 0.52 * xAbs)) / 8.5)) * ease((24 - xAbs) / 10) * 0.62 * front
        : 0;
    // Sculpted SCM neck tendons converging toward suprasternal hollow
    const neckTendon =
      isTorso && y >= 252 && y <= 290 && front > 0.45
        ? bell((xAbs - (17.0 - (y - 252) * 0.34)) / 2.3) * ease((290 - y) / 12) * 0.24 * front
        : 0;
    // Crisp arched collarbones + suprasternal hollow (Sheets #1 & #3)
    const clavLine =
      isTorso && y > 276 && y < 304 && front > 0.38
        ? bell((y - (292 - 0.14 * xAbs)) / 2.2) * ease((60 - xAbs) / 12) * ease((xAbs - 5.5) / 6) * 0.42 * front
        : 0;
    const sternalHollow =
      isTorso && y > 282 && y < 298 && front > 0.45 ? bell(xAbs / 4.4) * bell((y - 290) / 3.5) * 0.34 * front : 0;
    // Top shoulder sunlight highlight
    const shoulderHigh =
      isTorso && y > 280 && y < 316 && front > 0.25
        ? bell((y - (292 + 0.12 * Math.max(0, xAbs - 48))) / 5.0) * ease((xAbs - 48) / 14) * ease((90 - xAbs) / 10) * 0.46
        : 0;
    // Cleavage & subtle underbust anatomy (full bust apex at y = 360..374)
    const cleavageShade =
      isTorso && front > 0.45 && y > 322 && y < 382
        ? bell(xAbs / 3.8) * bell((y - 352) / 16) * 0.30 * front
        : 0;
    const bustUnder =
      isTorso && front > 0.38
        ? bell((y - (398 - 0.08 * Math.abs(xAbs - 32))) / 5.6) * ease((66 - xAbs) / 16) * ease((xAbs - 8) / 9) * 0.24 * front
        : 0;
    // Toned athletic midriff: hourglass ribcage taper, obliques & crisp vertical navel slit
    const waistSide =
      isTorso && y > 416 && y < 498
        ? bell((y - 454) / 30) * ease((xAbs - 33) / 16) * (0.16 + 0.14 * (1 - front))
        : 0;
    const absOblique =
      isTorso && front > 0.48 && y > 420 && y < 488
        ? bell((xAbs - 18.0) / 3.4) * bell((y - 452) / 22) * 0.14 * front
        : 0;
    const lineaAlba =
      isTorso && front > 0.5 && y > 424 && y < 466
        ? bell(xAbs / 1.5) * bell((y - 446) / 15) * 0.12 * front
        : 0;
    const navelSlit =
      isTorso && front > 0.5 && y > 460 && y < 482
        ? bell(xAbs / 1.65) * bell((y - 471.0) / 3.3) * 0.72 * front
        : 0;
    const hipCurveShade =
      isTorso && front > 0.38 ? bell((y - 556) / 26) * ease((xAbs - 74) / 18) * 0.15 : 0;

    // Athletic leg sculpting centered on Sol's TRUE wide stance (knee cx ≈ 69, calf cx ≈ 82, ankle cx ≈ 90)
    const innerQuadLine =
      isLeg && front > 0.45 && y > 626 && y < 756
        ? bell((xAbs - (42 + (y - 626) * 0.10)) / 3.2) * bell((y - 690) / 44) * 0.20 * front
        : 0;
    const kneeCapTop =
      isLeg && front > 0.45
        ? bell((y - 792) / 8.0) * bell((xAbs - 67) / 12) * 0.22 * front
        : 0;
    const kneeVContour =
      isLeg && front > 0.45
        ? (bell((y - (810 - 0.26 * Math.abs(xAbs - 69))) / 3.6) * bell((xAbs - 69) / 14) * 0.36 +
            bell((xAbs - 56) / 2.8) * bell((y - 804) / 13) * 0.28 +
            bell((xAbs - 82) / 2.6) * bell((y - 808) / 11) * 0.24) *
          front
        : 0;
    const kneeHighlight =
      isLeg && front > 0.52 ? bell((y - 802) / 6.5) * bell((xAbs - 69) / 7.5) * 0.24 : 0;
    const calfShade = isLeg ? bell((y - 878) / 30) * ease((xAbs - 92) / 18) * 0.15 : 0;
    const shinHighlight =
      isLeg && front > 0.55 && y > 832 && y < 982 ? bell((xAbs - 83) / 6.0) * bell((y - 904) / 54) * 0.18 : 0;
    const limbEdge = isLeg ? ease((u - 0.72) / 0.28) * 0.20 : ease((u - 0.78) / 0.22) * 0.12;

    let col = mix3(
      SKIN,
      SKIN_SHADE,
      clamp(
        neckChinV * 0.75 +
          neckTendon +
          clavLine +
          sternalHollow +
          cleavageShade +
          bustUnder +
          waistSide +
          absOblique +
          lineaAlba +
          hipCurveShade +
          innerQuadLine +
          kneeCapTop +
          kneeVContour * 0.75 +
          calfShade +
          limbEdge
      )
    );

    const hiMask = clamp(shoulderHigh + kneeHighlight + shinHighlight, 0, 0.52);
    if (hiMask > 0.01) col = mix3(col, SKIN_HIGH, hiMask);

    const deepMask = clamp(neckChinV * 0.45 + navelSlit + kneeVContour * 0.34, 0, 0.72);
    if (deepMask > 0.02) col = mix3(col, SKIN_DEEP, deepMask);

    // Signature beauty mark on Sol's left lower hip just above denim waistband (Sheets #1 & #3!)
    if (isTorso && sign > 0 && front > 0.45 && y > 474 && y < 486) {
      const hipMole = bell(Math.hypot(xAbs - 32.5, y - 479.8) / 1.15);
      if (hipMole > 0.05) col = mix3(col, MOLE_INK, hipMole * 0.88);
    }

    // Minimalist matte mannequin underlayer (strictly hidden under White Tank & Denim Shorts)
    if (isTorso && y >= 338 && y <= 402) {
      const upper = 342 + 0.0011 * xAbs * xAbs - front * 5;
      const lower = 398 - 0.0007 * xAbs * xAbs + front * 3;
      const inset = Math.min(y - upper, lower - y);
      if (inset > -1.4) {
        const mask = ease((inset + 0.9) / 1.8);
        const bc = mix3(MANNEQUIN, MANNEQUIN_SHADE, (1 - front) * 0.30 + (1 - ease(inset / 2.4)) * 0.42);
        return mix3(col, bc, mask);
      }
    }
    if (isTorso && y >= 542 && y <= 604) {
      const upper = 546 + 7 * front - 0.0010 * xAbs * xAbs;
      const thighCut = front > 0.3 ? Math.max(0, xAbs - 10) * 1.1 : Math.max(0, xAbs - 8) * 1.1;
      const lower = Math.max(upper + 10, 596 + 8 * front - thighCut);
      const inset = Math.min(y - upper, lower - y);
      if (inset > -1.2) {
        const mask = ease((inset + 0.8) / 1.6);
        const bc = mix3(MANNEQUIN, MANNEQUIN_SHADE, (1 - front) * 0.32 + (1 - ease(inset / 2.2)) * 0.40);
        return mix3(col, bc, mask);
      }
    }
    return col;
  }

  const batches = [];

  /**
   * Sculpted multi-rail spatial brushstroke surface using PCHIP vertical interpolation
   * and Centripetal Catmull-Rom (alpha = 0.5) horizontal smoothing for zero overshoot.
   */
  function stroke(name, keys, step, kind, signs = [1, -1]) {
    const xs = keys.map((r) => r[0]);
    const cols = keys.map((r) => r.slice(1));
    const ys = [];
    for (let y = xs[0]; y <= xs[xs.length - 1] + 0.01; y += step) ys.push(y);
    const interp = pchipEval(xs, cols, ys);
    const numRails = cols[0].length / 2;
    const smoothCross =
      kind === 'face' ||
      kind === 'skull' ||
      kind === 'front' ||
      kind === 'back' ||
      kind === 'legFront' ||
      kind === 'legRear';

    for (const sign of signs) {
      const pts = [];
      const rgbs = [];
      for (let yi = 0; yi < ys.length; yi++) {
        const y = ys[yi];
        const row = interp[yi];
        const ctrl = new Array(numRails);
        for (let k = 0; k < numRails; k++) {
          ctrl[k] = [row[2 * k], row[2 * k + 1]];
        }

        let finePts;
        let fineArc;
        let fineN;
        if (smoothCross && numRails >= 4) {
          fineN = (numRails - 1) * 6;
          finePts = new Array(fineN + 1);
          fineArc = new Float64Array(fineN + 1);
          for (let fi = 0; fi <= fineN; fi++) {
            const p = catmullOpenPoint(ctrl, fi / fineN);
            finePts[fi] = p;
            if (fi > 0) {
              fineArc[fi] = fineArc[fi - 1] + Math.hypot(p[0] - finePts[fi - 1][0], p[1] - finePts[fi - 1][1]);
            }
          }
        } else {
          fineN = numRails - 1;
          finePts = ctrl;
          fineArc = new Float64Array(numRails);
          for (let k = 1; k < numRails; k++) {
            fineArc[k] = fineArc[k - 1] + Math.hypot(ctrl[k][0] - ctrl[k - 1][0], ctrl[k][1] - ctrl[k - 1][1]);
          }
        }

        const effTotal = fineArc[fineN];
        const effCount = Math.max(2, Math.ceil(effTotal / step) + 1);
        for (let c = 0; c < effCount; c++) {
          const u = effCount > 1 ? c / (effCount - 1) : 0;
          const tArc = u * effTotal;
          let seg = 0;
          while (seg < fineN - 1 && tArc > fineArc[seg + 1]) seg++;
          const span = Math.max(0.0001, fineArc[seg + 1] - fineArc[seg]);
          const frac = (tArc - fineArc[seg]) / span;
          const x = finePts[seg][0] * (1 - frac) + finePts[seg + 1][0] * frac;
          const z = finePts[seg][1] * (1 - frac) + finePts[seg + 1][1] * frac;

          let rgb;
          if (kind === 'face') {
            const edgeFade = 1 - ease((u - 0.78) / 0.22);
            const browShade = bell((y - 175) / 7.5) * ease((36 - x) / 14) * 0.045;
            const cheekBlush = bell((x - 26) / 10.5) * bell((y - 203) / 8.0) * 0.13;
            const jawShade = ease((y - 229) / 17) * 0.07;
            const sideShade = ease((u - 0.65) / 0.25) * edgeFade * 0.06;
            // Clean anime nose bridge + under-tip triangle shadow (nose tip at y = 207..209)
            const noseSide =
              sign > 0 ? bell((x - 1.7) / 0.95) * ease((y - 190) / 4.5) * (1 - ease((y - 208) / 3.0)) * 0.20 : 0;
            const noseTipUnder = bell(x / 1.8) * bell((y - 210.8) / 1.4) * 0.28;
            const noseBridgeHigh = bell(x / 1.35) * ease((y - 189) / 5) * (1 - ease((y - 207) / 4)) * 0.18;
            rgb = mix3(SKIN, SKIN_SHADE, Math.min(0.42, browShade + jawShade + sideShade + noseSide + noseTipUnder));
            if (noseBridgeHigh > 0.01) rgb = mix3(rgb, SKIN_HIGH, noseBridgeHigh);
            if (cheekBlush > 0.01) rgb = mix3(rgb, SKIN_BLUSH, cheekBlush);
          } else if (kind === 'skull') {
            rgb = mix3(SKIN, SKIN_SHADE, ease((y - 208) / 38) * 0.14);
          } else if (kind === 'ear') {
            const conchaShade = bell((y - 192) / 6.0) * bell((z + 2.5) / 4.5) * 0.28;
            rgb = mix3(SKIN, SKIN_SHADE, conchaShade);
            const studDist = Math.hypot(y - 206.0, z - 0.6);
            if (x > 44.5 && studDist < 2.5) {
              const studCore = 1 - ease((studDist - 1.15) / 0.45);
              const studRing = bell((studDist - 1.65) / 0.45);
              rgb = mix3(rgb, EAR_STUD_RIM, studRing * 0.85);
              rgb = mix3(rgb, EAR_STUD, studCore);
            }
          } else if (kind === 'limbBack') {
            rgb = mix3(SKIN, SKIN_SHADE, ease((u - 0.62) / 0.38) * 0.44);
          } else {
            rgb = evalSolBodyColor(name, sign, x, y, z, u);
          }

          pts.push([sign * x, y, z]);
          rgbs.push(rgb);
        }
      }
      batches.push({ name, pts, rgbs, size: step });
    }
  }

  // =========================================================================
  // 1. TRUE SOL ANIME HEAD (Pixel-measured from FRONT_BALD & SIDE_BALD!)
  //    Crown y = 104, Eye center y = 188, Nose tip y = 207 (z = 60.5), Chin y = 247
  //    Cheek/temple width = +-49.5, Cranium depth = +57..-58.5
  // =========================================================================
  stroke(
    'Rosto',
    [
      [104.0, 0, 0.2, 1.2, 0.0, 2.6, -0.2, 4.0, -0.5, 5.1, -1.0, 6.0, -1.5, 6.7, -2.2],
      [110.0, 0, 21.5, 4.2, 21.0, 8.4, 19.8, 12.6, 17.8, 16.4, 14.5, 19.2, 9.8, 20.8, 2.6],
      [120.0, 0, 38.0, 7.2, 37.3, 14.4, 35.2, 21.6, 31.6, 28.0, 25.6, 32.6, 16.2, 35.5, 2.6],
      [134.0, 0, 49.0, 9.2, 48.2, 18.4, 45.8, 27.6, 41.4, 35.6, 33.8, 41.4, 21.5, 45.0, 2.2],
      [152.0, 0, 55.2, 10.0, 54.4, 20.2, 51.8, 30.2, 47.0, 39.2, 38.4, 45.5, 24.4, 49.2, 1.4],
      [170.0, 0, 56.6, 10.0, 56.0, 20.4, 53.6, 30.6, 48.8, 39.6, 40.0, 45.8, 25.4, 49.5, 1.6],
      [186.0, 0, 54.8, 9.4, 54.4, 19.8, 52.4, 29.8, 48.4, 38.4, 40.2, 44.2, 26.2, 47.2, 3.0],
      [196.0, 0, 56.8, 7.2, 55.0, 18.8, 52.6, 28.6, 48.6, 36.8, 40.6, 42.2, 26.8, 45.0, 4.0],
      [204.0, 0, 60.4, 4.4, 56.0, 17.4, 53.0, 27.4, 48.8, 35.2, 40.8, 40.2, 27.2, 42.8, 5.4],
      [209.5, 0, 61.6, 4.0, 56.6, 16.4, 53.0, 26.2, 48.4, 33.6, 40.4, 38.4, 27.6, 40.8, 6.8],
      [215.5, 0, 56.4, 4.8, 54.8, 15.4, 51.8, 24.4, 47.2, 31.2, 39.4, 35.8, 28.0, 38.2, 9.0],
      [221.0, 0, 54.8, 5.2, 53.8, 14.4, 51.0, 22.8, 46.2, 29.2, 38.6, 33.4, 28.4, 35.6, 11.4],
      [227.5, 0, 54.6, 5.0, 53.4, 12.8, 50.2, 19.8, 44.8, 25.4, 37.4, 29.0, 28.8, 31.0, 14.8],
      [233.5, 0, 51.6, 4.1, 50.6, 10.2, 47.8, 15.8, 43.0, 20.2, 36.6, 23.2, 29.4, 24.8, 19.8],
      [239.0, 0, 48.8, 3.0, 48.0, 7.2, 45.8, 11.2, 42.2, 14.2, 37.0, 16.4, 31.0, 17.6, 25.0],
      [243.5, 0, 47.2, 1.8, 46.6, 4.2, 45.0, 6.4, 42.2, 8.2, 38.4, 9.4, 34.0, 10.1, 29.8],
      [246.2, 0, 45.2, 0.8, 44.8, 1.6, 43.8, 2.5, 42.6, 3.3, 40.8, 3.9, 38.5, 4.2, 36.0],
      [247.8, 0, 43.4, 0.2, 43.3, 0.4, 43.1, 0.6, 42.9, 0.8, 42.6, 1.0, 42.2, 1.1, 41.6],
    ],
    0.44,
    'face'
  );

  stroke(
    'Crânio',
    [
      [104.0, 6.7, -2.2, 5.1, -2.8, 3.1, -3.5, 0, -3.8],
      [110.0, 20.8, 2.6, 18.2, -9.2, 12.0, -19.2, 0, -23.5],
      [120.0, 35.5, 2.6, 31.8, -17.6, 21.8, -35.0, 0, -41.5],
      [134.0, 45.0, 2.2, 41.0, -25.6, 28.0, -44.6, 0, -51.2],
      [152.0, 49.2, 1.4, 45.2, -32.2, 30.8, -51.5, 0, -57.4],
      [170.0, 49.5, 1.6, 45.4, -33.8, 31.0, -53.2, 0, -58.8],
      [186.0, 47.0, 3.0, 43.0, -31.2, 29.4, -50.2, 0, -56.0],
      [196.0, 44.6, 4.0, 40.6, -28.0, 27.6, -46.2, 0, -52.4],
      [204.0, 42.2, 5.4, 38.0, -24.2, 25.8, -41.4, 0, -47.2],
      [209.5, 40.2, 6.8, 35.8, -20.4, 24.0, -36.8, 0, -42.8],
      [215.5, 37.4, 9.0, 33.2, -16.0, 22.4, -32.8, 0, -40.0],
      [221.0, 34.4, 11.4, 30.2, -12.0, 20.8, -29.8, 0, -38.0],
      [227.5, 30.4, 14.8, 26.6, -6.6, 18.8, -25.4, 0, -36.0],
      [233.5, 24.8, 19.8, 21.4, 2.0, 15.2, -17.4, 0, -33.0],
      [239.0, 17.6, 25.0, 15.0, 12.2, 10.8, -5.6, 0, -22.2],
      [243.5, 10.1, 29.8, 8.6, 22.2, 6.2, 10.2, 0, -0.5],
      [246.2, 4.2, 36.0, 3.3, 32.4, 2.1, 27.6, 0, 23.6],
      [247.8, 1.1, 41.6, 0.7, 41.0, 0.4, 40.4, 0, 40.0],
    ],
    0.58,
    'skull'
  );

  // Smooth crown top cap (zero concentric ring artifacts)
  {
    const crownPts = [];
    const crownRgbs = [];
    for (let cx = -23; cx <= 23; cx += 0.50) {
      for (let cz = -26; cz <= 24; cz += 0.50) {
        const rx = cx / 21.2;
        const rz = (cz + 1.0) / 22.8;
        const r2 = rx * rx + rz * rz;
        if (r2 > 1.04) continue;
        const cy = 103.8 + 6.1 * Math.pow(r2, 1.06);
        crownPts.push([cx, cy, cz]);
        crownRgbs.push([...SKIN]);
      }
    }
    batches.push({ name: 'Crânio', pts: crownPts, rgbs: crownRgbs, size: 0.56 });
  }

  // Ears positioned cleanly at Sol's measured y = 178..212 (x reaching 55.2 in FRONT_BALD!)
  stroke(
    'Orelhas',
    [
      [178, 45.2, 4, 48.6, 0, 51.8, -5, 53.8, -10],
      [189, 44.0, 8, 49.4, 2, 53.6, -6, 55.6, -13],
      [200, 42.0, 9, 47.4, 3, 51.6, -6, 53.6, -13],
      [211, 39.6, 8, 43.8, 3, 47.0, -3, 48.8, -9],
    ],
    0.44,
    'ear'
  );

  // =========================================================================
  // 2. TRUE SOL ATHLETIC HOURGLASS TORSO (Measured from FRONT_BALD & SIDE_BALD!)
  //    - Neck: x = +-23.5 (y = 248..266)
  //    - Full Projected Bust: frontZ = 77.5 (y = 356..372), chest width = +-71
  //    - Cinched Athletic Waist: x = +-53.5 (y = 446..464)
  //    - Wide Curvy Hips & Rounded Glutes: x = +-106.5 (y = 602), backZ = -65 (y = 572)!
  // =========================================================================
  const torso = [
    [220, 0, 16, 8, 15, 15.5, 12, 21.5, 4, 23.8, -4, 20.5, -21, 0, -33],
    [248, 0, 16.5, 8.5, 15.5, 16.5, 12.5, 22.8, 3, 24.6, -7, 20.8, -25, 0, -35],
    [268, 0, 18.5, 10.5, 17.5, 21.5, 13, 29.8, 3, 36.2, -10, 29.2, -30, 0, -40],
    [286, 0, 24, 16, 23, 35, 17, 56, 5, 73, -11, 56, -40, 0, -48],
    [306, 0, 36, 24, 37, 51, 30, 77, 11, 91, -12, 74, -46, 0, -53],
    [336, 0, 54, 28, 63, 55, 48, 76, 15, 88, -10, 72, -45, 0, -52],
    [364, 0, 62, 31, 77.5, 55, 65, 71, 18, 77, -8, 63, -43, 0, -49],
    [388, 0, 54, 27, 65.5, 48, 54, 62, 16, 68, -6, 54, -40, 0, -46],
    [412, 0, 44, 22, 47.0, 41, 39, 55, 14, 61, -5, 48, -37, 0, -43],
    [448, 0, 42, 20, 41.5, 36, 33, 46, 12, 53.5, -4, 42, -35, 0, -41],
    [484, 0, 45, 23, 44.5, 43, 36, 56, 13, 64.5, -5, 52, -38, 0, -44],
    [518, 0, 50, 28, 49.0, 53, 41, 71, 15, 81.5, -7, 66, -46, 0, -52],
    [554, 0, 54, 31, 53.0, 60, 45, 83, 17, 94.5, -9, 78, -56, 0, -62],
    [584, 0, 54, 32, 53.0, 63, 46, 89, 18, 102.5, -10, 85, -60, 0, -66],
    [608, 0, 48, 26, 47.5, 55, 40, 82, 16, 104.5, -10, 82, -57, 0, -63],
    [624, 0, 30, 12, 29.0, 24, 24, 37, 13, 45.0, -5, 35, -36, 0, -42],
    [632, 0, 15, 4, 14.0, 7.5, 11.5, 10.5, 6, 13.0, -1, 9.5, -14, 0, -18],
  ];
  const band = (rows, i, j) => rows.map((r) => [r[0], ...r.slice(1 + 2 * i, 1 + 2 * j)]);
  stroke('Tronco', band(torso, 0, 5), 0.74, 'front');
  stroke('Flancos', band(torso, 4, 6), 0.78, 'profile');
  stroke('Costas', band(torso, 5, 7), 0.78, 'back');

  // =========================================================================
  // 3. TRUE SOL ATHLETIC LEGS & WIDE STANCE (Measured directly from FRONT_BALD & SIDE_BALD!)
  //    - Upper Thigh peak (y = 608): [6..107] (width = 101!)
  //    - Knee (y = 806): [43..96] (centered at x = 69.5!)
  //    - Athletic Calf peak (y = 878): [52..111.5] (outer curve flare + deep gastrocnemius backZ = -50!)
  //    - Ankle junction (y = 1018..1036): [73..107] (centered at x = 90.0, matching Sol Feet!)
  // =========================================================================
  const leg = [
    [572, 26, 4, 46, 28, 68, 36, 90, 21, 102.5, -8, 86, -48, 48, -45],
    [608, 6.5, 8, 32, 44, 59, 54, 88, 30, 106.8, -9, 89, -59, 32, -54],
    [644, 9.5, 7, 34, 42, 59, 52, 86, 28, 103.8, -9, 86, -54, 33, -49],
    [680, 15.5, 6, 37, 39, 60, 48, 84, 26, 100.8, -8, 83, -46, 36, -42],
    [716, 23.5, 5, 42, 36, 61, 44, 82, 23, 96.4, -6, 80, -37, 42, -34],
    [752, 31.0, 4, 46, 32, 62, 39, 79, 20, 91.2, -5, 76, -30, 46, -28],
    [788, 37.2, 3, 50, 29, 65, 36, 81, 18, 91.5, -6, 78, -28, 50, -26],
    [806, 42.8, 1, 56, 26, 70, 32, 85, 15, 95.4, -8, 82, -30, 56, -28],
    [842, 48.5, -5, 63, 15, 78, 21, 94, 8, 106.5, -14, 92, -42, 63, -38],
    [878, 52.0, -10, 67, 10, 82, 17, 99, 5, 111.5, -18, 96, -50, 67, -45],
    [914, 60.5, -13, 72, 6, 85, 12.5, 99, 2, 109.0, -18, 95, -48, 72, -43],
    [950, 68.5, -13, 77, 2, 87, 7.5, 97, -1, 105.4, -16, 94, -41.5, 77, -37],
    [986, 73.5, -12, 81, 0, 89, 5.2, 97, -2, 103.8, -15, 94, -37.0, 81, -34],
    [1018, 73.0, -11, 81, 2, 90, 8.0, 99, 0, 107.0, -14, 96, -35.3, 81, -33],
    [1036, 72.6, -10, 81, 6, 91, 16.0, 101, 4, 109.5, -13, 98, -36.5, 81, -34],
  ];
  stroke('Pernas', band(leg, 0, 5), 0.76, 'legFront');
  stroke('Pernas · reverso', leg.map((r) => [r[0], ...r.slice(9), ...r.slice(1, 3)]), 0.76, 'legRear');

  // =========================================================================
  // 4. TRUE SOL ATHLETIC ARMS (Measured directly from FRONT_BALD & FRONT_HAIR!)
  //    - Fuller sculpted deltoids ([64..104] at y = 306..356)
  //    - Strong athletic biceps & elbows ([75..115] at y = 428..448)
  //    - Sculpted muscular forearms ([86..136] at y = 482..518)
  //    - Seamless wrist junction ([121..150.5] at y = 590..604 -> Sol Hands!)
  // =========================================================================
  const arm = [
    [282, 63, 2, 70, 10, 80, 13, 89, 8, 93, -3, 87, -13, 77, -16, 67, -11],
    [296, 65, 2, 73, 13, 85, 16, 95, 10, 99, -4, 93, -18, 81, -21, 70, -14],
    [318, 67, 1, 76, 15, 88, 19, 99, 12, 103.5, -4, 96, -21, 84, -24, 72, -16],
    [346, 70, 0, 78, 14, 89, 18, 99, 11, 104.2, -4, 97, -20, 86, -23, 75, -15],
    [376, 72, 0, 80, 13, 91, 17, 101, 10, 106.5, -4, 99, -19, 88, -22, 77, -14],
    [408, 73.5, 0, 82, 13, 93, 17, 104, 10, 109.5, -4, 102, -19, 90, -22, 79, -14],
    [432, 76.5, -1, 85, 12, 95, 16, 106, 9, 112.0, -4, 105, -18, 94, -20, 82, -13],
    [450, 81.0, -1, 89, 12, 99, 15, 110, 8, 116.5, -4, 109, -18, 98, -20, 87, -13],
    [482, 86.0, 0, 96, 14, 108, 18, 121, 10, 129.0, -3, 120, -19, 108, -22, 94, -14],
    [516, 96.5, 1, 106, 14, 117, 17, 129, 9, 136.0, -2, 128, -17, 117, -19, 104, -12],
    [550, 110.0, 2, 118, 13, 127, 15, 136, 8, 141.5, -1, 135, -14, 126, -15, 116, -9],
    [574, 117.5, 2, 124, 12, 132, 14, 140, 7, 146.0, 0, 140, -11, 132, -12, 122, -7],
    [590, 121.0, 2, 127, 12, 136, 14, 145, 7, 150.5, 1, 144, -9, 136, -10, 126, -5],
    [602, 122.0, 2, 128, 12, 137, 13, 146, 7, 152.5, 1, 146, -8, 137, -9, 127, -5],
  ];

  function evalSolArmColor(x, y, z, cx, cz, halfW, halfD) {
    const nx = clamp((x - cx) / Math.max(8, halfW), -1.15, 1.15);
    const nz = clamp((z - cz) / Math.max(8, halfD), -1.15, 1.15);
    const rearShade = ease((-nz - 0.15) / 0.85) * 0.20;
    const deltoidCut = bell((y - (350 - 3.2 * nx)) / 6.0) * ease((nx + 0.1) / 0.72) * ease((nz + 0.35) / 0.75) * 0.28;
    const elbowCrease = bell((y - (448 - 2.0 * nx)) / 2.4) * ease((nz - 0.35) / 0.5) * bell(nx / 0.56) * 0.34;
    const shoulderCapHigh = bell((y - 306) / 15) * ease((nx - 0.25) / 0.65) * ease((nz + 0.2) / 0.7) * 0.32;
    let col = mix3(SKIN, SKIN_SHADE, clamp(rearShade + deltoidCut + elbowCrease, 0, 0.50));
    if (shoulderCapHigh > 0.01) col = mix3(col, SKIN_HIGH, shoulderCapHigh);
    return col;
  }

  function strokeClosedSmooth(name, keys, step, signs = [1, -1]) {
    const xs = keys.map((r) => r[0]);
    const cols = keys.map((r) => r.slice(1));
    const ys = [];
    for (let y = xs[0]; y <= xs[xs.length - 1] + 0.01; y += step) ys.push(y);
    const interp = pchipEval(xs, cols, ys);
    const numRails = cols[0].length / 2;

    for (const sign of signs) {
      const pts = [];
      const rgbs = [];
      for (let yi = 0; yi < ys.length; yi++) {
        const y = ys[yi];
        const row = interp[yi];
        const ctrl = [];
        let minX = Infinity,
          maxX = -Infinity,
          minZ = Infinity,
          maxZ = -Infinity;
        for (let k = 0; k < numRails; k++) {
          const rx = row[2 * k];
          const rz = row[2 * k + 1];
          ctrl.push([rx, rz]);
          if (rx < minX) minX = rx;
          if (rx > maxX) maxX = rx;
          if (rz < minZ) minZ = rz;
          if (rz > maxZ) maxZ = rz;
        }
        const cx = 0.5 * (minX + maxX);
        const cz = 0.5 * (minZ + maxZ);
        const halfW = 0.5 * (maxX - minX);
        const halfD = 0.5 * (maxZ - minZ);

        const fineN = 80;
        const fine = [];
        const arc = new Float64Array(fineN + 1);
        for (let m = 0; m <= fineN; m++) {
          const p = catmullClosedPoint(ctrl, m / fineN);
          fine.push(p);
          if (m > 0) arc[m] = arc[m - 1] + Math.hypot(p[0] - fine[m - 1][0], p[1] - fine[m - 1][1]);
        }
        const total = arc[fineN];
        const count = Math.max(8, Math.ceil(total / step));
        for (let c = 0; c < count; c++) {
          const target = (c / count) * total;
          let seg = 0;
          while (seg < fineN - 1 && target > arc[seg + 1]) seg++;
          const span = Math.max(0.0001, arc[seg + 1] - arc[seg]);
          const frac = (target - arc[seg]) / span;
          const x = fine[seg][0] * (1 - frac) + fine[seg + 1][0] * frac;
          const z = fine[seg][1] * (1 - frac) + fine[seg + 1][1] * frac;
          pts.push([sign * x, y, z]);
          rgbs.push(evalSolArmColor(x, y, z, cx, cz, halfW, halfD));
        }
      }
      batches.push({ name, pts, rgbs, size: step });
    }
  }

  strokeClosedSmooth('Braços e palmas', arm, 0.58);

  // Deposit into ultra-dense sparse 3D spatial grid (10 bytes/record)
  const groups = [];
  const allRecs = [];
  let cursor = 0;

  for (const batch of batches) {
    const pitch = batch.size < 0.5 ? 0.36 : batch.size < 0.65 ? 0.50 : 0.64;
    const map = new Map();
    for (let i = 0; i < batch.pts.length; i++) {
      const [px, py, pz] = batch.pts[i];
      const [r, g, b] = batch.rgbs[i];
      const kx = Math.round(px / pitch);
      const ky = Math.round(py / pitch);
      const kz = Math.round(pz / pitch);
      const key = `${kx}_${ky}_${kz}`;
      let acc = map.get(key);
      if (!acc) {
        acc = [0, 0, 0, 0, 0, 0, 0];
        map.set(key, acc);
      }
      acc[0] += px;
      acc[1] += py;
      acc[2] += pz;
      acc[3] += r;
      acc[4] += g;
      acc[5] += b;
      acc[6] += 1;
    }
    const start = cursor;
    for (const acc of map.values()) {
      const n = acc[6];
      allRecs.push([
        Math.round((acc[0] / n) * 16),
        Math.round((1092 - acc[1] / n) * 16),
        Math.round((acc[2] / n) * 16),
        Math.max(0, Math.min(255, Math.round(acc[3] / n))),
        Math.max(0, Math.min(255, Math.round(acc[4] / n))),
        Math.max(0, Math.min(255, Math.round(acc[5] / n))),
        Math.max(1, Math.min(255, Math.round(Math.max(0.56, batch.size) * 100))),
      ]);
      cursor++;
    }
    groups.push([batch.name, start, cursor]);
  }

  const buf = Buffer.allocUnsafe(allRecs.length * 10);
  for (let i = 0; i < allRecs.length; i++) {
    const off = i * 10;
    const [x, y, z, r, g, b, s] = allRecs[i];
    buf.writeInt16LE(x, off);
    buf.writeInt16LE(y, off + 2);
    buf.writeInt16LE(z, off + 4);
    buf.writeUInt8(r, off + 6);
    buf.writeUInt8(g, off + 7);
    buf.writeUInt8(b, off + 8);
    buf.writeUInt8(s, off + 9);
  }

  fs.mkdirSync(path.dirname(OUT_BIN), { recursive: true });
  fs.writeFileSync(OUT_BIN, buf);
  fs.writeFileSync(OUT_GROUPS, JSON.stringify(groups));
  console.log(
    `Generated Sol Original spatial pigment (sheet-measured, alpha=0.5): ${allRecs.length} points (${(buf.length / 1024 / 1024).toFixed(2)} MB), ${groups.length} groups`
  );
}

generateSolOriginal();
