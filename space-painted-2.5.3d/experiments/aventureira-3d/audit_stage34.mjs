/**
 * Auditoria visual imediata das Etapas 3 (volume/argila), 4 (rosto) e 5 (extremos)
 * LADO A LADO com as folhas de referência antes de avançar para o traje!
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { buildCorpo, buildSkinFill, FRONT_X, PROF_U } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { renderOrtho, composeGrid, cropReferenceToMatch } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');

const frontImg = readPng(path.join(HERE, '../assets/aventureira3d_frente.png'));
const profImg = readPng(path.join(HERE, '../assets/aventureira3d_perfil.png'));

console.log('Computing skin EDT fills...');
const skinFront = buildSkinFill(frontImg);
const skinProf = buildSkinFill(profImg);

const parts = [];
function emit(nome, pos, col, rows, cols, tri = null, poses = {}) {
  parts.push({ nome, pos, col, rows, cols, tri, poses });
}

buildCorpo(frontImg, profImg, emit, skinFront, skinProf);
buildRosto(frontImg, profImg, emit);
buildExtremos(frontImg, profImg, emit, skinFront, skinProf);
console.log(`Generated ${parts.length} anatomical parts.`);

// 1. Etapa 3 — Argila 360° (Ref Frente | Argila Frente | Ref Perfil | Argila Perfil | 3/4 | Costas)
const bodyTiles = [
  cropReferenceToMatch(frontImg, FRONT_X, 1000, 1520, 380, 680, 'REF FRENTE'),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'argila', label: 'ARGILA FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U, 1000, 1520, 380, 680, 'REF PERFIL'),
  renderOrtho(parts, {
    width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -Math.PI / 2, mode: 'argila',
    filter: n => !n.startsWith('braco.') && !n.startsWith('mao.'),
    label: 'ARGILA PERFIL SEM BRACO',
  }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -0.68, mode: 'argila', label: 'ARGILA 3/4' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: Math.PI, mode: 'argila', label: 'ARGILA COSTAS' }),
];
composeGrid(bodyTiles, 6, path.join(PROVAS, '03-argila.png'));
console.log('Saved provas/03-argila.png');

// 2. Etapa 4 — Rosto 3D LADO A LADO vs Referência (Frente Ref | 3D Frente | Perfil Ref | 3D Perfil | 3/4 | Piscar | Falar | Argila Perfil)
const headTiles = [
  cropReferenceToMatch(frontImg, FRONT_X, 415, 290, 360, 420, 'REF ROSTO'),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', label: '3D ROSTO FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U + 10, 415, 290, 360, 420, 'REF PERFIL'),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -Math.PI / 2, mode: 'cor', label: '3D ROSTO PERFIL' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -0.58, mode: 'cor', label: '3D ROSTO 3/4' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', morphs: { piscar: 1 }, label: '3D PISCAR' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', morphs: { falar: 1 }, label: '3D FALAR' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -Math.PI / 2, mode: 'argila', label: '3D ARGILA PERFIL' }),
];
composeGrid(headTiles, 4, path.join(PROVAS, '04-rosto.png'));
console.log('Saved provas/04-rosto.png');

// 3. Etapa 5 — Mãos e Pés LADO A LADO vs Referência
const extTiles = [
  cropReferenceToMatch(frontImg, FRONT_X - 268, 1020, 220, 340, 380, 'REF MAO'),
  renderOrtho(parts, { width: 340, height: 380, target: [-268, 1020, -12], spanY: 220, yaw: 0, mode: 'cor', label: '3D MAO FRENTE' }),
  renderOrtho(parts, { width: 340, height: 380, target: [-268, 1020, -12], spanY: 220, yaw: -0.65, mode: 'cor', morphs: { fechar: 1 }, label: '3D MAO FECHAR' }),
  cropReferenceToMatch(frontImg, FRONT_X, 1645, 220, 340, 380, 'REF PES FRENTE'),
  renderOrtho(parts, { width: 340, height: 380, target: [0, 1645, 10], spanY: 220, yaw: 0, mode: 'cor', label: '3D PES FRENTE' }),
  renderOrtho(parts, { width: 340, height: 380, target: [0, 1645, 10], spanY: 220, yaw: -Math.PI / 2, mode: 'cor', label: '3D PES PERFIL' }),
];
composeGrid(extTiles, 3, path.join(PROVAS, '05-extremos.png'));
console.log('Saved provas/05-extremos.png');
