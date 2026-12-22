/**
 * Etapa 3 (volume): Corpo anatômico 3D da Aventureira Careca (PCHIP + CubicSpline)
 * 100% REPINTADO PROCEDURALMENTE (zero cópia de pixels do PNG!).
 */
import {
  PchipMulti, CubicSpline1D, periodicSection, fade, bell, clamp, mix3,
} from './math_png.mjs';
import { PAL, paintBodySkin } from './pincel.mjs';

export const FRONT_X = 531.0;
export const PROF_U = 536.0;
export const CROWN_Y = 301.0;
export const SOLE_Y = 1698.0;
export const UNIT = 1.68 / 971;
export const SCALE = 1.66 / (SOLE_Y - CROWN_Y);

function sampleHeights(table, stepY) {
  const ys = [];
  for (let i = 0; i < table.length - 1; i++) {
    const y0 = table[i][0], y1 = table[i + 1][0];
    const n = Math.max(2, Math.ceil((y1 - y0) / stepY));
    for (let k = 0; k < n; k++) ys.push(y0 + (y1 - y0) * k / n);
  }
  ys.push(table[table.length - 1][0]);
  const spline = new PchipMulti(table);
  return { ys, vals: ys.map(y => spline.eval(y)) };
}

export function buildCorpo(emit) {
  // ---- 1. PESCOÇO + TRONCO (y = 468 .. 1052 — topo encaixado dentro da base do crânio!) ----
  const torsoTable = [
    [468,  34,  20, -45, -13],
    [495,  36,  24, -46, -12],
    [515,  37,  26, -48, -12],
    [535,  42,  26, -54, -14],
    [555,  76,  36, -68, -16],
    [575, 120,  52, -78, -14],
    [600, 134,  68, -84, -10],
    [630, 128,  86, -86,  -6],
    [665, 116, 104, -84,  -2],
    [695, 110, 108, -80,   2],
    [730, 102,  94, -76,   4],
    [765,  93,  86, -74,   4],
    [800,  89,  84, -74,   3],
    [840,  98,  86, -78,   0],
    [885, 114,  88, -88,  -4],
    [930, 126,  86, -98,  -8],
    [975, 124,  78, -96,  -8],
    [1015, 98,  66, -76,  -5],
    [1044, 24,  40, -34,   2],
    [1052,  4,  22, -16,   2],
  ];
  const { ys: th, vals: td } = sampleHeights(torsoTable, 2.8);
  const rails = [
    [0, 1], [0.24, 0.99], [0.53, 0.92], [0.78, 0.71], [0.94, 0.39],
    [1, 0], [0.95, -0.42], [0.77, -0.77], [0.46, -0.96], [0.18, -1], [0, -0.97],
  ];
  const ks = rails.map((_, i) => i);
  const csRx = new CubicSpline1D(ks, rails.map(p => p[0]));
  const csRz = new CubicSpline1D(ks, rails.map(p => p[1]));
  const nHalf = 65;
  const rxArr = new Float64Array(nHalf), rzArr = new Float64Array(nHalf);
  for (let j = 0; j < nHalf; j++) {
    const u = 10 * j / (nHalf - 1);
    rxArr[j] = csRx.eval(u);
    rzArr[j] = csRz.eval(u);
  }

  const nCols = nHalf * 2 - 1;
  const nRows = th.length;
  const torsoPos = new Float64Array(nRows * nCols * 3);
  const torsoCol = new Float64Array(nRows * nCols * 3);

  for (let i = 0; i < nRows; i++) {
    const hY = th[i];
    const [w, f, b, c] = td[i];
    for (let jFull = 0; jFull < nCols; jFull++) {
      const isLeft = jFull < nHalf - 1;
      const j = isLeft ? (nHalf - 1 - jFull) : (jFull - (nHalf - 1));
      const sign = isLeft ? -1 : 1;
      const rx = rxArr[j], rz = rzArr[j];
      const absX = w * rx;
      const x = sign * absX;
      let z = c + (rz > 0 ? (f - c) : (c - b)) * rz;
      let y = hY;
      y += 5 * bell((y - 575) / 24) * bell(absX / 40);
      y -= 18 * bell((y - 1015) / 36) * fade(absX / 96);
      const spot = (cx, cy, sx, sy) => bell((absX - cx) / sx) * bell((y - cy) / sy);
      z += fade(rz / 0.44) * (
        16 * spot(52, 688, 42, 40)
        - 7 * spot(0, 685, 16, 42)
        - 6 * spot(52, 732, 42, 10)
        + 3.5 * spot(58, 578 - 0.06 * absX, 46, 6)
        - 3.0 * spot(0, 825, 4.5, 6.5)
      );
      z += fade(-rz / 0.55) * (
        6 * spot(0, 720, 10, 130)
        - 6 * spot(56, 645, 34, 48)
        - 13 * spot(54, 948, 42, 48)
      );

      const idx = (i * nCols + jFull) * 3;
      torsoPos[idx] = x; torsoPos[idx + 1] = y; torsoPos[idx + 2] = z;

      // Pintura 100% procedural da pele do colo e tronco (clavícula iluminada + sombra suave do queixo!)
      let rgb = paintBodySkin(x, y, z, rz, 0);
      const chinShadow = bell((y - 512) / 19) * fade((rz + 0.1) / 0.8);
      const clavHi = spot(42, 576, 36, 9) * fade(rz / 0.4);
      const sternalHollow = spot(0, 586, 12, 10) * fade(rz / 0.5);
      const bustUnder = spot(52, 734, 42, 12) * fade(rz / 0.4);
      const spineGroove = spot(0, 720, 12, 130) * fade(-rz / 0.5);
      rgb = mix3(rgb, PAL.skinDeep, clamp(0.46 * chinShadow + 0.18 * sternalHollow + 0.20 * bustUnder + 0.14 * spineGroove, 0, 0.62));
      rgb = mix3(rgb, PAL.skinLight, 0.34 * clavHi);
      torsoCol[idx] = clamp(rgb[0], 0, 255); torsoCol[idx + 1] = clamp(rgb[1], 0, 255); torsoCol[idx + 2] = clamp(rgb[2], 0, 255);
    }
  }

  const kSplit = th.findIndex(v => v >= 635);
  const coloRows = kSplit + 1;
  const coloPos = torsoPos.subarray(0, coloRows * nCols * 3);
  const coloCol = torsoCol.subarray(0, coloRows * nCols * 3);
  const coloVestir = new Float64Array(coloPos.length);
  for (let i = 0; i < coloRows; i++) {
    for (let j = 0; j < nCols; j++) {
      const idx = (i * nCols + j) * 3;
      const x = coloPos[idx], y = coloPos[idx + 1], z = coloPos[idx + 2];
      const ax = Math.abs(x);
      const vBound = Math.max(18, 46 - (y - 548) * 0.45);
      const underStrap = fade((y - 546) / 10) * fade((ax - vBound) / 8);
      const underChest = fade((y - 596) / 10);
      const underBack = fade((y - 546) / 10) * fade((-z - 6) / 12);
      const m = Math.max(underStrap, underChest, underBack);
      coloVestir[idx] = -x * 0.16 * m;
      coloVestir[idx + 1] = 2.0 * m;
      coloVestir[idx + 2] = -z * 0.26 * m;
    }
  }
  emit('colo.base', coloPos, coloCol, coloRows, nCols, null, { vestir: coloVestir });

  const trRows = nRows - kSplit;
  emit('tronco.base', torsoPos.subarray(kSplit * nCols * 3), torsoCol.subarray(kSplit * nCols * 3), trRows, nCols);

  // ---- 2. BRAÇOS EM A-POSE ----
  const armTable = [
    [560,  94, 126, -14, 14, 16],
    [574,  96, 148, -14, 29, 33],
    [600, 100, 162, -14, 38, 42],
    [635, 114, 174, -18, 36, 40],
    [675, 130, 188, -22, 33, 37],
    [720, 146, 202, -28, 30, 34],
    [765, 164, 218, -34, 28, 32],
    [795, 176, 232, -34, 29, 31],
    [835, 192, 248, -30, 27, 29],
    [880, 212, 264, -24, 24, 25],
    [918, 228, 276, -20, 21, 22],
    [952, 241, 281, -18, 19, 20],
    [968, 244, 282, -18, 18, 19],
  ];

  // ---- 3. PERNAS (tornozelo encaixado com continuidade exata em pe.arco a partir de y=1586) ----
  const legTable = [
    [935,  22, 120,  -8, 58, 72],
    [975,  12, 128,  -8, 68, 80],
    [1015,  8, 132,  -8, 72, 82],
    [1060,  8, 134,  -6, 70, 74],
    [1120, 14, 136,  -4, 65, 68],
    [1160, 20, 134,  -4, 60, 62],
    [1210, 28, 126,  -5, 54, 54],
    [1260, 33, 118,  -7, 48, 48],
    [1308, 39, 117, -14, 45, 48],
    [1355, 42, 125, -26, 44, 52],
    [1408, 39, 129, -38, 44, 54],
    [1460, 47, 123, -42, 40, 48],
    [1510, 57, 116, -42, 35, 42],
    [1552, 63, 109, -40, 31, 33],
    [1574, 64, 108, -39, 29, 30],
    [1590, 64, 108, -38, 29, 30],
  ];

  const limbControls = [
    [-0.12, 1], [0.43, 0.88], [0.84, 0.53], [1, 0.04], [0.91, -0.48], [0.56, -0.86],
    [0.06, -1], [-0.57, -0.84], [-0.91, -0.48], [-1, 0.09], [-0.78, 0.66],
  ];

  for (const [isArm, table] of [[true, armTable], [false, legTable]]) {
    const { ys: lh, vals: ld } = sampleHeights(table, 3.0);
    const nC = isArm ? 64 : 80;
    const [Xsec, Zsec] = periodicSection(limbControls, nC);
    const cols = nC + 1;
    const rows = lh.length;

    for (const [s, side] of [[-1, 'D'], [1, 'E']]) {
      const pos = new Float64Array(rows * cols * 3);
      const col = new Float64Array(rows * cols * 3);

      for (let i = 0; i < rows; i++) {
        const yBase = lh[i];
        const [li, ro, zc, zf, zb] = ld[i];
        for (let j = 0; j < cols; j++) {
          const jj = j % nC;
          const X = Xsec[jj], Z = Zsec[jj];
          let x = ((li + ro) + (ro - li) * X) * 0.5;
          let z = zc + (Z > 0 ? zf : zb) * Z;
          let y = yBase;
          if (isArm) {
            y -= 8 * X * bell((y - 650) / 55);
            z += 4 * bell((y - 680) / 48) * fade(Z) - 5 * bell((y - 780) / 14) * fade(Z);
          } else {
            z += fade(Z) * (6.5 * bell((y - 1295) / 22) * bell(X / 0.55) + 3.0 * bell((y - 1430) / 85) * bell((X + 0.1) / 0.28));
            z -= fade(-Z) * (7.0 * bell((y - 1415) / 55) * bell((X + 0.25) / 0.40));
          }
          const wx = s * x;
          const idx = (i * cols + j) * 3;
          pos[idx] = wx; pos[idx + 1] = y; pos[idx + 2] = z;

          // Pintura 100% procedural dos membros (calor suave nos joelhos/cotovelos, brilho na tíbia/deltóide!)
          const jointWarm = isArm
            ? 0.26 * bell((y - 785) / 26) * fade(-Z + 0.4)
            : 0.36 * bell((y - 1300) / 34) * fade(Z + 0.2);
          let rgb = paintBodySkin(wx, y, z, Z * 0.85 + X * 0.20, jointWarm);
          if (isArm) {
            const deltoidHi = bell((y - 615) / 38) * fade((X + 0.3) / 0.9) * fade((Z + 0.4) / 0.9);
            const innerShade = fade((-X - 0.15) / 0.75) * 0.24;
            rgb = mix3(rgb, PAL.skinLight, 0.28 * deltoidHi);
            rgb = mix3(rgb, PAL.skinShadow, innerShade);
          } else {
            const shinHi = bell((y - 1425) / 115) * bell((X + 0.05) / 0.42) * fade(Z / 0.55);
            const thighHi = bell((y - 1190) / 68) * bell(X / 0.55) * fade(Z / 0.55);
            const innerLegShade = fade((-X - 0.20) / 0.72) * 0.26;
            const underShortsShade = bell((y - 1148) / 14) * 0.26;
            rgb = mix3(rgb, PAL.skinLight, clamp(0.24 * shinHi + 0.22 * thighHi, 0, 0.35));
            rgb = mix3(rgb, PAL.skinShadow, clamp(innerLegShade + underShortsShade, 0, 0.42));
          }
          col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
        }
      }

      if (isArm) {
        const kOmbro = lh.findIndex(v => v >= 625);
        emit('ombro.' + side, pos.subarray(0, (kOmbro + 1) * cols * 3), col.subarray(0, (kOmbro + 1) * cols * 3), kOmbro + 1, cols);
        emit('braco.' + side, pos.subarray(kOmbro * cols * 3), col.subarray(kOmbro * cols * 3), rows - kOmbro, cols);
      } else {
        const kThigh = lh.findIndex(v => v >= 1130);
        emit('coxaBase.' + side, pos.subarray(0, (kThigh + 1) * cols * 3), col.subarray(0, (kThigh + 1) * cols * 3), kThigh + 1, cols);
        emit('perna.' + side, pos.subarray(kThigh * cols * 3), col.subarray(kThigh * cols * 3), rows - kThigh, cols);
      }
    }
  }
}
