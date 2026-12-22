/**
 * Auditoria visual completa das Etapas 3–7 (Argila, Rosto, Extremos, Pintura do Traje Completo,
 * Zoom do Traje e Comparação de Camadas 01 Base Careca vs 02 Traje Completo) LADO A LADO com as folhas reais!
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { buildCorpo, FRONT_X, PROF_U } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
import { buildCabelo } from './cabelo.mjs';
import { renderOrtho, composeGrid, cropReferenceToMatch } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');

// Carregadas APENAS para recortar o quadrinho "REF" ao lado do 3D na imagem de comparação!
const frontImg = readPng(path.join(HERE, '../assets/aventureira3d_frente.png'));
const profImg = readPng(path.join(HERE, '../assets/aventureira3d_perfil.png'));

const parts = [];
function emit(nome, pos, col, rows, cols, tri = null, poses = {}) {
  parts.push({ nome, pos, col, rows, cols, tri, poses });
}

buildCorpo(emit);
buildRosto(emit);
buildExtremos(emit);
buildRoupa(emit);
buildCabelo(emit);

console.log(`Generated ${parts.length} total parts.`);
let totalVerts = 0;
for (const p of parts) totalVerts += p.pos.length / 3;
console.log(`Total vertices: ${totalVerts}`);

const ROUPA_ZONES = new Set(['tunica', 'shorts', 'saia', 'cinto', 'faixas', 'cabelo']);
const BASE_HIDE_WHEN_DRESSED = new Set(['tronco', 'coxaBase']);

const filterBase = n => !ROUPA_ZONES.has(n.split('.')[0]);
const filterDressed = n => !BASE_HIDE_WHEN_DRESSED.has(n.split('.')[0]);

// 1. Etapa 3 — Argila 360° (Base Careca)
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X, 1000, 1520, 380, 680, 'REF FRENTE'),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'argila', filter: filterBase, label: 'ARGILA FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U, 1000, 1520, 380, 680, 'REF PERFIL'),
  renderOrtho(parts, {
    width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -Math.PI / 2, mode: 'argila',
    filter: n => filterBase(n) && !n.startsWith('braco.') && !n.startsWith('mao.'),
    label: 'ARGILA PERFIL',
  }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -0.68, mode: 'argila', filter: filterBase, label: 'ARGILA 3/4' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: Math.PI, mode: 'argila', filter: filterBase, label: 'ARGILA COSTAS' }),
], 6, path.join(PROVAS, '03-argila.png'));

// 2. Etapa 4 — Rosto 3D Lado a Lado
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X, 415, 290, 360, 420, 'REF ROSTO'),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D ROSTO FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U + 10, 415, 290, 360, 420, 'REF PERFIL'),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -Math.PI / 2, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D ROSTO PERFIL' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -0.58, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D ROSTO 3/4' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1, piscar: 1 }, label: '3D PISCAR' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1, falar: 1 }, label: '3D FALAR' }),
  renderOrtho(parts, { width: 360, height: 420, target: [0, 415, 10], spanY: 290, yaw: -Math.PI / 2, mode: 'argila', filter: filterBase, label: '3D ARGILA PERFIL' }),
], 4, path.join(PROVAS, '04-rosto.png'));

// 3. Etapa 5 — Mãos e Pés
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X - 268, 1020, 220, 340, 380, 'REF MAO'),
  renderOrtho(parts, { width: 340, height: 380, target: [-268, 1020, -12], spanY: 220, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D MAO FRENTE' }),
  renderOrtho(parts, { width: 340, height: 380, target: [-268, 1020, -12], spanY: 220, yaw: -0.65, mode: 'cor', filter: filterDressed, morphs: { vestir: 1, fechar: 1 }, label: '3D MAO FECHAR' }),
  cropReferenceToMatch(frontImg, FRONT_X, 1645, 220, 340, 380, 'REF PES FRENTE'),
  renderOrtho(parts, { width: 340, height: 380, target: [0, 1645, 10], spanY: 220, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D PES FRENTE' }),
  renderOrtho(parts, { width: 340, height: 380, target: [0, 1645, 10], spanY: 220, yaw: -Math.PI / 2, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D PES PERFIL' }),
], 3, path.join(PROVAS, '05-extremos.png'));

// 4. Etapa 6 — Pintura Completa 360° LADO A LADO com Referências
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X, 1000, 1520, 380, 680, 'REF FRENTE'),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U, 1000, 1520, 380, 680, 'REF PERFIL'),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -Math.PI / 2, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE PERFIL' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -0.62, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE 3/4' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: Math.PI, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE COSTAS' }),
], 6, path.join(PROVAS, '06-pintura.png'));

// 4b. Zoom do Traje (Torso + Cinto + Bolsa + Saia + Faixas de Pulso)
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X, 855, 650, 440, 560, 'REF TRAJE FRENTE'),
  renderOrtho(parts, { width: 440, height: 560, target: [0, 855, 10], spanY: 650, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U, 855, 650, 440, 560, 'REF TRAJE PERFIL'),
  renderOrtho(parts, { width: 440, height: 560, target: [0, 855, 10], spanY: 650, yaw: -Math.PI / 2, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '3D TRAJE PERFIL' }),
], 4, path.join(PROVAS, '06-zoom-traje.png'));

// 5. Etapa 7 — Comparação de Camadas (01 Base Careca vs 02 Traje Completo)
composeGrid([
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', filter: filterBase, label: '01 BASE FRENTE' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -0.62, mode: 'cor', filter: filterBase, label: '01 BASE 3/4' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '02 TRAJE FRENTE' }),
  renderOrtho(parts, { width: 380, height: 680, target: [0, 1000, 0], spanY: 1520, yaw: -0.62, mode: 'cor', filter: filterDressed, morphs: { vestir: 1 }, label: '02 TRAJE 3/4' }),
], 4, path.join(PROVAS, '07-camadas.png'));

console.log('Saved all QA images (03..07) in provas/.');
