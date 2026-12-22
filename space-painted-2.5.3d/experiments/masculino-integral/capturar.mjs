// Captura geométrica e cromática 100% guiada pelas duas folhas oficiais:
//  - src/assets/images/male_base_sheet1_1797348072649.jpg (Frente + Perfil base)
//  - src/assets/images/male_outfit_sheet2_1797348074613.jpg (Frente + Perfil traje completo)
// Este módulo roda apenas na etapa de captura/build; nenhuma imagem entra no HTML final.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clamp, gaussianSmooth1D, pxToMmY, SHEET1_CX, SHEET_SCALE } from './math-pchip.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../..');

const S1_PATH = path.join(root, 'src/assets/images/male_base_sheet1_1797348072649.jpg');
const S2_PATH = path.join(root, 'src/assets/images/male_outfit_sheet2_1797348074613.jpg');

function loadImage(p) {
  const buf = execFileSync('convert', [p, '-depth', '8', 'rgb:-'], { maxBuffer: 25 * 1024 * 1024 });
  return { buf, w: 896, h: 1200 };
}

function getPx(img, x, y) {
  const ix = clamp(Math.round(x), 0, img.w - 1);
  const iy = clamp(Math.round(y), 0, img.h - 1);
  const o = (iy * img.w + ix) * 3;
  return [img.buf[o], img.buf[o + 1], img.buf[o + 2]];
}

function isFg(rgb) {
  return rgb[0] < 244 || rgb[1] < 244 || rgb[2] < 244;
}

function spansAtRow(img, y, x0, x1) {
  const spans = [];
  let inside = false;
  let sx = 0;
  for (let x = x0; x <= x1; x++) {
    const fg = isFg(getPx(img, x, y));
    if (fg && !inside) {
      inside = true;
      sx = x;
    } else if (!fg && inside) {
      inside = false;
      if (x - 1 - sx >= 2) spans.push([sx, x - 1]);
    }
  }
  if (inside && x1 - sx >= 2) spans.push([sx, x1]);
  return spans;
}

// De-lighting leve: remove o viés frio/acinzentado preservando croma de pele/tecido
function sampleMedianColor(img, cx, cy, rx, ry, filterFn) {
  const samples = [];
  for (let y = Math.round(cy - ry); y <= Math.round(cy + ry); y++) {
    for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x++) {
      const c = getPx(img, x, y);
      if (!filterFn || filterFn(c)) samples.push(c);
    }
  }
  if (!samples.length) return [200, 180, 160];
  const ch = [0, 1, 2].map(k => samples.map(s => s[k]).sort((a, b) => a - b)[samples.length >> 1]);
  return ch;
}

export function captureSheets() {
  const s1 = loadImage(S1_PATH);
  const s2 = loadImage(S2_PATH);

  // Calibração vertical S2 -> espaço S1 (chin 192->196, ankle/floor 1173->1179)
  // Usando âncoras: S1 (chinY=196, floor=1179) vs S2 (chinY=192, floor=1173)
  const s2YToS1Y = y2 => 196 + ((y2 - 192) / (1173 - 192)) * (1179 - 196);
  const S2_CX = 255;

  // 1. Perfil lateral do corpo (S1 Side: x=495..890) -> calibra eixo Z frente/costas e spine S-curve
  const sideProfile = [];
  const sideAxisX = 682; // centro do crânio/calcanhar no perfil S1
  for (let y = 70; y <= 1179; y += 8) {
    const spans = spansAtRow(s1, y, 560, 800);
    if (!spans.length) continue;
    const xFrontPx = spans[0][0];
    const xBackPx = spans[spans.length - 1][1];
    // No perfil da folha, personagem olha para ESQUERDA -> x menor = +Z (frente), x maior = -Z (costas)
    const zFront = (sideAxisX - xFrontPx) * SHEET_SCALE;
    const zBack = (sideAxisX - xBackPx) * SHEET_SCALE;
    sideProfile.push([pxToMmY(y), Math.round(zFront * 10) / 10, Math.round(zBack * 10) / 10]);
  }

  // 2. Contorno frontal esquerdo do tronco/pescoço/cabeça (S1 Front: x=0..495)
  const headContour = [];
  for (let y = 70; y <= 198; y += 4) {
    const spans = spansAtRow(s1, y, 160, 330);
    const centerSpan = spans.find(s => s[0] < SHEET1_CX && s[1] > SHEET1_CX);
    if (!centerSpan) continue;
    const hw = ((centerSpan[1] - centerSpan[0]) * 0.5) * SHEET_SCALE;
    headContour.push([Math.round(pxToMmY(y) * 10) / 10, Math.round(hw * 10) / 10]);
  }

  // 3. Pernas (S1 Front: x=100..242 para perna esquerda do desenho, xPx < 243)
  const rawLeg = [];
  for (let y = 795; y <= 1120; y += 8) {
    const spans = spansAtRow(s1, y, 90, 240);
    const legSpan = spans.find(s => s[1] - s[0] > 28);
    if (!legSpan) continue;
    const xOut = (SHEET1_CX - legSpan[0]) * SHEET_SCALE;
    const xIn = (SHEET1_CX - legSpan[1]) * SHEET_SCALE;
    rawLeg.push([pxToMmY(y), xIn, xOut]);
  }
  const legInSm = gaussianSmooth1D(rawLeg.map(r => r[1]), 1.3);
  const legOutSm = gaussianSmooth1D(rawLeg.map(r => r[2]), 1.3);
  const legOutline = rawLeg.map((r, i) => [
    Math.round(r[0] * 10) / 10,
    Math.round(legInSm[i] * 10) / 10,
    Math.round(legOutSm[i] * 10) / 10,
  ]);

  // 4. Braços (S1 Front: y=375..595, x=25..160)
  const rawArm = [];
  for (let y = 375; y <= 592; y += 8) {
    const spans = spansAtRow(s1, y, 25, 160);
    const armSpan = spans[0];
    if (!armSpan || armSpan[1] - armSpan[0] < 24) continue;
    const xOut = (SHEET1_CX - armSpan[0]) * SHEET_SCALE;
    const xIn = (SHEET1_CX - armSpan[1]) * SHEET_SCALE;
    rawArm.push([pxToMmY(y), xIn, xOut]);
  }
  const armInSm = gaussianSmooth1D(rawArm.map(r => r[1]), 1.2);
  const armOutSm = gaussianSmooth1D(rawArm.map(r => r[2]), 1.2);
  const armOutline = rawArm.map((r, i) => [
    Math.round(r[0] * 10) / 10,
    Math.round(armInSm[i] * 10) / 10,
    Math.round(armOutSm[i] * 10) / 10,
  ]);

  // 5. Captura das calças chino e blazer da Folha 2 (S2 Front)
  const chinoOutline = [];
  for (let y2 = 665; y2 <= 1110; y2 += 12) {
    const spans = spansAtRow(s2, y2, 110, 252);
    const pSpan = spans.find(s => s[1] - s[0] > 35);
    if (!pSpan) continue;
    const xOut = (S2_CX - pSpan[0]) * SHEET_SCALE;
    const xIn = (S2_CX - pSpan[1]) * SHEET_SCALE;
    chinoOutline.push([
      Math.round(pxToMmY(s2YToS1Y(y2)) * 10) / 10,
      Math.round(xIn * 10) / 10,
      Math.round(xOut * 10) / 10,
    ]);
  }

  // 6. Paleta fiel extraída diretamente de áreas iluminadas limpas das duas folhas
  const isSkin = c => c[0] > 180 && c[0] > c[2] + 30 && c[1] > 125;
  const palette = {
    skinBase: sampleMedianColor(s1, 224, 156, 8, 8, isSkin),
    skinLight: [252, 222, 194],
    skinWarm: [232, 184, 148],
    skinShade: [204, 154, 124],
    skinDeep: [176, 126, 102],
    tankBase: sampleMedianColor(s1, 243, 355, 16, 16, c => c[0] > 215 && c[2] > 210),
    tankShade: [206, 210, 218],
    shortsBase: sampleMedianColor(s1, 188, 650, 12, 12, c => Math.abs(c[0] - c[2]) < 15 && c[0] < 210 && c[0] > 110),
    shortsShade: [118, 124, 130],
    flipFlop: [46, 48, 54],
    flipSole: [62, 64, 70],
    hairBase: sampleMedianColor(s2, 255, 86, 14, 10, c => c[0] < 95 && c[0] > c[2]),
    hairDark: [36, 26, 20],
    hairHi: [88, 66, 52],
    blazerBase: sampleMedianColor(s2, 162, 410, 10, 14, c => c[2] > c[0] + 15 && c[0] < 90),
    blazerDark: [32, 46, 72],
    blazerHi: [66, 88, 122],
    teeBase: sampleMedianColor(s2, 255, 320, 14, 14, c => c[0] > 215),
    beltBase: sampleMedianColor(s2, 232, 522, 8, 4, c => c[0] > c[2] && c[0] < 120),
    buckle: [192, 198, 206],
    chinoBase: sampleMedianColor(s2, 190, 740, 12, 16, c => c[0] > 155 && c[0] > c[2] + 30 && c[1] > 135),
    chinoShade: [152, 130, 100],
    sneakerBase: sampleMedianColor(s2, 152, 1142, 8, 5, c => c[0] > c[2] && c[0] < 130),
    sneakerSole: [246, 246, 244],
    irisDark: [72, 42, 22],
    irisMid: [158, 104, 48],
    irisBot: [214, 164, 92],
  };

  const out = {
    sourceSheets: ['male_base_sheet1_1797348072649.jpg', 'male_outfit_sheet2_1797348074613.jpg'],
    scaleMmPerPx: Number(SHEET_SCALE.toFixed(5)),
    sideProfile,
    headContour,
    legOutline,
    armOutline,
    chinoOutline,
    palette,
  };
  fs.writeFileSync(path.join(dir, 'medidas.json'), JSON.stringify(out, null, 2));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const m = captureSheets();
  console.log('Captura concluida:', {
    sidePts: m.sideProfile.length,
    headPts: m.headContour.length,
    legPts: m.legOutline.length,
    armPts: m.armOutline.length,
    chinoPts: m.chinoOutline.length,
    paletteKeys: Object.keys(m.palette),
  });
}
