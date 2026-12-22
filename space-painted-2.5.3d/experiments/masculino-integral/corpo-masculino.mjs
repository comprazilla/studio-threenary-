// Anatomia masculina contínua 360° construída com PCHIP monotônico e superfícies assimétricas frente/costas
// Calibrada pelas medidas capturadas de male_base_sheet1 e male_outfit_sheet2 (sem anéis 2*PI empilhados, sem primitivas)

import {
  bell,
  buildPchip,
  clamp,
  compileTablePchip,
  evalPchip,
  fade,
  mix,
  resampleRowArc3D,
} from './math-pchip.mjs';

export function createBodyMetrics(medidas) {
  // 1. TRONCO, PESCOÇO E QUADRIL CONTÍNUOS (9 curvas longitudinais PCHIP)
  // Colunas: [yMm, meiaLarguraX, zEsterno, zPeitoral, zAxilar, zEscapula, zColuna]
  // Pescoço sobe suavemente até y = 1592 dentro da base craniana/mandíbula (zero buraco entre cabeça e pescoço!)
  const torsoTable = [
    [798,  10,   24,  20,  -2, -24, -26], // Fechamento da virilha
    [814,  86,   54,  48,  -6, -64, -60], // Ponte perineal
    [844,  164,  78,  74,  -8, -96, -88], // Base pélvica
    [888,  166,  86,  80,  -8, -96, -90], // Glúteo médio / bolso
    [944,  154,  90,  84,  -4, -82, -82], // Crista ilíaca / quadril
    [1010, 134,  91,  85,   2, -64, -68], // Linha do umbigo / cós
    [1068, 124,  90,  86,   4, -56, -64], // Cintura atlética
    [1132, 126,  92,  92,   2, -60, -68], // Costelas / serrátil
    [1196, 134,  96, 102,   2, -68, -76], // Borda inferior do peitoral
    [1252, 145, 100, 114,   2, -76, -86], // Pico do peitoral
    [1308, 160,  94, 104,  -2, -82, -92], // Peitoral superior / axila
    [1362, 178,  84,  88,  -6, -82, -92], // Ombro largo masculino
    [1404, 168,  66,  64, -12, -80, -86], // Topo dos ombros / deltoides
    [1432, 114,  44,  40, -16, -74, -80], // Clavícula / trapézio lateral
    [1454,  63,  31,  28, -20, -68, -74], // Base do pescoço / transição nuca suave
    [1476,  51,  27,  24, -22, -63, -67], // Pescoço inferior (perfil exato S1/S2)
    [1498,  50,  34,  30, -20, -60, -64], // Pescoço médio / gogó
    [1518,  49,  38,  34, -18, -58, -62], // Pescoço alto sob a mandíbula
    [1548,  48,  40,  36, -16, -56, -60], // Encaixe interno atrás do queixo e nuca
    [1580,  44,  36,  32, -16, -54, -56], // Núcleo interno dentro do crânio
  ];
  const evalTorso = compileTablePchip(torsoTable);

  const uAxis = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const xShapeSpline = buildPchip(uAxis, [0, 0.28, 0.60, 0.89, 1.0, 0.89, 0.59, 0.28, 0]);
  const qSpline = buildPchip(uAxis, [0, 0.14, 0.52, 0.87, 1.0, 0.87, 0.50, 0.12, 0]);

  // Escultura longitudinal de relevo no tronco (usada pela pele e pelas roupas justas!)
  const torsoSculptZ = (a, y, front) => {
    const pec = bell((a - 68) / 42) * bell((y - 1265) / 42);
    const sternum = bell(a / 14) * bell((y - 1272) / 50);
    const absTop = bell((a - 30) / 22) * bell((y - 1140) / 24);
    const absMid = bell((a - 28) / 22) * bell((y - 1084) / 24);
    const navel = bell(a / 5.5) * bell((y - 1004) / 7);
    const obliques = bell((a - 92) / 24) * bell((y - 1030) / 58);
    const clavicle = bell((y - (1422 - 0.14 * a)) / 9) * bell((a - 62) / 58);
    const trapSlope = bell((a - 74) / 36) * bell((y - 1445) / 22);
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
        + 4.2 * clavicle
        + 3.2 * adamsApple
      ) +
      (1 - front) * (
        11.0 * glute
        - 5.0 * spineGroove
        + 3.5 * trapSlope
      )
    );
  };

  // 2. BRAÇOS (y = 954..1428): borda da captura + transição ao punho centralizado em ±265 mm
  const armTopBridge = [
    [1428, 128, 174],
    [1404, 146, 198],
    [1382, 152, 210],
  ];
  const capturedArm = medidas.armOutline.filter(r => r[0] <= 1372 && r[0] >= 972);
  const armOutlineTable = [
    [952, 237, 293],
    ...capturedArm,
    ...armTopBridge,
  ].sort((a, b) => a[0] - b[0]);

  const armDepthTable = [
    [952,   14,  24, -18], // punho (casa com maos-masculinas wristL/R z=14)
    [1015,  12,  28, -22], // antebraço distal
    [1095,   8,  36, -28], // antebraço médio
    [1172,  -6,  35, -34], // cotovelo
    [1228, -10,  38, -38], // bíceps/tríceps distal
    [1295, -12,  44, -44], // pico bíceps/tríceps
    [1365, -10,  52, -54], // deltoide médio
    [1404,  -8,  52, -58], // topo do deltoide
    [1428,  -6,  34, -42], // ponte com trapézio
  ];

  // 3. PERNAS (y = 82..872): ignora contaminação da borda do chinelo (<132 mm) -> tornozelo limpo em ±123 mm!
  const capturedLeg = medidas.legOutline.filter(r => r[0] <= 845 && r[0] >= 134);
  const legOutlineTable = [
    [82,  95, 151], // encaixe limpo dentro do pé (cx = 123, r = 28)
    [108, 94, 153], // tornozelo
    ...capturedLeg,
    [852,  8, 168],
    [872, 16, 172],
  ].sort((a, b) => a[0] - b[0]);

  const legDepthTable = [
    [82,   -18,  33, -35], // encaixe pé (casa com FOOT_SWEEP y=82..108, z=-50..+16)
    [120,  -18,  33, -36], // tornozelo
    [175,  -19,  33, -40], // canela baixa / Aquiles
    [275,  -16,  39, -56], // pico da panturrilha
    [355,  -10,  42, -58], // panturrilha alta
    [435,   -2,  42, -48], // joelho inferior
    [486,    4,  48, -42], // patela / joelho
    [560,    4,  58, -54], // quadríceps baixo
    [665,    0,  68, -68], // meio da coxa
    [770,   -4,  76, -80], // raiz da coxa
    [844,   -6,  78, -90], // transição quadril
    [872,   -8,  72, -88],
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

export function buildMaleBody(put, medidas, metrics = createBodyMetrics(medidas)) {
  const pal = medidas.palette;
  const skinBase = pal.skinBase;

  const paintSkin = (luz, warm = 0) => {
    const r = skinBase[0] + luz + warm * 6;
    const g = skinBase[1] + luz * 0.92 - warm * 8;
    const b = skinBase[2] + luz * 0.84 - warm * 10;
    return [clamp(r, 95, 255), clamp(g, 72, 245), clamp(b, 58, 228)];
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

  // =========================================================================
  // 1. TRONCO, PESCOÇO E QUADRIL CONTÍNUOS (y = 798..1594)
  // =========================================================================
  const U_STEPS = 172;
  const uVals = new Float64Array(U_STEPS);
  const xShapes = new Float64Array(U_STEPS);
  for (let i = 0; i < U_STEPS; i++) {
    const u = (i / (U_STEPS - 1)) * 8;
    uVals[i] = u;
    xShapes[i] = evalPchip(xShapeSpline, u);
  }

  for (let y = 798; y <= 1580; y += 2.2) {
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

        const pec = bell((a - 68) / 42) * bell((y - 1265) / 42);
        const pecBottom = bell((y - 1208 + 0.0022 * (a - 65) ** 2) / 9) * fade((125 - a) / 28);
        const sternum = bell(a / 14) * bell((y - 1272) / 50);
        const absTop = bell((a - 30) / 22) * bell((y - 1140) / 24);
        const navel = bell(a / 5.5) * bell((y - 1004) / 7);
        const spineGroove = bell(a / 12) * bell((y - 1150) / 180);

        // Sombra cel-shaded em V projetada pelo maxilar no pescoço (assinatura forte das 2 folhas!)
        const chinShadowEdgeY = 1484 + a * 0.82;
        const jawCast = fade((y - chinShadowEdgeY) / 6.5) * fade((1570 - y) / 14) * fade((58 - a) / 12);
        // Tendões esternocleidomastoideos (SCM) descendo em V até a fúrcula esternal (y=1424)
        const scmCenter = 12 + (y - 1424) * 0.42;
        const scmLine = bell((a - scmCenter) / 2.2) * fade((y - 1426) / 10) * fade((1512 - y) / 12);
        const clavLine = bell((y - (1422 - 0.06 * a)) / 2.4) * fade((a - 18) / 10) * fade((98 - a) / 16);

        let luz = 3 * s * fade(a / 65) - 18 * flank - 10 * (1 - front);
        luz += front * (
          -19 * pecBottom
          - 14 * sternum
          - 22 * clavLine
          - 20 * scmLine
          - 30 * jawCast
          - 10 * absTop * bell(a / 7)
          - 18 * navel
          - 12 * bell((y - 1170) / 10) * bell((a - 36) / 32)
          + 9 * pec
        );
        luz += (1 - front) * (
          -12 * spineGroove
          - 14 * bell((y - 835) / 16) * fade((95 - a) / 30)
          - 22 * fade((y - 1500) / 14) * fade((52 - a) / 16) // sombra da nuca sob o occipital
        );

        const warm = 0.35 * pecBottom + 0.55 * jawCast + 0.45 * scmLine;
        const [r, g, bCol] = paintSkin(luz, warm);
        rowPts.push([x, y, z, r, g, bCol]);
      }
      resampleRowArc3D(rowPts, 2.35, (px, py, pz, r, g, bCol, pitch) => {
        put(px, py, pz, r, g, bCol, pitch, 'pele');
      });
    }
  }

  // =========================================================================
  // 2. BRAÇOS E PERNAS CONTÍNUOS
  // =========================================================================
  const buildLimb = (evalOut, evalDep, range, isLeg) => {
    const [yStart, yEnd] = range;
    const U_LIMB = isLeg ? 74 : 58;

    for (let y = yStart; y <= yEnd; y += 2.25) {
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
          }

          const [r, g, bCol] = paintSkin(luz, isLeg ? 0.12 : 0.15);
          rowPts.push([x, y, z, r, g, bCol]);
        }
        const targetLayer = isLeg ? 'pele' : (s < 0 ? 'bracoL' : 'bracoR');
        resampleRowArc3D(rowPts, 2.35, (px, py, pz, r, g, bCol, pitch) => {
          put(px, py, pz, r, g, bCol, pitch, targetLayer);
        });
      }
    }
  };

  buildLimb(evalArmOutline, evalArmDepth, armRange, false);
  buildLimb(evalLegOutline, evalLegDepth, legRange, true);
}
