// Anatomia masculina contínua 360° (tronco, pescoço, quadril, braços e pernas) guiada por medidas.json
// Calibrada no padrão de definição anime da Ana Integral (traço nítido em clavículas, SCM, peitoral e joelhos).
// Construída com curvas PCHIP longitudinais contínuas — zero anéis 2*PI empilhados, zero primitivas.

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
} from './math-pchip.mjs';

export function createBodyMetrics(medidas, rigMeta) {
  // 1. TRONCO, PESCOÇO E QUADRIL CONTÍNUOS (9 curvas longitudinais PCHIP)
  // Colunas: [yMm, meiaLarguraX, zEsterno, zPeitoral, zAxilar, zEscapula, zColuna]
  // Ombros atléticos calibrados pela Folha 1 & Folha 2 (S2_SPANS: ±210 mm com blazer -> ±186 mm corpo nu)
  const torsoTable = [
    [798,  10,   24,  20,  -2, -24, -26], // Fechamento da virilha
    [814,  86,   54,  48,  -6, -64, -60], // Ponte perineal
    [844, 164,   78,  74,  -8, -96, -88], // Base pélvica
    [888, 166,   86,  80,  -8, -96, -90], // Glúteo médio / quadril
    [944, 154,   90,  84,  -4, -82, -82], // Crista ilíaca
    [1010, 136,  91,  85,   2, -64, -68], // Linha do umbigo / cós
    [1068, 128,  90,  86,   4, -56, -64], // Cintura atlética
    [1132, 132,  92,  92,   2, -60, -68], // Costelas / serrátil
    [1196, 140,  96, 102,   2, -68, -76], // Borda inferior do peitoral
    [1252, 152, 100, 114,   2, -76, -86], // Pico do peitoral
    [1308, 168,  94, 104,  -2, -82, -92], // Peitoral superior / axila
    [1362, 186,  84,  88,  -6, -82, -92], // Ombro largo masculino atlético
    [1404, 174,  66,  64, -12, -80, -86], // Topo dos ombros / deltoides
    [1432, 118,  44,  40, -16, -74, -80], // Clavícula / trapézio lateral
    [1454,  64,  31,  28, -20, -68, -74], // Base do pescoço / transição nuca suave
    [1476,  51,  27,  24, -22, -63, -67], // Pescoço inferior (perfil medido Folha 1)
    [1498,  50,  34,  30, -20, -60, -64], // Pescoço médio / pomo de Adão
    [1518,  49,  38,  34, -18, -58, -62], // Pescoço alto sob a mandíbula
    [1548,  48,  40,  36, -16, -56, -60], // Encaixe interno atrás do queixo e nuca
    [1580,  44,  36,  32, -16, -54, -56], // Núcleo interno dentro do crânio
  ];
  const evalTorso = compileTablePchip(torsoTable);

  const uAxis = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const xShapeSpline = buildPchip(uAxis, [0, 0.28, 0.60, 0.89, 1.0, 0.89, 0.59, 0.28, 0]);
  const qSpline = buildPchip(uAxis, [0, 0.14, 0.52, 0.87, 1.0, 0.87, 0.50, 0.12, 0]);

  const torsoSculptZ = (a, y, front) => {
    const pec = bell((a - 70) / 44) * bell((y - 1265) / 42);
    const sternum = bell(a / 14) * bell((y - 1272) / 50);
    const absTop = bell((a - 30) / 22) * bell((y - 1140) / 24);
    const absMid = bell((a - 28) / 22) * bell((y - 1084) / 24);
    const navel = bell(a / 5.5) * bell((y - 1004) / 7);
    const obliques = bell((a - 94) / 24) * bell((y - 1030) / 58);
    const clavicle = bell((y - (1420 - 0.12 * a)) / 8.5) * bell((a - 62) / 56);
    const trapSlope = bell((a - 76) / 36) * bell((y - 1445) / 22);
    const glute = bell((a - 74) / 52) * bell((y - 878) / 46);
    const spineGroove = bell(a / 12) * bell((y - 1150) / 180);
    const adamsApple = bell(a / 10) * bell((y - 1502) / 12) * fade((1540 - y) / 14);
    return (
      front * (
        7.5 * pec
        - 4.2 * sternum
        + 3.2 * (absTop + absMid)
        - 4.5 * navel
        + 2.4 * obliques
        + 4.4 * clavicle
        + 3.2 * adamsApple
      ) +
      (1 - front) * (
        -10.0 * glute
        + 4.5 * spineGroove
        - 3.0 * trapSlope
      )
    );
  };

  // 2. BRAÇOS (y = 952..1428): contorno real medido em medidas.armOutline + ombros atléticos largos
  const wristX = Math.abs(rigMeta.wristL[0]);
  const armTopBridge = [
    [1428, 134, 180],
    [1404, 152, 206],
    [1382, 158, 218],
    [1320, 152, 228],
    [1280, 150, 234],
  ];
  const capturedArm = (medidas.armOutline || []).filter(r => r[0] <= 1260 && r[0] >= 972);
  const armOutlineTable = [
    [952, wristX - 28, wristX + 28],
    ...capturedArm,
    ...armTopBridge,
  ].sort((a, b) => a[0] - b[0]);

  const armDepthTable = [
    [952,   14,  24, -18],
    [1015,  12,  28, -22],
    [1095,   8,  36, -28],
    [1172,  -6,  35, -34],
    [1228, -10,  38, -38],
    [1295, -12,  44, -44],
    [1365, -10,  52, -54],
    [1404,  -8,  52, -58],
    [1428,  -6,  34, -42],
  ];

  // 3. PERNAS (y = 82..872): contorno medido da canela/joelho nu (y <= 576) + coxa masculina contínua
  const ankleX = Math.abs(rigMeta.ankleL[0]);
  const capturedLeg = (medidas.legOutline || []).filter(r => r[0] <= 576 && r[0] >= 134);
  const legOutlineTable = [
    [82,  ankleX - 28, ankleX + 28],
    [108, ankleX - 29, ankleX + 30],
    ...capturedLeg,
    [615, 42, 156],
    [670, 32, 163],
    [730, 20, 168],
    [790, 11, 169],
    [844,  8, 167],
    [872, 16, 170],
  ].sort((a, b) => a[0] - b[0]);

  const legDepthTable = [
    [82,   -18,  33, -35],
    [120,  -18,  33, -36],
    [175,  -19,  33, -40],
    [275,  -16,  39, -56],
    [355,  -10,  42, -58],
    [435,   -2,  42, -48],
    [486,    4,  48, -42],
    [560,    4,  58, -54],
    [665,    0,  68, -68],
    [770,   -4,  74, -78],
    [844,   -6,  72, -84],
    [872,   -8,  60, -72],
  ];

  const evalArmOutline = compileTablePchip(armOutlineTable);
  const evalArmDepth = compileTablePchip(armDepthTable);
  const evalLegOutline = compileTablePchip(legOutlineTable);
  const evalLegDepth = compileTablePchip(legDepthTable);

  return {
    uAxis,
    xShapeSpline,
    qSpline,
    evalTorso,
    torsoSculptZ,
    evalArmOutline,
    evalArmDepth,
    evalLegOutline,
    evalLegDepth,
    armRange: [armOutlineTable[0][0], armOutlineTable[armOutlineTable.length - 1][0]],
    legRange: [legOutlineTable[0][0], legOutlineTable[legOutlineTable.length - 1][0]],
  };
}

export function buildMaleBody(put, medidas, rigMeta, metrics = createBodyMetrics(medidas, rigMeta)) {
  const skinBase = medidas.palette.skinBase;
  const neckShadeCol = [196, 144, 114];
  const inkLineCol = [104, 68, 48];

  const paintSkin = (luz, warm = 0) => {
    const r = skinBase[0] + luz + warm * 6;
    const g = skinBase[1] + luz * 0.92 - warm * 8;
    const b = skinBase[2] + luz * 0.84 - warm * 10;
    return [clamp(r, 92, 255), clamp(g, 70, 245), clamp(b, 55, 228)];
  };

  const {
    uAxis,
    xShapeSpline,
    qSpline,
    evalTorso,
    torsoSculptZ,
    evalArmOutline,
    evalArmDepth,
    evalLegOutline,
    evalLegDepth,
    armRange,
    legRange,
  } = metrics;

  // 1. TRONCO, PESCOÇO E QUADRIL CONTÍNUOS (y = 798..1580)
  const U_STEPS = 196;
  const uVals = new Float64Array(U_STEPS);
  const xShapes = new Float64Array(U_STEPS);
  for (let i = 0; i < U_STEPS; i++) {
    const u = (i / (U_STEPS - 1)) * 8;
    uVals[i] = u;
    xShapes[i] = evalPchip(xShapeSpline, u);
  }

  for (let y = 798; y <= 1580; y += 1.85) {
    const [w, f, p, l, k, b] = evalTorso(y);
    const zCtrl = [
      f,
      0.62 * f + 0.38 * p,
      p,
      0.54 * p + 0.46 * l,
      l,
      0.44 * l + 0.56 * k,
      k,
      0.78 * k + 0.22 * b,
      b,
    ];
    const zSpline = buildPchip(uAxis, zCtrl);

    for (const s of [-1, 1]) {
      const rowPts = [];
      for (let i = 0; i < U_STEPS; i++) {
        const u = uVals[i];
        const a = w * xShapes[i];
        const x = s * a;
        const front = fade((4.4 - u) / 1.15);
        const flank = bell((u - 4.0) / 0.85);

        let z = evalPchip(zSpline, u) + torsoSculptZ(a, y, front);

        const pec = bell((a - 70) / 44) * bell((y - 1265) / 42);
        const pecBottom = bell((y - 1208 + 0.0020 * (a - 66) ** 2) / 8) * fade((128 - a) / 26);
        const sternum = bell(a / 14) * bell((y - 1272) / 50);
        const absTop = bell((a - 30) / 22) * bell((y - 1140) / 24);
        const navel = bell(a / 5.5) * bell((y - 1004) / 7);
        const spineGroove = bell(a / 12) * bell((y - 1150) / 180);

        // Sombra cel-shaded nítida em V projetada pelo maxilar no pescoço (igual Folha 1 & Folha 2!)
        const chinShadowEdgeY = 1485 + a * 0.85;
        const jawCast = fade((y - chinShadowEdgeY) / 4.2) * fade((1565 - y) / 12) * fade((56 - a) / 10);
        // Tendões esternocleidomastóideos (V do pescoço) + clavículas em traço anime limpo
        const scmCenter = 9.5 + (y - 1420) * 0.42;
        const scmInk = bell((a - scmCenter) / 1.55) * fade((y - 1422) / 8) * fade((1504 - y) / 10) * front;
        const clavY = 1418 + 0.09 * a - 6 * bell(a / 14);
        const clavInk = bell((y - clavY) / 1.65) * fade((a - 14) / 8) * fade((102 - a) / 14) * front;
        const trapNeckInk = bell((a - (52 + (1456 - y) * 0.65)) / 1.8) * fade((y - 1428) / 8) * fade((1480 - y) / 8) * front;

        let luz = 3 * s * fade(a / 65) - 18 * flank - 10 * (1 - front);
        luz += front * (
          -18 * pecBottom
          - 14 * sternum
          - 10 * absTop * bell(a / 7)
          - 18 * navel
          - 12 * bell((y - 1170) / 10) * bell((a - 36) / 32)
          + 9 * pec
        );
        luz += (1 - front) * (
          -12 * spineGroove
          - 14 * bell((y - 835) / 16) * fade((95 - a) / 30)
          - 22 * fade((y - 1500) / 14) * fade((52 - a) / 16)
        );

        let col = paintSkin(luz, 0.30 * pecBottom);
        // Sombra cel firme sob o queixo
        col = mixRGB(col, neckShadeCol, sat(jawCast * 0.86 * front));
        // Traços limpos de clavícula e V do pescoço (estilo Ana Integral + Folhas 1 & 2)
        col = mixRGB(col, inkLineCol, sat(scmInk * 0.68 + clavInk * 0.72 + trapNeckInk * 0.38));
        rowPts.push([x, y, z, col[0], col[1], col[2]]);
      }
      resampleRowArc3D(rowPts, 1.95, (px, py, pz, r, g, bCol, pitch) => {
        put(px, py, pz, r, g, bCol, pitch, 'pele');
      });
    }
  }

  // 2. BRAÇOS E PERNAS CONTÍNUOS
  const buildLimb = (evalOut, evalDep, range, isLeg) => {
    const [yStart, yEnd] = range;
    const U_LIMB = isLeg ? 84 : 66;

    for (let y = yStart; y <= yEnd; y += 1.90) {
      const [xIn, xOut] = evalOut(y);
      const [zAxis, dFront, dBack] = evalDep(y);
      const f = zAxis + dFront;
      const b = zAxis + dBack;
      const l = zAxis;
      const zSpline = buildPchip(uAxis, [
        l,
        0.65 * f + 0.35 * l,
        f,
        0.65 * f + 0.35 * l,
        l,
        0.68 * b + 0.32 * l,
        b,
        0.62 * b + 0.38 * l,
        l,
      ]);

      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_LIMB; i++) {
          const u = (i / (U_LIMB - 1)) * 8;
          const q = evalPchip(qSpline, u);
          const a = mix(xIn, xOut, q);
          const x = s * a;
          const front = fade((4.3 - u) / 1.0) * fade(u / 0.85);
          const sideEdge = bell((u - 4.0) / 0.72) + bell(u / 0.75) + bell((u - 8.0) / 0.75);

          let z = evalPchip(zSpline, u);
          let luz = 4 * bell((q - 0.65) / 0.28) * front - 17 * sideEdge - 9 * (1 - front);
          let inkAmt = 0;

          if (isLeg) {
            const knee = bell((y - 486) / 34);
            const patella = bell((q - 0.48) / 0.22) * knee;
            const shin = bell((q - 0.46) / 0.14) * bell((y - 260) / 120);
            const vastus = bell((q - 0.72) / 0.18) * bell((y - 590) / 65);
            const calf = bell((q - 0.56) / 0.26) * bell((y - 275) / 58);
            z += front * (6.5 * patella + 3.2 * shin + 4.5 * vastus);
            z -= (1 - front) * (6.5 * calf + 3.0 * bell((y - 470) / 28));
            luz += front * (
              8 * patella
              - 16 * bell((q - 0.22) / 0.08) * knee
              - 14 * bell((q - 0.80) / 0.08) * knee
              - 14 * bell((y - 460) / 11) * bell((q - 0.48) / 0.22)
              - 10 * bell((q - 0.16) / 0.14) * bell((y - 680) / 90)
            );
            luz -= (1 - front) * (15 * bell((y - 476) / 14) + 10 * bell((q - 0.25) / 0.18) * bell((y - 260) / 70));
            // Traços limpos do joelho (Folha 1)
            inkAmt = front * (
              bell((q - 0.23) / 0.035) * bell((y - 488) / 22) * 0.55 +
              bell((q - 0.78) / 0.035) * bell((y - 486) / 20) * 0.48 +
              bell((y - 462) / 2.2) * bell((q - 0.50) / 0.16) * 0.45
            );
          } else {
            const delt = bell((y - 1348) / 42);
            const biceps = bell((y - 1250) / 48) * bell((q - 0.52) / 0.26);
            const crease = bell((y - 1172) / 12);
            const forearm = bell((y - 1095) / 54) * bell((q - 0.62) / 0.24);
            z += front * (5.2 * delt + 4.8 * biceps + 3.2 * forearm - 3.5 * crease);
            luz += front * (
              7 * delt
              - 18 * bell((y - 1304) / 16) * bell((q - 0.30) / 0.25)
              - 16 * crease * bell((q - 0.44) / 0.22)
              - 12 * bell((q - 0.22) / 0.10) * bell((y - 1100) / 80)
            );
            inkAmt = front * (
              bell((y - 1174) / 2.2) * bell((q - 0.44) / 0.14) * 0.55 +
              bell((q - 0.28) / 0.035) * bell((y - 1300) / 34) * 0.48
            );
          }

          let col = paintSkin(luz, isLeg ? 0.12 : 0.15);
          if (inkAmt > 0.02) col = mixRGB(col, inkLineCol, sat(inkAmt));
          rowPts.push([x, y, z, col[0], col[1], col[2]]);
        }
        const targetLayer = isLeg ? 'pele' : (s < 0 ? 'bracoL' : 'bracoR');
        resampleRowArc3D(rowPts, 1.95, (px, py, pz, r, g, bCol, pitch) => {
          put(px, py, pz, r, g, bCol, pitch, targetLayer);
        });
      }
    }
  };

  buildLimb(evalArmOutline, evalArmDepth, armRange, false);
  buildLimb(evalLegOutline, evalLegDepth, legRange, true);
}
