/**
 * Etapa 8 (movimento) & Validação Binária Ponta-a-Ponta:
 * Lê e descompacta o Aventureira3D.html REAL (gzip + 10B/v + morphs), aplica o esqueleto REAL
 * de 17 ossos (THREE.Bone / THREE.Skeleton) com os pesos exatos de palco.js e renderiza:
 *  - provas/08-movimento.png (Repouso | Andar 3/4 | Braços + Dedos | Falar | Piscar)
 *  - provas/painel.png (Painel final completo Lado a Lado com as folhas de referência)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as T from 'three';
import { fileURLToPath } from 'node:url';
import { readPng } from './math_png.mjs';
import { FRONT_X, PROF_U } from './corpo.mjs';
import { renderOrtho, composeGrid, cropReferenceToMatch } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');
const HTML_PATH = path.join(HERE, 'Aventureira3D.html');

const html = fs.readFileSync(HTML_PATH, 'utf8');
const metaMatch = html.match(/<script id="meta" type="application\/json">([\s\S]*?)<\/script>/);
const pigMatch = html.match(/<script id="pigmentos" type="text\/plain">([\s\S]*?)<\/script>/);
if (!metaMatch || !pigMatch) throw new Error('Blocos #meta ou #pigmentos não encontrados no HTML!');

const { partes, paletas = ['kuwahara'], escala: E, unit: U, soleY: SY } = JSON.parse(metaMatch[1]);
const gz = Buffer.from(pigMatch[1], 'base64');
const raw = zlib.gunzipSync(gz);
const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);

// 1. Descompacta exatamente como palco.js (validando cursor j === dv.byteLength!)
const decoded = [];
let j = 0;
for (const { nome, n, w, indices, poses } of partes) {
  const zona = nome.split('.')[0];
  const pos3d = new Float32Array(n * 3); // metros 3D
  const col = new Float64Array(n * 3);   // sRGB 0..255
  for (let i = 0; i < n; i++, j += 10) {
    pos3d[i * 3] = dv.getInt16(j, true) * U / 16;
    pos3d[i * 3 + 1] = dv.getInt16(j + 2, true) * U / 16;
    pos3d[i * 3 + 2] = dv.getInt16(j + 4, true) * U / 16;
    col[i * 3] = dv.getUint8(j + 6);
    col[i * 3 + 1] = dv.getUint8(j + 7);
    col[i * 3 + 2] = dv.getUint8(j + 8);
  }
  const tri = new Uint32Array(indices);
  if (!w) {
    for (let i = 0; i < indices; i++, j += 4) tri[i] = dv.getUint32(j, true);
  } else {
    for (let k = 0, l = 0; k < n - w; k++) {
      if (k % w !== w - 1) {
        tri[l++] = k; tri[l++] = k + w; tri[l++] = k + 1;
        tri[l++] = k + 1; tri[l++] = k + w; tri[l++] = k + w + 1;
      }
    }
  }
  const morphs = {};
  for (const key of poses) {
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < arr.length; i++, j += 2) arr[i] = dv.getInt16(j, true) * E / 64;
    morphs[key] = arr;
  }
  decoded.push({ nome, zona, n, pos3d, col, palMap: { [paletas[0]]: col }, tri, morphs });
}
for (let pi = 1; pi < paletas.length; pi++) {
  const pName = paletas[pi];
  for (const d of decoded) {
    const arr = new Float64Array(d.n * 3);
    for (let i = 0; i < arr.length; i++, j++) arr[i] = dv.getUint8(j);
    d.palMap[pName] = arr;
  }
}
if (j !== dv.byteLength) throw new Error(`Cursor binário divergente: ${j} !== ${dv.byteLength}`);
console.log(`Binary unpack OK! ${decoded.length} parts x ${paletas.length} paletas, cursor=${j}/${dv.byteLength} bytes exact.`);

// 2. Monta o esqueleto EXATO de 17 ossos de palco.js
const smooth = T.MathUtils.smoothstep;
const humano = new T.Group();
const os = [], map = {};
function junta(nome, pai, x, y, z) {
  const b = new T.Bone();
  b.name = nome;
  b.position.set(x * E, (SY - y) * E, z * E);
  if (pai) b.position.sub(map[pai].getWorldPosition(new T.Vector3()));
  (map[pai] || humano).add(b);
  b.idRig = os.length;
  map[nome] = b; os.push(b);
}
junta('Quadril', null, 0, 940, -10);
junta('Tronco', 'Quadril', 0, 800, 2);
junta('Peito', 'Tronco', 0, 660, 0);
junta('Pescoco', 'Peito', 0, 545, -10);
junta('Cabeca', 'Pescoco', 0, 480, -8);
for (const s of [-1, 1]) {
  junta('Braco' + s, 'Peito', 128 * s, 590, -10);
  junta('Cotovelo' + s, 'Braco' + s, 194 * s, 785, -36);
  junta('Pulso' + s, 'Cotovelo' + s, 262 * s, 956, -18);
  junta('Coxa' + s, 'Quadril', 78 * s, 1020, -6);
  junta('Joelho' + s, 'Coxa' + s, 78 * s, 1308, -14);
  junta('Pe' + s, 'Joelho' + s, 86 * s, 1595, -38);
}
humano.updateMatrixWorld(true);
const boneInverses = os.map(b => b.matrixWorld.clone().invert());

// Pré-calcula pesos de skinning exatamente como palco.js
for (const part of decoded) {
  const { n, pos3d, zona } = part;
  const idx = new Uint16Array(n * 2);
  const val = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = pos3d[i * 3] / E;
    const y = SY - pos3d[i * 3 + 1] / E;
    const s = x < 0 ? -1 : 1;
    let a = 'Quadril', b = a, t = 0;
    if (zona === 'cabeca') a = 'Cabeca';
    else if (zona === 'cabelo') { a = 'Cabeca'; b = 'Peito'; t = 0.22 * smooth(y, 525, 655); }
    else if (zona === 'colo') {
      if (y < 515) { a = 'Cabeca'; b = 'Pescoco'; t = smooth(y, 470, 515); }
      else { a = 'Pescoco'; b = 'Peito'; t = smooth(y, 515, 585); }
    } else if (['ombro', 'braco', 'faixas', 'mao'].includes(zona)) {
      if (y < 690) { a = 'Peito'; b = 'Braco' + s; t = smooth(y, 558, 632); }
      else if (y < 865) { a = 'Braco' + s; b = 'Cotovelo' + s; t = smooth(y, 750, 822); }
      else { a = 'Cotovelo' + s; b = 'Pulso' + s; t = smooth(y, 922, 974); }
    } else if (['perna', 'coxaBase', 'shorts', 'saia', 'pe'].includes(zona)) {
      if (y < 1165) {
        b = 'Coxa' + s;
        t = smooth(y, 935, 1055) * smooth(Math.abs(x) + Math.max(0, y - 1020), 0, 56);
      } else if (y < 1455) { a = 'Coxa' + s; b = 'Joelho' + s; t = smooth(y, 1260, 1350); }
      else { a = 'Joelho' + s; b = 'Pe' + s; t = smooth(y, 1560, 1625); }
    } else if (zona === 'cinto') {
      a = 'Quadril'; b = 'Tronco'; t = 1 - smooth(y, 795, 920);
    } else if (y > 740) {
      b = 'Tronco'; t = 1 - smooth(y, 740, 885);
    } else {
      a = 'Tronco'; b = 'Peito'; t = 1 - smooth(y, 600, 740);
    }
    idx[2 * i] = map[a].idRig; idx[2 * i + 1] = map[b].idRig;
    val[2 * i] = 1 - t; val[2 * i + 1] = t;
  }
  part.skinIdx = idx;
  part.skinVal = val;
}

// Avalia pose (esqueleto + morphs) retornando peças em coordenadas de folha para renderOrtho
function evalPose(folha, acao, tempo) {
  const wave = tempo * Math.PI * 1.5;
  const walk = acao === 'andar' ? 1 : 0;
  const arms = acao === 'bracos' ? 1 : 0;
  const f = {
    piscar: Math.exp(-(((tempo % 3.8 - 1.15) / 0.082) ** 2)),
    vestir: folha - 1,
    falar: acao === 'falar' ? 0.14 + 0.86 * Math.sin(tempo * 6.4) ** 2 : 0,
    fechar: arms * (0.5 - 0.5 * Math.cos(tempo * 3.0)),
  };

  // Reseta ossos e aplica curva exata de palco.js
  for (const b of os) b.rotation.set(0, 0, 0);
  map.Quadril.position.y = (SY - 940) * E - walk * 0.030 * Math.sin(wave) ** 2;
  map.Quadril.rotation.y = 0.065 * Math.sin(wave) * walk;
  map.Peito.rotation.y = -0.115 * Math.sin(wave) * walk;
  map.Cabeca.rotation.y = (acao === 'falar' ? 0.12 * Math.sin(tempo * 1.85) : 0) + 0.040 * Math.sin(wave) * walk;
  map.Cabeca.rotation.x = acao === 'falar' ? 0.035 * Math.sin(tempo * 3.7) : 0;
  for (const s of [-1, 1]) {
    const a = s * Math.sin(wave);
    const armDrop = walk * -0.16 * s;
    const armLift = arms * s * (0.48 - 0.44 * Math.cos(tempo * 2.1));
    map['Braco' + s].rotation.set(walk * 0.34 * a, 0, armDrop + armLift);
    map['Cotovelo' + s].rotation.x = -0.20 * walk - 0.54 * arms;
    map['Coxa' + s].rotation.x = -0.32 * walk * a;
    map['Joelho' + s].rotation.x = walk * (0.08 + 0.60 * Math.max(0, -s * Math.cos(wave)) ** 2);
    map['Pe' + s].rotation.x = -(map['Coxa' + s].rotation.x + map['Joelho' + s].rotation.x) * 0.82;
  }
  humano.updateMatrixWorld(true);
  const boneMats = os.map((b, i) => b.matrixWorld.clone().multiply(boneInverses[i]).elements);

  const visible = z => folha === 1
    ? !['tunica', 'shorts', 'saia', 'cinto', 'faixas'].includes(z)
    : !['tronco', 'coxaBase'].includes(z);

  const out = [];
  for (const part of decoded) {
    if (!visible(part.zona)) continue;
    const { nome, n, pos3d, col, tri, morphs, skinIdx, skinVal } = part;
    const posSheet = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x = pos3d[i * 3], y = pos3d[i * 3 + 1], z = pos3d[i * 3 + 2];
      for (const [mKey, mArr] of Object.entries(morphs)) {
        const w = f[mKey] || 0;
        if (w) { x += mArr[i * 3] * w; y += mArr[i * 3 + 1] * w; z += mArr[i * 3 + 2] * w; }
      }
      const b0 = boneMats[skinIdx[2 * i]], b1 = boneMats[skinIdx[2 * i + 1]];
      const w0 = skinVal[2 * i], w1 = skinVal[2 * i + 1];
      const sx = w0 * (b0[0] * x + b0[4] * y + b0[8] * z + b0[12]) + w1 * (b1[0] * x + b1[4] * y + b1[8] * z + b1[12]);
      const sy = w0 * (b0[1] * x + b0[5] * y + b0[9] * z + b0[13]) + w1 * (b1[1] * x + b1[5] * y + b1[9] * z + b1[13]);
      const sz = w0 * (b0[2] * x + b0[6] * y + b0[10] * z + b0[14]) + w1 * (b1[2] * x + b1[6] * y + b1[10] * z + b1[14]);
      posSheet[i * 3] = sx / E;
      posSheet[i * 3 + 1] = SY - sy / E;
      posSheet[i * 3 + 2] = sz / E;
    }
    out.push({ nome, pos: posSheet, col, tri });
  }
  return out;
}

const frontImg = readPng(path.join(HERE, '../assets/aventureira3d_frente.png'));
const profImg = readPng(path.join(HERE, '../assets/aventureira3d_perfil.png'));

const poseRest = evalPose(2, 'repouso', 0);
const poseWalk = evalPose(2, 'andar', 0.34);
const poseArms = evalPose(2, 'bracos', 1.48);
const poseTalk = evalPose(2, 'falar', 0.24);
const poseBlink = evalPose(2, 'repouso', 1.15);

// Etapa 8 — Prova de Movimento e Expressões (do binário REAL descompactado!)
composeGrid([
  renderOrtho(poseRest, { width: 360, height: 640, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', label: 'REPOUSO' }),
  renderOrtho(poseWalk, { width: 360, height: 640, target: [0, 1000, 0], spanY: 1520, yaw: -0.68, mode: 'cor', label: 'ANDAR 3/4' }),
  renderOrtho(poseArms, { width: 360, height: 640, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', label: 'BRACOS E DEDOS' }),
  renderOrtho(poseTalk, { width: 360, height: 640, target: [0, 418, 10], spanY: 310, yaw: 0, mode: 'cor', label: 'FALAR' }),
  renderOrtho(poseBlink, { width: 360, height: 640, target: [0, 418, 10], spanY: 310, yaw: 0, mode: 'cor', label: 'PISCAR' }),
], 5, path.join(PROVAS, '08-movimento.png'));
console.log('Saved provas/08-movimento.png');

// Painel final completo (8 painéis 4x2: Ref Frente | 3D Frente | Ref Perfil | 3D Perfil | 3D 3/4 | 3D Costas | Andar | Rosto Falar)
composeGrid([
  cropReferenceToMatch(frontImg, FRONT_X, 1000, 1520, 360, 620, 'REF FRENTE'),
  renderOrtho(poseRest, { width: 360, height: 620, target: [0, 1000, 0], spanY: 1520, yaw: 0, mode: 'cor', label: '3D BINARIO FRENTE' }),
  cropReferenceToMatch(profImg, PROF_U, 1000, 1520, 360, 620, 'REF PERFIL'),
  renderOrtho(poseRest, { width: 360, height: 620, target: [0, 1000, 0], spanY: 1520, yaw: -Math.PI / 2, mode: 'cor', label: '3D BINARIO PERFIL' }),
  renderOrtho(poseRest, { width: 360, height: 620, target: [0, 1000, 0], spanY: 1520, yaw: -0.62, mode: 'cor', label: '3D 3/4' }),
  renderOrtho(poseRest, { width: 360, height: 620, target: [0, 1000, 0], spanY: 1520, yaw: Math.PI, mode: 'cor', label: '3D COSTAS' }),
  renderOrtho(poseWalk, { width: 360, height: 620, target: [0, 1000, 0], spanY: 1520, yaw: -0.62, mode: 'cor', label: 'RIG ANDAR' }),
  renderOrtho(poseTalk, { width: 360, height: 620, target: [0, 418, 10], spanY: 320, yaw: -0.25, mode: 'cor', label: 'ROSTO FALAR' }),
], 4, path.join(PROVAS, 'painel.png'));
console.log('Saved provas/painel.png');
