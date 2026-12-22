/**
 * Gera provas/09-comparacao-modos.png comparando LADO A LADO:
 *   REF | 1. KUWAHARA OLEO | 2. FORTICHE GUACHE | 3. GOTAS 3D | 4. PROCEDURAL
 * nas vistas: Rosto Frente, Rosto Perfil, Traje Zoom e Corpo Inteiro.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { buildCorpo, FRONT_X, PROF_U } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
import { buildCabelo } from './cabelo.mjs';
import { buildAllPictorialModes } from './captura_pictorica.mjs';
import { renderOrtho, composeGrid, cropReferenceToMatch } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');
const refF = readPng(path.resolve(HERE, '../assets/aventureira3d_frente.png'));
const refP = readPng(path.resolve(HERE, '../assets/aventureira3d_perfil.png'));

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

function withCols(colsArr) {
  return parts.map((p, i) => ({ ...p, col: colsArr[i] }));
}

const sets = [
  ['1 KUWAHARA', withCols(pictorial.kuwahara)],
  ['2 FORTICHE', withCols(pictorial.fortiche)],
  ['3 GOTAS 3D', withCols(pictorial.gotas)],
  ['4 PROCEDURAL', withCols(procCols)],
];

const W = 340, H = 400;
const tiles = [];

// Linha 1: Rosto Frente
tiles.push(cropReferenceToMatch(refF, FRONT_X, 422, 275, W, H, 'REF ROSTO'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 422, 10], spanY: 275, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label,
  }));
}

// Linha 2: Rosto 3/4 (mostra volume 3D + transição frente/perfil sem emenda!)
tiles.push(cropReferenceToMatch(refP, PROF_U, 422, 275, W, H, 'REF PERFIL'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 422, 6], spanY: 275, yaw: -0.52,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `${label} 3/4`,
  }));
}

// Linha 3: Traje Zoom
tiles.push(cropReferenceToMatch(refF, FRONT_X, 865, 620, W, H, 'REF TRAJE'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 865, 0], spanY: 620, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `${label} TRAJE`,
  }));
}

// Linha 4: Corpo Inteiro + Costas 3/4
tiles.push(cropReferenceToMatch(refF, FRONT_X, 1000, 1520, W, H, 'REF CORPO'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 1000, 0], spanY: 1520, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `${label} CORPO`,
  }));
}

const outPath = path.join(PROVAS, '09-comparacao-modos.png');
composeGrid(tiles, 5, outPath);
console.log('Saved side-by-side comparison:', outPath);
