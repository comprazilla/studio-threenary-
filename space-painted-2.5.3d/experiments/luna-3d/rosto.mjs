/**
 * Cabeça e rosto 3D da Luna — reconstruídos 1:1 a partir das folhas 1024×1024
 * (`luna_cabeca_frente.png` e `luna_cabeca_perfil.png`), usando a mesma arquitetura
 * de 5 pontos laterais (`MARCOS_CABECA`) e escultura facial de `aventureira-3d`.
 *
 * Escala uniforme exata entre folha 1024×1024 e corpo 1000×1800:
 *  - Coroa: `HEAD_Y_MIN = 67`   ↔ `v = 144`
 *  - Sobrancelha: `y = 193.5`   ↔ `v = 470`
 *  - Centro da íris: `y = 222.1` ↔ `v = 544`
 *  - Ponta do nariz: `y = 264.1` ↔ `v = 652`
 *  - Linha dos lábios: `y = 282.1` ↔ `v = 698`
 *  - Queixo: `HEAD_Y_MAX = 320` ↔ `v = 796`
 */
import {
  Pchip1D, PchipMulti, smooth, bell, clamp, mix1, mix3, interp1,
} from './math_png.mjs';
import { LUNA_PAL } from './paleta.mjs';

export const HEAD_Y_MIN = 67.0;
export const HEAD_Y_MAX = 320.0;

// Marcos exatos medidos em `luna_cabeca_frente.png` + `luna_cabeca_perfil.png`
// [y, halfWidth, zFront0, zP1, zP2, zP3, zFrontier, zBack]
const MARCOS_CABECA = [
  [ 67.0,  0.5,   4,   4,   4,   4,   4,  -12],
  [ 72.0, 28.0,  34,  31,  26,  16,   2,  -36],
  [ 82.0, 48.0,  58,  54,  46,  30,   2,  -58],
  [ 96.0, 64.0,  78,  73,  62,  42,   2,  -78],
  [114.0, 74.5,  94,  88,  74,  50,   0,  -95],
  [136.0, 81.5, 105,  98,  83,  56,  -2, -106],
  [158.0, 85.0, 111, 104,  88,  60,  -4, -112],
  [180.0, 85.5, 112, 105,  89,  61,  -4, -112],
  [198.0, 84.0, 109, 102,  86,  58,  -3, -108],
  [212.0, 81.0, 104,  96,  82,  55,  -1, -103],
  [222.0, 79.0, 101,  94,  80,  53,   0,  -99],
  [234.0, 77.0,  98,  92,  78,  52,   2,  -93],
  [248.0, 74.0,  99,  93,  79,  52,   4,  -84],
  [262.0, 67.5, 100,  93,  78,  50,   6,  -73],
  [274.0, 59.0,  98,  90,  74,  47,   8,  -64],
  [282.0, 52.5,  97,  88,  72,  45,  10,  -59],
  [292.0, 44.0,  93,  84,  68,  43,  12,  -56],
  [302.0, 34.0,  89,  80,  65,  42,  14,  -54],
  [311.0, 21.0,  85,  76,  62,  42,  18,  -42],
  [317.0,  9.5,  80,  72,  60,  42,  24,  -18],
  [320.0,  0.5,  74,  70,  66,  58,  46,   20],
];

const profileSpline = new PchipMulti(MARCOS_CABECA);
const nucaQSpline = new Pchip1D(
  [0, 0.22, 0.48, 0.72, 0.88, 0.96, 1.0],
  [0, 0.04, 0.16, 0.36, 0.62, 0.85, 1.0],
);

// Perfil lateral do nariz anime delicado (`luna_cabeca_perfil.png`!)
const noseSpline = new Pchip1D(
  [226, 236, 246, 255, 261, 265, 269, 273, 276],
  [ 98,  99, 103, 109, 114, 116, 112, 105,  98],
);

export function skullRow(y) {
  const [w, p0, , , , frontier, back] = profileSpline.eval(clamp(y, HEAD_Y_MIN, HEAD_Y_MAX));
  return { w, front0: p0, frontier, back };
}

export function skullNucaZ(qAbs, y) {
  const [, , , , , frontier, back] = profileSpline.eval(clamp(y, HEAD_Y_MIN, HEAD_Y_MAX));
  return back + (frontier - back) * nucaQSpline.eval(clamp(qAbs, 0, 1));
}

export function frontZ(x, y) {
  const cy = clamp(y, HEAD_Y_MIN, HEAD_Y_MAX);
  const [w, p0, p1, p2, p3, temple] = profileSpline.eval(cy);
  const a = Math.abs(x);
  const f = clamp(a / Math.max(0.5, w), 0, 1);
  const samples = [p0, p1, p2, p3, temple];
  const keys = [0, 0.42, 0.72, 0.92, 1.0];
  const slopes = [0, 1, 2, 3].map(k => (samples[k + 1] - samples[k]) / (keys[k + 1] - keys[k]));
  const deriv = [
    0,
    ...([0, 1, 2].map(k => (2 * slopes[k] * slopes[k + 1]) / Math.min(-1e-6, slopes[k] + slopes[k + 1]))),
    1.18 * slopes[3],
  ];
  let z = p0;
  for (let i = 0; i < 4; i++) {
    const h = keys[i + 1] - keys[i];
    const t = clamp((f - keys[i]) / h, 0, 1);
    z += (samples[i + 1] - samples[i]) * smooth(t)
      + h * t * (1 - t) * ((1 - t) * deriv[i] - t * deriv[i + 1]);
  }

  // Nariz delicado de anime (ponte estreita + pontinha arrebitada!)
  const tNose = smooth((cy - 226) / 8) * smooth((276 - cy) / 5);
  const noseW = interp1(cy, [232, 248, 263, 273], [6.5, 5.2, 6.4, 5.5]);
  z += (noseSpline.eval(clamp(cy, 226, 276)) - p0) * bell(a / noseW) * tNose;

  // Planos anatômicos sutis: órbitas côncavas, arco supraciliar, maçãs do rosto, lábios e queixo!
  const adj = (ax, ay, bx, by) => bell((a - ax) / bx) * bell((cy - ay) / by);
  z += smooth((1 - f) / 0.16) * (
    + 2.0 * adj(7.5, 265, 3.6, 3.0)     // asa nasal sutil
    - 1.0 * adj(6.2, 268.5, 2.0, 1.4)   // sombra narina
    - 4.8 * adj(42.5, 221, 20.5, 13.0)  // cavidade orbital
    + 2.4 * adj(42.0, 195, 22.0, 6.0)   // arco da sobrancelha
    + 3.6 * adj(44.0, 247, 18.0, 12.0)  // maçã do rosto suave
    + 2.4 * adj(5.5, 279.0, 12.5, 2.8)  // lábio superior
    - 1.4 * adj(0, 282.1, 16.5, 1.5)    // fenda labial
    + 2.8 * adj(0, 287.2, 14.0, 3.5)    // almofada lábio inferior
    - 1.8 * adj(0, 297.0, 13.0, 3.8)    // sulco mentolabial
    + 1.6 * adj(0, 306.5, 12.0, 5.0)    // queixo suave
  );
  return z;
}

// Coordenadas exatas dos olhos e lábios da Luna em pixels de `BODY_F` (1:1 com `HEAD_F`!)
export const EYE_CX = 43.0;
export const EYE_HW = 24.5;
export const EYE_CY = 222.1;

// Formato amendoado anime da Luna (canto externo levemente elevado!)
const eyeTopSpline = new Pchip1D(
  [0, 0.14, 0.44, 0.74, 0.92, 1],
  [226.4, 214.0, 209.6, 211.0, 216.2, 220.4],
);
const eyeBotSpline = new Pchip1D(
  [0, 0.14, 0.44, 0.74, 0.92, 1],
  [226.4, 231.0, 233.4, 231.8, 226.6, 220.4],
);

const browCenterSpline = new Pchip1D(
  [16, 24, 34, 44, 54, 62, 68],
  [196.4, 193.6, 191.6, 191.8, 194.2, 197.4, 200.6],
);
const browHalfW = new Pchip1D(
  [16, 24, 34, 44, 54, 62, 68],
  [1.0, 2.5, 2.8, 2.6, 2.1, 1.3, 0.5],
);

// Pintura procedural limpa da cabeça (usada no modo 4 Procedural e proteção de pálpebras!)
function paintSkullSkin(x, y, z) {
  const ax = Math.abs(x);
  const frontness = clamp((z + 100) / 210, 0, 1);
  let col = mix3(LUNA_PAL.skinShadow, LUNA_PAL.skinBase, smooth(frontness * 0.85));
  const crownGlow = smooth((150 - y) / 75) * smooth((z + 20) / 110);
  const foreheadGlow = bell(ax / 34) * bell((y - 148) / 36) * smooth((z - 40) / 55);
  col = mix3(col, LUNA_PAL.skinLight, clamp(crownGlow * 0.34 + foreheadGlow * 0.48, 0, 0.58));
  const templeFalloff = smooth((ax - 56) / 28) * smooth((y - 140) / 90);
  const napeShade = smooth((y - 256) / 56) * smooth((-z + 24) / 62);
  const subChin = smooth((y - 300) / 20) * smooth((80 - z) / 36);
  col = mix3(col, LUNA_PAL.skinShadow, clamp(templeFalloff * 0.24 + napeShade * 0.36, 0, 0.52));
  col = mix3(col, LUNA_PAL.skinDeep, clamp(subChin * 0.46, 0, 0.58));
  return col;
}

function paintFaceProcedural(x, y, z) {
  const a = Math.abs(x);
  let col = paintSkullSkin(x, y, z);
  const faceMask = smooth((z - 20) / 48);
  if (faceMask > 0.001) {
    // Altos-luzes e blush suave anime
    const noseBridgeHi = bell(a / 4.2) * bell((y - 246) / 18) * faceMask;
    const noseTipHi = bell(a / 4.8) * bell((y - 263) / 3.8) * faceMask;
    const chinHi = bell(a / 13) * bell((y - 305) / 8) * faceMask;
    col = mix3(col, LUNA_PAL.skinLight, clamp(0.45 * noseBridgeHi + 0.40 * noseTipHi + 0.38 * chinHi, 0, 0.65));

    const cheekBlush = bell((a - 44) / 20) * bell((y - 248) / 13) * faceMask;
    const noseBlush = bell(a / 10) * bell((y - 266) / 6) * faceMask;
    col = mix3(col, LUNA_PAL.blush, clamp(0.48 * cheekBlush + 0.24 * noseBlush, 0, 0.54));

    const underNose = bell(a / 8.5) * bell((y - 270.5) / 3.0) * faceMask;
    const nostril = bell((a - 5.8) / 2.0) * bell((y - 267.5) / 1.4) * faceMask;
    const underLip = bell(a / 14) * bell((y - 291.5) / 3.8) * faceMask;
    col = mix3(col, LUNA_PAL.skinDeep, clamp(0.32 * underNose + 0.52 * nostril + 0.26 * underLip, 0, 0.65));

    // Dobra sutil da pálpebra superior
    if (a >= 16 && a <= 70 && y >= 198 && y <= 238) {
      const u = clamp((a - (EYE_CX - EYE_HW)) / (EYE_HW * 2), 0, 1);
      const top = eyeTopSpline.eval(u);
      const bot = eyeBotSpline.eval(u);
      const uFade = smooth((a - 16) / 6) * smooth((70 - a) / 6);
      const crease = bell((y - (top - 5.0)) / 1.6) * uFade;
      const lowerRim = bell((y - (bot + 2.0)) / 1.4) * uFade;
      col = mix3(col, LUNA_PAL.skinDeep, clamp(0.42 * crease + 0.26 * lowerRim, 0, 0.54));
    }

    // Sobrancelhas loiro-mel delicadas
    if (a >= 16 && a <= 68 && y >= 186 && y <= 205) {
      const cy = browCenterSpline.eval(clamp(a, 16, 68));
      const hw = browHalfW.eval(clamp(a, 16, 68));
      const d = Math.abs(y - cy) / Math.max(0.4, hw);
      const endFade = smooth((a - 16) / 3.5) * smooth((68 - a) / 3.5);
      const core = (1 - smooth((d - 0.45) / 0.55)) * endFade;
      col = mix3(col, LUNA_PAL.brow, clamp(core * 0.88, 0, 0.90));
    }

    // Lábios pêssego-rosados anime
    const mouthW = 19.0;
    if (a < mouthW + 2 && y >= 274 && y <= 293) {
      const u = a / mouthW;
      const lipY = 282.1 + 1.4 * (u * u - 0.55);
      const upH = 3.8 * Math.max(0, 1 - u * u * 1.06);
      const loH = 5.4 * Math.max(0, 1 - u * u * 1.04);
      const dLip = y < lipY ? (lipY - y) / Math.max(0.5, upH) : (y - lipY) / Math.max(0.5, loH);
      if (dLip < 1.05) {
        const mask = smooth((1.05 - dLip) / 0.35);
        let lCol = y < lipY ? mix3(LUNA_PAL.lipBase, LUNA_PAL.lipDeep, 0.18) : LUNA_PAL.lipBase;
        const hi = bell(a / 6.8) * bell((y - 285.8) / 1.9);
        lCol = mix3(lCol, LUNA_PAL.lipHi, hi * 0.65);
        const line = bell((y - lipY) / 0.85) * (1 - 0.40 * u);
        lCol = mix3(lCol, LUNA_PAL.lipDeep, line * 0.78);
        col = mix3(col, lCol, mask * 0.94);
      }
    }
  }
  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

function mandMove(x, y, z) {
  const mid = smooth((z - 22) / 56);
  const span = Math.pow(Math.max(0, 1 - (x / 20.5) ** 2), 1.15);
  const widen = span * (1 - smooth((y - 282.1) / 22));
  const chinDrop = smooth((y - 282.1) / 22);
  return [
    0.4 * Math.sign(x) * widen,
    (7.4 * widen + 4.0 * chinDrop) * mid,
    (-2.8 * widen - 1.5 * chinDrop) * mid,
  ];
}

function buildEar(emit, sign, name) {
  const nR = 16, nC = 18;
  const pos = new Float64Array(nR * nC * 3);
  const col = new Float64Array(nR * nC * 3);
  for (let r = 0; r < nR; r++) {
    const v = r / (nR - 1);
    const ang = -1.25 + v * 2.60;
    for (let c = 0; c < nC; c++) {
      const u = c / (nC - 1);
      const y = 232 + Math.sin(ang) * (24 + 4 * u);
      const z = -10 - Math.cos(ang) * (13 * u + 2);
      const bowl = -4.2 * bell((u - 0.46) / 0.24) * bell((v - 0.5) / 0.28);
      const rim = 3.0 * smooth((u - 0.72) / 0.28);
      const x = sign * (70 + u * 12.5 + bowl * 0.8 + rim * 0.75);
      const idx = (r * nC + c) * 3;
      pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
      let rgb = mix3(LUNA_PAL.skinBase, LUNA_PAL.blush, 0.18 * (1 - u * 0.4));
      rgb = mix3(rgb, LUNA_PAL.skinDeep, clamp(-bowl * 0.11, 0, 0.42));
      col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
    }
  }
  emit(name, pos, col, nR, nC);

  // Dois pequenos brincos prateados no lóbulo (`luna_cabeca_perfil.png`!)
  for (const [k, [dy, dz, rad]] of [[0, [252, -7, 1.8]], [1, [250, -12, 1.25]]]) {
    const sr = 6, sc = 8;
    const bp = new Float64Array(sr * sc * 3);
    const bc = new Float64Array(sr * sc * 3);
    for (let r = 0; r < sr; r++) {
      const vv = -1 + 2 * (r / (sr - 1));
      for (let c = 0; c < sc; c++) {
        const uu = -1 + 2 * (c / (sc - 1));
        const d = Math.min(1, Math.hypot(uu, vv));
        const bulge = Math.max(0.05, 1 - d * d * 0.92);
        const idx = (r * sc + c) * 3;
        bp[idx] = sign * (79.5 + bulge * rad * 1.4);
        bp[idx + 1] = dy + vv * rad;
        bp[idx + 2] = dz + uu * rad;
        const rgb = mix3(LUNA_PAL.silver, LUNA_PAL.silverHi, clamp(bulge * 0.85, 0, 1));
        bc[idx] = rgb[0]; bc[idx + 1] = rgb[1]; bc[idx + 2] = rgb[2];
      }
    }
    emit(`colar.brinco${sign < 0 ? 'E' : 'D'}${k}`, bp, bc, sr, sc);
  }
}

export function buildRosto(emit) {
  // 1) Face frontal (`cabeca.face`) em alta resolução com morphs `piscar` e `falar`
  const nR = 76, nC = 82;
  const fPos = new Float64Array(nR * nC * 3);
  const fCol = new Float64Array(nR * nC * 3);
  const fPiscar = new Float64Array(nR * nC * 3);
  const fFalar = new Float64Array(nR * nC * 3);

  for (let r = 0; r < nR; r++) {
    const fR = r / (nR - 1);
    const y = HEAD_Y_MIN + (HEAD_Y_MAX - HEAD_Y_MIN) * Math.pow(fR, 1.02);
    const { w } = skullRow(y);
    for (let c = 0; c < nC; c++) {
      const q = -1 + 2 * (c / (nC - 1));
      const x = q * w;
      const z = frontZ(x, y);
      const idx = (r * nC + c) * 3;
      fPos[idx] = x; fPos[idx + 1] = y; fPos[idx + 2] = z;
      const rgb = paintFaceProcedural(x, y, z);
      fCol[idx] = rgb[0]; fCol[idx + 1] = rgb[1]; fCol[idx + 2] = rgb[2];

      // Morph piscar: pálpebra superior desce suavemente cobrindo apenas o olho
      const ax = Math.abs(x);
      const ex = (ax - (EYE_CX - EYE_HW)) / (EYE_HW * 2);
      if (ex > 0 && ex < 1) {
        const yT = eyeTopSpline.eval(ex), yB = eyeBotSpline.eval(ex);
        const spanE = smooth((y - (yT - 2.5)) / 3.5) * smooth(((yB + 2) - y) / 5.5);
        if (spanE > 0.001) {
          fPiscar[idx + 1] = (yB - yT) * 0.94 * spanE;
          fPiscar[idx + 2] = 4.5 * spanE;
        }
      }

      const mv = mandMove(x, y, z);
      fFalar[idx] = mv[0]; fFalar[idx + 1] = mv[1]; fFalar[idx + 2] = mv[2];
    }
  }
  emit('cabeca.face', fPos, fCol, nR, nC, null, { piscar: fPiscar, falar: fFalar });

  // 2) Nuca / crânio traseiro (`cabeca.nuca`) em alta resolução
  const bR = 48, bC = 52;
  const bPos = new Float64Array(bR * bC * 3);
  const bCol = new Float64Array(bR * bC * 3);
  for (let r = 0; r < bR; r++) {
    const fR = r / (bR - 1);
    const y = HEAD_Y_MIN + (HEAD_Y_MAX - HEAD_Y_MIN) * Math.pow(fR, 1.02);
    const { w } = skullRow(y);
    for (let c = 0; c < bC; c++) {
      const q = -1 + 2 * (c / (bC - 1));
      const x = q * w;
      const z = skullNucaZ(Math.abs(q), y);
      const idx = (r * bC + c) * 3;
      bPos[idx] = x; bPos[idx + 1] = y; bPos[idx + 2] = z;
      const rgb = paintSkullSkin(x, y, z);
      bCol[idx] = rgb[0]; bCol[idx + 1] = rgb[1]; bCol[idx + 2] = rgb[2];
    }
  }
  emit('cabeca.nuca', bPos, bCol, bR, bC);

  // 3) Olhos 3D amendoados (esclera + íris azul-acinzentada da Luna + catchlights)
  for (const [sign, side] of [[-1, 'E'], [1, 'D']]) {
    const er = 22, ec = 28;
    const ep = new Float64Array(er * ec * 3);
    const ecArr = new Float64Array(er * ec * 3);
    const ePiscar = new Float64Array(er * ec * 3);
    for (let r = 0; r < er; r++) {
      const v = r / (er - 1);
      for (let c = 0; c < ec; c++) {
        const u = c / (ec - 1);
        const xLocal = mix1(EYE_CX - EYE_HW, EYE_CX + EYE_HW, u);
        const yT = eyeTopSpline.eval(u);
        const yB = eyeBotSpline.eval(u);
        const y = mix1(yT, yB, v);
        const x = sign * xLocal;
        const z = frontZ(x, y) + 2.4 + 2.0 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        const idx = (r * ec + c) * 3;
        ep[idx] = x; ep[idx + 1] = y; ep[idx + 2] = z;
        ePiscar[idx + 1] = (yB - y) * 0.85;
        ePiscar[idx + 2] = -2.2;

        // Íris anime azul-acinzentada da Luna (no modo Procedural; nos modos 1/2/3 vem 100% da folha!)
        const ix = (xLocal - (EYE_CX - 1.2)) / 12.8;
        const iy = (y - (EYE_CY - 0.5)) / 12.2;
        const rd = Math.hypot(ix, iy);
        let col = mix3(LUNA_PAL.scleraShad, LUNA_PAL.sclera, smooth((v - 0.18) / 0.45));
        if (rd < 1.0) {
          const ring = smooth((rd - 0.72) / 0.28);
          let iris = mix3(LUNA_PAL.irisMid, LUNA_PAL.irisLight, smooth((iy - 0.08) / 0.72) * 0.90);
          iris = mix3(iris, LUNA_PAL.irisDark, clamp((0.36 - iy) * 0.85 + ring * 0.86, 0, 1));
          const pup = Math.hypot(ix * 1.05, (iy + 0.04) * 1.05);
          if (pup < 0.36) iris = mix3(LUNA_PAL.pupil, iris, smooth((pup - 0.26) / 0.10));
          const hi1 = bell(Math.hypot(ix + 0.34, iy + 0.38) / 0.25);
          const hi2 = bell(Math.hypot(ix - 0.36, iy - 0.30) / 0.14) * 0.72;
          iris = mix3(iris, [255, 255, 255], clamp(hi1 + hi2, 0, 1));
          col = mix3(col, iris, smooth((1.0 - rd) / 0.08));
        }
        ecArr[idx] = col[0]; ecArr[idx + 1] = col[1]; ecArr[idx + 2] = col[2];
      }
    }
    emit('cabeca.olho' + side, ep, ecArr, er, ec, null, { piscar: ePiscar });

    // Cílio superior nítido + asa externa delicada
    const lr = 4, lc = 26;
    const lp = new Float64Array(lr * lc * 3);
    const lcol = new Float64Array(lr * lc * 3);
    const lPiscar = new Float64Array(lr * lc * 3);
    for (let r = 0; r < lr; r++) {
      const vr = r / (lr - 1);
      for (let c = 0; c < lc; c++) {
        const u = c / (lc - 1);
        const xLocal = mix1(EYE_CX - EYE_HW - 1.0, EYE_CX + EYE_HW + 3.2, u);
        const uCl = clamp(u, 0, 1);
        const yBase = eyeTopSpline.eval(uCl);
        const wing = smooth((u - 0.78) / 0.22) * -3.0;
        const thick = 2.0 + 2.1 * Math.sin(u * Math.PI);
        const y = yBase + wing - vr * thick;
        const x = sign * xLocal;
        const z = frontZ(x, yBase) + 4.2;
        const idx = (r * lc + c) * 3;
        lp[idx] = x; lp[idx + 1] = y; lp[idx + 2] = z;
        lcol[idx] = LUNA_PAL.lash[0]; lcol[idx + 1] = LUNA_PAL.lash[1]; lcol[idx + 2] = LUNA_PAL.lash[2];
        const yBot = eyeBotSpline.eval(uCl);
        lPiscar[idx + 1] = (yBot - yBase) * 0.90;
        lPiscar[idx + 2] = 0.8;
      }
    }
    emit('cabeca.cilio' + side, lp, lcol, lr, lc, null, { piscar: lPiscar });
  }

  // 4) Interior da boca (dentes + língua) afinado suavemente nos cantos durante `falar`
  {
    const mr = 8, mc = 18;
    const mp = new Float64Array(mr * mc * 3);
    const mcol = new Float64Array(mr * mc * 3);
    const mFalar = new Float64Array(mr * mc * 3);
    for (let r = 0; r < mr; r++) {
      const v = r / (mr - 1);
      for (let c = 0; c < mc; c++) {
        const u = -1 + 2 * (c / (mc - 1));
        const taper = Math.max(0.18, 1 - u * u * 0.86);
        const x = u * 13.5;
        const yCenter = 282.8 - 1.1 * (1 - u * u);
        const y = yCenter + (v - 0.38) * 6.2 * taper;
        const z = frontZ(x, 282.1) - 2.6;
        const idx = (r * mc + c) * 3;
        mp[idx] = x; mp[idx + 1] = y; mp[idx + 2] = z;
        let rgb = LUNA_PAL.mouthIn;
        if (v < 0.30 && Math.abs(u) < 0.78) rgb = LUNA_PAL.teeth;
        else if (v > 0.56 && Math.abs(u) < 0.64) rgb = LUNA_PAL.tongue;
        const cornerShad = smooth((Math.abs(u) - 0.68) / 0.32) * 0.45;
        rgb = mix3(rgb, LUNA_PAL.mouthIn, cornerShad);
        mcol[idx] = rgb[0]; mcol[idx + 1] = rgb[1]; mcol[idx + 2] = rgb[2];
        mFalar[idx + 1] = v * 5.2 * taper;
        mFalar[idx + 2] = 1.6;
      }
    }
    emit('cabeca.boca', mp, mcol, mr, mc, null, { falar: mFalar });
  }

  // 5) Orelhas esculpidas + 2 brincos prateados pequenos em cada lóbulo
  buildEar(emit, -1, 'cabeca.orelhaE');
  buildEar(emit,  1, 'cabeca.orelhaD');
}
