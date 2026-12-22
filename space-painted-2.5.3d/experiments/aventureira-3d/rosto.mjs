/**
 * Etapa 4 (rosto): Cabeça e rosto 3D da Aventureira Careca — 100% REPINTADO PROCEDURALMENTE
 * ("papel vegetal"): preserva 100% da geometria e identidade anatômica medida, mas TODA cor
 * (pele, blush, sobrancelhas em pinceladas, íris esmeralda-água, cílios, lábios e orelhas)
 * é pintada matematicamente com pincéis procedurais, sem copiar nenhum pixel do PNG!
 */
import {
  Pchip1D, PchipMulti, smooth, bell, clamp, mix1, mix3, interp1,
} from './math_png.mjs';
import { PAL, fbm3, brushGrain } from './pincel.mjs';

// Marcos faciais preservados 1:1 (mesma geometria que capturou perfeitamente a identidade dela!)
const MARCOS_CABECA = [
  [301,  0.5,   4,   4,   4,   4,   4,   2],
  [305, 24.0,  34,  32,  28,  20,   6, -24],
  [313, 44.0,  52,  49,  42,  29,   6, -42],
  [325, 59.0,  69,  65,  55,  38,   5, -58],
  [342, 69.0,  82,  77,  66,  44,   3, -70],
  [360, 73.5,  89,  84,  72,  47,   1, -77],
  [378, 74.5,  93,  88,  76,  49,   0, -80],
  [390, 74.0,  93,  88,  76,  48,   0, -79],
  [403, 73.0,  88,  81,  72,  47,   2, -76],
  [413, 71.0,  87,  79,  71,  47,   3, -72],
  [424, 69.5,  89,  83,  75,  48,   5, -68],
  [436, 67.0,  91,  85,  76,  48,   7, -62],
  [446, 64.5,  92,  84,  73,  46,   9, -56],
  [458, 60.5,  92,  83,  69,  44,  11, -48],
  [468, 56.5,  94,  84,  68,  43,  14, -44],
  [474.5, 53.0, 90, 81,  65,  42,  16, -42],
  [482, 48.0,  91,  81,  64,  43,  18, -42],
  [491, 40.5,  83,  76,  63,  46,  23, -38],
  [502, 26.5,  84,  78,  68,  54,  34, -18],
  [510, 13.0,  76,  72,  66,  58,  46,  14],
  [514,  0.5,  62,  62,  62,  62,  60,  46],
];

const profileSpline = new PchipMulti(MARCOS_CABECA);
const nucaQSpline = new Pchip1D([0, 0.22, 0.48, 0.72, 0.88, 0.96, 1.0], [0, 0.04, 0.16, 0.36, 0.62, 0.85, 1.0]);

export function skullRow(y) {
  const [w, p0, , , , frontier, back] = profileSpline.eval(clamp(y, 301, 514));
  return { w, front0: p0, frontier, back };
}

export function skullNucaZ(qAbs, y) {
  const [, , , , , frontier, back] = profileSpline.eval(clamp(y, 301, 514));
  return back + (frontier - back) * nucaQSpline.eval(clamp(qAbs, 0, 1));
}

const noseSpline = new Pchip1D(
  [398, 408, 418, 428, 438, 444, 447, 451, 455, 459],
  [ 90,  87,  89,  93, 100, 106, 108, 105,  99,  92]
);

export function frontZ(x, y) {
  const [w, p0, p1, p2, p3, temple] = profileSpline.eval(y);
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
    z += (samples[i + 1] - samples[i]) * smooth(t) + h * t * (1 - t) * ((1 - t) * deriv[i] - t * deriv[i + 1]);
  }
  const tNose = smooth((y - 398) / 9) * smooth((460 - y) / 5);
  const noseW = interp1(y, [408, 428, 444, 454], [7.5, 6.2, 8.2, 7.0]);
  z += (noseSpline.eval(clamp(y, 398, 459)) - p0) * bell(a / noseW) * tNose;

  const adj = (ax, ay, bx, by) => bell((a - ax) / bx) * bell((y - ay) / by);
  z += smooth((1 - f) / 0.18) * (
    + 3.4 * adj(11.5, 449, 4.8, 4.2)
    - 1.8 * adj(9.0, 453.5, 2.5, 1.8)
    - 4.2 * adj(37, 412, 19, 11)
    + 2.2 * adj(39, 388, 22, 6.5)
    + 3.8 * adj(42, 436, 17, 13)
    + 2.4 * adj(6.5, 471, 13, 3.4)
    - 1.6 * adj(0, 474.5, 19, 1.8)
    + 3.2 * adj(0, 480.5, 17, 4.0)
    - 1.8 * adj(0, 491, 15, 3.8)
    + 1.6 * adj(0, 501, 14, 5.5)
  );
  return z;
}

function mouthLineY(x) {
  const u = x / 24.0;
  return 474.5 + 0.95 * (u * u - 0.55) * bell(x / 25.0);
}

function mandMove(x, y, z) {
  const mid = smooth((z - 18) / 58);
  const span = Math.pow(Math.max(0, 1 - (x / 24.5) ** 2), 1.15);
  const widen = span * (1 - smooth((y - 474.5) / 24));
  const chinDrop = smooth((y - 474.5) / 24);
  return [
    0.55 * Math.sign(x) * widen,
    (8.4 * widen + 4.2 * chinDrop) * mid,
    (-3.2 * widen - 1.8 * chinDrop) * mid,
  ];
}

// Curvas traçadas no papel vegetal para olhos, sobrancelhas e lábios
const eyeTopSpline = new Pchip1D([0, 0.18, 0.48, 0.76, 0.93, 1], [417.0, 405.5, 400.8, 402.8, 407.0, 410.2]);
const eyeBotSpline = new Pchip1D([0, 0.18, 0.48, 0.76, 0.93, 1], [417.0, 421.2, 422.4, 420.5, 415.2, 410.2]);

const browCenterSpline = new Pchip1D(
  [15, 20, 27, 35, 44, 52, 58, 62],
  [392.8, 391.2, 389.0, 386.6, 384.8, 386.2, 388.8, 390.8]
);
const browHalfW = new Pchip1D(
  [15, 20, 27, 35, 44, 52, 58, 62],
  [1.4, 3.8, 4.1, 4.0, 3.6, 2.8, 1.6, 0.5]
);

const lipTopSpline = new Pchip1D([0, 4, 8, 13, 18, 22.5], [469.0, 467.2, 467.4, 469.5, 472.0, 474.5]);
const lipBotSpline = new Pchip1D([0, 5, 11, 16, 21.5], [483.8, 483.4, 481.4, 478.2, 474.5]);

// Pintura contínua 360° da pele do crânio (modelagem escultórica Pixar, zero costura!)
function paintSkullSkin(x, y, z) {
  const ax = Math.abs(x);
  const frontness = clamp((z + 75) / 165, 0, 1);
  let col = mix3(PAL.scalpBack, PAL.scalpSide, smooth(frontness * 0.92));
  col = mix3(col, PAL.skinMid, smooth((frontness - 0.30) / 0.58));
  // Brilho luminoso na coroa e centro da testa com queda suave nas têmporas (dá volume 3D real!)
  const crownGlow = smooth((375 - y) / 80) * smooth((z + 20) / 100) * (1 - 0.45 * smooth((ax - 28) / 42));
  col = mix3(col, PAL.scalpTop, crownGlow * 0.62);
  const foreheadGlow = bell(ax / 32) * bell((y - 356) / 34) * smooth((z - 42) / 44);
  col = mix3(col, PAL.skinLight, foreheadGlow * 0.82);
  // Sombreamento escultórico lateral da têmpora, crânio posterior baixo e sob a mandíbula
  const templeFalloff = smooth((ax - 54) / 24) * smooth((y - 335) / 85) * (1 - 0.4 * smooth((-z - 25) / 45));
  const napeShade = smooth((y - 438) / 62) * smooth((-z + 18) / 60);
  const subChin = smooth((y - 492) / 19) * smooth((72 - z) / 34);
  col = mix3(col, PAL.skinShadow, clamp(0.32 * templeFalloff + 0.52 * napeShade, 0, 0.68));
  col = mix3(col, PAL.skinDeep, clamp(0.55 * subChin, 0, 0.65));
  const g = brushGrain(x, y, z, 0.04, 0.018);
  return [col[0] * g, col[1] * g, col[2] * g];
}

// Pintura completa do rosto 3D (pele escultórica, blush Pixar, nariz, sobrancelhas, pálpebras e lábios!)
function paintFaceProcedural(x, y, z) {
  const ax = Math.abs(x);
  let col = paintSkullSkin(x, y, z);

  const faceMask = smooth((z - 8) / 38);
  if (faceMask > 0.001) {
    // 1. Altos-luzes escultóricos (ponte e ponta do nariz, maçã alta, filtro, queixo)
    const noseBridgeHi = bell(ax / 4.8) * bell((y - 428) / 22) * faceMask;
    const noseTipHi = bell(ax / 5.5) * bell((y - 445.5) / 4.2) * faceMask;
    const chinHi = bell(ax / 14) * bell((y - 496) / 10) * faceMask;
    const cheekHi = bell((ax - 35) / 15) * bell((y - 430) / 11) * faceMask;
    const browBoneHi = bell((ax - 38) / 18) * bell((y - 394) / 5.5) * faceMask;
    const philtrumHi = bell((ax - 3.0) / 2.2) * bell((y - 462) / 6.5) * faceMask;
    col = mix3(col, PAL.skinLight, clamp(0.76 * noseBridgeHi + 0.55 * noseTipHi + 0.64 * chinHi + 0.34 * cheekHi + 0.24 * browBoneHi + 0.32 * philtrumHi, 0, 0.90));

    // 2. Blush pêssego-coral estilo Pixar nas maçãs do rosto e ponta do nariz
    const cheekBlush = bell((ax - 41) / 21) * bell((y - 443) / 15) * faceMask;
    const noseTipBlush = bell(ax / 13.5) * bell((y - 448.5) / 7.8) * faceMask;
    const chinBlush = bell(ax / 15) * bell((y - 501) / 9) * faceMask * 0.28;
    col = mix3(col, PAL.blushCoral, clamp(0.72 * cheekBlush + chinBlush, 0, 0.78));
    col = mix3(col, PAL.noseBlush, 0.62 * noseTipBlush);

    // 3. Planos de sombra escultórica (laterais do nariz, asas nasais, sob o nariz, sulco do queixo, mandíbula)
    const noseSideShade = bell((ax - 11.5) / 6.5) * bell((y - 436) / 17) * faceMask;
    const noseWingShade = bell((ax - 15.2) / 4.5) * bell((y - 450) / 5.5) * faceMask;
    const underNoseShade = bell(ax / 14.0) * bell((y - 456.8) / 4.5) * faceMask;
    const philtrumDimple = bell(ax / 2.8) * bell((y - 462) / 5.8) * faceMask;
    const underLipShade = bell(ax / 16.5) * bell((y - 486.8) / 4.6) * faceMask;
    const cheekUnderShade = bell((ax - 44) / 18) * bell((y - 468) / 18) * faceMask;
    const jawContour = smooth((ax - 42) / 24) * smooth((y - 450) / 40) * faceMask;
    col = mix3(col, PAL.skinShadow, clamp(0.46 * noseSideShade + 0.42 * noseWingShade + 0.56 * underNoseShade + 0.26 * philtrumDimple + 0.58 * underLipShade + 0.32 * cheekUnderShade + 0.42 * jawContour, 0, 0.78));

    // Narinas esculpidas suaves
    const nostril = bell((ax - 8.6) / 2.7) * bell((y - 453.2) / 1.9) * faceMask;
    col = mix3(col, PAL.nostril, 0.82 * nostril);

    // 4. Sombra e dobra da pálpebra superior + contorno suave da pálpebra inferior
    if (ax >= 15 && ax <= 65 && y >= 388 && y <= 432) {
      const u = clamp((ax - 20) / 39, 0, 1);
      const top = eyeTopSpline.eval(u);
      const bot = eyeBotSpline.eval(u);
      const uFade = smooth((ax - 15) / 6) * smooth((65 - ax) / 6);
      const lidRegion = smooth((y - (top - 7.8)) / 3.0) * smooth((bot + 2.0 - y) / 3.0) * uFade;
      col = mix3(col, PAL.lidWash, 0.48 * lidRegion);
      const creaseY = top - (5.6 + 1.6 * Math.sin(u * Math.PI));
      const crease = bell((y - creaseY) / 1.85) * smooth((u - 0.05) / 0.14) * smooth((0.96 - u) / 0.14) * uFade;
      col = mix3(col, PAL.creaseWarm, 0.66 * crease);
      const lowerRim = bell((y - (bot + 1.6)) / 1.7) * smooth((u - 0.08) / 0.15) * smooth((0.92 - u) / 0.15) * uFade;
      col = mix3(col, PAL.creaseWarm, 0.44 * lowerRim);
      const outerWing = bell((ax - 60.0) / 4.2) * bell((y - 408.0) / 2.5) * faceMask;
      col = mix3(col, PAL.lashBlack, 0.65 * outerWing);
    }

    // 5. Sobrancelhas em pinceladas direcionais (traçadas exatamente sobre o arco medido!)
    if (ax >= 14.5 && ax <= 62.5 && y >= 377 && y <= 400) {
      const cy = browCenterSpline.eval(clamp(ax, 15, 62));
      const hw = browHalfW.eval(clamp(ax, 15, 62));
      const dist = Math.abs(y - cy) / Math.max(0.5, hw);
      const endFade = smooth((ax - 14.8) / 3.8) * smooth((62.2 - ax) / 3.4);
      const core = (1 - smooth((dist - 0.48) / 0.52)) * endFade;
      const feather = (1 - smooth((dist - 0.72) / 0.55)) * endFade;
      // Textura direcional de fios de pincel acompanhando o arco da sobrancelha
      const hairStroke = 0.85 + 0.15 * Math.sin((ax * 2.1 - (y - cy) * 1.4) * 1.9 + fbm3(ax * 0.2, y * 0.2, 1.3) * 3.0);
      const browCol = mix3(PAL.browSoft, PAL.browDark, clamp(core * hairStroke, 0, 1));
      col = mix3(col, browCol, clamp(0.88 * core + 0.34 * feather, 0, 0.94));
    }

    // 6. Lábios esculpidos e pintados em degradê coral-terracota + arco do cupido + brilho úmido
    if (ax <= 24.0 && y >= 464 && y <= 487) {
      const mLine = mouthLineY(x);
      const topY = lipTopSpline.eval(clamp(ax, 0, 22.5));
      const botY = lipBotSpline.eval(clamp(ax, 0, 21.5));
      const cornerFade = smooth((23.0 - ax) / 2.6);

      // Lábio superior
      const inUpper = smooth((y - (topY - 0.8)) / 1.4) * smooth((mLine + 0.6 - y) / 1.0) * cornerFade;
      if (inUpper > 0.001) {
        const tUp = clamp((y - topY) / Math.max(1.5, mLine - topY), 0, 1);
        const upCol = mix3(PAL.lipUpper, PAL.lipLine, smooth((tUp - 0.50) / 0.48) * 0.62);
        col = mix3(col, upCol, 0.94 * inUpper);
      }
      // Lábio inferior
      const inLower = smooth((y - (mLine - 0.4)) / 1.0) * smooth((botY + 0.8 - y) / 1.5) * cornerFade;
      if (inLower > 0.001) {
        const pillowGloss = bell(ax / 9.8) * bell((y - (mLine + 3.6)) / 2.3);
        const botEdge = smooth((y - (botY - 2.4)) / 2.5);
        let loCol = mix3(PAL.lipLower, PAL.lipGloss, 0.72 * pillowGloss);
        loCol = mix3(loCol, PAL.lipUpper, 0.42 * botEdge);
        col = mix3(col, loCol, 0.94 * inLower);
      }
      // Linha de encontro dos lábios + covinhas dos cantos
      const lineBand = bell((y - mLine) / 1.2) * cornerFade;
      const cornerDimple = bell((ax - 22.0) / 2.4) * bell((y - mLine) / 1.8);
      col = mix3(col, PAL.lipLine, clamp(0.88 * lineBand + 0.46 * cornerDimple, 0, 0.92));
      // Brilho fino no contorno superior do arco do cupido
      const cupidHi = bell((ax - 4.5) / 4.8) * bell((y - (topY - 0.9)) / 1.1);
      col = mix3(col, PAL.skinLight, 0.50 * cupidHi);
    }
  }

  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

// Pintura 100% procedural do globo ocular estilo Pixar (esclera + íris esmeralda luminosa + pupila + brilhos)
function paintEyeProcedural(u, v, x, y, side) {
  const ax = Math.abs(x);
  // 1. Esclera com sombra da pálpebra superior e carúncula rosada no canto interno
  const lidShadow = 1 - smooth((v - 0.05) / 0.34);
  const edgeShade = 0.25 * (Math.pow(2 * u - 1, 4) + Math.pow(2 * v - 1, 4));
  let col = mix3(PAL.scleraLit, PAL.scleraShade, clamp(0.68 * lidShadow + edgeShade, 0, 0.88));
  const tear = (1 - smooth((u - 0.04) / 0.13)) * bell((v - 0.52) / 0.36);
  col = mix3(col, PAL.tearPink, 0.72 * tear);

  // 2. Íris verde-esmeralda luminosa (centro exato medido: cx = 37.5, cy = 412.2)
  const cx = 37.5, cy = 412.2;
  const rx = 9.7, ry = 8.9;
  const dx = (ax - cx) / rx;
  const dy = (y - cy) / ry;
  const r = Math.hypot(dx, dy);
  const irisMask = 1 - smooth((r - 0.92) / 0.11);

  if (irisMask > 0.001) {
    const ang = Math.atan2(dy, dx);
    // Fibras radiais orgânicas da íris pintadas à mão
    const fiber1 = 0.5 + 0.5 * Math.sin(ang * 18.0 + Math.sin(ang * 5.0) * 1.2 + r * 4.5);
    const fiber2 = 0.5 + 0.5 * Math.cos(ang * 31.0 - r * 7.0);
    const fibers = 0.65 * fiber1 + 0.35 * fiber2;

    // Crescente luminoso água-marinha na parte inferior da íris (assinatura Pixar!)
    const lowerGlow = smooth((dy + 0.08) / 0.75) * (1 - smooth((r - 0.74) / 0.22));
    let iris = mix3(PAL.irisDeep, PAL.irisMid, clamp(0.45 + 0.55 * fibers, 0, 1));
    iris = mix3(iris, PAL.irisGlow, clamp(lowerGlow * (0.62 + 0.38 * fibers), 0, 0.95));

    // Sombra suave da pálpebra superior sobre o topo da íris
    const topIrisShade = 1 - smooth((dy + 0.65) / 0.70);
    iris = mix3(iris, PAL.irisLimb, 0.58 * topIrisShade);

    // Anel limbal escuro nítido na borda externa da íris
    const limb = smooth((r - 0.74) / 0.18);
    iris = mix3(iris, PAL.irisLimb, 0.88 * limb);

    // Pupila preta profunda (levemente acima do centro óptico)
    const pr = Math.hypot((ax - cx) / 4.2, (y - (cy - 0.4)) / 4.1);
    const pupilMask = 1 - smooth((pr - 0.85) / 0.20);
    iris = mix3(iris, PAL.pupil, pupilMask);

    // Dois brilhos especulares brancos cristalinos (mesmo lado da luz de estúdio para os 2 olhos!)
    const lx = x - side * cx; // deslocamento com sinal em X para luz vir da esquerda em ambos os olhos
    const ly = y - cy;
    const hi1 = 1 - smooth((Math.hypot(lx + 3.2, ly + 2.8) - 1.55) / 0.75);
    const hi2 = 1 - smooth((Math.hypot(lx - 3.0, ly - 3.0) - 0.70) / 0.45);
    iris = mix3(iris, [255, 255, 255], clamp(0.98 * hi1 + 0.82 * hi2, 0, 1));

    col = mix3(col, iris, irisMask);
  }

  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

export function buildRosto(emit) {
  // ---- 1. FACE SUPERIOR (cabeca.face) & MANDÍBULA INFERIOR (cabeca.queixo) ----
  const nQ = 221;
  for (const lower of [false, true]) {
    const rows = [];
    if (!lower) {
      for (let i = 0; i < 48; i++) rows.push(301 + (372 - 301) * i / 48);
      for (let i = 0; i < 152; i++) rows.push(372 + (474.5 - 372) * i / 151);
    } else {
      for (let i = 0; i < 64; i++) rows.push(474.5 + (514 - 474.5) * i / 63);
    }
    const nR = rows.length;
    const pos = new Float64Array(nR * nQ * 3);
    const col = new Float64Array(nR * nQ * 3);
    const falar = new Float64Array(nR * nQ * 3);

    for (let r = 0; r < nR; r++) {
      const y0 = rows[r];
      const wRow = profileSpline.eval(y0)[0];
      for (let c = 0; c < nQ; c++) {
        const q = -1 + 2 * c / (nQ - 1);
        const x = q * wRow;
        const bend = (mouthLineY(x) - 474.5) * bell((y0 - 474.5) / 8.0);
        const y = y0 + bend;
        const z = frontZ(x, y);
        const rgb = paintFaceProcedural(x, y, z);
        const idx = (r * nQ + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];

        if (lower) {
          const mv = mandMove(x, y, z);
          falar[idx] = mv[0]; falar[idx + 1] = mv[1]; falar[idx + 2] = mv[2];
        } else {
          const lift = -1.6 * Math.pow(Math.max(0, 1 - (x / 24.5) ** 2), 1.15) * bell((y - 474.5) / 8.5);
          falar[idx] = 0; falar[idx + 1] = lift; falar[idx + 2] = 0;
        }
      }
    }
    emit(lower ? 'cabeca.queixo' : 'cabeca.face', pos, col, nR, nQ, null, { falar });
  }

  // ---- 2. CRÂNIO POSTERIOR / NUCA CARECA (cabeca.nuca — mesma função paintSkullSkin -> 0 costura!) ----
  {
    const rows = [];
    for (let i = 0; i < 48; i++) rows.push(301 + (372 - 301) * i / 48);
    for (let i = 0; i < 110; i++) rows.push(372 + (474.5 - 372) * i / 110);
    for (let i = 0; i < 52; i++) rows.push(474.5 + (514 - 474.5) * i / 51);
    const nR = rows.length, nC = 113;
    const pos = new Float64Array(nR * nC * 3);
    const col = new Float64Array(nR * nC * 3);
    const falar = new Float64Array(nR * nC * 3);
    const qSpline = new Pchip1D([0, 0.22, 0.48, 0.72, 0.88, 0.96, 1.0], [0, 0.04, 0.16, 0.36, 0.62, 0.85, 1.0]);

    for (let r = 0; r < nR; r++) {
      const y = rows[r];
      const [w, , , , , frontier, back] = profileSpline.eval(y);
      for (let c = 0; c < nC; c++) {
        const q = 1 - 2 * c / (nC - 1);
        const x = q * w;
        const z = back + (frontier - back) * qSpline.eval(Math.abs(q));
        const rgb = paintSkullSkin(x, y, z);
        const idx = (r * nC + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
        const mF = smooth((y - 474.5) / 6.0);
        const mv = mandMove(x, y, z);
        falar[idx] = mv[0] * mF; falar[idx + 1] = mv[1] * mF; falar[idx + 2] = mv[2] * mF;
      }
    }
    emit('cabeca.nuca', pos, col, nR, nC, null, { falar });
  }

  // ---- 3. CAVIDADE BUCAL INTERNA (cabeca.boca) ----
  {
    const nU = 72, nV = 24;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    const falar = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const x = (u - 0.5) * 48.0;
        const aperture = Math.pow(Math.max(0, 1 - (x / 24.5) ** 2), 1.15);
        const base = mouthLineY(x);
        const y = base + 0.7 * (v - 0.5);
        const z = frontZ(x, 474.5) - 0.8 - 1.4 * bell((v - 0.5) / 0.38);
        const topShift = -1.6 * aperture;
        const botShift = mandMove(x, base, z);
        let c = mix3([58, 22, 28], [192, 92, 90], smooth((v - 0.58) / 0.28) * aperture);
        c = mix3(c, [248, 240, 230], 0.95 * (1 - smooth((v - 0.22) / 0.08)) * smooth(aperture / 0.35));
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = c[0]; col[idx + 1] = c[1]; col[idx + 2] = c[2];
        falar[idx] = botShift[0] * v;
        falar[idx + 1] = topShift * (1 - v) + botShift[1] * v;
        falar[idx + 2] = botShift[2] * v;
      }
    }
    emit('cabeca.boca', pos, col, nV, nU, null, { falar });
  }

  // ---- 4. OLHOS 3D ESMERALDA + CÍLIOS PINTADOS À MÃO (com morph 'piscar') ----
  for (const [side, label] of [[-1, 'E'], [1, 'D']]) {
    const nU = 84, nV = 44;
    const innerX = side * 20.0;
    const outerX = side * 59.0;

    const eyePos = new Float64Array(nV * nU * 3);
    const eyeCol = new Float64Array(nV * nU * 3);
    const eyeBlink = new Float64Array(nV * nU * 3);

    const lashV = 14;
    const lashPos = new Float64Array(lashV * nU * 3);
    const lashCol = new Float64Array(lashV * nU * 3);
    const lashBlink = new Float64Array(lashV * nU * 3);

    for (let iu = 0; iu < nU; iu++) {
      const u = iu / (nU - 1);
      const x = innerX + (outerX - innerX) * u;
      const top = eyeTopSpline.eval(u);
      const bot = eyeBotSpline.eval(u);
      const target = top + 0.80 * (bot - top);
      const f = 4 * u * (1 - u);

      for (let iv = 0; iv < nV; iv++) {
        const v = iv / (nV - 1);
        const y = top + v * (bot - top);
        const depth = 0.55 + f * (1.2 + 2.2 * 4 * v * (1 - v));
        const z = frontZ(x, y) + depth;
        const motionY = 0.985 * (target - y);
        const endZ = frontZ(x, y + motionY) + 0.25;
        const rgb = paintEyeProcedural(u, v, x, y, side);
        const idx = (iv * nU + iu) * 3;
        eyePos[idx] = x; eyePos[idx + 1] = y; eyePos[idx + 2] = z;
        eyeCol[idx] = rgb[0]; eyeCol[idx + 1] = rgb[1]; eyeCol[idx + 2] = rgb[2];
        eyeBlink[idx] = 0; eyeBlink[idx + 1] = motionY; eyeBlink[idx + 2] = endZ - z;
      }

      // Cílios superiores cheios com delicado flick em leque no canto externo
      const lashW = 1.0 + f * 4.1 + 2.6 * smooth((u - 0.54) / 0.36);
      for (let iv = 0; iv < lashV; iv++) {
        const v = iv / (lashV - 1);
        const flareUp = -2.2 * smooth((u - 0.62) / 0.34) * (1 - v);
        const y = top + (v - 0.64) * lashW + flareUp;
        const depth = 1.30 + f * 1.75 + (1 - v) * 0.95;
        const z = frontZ(x, y) + depth;
        const motionY = target - top;
        const endZ = frontZ(x, y + motionY) + 0.85;
        const rootDark = mix3([34, 18, 22], PAL.lashBlack, smooth(v / 0.50));
        const idx = (iv * nU + iu) * 3;
        lashPos[idx] = x; lashPos[idx + 1] = y; lashPos[idx + 2] = z;
        lashCol[idx] = rootDark[0]; lashCol[idx + 1] = rootDark[1]; lashCol[idx + 2] = rootDark[2];
        lashBlink[idx] = 0; lashBlink[idx + 1] = motionY; lashBlink[idx + 2] = endZ - z;
      }
    }
    emit('cabeca.olho' + label, eyePos, eyeCol, nV, nU, null, { piscar: eyeBlink });
    emit('cabeca.cilio' + label, lashPos, lashCol, lashV, nU, null, { piscar: lashBlink });
  }

  // ---- 5. ORELHAS 3D ESCULPIDAS E PINTADAS PROCEDURALMENTE ----
  const earRail = new PchipMulti([
    [0.00, 66, -16, -6],
    [0.08, 82, -26, -3],
    [0.24, 87, -33,  1],
    [0.48, 84, -32,  2],
    [0.72, 79, -24,  1],
    [0.90, 72, -16, -2],
    [1.00, 62, -11, -6],
  ]);
  const nEU = 42, nEV = 54;
  for (const [s, label] of [[-1, 'E'], [1, 'D']]) {
    for (const isBack of [false, true]) {
      const pos = new Float64Array(nEV * nEU * 3);
      const col = new Float64Array(nEV * nEU * 3);
      for (let iv = 0; iv < nEV; iv++) {
        const v = iv / (nEV - 1);
        const [xOuter, zRear, zFront] = earRail.eval(v);
        const y = 403 + 51 * v;
        for (let iu = 0; iu < nEU; iu++) {
          const u = iu / (nEU - 1);
          const z = mix1(zRear, zFront, u);
          const rim = bell((u - 0.24) / 0.11) * bell((v - 0.44) / 0.36);
          const concha = bell((u - 0.50) / 0.16) * bell((v - 0.56) / 0.20);
          const rootX = 56 - 5 * v;
          let x = xOuter * (1 - u) + u * rootX + 5.5 * u * (1 - u) + 2.2 * rim - 3.0 * concha;
          const thick = 9 * u * (1 - u) * smooth(v / 0.20) * smooth((1 - v) / 0.18);
          if (isBack) x -= 1.6 * thick;

          // Pintura anatômica da orelha (hélice iluminada, concha quente profunda, lóbulo rosado)
          let rgb = mix3(PAL.skinMid, PAL.skinLight, 0.38 * rim + 0.22 * smooth((v - 0.70) / 0.25));
          rgb = mix3(rgb, PAL.skinDeep, 0.58 * concha);
          rgb = mix3(rgb, PAL.blushCoral, 0.26 * bell((v - 0.80) / 0.22));
          if (isBack) rgb = mix3(rgb, PAL.skinShadow, 0.52 * smooth(thick / 4));
          const g = brushGrain(s * x, y, z, 0.05, 0.018);

          const idx = (iv * nEU + iu) * 3;
          pos[idx] = s * x; pos[idx + 1] = y; pos[idx + 2] = z;
          col[idx] = clamp(rgb[0] * g, 0, 255);
          col[idx + 1] = clamp(rgb[1] * g, 0, 255);
          col[idx + 2] = clamp(rgb[2] * g, 0, 255);
        }
      }
      emit('cabeca.orelha' + label + (isBack ? '1' : '0'), pos, col, nEV, nEU);
    }
  }
}
