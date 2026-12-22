// Cabeça, maxilar masculino anguloso, olhos anime determinados, nariz afiado, boca limpa e orelhas
// Calibrado milímetro a milímetro pelas folhas oficiais male_base_sheet1 e male_outfit_sheet2
// Sem grade UV-Sphere, sem círculos empilhados 2*PI — traços PCHIP longitudinais contínuos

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
  RIG_META,
  sat,
  smooth,
} from './math-pchip.mjs';

// Contorno exato frente + perfil capturado da Folha 1 (crown = 1742 mm, chin = 1510 mm):
// [yMm, meiaLarguraX, zCentroFace, zCantoOlho, zTempora, zOccipital]
export const HEAD_TABLE = [
  [1510, 11.5,  74.0,  66.0,  38.0,  22.0], // Base do queixo firme masculino
  [1516, 19.5,  81.5,  72.0,  34.0,  10.0], // Ponta do queixo / transição submental
  [1526, 29.5,  84.0,  74.5,  26.0,  -8.0], // Queixo / linha mandibular ascendente
  [1540, 43.0,  85.5,  75.0,  16.0, -32.0], // Sulco mentolabial / mandíbula
  [1554, 54.5,  90.5,  77.0,   8.0, -56.0], // Linha da boca / maxilar médio
  [1572, 62.0,  94.0,  78.5,   2.0, -64.0], // Ângulo mandibular (gônio) / base da orelha / nuca baixa
  [1590, 66.5,  93.5,  80.0,  -4.0, -71.0], // Bochecha baixa / asa nasal
  [1608, 70.0,  91.5,  81.0,  -7.0, -81.0], // Zigomático / maçã do rosto masculina
  [1622, 72.5,  89.5,  80.5,  -9.0, -86.5], // Linha dos olhos / glabela
  [1640, 76.8,  95.5,  82.5, -10.0, -89.5], // Arcada supraorbital / sobrancelha
  [1660, 78.5,  94.2,  80.0, -11.0, -91.0], // Testa média larga masculina
  [1686, 75.0,  87.5,  73.0, -11.0, -85.0], // Testa superior
  [1708, 65.5,  75.5,  62.0, -10.0, -73.0], // Curva superior do crânio
  [1726, 48.0,  55.5,  45.0,  -8.0, -53.0], // Topo cranial
  [1738, 25.0,  29.0,  22.0,  -5.0, -28.0], // Fechamento superior
  [1742,  4.0,   4.0,   2.0,  -2.0,  -4.0], // Ápice do crânio
];

export function buildMaleHeadAndFace(put, medidas) {
  const pal = medidas.palette;
  const skinBase = pal.skinBase; // ~ [242, 206, 174]
  const inkCol = [60, 42, 34];
  const celShade = [210, 164, 134];

  const paintSkin = (luz, warm = 0) => [
    clamp(skinBase[0] + luz + warm * 6, 95, 255),
    clamp(skinBase[1] + luz * 0.90 - warm * 8, 72, 245),
    clamp(skinBase[2] + luz * 0.80 - warm * 10, 56, 228),
  ];

  const evalHead = compileTablePchip(HEAD_TABLE);
  const uAxis = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const wShape = buildPchip(uAxis, [0, 0.30, 0.64, 0.91, 1.0, 0.91, 0.64, 0.31, 0]);

  const U_HEAD = 160;
  const uVals = new Float64Array(U_HEAD);
  const xShape = new Float64Array(U_HEAD);
  for (let i = 0; i < U_HEAD; i++) {
    const u = (i / (U_HEAD - 1)) * 8;
    uVals[i] = u;
    xShape[i] = evalPchip(wShape, u);
  }

  // Helper para consultar o Z exato da pele frontal na região da sobrancelha / olhos
  const evalFaceFrontZ = (y, absX) => {
    const [hw, zF, zC, zT, zB] = evalHead(clamp(y, 1510, 1742));
    const zSp = buildPchip(uAxis, [
      zF, 0.84 * zF + 0.16 * zC, zC, 0.54 * zC + 0.46 * zT, zT,
      0.46 * zT + 0.54 * zB, 0.20 * zT + 0.80 * zB, 0.04 * zT + 0.96 * zB, zB,
    ]);
    // Inverte wShape na metade frontal (u in 0..4) por busca simples
    const target = clamp(absX / Math.max(1, hw), 0, 1);
    let lo = 0, hi = 4;
    for (let it = 0; it < 12; it++) {
      const mid = 0.5 * (lo + hi);
      if (evalPchip(wShape, mid) < target) lo = mid;
      else hi = mid;
    }
    const u = 0.5 * (lo + hi);
    const front = fade((3.85 - u) / 0.85);
    const browRidge = 2.6 * bell((absX - 28) / 24) * bell((y - 1641) / 9) * front;
    return evalPchip(zSp, u) + browRidge;
  };

  // =========================================================================
  // 1. CRÂNIO, MANDÍBULA ANGULOSA, NARIZ AFIADO E PLANOS FACIAIS (y = 1510..1742)
  // =========================================================================
  const mouthY = RIG_META.mouthY; // 1554.5
  for (let y = 1510; y <= 1742; y += 1.4) {
    const [hw, zF, zC, zT, zB] = evalHead(y);
    const zSpline = buildPchip(uAxis, [
      zF,
      0.84 * zF + 0.16 * zC,
      zC,
      0.54 * zC + 0.46 * zT,
      zT,
      0.46 * zT + 0.54 * zB,
      0.20 * zT + 0.80 * zB,
      0.04 * zT + 0.96 * zB,
      zB,
    ]);

    const noseProj = y >= 1571 && y <= 1626
      ? evalPchip(
          buildPchip(
            [1571, 1575, 1581, 1589, 1596, 1606, 1616, 1626],
            [0.0,  1.2,  9.5, 17.2, 13.5,  8.0,  2.5,  0.0]
          ),
          y
        )
      : 0;
    const noseHalfW = y >= 1571 && y <= 1626
      ? evalPchip(buildPchip([1571, 1580, 1589, 1606, 1626], [8.5, 8.8, 6.2, 5.2, 6.5]), y)
      : 6.0;

    for (const s of [-1, 1]) {
      const rowPts = [];
      const flushRow = () => {
        if (rowPts.length >= 2) {
          resampleRowArc3D(rowPts, 1.42, (px, py, pz, r, g, bCol, pitch) => {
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

        // Micro-abertura na linha exata dos lábios para que ao falar a cavidade 3D real (dentes/língua) apareça!
        if (front > 0.7 && Math.abs(y - mouthY) < 0.85 && a < 17.5) {
          flushRow();
          continue;
        }

        let z = evalPchip(zSpline, u);

        // 1) Arcada supraorbital firme
        z += 2.6 * spot(28, 1641, 24, 9);

        // 2) Órbita ocular recuada
        const eyeOrb = bell((a - 37.8) / 18.5) * bell((y - 1621.5) / 9.5) * front;
        z -= 6.8 * eyeOrb;

        // 3) Nariz angular limpo (perfil reto até ponta afiada z=110.5 em y=1589)
        if (noseProj > 0.05 && front > 0.4) {
          const ridge = Math.pow(Math.max(0, 1 - (a / (noseHalfW * 1.65)) ** 2), 1.35);
          z += noseProj * ridge * front;
          const wing = bell((a - 8.0) / 3.6) * bell((y - 1580.5) / 3.8) * front;
          z += 2.4 * wing;
        }

        // 4) Plano labial limpo do perfil
        if (y >= 1536 && y <= 1572 && front > 0.4) {
          const mouthWidthMask = fade((26 - a) / 10);
          z += 2.2 * bell((y - 1563) / 4.2) * mouthWidthMask * front;
          z -= 2.8 * bell((y - mouthY) / 3.2) * mouthWidthMask * front;
          z += 2.0 * bell((y - 1548) / 4.0) * mouthWidthMask * front;
          z -= 2.2 * bell((y - 1540) / 4.2) * mouthWidthMask * front;
        }

        // 5) Zigomático masculino suave
        z += 1.8 * spot(48, 1602, 16, 16);

        // Sombreamento anime limpo fiel às Folhas 1 & 2
        let luz = 2 * front - 8 * fade((u - 3.6) / 2.2);
        luz -= 8 * bell((a - 36) / 18) * bell((y - 1630) / 5.5) * front;
        const occShade = (1 - front) * fade((1622 - y) / 24) * fade((u - 4.4) / 1.2);
        luz -= 18 * occShade;

        let col = paintSkin(luz, 0.12 * occShade);

        // Sombra cel-shaded lateral do nariz (warm-tan limpo na vista frontal, sem mancha escura no perfil!)
        if (front > 0.65 && s < 0 && y >= 1577 && y <= 1611) {
          const noseWedgeWidth = evalPchip(buildPchip([1577, 1583, 1592, 1603, 1611], [5.8, 9.2, 8.0, 5.4, 1.5]), y);
          if (a >= 3.2 && a <= 3.6 + noseWedgeWidth) {
            const wFill = fade((a - 3.2) / 0.9) * fade((3.6 + noseWedgeWidth - a) / 1.8) * fade((y - 1577) / 1.8) * fade((1611 - y) / 3.5);
            col = mixRGB(col, celShade, wFill * 0.78);
          }
          // Traço delicado de tinta anime na aresta interna do nariz (apenas frontal, sem borrar no perfil)
          const bridgeInk = bell((a - 4.4) / 0.62) * fade((y - 1578.5) / 1.6) * fade((1605 - y) / 3.0);
          col = mixRGB(col, [118, 82, 64], bridgeInk * 0.56);
        }

        // Pontinhos delicados das narinas (assinatura exata de s1_front e s2_front)
        if (front > 0.65 && y >= 1575 && y <= 1581) {
          const nostril = bell((a - 5.4) / 1.35) * bell((y - 1577.8) / 0.95);
          const underTip = bell(a / 4.2) * bell((y - 1576.6) / 1.4);
          col = mixRGB(col, celShade, underTip * 0.45);
          col = mixRGB(col, inkCol, nostril * (s < 0 ? 0.68 : 0.46));
        }

        // Traço curto horizontal da sombra abaixo do lábio inferior (y = 1544.5, |x| <= 7.5 mm)
        if (front > 0.7 && y >= 1542 && y <= 1547 && a <= 9.0) {
          const lipDash = bell((y - 1544.5) / 0.95) * fade((7.4 - a) / 2.0);
          col = mixRGB(col, [172, 120, 96], lipDash * 0.76);
        }

        rowPts.push([x, y, z, col[0], col[1], col[2]]);
      }
      flushRow();
    }
  }

  // =========================================================================
  // 1B. PLANO SUBMENTAL SELADO (estritamente dentro da mandíbula, zero rebarba lateral!)
  // =========================================================================
  for (let t = 0; t <= 1.0001; t += 1 / 24) {
    const yFloor = mix(1511, 1554, t);
    const [headHW, headZF] = evalHead(yFloor);
    const halfW = Math.max(4, headHW - 4.5);
    const zFrontEdge = Math.min(headZF - 4.5, evalPchip(buildPchip([0, 0.30, 0.65, 1], [70, 56, 30, 6]), t));
    const zBackEdge = evalPchip(buildPchip([0, 0.35, 0.75, 1], [36, 20, -4, -46]), t);
    for (const s of [-1, 1]) {
      const rowPts = [];
      for (let i = 0; i < 20; i++) {
        const u = i / 19;
        const a = halfW * Math.sin(u * Math.PI * 0.5);
        const z = mix(zBackEdge, zFrontEdge, 1 - u * u * 0.72);
        const [r, g, bCol] = paintSkin(-22 - 6 * (1 - u), 0.30);
        rowPts.push([s * a, yFloor, z, r, g, bCol]);
      }
      resampleRowArc3D(rowPts, 1.65, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'pele'));
    }
  }

  // =========================================================================
  // 2. ORELHAS 3D ESCULPIDAS (calibradas por s1_front e s1_side com hélice, anti-hélice e concha!)
  // =========================================================================
  for (const s of [-1, 1]) {
    for (let y = 1574; y <= 1632; y += 1.35) {
      const tNorm = (y - 1574) / 58;
      // Largura mais contida e elegante igual s1_front (máximo ~85 mm total)
      const earOut = evalPchip(buildPchip([0, 0.14, 0.44, 0.78, 0.94, 1], [2.2, 7.5, 13.8, 13.6, 8.8, 1.5]), tNorm);
      const earBaseX = evalPchip(buildPchip([0, 0.35, 0.75, 1], [63.5, 69.5, 72.5, 71.5]), tNorm);
      const earDepth = evalPchip(buildPchip([0, 0.18, 0.52, 0.84, 1], [13, 21, 27, 25, 12]), tNorm);
      const rowPts = [];
      for (let i = 0; i < 28; i++) {
        const u = i / 27;
        const helixRim = bell((u - 0.86) / 0.16);
        const scapha = bell((u - 0.68) / 0.10) * bell((tNorm - 0.62) / 0.28);
        const antihelix = bell((u - 0.56) / 0.09) * bell((tNorm - 0.54) / 0.30);
        const concha = bell((u - 0.34) / 0.15) * bell((tNorm - 0.44) / 0.24);
        const tragus = bell((u - 0.12) / 0.08) * bell((tNorm - 0.34) / 0.12);

        const x = s * (earBaseX + earOut * (0.94 * Math.sin(u * Math.PI * 0.84) + 0.14 * helixRim + 0.08 * antihelix - 0.30 * concha + 0.10 * tragus));
        const z = -3.0 - earDepth * u - 3.5 * concha + 1.4 * helixRim;

        const lum = -34 * concha - 18 * scapha + 8 * antihelix + 6 * helixRim;
        let col = paintSkin(lum - 3, 0.35 * concha);
        // Linhas internas características da orelha anime (borda da concha + dobra superior da hélice)
        const helixLine = bell((u - 0.74) / 0.045) * bell((tNorm - 0.64) / 0.28);
        const conchaLine = bell((u - 0.45) / 0.045) * bell((tNorm - 0.46) / 0.24);
        const lobeLine = bell((u - 0.26) / 0.045) * bell((tNorm - 0.28) / 0.14);
        col = mixRGB(col, inkCol, sat((helixLine * 0.48 + conchaLine * 0.62 + lobeLine * 0.46)));
        rowPts.push([x, y, z, col[0], col[1], col[2]]);
      }
      resampleRowArc3D(rowPts, 1.35, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'pele'));
    }
  }

  // =========================================================================
  // 3. OLHOS MASCULINOS ANIME DETERMINADOS (exatos da Folha 1 & Folha 2!)
  // =========================================================================
  const eyeY = RIG_META.eyeLeft[1]; // 1621.5
  for (const s of [-1, 1]) {
    const cx = s * 37.8;
    const isL = s < 0;
    const lidLayer = isL ? 'palpebraL' : 'palpebraR';
    const lashLayer = isL ? 'ciliosL' : 'ciliosR';

    const upperArch = buildPchip([0, 0.18, 0.48, 0.80, 1.0], [-1.4, 4.5, 6.2, 5.2, 1.8]);
    const lowerArch = buildPchip([0, 0.24, 0.56, 0.86, 1.0], [-1.8, -4.7, -5.4, -3.6, 1.0]);
    const eyeHalfW = 18.4;

    // 3A. Esclera curva dentro da órbita
    for (let uIdx = 0; uIdx <= 40; uIdx++) {
      const t = uIdx / 40;
      const x = cx + s * mix(-eyeHalfW, eyeHalfW, t);
      const yTop = eyeY + evalPchip(upperArch, t);
      const yBot = eyeY + evalPchip(lowerArch, t);
      const zSurf = 82.8 - 10.8 * t * t + 2.4 * Math.sin(t * Math.PI);
      for (let vIdx = 0; vIdx <= 14; vIdx++) {
        const v = vIdx / 14;
        const y = mix(yBot, yTop, v);
        const topSh = smooth(0.58, 1.0, v) * 0.30;
        const innerTint = fade((0.12 - t) / 0.12) * 0.26;
        let c = mixRGB([253, 252, 253], [208, 208, 224], topSh);
        c = mixRGB(c, [232, 184, 176], innerTint);
        put(x, y, zSurf, c[0], c[1], c[2], 1.05, 'sclera');
      }
    }

    // 3B. Íris dourado-mel luminoso (idêntica a s1_front e s2_front, topo levemente sob os cílios!)
    const irisCx = cx - s * 0.4;
    const irisCy = eyeY + 0.5;
    const irisRx = 7.7;
    const irisRy = 7.7;
    for (let dy = -irisRy; dy <= irisRy; dy += 0.68) {
      for (let dx = -irisRx; dx <= irisRx; dx += 0.68) {
        const nx = dx / irisRx;
        const ny = dy / irisRy;
        const rNorm = Math.hypot(nx, ny);
        if (rNorm > 1.0) continue;
        const x = irisCx + dx;
        const y = irisCy + dy;
        const tEye = sat((s * (x - cx) + eyeHalfW) / (2 * eyeHalfW));
        const yTopLim = eyeY + evalPchip(upperArch, tEye) - 0.15;
        const yBotLim = eyeY + evalPchip(lowerArch, tEye) + 0.15;
        if (y > yTopLim || y < yBotLim) continue;

        const zEye = 83.6 - 10.8 * tEye * tEye + 2.4 * Math.sin(tEye * Math.PI) + 0.85 * (1 - rNorm * rNorm);
        const rim = smooth(0.75, 1.0, rNorm);
        const topShadow = smooth(0.12, 0.88, ny);
        const botGlow = smooth(-0.05, 0.85, -ny) * (1 - rim * 0.82);
        // Tom mel-dourado quente característico do personagem
        let c = mixRGB([176, 120, 60], [234, 184, 106], botGlow * 0.94);
        c = mixRGB(c, [72, 44, 24], Math.max(rim * 0.94, topShadow * 0.56));
        put(x, y, zEye, c[0], c[1], c[2], 0.82, 'olhos');

        if (rNorm < 0.40) {
          put(x, y, zEye + 0.35, 34, 22, 15, 0.76, 'pupila');
        }
      }
    }

    // 3C. Brilho especular limpo (ponto branco superior-esquerdo + micro brilho inferior-direito)
    const specX = irisCx - 2.9;
    const specY = irisCy + 2.1;
    const tSpec = sat((s * (specX - cx) + eyeHalfW) / (2 * eyeHalfW));
    const zSpec = 84.8 - 10.8 * tSpec * tSpec + 2.4 * Math.sin(tSpec * Math.PI);
    for (let dy = -2.0; dy <= 2.0; dy += 0.52) {
      for (let dx = -2.0; dx <= 2.0; dx += 0.52) {
        if (Math.hypot(dx, dy) <= 1.85) {
          put(specX + dx, specY + dy, zSpec, 255, 255, 255, 0.84, 'brilho');
        }
        if (Math.hypot(dx, dy) <= 0.9) {
          put(irisCx + 2.7 + dx * 0.7, irisCy - 2.3 + dy * 0.7, zSpec - 0.1, 255, 248, 228, 0.66, 'brilho');
        }
      }
    }

    // 3D. Pálpebra superior completa (cortina real da cor da pele que cobre 100% do olho ao piscar!) + cílios + vinco
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const tExt = mix(-0.03, 1.04, t);
      const tClamped = sat(tExt);
      const x = cx + s * mix(-eyeHalfW, eyeHalfW, tExt);
      const yArch = eyeY + evalPchip(upperArch, tClamped) - (tExt > 1 ? (tExt - 1) * 10 : 0);
      const zLid = 84.4 - 10.8 * tClamped * tClamped + 2.5 * Math.sin(tClamped * Math.PI);

      // Cortina da pálpebra superior (8 faixas da borda yArch até a arcada — o rig estica a base até yBot ao piscar!)
      for (let k = 0; k <= 8; k++) {
        const y = yArch + 0.4 + k * 1.05;
        const [r, g, bCol] = paintSkin(-4 - k * 0.9, 0.12);
        put(x, y, zLid + 0.25 - k * 0.12, r, g, bCol, 1.15, lidLayer);
      }

      // Linha superior de cílios masculina (suave e elegante, sem degrau no canto externo)
      const lashThick = evalPchip(buildPchip([0, 0.18, 0.54, 0.86, 1], [0.72, 1.38, 1.56, 1.42, 0.48]), t);
      for (let w = -lashThick; w <= lashThick; w += 0.56) {
        put(x, yArch + w * 0.80, zLid + 0.95, 32, 22, 18, 1.02, lashLayer);
      }

      // Vinco fino da pálpebra dupla (acompanha o arco suavemente sem sair da lateral)
      if (t >= 0.10 && t <= 0.86) {
        const creaseY = yArch + 3.4 + 0.7 * Math.sin(t * Math.PI);
        put(x, creaseY, zLid + 0.10, 124, 90, 70, 0.70, 'pele');
      }

      // Linha fina da pálpebra inferior
      if (t >= 0.14 && t <= 0.95) {
        const yBot = eyeY + evalPchip(lowerArch, tClamped);
        put(x, yBot - 0.3, zLid - 0.1, 86, 62, 48, 0.76, 'pele');
      }
    }

    // 3E. SOBRANCELHAS MASCULINAS ELEGANTES (coladas na arcada real, traço reto-ascendente igual s1_front!)
    const browYCurve = buildPchip([0, 0.28, 0.62, 0.84, 1.0], [1633.6, 1636.6, 1639.2, 1639.8, 1638.4]);
    const browThickCurve = buildPchip([0, 0.16, 0.50, 0.80, 1.0], [1.9, 2.75, 2.55, 1.75, 0.50]);
    for (let i = 0; i <= 58; i++) {
      const t = i / 58;
      const bx = s * mix(14.8, 60.5, t);
      const by = evalPchip(browYCurve, t);
      const thick = evalPchip(browThickCurve, t);
      // Segue o Z real exato da testa (+1.1 mm) -> zero sobrancelha flutuando em 3/4 ou perfil!
      const bz = evalFaceFrontZ(by, Math.abs(bx)) + 1.1;
      for (let dy = -thick; dy <= thick; dy += 0.58) {
        const edge = Math.abs(dy) / Math.max(0.4, thick);
        const col = mixRGB([48, 35, 27], [70, 52, 40], sat(edge * 0.62));
        const bottomEdge = dy < -thick * 0.45 ? 0.40 : 0;
        const cFinal = mixRGB(col, [28, 20, 16], bottomEdge);
        put(bx, by + dy, bz, cFinal[0], cFinal[1], cFinal[2], 0.96, 'sobrancelhas');
      }
    }
  }

  // =========================================================================
  // 4. BOCA MASCULINA LIMPA + CAVIDADE 3D ARTICULÁVEL (y = 1554.5, largura = 42 mm)
  // =========================================================================
  // Cavidade interna 3D posicionada logo atrás da fenda labial (aparece imediatamente ao abrir a boca!)
  for (let dy = -6.8; dy <= 5.2; dy += 0.85) {
    for (let dx = -16.5; dx <= 16.5; dx += 0.85) {
      if ((dx / 16.5) ** 2 + (dy / 6.8) ** 2 > 1.0) continue;
      const zCav = 87.2 - 6.2 * (dx / 16.5) ** 2;
      const isTeeth = dy > 1.0 && dy < 4.2 && Math.abs(dx) < 12.8;
      const isTongue = dy < -1.2 && Math.abs(dx) < 11.5;
      let col = [86, 32, 38];
      if (isTeeth) col = [248, 246, 244];
      else if (isTongue) col = [204, 102, 108];
      put(dx, mouthY + dy, zCav, col[0], col[1], col[2], 1.05, 'boca');
    }
  }

  // Linha labial limpa e calma (exata das Folhas 1 & 2: traço reto fino com leve pausa central, zero batom!)
  for (let i = 0; i <= 66; i++) {
    const t = i / 66;
    const dx = mix(-20.5, 20.5, t);
    const nx = dx / 20.5;
    const zLip = 91.5 - 7.2 * nx * nx;
    const centerSoft = 1 - 0.45 * bell(nx / 0.14);
    const lineCol = mixRGB(skinBase, [72, 46, 36], sat(0.88 * centerSoft));
    put(dx, mouthY + 0.25, zLip + 0.45, lineCol[0], lineCol[1], lineCol[2], 0.90, 'labios');
    put(dx, mouthY - 0.25, zLip + 0.45, lineCol[0], lineCol[1], lineCol[2], 0.90, 'labios');
    const [rU, gU, bU] = paintSkin(-2, 0.06);
    const [rL, gL, bL] = paintSkin(2, 0.05);
    put(dx, mouthY + 1.35, zLip + 0.15, rU, gU, bU, 0.98, 'labios');
    put(dx, mouthY - 1.35, zLip + 0.15, rL, gL, bL, 0.98, 'labios');
  }
}
