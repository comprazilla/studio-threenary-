import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng, measureSpans } from './math_png.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '../assets');

function lightBgMask(img, thresh = 18) {
  const { width: w, height: h, data } = img;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    // sample white/light-gray edges
    let br = 0, bg = 0, bb = 0, cnt = 0;
    for (const x of [6, 12, 20, w - 21, w - 13, w - 7]) {
      const i = (y * w + x) * 3;
      br += data[i]; bg += data[i + 1]; bb += data[i + 2]; cnt++;
    }
    br /= cnt; bg /= cnt; bb /= cnt;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const d = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb);
      if (d > thresh) mask[y * w + x] = 1;
    }
  }
  return mask;
}

function measureVerticalBounds(mask, w, h) {
  let yMin = h, yMax = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) {
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
  }
  return { yMin, yMax };
}

function meanColor(img, x0, y0, x1, y1) {
  let r = 0, g = 0, b = 0, c = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * img.width + x) * 3;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; c++;
    }
  }
  return c ? [Math.round(r / c), Math.round(g / c), Math.round(b / c)] : [0, 0, 0];
}

function dumpProfile(label, img, ys) {
  const mask = lightBgMask(img, 16);
  const b = measureVerticalBounds(mask, img.width, img.height);
  console.log(`\n=== ${label} (${img.width}x${img.height}) yMin=${b.yMin} yMax=${b.yMax} h=${b.yMax - b.yMin} ===`);
  for (const y of ys) {
    if (y >= img.height) continue;
    const sp = measureSpans(mask, img.width, y, 4, 2);
    const s = sp.map(([a, z]) => `[${a}..${z} w=${z - a + 1} cx=${((a + z) / 2).toFixed(1)}]`).join(' ');
    console.log(`  y=${String(y).padStart(4)}: ${s}`);
  }
}

const front = readPng(path.join(ASSETS, 'luna_frente_careca.png'));
const prof = readPng(path.join(ASSETS, 'luna_perfil.png'));
const back = readPng(path.join(ASSETS, 'luna_costa.png'));
const frontHair = readPng(path.join(ASSETS, 'luna_frente_cabelo.png'));
const headF = readPng(path.join(ASSETS, 'luna_cabeca_frente.png'));
const headP = readPng(path.join(ASSETS, 'luna_cabeca_perfil.png'));

const bodyYs = [
  80, 100, 120, 150, 180, 210, 240, 270, 300, 320, 340, 360,
  380, 400, 430, 460, 500, 540, 580, 620, 660, 700, 740, 780,
  820, 860, 900, 940, 980, 1020, 1080, 1140, 1200, 1260, 1320,
  1380, 1440, 1500, 1560, 1620, 1660, 1700, 1740, 1770, 1790,
];

dumpProfile('FRENTE CARECA', front, bodyYs);
dumpProfile('PERFIL (flipped -> +Z)', prof, [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390, 430, 470, 510, 560, 620, 680, 740, 800, 860, 920, 980, 1080, 1200, 1320, 1440, 1560, 1640, 1700, 1750, 1785]);
dumpProfile('COSTA', back, [30, 60, 100, 180, 260, 320, 360, 400, 460, 520, 580, 640, 700, 760, 820, 880, 940, 1000, 1140, 1320, 1500, 1640, 1700, 1750, 1785]);
dumpProfile('FRENTE CABELO', frontHair, [20, 50, 90, 130, 180, 240, 300, 360]);

dumpProfile('CABECA FRENTE', headF, [140, 200, 280, 360, 420, 480, 520, 560, 600, 640, 680, 720, 760, 800, 840, 900, 960, 1000]);
dumpProfile('CABECA PERFIL (+Z)', headP, [140, 200, 280, 360, 420, 480, 520, 560, 600, 640, 680, 720, 760, 800, 840, 900, 960, 1000]);

console.log('\n=== PALETAS DE REFERÊNCIA ===');
console.log('Pele testa (cabecaF):', meanColor(headF, 480, 340, 544, 390));
console.log('Pele bochecha (cabecaF):', meanColor(headF, 370, 620, 410, 650));
console.log('Pele barriga (frente):', meanColor(front, 485, 650, 515, 685));
console.log('Pele coxa (frente):', meanColor(front, 410, 1020, 440, 1080));
console.log('Iris azul (cabecaF):', meanColor(headF, 385, 530, 410, 560));
console.log('Labio (cabecaF):', meanColor(headF, 500, 705, 524, 722));
console.log('Sobrancelha loira (cabecaF):', meanColor(headF, 405, 455, 435, 468));
console.log('Top preto (frente):', meanColor(front, 430, 490, 470, 530));
console.log('Shorts preto (frente):', meanColor(front, 420, 820, 470, 860));
console.log('Tenis branco (frente):', meanColor(front, 345, 1715, 375, 1740));
console.log('Cabelo loiro claro (frenteCabelo):', meanColor(frontHair, 500, 100, 520, 130));
console.log('Cabelo loiro rabo (costa):', meanColor(back, 360, 300, 410, 380));
console.log('Cabelo loiro sombra (costa):', meanColor(back, 310, 550, 340, 620));
