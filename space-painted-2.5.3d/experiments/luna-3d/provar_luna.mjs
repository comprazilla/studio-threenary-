/**
 * Folha completa de auditoria visual da Luna 3D (Skill 19):
 *   1. `provas/01-luna-modos.png`    — REF + 4 modos em Corpo Frente, Costa, Perfil e Rosto 3/4
 *   2. `provas/02-luna-extremos.png` — Mãos (4 modos, aberta/fechada) + Tênis (frente/perfil/3/4/costas)
 *   3. `provas/03-luna-camadas.png`  — Base Careca vs Final com Cabelo + Topo Rabo + Falar/Piscar
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng, writePng, drawText } from './math_png.mjs';
import { buildCorpo, FRONT_X, PROF_U } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
import { buildCabelo } from './cabelo.mjs';
import { buildAllPictorialModes } from './captura_pictorica.mjs';
import { renderOrtho } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '../assets');
const PROVAS = path.join(HERE, 'provas');

function blitPanel(dst, dw, dh, src, sw, sh, ox, oy, label) {
  const px = src.data || src;
  for (let y = 0; y < sh; y++) {
    if (oy + y >= dh) break;
    const dstOff = ((oy + y) * dw + ox) * 3;
    const srcOff = y * sw * 3;
    dst.set(px.subarray(srcOff, srcOff + Math.min(sw, dw - ox) * 3), dstOff);
  }
  if (label) drawText(dst, dw, dh, label, ox + 6, oy + 6, [248, 224, 152], 2, [14, 20, 28]);
}

function cropRef(img, cx, cy, halfW, halfH, outW, outH, bg = [26, 36, 48]) {
  const out = new Uint8Array(outW * outH * 3);
  for (let y = 0; y < outH; y++) {
    const sy = Math.round(cy - halfH + (y / (outH - 1)) * halfH * 2);
    for (let x = 0; x < outW; x++) {
      const sx = Math.round(cx - halfW + (x / (outW - 1)) * halfW * 2);
      const di = (y * outW + x) * 3;
      if (sx < 0 || sx >= img.width || sy < 0 || sy >= img.height) {
        out[di] = bg[0]; out[di + 1] = bg[1]; out[di + 2] = bg[2];
      } else {
        const si = (sy * img.width + sx) * 3;
        out[di] = img.data[si]; out[di + 1] = img.data[si + 1]; out[di + 2] = img.data[si + 2];
      }
    }
  }
  return out;
}

function withCols(parts, cols) {
  return parts.map((p, i) => ({ ...p, col: cols[i] }));
}

function main() {
  const parts = [];
  const emit = (nome, pos, col, rows, cols, tri = null, poses = {}) => {
    parts.push({ nome, pos, col, rows, cols, tri, poses });
  };
  buildCorpo(emit);
  buildRosto(emit);
  buildExtremos(emit);
  buildRoupa(emit);
  buildCabelo(emit);

  const pic = buildAllPictorialModes(parts);
  const modeParts = {
    kuwahara: withCols(parts, pic.kuwahara),
    fortiche: withCols(parts, pic.fortiche),
    gotas: withCols(parts, pic.gotas),
    procedural: parts,
  };

  const refFront = readPng(path.join(ASSETS, 'luna_frente_cabelo.png'));
  const refProf = readPng(path.join(ASSETS, 'luna_perfil.png'));
  const refBack = readPng(path.join(ASSETS, 'luna_costa.png'));
  const refHead = readPng(path.join(ASSETS, 'luna_cabeca_frente.png'));
  const refHeadProf = readPng(path.join(ASSETS, 'luna_cabeca_perfil.png'));
  const refBare = readPng(path.join(ASSETS, 'luna_frente_careca.png'));

  // ---- FOLHA 1: Comparação geral 4 modos (Frente, Costa, Perfil, Rosto) ----
  {
    const pw = 300, ph = 420;
    const cols = 5, rows = 4;
    const dw = pw * cols, dh = ph * rows;
    const sheet = new Uint8Array(dw * dh * 3);
    const modes = [['kuwahara', '1 KUWAHARA'], ['fortiche', '2 FORTICHE'], ['gotas', '3 GOTAS 3D'], ['procedural', '4 PROCEDURAL']];

    // Linha 0: Corpo Frente
    blitPanel(sheet, dw, dh, cropRef(refFront, FRONT_X, 905, 650, 910, pw, ph), pw, ph, 0, 0, 'REF FRENTE');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 905, 0], spanY: 1860, yaw: 0 }), pw, ph, (i + 1) * pw, 0, lbl);
    });

    // Linha 1: Corpo Costas
    blitPanel(sheet, dw, dh, cropRef(refBack, FRONT_X, 905, 650, 910, pw, ph), pw, ph, 0, ph, 'REF COSTA');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 905, 0], spanY: 1860, yaw: Math.PI }), pw, ph, (i + 1) * pw, ph, lbl + ' COSTA');
    });

    // Linha 2: Perfil
    blitPanel(sheet, dw, dh, cropRef(refProf, PROF_U, 905, 650, 910, pw, ph), pw, ph, 0, ph * 2, 'REF PERFIL');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 905, 0], spanY: 1860, yaw: -Math.PI / 2 }), pw, ph, (i + 1) * pw, ph * 2, lbl + ' PERFIL');
    });

    // Linha 3: Rosto close-up (frente/3/4)
    blitPanel(sheet, dw, dh, cropRef(refHead, 512, 520, 320, 448, pw, ph), pw, ph, 0, ph * 3, 'REF CABECA');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 206, 10], spanY: 360, yaw: i === 3 ? 0 : 0.22 }), pw, ph, (i + 1) * pw, ph * 3, lbl + ' ROSTO');
    });

    writePng(path.join(PROVAS, '01-luna-modos.png'), dw, dh, sheet);
    console.log('Saved provas/01-luna-modos.png');
  }

  // ---- FOLHA 2: Extremos (Mãos abertas/fechadas + Tênis frente/perfil/3/4/costas) ----
  {
    const pw = 280, ph = 280;
    const cols = 5, rows = 3;
    const dw = pw * cols, dh = ph * rows;
    const sheet = new Uint8Array(dw * dh * 3);
    const modes = [['kuwahara', 'KUW'], ['fortiche', 'FORT'], ['gotas', 'GOTAS'], ['procedural', 'PROC']];

    // Linha 0: Mão aberta (frente)
    blitPanel(sheet, dw, dh, cropRef(refBare, 200, 976, 95, 95, pw, ph), pw, ph, 0, 0, 'REF MAO');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [-302, 976, -6], spanY: 205, yaw: 0 }), pw, ph, (i + 1) * pw, 0, 'MAO ' + lbl);
    });

    // Linha 1: Dorso + Punho fechado (morph fechar=1)
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [-302, 976, -6], spanY: 205, yaw: Math.PI }), pw, ph, 0, ph, 'MAO DORSO');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [-300, 960, -6], spanY: 195, yaw: -0.35, morphs: { fechar: 1 } }), pw, ph, (i + 1) * pw, ph, 'PUNHO ' + lbl);
    });

    // Linha 2: Tênis (REF frente, frente KUW, perfil KUW, 3/4 KUW, costas KUW)
    blitPanel(sheet, dw, dh, cropRef(refBare, FRONT_X, 1700, 235, 235, pw, ph), pw, ph, 0, ph * 2, 'REF TENIS');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 1700, 20], spanY: 430, yaw: 0 }), pw, ph, pw, ph * 2, 'TENIS FRENTE');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 1700, 20], spanY: 430, yaw: -Math.PI / 2 }), pw, ph, pw * 2, ph * 2, 'TENIS PERFIL');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 1700, 20], spanY: 430, yaw: 0.58, pitch: 0.24 }), pw, ph, pw * 3, ph * 2, 'TENIS 3/4');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 1700, 20], spanY: 430, yaw: Math.PI }), pw, ph, pw * 4, ph * 2, 'TENIS COSTA');

    writePng(path.join(PROVAS, '02-luna-extremos.png'), dw, dh, sheet);
    console.log('Saved provas/02-luna-extremos.png');
  }

  // ---- FOLHA 3: Camadas (Base Careca vs Final 3/4) + Topo + Falar + Piscar ----
  {
    const pw = 280, ph = 360;
    const cols = 5, rows = 1;
    const dw = pw * cols, dh = ph * rows;
    const sheet = new Uint8Array(dw * dh * 3);

    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 905, 0], spanY: 1860, yaw: 0, filter: n => !n.startsWith('cabelo.') }), pw, ph, 0, 0, '01 BASE CARECA');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 905, 0], spanY: 1860, yaw: 0.45 }), pw, ph, pw, 0, '02 FINAL 3/4');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 150, -40], spanY: 420, yaw: 0, pitch: Math.PI / 2 - 0.16 }), pw, ph, pw * 2, 0, 'TOPO RABO');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 232, 10], spanY: 225, yaw: 0, morphs: { falar: 1 } }), pw, ph, pw * 3, 0, 'FALAR');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 232, 10], spanY: 225, yaw: 0, morphs: { piscar: 1 } }), pw, ph, pw * 4, 0, 'PISCAR');

    writePng(path.join(PROVAS, '03-luna-camadas.png'), dw, dh, sheet);
    console.log('Saved provas/03-luna-camadas.png');
  }

  // ---- FOLHA 4: Close-up Rosto & Cabelo nos 4 modos (espelhando aventureira-3d/provas/10-cabelo-modos.png) ----
  {
    const pw = 300, ph = 360;
    const cols = 5, rows = 3;
    const dw = pw * cols, dh = ph * rows;
    const sheet = new Uint8Array(dw * dh * 3);
    const modes = [['kuwahara', 'KUWAHARA'], ['fortiche', 'FORTICHE'], ['gotas', 'GOTAS 3D'], ['procedural', 'PROCEDURAL']];

    // Linha 0: REF Cabeça Frente + 4 modos Frente close-up
    blitPanel(sheet, dw, dh, cropRef(refHead, 512, 480, 390, 468, pw, ph), pw, ph, 0, 0, 'REF CABECA');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 210, 10], spanY: 380, yaw: 0 }), pw, ph, (i + 1) * pw, 0, lbl + ' F');
    });

    // Linha 1: REF Cabeça Perfil + 4 modos Perfil/Rabo close-up
    blitPanel(sheet, dw, dh, cropRef(refHeadProf, 500, 490, 390, 468, pw, ph), pw, ph, 0, ph, 'REF PERFIL');
    modes.forEach(([m, lbl], i) => {
      blitPanel(sheet, dw, dh, renderOrtho(modeParts[m], { width: pw, height: ph, target: [0, 210, -25], spanY: 400, yaw: -Math.PI / 2 }), pw, ph, (i + 1) * pw, ph, lbl + ' P');
    });

    // Linha 2: 3/4 Frente, 3/4 Costas, Costas KUW, Costas FORT, Topo Rabo
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [16, 225, 0], spanY: 430, yaw: 0.58, pitch: 0.08 }), pw, ph, 0, ph * 2, '3/4 FRENTE');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [24, 240, -10], spanY: 460, yaw: 2.38, pitch: 0.12 }), pw, ph, pw, ph * 2, '3/4 COSTAS');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [20, 250, -10], spanY: 500, yaw: Math.PI }), pw, ph, pw * 2, ph * 2, 'COSTAS KUW');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.fortiche, { width: pw, height: ph, target: [20, 250, -10], spanY: 500, yaw: Math.PI }), pw, ph, pw * 3, ph * 2, 'COSTAS FORT');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [20, 190, -20], spanY: 450, yaw: 0.35, pitch: Math.PI / 2 - 0.18 }), pw, ph, pw * 4, ph * 2, 'TOPO RABO');

    writePng(path.join(PROVAS, '04-luna-rosto-cabelo.png'), dw, dh, sheet);
    console.log('Saved provas/04-luna-rosto-cabelo.png');
  }

  // ---- FOLHA 5: Close-up Tronco / Ombros / Busto / Top / Shorts (5 ângulos!) ----
  {
    const pw = 300, ph = 380;
    const cols = 5, rows = 2;
    const dw = pw * cols, dh = ph * rows;
    const sheet = new Uint8Array(dw * dh * 3);

    // Linha 0: KUWAHARA (frente, 3/4 frente, perfil, 3/4 costas, costas)
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: 0 }), pw, ph, 0, 0, 'KUW FRENTE');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: 0.62 }), pw, ph, pw, 0, 'KUW 3/4 F');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: -Math.PI / 2 }), pw, ph, pw * 2, 0, 'KUW PERFIL');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: 2.52 }), pw, ph, pw * 3, 0, 'KUW 3/4 C');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.kuwahara, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: Math.PI }), pw, ph, pw * 4, 0, 'KUW COSTA');

    // Linha 1: REF FRENTE, REF PERFIL, REF COSTA, PROC 3/4 F, PROC PERFIL
    blitPanel(sheet, dw, dh, cropRef(refBare, FRONT_X, 680, 290, 370, pw, ph), pw, ph, 0, ph, 'REF FRENTE');
    blitPanel(sheet, dw, dh, cropRef(refProf, PROF_U, 680, 290, 370, pw, ph), pw, ph, pw, ph, 'REF PERFIL');
    blitPanel(sheet, dw, dh, cropRef(refBack, FRONT_X, 680, 290, 370, pw, ph), pw, ph, pw * 2, ph, 'REF COSTA');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.procedural, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: 0.62 }), pw, ph, pw * 3, ph, 'PROC 3/4 F');
    blitPanel(sheet, dw, dh, renderOrtho(modeParts.procedural, { width: pw, height: ph, target: [0, 680, 20], spanY: 740, yaw: -Math.PI / 2 }), pw, ph, pw * 4, ph, 'PROC PERFIL');

    writePng(path.join(PROVAS, '05-luna-tronco.png'), dw, dh, sheet);
    console.log('Saved provas/05-luna-tronco.png');
  }
}

main();
