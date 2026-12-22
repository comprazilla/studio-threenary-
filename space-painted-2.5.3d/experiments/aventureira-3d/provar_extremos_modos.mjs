/**
 * Auditoria visual de zoom extremo das Mãos e Pés nos 3 modos pictóricos + procedural.
 * Gera provas/05-extremos-modos.png para verificar encaixe, unhas, comissuras, arco plantar e punho fechado.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { buildCorpo, FRONT_X, PROF_U } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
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

const pictorial = buildAllPictorialModes(parts);
const procCols = parts.map(p => p.col);
const dressedFilter = n => !n.startsWith('tronco') && !n.startsWith('coxaBase');
const withCols = colsArr => parts.map((p, i) => ({ ...p, col: colsArr[i] }));

const sets = [
  ['KUWAHARA', withCols(pictorial.kuwahara)],
  ['FORTICHE', withCols(pictorial.fortiche)],
  ['GOTAS 3D', withCols(pictorial.gotas)],
  ['PROCEDURAL', withCols(procCols)],
];

const W = 320, H = 360;
const tiles = [];

// Linha 1: Mão Frente (todos os modos)
tiles.push(cropReferenceToMatch(refF, FRONT_X - 268, 1020, 220, W, H, 'REF MAO'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [-268, 1020, -12], spanY: 220, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `MAO ${label}`,
  }));
}

// Linha 2: Mão Ângulos (Palma, Dorso, Fechada, Lateral) no modo Kuwahara + Fechada Procedural
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [-270, 1022, -12], spanY: 210, yaw: Math.PI / 2,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'MAO PALMA',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [-270, 1022, -12], spanY: 210, yaw: -Math.PI / 2,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'MAO DORSO',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [-268, 1018, -12], spanY: 210, yaw: -0.65,
  morphs: { vestir: 1, fechar: 1 }, filter: dressedFilter, label: 'FECHADA KUW',
}));
tiles.push(renderOrtho(sets[1][1], {
  width: W, height: H, target: [-268, 1018, -12], spanY: 210, yaw: -0.65,
  morphs: { vestir: 1, fechar: 1 }, filter: dressedFilter, label: 'FECHADA FORT',
}));
tiles.push(renderOrtho(sets[2][1], {
  width: W, height: H, target: [-268, 1018, -12], spanY: 210, yaw: -0.65,
  morphs: { vestir: 1, fechar: 1 }, filter: dressedFilter, label: 'FECHADA GOTAS',
}));

// Linha 3: Pés Frente (todos os modos)
tiles.push(cropReferenceToMatch(refF, FRONT_X, 1645, 220, W, H, 'REF PES'));
for (const [label, ps] of sets) {
  tiles.push(renderOrtho(ps, {
    width: W, height: H, target: [0, 1645, 10], spanY: 220, yaw: 0,
    morphs: { vestir: 1 }, filter: dressedFilter, label: `PES ${label}`,
  }));
}

// Linha 4: Pés Perfil + 3/4 + Arco Medial + Costas (Calcanhar/Aquiles)
tiles.push(cropReferenceToMatch(refP, PROF_U, 1645, 220, W, H, 'REF PERFIL PE'));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 1645, 10], spanY: 220, yaw: -Math.PI / 2,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'PERFIL KUW',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [-86, 1650, 12], spanY: 195, yaw: -0.58,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'PE 3/4 KUW',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [-86, 1650, 12], spanY: 195, yaw: Math.PI / 2,
  morphs: { vestir: 1 }, filter: n => dressedFilter(n) && !n.includes('.E'), label: 'ARCO MEDIAL',
}));
tiles.push(renderOrtho(sets[0][1], {
  width: W, height: H, target: [0, 1645, -20], spanY: 220, yaw: Math.PI,
  morphs: { vestir: 1 }, filter: dressedFilter, label: 'COSTAS CALCANHAR',
}));

const outPath = path.join(PROVAS, '05-extremos-modos.png');
composeGrid(tiles, 5, outPath);
console.log('Saved close-up extremos modes sheet:', outPath);
