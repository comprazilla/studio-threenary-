/**
 * Motor REAL de Captura Pictórica 3D da Luna — port completo de
 * `aventureira-3d/captura_pictorica.mjs` (ZERO PNG no HTML final!):
 *
 *  Modo 1 — Carimbo Pictórico (De-Lighting Bilateral + Kuwahara Anisotrópico / Sobel)
 *  Modo 2 — Pinceladas Fortiche (4 Iterações SLIC Superpixels / Planos de Guache)
 *  Modo 3 — Nuvem de Gotas de Tinta 3D (RBF Anisotrópico 3 camadas: ultra / fine / coarse)
 *  Modo 4 — Procedural puro (`paleta.mjs` + `paintLunaSkin`)
 *
 * Usa TODAS as 5 folhas de referência (frente careca + costas REAIS + perfil +
 * cabeça frontal 1024×1024 + cabeça perfil 1024×1024) com mapeamento 1:1 uniforme.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readPng, clamp, fade, mix3, computeForegroundMask, fillByNearestMask, sampleBilinear,
} from './math_png.mjs';
import { FRONT_X, PROF_U } from './corpo.mjs';
import { HEAD_Y_MIN, EYE_CX, EYE_CY, EYE_HW } from './rosto.mjs';
import { brushGrain } from './pincel.mjs';
import { computeVertexNormals, buildGridIndices } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '../assets');
const REF_FRENTE = path.join(ASSETS, 'luna_frente_careca.png');
const REF_COSTA = path.join(ASSETS, 'luna_costa.png');
const REF_PERFIL = path.join(ASSETS, 'luna_perfil.png');
const REF_HEAD_F = path.join(ASSETS, 'luna_cabeca_frente.png');
const REF_HEAD_P = path.join(ASSETS, 'luna_cabeca_perfil.png');

// ---------- 1. Normais 100% voltadas para fora ----------
function computeOutwardNormals(part) {
  const indices = part.tri || buildGridIndices(part.rows, part.cols);
  const norm = computeVertexNormals(part.pos, indices);
  const pos = part.pos;
  const n = pos.length / 3;
  let cx = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    cx += pos[i * 3];
    cz += pos[i * 3 + 2];
  }
  cx /= Math.max(1, n);
  cz /= Math.max(1, n);

  let flip = false;
  if (
    part.nome === 'cabeca.face'
    || part.nome === 'cabeca.olhoE'
    || part.nome === 'cabeca.olhoD'
  ) {
    let sumNz = 0;
    for (let i = 0; i < n; i++) sumNz += norm[i * 3 + 2];
    flip = sumNz < 0;
  } else if (part.nome === 'cabeca.nuca') {
    let sumNz = 0;
    for (let i = 0; i < n; i++) sumNz += norm[i * 3 + 2];
    flip = sumNz > 0;
  } else {
    let radialDot = 0;
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      radialDot += (pos[p] - cx) * norm[p] + (pos[p + 2] - cz) * norm[p + 2];
    }
    flip = radialDot < 0;
  }
  if (flip) {
    for (let i = 0; i < norm.length; i++) norm[i] = -norm[i];
  }
  return norm;
}

// ---------- 2. Máscara limpa + erosão + De-Lighting seletivo bilateral ----------
function erodeMask(mask, w, h, passes = 2) {
  let cur = mask;
  for (let p = 0; p < passes; p++) {
    const next = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        if (cur[i] && cur[i - 1] && cur[i + 1] && cur[i - w] && cur[i + w]) next[i] = 1;
      }
    }
    cur = next;
  }
  return cur;
}

function getBBox(mask, w, h, pad = 28) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return {
    x0: Math.max(4, x0 - pad),
    x1: Math.min(w - 5, x1 + pad),
    y0: Math.max(4, y0 - pad),
    y1: Math.min(h - 5, y1 + pad),
  };
}

function delightImage(cleanImg, box) {
  const { width: w, height: h, data } = cleanImg;
  const out = new Uint8Array(data);
  const offsets = [
    [-26, 0], [26, 0], [0, -26], [0, 26],
    [-16, -16], [16, -16], [-16, 16], [16, 16],
    [-10, 0], [10, 0], [0, -10], [0, 10],
    [-38, -14], [38, 14], [-14, 38], [14, -38],
  ];
  const invSigma2 = 1 / (2 * 40 * 40);

  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const i = (y * w + x) * 3;
      const r0 = data[i], g0 = data[i + 1], b0 = data[i + 2];
      const l0 = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
      // Preserva intactos pretos profundos (cílios/pupila/roupa) e brilhos especulares (catchlights!)
      if (l0 < 34 || l0 > 234) {
        out[i] = r0; out[i + 1] = g0; out[i + 2] = b0;
        continue;
      }
      let lSum = l0 * 0.55, wSum = 0.55;
      for (let k = 0; k < offsets.length; k++) {
        const nx = clamp(x + offsets[k][0], 0, w - 1);
        const ny = clamp(y + offsets[k][1], 0, h - 1);
        const ni = (ny * w + nx) * 3;
        const nr = data[ni], ng = data[ni + 1], nb = data[ni + 2];
        const d2 = (nr - r0) * (nr - r0) + (ng - g0) * (ng - g0) + (nb - b0) * (nb - b0);
        const wt = Math.exp(-d2 * invSigma2);
        lSum += (0.299 * nr + 0.587 * ng + 0.114 * nb) * wt;
        wSum += wt;
      }
      const lLocal = lSum / wSum;
      const gain = clamp((l0 + (lLocal - l0) * 0.26) / Math.max(8, l0), 0.86, 1.16);
      const r = r0 * gain, g = g0 * gain, b = b0 * gain;
      const lm = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = 1.07;
      out[i] = clamp(Math.round(lm + (r - lm) * sat), 0, 255);
      out[i + 1] = clamp(Math.round(lm + (g - lm) * sat), 0, 255);
      out[i + 2] = clamp(Math.round(lm + (b - lm) * sat), 0, 255);
    }
  }
  return { width: w, height: h, data: out };
}

// Janelas de detalhe fino para corpo vs close 1024×1024 da cabeça
const isHeadFaceZone = (x, y) => y >= 440 && y <= 750 && x >= 310 && x <= 714;
const isBodyDetailZone = (x, y, cx) => {
  if (y >= 170 && y <= 315 && Math.abs(x - cx) <= 95) return true;
  if (y >= 880 && y <= 1060 && Math.abs(x - cx) >= 180) return true;
  if (y >= 1630 && y <= 1795) return true;
  return false;
};

// ---------- 3. MODO 1: Kuwahara Anisotrópico com Tensor de Estrutura (Sobel) ----------
function buildKuwaharaMap(delitImg, box, cx, isHeadSheet = false) {
  const { width: w, height: h, data } = delitImg;
  const out = new Uint8Array(data);
  const cosT = new Float32Array(w * h);
  const sinT = new Float32Array(w * h);

  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const idx = y * w + x;
      const lum = (xx, yy) => {
        const p = (yy * w + xx) * 3;
        return 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      };
      const gx = (lum(x + 1, y - 1) + 2 * lum(x + 1, y) + lum(x + 1, y + 1))
               - (lum(x - 1, y - 1) + 2 * lum(x - 1, y) + lum(x - 1, y + 1));
      const gy = (lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1))
               - (lum(x - 1, y - 1) + 2 * lum(x, y - 1) + lum(x + 1, y - 1));
      const mag = Math.hypot(gx, gy);
      if (mag > 4) { cosT[idx] = -gy / mag; sinT[idx] = gx / mag; }
      else { cosT[idx] = 1; sinT[idx] = 0; }
    }
  }

  const qSigns = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const idx = y * w + x;
      const isFace = isHeadSheet ? isHeadFaceZone(x, y) : false;
      const fine = isHeadSheet ? isFace : isBodyDetailZone(x, y, cx);
      const radU = isFace ? 2 : (fine ? 3 : 6);
      const radV = isFace ? 2 : (fine ? 2 : 4);
      const ct = cosT[idx], st = sinT[idx];
      let totR = 0, totG = 0, totB = 0, totW = 0;
      for (let q = 0; q < 4; q++) {
        const su = qSigns[q][0], sv = qSigns[q][1];
        let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, cnt = 0;
        const step = fine ? 1 : 2;
        for (let du = 0; du <= radU; du += step) {
          for (let dv = 0; dv <= radV; dv += step) {
            const uu = du * su, vv = dv * sv;
            const sx = clamp(Math.round(x + uu * ct - vv * st), 0, w - 1);
            const sy = clamp(Math.round(y + uu * st + vv * ct), 0, h - 1);
            const p = (sy * w + sx) * 3;
            const r = data[p], g = data[p + 1], b = data[p + 2];
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            sr += r; sg += g; sb += b; sl += l; sl2 += l * l; cnt++;
          }
        }
        const mr = sr / cnt, mg = sg / cnt, mb = sb / cnt;
        const ml = sl / cnt;
        const variance = Math.max(0, sl2 / cnt - ml * ml);
        const wt = 1 / Math.pow(1 + variance * 0.036, 3.2);
        totR += mr * wt; totG += mg * wt; totB += mb * wt; totW += wt;
      }
      const o = idx * 3;
      out[o] = clamp(Math.round(totR / totW), 0, 255);
      out[o + 1] = clamp(Math.round(totG / totW), 0, 255);
      out[o + 2] = clamp(Math.round(totB / totW), 0, 255);
    }
  }
  return { width: w, height: h, data: out };
}

// ---------- 4. MODO 2: Superpixels SLIC / Pinceladas Fortiche (4 iterações!) ----------
function buildForticheMap(delitImg, fgMask, box, cx, isHeadSheet = false) {
  const { width: w, height: h, data } = delitImg;
  const out = new Uint8Array(data);
  const seeds = [];
  for (let y = box.y0; y <= box.y1; y += 5) {
    for (let x = box.x0; x <= box.x1; x += 5) {
      if (!fgMask[y * w + x]) continue;
      const isFace = isHeadSheet ? isHeadFaceZone(x, y) : false;
      const fine = isHeadSheet ? isFace : isBodyDetailZone(x, y, cx);
      if (!isFace) {
        if (fine && ((x - box.x0) % 10 !== 0 || (y - box.y0) % 10 !== 0)) continue;
        if (!fine && ((x - box.x0) % 20 !== 0 || (y - box.y0) % 20 !== 0)) continue;
      }
      const jx = clamp(x + (((x * 7 + y * 13) % 5) - 2), box.x0, box.x1);
      const jy = clamp(y + (((x * 11 + y * 5) % 5) - 2), box.y0, box.y1);
      const p = (jy * w + jx) * 3;
      seeds.push({
        x: jx, y: jy,
        r: data[p], g: data[p + 1], b: data[p + 2],
        step: isFace ? 5.2 : (fine ? 9.5 : 19.5),
        sx: 0, sy: 0, sr: 0, sg: 0, sb: 0, cnt: 0,
        grx: 0, gry: 0, ggx: 0, ggy: 0, gbx: 0, gby: 0, sxx: 0, syy: 0,
      });
    }
  }

  const labels = new Int32Array(w * h);
  labels.fill(-1);
  const bestDist = new Float32Array(w * h);

  for (let iter = 0; iter < 4; iter++) {
    bestDist.fill(1e12);
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k];
      const rad = Math.ceil(s.step * 1.55);
      const xMin = Math.max(box.x0, Math.floor(s.x - rad));
      const xMax = Math.min(box.x1, Math.ceil(s.x + rad));
      const yMin = Math.max(box.y0, Math.floor(s.y - rad));
      const yMax = Math.min(box.y1, Math.ceil(s.y + rad));
      const invS2 = (26 * 26) / (s.step * s.step);

      for (let y = yMin; y <= yMax; y++) {
        const dy = y - s.y;
        const dy2 = dy * dy;
        const row = y * w;
        for (let x = xMin; x <= xMax; x++) {
          const idx = row + x;
          const p = idx * 3;
          const dr = data[p] - s.r, dg = data[p + 1] - s.g, db = data[p + 2] - s.b;
          const dx = x - s.x;
          const d = dr * dr + dg * dg + db * db + (dx * dx + dy2) * invS2;
          if (d < bestDist[idx]) { bestDist[idx] = d; labels[idx] = k; }
        }
      }
    }
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k];
      s.sx = s.sy = s.sr = s.sg = s.sb = s.cnt = 0;
    }
    for (let y = box.y0; y <= box.y1; y++) {
      const row = y * w;
      for (let x = box.x0; x <= box.x1; x++) {
        const k = labels[row + x];
        if (k < 0) continue;
        const p = (row + x) * 3;
        const s = seeds[k];
        s.sx += x; s.sy += y; s.sr += data[p]; s.sg += data[p + 1]; s.sb += data[p + 2]; s.cnt++;
      }
    }
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k];
      if (s.cnt > 0) {
        s.x = s.sx / s.cnt; s.y = s.sy / s.cnt;
        s.r = s.sr / s.cnt; s.g = s.sg / s.cnt; s.b = s.sb / s.cnt;
      }
    }
  }

  for (let y = box.y0; y <= box.y1; y++) {
    const row = y * w;
    for (let x = box.x0; x <= box.x1; x++) {
      const k = labels[row + x];
      if (k < 0) continue;
      const s = seeds[k];
      const p = (row + x) * 3;
      const dx = x - s.x, dy = y - s.y;
      s.grx += (data[p] - s.r) * dx; s.gry += (data[p] - s.r) * dy;
      s.ggx += (data[p + 1] - s.g) * dx; s.ggy += (data[p + 1] - s.g) * dy;
      s.gbx += (data[p + 2] - s.b) * dx; s.gby += (data[p + 2] - s.b) * dy;
      s.sxx += dx * dx; s.syy += dy * dy;
    }
  }
  for (let k = 0; k < seeds.length; k++) {
    const s = seeds[k];
    const ex = Math.max(10, s.sxx), ey = Math.max(10, s.syy);
    const damp = s.step < 7 ? 0.54 : 0.24;
    s.grx = (s.grx / ex) * damp; s.gry = (s.gry / ey) * damp;
    s.ggx = (s.ggx / ex) * damp; s.ggy = (s.ggy / ey) * damp;
    s.gbx = (s.gbx / ex) * damp; s.gby = (s.gby / ey) * damp;
  }

  for (let y = box.y0; y <= box.y1; y++) {
    const row = y * w;
    for (let x = box.x0; x <= box.x1; x++) {
      const idx = row + x;
      const k = labels[idx];
      if (k < 0) continue;
      const s = seeds[k];
      const dx = x - s.x, dy = y - s.y;
      const r = s.r + s.grx * dx + s.gry * dy;
      const g = s.g + s.ggx * dx + s.ggy * dy;
      const b = s.b + s.gbx * dx + s.gby * dy;
      let edgeFactor = 1.0;
      const kr = x + 1 <= box.x1 ? labels[idx + 1] : k;
      const kd = y + 1 <= box.y1 ? labels[idx + w] : k;
      if ((kr >= 0 && kr !== k) || (kd >= 0 && kd !== k)) {
        const nb = seeds[kr !== k && kr >= 0 ? kr : kd];
        const diff = Math.hypot(nb.r - s.r, nb.g - s.g, nb.b - s.b);
        if (diff > 34) edgeFactor = 1 - clamp((diff - 34) / 180, 0, 0.08);
      }
      const bristle = 1 + 0.012 * brushGrain(x, y, k * 3.7, 0.14);
      const p = idx * 3;
      out[p] = clamp(Math.round(r * edgeFactor * bristle), 0, 255);
      out[p + 1] = clamp(Math.round(g * edgeFactor * bristle), 0, 255);
      out[p + 2] = clamp(Math.round(b * edgeFactor * bristle), 0, 255);
    }
  }
  return { width: w, height: h, data: out };
}

// ---------- 5. Mapeamento 1:1 uniforme da cabeça 1024×1024 ----------
// Coroa: 67 ↔ 144 | Sobrancelha: 193.5 ↔ 470 | Íris: 222.1 ↔ 544 | Lábio: 282.1 ↔ 698 | Queixo: 320 ↔ 796
function headFrontCoords(x, y) {
  return [512 + x * 2.609, 144 + (y - HEAD_Y_MIN) * 2.577];
}
function headProfCoords(z, y) {
  // Alinhado com HEAD_P (facing +X): z = +116 (ponta nariz) ↔ x = 792; crown 67 ↔ y = 140
  return [492 + z * 2.577, 140 + (y - HEAD_Y_MIN) * 2.577];
}

// Projeção 360° limpa usando as 5 folhas!
function sampleLunaProjected(partNome, x, y, z, nx, ny, nz, procRGB, imgs) {
  const zona = partNome.split('.')[0];

  // Cabelo, boca interna, cílios e joias prateadas preservam pigmento próprio nítido!
  if (
    zona === 'cabelo'
    || partNome === 'cabeca.boca'
    || partNome === 'cabeca.cilioE'
    || partNome === 'cabeca.cilioD'
    || zona === 'colar'
  ) {
    return procRGB;
  }

  // Tênis: detalhes esculpidos 3D preservam pigmento puro; cabedal branco mistura toque suave da folha!
  if (zona === 'tenis') {
    if (
      partNome.startsWith('tenis.faixa')
      || partNome.startsWith('tenis.entressola')
      || partNome.startsWith('tenis.cadarco')
      || partNome.startsWith('tenis.puxador')
      || partNome.startsWith('tenis.lingua')
    ) return procRGB;
    const cF = sampleBilinear(imgs.front, FRONT_X + x, Math.min(y, 1786));
    return mix3(procRGB, cF, 0.14);
  }

  // Cabeça (face / nuca / olho / orelha): projeção 100% fiel do close 1024×1024!
  if (zona === 'cabeca') {
    if (partNome === 'cabeca.olhoE' || partNome === 'cabeca.olhoD') {
      const [fx, fy] = headFrontCoords(x, y);
      return sampleBilinear(imgs.headF, fx, fy);
    }
    if (partNome === 'cabeca.nuca') return procRGB;
    if (partNome === 'cabeca.orelhaE' || partNome === 'cabeca.orelhaD') {
      const [px, py] = headProfCoords(z, y);
      const cP = sampleBilinear(imgs.headP, px, py);
      const lum = 0.299 * cP[0] + 0.587 * cP[1] + 0.114 * cP[2];
      const chroma = Math.max(cP[0], cP[1], cP[2]) - Math.min(cP[0], cP[1], cP[2]);
      if (lum < 162 || (chroma < 14 && lum < 215)) return procRGB;
      return mix3(procRGB, cP, 0.58);
    }
    // Helper: detecta vazamento de contorno de tinta preta / fundo cinza-branco na pele (pele da Luna é sempre pêssego quente r - b >= 18!)
    const isCleanSkin = c => {
      const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
      const ch = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
      const warmth = c[0] - c[2];
      return l >= 166 && l <= 244 && warmth >= 18 && !(ch < 14 && l < 222);
    };

    // cabeca.face: pele limpa sob os globos oculares E cílio superior (zero risco escuro ao piscar!)
    const [fx, fy] = headFrontCoords(x, y);
    let cF = sampleBilinear(imgs.headF, fx, fy);
    const inEyeBox = Math.abs(x) <= 68 && y >= 180 && y <= 254;
    const inMouthBox = Math.abs(x) <= 28 && y >= 268 && y <= 296;

    if (Math.abs(x) >= EYE_CX - EYE_HW - 3 && Math.abs(x) <= EYE_CX + EYE_HW + 3 && y >= EYE_CY - 22 && y <= EYE_CY + 16) {
      const ex = (Math.abs(x) - EYE_CX) / (EYE_HW + 1.5);
      const ey = (y - (EYE_CY - 3)) / 15.5;
      const ed = Math.hypot(ex, ey);
      if (ed < 1.15) {
        const maskLid = 1 - fade((ed - 0.72) / 0.43);
        const topRaw = sampleBilinear(imgs.headF, fx, 482);
        const botRaw = sampleBilinear(imgs.headF, fx, 588);
        const topSkin = isCleanSkin(topRaw) ? topRaw : procRGB;
        const botSkin = isCleanSkin(botRaw) ? botRaw : procRGB;
        const ty = clamp((y - (EYE_CY - 18)) / 30, 0, 1);
        const lidTone = mix3(topSkin, botSkin, ty * 0.55);
        cF = mix3(cF, lidTone, maskLid);
      }
    }

    // Fora da caixa de olhos/sobrancelhas/boca, rejeita linhas pretas de contorno da folha!
    if (!inEyeBox && !inMouthBox && !isCleanSkin(cF)) {
      cF = procRGB;
    }

    // Suaviza borda lateral da bochecha/têmpora (evita listras horizontais da frente esticada!)
    const outerCheekFade = fade((Math.abs(x) - 58) / 18) * fade((y - 210) / 18) * (1 - fade((y - 294) / 16));
    if (outerCheekFade > 0.001) {
      cF = mix3(cF, procRGB, outerCheekFade * 0.65);
    }

    const [px, py] = headProfCoords(z, y);
    let cP = sampleBilinear(imgs.headP, px, py);
    const inProfEyeBox = z > 72 && y >= 186 && y <= 252;
    if (!inProfEyeBox && !isCleanSkin(cP)) {
      cP = procRGB;
    }
    // Não mistura contorno do perfil na mandíbula/bochecha frontal (z > 24 && y > 236)!
    const frontJawGuard = 1 - fade((z - 16) / 28) * fade((y - 230) / 30);
    const sideW = fade((Math.abs(nx) - 0.62) / 0.34) * fade((34 - z) / 50) * frontJawGuard;
    const backW = fade((-nz - 0.12) / 0.38);
    const wProf = clamp(Math.max(sideW, backW), 0, 1);
    let blended = mix3(cF, cP, wProf);
    // Transição suave do queixo/pescoço inferior (y = 290..320) evitando degrau horizontal
    const chinNeckFade = fade((y - 290) / 24);
    if (chinNeckFade > 0.001) {
      blended = mix3(blended, procRGB, chinNeckFade * 0.85);
    }
    return blended;
  }

  // Corpo, top, shorts, braços, mãos, pernas: FRENTE + COSTA REAIS + PERFIL!
  const uF = FRONT_X + x;
  const uP = PROF_U + z;
  const cF = sampleBilinear(imgs.front, uF, y);
  const cB = sampleBilinear(imgs.back, uF, y);
  const cP = sampleBilinear(imgs.prof, uP, y);

  const isCleanBodySkin = c => {
    const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const ch = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
    const warmth = c[0] - c[2];
    return l >= 164 && l <= 228 && warmth >= 20 && !(ch < 14 && l < 220);
  };

  // Mãos e punhos: frente pura + unhas procedurais nítidas (zero halo branco no dorso!)
  if (zona === 'mao') {
    const out = partNome.includes('.unha') ? mix3(cF, procRGB, 0.62) : cF;
    if (!isCleanBodySkin(out)) return mix3(out, procRGB, 0.90);
    const backShade = nz < -0.15 ? 0.96 : 1.0;
    return [out[0] * backShade, out[1] * backShade, out[2] * backShade];
  }

  if (zona === 'braco') {
    if (!isCleanBodySkin(cF)) return procRGB;
    const rim = fade((Math.abs(nx) - 0.68) / 0.28);
    const skin = mix3(cF, procRGB, rim * 0.85);
    const backShade = nz < -0.15 ? 0.95 : 1.0;
    return [skin[0] * backShade, skin[1] * backShade, skin[2] * backShade];
  }

  // Roupas pretas: frente + costa REAIS (racerback fiel nas costas!) sem halo cinza/branco nas bordas!
  if (zona === 'top' || zona === 'shorts') {
    if (partNome.startsWith('top.alca')) return procRGB;
    const wBack = fade((-nz - 0.10) / 0.44);
    const base = mix3(cF, cB, wBack);
    const lum = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2];
    const sideGuard = fade((Math.abs(nx) - 0.72) / 0.24);
    const haloBlend = clamp(Math.max(fade((lum - 54) / 22), sideGuard * 0.85), 0, 1);
    return mix3(base, procRGB, haloBlend);
  }

  // Pernas (com tornozelo 100% limpo acima do colarinho do tênis!) e tronco/pescoço
  const wBack = fade((-nz - 0.14) / 0.46);
  let col = mix3(cF, cB, wBack);
  if (zona === 'perna' && y >= 1500) {
    if (!isCleanBodySkin(col)) col = procRGB;
    const ankleFade = fade((y - 1600) / 40);
    if (ankleFade > 0.001) col = mix3(col, procRGB, ankleFade * 0.92);
  } else if (zona === 'perna' && Math.abs(nx) > 0.60) {
    const wProf = fade((Math.abs(nx) - 0.60) / 0.34) * (1 - wBack * 0.5);
    const legProf = isCleanBodySkin(cP) ? cP : procRGB;
    col = mix3(col, legProf, wProf * 0.52);
  }
  if (zona === 'colo') {
    // Pescoço/ombros limpos contra halo cinza e sombra do cabelo!
    if (!isCleanBodySkin(col)) return procRGB;
    if (y < 372) col = mix3(procRGB, col, fade((y - 332) / 40));
  }
  return col;
}

// ---------- 6. MODO 3: Nuvem de Gotas de Tinta 3D (RBF Anisotrópico 3 camadas!) ----------
function buildMode3InkDrops(parts, normalsPerPart, delitImgs) {
  const dropGrid = new Map();
  const fineZones = new Set(['cabeca', 'mao', 'tenis', 'cabelo']);
  const hashes = {
    ultra: new Map(),
    fine: new Map(),
    coarse: new Map(),
  };
  let dropCount = 0;

  function getTier(zona, x, y) {
    if (zona === 'cabeca' && y >= 180 && y <= 296 && Math.abs(x) <= 72) return ['ultra', 1.65];
    if (fineZones.has(zona)) return ['fine', 3.4];
    return ['coarse', 7.2];
  }

  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];
    const zona = part.nome.split('.')[0];
    if (
      part.nome === 'cabeca.boca'
      || part.nome === 'cabeca.cilioE'
      || part.nome === 'cabeca.cilioD'
      || zona === 'colar'
    ) continue;

    const pos = part.pos;
    const norm = normalsPerPart[pi];
    const n = pos.length / 3;
    const isEye = part.nome === 'cabeca.olhoE' || part.nome === 'cabeca.olhoD';
    const groupTag = isEye
      ? 'olho'
      : (zona === 'cabeca' || zona === 'colo' || zona === 'braco' || zona === 'perna' || zona === 'mao')
        ? 'pele'
        : zona;

    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const x = pos[p], y = pos[p + 1], z = pos[p + 2];
      const nx = norm[p], ny = norm[p + 1], nz = norm[p + 2];
      const [tier, cell] = getTier(zona, x, y);
      const gx = Math.floor(x / cell);
      const gy = Math.floor(y / cell);
      const gz = Math.floor(z / cell);
      const key = `${tier}:${groupTag}:${gx},${gy},${gz}`;
      const rgb = sampleLunaProjected(
        part.nome, x, y, z, nx, ny, nz,
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        delitImgs,
      );
      let acc = dropGrid.get(key);
      if (!acc) {
        acc = { tier, groupTag, cell, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, cnt: 0 };
        dropGrid.set(key, acc);
      }
      acc.x += x; acc.y += y; acc.z += z;
      acc.nx += nx; acc.ny += ny; acc.nz += nz;
      acc.r += rgb[0]; acc.g += rgb[1]; acc.b += rgb[2];
      acc.cnt++;
    }
  }

  for (const acc of dropGrid.values()) {
    const inv = 1 / acc.cnt;
    const x = acc.x * inv, y = acc.y * inv, z = acc.z * inv;
    const nlen = Math.hypot(acc.nx, acc.ny, acc.nz) || 1;
    const nx = acc.nx / nlen, ny = acc.ny / nlen, nz = acc.nz / nlen;
    const horizBias = acc.groupTag === 'pele' && y > 180 && y < 296;
    let tx = horizBias ? nz : 0, ty = horizBias ? 0 : 1, tz = horizBias ? -nx : 0;
    const dotN = tx * nx + ty * ny + tz * nz;
    tx -= dotN * nx; ty -= dotN * ny; tz -= dotN * nz;
    const tlen = Math.hypot(tx, ty, tz) || 1;
    tx /= tlen; ty /= tlen; tz /= tlen;

    const drop = {
      groupTag: acc.groupTag,
      x, y, z, nx, ny, nz, tx, ty, tz,
      r: acc.r * inv, g: acc.g * inv, b: acc.b * inv,
      rad: acc.cell * 1.12,
      aspect: acc.tier === 'ultra' ? 1.25 : (acc.tier === 'fine' ? 1.45 : 1.72),
    };
    dropCount++;
    const hMap = hashes[acc.tier];
    const hKey = `${acc.groupTag}:${Math.floor(x / acc.cell)},${Math.floor(y / acc.cell)},${Math.floor(z / acc.cell)}`;
    let bucket = hMap.get(hKey);
    if (!bucket) { bucket = []; hMap.set(hKey, bucket); }
    bucket.push(drop);
  }

  const outCols = new Array(parts.length);
  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];
    const zona = part.nome.split('.')[0];
    const pos = part.pos;
    const norm = normalsPerPart[pi];
    const n = pos.length / 3;
    const col = new Float64Array(pos.length);

    if (
      part.nome === 'cabeca.boca'
      || part.nome === 'cabeca.cilioE'
      || part.nome === 'cabeca.cilioD'
      || zona === 'colar'
      || part.nome.startsWith('tenis.faixa')
      || part.nome.startsWith('tenis.entressola')
      || part.nome.startsWith('tenis.cadarco')
      || part.nome.startsWith('tenis.puxador')
    ) {
      col.set(part.col);
      outCols[pi] = col;
      continue;
    }

    const isEye = part.nome === 'cabeca.olhoE' || part.nome === 'cabeca.olhoD';
    const groupTag = isEye
      ? 'olho'
      : (zona === 'cabeca' || zona === 'colo' || zona === 'braco' || zona === 'perna' || zona === 'mao')
        ? 'pele'
        : zona;

    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const x = pos[p], y = pos[p + 1], z = pos[p + 2];
      const nx = norm[p], ny = norm[p + 1], nz = norm[p + 2];
      const [tier, cell] = getTier(zona, x, y);
      const hMap = hashes[tier];
      const bx = Math.floor(x / cell), by = Math.floor(y / cell), bz = Math.floor(z / cell);

      let sr = 0, sg = 0, sb = 0, sw = 0, sr2 = 0, sg2 = 0, sb2 = 0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const bucket = hMap.get(`${groupTag}:${bx + dx},${by + dy},${bz + dz}`);
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b++) {
              const d = bucket[b];
              const vx = x - d.x, vy = y - d.y, vz = z - d.z;
              const along = vx * d.tx + vy * d.ty + vz * d.tz;
              const alongN = vx * d.nx + vy * d.ny + vz * d.nz;
              const px = vx - along * d.tx - alongN * d.nx;
              const py = vy - along * d.ty - alongN * d.ny;
              const pz = vz - along * d.tz - alongN * d.nz;
              const perp2 = px * px + py * py + pz * pz;
              const ra = d.rad * d.aspect, rp = d.rad, rn = d.rad * 0.72;
              const q2 = (along * along) / (ra * ra) + perp2 / (rp * rp) + (alongN * alongN) / (rn * rn);
              if (q2 > 6.0) continue;
              const nd = Math.max(0, nx * d.nx + ny * d.ny + nz * d.nz);
              const wt = Math.exp(-2.15 * q2) * (0.15 + 0.85 * nd);
              sr += d.r * wt; sg += d.g * wt; sb += d.b * wt;
              sr2 += d.r * d.r * wt; sg2 += d.g * d.g * wt; sb2 += d.b * d.b * wt;
              sw += wt;
            }
          }
        }
      }
      if (sw > 1e-6) {
        const r = sr / sw, g = sg / sw, b = sb / sw;
        const varColor = Math.max(0, (sr2 / sw - r * r) + (sg2 / sw - g * g) + (sb2 / sw - b * b));
        const pool = 1 - clamp(Math.sqrt(varColor) * 0.0010, 0, 0.055);
        const grain = 1 + 0.018 * brushGrain(x, y, z, 0.14);
        const f = pool * grain;
        col[p] = clamp(r * f, 0, 255);
        col[p + 1] = clamp(g * f, 0, 255);
        col[p + 2] = clamp(b * f, 0, 255);
      } else {
        col[p] = part.col[p]; col[p + 1] = part.col[p + 1]; col[p + 2] = part.col[p + 2];
      }
    }
    outCols[pi] = col;
  }
  return { cols: outCols, dropCount };
}

// ---------- 7. Orquestrador principal dos 3 modos pictóricos ----------
function prepSheet(filePath) {
  const raw = readPng(filePath);
  const mask = erodeMask(computeForegroundMask(raw, 24), raw.width, raw.height, 2);
  const box = getBBox(mask, raw.width, raw.height, 28);
  const clean = fillByNearestMask(raw, mask);
  const delit = delightImage(clean, box);
  return { mask, box, delit };
}

export function buildAllPictorialModes(parts) {
  const t0 = Date.now();
  const sF = prepSheet(REF_FRENTE);
  const sB = prepSheet(REF_COSTA);
  const sP = prepSheet(REF_PERFIL);
  const sHF = prepSheet(REF_HEAD_F);
  const sHP = prepSheet(REF_HEAD_P);

  const normalsPerPart = parts.map(computeOutwardNormals);

  // MODO 1: Carimbo Pictórico (De-Lighting + Kuwahara Anisotrópico / Sobel)
  const kuwImgs = {
    front: buildKuwaharaMap(sF.delit, sF.box, FRONT_X, false),
    back: buildKuwaharaMap(sB.delit, sB.box, FRONT_X, false),
    prof: buildKuwaharaMap(sP.delit, sP.box, PROF_U, false),
    headF: buildKuwaharaMap(sHF.delit, sHF.box, 512, true),
    headP: buildKuwaharaMap(sHP.delit, sHP.box, 492, true),
  };
  const modo1 = parts.map((part, pi) => {
    const pos = part.pos, norm = normalsPerPart[pi];
    const n = pos.length / 3;
    const col = new Float64Array(pos.length);
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const rgb = sampleLunaProjected(
        part.nome, pos[p], pos[p + 1], pos[p + 2],
        norm[p], norm[p + 1], norm[p + 2],
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        kuwImgs,
      );
      const grain = 1 + 0.018 * brushGrain(pos[p], pos[p + 1], pos[p + 2], 0.16);
      col[p] = clamp(rgb[0] * grain, 0, 255);
      col[p + 1] = clamp(rgb[1] * grain, 0, 255);
      col[p + 2] = clamp(rgb[2] * grain, 0, 255);
    }
    return col;
  });

  // MODO 2: Pinceladas Fortiche (4 Iterações SLIC Superpixels / Guache)
  const fortImgs = {
    front: buildForticheMap(sF.delit, sF.mask, sF.box, FRONT_X, false),
    back: buildForticheMap(sB.delit, sB.mask, sB.box, FRONT_X, false),
    prof: buildForticheMap(sP.delit, sP.mask, sP.box, PROF_U, false),
    headF: buildForticheMap(sHF.delit, sHF.mask, sHF.box, 512, true),
    headP: buildForticheMap(sHP.delit, sHP.mask, sHP.box, 492, true),
  };
  const modo2 = parts.map((part, pi) => {
    const pos = part.pos, norm = normalsPerPart[pi];
    const n = pos.length / 3;
    const col = new Float64Array(pos.length);
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      let rgb = sampleLunaProjected(
        part.nome, pos[p], pos[p + 1], pos[p + 2],
        norm[p], norm[p + 1], norm[p + 2],
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        fortImgs,
      );
      if (part.nome.startsWith('cabelo.')) {
        const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        const qLum = Math.round(lum / 14) * 14;
        const sc = qLum / Math.max(12, lum);
        const br = 1 + 0.022 * brushGrain(pos[p], pos[p + 1], pos[p + 2], 0.11);
        rgb = [rgb[0] * sc * br, rgb[1] * sc * br, rgb[2] * sc * br];
      }
      col[p] = clamp(rgb[0], 0, 255);
      col[p + 1] = clamp(rgb[1], 0, 255);
      col[p + 2] = clamp(rgb[2], 0, 255);
    }
    return col;
  });

  // MODO 3: Nuvem de Gotas de Tinta 3D (RBF Anisotrópico)
  const delitImgs = {
    front: sF.delit,
    back: sB.delit,
    prof: sP.delit,
    headF: sHF.delit,
    headP: sHP.delit,
  };
  const { cols: modo3, dropCount } = buildMode3InkDrops(parts, normalsPerPart, delitImgs);

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`   -> 3 modos pictóricos REAIS da Luna gerados em ${elapsed}s (Modo 3 usou ${dropCount.toLocaleString('pt-BR')} gotas de tinta 3D).`);

  return { kuwahara: modo1, fortiche: modo2, gotas: modo3 };
}
