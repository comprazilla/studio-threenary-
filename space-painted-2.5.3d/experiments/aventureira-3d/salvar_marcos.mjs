/**
 * Salva marcos.json com as medidas exatas lidas nos recortes em zoom
 * e desenha provas/02-marcos.png sobre as folhas originais para conferência visual.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng, writePng, drawLine, drawRect, drawText } from './math_png.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');

export const MARCOS = {
  folhas: {
    frente: '../assets/aventureira3d_frente.png',
    perfil: '../assets/aventureira3d_perfil.png',
    largura: 1080,
    altura: 1920,
    sentido_perfil: 'direita (+z = u - axisPerfil)',
    pose: 'A-pose com braços abertos ~20°, careca, descalça, traje aventureira completo',
    altura_estimada_m: 1.66,
    vistas_ocultas: ['costas (estimada pela silhueta do perfil e paleta amostrada)', 'topo'],
  },
  eixos: {
    frontX: 531.0,
    profU: 536.0,
    crownY: 301.0,
    soleY: 1698.0,
  },
  rosto: {
    crownY: 301,
    chinY: 514,
    browY: [391, 386, 381, 390],
    browDx: [17, 31, 49, 65],
    eyeInner: [20, 417],
    eyeOuter: [59, 410],
    eyeTopY: 401,
    eyeBotY: 422,
    irisCenter: [38, 413],
    noseBridgeY: 408,
    noseTipY: 446,
    noseTipZ: 108,
    noseBaseY: 458,
    mouthCenterY: 474.5,
    mouthCornerDx: 24,
    upperLipTopY: 468,
    lowerLipBotY: 486,
    earY: [403, 454],
    earDx: [66, 88],
    earZ: [-34, 1],
  },
  juntas: {
    Quadril: [0, 940, -10],
    Tronco: [0, 800, 2],
    Peito: [0, 660, 0],
    Pescoco: [0, 545, -10],
    Cabeca: [0, 480, -8],
    Ombro: [128, 590, -10],
    Cotovelo: [194, 785, -36],
    Pulso: [262, 956, -18],
    Coxa: [78, 1020, -6],
    Joelho: [78, 1308, -14],
    Tornozelo: [86, 1595, -38],
  },
  traje: {
    tunicaY: [550, 902],
    cintoY: [796, 868],
    fivelaX: [472, 508],
    fivelaY: [825, 864],
    bolsaX: [618, 700],
    bolsaY: [876, 972],
    saiaY: [890, 1122],
    shortsY: [1040, 1148],
    faixaPulsoY: [894, 968],
  },
};

fs.writeFileSync(path.join(HERE, 'marcos.json'), JSON.stringify(MARCOS, null, 2));

// Draw verification overlay (provas/02-marcos.png)
const frontImg = readPng(path.join(HERE, '../assets/aventureira3d_frente.png'));
const profImg = readPng(path.join(HERE, '../assets/aventureira3d_perfil.png'));

const s = 0.5;
const hw = Math.round(frontImg.width * s), hh = Math.round(frontImg.height * s);
const ow = hw * 2, oh = hh;
const out = new Uint8Array(ow * oh * 3);
for (let oy = 0; oy < oh; oy++) {
  const sy = Math.min(frontImg.height - 1, Math.floor(oy / s));
  for (let ox = 0; ox < hw; ox++) {
    const sx = Math.min(frontImg.width - 1, Math.floor(ox / s));
    const si = (sy * frontImg.width + sx) * 3;
    const d1 = (oy * ow + ox) * 3, d2 = (oy * ow + hw + ox) * 3;
    out[d1] = frontImg.data[si]; out[d1 + 1] = frontImg.data[si + 1]; out[d1 + 2] = frontImg.data[si + 2];
    out[d2] = profImg.data[si]; out[d2 + 1] = profImg.data[si + 1]; out[d2 + 2] = profImg.data[si + 2];
  }
}

const fx = MARCOS.eixos.frontX, pu = MARCOS.eixos.profU;
const cross = (x, y, col, r = 5) => {
  const ox = Math.round(x * s), oy = Math.round(y * s);
  drawLine(out, ow, oh, ox - r, oy, ox + r, oy, col, 0.95);
  drawLine(out, ow, oh, ox, oy - r, ox, oy + r, col, 0.95);
};
const hline = (y, col) => drawLine(out, ow, oh, 0, Math.round(y * s), ow - 1, Math.round(y * s), col, 0.45);

// Axes
drawLine(out, ow, oh, Math.round(fx * s), 0, Math.round(fx * s), oh - 1, [80, 230, 255], 0.65);
drawLine(out, ow, oh, Math.round(pu * s) + hw, 0, Math.round(pu * s) + hw, oh - 1, [80, 230, 255], 0.65);

// Key anatomical horizontal lines
for (const y of [301, 413, 446, 475, 514, 590, 685, 800, 940, 1148, 1308, 1595, 1698]) {
  hline(y, [100, 255, 160]);
}

// Mark joints on Front & Profile
for (const [name, [jx, jy, jz]] of Object.entries(MARCOS.juntas)) {
  if (jx === 0) {
    cross(fx, jy, [255, 220, 60], 6);
  } else {
    cross(fx - jx, jy, [255, 120, 90], 5);
    cross(fx + jx, jy, [255, 120, 90], 5);
  }
  cross(pu + jz + frontImg.width, jy, [255, 220, 60], 5);
}

// Mark facial features
for (const side of [-1, 1]) {
  cross(fx + side * 38, 413, [0, 255, 220], 4); // iris
  cross(fx + side * 24, 475, [255, 140, 200], 4); // mouth corners
}
cross(fx, 446, [255, 255, 100], 4); // nose front
cross(pu + 108 + frontImg.width, 446, [255, 255, 100], 5); // nose tip profile

// Mark buckle & pouch
drawRect(out, ow, oh, Math.round(472 * s), Math.round(825 * s), Math.round(508 * s), Math.round(864 * s), [255, 210, 70], 0.9);
drawRect(out, ow, oh, Math.round(618 * s), Math.round(876 * s), Math.round(700 * s), Math.round(972 * s), [255, 150, 70], 0.9);

drawText(out, ow, oh, 'MARCOS MEDIDOS FRENTE + PERFIL', 16, 14, [120, 255, 190], 2);
writePng(path.join(PROVAS, '02-marcos.png'), ow, oh, out);
console.log('Saved marcos.json and provas/02-marcos.png');
