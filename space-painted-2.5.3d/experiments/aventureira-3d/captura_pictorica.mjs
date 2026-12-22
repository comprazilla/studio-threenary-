/**
 * Motor de Captura Pictórica 3D (3 Modos Automáticos — ZERO PNG no HTML final!)
 *
 * Lê as folhas de referência APENAS no momento do build e gera 3 representações
 * pictóricas genuinamente distintas e pintadas diretamente sobre os vértices 3D:
 *
 *  Modo 1 — Carimbo Pictórico (De-Lighting + Kuwahara Anisotrópico / Óleo)
 *  Modo 2 — Pinceladas Fortiche (Superpixels SLIC / Manchas Vetoriais de Guache)
 *  Modo 3 — Nuvem de Gotas de Tinta 3D (RBF / Color Splats Espaciais)
 *
 * Todos preservam 100% da geometria 3D real, do rig de 17 ossos e dos morphs
 * (piscar, falar, vestir, fechar dedos) sem embutir nenhuma imagem no HTML final.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readPng, clamp, fade, mix3, computeForegroundMask, fillByNearestMask, sampleBilinear,
} from './math_png.mjs';
import { FRONT_X, PROF_U } from './corpo.mjs';
import { brushGrain } from './pincel.mjs';
import { computeVertexNormals, buildGridIndices } from './render_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REF_FRENTE = path.resolve(HERE, '../assets/aventureira3d_frente.png');
const REF_PERFIL = path.resolve(HERE, '../assets/aventureira3d_perfil.png');

// ---------- 1. Normais 100% voltadas para fora (imune à mão esquerda do eixo Y da folha!) ----------
function computeOutwardNormals(part) {
  const indices = part.tri || buildGridIndices(part.rows, part.cols);
  const norm = computeVertexNormals(part.pos, indices);
  const pos = part.pos;
  const n = pos.length / 3;

  // Calcula centro geométrico (cx, cz) da peça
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
    || part.nome === 'cabeca.queixo'
    || part.nome === 'cabeca.olhoE'
    || part.nome === 'cabeca.olhoD'
  ) {
    // Cascas frontais: média de nz DEVE ser positiva (+Z aponta para a câmera frontal)
    let sumNz = 0;
    for (let i = 0; i < n; i++) sumNz += norm[i * 3 + 2];
    flip = sumNz < 0;
  } else if (part.nome === 'cabeca.nuca') {
    // Casca traseira do crânio: média de nz DEVE ser negativa (-Z aponta para as costas)
    let sumNz = 0;
    for (let i = 0; i < n; i++) sumNz += norm[i * 3 + 2];
    flip = sumNz > 0;
  } else {
    // Volumes fechados / tubulares / orgânicos: normal radial média deve apontar para fora do centro (cx, cz)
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

// ---------- 2. Máscara limpa + erosão de borda + De-Lighting preservando brilhos e materiais ----------
function erodeMask(mask, w, h, passes = 2) {
  let cur = mask;
  for (let p = 0; p < passes; p++) {
    const next = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        if (cur[i] && cur[i - 1] && cur[i + 1] && cur[i - w] && cur[i + w]) {
          next[i] = 1;
        }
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

/**
 * De-Lighting seletivo por similaridade cromática (bilateral amplo):
 * Suaviza gradientes de estúdio congelados DENTRO de cada material mantendo intactos
 * os brilhos dos olhos (catchlights), cílios, íris esmeralda e contornos da roupa.
 */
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

      // Preserva intactos pretos profundos (pupila/cílios) e brancos especulares (brilho nos olhos)
      if (l0 < 34 || l0 > 232) {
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
        const nl = 0.299 * nr + 0.587 * ng + 0.114 * nb;
        lSum += nl * wt;
        wSum += wt;
      }
      const lLocal = lSum / wSum;
      // Suaviza 28% da luz congelada de estúdio para a luz 3D real atuar sem "cara de PNG"
      const gain = clamp((l0 + (lLocal - l0) * 0.28) / Math.max(8, l0), 0.85, 1.18);
      let r = r0 * gain, g = g0 * gain, b = b0 * gain;
      // Leve saturação pictórica de pigmento (guache/óleo)
      const lm = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = 1.09;
      out[i] = clamp(Math.round(lm + (r - lm) * sat), 0, 255);
      out[i + 1] = clamp(Math.round(lm + (g - lm) * sat), 0, 255);
      out[i + 2] = clamp(Math.round(lm + (b - lm) * sat), 0, 255);
    }
  }
  return { width: w, height: h, data: out };
}

function isFaceFeatureZone(x, y, cx) {
  return y >= 376 && y <= 496 && Math.abs(x - cx) <= 72;
}

function isDetailZone(x, y, cx) {
  if (isFaceFeatureZone(x, y, cx)) return true;
  if (y >= 798 && y <= 982 && Math.abs(x - cx) <= 185) return true;
  if (y >= 945 && y <= 1130 && Math.abs(x - cx) >= 210) return true;
  if (y >= 1625 && y <= 1705) return true;
  return false;
}

// ---------- 3. MODO 1: Carimbo Pictórico (De-Lighting + Kuwahara Anisotrópico / Óleo) ----------
function buildKuwaharaMap(delitImg, box, cx) {
  const { width: w, height: h, data } = delitImg;
  const out = new Uint8Array(data);

  // Calcula ângulo tangente local (tensor de estrutura via Sobel)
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
      if (mag > 4) {
        cosT[idx] = -gy / mag;
        sinT[idx] = gx / mag;
      } else {
        cosT[idx] = 1;
        sinT[idx] = 0;
      }
    }
  }

  const qSigns = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const idx = y * w + x;
      const isFace = isFaceFeatureZone(x, y, cx);
      const fine = isDetailZone(x, y, cx);
      // Pincel fino nos olhos/lábios (preserva 100% da expressão), pincel cremoso a óleo no corpo/roupa!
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

// ---------- 4. MODO 2: Pinceladas Fortiche (Superpixels SLIC / Manchas Vetoriais de Guache) ----------
function buildForticheMap(delitImg, fgMask, box, cx) {
  const { width: w, height: h, data } = delitImg;
  const out = new Uint8Array(data);

  // Sementes adaptativas: micro-planos no rosto/olhos/lábios, pinceladas largas de guache no corpo/traje
  const seeds = [];
  for (let y = box.y0; y <= box.y1; y += 5) {
    for (let x = box.x0; x <= box.x1; x += 5) {
      if (!fgMask[y * w + x]) continue;
      const isFace = isFaceFeatureZone(x, y, cx);
      const fine = isDetailZone(x, y, cx);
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

  // 4 iterações SLIC para encaixar cada plano de guache exatamente nas bordas da personagem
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
          const dr = data[p] - s.r;
          const dg = data[p + 1] - s.g;
          const db = data[p + 2] - s.b;
          const dx = x - s.x;
          const d = dr * dr + dg * dg + db * db + (dx * dx + dy2) * invS2;
          if (d < bestDist[idx]) {
            bestDist[idx] = d;
            labels[idx] = k;
          }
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
        s.sx += x; s.sy += y;
        s.sr += data[p]; s.sg += data[p + 1]; s.sb += data[p + 2];
        s.cnt++;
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

  // Plano linear de guache estilo Arcane/Fortiche (facetas limpas com leve modelado tonal)
  for (let y = box.y0; y <= box.y1; y++) {
    const row = y * w;
    for (let x = box.x0; x <= box.x1; x++) {
      const k = labels[row + x];
      if (k < 0) continue;
      const s = seeds[k];
      const p = (row + x) * 3;
      const dx = x - s.x, dy = y - s.y;
      s.grx += (data[p] - s.r) * dx;
      s.gry += (data[p] - s.r) * dy;
      s.ggx += (data[p + 1] - s.g) * dx;
      s.ggy += (data[p + 1] - s.g) * dy;
      s.gbx += (data[p + 2] - s.b) * dx;
      s.gby += (data[p + 2] - s.b) * dy;
      s.sxx += dx * dx;
      s.syy += dy * dy;
    }
  }
  for (let k = 0; k < seeds.length; k++) {
    const s = seeds[k];
    const ex = Math.max(10, s.sxx), ey = Math.max(10, s.syy);
    const damp = s.step < 7 ? 0.52 : 0.24; // planos largos mais chapados em guache; olhos/lábios nítidos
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
      let r = s.r + s.grx * dx + s.gry * dy;
      let g = s.g + s.ggx * dx + s.ggy * dy;
      let b = s.b + s.gbx * dx + s.gby * dy;

      // Acento discreto de borda de pincel chato (traço Fortiche apenas em contrastes fortes)
      let edgeFactor = 1.0;
      const kr = x + 1 <= box.x1 ? labels[idx + 1] : k;
      const kd = y + 1 <= box.y1 ? labels[idx + w] : k;
      if ((kr >= 0 && kr !== k) || (kd >= 0 && kd !== k)) {
        const nb = seeds[kr !== k && kr >= 0 ? kr : kd];
        const diff = Math.hypot(nb.r - s.r, nb.g - s.g, nb.b - s.b);
        if (diff > 34) {
          edgeFactor = 1 - clamp((diff - 34) / 180, 0, 0.085);
        }
      }
      // Textura orgânica suave de guache sem padrão periódico (zero moiré na testa)
      const bristle = 1 + 0.012 * brushGrain(x, y, k * 3.7, 0.14);
      const p = idx * 3;
      out[p] = clamp(Math.round(r * edgeFactor * bristle), 0, 255);
      out[p + 1] = clamp(Math.round(g * edgeFactor * bristle), 0, 255);
      out[p + 2] = clamp(Math.round(b * edgeFactor * bristle), 0, 255);
    }
  }
  return { width: w, height: h, data: out };
}

// ---------- 5. Projeção 360° consciente de zona (com normais 100% voltadas para fora!) ----------
function sampleZoneProjected(partNome, x, y, z, nx, ny, nz, procRGB, frontImg, profImg, piscarDy = 0) {
  const zona = partNome.split('.')[0];

  // Peças internas/morphs críticos e cabelo 3D preservam pigmento próprio (zero sangramento da folha careca!)
  if (
    zona === 'cabelo'
    || partNome === 'cabeca.boca'
    || partNome === 'cabeca.cilioE'
    || partNome === 'cabeca.cilioD'
  ) {
    return procRGB;
  }

  // Pálpebras animadas: amostram pele limpa logo acima da sobrancelha (zero mancha de cílio/íris!)
  if (partNome === 'cabeca.palpebraE' || partNome === 'cabeca.palpebraD') {
    const col = sampleBilinear(frontImg, FRONT_X + x, 372);
    return [col[0] * 0.94, col[1] * 0.91, col[2] * 0.90];
  }

  // Olhos (íris esmeralda + brilho direto do mapa pictórico da frente)
  if (partNome === 'cabeca.olhoE' || partNome === 'cabeca.olhoD') {
    return sampleBilinear(frontImg, FRONT_X + x, y);
  }

  const uF = FRONT_X + x;
  const uP = PROF_U + z;

  // Cabeça, nuca e orelhas: frente na face frontal (+nz) + perfil sedoso nas têmporas/orelhas/nuca!
  if (zona === 'cabeca') {
    const cF = sampleBilinear(frontImg, uF, y);
    const cP = sampleBilinear(profImg, uP, y);
    if (partNome === 'cabeca.nuca') {
      return cP;
    }
    if (partNome.startsWith('cabeca.orelha')) {
      const wP = fade((Math.abs(nx) - 0.15) / 0.55);
      return mix3(cF, cP, 0.35 + 0.55 * wP);
    }
    // Pálpebra oculta sob cabeca.olhoE/D: quando a personagem pisca, cabeca.olho colapsa e revela cabeca.face!
    // Pinta pele limpa de pálpebra fechada nessa elipse para nunca revelar um "segundo olho" ao piscar!
    if (partNome === 'cabeca.face') {
      const ex = (Math.abs(x) - 39.5) / 22.0;
      const ey = (y - 412.0) / 12.2;
      const ed = Math.hypot(ex, ey);
      if (ed < 1.12) {
        const maskLid = 1 - fade((ed - 0.78) / 0.34);
        const topSkin = sampleBilinear(frontImg, uF, 396.5);
        const botSkin = sampleBilinear(frontImg, uF, 427.5);
        const ty = clamp((y - 400) / 24, 0, 1);
        const lidTone = mix3(topSkin, botSkin, ty * 0.65);
        const crease = 1 - 0.08 * Math.exp(-Math.pow((y - 403.5) / 2.2, 2));
        return mix3(cF, [lidTone[0] * crease, lidTone[1] * crease, lidTone[2] * crease], maskLid);
      }
    }
    // Rosto frontal: 100% frente na zona central (olhos, nariz, boca, bochechas); perfil apenas nas têmporas!
    const sideW = fade((Math.abs(nx) - 0.62) / 0.32) * fade((34 - z) / 48);
    const backW = fade((-nz - 0.08) / 0.38);
    const wProf = clamp(Math.max(sideW, backW), 0, 1);
    return mix3(cF, cP, wProf);
  }

  // Pescoço, canela inferior e pés: perfil totalmente desobstruído -> mistura contínua frente + perfil sem costura em y=1590!
  if (zona === 'colo' || zona === 'pe' || (zona === 'perna' && y >= 1460)) {
    const isFoot = zona === 'pe';
    const isLowerLeg = zona === 'perna';
    const ySamp = isFoot ? Math.min(y, 1690) : y;
    const cF = sampleBilinear(frontImg, uF, ySamp);
    const cP = sampleBilinear(profImg, uP, ySamp);
    const legRamp = isLowerLeg ? fade((y - 1460) / 90) : 1.0;
    const wProf = clamp((fade((Math.abs(nx) - 0.42) / 0.42) + fade((-nz - 0.14) / 0.52) * 0.72) * legRamp, 0, 0.92);
    let base = mix3(cF, cP, wProf);
    if (isFoot || isLowerLeg) {
      // Elimina sangramento escuro do piso/fundo nas bordas da canela, dedos externos e sob o arco medial
      const lum = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2];
      const darkFloor = (1 - fade((lum - 92) / 68)) * legRamp;
      if (darkFloor > 0.01) {
        const cleanY = isFoot ? 1656 : clamp(y, 1490, 1590);
        const cleanSkin = sampleBilinear(frontImg, FRONT_X + Math.sign(x || 1) * 86, cleanY);
        base = mix3(base, [cleanSkin[0] * 0.96, cleanSkin[1] * 0.93, cleanSkin[2] * 0.91], darkFloor * 0.94);
      }
      if (isFoot && partNome.includes('.unha')) {
        return mix3(base, procRGB, 0.68);
      }
    }
    return base;
  }

  // Túnica: frente captura direto (turquesa esquerda + lapela bege direita!); costas mantém malha turquesa limpa
  if (zona === 'tunica') {
    const cF = sampleBilinear(frontImg, uF, y);
    if (nz >= -0.08) return cF;
    const uBackTeal = FRONT_X - Math.abs(x) * 0.62 - 36;
    const cBack = sampleBilinear(frontImg, uBackTeal, clamp(y, 600, 845));
    const wBack = fade((-nz - 0.08) / 0.42);
    return mix3(cF, [cBack[0] * 0.94, cBack[1] * 0.94, cBack[2] * 0.95], wBack);
  }

  // Saia, shorts, cinto e acessórios 3D
  if (zona === 'saia' || zona === 'shorts' || zona === 'cinto') {
    const cF = sampleBilinear(frontImg, uF, y);
    if (nz >= -0.05) return cF;
    if (
      zona === 'cinto'
      && partNome.includes('cinto')
      && !partNome.includes('fivela')
      && !partNome.includes('bolsa')
      && !partNome.includes('cauda')
      && !partNome.includes('ponta')
    ) {
      // Costas do cinto trançado: amostra o segmento limpo de couro trançado sem fivela
      const cCleanBelt = sampleBilinear(frontImg, FRONT_X + 18 + (x % 42) * 0.5, clamp(y, 825, 862));
      return mix3(cF, [cCleanBelt[0] * 0.92, cCleanBelt[1] * 0.92, cCleanBelt[2] * 0.92], fade((-nz - 0.05) / 0.42));
    }
    const backShade = 1 - 0.08 * fade((-nz) / 0.6);
    return [cF[0] * backShade, cF[1] * backShade, cF[2] * backShade];
  }

  // Mãos: captura da frente + preserva definição delicada das unhas em todos os 3 modos
  if (zona === 'mao') {
    const cF = sampleBilinear(frontImg, uF, y);
    const cMixed = partNome.includes('.unha') ? mix3(cF, procRGB, 0.58) : cF;
    const backShade = nz < 0 ? 0.95 : 1.0;
    return [cMixed[0] * backShade, cMixed[1] * backShade, cMixed[2] * backShade];
  }

  // Braços, ombros, faixas, pernas e tronco base
  const cF = sampleBilinear(frontImg, uF, y);
  const backShade = 1 - 0.06 * fade((-nz) / 0.6);
  return [cF[0] * backShade, cF[1] * backShade, cF[2] * backShade];
}

// ---------- 6. MODO 3: Nuvem de Gotas de Tinta 3D (RBF / Color Splats Espaciais) ----------
function buildMode3InkDrops(parts, normalsPerPart, delitFront, delitProf) {
  const dropGrid = new Map();
  const fineZones = new Set(['cabeca', 'cinto', 'mao', 'cabelo']);

  const allDrops = [];
  const hashes = {
    ultra: new Map(), // cell = 1.6u (olhos, sobrancelhas, lábios, fivela)
    fine: new Map(),  // cell = 3.6u (rosto, nuca, cinto, mãos)
    coarse: new Map(), // cell = 7.5u (corpo, roupa, pernas)
  };

  function getTier(zona, x, y) {
    if (zona === 'cabeca' && y >= 375 && y <= 496 && Math.abs(x) <= 72) return ['ultra', 1.65];
    if (zona === 'cinto' && y >= 818 && y <= 975) return ['fine', 3.0];
    if (fineZones.has(zona)) return ['fine', 3.6];
    return ['coarse', 7.5];
  }

  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];
    const zona = part.nome.split('.')[0];
    if (
      part.nome === 'cabeca.boca'
      || part.nome === 'cabeca.cilioE'
      || part.nome === 'cabeca.cilioD'
    ) {
      continue;
    }

    const pos = part.pos;
    const norm = normalsPerPart[pi];
    const n = pos.length / 3;
    const isEye = part.nome === 'cabeca.olhoE' || part.nome === 'cabeca.olhoD';
    const groupTag = isEye
      ? 'olho'
      : (zona === 'cabeca' || zona === 'colo' || zona === 'braco' || zona === 'ombro' || zona === 'perna' || zona === 'pe' || zona === 'mao' || zona === 'tronco' || zona === 'coxaBase')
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
      const piscarDy = part.poses && part.poses.piscar ? part.poses.piscar[p + 1] : 0;
      const rgb = sampleZoneProjected(
        part.nome, x, y, z, nx, ny, nz,
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        delitFront, delitProf, piscarDy,
      );

      let acc = dropGrid.get(key);
      if (!acc) {
        acc = {
          tier, groupTag, cell,
          x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, cnt: 0,
        };
        dropGrid.set(key, acc);
      }
      acc.x += x; acc.y += y; acc.z += z;
      acc.nx += nx; acc.ny += ny; acc.nz += nz;
      acc.r += rgb[0]; acc.g += rgb[1]; acc.b += rgb[2];
      acc.cnt++;
    }
  }

  // Finaliza a nuvem de gotas 3D (a partir daqui as imagens 2D não são mais acessadas!)
  for (const acc of dropGrid.values()) {
    const inv = 1 / acc.cnt;
    const x = acc.x * inv, y = acc.y * inv, z = acc.z * inv;
    const nlen = Math.hypot(acc.nx, acc.ny, acc.nz) || 1;
    const nx = acc.nx / nlen, ny = acc.ny / nlen, nz = acc.nz / nlen;

    const horizBias = (acc.groupTag === 'cinto' || (acc.groupTag === 'pele' && y > 375 && y < 495));
    let tx = horizBias ? nz : 0;
    let ty = horizBias ? 0 : 1;
    let tz = horizBias ? -nx : 0;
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
    allDrops.push(drop);

    const hMap = hashes[acc.tier];
    const bx = Math.floor(x / acc.cell);
    const by = Math.floor(y / acc.cell);
    const bz = Math.floor(z / acc.cell);
    const hKey = `${acc.groupTag}:${bx},${by},${bz}`;
    let bucket = hMap.get(hKey);
    if (!bucket) { bucket = []; hMap.set(hKey, bucket); }
    bucket.push(drop);
  }

  // Repinta todos os vértices 3D consultando APENAS a nuvem de gotas 3D (RBF anisotrópico)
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
    ) {
      col.set(part.col);
      outCols[pi] = col;
      continue;
    }

    const isEye = part.nome === 'cabeca.olhoE' || part.nome === 'cabeca.olhoD';
    const isLid = part.nome === 'cabeca.palpebraE' || part.nome === 'cabeca.palpebraD';
    const groupTag = isEye
      ? 'olho'
      : (zona === 'cabeca' || zona === 'colo' || zona === 'braco' || zona === 'ombro' || zona === 'perna' || zona === 'pe' || zona === 'mao' || zona === 'tronco' || zona === 'coxaBase')
        ? 'pele'
        : zona;

    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const x = pos[p];
      const y = isLid ? 372 : pos[p + 1];
      const z = pos[p + 2];
      const nx = norm[p], ny = norm[p + 1], nz = norm[p + 2];

      const [tier, cell] = isLid ? ['fine', 3.6] : getTier(zona, x, y);
      const hMap = hashes[tier];
      const bx = Math.floor(x / cell);
      const by = Math.floor(y / cell);
      const bz = Math.floor(z / cell);

      let sr = 0, sg = 0, sb = 0, sw = 0;
      let sr2 = 0, sg2 = 0, sb2 = 0;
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

              const ra = d.rad * d.aspect;
              const rp = d.rad;
              const rn = d.rad * 0.72;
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
        // Efeito guache/aquarela úmido sutil onde gotas de pigmentos diferentes se encontram
        const varColor = Math.max(0, (sr2 / sw - r * r) + (sg2 / sw - g * g) + (sb2 / sw - b * b));
        const pool = 1 - clamp(Math.sqrt(varColor) * 0.0011, 0, 0.06);
        const grain = 1 + 0.020 * brushGrain(x, y, z, 0.14);
        const f = pool * grain * (isLid ? 0.94 : 1.0);
        col[p] = clamp(r * f, 0, 255);
        col[p + 1] = clamp(g * f, 0, 255);
        col[p + 2] = clamp(b * f, 0, 255);
      } else {
        col[p] = part.col[p]; col[p + 1] = part.col[p + 1]; col[p + 2] = part.col[p + 2];
      }
    }
    outCols[pi] = col;
  }

  return { cols: outCols, dropCount: allDrops.length };
}

// ---------- 7. Orquestrador principal dos 3 modos de captura pictórica ----------
export function buildAllPictorialModes(parts) {
  const t0 = Date.now();
  const rawFront = readPng(REF_FRENTE);
  const rawProf = readPng(REF_PERFIL);

  const maskF = erodeMask(computeForegroundMask(rawFront, 24), rawFront.width, rawFront.height, 2);
  const maskP = erodeMask(computeForegroundMask(rawProf, 24), rawProf.width, rawProf.height, 2);
  const boxF = getBBox(maskF, rawFront.width, rawFront.height, 28);
  const boxP = getBBox(maskP, rawProf.width, rawProf.height, 28);

  const cleanF = fillByNearestMask(rawFront, maskF);
  const cleanP = fillByNearestMask(rawProf, maskP);

  const delitF = delightImage(cleanF, boxF);
  const delitP = delightImage(cleanP, boxP);

  // Normais 100% voltadas para fora em todas as 90 peças!
  const normalsPerPart = parts.map(computeOutwardNormals);

  // --- MODO 1: Carimbo Pictórico (De-Lighting + Kuwahara Anisotrópico / Óleo) ---
  const kuwF = buildKuwaharaMap(delitF, boxF, FRONT_X);
  const kuwP = buildKuwaharaMap(delitP, boxP, PROF_U);
  const modo1 = parts.map((part, pi) => {
    const pos = part.pos, norm = normalsPerPart[pi];
    const piscarArr = part.poses && part.poses.piscar ? part.poses.piscar : null;
    const n = pos.length / 3;
    const col = new Float64Array(pos.length);
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const rgb = sampleZoneProjected(
        part.nome, pos[p], pos[p + 1], pos[p + 2],
        norm[p], norm[p + 1], norm[p + 2],
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        kuwF, kuwP, piscarArr ? piscarArr[p + 1] : 0,
      );
      const grain = 1 + 0.020 * brushGrain(pos[p], pos[p + 1], pos[p + 2], 0.16);
      col[p] = clamp(rgb[0] * grain, 0, 255);
      col[p + 1] = clamp(rgb[1] * grain, 0, 255);
      col[p + 2] = clamp(rgb[2] * grain, 0, 255);
    }
    return col;
  });

  // --- MODO 2: Pinceladas Fortiche (Superpixels SLIC / Manchas Vetoriais de Guache) ---
  const fortF = buildForticheMap(delitF, maskF, boxF, FRONT_X);
  const fortP = buildForticheMap(delitP, maskP, boxP, PROF_U);
  const modo2 = parts.map((part, pi) => {
    const pos = part.pos, norm = normalsPerPart[pi];
    const piscarArr = part.poses && part.poses.piscar ? part.poses.piscar : null;
    const n = pos.length / 3;
    const col = new Float64Array(pos.length);
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      let rgb = sampleZoneProjected(
        part.nome, pos[p], pos[p + 1], pos[p + 2],
        norm[p], norm[p + 1], norm[p + 2],
        [part.col[p], part.col[p + 1], part.col[p + 2]],
        fortF, fortP, piscarArr ? piscarArr[p + 1] : 0,
      );
      if (part.nome.startsWith('cabelo.')) {
        // Estilização Fortiche em planos de guache sobre as mechas castanhas (zero pixel careca!)
        const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        const qLum = Math.round(lum / 14) * 14;
        const scale = qLum / Math.max(12, lum);
        const br = 1 + 0.025 * brushGrain(pos[p], pos[p + 1], pos[p + 2], 0.11);
        const cool = lum < 56 ? 0.94 : 1.0;
        rgb = [rgb[0] * scale * br * cool, rgb[1] * scale * br * (lum < 56 ? 0.96 : 1.0), rgb[2] * scale * br * (lum < 56 ? 1.06 : 1.0)];
      }
      col[p] = clamp(rgb[0], 0, 255);
      col[p + 1] = clamp(rgb[1], 0, 255);
      col[p + 2] = clamp(rgb[2], 0, 255);
    }
    return col;
  });

  // --- MODO 3: Nuvem de Gotas de Tinta 3D (RBF / Color Splats Espaciais) ---
  const { cols: modo3, dropCount } = buildMode3InkDrops(parts, normalsPerPart, delitF, delitP);

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`   -> 3 modos pictóricos gerados em ${elapsed}s (Modo 3 usou ${dropCount.toLocaleString('pt-BR')} gotas de tinta 3D).`);

  return {
    kuwahara: modo1,
    fortiche: modo2,
    gotas: modo3,
  };
}
