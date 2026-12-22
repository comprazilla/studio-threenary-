/**
 * Corpo atlético e esguio 3D da Luna — remedido 1:1 pixel a pixel nas 3 folhas reais:
 * `luna_frente_careca.png`, `luna_perfil.png` e `luna_costa.png` (1000×1800).
 *
 * Correção estrutural anti-caixote:
 *  - Seção transversal oval orgânica (ZERO cantos achatados tipo caixa de sapato!)
 *  - Profundidade Z REAL de `luna_perfil.png` (separando braços e cabelo do tronco!):
 *      * Busto (`y=516`): `zB=-18 .. zF=+166` (não `-86`!)
 *      * Cintura nua (`y=678`): `zB=+12 .. zF=+124` (depth = 112px, lordose lombar real!)
 *      * Quadril/glúteo (`y=880`): `zB=-86 .. zF=+130` (curva redonda feminina!)
 *  - Ombros em rampa feminina suave (trapézio -> deltóide redondo)
 *  - Coxas, joelhos, panturrilhas e braços esguios 1:1 com a referência!
 */
import {
  PchipMulti, CubicSpline1D, periodicSection, fade, bell, clamp, mix3,
} from './math_png.mjs';
import { LUNA_PAL, paintLunaSkin } from './paleta.mjs';

export const FRONT_X = 502.0;
export const PROF_U = 492.0;
export const CROWN_Y = 67.0;
export const SOLE_Y = 1795.0;
export const UNIT = 1.66 / 1000;
export const SCALE = 1.66 / (SOLE_Y - CROWN_Y);

// Tabela exata do tronco remedida em `luna_perfil.png` (sem braço!) e `luna_frente_careca.png`:
// [y, halfWidth, zFront, zBack, zCenter]
export const TORSO_TABLE = [
  [272,  32,  34, -40,  -3],
  [306,  33,  38, -38,   0],
  [334,  36,  42, -36,   3],
  [356,  46,  48, -32,   8],
  [378,  76,  56, -30,  13],
  [400, 120,  68, -26,  21],
  [432, 124,  92, -24,  32],
  [470, 118, 134, -22,  36],
  [516, 114, 162, -20,  40],
  [552, 110, 156, -24,  36],
  [588, 102, 134, -24,  34],
  [616,  97, 128, -14,  38],
  [648,  92, 126,  10,  56],
  [678,  90, 124,  12,  56],
  [712,  99, 128,  -4,  48],
  [752, 119, 134, -30,  34],
  [796, 144, 136, -54,  22],
  [840, 159, 132, -74,  14],
  [880, 167, 129, -82,  12],
  [916, 165, 123, -76,  18],
  [934, 152, 108, -58,  22],
  [944,  40,  56, -16,  22],
];

// Seção orgânica oval-anatômica compartilhada entre corpo e roupa (ZERO caixote!)
export const TORSO_RAILS = [
  [0.00,  1.00],
  [0.24,  0.97],
  [0.48,  0.88],
  [0.71,  0.71],
  [0.89,  0.46],
  [0.98,  0.18],
  [1.00,  0.00],
  [0.96, -0.26],
  [0.85, -0.52],
  [0.66, -0.76],
  [0.40, -0.92],
  [0.16, -0.99],
  [0.00, -0.97],
];

// Estação exata do pulso exportada para `extremos.mjs` eliminar degrau na mão nua!
export const WRIST_STATION = { x: 266, y: 906, z: -12, rx: 17, rzF: 17, rzB: 18 };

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

export function buildTorsoCrossSection(nHalf = 65) {
  const ks = TORSO_RAILS.map((_, i) => i);
  const csRx = new CubicSpline1D(ks, TORSO_RAILS.map(p => p[0]));
  const csRz = new CubicSpline1D(ks, TORSO_RAILS.map(p => p[1]));
  const rxArr = new Float64Array(nHalf), rzArr = new Float64Array(nHalf);
  for (let j = 0; j < nHalf; j++) {
    const u = (TORSO_RAILS.length - 1) * j / (nHalf - 1);
    rxArr[j] = csRx.eval(u);
    rzArr[j] = csRz.eval(u);
  }
  return { rxArr, rzArr, nHalf, nCols: nHalf * 2 - 1 };
}

export function evalTorsoRelief(w, f, b, c, y, rx, rz, sign, offOut = 0) {
  const absX = (w + offOut) * rx;
  const x = sign * absX;
  let z = c + (rz > 0 ? (f + offOut - c) : (c - (b - offOut))) * rz;
  const spot = (cx, cy, sx, sy) => bell((absX - cx) / sx) * bell((y - cy) / sy);
  // Busto com duas cúpulas macias e decote central escavado (f já inclui o pico frontal!)
  z += fade(rz / 0.35) * (
    10 * spot(48, 520, 40, 46)
    - 15 * spot(0, 520, 16, 46)
    - 8 * spot(52, 588, 42, 16)
    + 3.2 * spot(54, 396 - 0.08 * absX, 42, 6.5)
    + 2.4 * spot(22, 650, 14, 34)
    - 3.4 * spot(0, 686, 4.4, 7.0)
  );
  // Costas: sulco espinhal delicado, escápulas suaves e divisão natural do glúteo
  z += fade(-rz / 0.42) * (
    6.5 * spot(0, 622, 11, 130)
    - 5.0 * spot(48, 478, 30, 44)
    + 9.5 * spot(0, 882, 11, 52)
    - 7.5 * spot(52, 876, 42, 50)
  );
  return [x, y, z];
}

export function buildCorpo(emit) {
  // ---- 1. PESCOÇO + TRONCO ----
  const { ys: th, vals: td } = sampleHeights(TORSO_TABLE, 3.0);
  const { rxArr, rzArr, nHalf, nCols } = buildTorsoCrossSection(65);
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
      const pt = evalTorsoRelief(w, f, b, c, hY, rx, rz, sign, 0);
      const absX = Math.abs(pt[0]);
      const y = hY + 3.5 * bell((hY - 388) / 18) * bell(absX / 36);
      const idx = (i * nCols + jFull) * 3;
      torsoPos[idx] = pt[0]; torsoPos[idx + 1] = y; torsoPos[idx + 2] = pt[2];

      const spot = (cx, cy, sx, sy) => bell((absX - cx) / sx) * bell((y - cy) / sy);
      let rgb = paintLunaSkin(pt[0], y, pt[2], rz, 0);
      const chinShadow = bell((y - 328) / 22) * fade((rz + 0.1) / 0.8);
      const clavHi = spot(48, 394, 38, 10) * fade(rz / 0.4);
      const sternalHollow = spot(0, 404, 12, 12) * fade(rz / 0.5);
      const bustUnder = spot(52, 592, 42, 14) * fade(rz / 0.4);
      const absSide = spot(38, 652, 13, 36) * fade(rz / 0.5);
      const navel = spot(0, 686, 4.8, 7.6) * fade(rz / 0.5);
      const spineGroove = spot(0, 636, 12, 145) * fade(-rz / 0.5);
      const ao = clamp(
        0.44 * chinShadow + 0.18 * sternalHollow + 0.24 * bustUnder
        + 0.18 * absSide + 0.30 * navel + 0.22 * spineGroove,
        0, 0.58,
      );
      rgb = mix3(rgb, LUNA_PAL.skinDeep, ao);
      rgb = mix3(rgb, LUNA_PAL.skinLight, 0.34 * clavHi);
      torsoCol[idx] = rgb[0]; torsoCol[idx + 1] = rgb[1]; torsoCol[idx + 2] = rgb[2];
    }
  }
  emit('colo.base', torsoPos, torsoCol, nRows, nCols);

  // ---- 2. BRAÇOS ESGUIOS EM A-POSE (deltóide cheio, cotovelo suave e costura fechada N+1!) ----
  const armTable = [
    [388,  74, 132,  14, 24, 26],
    [406,  80, 158,  10, 34, 36],
    [442,  86, 174,   3, 35, 37],
    [492, 102, 182,  -9, 32, 34],
    [556, 122, 189, -22, 30, 32],
    [620, 138, 198, -34, 28, 30],
    [676, 154, 212, -41, 27, 28],
    [732, 174, 229, -37, 26, 27],
    [796, 199, 249, -28, 24, 25],
    [856, 225, 268, -19, 20, 21],
    [906, 248, 284, -12, 17, 18],
    [916, 252, 280, -12, 14, 15],
  ];
  const { ys: ah, vals: ad } = sampleHeights(armTable, 3.2);
  const armN = 40, armCols = armN + 1;
  const armSec = periodicSection([
    [1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71],
    [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71],
  ], armN);

  for (const s of [-1, 1]) {
    const pos = new Float64Array(ah.length * armCols * 3);
    const col = new Float64Array(ah.length * armCols * 3);
    for (let i = 0; i < ah.length; i++) {
      const y = ah[i];
      const [xIn, xOut, zc, rF, rB] = ad[i];
      const cx = (xIn + xOut) * 0.5, rx = (xOut - xIn) * 0.5;
      for (let k = 0; k < armCols; k++) {
        const kw = k % armN;
        const u = armSec[0][kw], v = armSec[1][kw];
        const x = s * (cx + rx * u);
        const z = zc + (v > 0 ? rF : rB) * v;
        const idx = (i * armCols + k) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        const rgb = paintLunaSkin(x, y, z, v, bell((y - 676) / 28) * 0.16 * fade(-v / 0.5));
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('braco.' + (s < 0 ? 'E' : 'D'), pos, col, ah.length, armCols);
  }

  // ---- 3. PERNAS ESGUIAS & ATLÉTICAS (1:1 com `luna_perfil.png` e costura fechada N+1!) ----
  const legTable = [
    [ 928,   6, 166,  22, 86, 78],
    [ 968,  14, 168,  26, 74, 68],
    [1040,  24, 166,  28, 70, 66],
    [1120,  36, 156,  24, 60, 58],
    [1200,  48, 148,  16, 44, 42],
    [1280,  58, 144, -10, 32, 32],
    [1360,  70, 164, -22, 42, 46],
    [1440,  82, 160, -27, 42, 44],
    [1520,  92, 152, -25, 33, 34],
    [1600,  98, 148, -20, 25, 26],
    [1648,  98, 146, -16, 24, 25],
    [1694,  98, 144, -14, 24, 25],
  ];
  const { ys: lh, vals: ld } = sampleHeights(legTable, 4.0);
  const legN = 40, legCols = legN + 1;
  const legSec = periodicSection([
    [1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71],
    [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71],
  ], legN);

  for (const s of [-1, 1]) {
    const pos = new Float64Array(lh.length * legCols * 3);
    const col = new Float64Array(lh.length * legCols * 3);
    for (let i = 0; i < lh.length; i++) {
      const y = lh[i];
      const [xIn, xOut, zc, rF, rB] = ld[i];
      const cx = (xIn + xOut) * 0.5, rx = (xOut - xIn) * 0.5;
      for (let k = 0; k < legCols; k++) {
        const kw = k % legN;
        const u = legSec[0][kw], v = legSec[1][kw];
        const x = s * (cx + rx * u);
        const kneeBump = bell((y - 1272) / 30) * fade(v / 0.4) * bell(u / 0.6) * 4.0;
        const z = zc + (v > 0 ? rF : rB) * v + kneeBump;
        const idx = (i * legCols + k) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        const kneeAO = bell((y - 1280) / 36) * 0.14;
        const rgb = paintLunaSkin(x, y, z, v, kneeAO);
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('perna.' + (s < 0 ? 'E' : 'D'), pos, col, lh.length, legCols);
  }
}
