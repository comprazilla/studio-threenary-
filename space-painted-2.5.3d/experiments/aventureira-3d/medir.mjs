/**
 * Etapa 1 (referencias) & Etapa 2 (marcos):
 * Abre as folhas separadas em resolução nativa (1080x1920), mede silhuetas
 * e gera recortes em ZOOM com grade de coordenadas em pixels para leitura honesta.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readPng, writePng, computeForegroundMask, measureSpans,
  drawLine, drawRect, drawText, clamp,
} from './math_png.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROVAS = path.join(HERE, 'provas');
fs.mkdirSync(PROVAS, { recursive: true });

const frontImg = readPng(path.join(HERE, '../assets/aventureira3d_frente.png'));
const profImg = readPng(path.join(HERE, '../assets/aventureira3d_perfil.png'));

console.log('Front:', frontImg.width, 'x', frontImg.height);
console.log('Profile:', profImg.width, 'x', profImg.height);

const fMask = computeForegroundMask(frontImg, 20);
const pMask = computeForegroundMask(profImg, 20);

function findBoundsY(mask, w, h) {
  let yMin = h, yMax = 0;
  for (let y = 20; y < h - 20; y++) {
    const s = measureSpans(mask, w, y, 4, 8);
    if (s.length) {
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  return [yMin, yMax];
}

const [fTop, fBot] = findBoundsY(fMask, frontImg.width, frontImg.height);
const [pTop, pBot] = findBoundsY(pMask, profImg.width, profImg.height);
console.log(`Front Y bounds: crown=${fTop}, sole=${fBot}, height=${fBot - fTop}px`);
console.log(`Prof  Y bounds: crown=${pTop}, sole=${pBot}, height=${pBot - pTop}px`);

// Estimate central X axis from crown-to-chin & torso midpoints
const headMids = [];
for (let y = fTop + 30; y <= fTop + 210; y += 5) {
  const sp = measureSpans(fMask, frontImg.width, y, 6, 15);
  if (sp.length === 1) headMids.push((sp[0][0] + sp[0][1]) / 2);
}
headMids.sort((a, b) => a - b);
const frontAxisX = headMids[Math.floor(headMids.length / 2)];
console.log(`Front center axis X ≈ ${frontAxisX.toFixed(1)}`);

// Print fine profile & front spans every 10px for head and every 25px for body
console.log('\n--- HEAD SPANS (every 10px) ---');
for (let y = fTop; y <= fTop + 310; y += 10) {
  const fs_ = measureSpans(fMask, frontImg.width, y, 5, 4);
  const ps_ = measureSpans(pMask, profImg.width, y, 5, 4);
  console.log(`y=${String(y).padStart(4)} | F: ${JSON.stringify(fs_)} | P: ${JSON.stringify(ps_)}`);
}

console.log('\n--- BODY SPANS (every 25px) ---');
for (let y = fTop + 300; y <= fBot; y += 25) {
  const fs_ = measureSpans(fMask, frontImg.width, y, 5, 4);
  const ps_ = measureSpans(pMask, profImg.width, y, 5, 4);
  console.log(`y=${String(y).padStart(4)} | F: ${JSON.stringify(fs_)} | P: ${JSON.stringify(ps_)}`);
}

// Helper to create zoomed crop with pixel coordinate grid
function makeZoomCrop(img, x0, y0, x1, y1, scale, step, outFile, title) {
  const cw = x1 - x0, ch = y1 - y0;
  const ow = Math.round(cw * scale), oh = Math.round(ch * scale);
  const out = new Uint8Array(ow * oh * 3);
  for (let oy = 0; oy < oh; oy++) {
    const sy = clamp(Math.floor(y0 + oy / scale), 0, img.height - 1);
    for (let ox = 0; ox < ow; ox++) {
      const sx = clamp(Math.floor(x0 + ox / scale), 0, img.width - 1);
      const si = (sy * img.width + sx) * 3;
      const di = (oy * ow + ox) * 3;
      out[di] = img.data[si];
      out[di + 1] = img.data[si + 1];
      out[di + 2] = img.data[si + 2];
    }
  }
  // Minor & major grid lines
  const minor = Math.max(5, Math.floor(step / 2));
  for (let gx = Math.ceil(x0 / minor) * minor; gx < x1; gx += minor) {
    const ox = Math.round((gx - x0) * scale);
    const isMaj = gx % step === 0;
    drawLine(out, ow, oh, ox, 0, ox, oh - 1, isMaj ? [255, 220, 90] : [130, 190, 255], isMaj ? 0.45 : 0.2);
    if (isMaj && ox > 24 && ox < ow - 36) drawText(out, ow, oh, String(gx), ox + 2, 6, [255, 235, 110], 1);
  }
  for (let gy = Math.ceil(y0 / minor) * minor; gy < y1; gy += minor) {
    const oy = Math.round((gy - y0) * scale);
    const isMaj = gy % step === 0;
    drawLine(out, ow, oh, 0, oy, ow - 1, oy, isMaj ? [255, 220, 90] : [130, 190, 255], isMaj ? 0.45 : 0.2);
    if (isMaj && oy > 20 && oy < oh - 12) drawText(out, ow, oh, String(gy), 4, oy + 2, [255, 235, 110], 1);
  }
  drawText(out, ow, oh, title, 8, oh - 18, [255, 255, 255], 2);
  writePng(path.join(PROVAS, outFile), ow, oh, out);
  console.log('Saved zoom:', outFile, `${ow}x${oh}`);
}

// 1. Full side-by-side map (01-mapa.png)
{
  const s = 0.5;
  const hw = Math.round(frontImg.width * s), hh = Math.round(frontImg.height * s);
  const ow = hw * 2, oh = hh;
  const out = new Uint8Array(ow * oh * 3);
  for (let oy = 0; oy < oh; oy++) {
    const sy = Math.min(frontImg.height - 1, Math.floor(oy / s));
    for (let ox = 0; ox < hw; ox++) {
      const sx = Math.min(frontImg.width - 1, Math.floor(ox / s));
      const si = (sy * frontImg.width + sx) * 3;
      const di1 = (oy * ow + ox) * 3;
      const di2 = (oy * ow + hw + ox) * 3;
      out[di1] = frontImg.data[si]; out[di1 + 1] = frontImg.data[si + 1]; out[di1 + 2] = frontImg.data[si + 2];
      out[di2] = profImg.data[si]; out[di2 + 1] = profImg.data[si + 1]; out[di2 + 2] = profImg.data[si + 2];
    }
  }
  for (let y = 100; y < 1900; y += 100) {
    const oy = Math.round(y * s);
    drawLine(out, ow, oh, 0, oy, ow - 1, oy, [255, 230, 120], 0.35);
    drawText(out, ow, oh, String(y), 4, oy + 2, [255, 230, 120], 1);
  }
  // Crown & sole horizontal lines
  drawLine(out, ow, oh, 0, Math.round(fTop * s), ow - 1, Math.round(fTop * s), [80, 255, 160], 0.85);
  drawLine(out, ow, oh, 0, Math.round(fBot * s), ow - 1, Math.round(fBot * s), [80, 255, 160], 0.85);
  // Front axis line
  drawLine(out, ow, oh, Math.round(frontAxisX * s), 0, Math.round(frontAxisX * s), oh - 1, [80, 220, 255], 0.7);
  // Bounding rectangles for Head, Torso, Outfit, Hands, Feet
  drawRect(out, ow, oh, Math.round(370 * s), Math.round(fTop * s), Math.round(710 * s), Math.round((fTop + 290) * s), [255, 120, 120], 0.8);
  drawRect(out, ow, oh, Math.round((370) * s) + hw, Math.round(pTop * s), Math.round((710) * s) + hw, Math.round((pTop + 290) * s), [255, 120, 120], 0.8);
  drawText(out, ow, oh, `FRENTE X=${Math.round(frontAxisX)} TOP=${fTop} BOT=${fBot}`, 14, 14, [120, 255, 190], 2);
  drawText(out, ow, oh, `PERFIL DIREITA TOP=${pTop} BOT=${pBot}`, hw + 14, 14, [120, 255, 190], 2);
  writePng(path.join(PROVAS, '01-mapa.png'), ow, oh, out);
  console.log('Saved 01-mapa.png');
}

// 2. High-res zoomed crops with pixel coordinate grids
makeZoomCrop(frontImg, 360, fTop - 20, 720, fTop + 310, 3, 20, 'zoom_rosto_frente.png', 'ZOOM ROSTO FRENTE');
makeZoomCrop(profImg, 360, pTop - 20, 720, pTop + 310, 3, 20, 'zoom_rosto_perfil.png', 'ZOOM ROSTO PERFIL');
makeZoomCrop(frontImg, 250, 440, 830, 1240, 1.5, 40, 'zoom_torso_frente.png', 'ZOOM TORSO TRAJE FRENTE');
makeZoomCrop(profImg, 340, 440, 740, 1240, 1.5, 40, 'zoom_torso_perfil.png', 'ZOOM TORSO TRAJE PERFIL');
makeZoomCrop(frontImg, 130, 860, 360, 1140, 3, 20, 'zoom_mao_frente.png', 'ZOOM MAO ESQ');
makeZoomCrop(frontImg, 310, 1520, 770, 1790, 2, 20, 'zoom_pes_frente.png', 'ZOOM PES FRENTE');
makeZoomCrop(profImg, 390, 1520, 750, 1790, 2, 20, 'zoom_pes_perfil.png', 'ZOOM PES PERFIL');
