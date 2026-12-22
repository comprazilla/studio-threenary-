// Cabeça, maxilar masculino anguloso, olhos anime determinados, sobrancelhas baixas firmes,
// nariz afiado com sombra cel-shaded limpa, boca em y=1544.5 mm e orelhas esculpidas em alta resolução.
// Calibrado ponto a ponto pela Folha 1 (frente + perfil) no mesmo padrão de fidelidade da Ana Integral.
// Sem grade UV-Sphere, sem anéis 2*PI empilhados, zero recorte de imagem.

import {
  bell,
  buildPchip,
  clamp,
  compileTablePchip,
  evalPchip,
  fade,
  mix,
  mixRGB,
  resampleRowArc3D,
  sat,
  smooth,
} from './math-pchip.mjs';

// Contorno frente (JAW_INK medido) + perfil (headProfileMm medido) da Folha 1:
// [yMm, meiaLarguraX, zCentroFace, zCantoOlho, zTempora, zOccipital]
export const HEAD_TABLE = [
  [1510,  7.5,  72.0,  64.0,  34.0,  16.0], // Base do queixo firme masculino
  [1516, 15.5,  81.2,  71.5,  28.0,  -4.0], // Ponta do queixo (perfil 81.3 mm)
  [1524, 26.5,  83.0,  73.5,  19.0, -24.0], // Linha mandibular ascendente
  [1534, 36.5,  83.2,  74.0,  10.0, -44.0], // Sulco mentolabial / mandíbula
  [1544, 46.5,  85.5,  75.5,   3.0, -56.0], // Linha da boca (y=1544.5) / gônio baixo
  [1556, 55.5,  89.5,  77.5,  -2.0, -63.0], // Lábio superior / ângulo mandibular
  [1568, 60.8,  93.5,  79.0,  -6.0, -64.5], // Gônio marcado / base da orelha / nuca baixa
  [1582, 64.5,  93.8,  80.5,  -8.0, -69.5], // Bochecha baixa / asa nasal
  [1596, 67.2,  92.5,  81.2,  -9.5, -76.5], // Zigomático / maçã do rosto masculina
  [1610, 70.2,  90.8,  81.0, -10.5, -83.5], // Suborbital / pálpebra inferior
  [1623, 72.5,  89.2,  80.5, -11.0, -88.0], // Linha dos olhos / glabela (perfil 89.2 / -88.1)
  [1638, 76.2,  93.8,  82.5, -11.5, -91.5], // Arcada supraorbital / sobrancelha (perfil 93.9 / -91.3)
  [1656, 78.6,  93.0,  80.2, -12.0, -92.8], // Testa média larga masculina (perfil 92.3 / -92.9)
  [1678, 76.8,  87.6,  74.0, -11.5, -88.2], // Testa superior
  [1700, 70.6,  77.5,  64.5, -10.5, -78.2], // Transição frontal/parietal
  [1718, 57.5,  62.5,  51.0,  -8.5, -64.5], // Topo craniano
  [1732, 40.5,  42.5,  34.0,  -6.0, -44.2], // Fechamento superior
  [1740, 20.5,  22.0,  16.5,  -3.5, -23.0], // Calota final
  [1742,  4.0,   4.0,   2.0,  -1.5,  -4.0], // Ápice do crânio
];

export function buildMaleHeadAndFace(put, medidas, rigMeta) {
  const pal = medidas.palette;
  const skinBase = pal.skinBase; // ~[243, 203, 169]
  const celShade = [212, 162, 128];
  const noseShade = [194, 138, 102];
  const inkCol = [48, 34, 28];

  const eyeCx = Math.abs(rigMeta.eyeRight[0]); // 37.8 mm
  const eyeY = rigMeta.eyeRight[1];            // 1622.8 mm
  const eyeHalfW = rigMeta.eyeHalfW;           // 18.2 mm
  const mouthY = rigMeta.mouthY;               // 1544.5 mm
  const lipHalfW = rigMeta.lipHalfW;           // 19.6 mm
  const noseTipY = rigMeta.noseTipY;           // 1587.5 mm
  const noseTipPeak = clamp(rigMeta.noseTipZ - 93.5, 14.0, 17.5); // ~14.5 mm -> perfil 108 mm

  const paintSkin = (luz, warm = 0) => [
    clamp(skinBase[0] + luz + warm * 6, 90, 255),
    clamp(skinBase[1] + luz * 0.90 - warm * 8, 68, 245),
    clamp(skinBase[2] + luz * 0.80 - warm * 10, 52, 228),
  ];

  const evalHead = compileTablePchip(HEAD_TABLE);
  const uAxis = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const wShape = buildPchip(uAxis, [0, 0.31, 0.65, 0.92, 1.0, 0.91, 0.65, 0.32, 0]);

  const U_HEAD = 260;
  const uVals = new Float64Array(U_HEAD);
  const xShape = new Float64Array(U_HEAD);
  for (let i = 0; i < U_HEAD; i++) {
    const u = (i / (U_HEAD - 1)) * 8;
    uVals[i] = u;
    xShape[i] = evalPchip(wShape, u);
  }

  const evalFaceFrontZ = (y, absX) => {
    const [hw, zF, zC, zT, zB] = evalHead(clamp(y, 1510, 1742));
    const zSp = buildPchip(uAxis, [
      zF, 0.84 * zF + 0.16 * zC, zC, 0.52 * zC + 0.48 * zT, zT,
      0.46 * zT + 0.54 * zB, 0.20 * zT + 0.80 * zB, 0.04 * zT + 0.96 * zB, zB,
    ]);
    const target = clamp(absX / Math.max(1, hw), 0, 1);
    let lo = 0;
    let hi = 4;
    for (let it = 0; it < 14; it++) {
      const mid = 0.5 * (lo + hi);
      if (evalPchip(wShape, mid) < target) lo = mid;
      else hi = mid;
    }
    const u = 0.5 * (lo + hi);
    const front = fade((3.85 - u) / 0.85);
    const browRidge = 2.8 * bell((absX - 30) / 24) * bell((y - (eyeY + 17)) / 8.5) * front;
    return evalPchip(zSp, u) + browRidge;
  };

  // =========================================================================
  // 1. CRÂNIO, MANDÍBULA ANGULOSA, NARIZ AFIADO E PLANOS FACIAIS (ALTA RES 0.85 mm)
  // =========================================================================
  const noseSpline = buildPchip(
    [noseTipY - 16, noseTipY - 12, noseTipY - 6, noseTipY, noseTipY + 8, noseTipY + 18, noseTipY + 29, noseTipY + 38],
    [0.0, 1.4, noseTipPeak * 0.58, noseTipPeak + 1.5, noseTipPeak * 0.80, noseTipPeak * 0.45, 2.2, 0.0]
  );
  const noseWidthSpline = buildPchip(
    [noseTipY - 16, noseTipY - 7, noseTipY, noseTipY + 18, noseTipY + 38],
    [8.2, 8.5, 5.8, 4.8, 6.2]
  );

  for (let y = 1510; y <= 1742; y += 0.92) {
    const [hw, zF, zC, zT, zB] = evalHead(y);
    const zSpline = buildPchip(uAxis, [
      zF,
      0.84 * zF + 0.16 * zC,
      zC,
      0.52 * zC + 0.48 * zT,
      zT,
      0.46 * zT + 0.54 * zB,
      0.20 * zT + 0.80 * zB,
      0.04 * zT + 0.96 * zB,
      zB,
    ]);

    const noseProj = y >= noseTipY - 16 && y <= noseTipY + 38 ? evalPchip(noseSpline, y) : 0;
    const noseHalfW = y >= noseTipY - 16 && y <= noseTipY + 38 ? evalPchip(noseWidthSpline, y) : 5.6;

    for (const s of [-1, 1]) {
      const rowPts = [];
      const flushRow = () => {
        if (rowPts.length >= 2) {
          resampleRowArc3D(rowPts, 0.94, (px, py, pz, r, g, bCol, pitch) => {
            put(px, py, pz, r, g, bCol, pitch, 'pele');
          });
        }
        rowPts.length = 0;
      };

      for (let i = 0; i < U_HEAD; i++) {
        const u = uVals[i];
        const a = hw * xShape[i];
        const x = s * a;
        const front = fade((3.85 - u) / 0.85);
        const spot = (ax, cy, sx, sy) => bell((a - ax) / sx) * bell((y - cy) / sy) * front;

        // Micro-abertura na linha labial medida (y = 1544.5) para revelar cavidade oral 3D ao falar
        if (front > 0.7 && Math.abs(y - mouthY) < 0.75 && a < lipHalfW - 2.6) {
          flushRow();
          continue;
        }

        let z = evalPchip(zSpline, u);

        // 1) Arcada supraorbital masculina baixa e firme
        z += 2.8 * spot(30, eyeY + 17, 24, 8.5);

        // 2) Órbita ocular recuada centrada no marco medido
        const eyeOrb = bell((a - eyeCx) / 18.0) * bell((y - eyeY) / 8.8) * front;
        z -= 6.5 * eyeOrb;

        // 3) Nariz anime anguloso e limpo (ponta afiada no perfil)
        if (noseProj > 0.05 && front > 0.4) {
          const ridge = Math.pow(Math.max(0, 1 - (a / (noseHalfW * 1.62)) ** 2), 1.38);
          z += noseProj * ridge * front;
          const wing = bell((a - 7.5) / 3.2) * bell((y - (noseTipY - 7.8)) / 3.4) * front;
          z += 2.2 * wing;
        }

        // 4) Plano labial limpo do perfil (calibrado em y = 1544.5 mm)
        if (y >= mouthY - 17 && y <= mouthY + 17 && front > 0.4) {
          const mouthWidthMask = fade((25 - a) / 9.5);
          z += 2.4 * bell((y - (mouthY + 7.5)) / 3.8) * mouthWidthMask * front;
          z -= 2.8 * bell((y - mouthY) / 2.8) * mouthWidthMask * front;
          z += 2.2 * bell((y - (mouthY - 5.5)) / 3.6) * mouthWidthMask * front;
          z -= 2.4 * bell((y - (mouthY - 13.5)) / 3.8) * mouthWidthMask * front;
        }

        // 5) Zigomático masculino suave
        z += 1.8 * spot(48, 1598, 16, 15);

        // Sombreamento anime limpo (base clara + leve sombra lateral de plano + nuca)
        let luz = 3 * front - 8 * fade((u - 3.6) / 2.2);
        luz -= 7 * bell((a - eyeCx) / 17) * bell((y - (eyeY + 8)) / 4.8) * front;
        const occShade = (1 - front) * fade((1620 - y) / 24) * fade((u - 4.4) / 1.2);
        luz -= 18 * occShade;

        let col = paintSkin(luz, 0.10 * occShade);

        // Sombra cel-shaded nítida do nariz (estilo Ana Integral + Folha 1 & 2!)
        if (front > 0.65 && y >= noseTipY - 12 && y <= noseTipY + 25) {
          if (s < 0) {
            // Cunha de sombra limpa ao lado esquerdo do dorso nasal + risco vertical nítido
            const wMax = evalPchip(
              buildPchip([noseTipY - 12, noseTipY - 6, noseTipY + 2, noseTipY + 14, noseTipY + 25], [4.2, 8.6, 7.6, 4.8, 1.2]),
              y
            );
            const wedge =
              fade((a - 1.4) / 0.8) *
              fade((1.6 + wMax - a) / 1.2) *
              fade((y - (noseTipY - 11)) / 1.5) *
              fade((noseTipY + 24 - y) / 3.2);
            col = mixRGB(col, noseShade, wedge * 0.72);
            const bridgeInk =
              bell((a - 2.0) / 0.58) *
              fade((y - (noseTipY - 9.5)) / 1.4) *
              fade((noseTipY + 19 - y) / 2.8);
            col = mixRGB(col, [104, 68, 48], bridgeInk * 0.78);
          } else {
            // Brilho vertical fino do lado iluminado do dorso nasal
            const hi = bell((a - 1.2) / 0.95) * fade((y - (noseTipY - 7)) / 2.5) * fade((noseTipY + 18 - y) / 4);
            col = mixRGB(col, [255, 232, 206], hi * 0.55);
          }
          // Narinas delicadas e sombra curta sob a ponta do nariz
          if (y >= noseTipY - 12.5 && y <= noseTipY - 7) {
            const nostril = bell((a - 4.8) / 1.15) * bell((y - (noseTipY - 9.8)) / 0.78);
            const underTip = bell(a / 3.8) * bell((y - (noseTipY - 10.8)) / 1.25);
            col = mixRGB(col, celShade, underTip * 0.55);
            col = mixRGB(col, inkCol, nostril * (s < 0 ? 0.78 : 0.52));
          }
        }

        // Traço curto horizontal da sombra abaixo do lábio inferior (y = 1536.2 mm)
        if (front > 0.7 && y >= mouthY - 11.5 && y <= mouthY - 5.5 && a <= 8.5) {
          const lipDash = bell((y - (mouthY - 8.2)) / 0.78) * fade((6.8 - a) / 1.6);
          col = mixRGB(col, [138, 92, 68], lipDash * 0.85);
        }

        // Leve sulco mentolabial / queixo masculino limpo
        if (front > 0.72 && y <= 1517 && a <= 22) {
          const chinShade = fade((1515.5 - y) / 3.5) * fade((18 - a) / 6);
          col = mixRGB(col, celShade, chinShade * 0.35);
        }

        rowPts.push([x, y, z, col[0], col[1], col[2]]);
      }
      flushRow();
    }
  }

  // =========================================================================
  // 1B. PLANO SUBMENTAL SELADO (estritamente dentro da mandíbula)
  // =========================================================================
  for (let t = 0; t <= 1.0001; t += 1 / 26) {
    const yFloor = mix(1511, 1554, t);
    const [headHW, headZF] = evalHead(yFloor);
    const halfW = Math.max(4, headHW - 4.0);
    const zFrontEdge = Math.min(headZF - 4.0, evalPchip(buildPchip([0, 0.30, 0.65, 1], [69, 55, 29, 5]), t));
    const zBackEdge = evalPchip(buildPchip([0, 0.35, 0.75, 1], [34, 18, -6, -48]), t);
    for (const s of [-1, 1]) {
      const rowPts = [];
      for (let i = 0; i < 22; i++) {
        const u = i / 21;
        const a = halfW * Math.sin(u * Math.PI * 0.5);
        const z = mix(zBackEdge, zFrontEdge, 1 - u * u * 0.72);
        const [r, g, bCol] = paintSkin(-22 - 6 * (1 - u), 0.30);
        rowPts.push([s * a, yFloor, z, r, g, bCol]);
      }
      resampleRowArc3D(rowPts, 1.45, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'pele'));
    }
  }

  // =========================================================================
  // 2. ORELHAS 3D ESCULPIDAS COM TRAÇO INTERNO NÍTIDO (frente + perfil!)
  // =========================================================================
  for (const s of [-1, 1]) {
    for (let y = 1572; y <= 1632; y += 0.92) {
      const tNorm = (y - 1572) / 60;
      const earOut = evalPchip(buildPchip([0, 0.14, 0.42, 0.76, 0.93, 1], [2.4, 8.8, 16.5, 16.2, 10.5, 1.6]), tNorm);
      const earBaseX = evalPchip(buildPchip([0, 0.35, 0.75, 1], [62.5, 68.5, 72.5, 72.0]), tNorm);
      const earDepth = evalPchip(buildPchip([0, 0.16, 0.50, 0.84, 1], [14, 23, 30, 27, 13]), tNorm);
      const rowPts = [];
      for (let i = 0; i < 42; i++) {
        const u = i / 41;
        const helixRim = bell((u - 0.88) / 0.14);
        const scapha = bell((u - 0.68) / 0.10) * bell((tNorm - 0.64) / 0.26);
        const antihelix = bell((u - 0.54) / 0.08) * bell((tNorm - 0.56) / 0.28);
        const concha = bell((u - 0.34) / 0.14) * bell((tNorm - 0.44) / 0.23);
        const tragus = bell((u - 0.11) / 0.07) * bell((tNorm - 0.34) / 0.11);

        const x = s * (earBaseX + earOut * (0.94 * Math.sin(u * Math.PI * 0.84) + 0.15 * helixRim + 0.09 * antihelix - 0.32 * concha + 0.12 * tragus));
        const z = -4.0 - earDepth * u - 4.0 * concha + 1.6 * helixRim;

        const lum = -44 * concha - 22 * scapha + 10 * antihelix + 8 * helixRim;
        let col = paintSkin(lum - 2, 0.38 * concha);
        const helixOuter = bell((u - 0.95) / 0.038) * fade((tNorm - 0.06) / 0.08) * fade((0.96 - tNorm) / 0.08);
        const helixInner = bell((u - 0.76) / 0.038) * bell((tNorm - 0.66) / 0.26);
        const antiLine = bell((u - 0.48) / 0.038) * bell((tNorm - 0.52) / 0.26);
        const conchaLine = bell((u - 0.26) / 0.036) * bell((tNorm - 0.36) / 0.18);
        const tragusLine = bell((u - 0.14) / 0.034) * bell((tNorm - 0.30) / 0.11);
        col = mixRGB(col, inkCol, sat(helixOuter * 0.72 + helixInner * 0.66 + antiLine * 0.76 + conchaLine * 0.72 + tragusLine * 0.65));
        rowPts.push([x, y, z, col[0], col[1], col[2]]);
      }
      resampleRowArc3D(rowPts, 0.92, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'pele'));
    }
  }

  // =========================================================================
  // 3. OLHOS MASCULINOS ANIME DETERMINADOS (calibrados por EYE_SCAN da Folha 1!)
  // =========================================================================
  for (const s of [-1, 1]) {
    const cx = s * eyeCx; // ±37.8 mm -> canto interno ±19.6 mm, canto externo ±56.0 mm
    const isL = s < 0;
    const lidLayer = isL ? 'palpebraL' : 'palpebraR';
    const lashLayer = isL ? 'ciliosL' : 'ciliosR';

    // Curvas exatas do olho medido em EYE_SCAN (olhar sério, cílio superior reto e anguloso):
    // t=0 canto interno (x=19.6), t=0.5 centro (x=37.8), t=1 canto externo (x=56.0)
    const upperArch = buildPchip([0, 0.16, 0.42, 0.74, 0.92, 1.0], [-0.8, 4.4, 6.7, 6.1, 4.6, 2.2]);
    const lowerArch = buildPchip([0, 0.20, 0.48, 0.78, 0.94, 1.0], [-1.2, -5.2, -6.5, -5.6, -2.0, 1.4]);

    // 3A. Esclera curva dentro da órbita
    for (let uIdx = 0; uIdx <= 54; uIdx++) {
      const t = uIdx / 54;
      const x = cx + s * mix(-eyeHalfW, eyeHalfW, t);
      const yTop = eyeY + evalPchip(upperArch, t);
      const yBot = eyeY + evalPchip(lowerArch, t);
      const zSurf = 83.2 - 10.6 * t * t + 2.4 * Math.sin(t * Math.PI);
      for (let vIdx = 0; vIdx <= 18; vIdx++) {
        const v = vIdx / 18;
        const y = mix(yBot, yTop, v);
        // Sombra cel-shaded nítida projetada pelo cílio superior na parte alta da esclera
        const topSh = smooth(0.60, 0.92, v) * 0.36;
        const innerTint = fade((0.12 - t) / 0.12) * 0.24;
        let c = mixRGB([254, 253, 252], [198, 202, 218], topSh);
        c = mixRGB(c, [232, 184, 174], innerTint);
        put(x, y, zSurf, c[0], c[1], c[2], 0.78, 'sclera');
      }
    }

    // 3B. Íris âmbar-dourada determinada (levemente coberta pelo cílio superior, igual Folhas 1 & 2!)
    const irisCx = cx - s * 0.5;
    const irisCy = eyeY + 0.2;
    const irisRx = 7.0;
    const irisRy = 6.9;
    for (let dy = -irisRy; dy <= irisRy; dy += 0.48) {
      for (let dx = -irisRx; dx <= irisRx; dx += 0.48) {
        const nx = dx / irisRx;
        const ny = dy / irisRy;
        const rNorm = Math.hypot(nx, ny);
        if (rNorm > 1.0) continue;
        const x = irisCx + dx;
        const y = irisCy + dy;
        const tEye = sat((s * (x - cx) + eyeHalfW) / (2 * eyeHalfW));
        const yTopLim = eyeY + evalPchip(upperArch, tEye) - 0.1;
        const yBotLim = eyeY + evalPchip(lowerArch, tEye) + 0.1;
        if (y > yTopLim || y < yBotLim) continue;

        const zEye = 84.0 - 10.6 * tEye * tEye + 2.4 * Math.sin(tEye * Math.PI) + 0.85 * (1 - rNorm * rNorm);
        const rim = smooth(0.76, 0.98, rNorm);
        const topShadow = smooth(0.08, 0.84, ny);
        const botCrescent = smooth(-0.08, 0.85, -ny) * (1 - rim * 0.88);
        let c = mixRGB([164, 108, 48], [238, 188, 96], botCrescent * 0.96);
        c = mixRGB(c, [54, 34, 20], Math.max(rim * 0.96, topShadow * 0.62));
        put(x, y, zEye, c[0], c[1], c[2], 0.62, 'olhos');

        if (rNorm < 0.41) {
          put(x, y, zEye + 0.35, 28, 19, 14, 0.58, 'pupila');
        }
      }
    }

    // 3C. Brilho especular limpo (ponto branco nítido superior esquerdo)
    const specX = irisCx - 2.6;
    const specY = irisCy + 1.9;
    const tSpec = sat((s * (specX - cx) + eyeHalfW) / (2 * eyeHalfW));
    const zSpec = 85.1 - 10.6 * tSpec * tSpec + 2.4 * Math.sin(tSpec * Math.PI);
    for (let dy = -1.8; dy <= 1.8; dy += 0.42) {
      for (let dx = -1.8; dx <= 1.8; dx += 0.42) {
        if (Math.hypot(dx, dy) <= 1.65) {
          put(specX + dx, specY + dy, zSpec, 255, 255, 255, 0.66, 'brilho');
        }
        if (Math.hypot(dx, dy) <= 0.72) {
          put(irisCx + 2.4 + dx * 0.65, irisCy - 2.2 + dy * 0.65, zSpec - 0.1, 255, 246, 220, 0.52, 'brilho');
        }
      }
    }

    // 3D. Pálpebra superior completa (piscar 100% fechado) + cílio superior grosso angular + vinco duplo nítido
    for (let i = 0; i <= 68; i++) {
      const t = i / 68;
      const tExt = mix(-0.04, 1.05, t);
      const tClamped = sat(tExt);
      const x = cx + s * mix(-eyeHalfW, eyeHalfW, tExt);
      const yArch = eyeY + evalPchip(upperArch, tClamped) - (tExt > 1 ? (tExt - 1) * 11 : 0);
      const zLid = 84.8 - 10.6 * tClamped * tClamped + 2.5 * Math.sin(tClamped * Math.PI);

      // Cortina de pálpebra da cor da pele
      for (let k = 0; k <= 10; k++) {
        const y = yArch + 0.35 + k * 0.92;
        const [r, g, bCol] = paintSkin(-3 - k * 0.8, 0.10);
        put(x, y, zLid + 0.25 - k * 0.10, r, g, bCol, 0.95, lidLayer);
      }

      // Cílio superior espesso e angular masculino (traço de tinta firme)
      const lashThick = evalPchip(buildPchip([0, 0.14, 0.46, 0.82, 0.96, 1], [0.75, 1.65, 1.95, 1.75, 1.05, 0.45]), t);
      for (let w = -lashThick; w <= lashThick; w += 0.42) {
        put(x, yArch + w * 0.78, zLid + 0.95, 26, 18, 15, 0.76, lashLayer);
      }

      // Vinco da pálpebra dupla nítido (medido em y = 1633..1634 mm, ~4 mm acima do cílio)
      if (t >= 0.08 && t <= 0.88) {
        const creaseY = yArch + 3.6 + 0.5 * Math.sin(t * Math.PI);
        put(x, creaseY, zLid + 0.18, 86, 58, 44, 0.62, 'pele');
      }

      // Contorno inferior fino do olho
      if (t >= 0.12 && t <= 0.96) {
        const yBot = eyeY + evalPchip(lowerArch, tClamped);
        put(x, yBot - 0.25, zLid - 0.08, 62, 42, 34, 0.66, 'pele');
      }
    }

    // 3E. SOBRANCELHAS MASCULINAS GROSSAS, RETAS E PRÓXIMAS DOS OLHOS (calibradas por EYE_SCAN!)
    // Interna baixa em 1634 mm (x=14) subindo firme até 1643 mm (x=48) -> olhar focado da referência!
    const browYCurve = buildPchip(
      [0, 0.22, 0.52, 0.78, 1.0],
      [eyeY + 11.2, eyeY + 15.2, eyeY + 18.0, eyeY + 20.0, eyeY + 18.4]
    );
    const browThickCurve = buildPchip([0, 0.14, 0.44, 0.76, 0.94, 1.0], [2.2, 3.25, 2.95, 2.15, 1.10, 0.35]);
    for (let i = 0; i <= 76; i++) {
      const t = i / 76;
      const bx = s * mix(13.8, 60.5, t);
      const by = evalPchip(browYCurve, t);
      const thick = evalPchip(browThickCurve, t);
      const bz = evalFaceFrontZ(by, Math.abs(bx)) + 1.15;
      for (let dy = -thick; dy <= thick; dy += 0.44) {
        const edge = Math.abs(dy) / Math.max(0.35, thick);
        const col = mixRGB([46, 33, 25], [68, 49, 37], sat(edge * 0.55));
        const outline = edge > 0.62 ? 0.58 : 0;
        const cFinal = mixRGB(col, [24, 17, 14], outline);
        put(bx, by + dy, bz, cFinal[0], cFinal[1], cFinal[2], 0.74, 'sobrancelhas');
      }
    }
  }

  // =========================================================================
  // 4. BOCA MASCULINA LIMPA (y = 1544.5 mm) + CAVIDADE ORAL 3D ARTICULÁVEL
  // =========================================================================
  for (let dy = -6.8; dy <= 5.2; dy += 0.68) {
    for (let dx = -16.0; dx <= 16.0; dx += 0.68) {
      if ((dx / 16.0) ** 2 + (dy / 6.8) ** 2 > 1.0) continue;
      const zCav = 83.2 - 6.0 * (dx / 16.0) ** 2;
      const isTeeth = dy > 1.0 && dy < 4.2 && Math.abs(dx) < 12.2;
      const isTongue = dy < -1.2 && Math.abs(dx) < 11.2;
      let col = [84, 30, 36];
      if (isTeeth) col = [248, 246, 244];
      else if (isTongue) col = [204, 100, 106];
      put(dx, mouthY + dy, zCav, col[0], col[1], col[2], 0.86, 'boca');
    }
  }

  for (let i = 0; i <= 84; i++) {
    const t = i / 84;
    const dx = mix(-lipHalfW, lipHalfW, t);
    const nx = dx / lipHalfW;
    const zLip = 86.4 - 7.0 * nx * nx;
    // Traço masculino confiante: leve quebra sutil no centro, cantos firmes
    const centerBreak = 1 - 0.35 * bell(nx / 0.12);
    const endFade = fade((1.03 - Math.abs(nx)) / 0.14);
    const dip = -0.45 * bell(nx / 0.25) + 0.35 * nx * nx;
    const lineCol = mixRGB(skinBase, [56, 36, 28], sat(0.92 * centerBreak * endFade));
    put(dx, mouthY + dip + 0.22, zLip + 0.45, lineCol[0], lineCol[1], lineCol[2], 0.68, 'labios');
    put(dx, mouthY + dip - 0.22, zLip + 0.45, lineCol[0], lineCol[1], lineCol[2], 0.68, 'labios');
    const [rU, gU, bU] = paintSkin(-2, 0.05);
    const [rL, gL, bL] = paintSkin(3, 0.04);
    put(dx, mouthY + dip + 1.15, zLip + 0.18, rU, gU, bU, 0.80, 'labios');
    put(dx, mouthY + dip - 1.15, zLip + 0.18, rL, gL, bL, 0.80, 'labios');
  }
}
