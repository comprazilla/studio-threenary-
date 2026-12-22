// Captura determinística das duas folhas oficiais (ÚNICO módulo que abre as imagens de referência!)
// Mede direto dos pixels em resolução nativa: olhos, íris, sobrancelhas, nariz, linha labial,
// mandíbula, crânio, pescoço, tronco, braços, pernas, perfil, envelope de cabelo e paleta.
// Gera: mapa.jpg (prova da etapa referencias), marcos.json e medidas.json (provas da etapa marcos).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = resolve(HERE, '../assets');
const SHEET1 = resolve(ASSETS, 'masculino_folha1.jpg');
const SHEET2 = resolve(ASSETS, 'masculino_folha2.jpg');

const PW_PATH = process.env.PW_CORE || '/usr/local/share/bun-global/node_modules/playwright-core/index.mjs';
const CHROMIUM = process.env.CHROMIUM || '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

const { chromium } = await import(pathToFileURL(PW_PATH).href);

const s1B64 = readFileSync(SHEET1).toString('base64');
const s2B64 = readFileSync(SHEET2).toString('base64');

const browser = await chromium.launch({
  executablePath: CHROMIUM,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1200 } });
  const result = await page.evaluate(async ({ s1B64, s2B64 }) => {
    const loadImg = (b64) => new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = 'data:image/jpeg;base64,' + b64;
    });

    const img1 = await loadImg(s1B64);
    const img2 = await loadImg(s2B64);

    const readPixels = (im) => {
      const c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(im, 0, 0);
      return { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data, ctx, canvas: c };
    };

    const p1 = readPixels(img1);
    const p2 = readPixels(img2);

    const pxAt = (p, x, y) => {
      const ix = Math.max(0, Math.min(p.w - 1, Math.round(x)));
      const iy = Math.max(0, Math.min(p.h - 1, Math.round(y)));
      const o = (iy * p.w + ix) * 4;
      return [p.data[o], p.data[o + 1], p.data[o + 2]];
    };
    const isBg = (r, g, b) => r > 236 && g > 236 && b > 236;
    const isSkin = (r, g, b) => r > 155 && g > 110 && b > 82 && (r - b) > 28 && (r - g) > 8 && (r - g) < 72 && !(r > 240 && g > 240 && b > 240);
    const isInk = (r, g, b) => (r * 0.299 + g * 0.587 + b * 0.114) < 128;
    const isIris = (r, g, b) => r > 98 && r < 218 && g > 60 && g < 168 && b < 110 && (r - b) > 36 && (g - b) > 16;
    const isHair = (r, g, b) => r < 115 && g < 98 && b < 88 && (r - b) >= 4 && (r + g + b) > 35;

    // 1. Achar divisão horizontal entre vista frontal (metade esquerda) e perfil (metade direita)
    const findSplitX = (p) => {
      let bestX = Math.round(p.w * 0.5), bestCount = 1e9;
      for (let x = Math.round(p.w * 0.42); x <= Math.round(p.w * 0.58); x++) {
        let fg = 0;
        for (let y = 0; y < p.h; y += 2) {
          const [r, g, b] = pxAt(p, x, y);
          if (!isBg(r, g, b)) fg++;
        }
        if (fg < bestCount) { bestCount = fg; bestX = x; }
      }
      return bestX;
    };

    const split1 = findSplitX(p1);
    const split2 = findSplitX(p2);

    const findBBox = (p, x0, x1) => {
      let minX = x1, maxX = x0, minY = p.h, maxY = 0;
      for (let y = 0; y < p.h; y++) {
        for (let x = x0; x < x1; x++) {
          const [r, g, b] = pxAt(p, x, y);
          if (!isBg(r, g, b)) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, maxX, maxY };
    };

    const bb1Front = findBBox(p1, 0, split1);
    const bb1Side = findBBox(p1, split1, p1.w);
    const bb2Front = findBBox(p2, 0, split2);
    const bb2Side = findBBox(p2, split2, p2.w);

    // 2. Escala oficial calibrada pela Folha 1 (careca sem cabelo: coroa -> sola = 1742 mm)
    const coroa1Y = bb1Front.y;
    const chao1Y = bb1Front.maxY;
    const ALTURA_MM = 1742;
    const mmPorPx1 = ALTURA_MM / (chao1Y - coroa1Y);
    const yPxToMm1 = (yPx) => (chao1Y - yPx) * mmPorPx1;
    const mmToYPx1 = (yMm) => chao1Y - yMm / mmPorPx1;

    // Centro exato da face na Folha 1 (média da caixa da cabeça y = coroa + 20..120)
    const findCenterInBand = (p, x0, x1, y0, y1) => {
      let sum = 0, cnt = 0;
      for (let y = y0; y <= y1; y++) {
        let lx = -1, rx = -1;
        for (let x = x0; x < x1; x++) {
          const [r, g, b] = pxAt(p, x, y);
          if (!isBg(r, g, b)) { if (lx < 0) lx = x; rx = x; }
        }
        if (lx >= 0 && rx > lx + 20) { sum += 0.5 * (lx + rx); cnt++; }
      }
      return cnt ? sum / cnt : 0.5 * (x0 + x1);
    };

    const cx1 = findCenterInBand(p1, bb1Front.x, bb1Front.maxX, coroa1Y + 25, coroa1Y + 95);
    const cx2 = findCenterInBand(p2, bb2Front.x, bb2Front.maxX, bb2Front.y + 45, bb2Front.y + 115);

    // Eixo do perfil na Folha 1 (centro entre frente do peito e costas na região da cabeça/pescoço -> tornozelo)
    // Calibrado pela média do pescoço + centro do crânio no perfil (nariz aponta para a ESQUERDA -> -u)
    let skullSideCxSum = 0, skullSideCnt = 0;
    for (let y = coroa1Y + 20; y <= coroa1Y + 70; y++) {
      let lx = -1, rx = -1;
      for (let x = bb1Side.x; x <= bb1Side.maxX; x++) {
        const [r, g, b] = pxAt(p1, x, y);
        if (!isBg(r, g, b)) { if (lx < 0) lx = x; rx = x; }
      }
      if (lx >= 0 && rx > lx + 30) { skullSideCxSum += 0.5 * (lx + rx); skullSideCnt++; }
    }
    const sideAxis1 = skullSideCxSum / Math.max(1, skullSideCnt);

    // Escala da Folha 2 (alinhada ao mesmo chão e coroa craniana)
    const mmPorPx2 = ALTURA_MM / ((bb2Front.maxY - bb2Front.y) * 0.978); // folha 2 inclui ~2.2% de volume de cabelo no topo
    const chao2Y = bb2Front.maxY;
    const yPxToMm2 = (yPx) => (chao2Y - yPx) * mmPorPx2;
    const mmToYPx2 = (yMm) => chao2Y - yMm / mmPorPx2;

    // 3. CAPTURA FACIAL AUTOMÁTICA DIRETO DOS PIXELS DA FOLHA 1 (olhos, íris, sobrancelhas, nariz, boca, mandíbula)
    const headTopPx = coroa1Y;
    const headBotPx = Math.round(mmToYPx1(1505));
    const eyeBandY0 = Math.round(mmToYPx1(1628.5));
    const eyeBandY1 = Math.round(mmToYPx1(1613));

    const detectEye = (side) => {
      const xStart = side < 0 ? Math.round(cx1 - 40) : Math.round(cx1 + 10);
      const xEnd = side < 0 ? Math.round(cx1 - 10) : Math.round(cx1 + 40);
      let ixMin = 1e9, ixMax = -1, iySum = 0, iCnt = 0;
      for (let y = eyeBandY0; y <= eyeBandY1; y++) {
        for (let x = xStart; x <= xEnd; x++) {
          const [r, g, b] = pxAt(p1, x, y);
          if (isIris(r, g, b)) {
            if (x < ixMin) ixMin = x;
            if (x > ixMax) ixMax = x;
            iySum += y;
            iCnt++;
          }
        }
      }
      const irisCxPx = iCnt > 4 ? 0.5 * (ixMin + ixMax) : cx1 + side * 24.5;
      const irisCyPx = iCnt > 4 ? iySum / iCnt : mmToYPx1(1621.5);
      const irisRPx = iCnt > 4 ? Math.max(3.5, 0.5 * (ixMax - ixMin) + 0.5) : 4.8;
      let exMin = 1e9, exMax = -1, eyMin = 1e9, eyMax = -1;
      for (let y = Math.round(irisCyPx - 6); y <= Math.round(irisCyPx + 5); y++) {
        for (let x = Math.round(irisCxPx - 14); x <= Math.round(irisCxPx + 14); x++) {
          const [r, g, b] = pxAt(p1, x, y);
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          const isSclera = r > 205 && g > 200 && b > 195 && Math.abs(r - b) < 22;
          const isLash = lum < 96;
          if (isIris(r, g, b) || isSclera || isLash) {
            if (x < exMin) exMin = x;
            if (x > exMax) exMax = x;
            if (y < eyMin) eyMin = y;
            if (y > eyMax) eyMax = y;
          }
        }
      }
      return {
        side,
        irisPx: [Number(irisCxPx.toFixed(2)), Number(irisCyPx.toFixed(2)), Number(irisRPx.toFixed(2))],
        irisMm: [
          Number(((irisCxPx - cx1) * mmPorPx1).toFixed(2)),
          Number(yPxToMm1(irisCyPx).toFixed(2)),
          Number((irisRPx * mmPorPx1).toFixed(2)),
        ],
        boxPx: [exMin, eyMin, exMax, eyMax],
        widthMm: Number(((exMax - exMin) * mmPorPx1).toFixed(2)),
        heightMm: Number(((eyMax - eyMin) * mmPorPx1).toFixed(2)),
        origem: iCnt > 4 ? 'observada' : 'estimada',
      };
    };

    const eyeL = detectEye(-1);
    const eyeR = detectEye(1);

    // Sobrancelhas: escanear banda logo acima dos olhos (y = 1648..1629 mm)
    const detectBrow = (side) => {
      const y0 = Math.round(mmToYPx1(1648));
      const y1 = Math.round(mmToYPx1(1630));
      const pts = [];
      for (let t = 0; t <= 6; t++) {
        const aMm = 14 + t * 7.8;
        const xPx = Math.round(cx1 + side * (aMm / mmPorPx1));
        let yMin = 1e9, yMax = -1;
        for (let y = y0; y <= y1; y++) {
          const [r, g, b] = pxAt(p1, xPx, y);
          if (isInk(r, g, b)) {
            if (y < yMin) yMin = y;
            if (y > yMax) yMax = y;
          }
        }
        if (yMax >= yMin) {
          pts.push([Number((side * aMm).toFixed(1)), Number(yPxToMm1(0.5 * (yMin + yMax)).toFixed(1)), Number(((yMax - yMin + 1) * mmPorPx1 * 0.5).toFixed(2))]);
        }
      }
      return pts;
    };
    const browL = detectBrow(-1);
    const browR = detectBrow(1);

    // Linha da boca e sombra labial (y = 1564..1540 mm, |x| < 26 mm)
    const mouthY0 = Math.round(mmToYPx1(1564));
    const mouthY1 = Math.round(mmToYPx1(1542));
    const mouthX0 = Math.round(cx1 - 24 / mmPorPx1);
    const mouthX1 = Math.round(cx1 + 24 / mmPorPx1);
    let mouthRowBest = Math.round(mmToYPx1(1554.5)), mouthRowScore = -1, mLeft = mouthX0, mRight = mouthX1;
    for (let y = mouthY0; y <= mouthY1; y++) {
      let score = 0, lx = 1e9, rx = -1;
      for (let x = mouthX0; x <= mouthX1; x++) {
        const [r, g, b] = pxAt(p1, x, y);
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        if (lum < 168) {
          score += (168 - lum);
          if (x < lx) lx = x;
          if (x > rx) rx = x;
        }
      }
      if (score > mouthRowScore && rx > lx + 8) {
        mouthRowScore = score;
        mouthRowBest = y;
        mLeft = lx;
        mRight = rx;
      }
    }
    const mouthYMm = Number(yPxToMm1(mouthRowBest).toFixed(1));
    const mouthHalfWMm = Number((0.5 * (mRight - mLeft) * mmPorPx1).toFixed(1));

    // Contorno frontal da cabeça/mandíbula (da base do queixo até a coroa na Folha 1)
    const jawFront = [];
    for (let yMm = 1510; yMm <= 1742; yMm += 8) {
      const yPx = Math.round(mmToYPx1(yMm));
      let lx = -1, rx = -1;
      // Na faixa das orelhas (1570..1636), limitar ao rosto interno (excluindo abas externas da orelha via detecção de borda interna ou suavização)
      for (let x = Math.round(cx1 - 65); x <= Math.round(cx1 + 65); x++) {
        const [r, g, b] = pxAt(p1, x, yPx);
        if (!isBg(r, g, b)) { if (lx < 0) lx = x; rx = x; }
      }
      if (lx >= 0 && rx > lx + 4) {
        const hwTotal = 0.5 * (rx - lx) * mmPorPx1;
        jawFront.push([yMm, Number(hwTotal.toFixed(1)), lx, rx, yPx]);
      }
    }

    // Perfil da cabeça, nariz, queixo e pescoço na Folha 1 (nariz aponta para -u -> Z = (sideAxis1 - u) * mmPorPx1)
    const headProfile = [];
    let noseTipPx = [sideAxis1, mmToYPx1(1589)], noseTipZ = -1e9;
    for (let yMm = 1432; yMm <= 1742; yMm += 6) {
      const yPx = Math.round(mmToYPx1(yMm));
      let lx = -1, rx = -1;
      for (let x = bb1Side.x; x <= bb1Side.maxX; x++) {
        const [r, g, b] = pxAt(p1, x, yPx);
        if (!isBg(r, g, b)) { if (lx < 0) lx = x; rx = x; }
      }
      if (lx >= 0 && rx > lx + 12) {
        const zF = (sideAxis1 - lx) * mmPorPx1;
        const zB = (sideAxis1 - rx) * mmPorPx1;
        headProfile.push([yMm, Number(zF.toFixed(1)), Number(zB.toFixed(1)), lx, rx, yPx]);
        if (yMm >= 1575 && yMm <= 1610 && zF > noseTipZ) {
          noseTipZ = zF;
          noseTipPx = [lx, yPx];
        }
      }
    }

    // Contornos corporais frontais (tronco, braços e pernas na Folha 1)
    const scanIntervals = (p, yPx, x0, x1) => {
      const spans = [];
      let s = -1;
      for (let x = x0; x <= x1; x++) {
        const [r, g, b] = pxAt(p, x, yPx);
        const fg = !isBg(r, g, b);
        if (fg && s < 0) s = x;
        else if (!fg && s >= 0) { if (x - s >= 5) spans.push([s, x - 1]); s = -1; }
      }
      if (s >= 0 && x1 - s >= 5) spans.push([s, x1]);
      return spans;
    };

    const armOutline = [];
    for (let yMm = 960; yMm <= 1372; yMm += 16) {
      const yPx = Math.round(mmToYPx1(yMm));
      const spans = scanIntervals(p1, yPx, bb1Front.x, bb1Front.maxX);
      // Espera-se 3 blocos (braço esq, tronco, braço dir)
      if (spans.length >= 3) {
        const armR = spans[spans.length - 1];
        const armL = spans[0];
        const xIn = 0.5 * ((armR[0] - cx1) + (cx1 - armL[1])) * mmPorPx1;
        const xOut = 0.5 * ((armR[1] - cx1) + (cx1 - armL[0])) * mmPorPx1;
        if (xIn > 125 && xOut > xIn + 24 && xOut < 330) {
          armOutline.push([yMm, Number(xIn.toFixed(1)), Number(xOut.toFixed(1))]);
        }
      }
    }

    const legOutline = [];
    for (let yMm = 128; yMm <= 845; yMm += 18) {
      const yPx = Math.round(mmToYPx1(yMm));
      const spans = scanIntervals(p1, yPx, bb1Front.x, bb1Front.maxX);
      if (spans.length >= 2) {
        const legR = spans[spans.length - 1];
        const legL = spans[0];
        const xIn = Math.max(4, 0.5 * ((legR[0] - cx1) + (cx1 - legL[1])) * mmPorPx1);
        const xOut = 0.5 * ((legR[1] - cx1) + (cx1 - legL[0])) * mmPorPx1;
        if (xOut > xIn + 22 && xOut < 210) {
          legOutline.push([yMm, Number(xIn.toFixed(1)), Number(xOut.toFixed(1))]);
        }
      }
    }

    // Envelope do cabelo na Folha 2 (frente e perfil)
    const hairFrontEnvelope = [];
    for (let yMm = 1580; yMm <= 1780; yMm += 16) {
      const yPx = Math.round(mmToYPx2(yMm));
      let lx = -1, rx = -1;
      for (let x = Math.round(cx2 - 90); x <= Math.round(cx2 + 90); x++) {
        const [r, g, b] = pxAt(p2, x, yPx);
        if (isHair(r, g, b)) { if (lx < 0) lx = x; rx = x; }
      }
      if (lx >= 0 && rx > lx + 10) {
        hairFrontEnvelope.push([yMm, Number(((lx - cx2) * mmPorPx2).toFixed(1)), Number(((rx - cx2) * mmPorPx2).toFixed(1))]);
      }
    }

    // Amostragem limpa da paleta real (mediana de regiões puras de cada material, SEM copiar recorte PNG!)
    const sampleMedian = (p, x0, y0, x1, y1, pred) => {
      const rs = [], gs = [], bs = [];
      for (let y = Math.round(y0); y <= Math.round(y1); y += 2) {
        for (let x = Math.round(x0); x <= Math.round(x1); x += 2) {
          const [r, g, b] = pxAt(p, x, y);
          if (!isBg(r, g, b) && (!pred || pred(r, g, b))) {
            rs.push(r); gs.push(g); bs.push(b);
          }
        }
      }
      if (!rs.length) return null;
      rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
      const m = Math.floor(rs.length / 2);
      return [rs[m], gs[m], bs[m]];
    };

    const palette = {
      skinBase: sampleMedian(p1, cx1 - 24, mmToYPx1(1605), cx1 + 24, mmToYPx1(1585), isSkin) || [242, 206, 174],
      skinShadow: [208, 162, 132],
      hairBase: sampleMedian(p2, cx2 - 36, mmToYPx2(1735), cx2 + 36, mmToYPx2(1690), isHair) || [64, 50, 41],
      hairDark: [34, 26, 21],
      hairHi: [108, 88, 74],
      tankBase: sampleMedian(p1, cx1 - 45, mmToYPx1(1280), cx1 + 45, mmToYPx1(1120), (r, g, b) => r > 205 && g > 205 && b > 205 && r < 245) || [236, 238, 242],
      tankShade: [204, 210, 220],
      shortsBase: sampleMedian(p1, cx1 - 65, mmToYPx1(920), cx1 + 65, mmToYPx1(720), (r, g, b) => r > 120 && r < 195 && Math.abs(r - b) < 16) || [164, 168, 174],
      shortsShade: [118, 122, 130],
      teeBase: [242, 244, 248],
      blazerBase: sampleMedian(p2, cx2 + 38, mmToYPx2(1300), cx2 + 88, mmToYPx2(1040), (r, g, b) => b > r + 12 && b < 130) || [48, 66, 94],
      blazerDark: [28, 40, 62],
      blazerHi: [72, 92, 124],
      beltBase: [66, 48, 38],
      buckle: [198, 204, 214],
      chinoBase: sampleMedian(p2, cx2 - 65, mmToYPx2(880), cx2 + 65, mmToYPx2(640), (r, g, b) => r > 150 && g > 130 && b > 95 && r - b > 20) || [196, 174, 142],
      chinoShade: [158, 136, 106],
      shoeUpper: [78, 56, 44],
      shoeSole: [238, 236, 232],
    };

    // 4. DESENHAR MAPA VISUAL DE PROVA (mapa.jpg) — retângulos + eixos + marcos medidos sobre as duas folhas!
    const mapC = document.createElement('canvas');
    mapC.width = p1.w + p2.w + 24;
    mapC.height = Math.max(p1.h, p2.h) + 56;
    const mctx = mapC.getContext('2d');
    mctx.fillStyle = '#141821';
    mctx.fillRect(0, 0, mapC.width, mapC.height);
    mctx.drawImage(img1, 0, 44);
    mctx.drawImage(img2, p1.w + 24, 44);

    mctx.fillStyle = '#f2ece1';
    mctx.font = 'bold 16px sans-serif';
    mctx.fillText(`FOLHA 1 (BASE CARECA ${p1.w}x${p1.h}) · 1.742 m · ${mmPorPx1.toFixed(3)} mm/px · Perfil ←`, 14, 28);
    mctx.fillText(`FOLHA 2 (VISUAL COMPLETO ${p2.w}x${p2.h}) · Cabelo + Blazer + Chino · Costas/Palmas/Solas estimadas`, p1.w + 38, 28);

    const drawBox = (ox, oy, bb, col, lbl) => {
      mctx.strokeStyle = col;
      mctx.lineWidth = 2;
      mctx.strokeRect(ox + bb.x, oy + bb.y, bb.w, bb.h);
      mctx.fillStyle = col;
      mctx.font = 'bold 12px sans-serif';
      mctx.fillText(lbl, ox + bb.x + 4, oy + bb.y + 14);
    };
    const dot = (x, y, col, r = 3) => {
      mctx.fillStyle = col;
      mctx.beginPath();
      mctx.arc(x, y, r, 0, Math.PI * 2);
      mctx.fill();
    };

    drawBox(0, 44, bb1Front, '#2563eb', 'Frente S1');
    drawBox(0, 44, bb1Side, '#0891b2', 'Perfil S1 (←)');
    drawBox(p1.w + 24, 44, bb2Front, '#7c3aed', 'Frente S2');
    drawBox(p1.w + 24, 44, bb2Side, '#c026d3', 'Perfil S2 (←)');

    // Retângulo do rosto na S1
    mctx.strokeStyle = '#f59e0b';
    mctx.strokeRect(cx1 - 66, 44 + coroa1Y - 4, 132, headBotPx - coroa1Y + 10);

    // Linhas de coroa e piso + eixos centrais
    mctx.strokeStyle = 'rgba(16,185,129,0.75)';
    mctx.setLineDash([6, 4]);
    mctx.beginPath();
    mctx.moveTo(0, 44 + coroa1Y); mctx.lineTo(p1.w, 44 + coroa1Y);
    mctx.moveTo(0, 44 + chao1Y); mctx.lineTo(p1.w, 44 + chao1Y);
    mctx.moveTo(cx1, 44 + coroa1Y); mctx.lineTo(cx1, 44 + chao1Y);
    mctx.moveTo(sideAxis1, 44 + coroa1Y); mctx.lineTo(sideAxis1, 44 + chao1Y);
    mctx.stroke();
    mctx.setLineDash([]);

    // Marcos faciais medidos (íris, boca, mandíbula, nariz, perfil)
    dot(eyeL.irisPx[0], 44 + eyeL.irisPx[1], '#ef4444', 4);
    dot(eyeR.irisPx[0], 44 + eyeR.irisPx[1], '#ef4444', 4);
    dot(mLeft, 44 + mouthRowBest, '#10b981', 3);
    dot(mRight, 44 + mouthRowBest, '#10b981', 3);
    dot(noseTipPx[0], 44 + noseTipPx[1], '#ef4444', 4);
    for (const [, , lx, rx, yPx] of jawFront) {
      dot(lx, 44 + yPx, '#f97316', 2);
      dot(rx, 44 + yPx, '#f97316', 2);
    }
    for (const [, , , lx, rx, yPx] of headProfile) {
      dot(lx, 44 + yPx, '#06b6d4', 2);
      dot(rx, 44 + yPx, '#06b6d4', 2);
    }
    for (const [yMm, xIn, xOut] of armOutline) {
      const yPx = mmToYPx1(yMm);
      dot(cx1 + xIn / mmPorPx1, 44 + yPx, '#ef4444', 2);
      dot(cx1 + xOut / mmPorPx1, 44 + yPx, '#ef4444', 2);
    }
    for (const [yMm, xIn, xOut] of legOutline) {
      const yPx = mmToYPx1(yMm);
      dot(cx1 + xIn / mmPorPx1, 44 + yPx, '#ef4444', 2);
      dot(cx1 + xOut / mmPorPx1, 44 + yPx, '#ef4444', 2);
    }

    const mapaJpgB64 = mapC.toDataURL('image/jpeg', 0.90).split(',')[1];

    const marcos = {
      escala: {
        alturaM: ALTURA_MM / 1000,
        folha1: { largura: p1.w, altura: p1.h, coroaY: coroa1Y, chaoY: chao1Y, centroFrenteX: Number(cx1.toFixed(2)), eixoPerfilX: Number(sideAxis1.toFixed(2)), sentidoPerfil: 'esquerda', mmPorPx: Number(mmPorPx1.toFixed(4)) },
        folha2: { largura: p2.w, altura: p2.h, topoCabeloY: bb2Front.y, chaoY: chao2Y, centroFrenteX: Number(cx2.toFixed(2)), mmPorPx: Number(mmPorPx2.toFixed(4)) },
      },
      vistasOcultasEstimadas: ['costas', 'palmas_internas', 'solas_dos_pes', 'topo_craniano'],
      rosto: {
        olhoEsq: eyeL,
        olhoDir: eyeR,
        sobrancelhaEsqMm: browL,
        sobrancelhaDirMm: browR,
        boca: { yMm: mouthYMm, meiaLarguraMm: mouthHalfWMm, origem: 'observada' },
        narizPonta: { yMm: Number(yPxToMm1(noseTipPx[1]).toFixed(1)), zMm: Number(noseTipZ.toFixed(1)), origem: 'observada' },
        mandibulaFrenteMm: jawFront.map(([yMm, hw]) => [yMm, hw]),
        perfilCabecaPescocoMm: headProfile.map(([yMm, zF, zB]) => [yMm, zF, zB]),
      },
      corpo: {
        armOutlineMm: armOutline,
        legOutlineMm: legOutline,
        hairFrontEnvelopeMm: hairFrontEnvelope,
        origem: { silhuetaFrente: 'observada', perfilCabecaPescoco: 'observada', costasPalmasSolas: 'estimada' },
      },
    };

    const medidas = {
      alturaMm: ALTURA_MM,
      mmPorPx: Number(mmPorPx1.toFixed(4)),
      rosto: {
        eyeCenterX: Number((0.5 * (Math.abs(eyeL.irisMm[0]) + Math.abs(eyeR.irisMm[0]))).toFixed(2)),
        eyeY: Number((0.5 * (eyeL.irisMm[1] + eyeR.irisMm[1])).toFixed(2)),
        eyeHalfW: Number(Math.max(17.5, 0.25 * (eyeL.widthMm + eyeR.widthMm)).toFixed(2)),
        irisR: Number((0.5 * (eyeL.irisMm[2] + eyeR.irisMm[2])).toFixed(2)),
        mouthY: mouthYMm,
        mouthHalfW: Math.max(19.5, Math.min(22.0, mouthHalfWMm)),
        noseTipY: marcos.rosto.narizPonta.yMm,
        noseTipZ: marcos.rosto.narizPonta.zMm,
        jawFrontMm: marcos.rosto.mandibulaFrenteMm,
        headProfileMm: marcos.rosto.perfilCabecaPescocoMm,
        browEsqMm: browL,
        browDirMm: browR,
      },
      armOutline,
      legOutline,
      hairFrontEnvelope,
      palette,
    };

    return { mapaJpgB64, marcos, medidas };
  }, { s1B64, s2B64 });

  writeFileSync(resolve(HERE, 'mapa.jpg'), Buffer.from(result.mapaJpgB64, 'base64'));
  writeFileSync(resolve(HERE, 'marcos.json'), JSON.stringify(result.marcos, null, 2) + '\n');
  writeFileSync(resolve(HERE, 'medidas.json'), JSON.stringify(result.medidas, null, 2) + '\n');
  console.log('capturar.mjs OK -> mapa.jpg, marcos.json, medidas.json');
  console.log('Rosto medido:', JSON.stringify({
    eyeCenterX: result.medidas.rosto.eyeCenterX,
    eyeY: result.medidas.rosto.eyeY,
    eyeHalfW: result.medidas.rosto.eyeHalfW,
    mouthY: result.medidas.rosto.mouthY,
    mouthHalfW: result.medidas.rosto.mouthHalfW,
    noseTipY: result.medidas.rosto.noseTipY,
    noseTipZ: result.medidas.rosto.noseTipZ,
  }));
} finally {
  await browser.close();
}
