/**
 * Auditoria visual dedicada do cabelo 3D meio-preso ondulado nos 4 modos de pintura
 * (Kuwahara, Fortiche, Gotas 3D e Procedural), comparado lado a lado com a referência.
 * Gera provas/10-cabelo-modos.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { buildCorpo } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
import { buildCabelo } from './cabelo.mjs';
import { buildAllPictorialModes } from './captura_pictorica.mjs';
import { renderOrtho, composeGrid, cropReferenceToMatch } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT_APP = path.resolve(HERE, '../../..');
const PROVAS = path.join(HERE, 'provas');
const refHairJpg = path.join(ROOT_APP, 'public/assets/aistudio/Gemini_Generated_Image_19c0fc956cf7f5a6_e3cdbc1d.jpeg');
const tmpHairPng = '/tmp/hair_ref_audit.png';

if (!fs.existsSync(tmpHairPng)) {
  execFileSync('convert', [refHairJpg, '-resize', '1080x1920!', tmpHairPng]);
}
const refHair = readPng(tmpHairPng);

const parts = [];
const emit = (nome, pos, col, rows, cols, tri = null, poses = {}) => {
  parts.push({ nome, pos, col, rows, cols, tri, poses });
};
buildCorpo(emit);
buildRosto(emit);
buildExtremos(emit);
buildRoupa(emit);
buildCabelo(emit);

const pictorial = buildAllPictorialModes(parts);
const procCols = parts.map(p => p.col);
const dressedFilter = n => !n.startsWith('tronco') && !n.startsWith('coxaBase');
const withCols = arr => parts.map((p, i) => ({ ...p, col: arr[i] }));

const sets = [
  ['1 KUWAHARA', withCols(pictorial.kuwahara)],
  ['2 FORTICHE', withCols(pictorial.fortiche)],
  ['3 GOTAS 3D', withCols(pictorial.gotas)],
  ['4 PROCEDURAL', withCols(procCols)],
];

const W = 330, H = 390;
const tiles = [];

// Linha 1: Frente (zoom cabeça + ombros)
tiles.push(cropReferenceToMatch(refHair, 348, 468, 440, W, H, 'REF FRENTE'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 468, 0], spanY: 440, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label,
  }));
}

// Linha 2: Perfil lateral (nariz para a direita, mostrando faixa meio-presa e cascata S!)
tiles.push(cropReferenceToMatch(refHair, 833, 468, 440, W, H, 'REF PERFIL'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 468, -22], spanY: 440, yaw: -Math.PI / 2,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `${label} PERFIL`,
  }));
}

// Linha 3: Ângulos 360° no modo Kuwahara + Fortiche Costas
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 468, -10], spanY: 440, yaw: -0.58,
  morphs: { vestir: 1 }, filter: dressedFilter, label: '3/4 FRENTE KUW',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 478, -20], spanY: 460, yaw: Math.PI - 0.52,
  morphs: { vestir: 1 }, filter: dressedFilter, label: '3/4 COSTAS KUW',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 478, -20], spanY: 460, yaw: Math.PI,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'COSTAS KUW',
}));
tiles.push(renderOrtho(sets[1][1], {
  width: W, height: H, target: [0, 478, -20], spanY: 460, yaw: Math.PI,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'COSTAS FORT',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 350, -10], spanY: 320, yaw: 0, pitch: Math.PI / 2 - 0.12,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'TOPO RISCA',
}));

const outPath = path.join(PROVAS, '10-cabelo-modos.png');
composeGrid(tiles, 5, outPath);
console.log('Saved hair audit sheet:', outPath);
