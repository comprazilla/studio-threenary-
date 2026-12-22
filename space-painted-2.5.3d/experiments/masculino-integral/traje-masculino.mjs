// Roupas e cabelo 3D das duas folhas (Folha 1: Regata + Bermuda | Folha 2: Cabelo + Camiseta + Blazer + Cinto + Chino + Tênis)
// Toda roupa nasce diretamente por offset positivo sobre a superfície anatômica exata (`createBodyMetrics`),
// tornando interpenetração de pele matematicamente impossível, sem anéis 2*PI empilhados nem primitivas Three.js.

import {
  bell,
  buildPchip,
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
import { createBodyMetrics } from './corpo-masculino.mjs';
import { HEAD_TABLE } from './cabeca-masculina.mjs';

export function buildMaleWardrobeAndHair(put, medidas, metrics = createBodyMetrics(medidas)) {
  const pal = medidas.palette;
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
  } = metrics;

  const evalTorsoZ = (y, u, front, a) => {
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
    return { w, zBase: evalPchip(zSpline, u) + torsoSculptZ(a, y, front) };
  };

  // Helper de superfície para calça/bermuda/manga baseada diretamente na curva exata do membro!
  const emitConformalGarment = ({
    yStart,
    yEnd,
    yStep = 2.2,
    uSteps = 70,
    evalOut,
    evalDep,
    padXIn = 7,
    padXOut = 9,
    padZF = 9,
    padZB = 9,
    waistMergeY = null, // para calça/bermuda: acima de waistMergeY fecha até X=0 sobre evalTorso
    layer,
    layerFn = null,
    colorFn,
  }) => {
    for (let y = yStart; y <= yEnd; y += yStep) {
      const [lIn, lOut] = evalOut(y);
      const [zAx, dF, dB] = evalDep(y);
      const f = zAx + dF + padZF;
      const b = zAx + dB - padZB;
      const l = zAx;
      const zLimbSpline = buildPchip(uAxis, [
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

      const tWaist = waistMergeY != null ? smooth(842, 888, y) : 0;
      const inPelvis = waistMergeY != null && y >= 792;
      const [tw, tf, tp, tl, tk, tb] = inPelvis ? evalTorso(y) : [0, 0, 0, 0, 0, 0];
      const zTorsoSpline = inPelvis
        ? buildPchip(uAxis, [tf, 0.62 * tf + 0.38 * tp, tp, 0.54 * tp + 0.46 * tl, tl, 0.44 * tl + 0.56 * tk, tk, 0.78 * tk + 0.22 * tb, tb])
        : null;
      const seamClose = waistMergeY != null ? smooth(790, 842, y) : 0;

      for (const s of [-1, 1]) {
        const targetLayer = layerFn ? layerFn(s) : layer;
        const rowPts = [];
        for (let i = 0; i < uSteps; i++) {
          const u = (i / (uSteps - 1)) * 8;
          const q = evalPchip(qSpline, u);
          const front = fade((4.3 - u) / 1.0) * fade(u / 0.85);
          const flank = bell((u - 4.0) / 0.72);

          // Fecha apenas a costura interna até X=0 suavemente (790->842) mantendo a borda lateral intacta!
          const curIn = mix(lIn - padXIn, 0, seamClose);
          const limbA = mix(curIn, lOut + padXOut, q);
          const limbZ = evalPchip(zLimbSpline, u);

          let a = limbA;
          let z = limbZ;
          if (inPelvis && zTorsoSpline) {
            const xNorm = evalPchip(xShapeSpline, u);
            const tA = (tw + padXOut) * xNorm;
            const tFront = fade((4.4 - u) / 1.15);
            const aClamp = Math.min(tw, a);
            const skinGluteZ = evalPchip(zTorsoSpline, u) + torsoSculptZ(aClamp, y, tFront);
            const tZ = skinGluteZ + (tFront > 0.5 ? (padZF + 3.0) : -(padZB + 3.5));
            a = mix(limbA, tA, tWaist);
            const zBlend = mix(limbZ, tZ, smooth(792, 855, y));
            if (y > 855) {
              z = tZ;
            } else if (u < 4) {
              z = Math.max(zBlend, tZ);
            } else {
              z = Math.min(zBlend, tZ, skinGluteZ - padZB - 2.0);
            }
          }

          const out = colorFn({ s, x: s * a, a, y, u, q, front, flank, z });
          if (!out) continue;
          rowPts.push([s * a, y, out.z, out.c[0], out.c[1], out.c[2]]);
        }
        if (rowPts.length >= 2) {
          resampleRowArc3D(rowPts, 2.25, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, targetLayer));
        }
      }
    }
  };

  // =========================================================================
  // 1. FOLHA 1 — REGATA BRANCA + BERMUDA MOLETOM CINZA (ZERO CLIPPING)
  // =========================================================================
  // 1A. Regata branca (y = 1002..1444) seguindo exatamente evalTorso + 5..7 mm
  {
    const U_STEPS = 152;
    for (let y = 1002; y <= 1444; y += 2.15) {
      const [w, f, p, l, k, b] = evalTorso(y);
      const zSpline = buildPchip(uAxis, [f, 0.62 * f + 0.38 * p, p, 0.54 * p + 0.46 * l, l, 0.44 * l + 0.56 * k, k, 0.78 * k + 0.22 * b, b]);

      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_STEPS; i++) {
          const u = (i / (U_STEPS - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const a = w * xNorm;
          const front = fade((4.4 - u) / 1.15);
          const flank = bell((u - 4.0) / 0.85);

          // Recorte anatômico contínuo em U na frente (y=1322) e costas (y=1368) + cavas arredondadas até os ombros
          const neckBottom = front * 1322 + (1 - front) * 1368;
          const innerEdge = y <= neckBottom
            ? -1
            : mix(0, 68, Math.pow(sat((y - neckBottom) / (1444 - neckBottom)), 0.55));
          const outerEdge = y <= 1272
            ? w + 10
            : mix(w + 6, 108, Math.pow(sat((y - 1272) / (1444 - 1272)), 0.65));

          if (a < innerEdge || a > outerEdge) {
            if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.2, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'regata'));
            rowPts.length = 0;
            continue;
          }

          const zSkin = evalPchip(zSpline, u) + torsoSculptZ(a, y, front);
          const ribFold = 2.2 * bell((y - 1044 - 0.08 * a) / 6.5) - 1.6 * bell((y - 1064 + 0.06 * a) / 5.0)
            + 1.8 * bell((y - 1212) / 5.5) * fade((85 - a) / 30);
          const radialPad = 5.4 + 1.4 * bell((y - 1012) / 5) + ribFold * 0.45;
          const ax = s * (a + radialPad * Math.pow(xNorm, 1.15));
          const az = zSkin + (front * 2 - 1) * radialPad * 0.96;

          const borderDist = Math.min(
            innerEdge >= 0 ? Math.abs(a - innerEdge) : Math.abs(y - neckBottom),
            y > 1272 ? Math.abs(outerEdge - a) : 99,
            Math.abs(y - 1005)
          );
          const edgeTrim = bell(borderDist / 2.2);
          const pec = bell((a - 68) / 42) * bell((y - 1265) / 42);
          const lum = -16 * flank - 10 * (1 - front) + 8 * pec + 3 * ribFold
            - 16 * bell((y - 1208) / 7) * fade((105 - a) / 30)
            - 14 * bell((y - 1046) / 6);
          let col = mixRGB(pal.tankBase, pal.tankShade, sat(-lum / 26));
          col = mixRGB(col, [168, 174, 184], sat(edgeTrim * 0.65));
          rowPts.push([ax, y, az, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.2, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'regata'));
      }
    }
  }

  // 1B. Bermuda moletom cinza (y = 572..1018) sobre superfície exata de perna + pelve
  emitConformalGarment({
    yStart: 572,
    yEnd: 1018,
    yStep: 2.2,
    uSteps: 72,
    evalOut: y => (y <= 855 ? evalLegOutline(y) : [8, 168]),
    evalDep: y => (y <= 855 ? evalLegDepth(y) : [-8, 74, -90]),
    padXIn: 9.5,
    padXOut: 11.5,
    padZF: 10.5,
    padZB: 12.5,
    waistMergeY: 830,
    layer: 'bermuda',
    colorFn: ({ x, a, y, front, flank, z }) => {
      const crease = 3.2 * bell((y - (818 + 0.14 * a)) / 7) * front
        - 2.6 * bell((y - (784 - 0.12 * a)) / 6) * front
        + 2.2 * bell((y - (840 + 0.08 * a)) / 6) * front;
      const pocket = bell((a - (116 + 0.22 * (1000 - y))) / 3.2) * fade((y - 865) / 15) * fade((982 - y) / 12) * front;
      const waistband = fade((y - 982) / 6);
      const hem = bell((y - 578) / 3.5);
      const zOut = z + (front * 2 - 1) * (crease + 1.8 * waistband + 1.5 * hem);

      let col = mixRGB(pal.shortsBase, pal.shortsShade, sat(0.18 + 0.22 * flank + 0.34 * (1 - front) - 0.09 * crease + 0.24 * waistband));
      col = mixRGB(col, [84, 88, 94], sat(pocket * 0.8 + hem * 0.55));
      const waistGroove = bell((y - 984) / 2.2) + bell((y - 1002) / 2.0) * 0.4;
      col = mixRGB(col, [78, 82, 88], sat(waistGroove * 0.65));
      const heather = ((Math.sin(x * 0.8 + y * 1.1) + Math.cos(y * 0.7 - x * 0.9)) * 0.5) * 6;
      return { z: zOut, c: [col[0] + heather, col[1] + heather, col[2] + heather] };
    },
  });

  // Fechamento perineal da bermuda (entre as coxas y = 786..850)
  for (let y = 786; y <= 846; y += 2.2) {
    const spanX = mix(10, 42, smooth(786, 846, y));
    for (let u = -1; u <= 1.001; u += 0.1) {
      const x = u * spanX;
      const z = mix(-56, 52, 0.5 + 0.5 * Math.sin(u * Math.PI * 0.5));
      const col = mixRGB(pal.shortsBase, pal.shortsShade, 0.42);
      put(x, y, z, col[0], col[1], col[2], 2.3, 'bermuda');
    }
  }

  // =========================================================================
  // 2. FOLHA 2 — CABELO MASCULINO ASSIMÉTRICO REPICADO (FIEL A s2_front E s2_side)
  // =========================================================================
  {
    const hairDark = [34, 26, 21];
    const hairBase = [64, 50, 41];
    const hairHi = [108, 88, 74];

    const paintHair = (tRoot, ridge, edge, hiBoost = 0) => {
      // Cel-shading limpo de cabelo anime (menos aspecto "tubular", volume unificado e brilho sutil na coroa)
      let c = mixRGB(hairDark, hairBase, 0.50 + 0.50 * ridge);
      const specBand = (bell((tRoot - 0.30) / 0.14) * 0.55 + hiBoost) * (0.45 + 0.55 * ridge);
      c = mixRGB(c, hairHi, sat(specBand * 0.62));
      c = mixRGB(c, hairDark, sat(edge * 0.62));
      return c;
    };

    // 1) Calota craniana contínua PCHIP (y = 1568..1758 -> 0 mm, base da nuca oculta pelas mechas afuniladas!)
    // [yMm, meiaLarguraX, zFrente, zCanto, zLateral, zNuca]
    const HAIR_DOME_TABLE = [
      [1568, 56.0,  22.0,  16.0, -28.0,  -69.0], // Base atrás da orelha/nuca (mechas continuam até y=1538)
      [1592, 68.0,  34.0,  26.0, -24.0,  -81.0], // Nuca média
      [1618, 78.0,  48.0,  38.0, -18.0,  -93.0], // Contorno logo atrás do topo da orelha
      [1642, 87.5,  68.0,  58.0, -14.0, -101.5], // Acima da orelha (deixa a orelha limpa!)
      [1672, 95.5, 100.0,  87.0, -12.0, -106.5], // Volume lateral temporal fiel a s2_front.png
      [1700, 94.0,  98.0,  84.0, -12.0, -103.5], // Coroa lateral volumosa
      [1726, 81.5,  83.0,  71.0, -11.0,  -90.5], // Topo alto arredondado
      [1744, 55.5,  57.0,  47.0,  -8.0,  -64.5], // Fechamento suave da coroa
      [1754, 26.5,  26.5,  21.5,  -4.0,  -30.5], // Cúpula superior
      [1758,  2.0,   2.0,   1.0,   0.0,   -2.0], // Ápice fechado limpo
    ];
    const evalHairDome = compileTablePchip(HAIR_DOME_TABLE);
    const skullWShape = buildPchip(uAxis, [0, 0.30, 0.64, 0.91, 1.0, 0.91, 0.64, 0.31, 0]);

    for (let y = 1568; y <= 1758; y += 1.6) {
      const [hw, zF, zC, zT, zB] = evalHairDome(y);
      const zSpline = buildPchip(uAxis, [
        zF, 0.84 * zF + 0.16 * zC, zC, 0.54 * zC + 0.46 * zT, zT,
        0.46 * zT + 0.54 * zB, 0.20 * zT + 0.80 * zB, 0.04 * zT + 0.96 * zB, zB,
      ]);
      // Curva orgânica contornando acima da orelha até descer atrás dela — sem corte horizontal reto!
      const uStart = y >= 1676 ? 0.0 : mix(5.0, 0.0, smooth(1624, 1676, y));
      const nCols = 78;

      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < nCols; i++) {
          const tU = i / (nCols - 1);
          const u = mix(uStart, 8, tU);
          const xNorm = evalPchip(skullWShape, u);
          const a = hw * xNorm;
          const z = evalPchip(zSpline, u);
          const strand = 0.58 + 0.42 * Math.cos(u * 6.2 + (y - 1660) * 0.030 * s);
          const crownArc = bell((y - 1716) / 20) * fade((3.8 - Math.abs(u - 2.6)) / 2.6) * 0.68;
          const c = paintHair((1758 - y) / 195, strand, 0.0, crownArc);
          rowPts.push([s * a, y, z, c[0], c[1], c[2]]);
        }
        resampleRowArc3D(rowPts, 1.6, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'cabelo'));
      }
    }

    // Construtor de mechas 3D orgânicas integradas à calota (sem pontas flutuantes!)
    const emitHairLock = (keys, widthScale = 1.0, stepArc = 1.38, ridgeDepth = 0.28) => {
      const dist = [0];
      for (let i = 1; i < keys.length; i++) {
        dist.push(dist[i - 1] + Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][1] - keys[i - 1][1], keys[i][2] - keys[i - 1][2]));
      }
      const total = dist[dist.length - 1];
      const evalKey = compileTablePchip(keys.map((k, idx) => [dist[idx], ...k]));
      const nSteps = Math.max(14, Math.ceil(total / stepArc));

      for (let i = 0; i <= nSteps; i++) {
        const t = i / nSteps;
        const [cx, cy, cz, w0, tiltZ, normOutX = 0, normOutZ = 1] = evalKey(t * total);
        const w = Math.max(0.35, w0 * widthScale);
        const nLen = Math.hypot(normOutX, normOutZ) || 1;
        const nx = normOutX / nLen;
        const nz = normOutZ / nLen;
        const tx = nz;
        const tz = -nx;
        const rowPts = [];
        const cols = Math.max(9, Math.round(w * 1.8));
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const v = (cIdx / (cols - 1)) * 2 - 1;
          const ridge = 1 - v * v;
          const edge = fade((Math.abs(v) - 0.76) / 0.24);
          // Raiz (t < 0.22) entra suavemente na calota para eliminar manchas/degraus de emenda!
          const rootSink = smooth(0.0, 0.22, t);
          const bulge = ridge * Math.min(6.8, w * ridgeDepth) * (0.35 + 0.65 * rootSink);
          const lx = cx + v * w * tx + nx * bulge;
          const lz = cz + v * w * tz + nz * bulge + v * tiltZ;
          const col = paintHair(t, ridge, edge * rootSink);
          rowPts.push([lx, cy, lz, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.25, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'cabelo'));
      }
    };

    // 2) FRANJA ASSIMÉTRICA EM CAMADAS (exata de s2_front.png & s2_side.png!)
    const asymmetricBangs = [
      // Mecha central longa apontando entre as sobrancelhas (assinatura principal de s2_front.png!)
      [
        [ 20, 1736,  54, 11.0,  0.0,  0.14, 0.99],
        [ 14, 1702,  95, 13.5,  0.8,  0.08, 0.99],
        [  4, 1664, 103, 11.0,  1.0,  0.00, 1.00],
        [ -7, 1626,  97,  1.0,  0.4, -0.05, 0.99],
      ],
      // Mecha esquerda interna sobre a sobrancelha esquerda
      [
        [ 12, 1738,  48, 11.0,  0.0,  0.04, 0.99],
        [ -5, 1704,  93, 13.5,  1.0, -0.10, 0.99],
        [-22, 1666, 100, 10.5,  1.0, -0.22, 0.97],
        [-29, 1633,  94,  1.0,  0.4, -0.28, 0.96],
      ],
      // Mecha esquerda média
      [
        [ -2, 1738,  44, 11.5,  0.0, -0.12, 0.99],
        [-26, 1704,  88, 14.0,  0.8, -0.32, 0.94],
        [-45, 1666,  90, 11.0,  0.8, -0.46, 0.88],
        [-49, 1637,  84,  1.1,  0.3, -0.50, 0.86],
      ],
      // Mecha esquerda externa sobre o canto externo da sobrancelha esquerda
      [
        [-18, 1736,  34, 11.5,  0.0, -0.30, 0.95],
        [-48, 1700,  76, 13.5,  0.4, -0.54, 0.84],
        [-64, 1664,  75, 10.5,  0.4, -0.68, 0.73],
        [-65, 1634,  68,  1.2,  0.2, -0.72, 0.69],
      ],
      // Mecha temporal esquerda descendo suavemente até a costeleta
      [
        [-34, 1732,  22, 12.5,  0.0, -0.52, 0.85],
        [-71, 1692,  54, 15.0,  0.0, -0.78, 0.62],
        [-81, 1652,  46, 11.0,  0.0, -0.88, 0.48],
        [-75, 1618,  36,  1.4,  0.0, -0.90, 0.42],
      ],
      // Mecha direita interna (deixa o pequeno V triangular de testa visível em x ≈ +20..+36 mm!)
      [
        [ 24, 1736,  52, 10.0,  0.0,  0.20, 0.98],
        [ 27, 1704,  92, 11.5, -0.8,  0.26, 0.96],
        [ 20, 1670, 101,  8.5, -0.8,  0.18, 0.98],
        [ 12, 1639,  97,  1.0, -0.3,  0.12, 0.99],
      ],
      // Mecha direita sobre a sobrancelha direita
      [
        [ 28, 1736,  44, 11.0,  0.0,  0.34, 0.94],
        [ 48, 1700,  83, 13.0, -0.8,  0.48, 0.87],
        [ 50, 1664,  87, 10.0, -0.8,  0.52, 0.85],
        [ 44, 1636,  85,  1.1, -0.3,  0.48, 0.87],
      ],
      // Mecha direita externa sobre o canto externo da sobrancelha direita
      [
        [ 36, 1732,  32, 11.5,  0.0,  0.48, 0.87],
        [ 64, 1694,  68, 13.5, -0.5,  0.68, 0.73],
        [ 69, 1660,  66, 10.0, -0.4,  0.76, 0.65],
        [ 65, 1634,  62,  1.2, -0.2,  0.76, 0.65],
      ],
      // Mecha temporal direita emoldurando a lateral da testa
      [
        [ 42, 1728,  20, 12.5,  0.0,  0.60, 0.80],
        [ 75, 1690,  48, 14.5,  0.0,  0.84, 0.54],
        [ 83, 1650,  42, 10.5,  0.0,  0.90, 0.44],
        [ 75, 1618,  34,  1.4,  0.0,  0.90, 0.42],
      ],
      // Camada superior suave acompanhando a curvatura da calota (sem sombra dura no meio da testa!)
      [
        [ 22, 1738,  44, 13.0,  0.0,  0.08, 0.99],
        [ -4, 1712,  89, 14.5,  0.6, -0.06, 0.99],
        [-38, 1682,  92, 11.0,  0.6, -0.38, 0.92],
        [-60, 1656,  81,  1.5,  0.0, -0.58, 0.81],
      ],
      [
        [ 26, 1738,  40, 12.5,  0.0,  0.24, 0.97],
        [ 54, 1712,  78, 13.5, -0.5,  0.52, 0.85],
        [ 78, 1676,  66, 10.5, -0.3,  0.76, 0.65],
        [ 86, 1648,  48,  1.5,  0.0,  0.86, 0.50],
      ],
    ];
    for (const lock of asymmetricBangs) emitHairLock(lock, 1.0, 1.38, 0.26);

    // 3) COSTELETAS NÍTIDAS + CONTORNO ORGÂNICO AO REDOR DA ORELHA (elimina corte reto acima da orelha!)
    for (const s of [-1, 1]) {
      // Costeleta afiada exatamente à frente da orelha (z = +10..+24, y = 1598)
      emitHairLock([
        [s * 74, 1680,  26, 10.5, 0, s * 0.96, 0.28],
        [s * 79, 1638,  18,  9.0, 0, s * 0.98, 0.20],
        [s * 73, 1598,  12,  1.4, 0, s * 0.98, 0.18],
      ], 1.0, 1.35, 0.25);

      // Mecha fina de transição entre a costeleta e o topo frontal da orelha (s2_side.png!)
      emitHairLock([
        [s * 78, 1676,  10, 11.5, 0, s * 0.98, 0.12],
        [s * 83, 1646,   4,  9.0, 0, s * 0.99, 0.06],
        [s * 78, 1624,   2,  1.6, 0, s * 0.99, 0.04],
      ], 1.0, 1.35, 0.24);

      // Camada lateral sobre o topo da orelha (arredonda o arco acima da orelha sem linha horizontal dura!)
      const sideTufts = [
        [
          [s * 48, 1732,   4, 15.0, 0, s * 0.86,  0.30],
          [s * 88, 1694,  14, 16.0, 0, s * 0.96,  0.16],
          [s * 97, 1660,   4, 10.5, 0, s * 0.99,  0.06],
          [s * 86, 1632,  -6,  2.0, 0, s * 0.99, -0.05],
        ],
        [
          [s * 50, 1728, -22, 15.0, 0, s * 0.88, -0.25],
          [s * 90, 1688, -24, 16.0, 0, s * 0.97, -0.20],
          [s * 96, 1654, -26, 11.5, 0, s * 0.98, -0.22],
          [s * 84, 1626, -30,  2.2, 0, s * 0.95, -0.30],
        ],
        // Mecha contornando imediatamente atrás da orelha (selamento contínuo até a nuca!)
        [
          [s * 44, 1722, -46, 16.0, 0, s * 0.74, -0.66],
          [s * 82, 1670, -54, 17.5, 0, s * 0.84, -0.54],
          [s * 80, 1618, -52, 14.0, 0, s * 0.86, -0.50],
          [s * 64, 1564, -44,  2.2, 0, s * 0.84, -0.54],
        ],
      ];
      for (const tuft of sideTufts) emitHairLock(tuft, 1.0, 1.42, 0.26);

      // Pontinhas laterais sutis integradas à silhueta de s2_front.png (raízes dentro da calota!)
      emitHairLock([
        [s * 70, 1708,   4, 11.0, 0, s * 0.96, 0.14],
        [s * 94, 1692,   0,  8.0, 0, s * 0.98, 0.08],
        [s * 107, 1672, -6,  1.5, 0, s * 0.99, 0.02],
      ], 1.0, 1.4, 0.25);
      emitHairLock([
        [s * 56, 1728, -14, 10.5, 0, s * 0.88, -0.16],
        [s * 86, 1716, -20,  7.6, 0, s * 0.94, -0.20],
        [s * 102, 1704, -24, 1.5, 0, s * 0.96, -0.22],
      ], 1.0, 1.4, 0.25);
    }

    // 4) PONTAS INTEGRADAS NA SILHUETA DO TOPO/PERFIL (zero recorte atravessando o meio da calota!)
    const crownTufts = [
      // Pequeno topete suave superior (s2_front.png topo)
      [
        [ 16, 1730,  -8, 14.0, 0,  0.12,  0.22],
        [ 15, 1752,  -2,  9.5, 0,  0.08,  0.30],
        [  5, 1765,   6,  1.8, 0,  0.00,  0.40],
      ],
      // Tufo traseiro-superior integrado à curva occipital (s2_side.png)
      [
        [  0, 1732, -40, 15.0, 0,  0.00, -0.92],
        [  0, 1738, -76, 10.5, 0,  0.00, -0.98],
        [  0, 1732, -97,  1.8, 0,  0.00, -0.99],
      ],
    ];
    for (const tuft of crownTufts) emitHairLock(tuft, 1.0, 1.4, 0.26);

    // 5) CAMADAS TRASEIRAS & NUCA AFUNILADA EM V (9 mechas sobrepostas com caimento repicado até y=1538!)
    for (const cx of [-62, -48, -34, -18, 0, 18, 34, 48, 62]) {
      const ang = cx / 72;
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);
      const zMid = -100 + Math.abs(cx) * 0.34;
      const zBot = -65 + Math.abs(cx) * 0.24;
      // Caimento repicado natural em V suave (nuca central y=1538, laterais subindo para y=1568 atrás da orelha)
      const yBot = 1538 + Math.abs(cx) * 0.44 + (Math.abs(cx) % 2 === 0 ? 0 : 4);
      emitHairLock([
        [cx * 0.42, 1730, -52 + Math.abs(cx) * 0.22, 16.5, 0, nx, nz],
        [cx * 0.94, 1666, zMid,                      18.0, 0, nx, nz],
        [cx * 0.84, 1600, zMid * 0.84,               14.5, 0, nx, nz],
        [cx * 0.70, yBot, zBot,                       2.2, 0, nx, nz],
      ], 1.0, 1.42, 0.26);
    }
  }

  // 2B. Camiseta branca ajustada + punhos visíveis em ±265 mm
  {
    const U_STEPS = 128;
    for (let y = 995; y <= 1434; y += 2.25) {
      const [w, f, p, l, k, b] = evalTorso(y);
      const zSpline = buildPchip(uAxis, [f, 0.62 * f + 0.38 * p, p, 0.54 * p + 0.46 * l, l, 0.44 * l + 0.56 * k, k, 0.78 * k + 0.22 * b, b]);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_STEPS; i++) {
          const u = (i / (U_STEPS - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const a = w * xNorm;
          const front = fade((4.4 - u) / 1.15);
          const collarCut = front * (1396 + 0.012 * a * a) + (1 - front) * (1422 + 0.008 * a * a);
          if (y > collarCut || a > 154) {
            if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.3, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
            rowPts.length = 0;
            continue;
          }
          const zSkin = evalPchip(zSpline, u) + torsoSculptZ(a, y, front);
          const teeFold = 2.4 * bell((y - 1188 + 0.05 * a) / 6) * fade((75 - a) / 28)
            + 2.0 * bell((y - 1068 - 0.1 * a) / 5.5) * fade((80 - a) / 30);
          const pad = 5.4 + teeFold * 0.5;
          const x = s * (a + pad * Math.pow(xNorm, 1.15));
          const az = zSkin + (front * 2 - 1) * pad * 0.96;
          const rib = bell((y - collarCut) / 3.5);
          const col = mixRGB(pal.teeBase, [202, 208, 218], sat((0.28 * (1 - front)) - 0.1 * teeFold + 0.45 * rib));
          rowPts.push([x, y, az, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.3, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
      }
    }
    // Punhos brancos aparecendo sob a manga do blazer (Folha 2: y = 958..988 em ±265 mm!)
    for (let y = 958; y <= 988; y += 2.1) {
      const [xIn, xOut] = evalArmOutline(y);
      const [zAx, dF, dB] = evalArmDepth(y);
      const f = zAx + dF + 4.0;
      const b = zAx + dB - 4.0;
      const zSpline = buildPchip(uAxis, [zAx, 0.65 * f + 0.35 * zAx, f, 0.65 * f + 0.35 * zAx, zAx, 0.68 * b + 0.32 * zAx, b, 0.62 * b + 0.38 * zAx, zAx]);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < 40; i++) {
          const u = (i / 39) * 8;
          const q = evalPchip(qSpline, u);
          const a = mix(xIn - 4.0, xOut + 4.0, q);
          const z = evalPchip(zSpline, u);
          const c = mixRGB(pal.teeBase, [198, 204, 214], 0.25 * fade((u - 3) / 2));
          rowPts.push([s * a, y, z, c[0], c[1], c[2]]);
        }
        resampleRowArc3D(rowPts, 2.0, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
      }
    }
  }

  // 2C. Calça Chino Cáqui (y = 102..1038) — envoltório exato de perna + quadril sem nenhum poke-through!
  emitConformalGarment({
    yStart: 102,
    yEnd: 1038,
    yStep: 2.2,
    uSteps: 72,
    evalOut: y => (y <= 855 ? evalLegOutline(y) : [8, 168]),
    evalDep: y => (y <= 855 ? evalLegDepth(y) : [-8, 74, -90]),
    padXIn: 8.5,
    padXOut: 10.5,
    padZF: 10.5,
    padZB: 12.5,
    waistMergeY: 830,
    layer: 'chino',
    colorFn: ({ s, a, y, front, flank, z }) => {
      const folds = 3.2 * bell((y - 492 + 0.16 * a) / 8)
        - 2.6 * bell((y - 468 - 0.14 * a) / 7)
        + 2.8 * bell((y - 148 + 0.12 * a) / 7)
        + 2.4 * bell((y - 824 + 0.14 * a) / 7) * front;
      const kneeClear = 5.5 * bell((y - 486) / 28) * front;
      const pocket = bell((a - (112 + 0.24 * (1020 - y))) / 2.8) * fade((y - 900) / 15) * fade((1015 - y) / 10) * front;
      const fly = bell((a - 11) / 2.2) * fade((y - 855) / 18) * fade((1025 - y) / 10) * front * (s > 0 ? 1 : 0);
      const backPocket = bell((y - 946) / 3.0) * fade((92 - Math.abs(a - 74)) / 10) * (1 - front);
      const cuff = bell((y - 110) / 3.5);
      const zOut = z + (front * 2 - 1) * (folds + kneeClear + 1.5 * cuff);

      let col = mixRGB(pal.chinoBase, pal.chinoShade, sat(0.16 + 0.24 * flank + 0.28 * (1 - front) - 0.08 * folds));
      col = mixRGB(col, [118, 98, 74], sat(pocket * 0.75 + fly * 0.75 + backPocket * 0.72 + cuff * 0.55));
      return { z: zOut, c: col };
    },
  });

  // Fechamento perineal da calça chino (y = 786..850)
  for (let y = 786; y <= 846; y += 2.2) {
    const spanX = mix(10, 42, smooth(786, 846, y));
    for (let u = -1; u <= 1.001; u += 0.1) {
      const x = u * spanX;
      const z = mix(-56, 52, 0.5 + 0.5 * Math.sin(u * Math.PI * 0.5));
      const col = mixRGB(pal.chinoBase, pal.chinoShade, 0.42);
      put(x, y, z, col[0], col[1], col[2], 2.3, 'chino');
    }
  }

  // 2D. Cinto de couro escuro + fivela metálica prateada (y = 1004..1038)
  {
    const U_BELT = 96;
    for (let y = 1004; y <= 1038; y += 1.8) {
      const [w] = evalTorso(y);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_BELT; i++) {
          const u = (i / (U_BELT - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const { zBase } = evalTorsoZ(y, u, front, w * xNorm);
          const a = (w + 11.5) * xNorm;
          let z = zBase + (front * 2 - 1) * 11.5;
          const isBuckle = front > 0.7 && a < 21 && y >= 1002 && y <= 1040;
          let col = pal.beltBase;
          if (isBuckle) {
            const frame = Math.max(fade((Math.abs(y - 1021) - 10) / 3), fade((a - 14) / 3));
            const prong = bell(a / 2.2) * bell((y - 1021) / 10);
            col = mixRGB([48, 42, 40], pal.buckle, sat(Math.max(frame, prong)));
            z += 3.5;
          } else {
            const loop = bell((a - 64) / 5.5) * bell((y - 1021) / 16) * front;
            z += 2.2 * loop;
            col = mixRGB(pal.beltBase, [44, 34, 28], sat(loop * 0.4 + bell((y - 1006) / 2) * 0.5));
          }
          rowPts.push([s * a, y, z, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.85, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'cinto'));
      }
    }
  }

  // 2E. Blazer Azul-Marinho Aberto (y = 890..1450) + Mangas exatas sobre o braço!
  {
    const U_BL = 156;
    for (let y = 890; y <= 1450; y += 2.2) {
      const [w] = evalTorso(y);
      const flare = 12 * fade((1050 - y) / 150) + 10 * fade((y - 1340) / 90);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_BL; i++) {
          const u = (i / (U_BL - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const flank = bell((u - 4.0) / 0.85);
          const aBase = w * xNorm;
          const aOut = (w + 17 + flare) * xNorm;

          const frontGap = evalPchip(buildPchip([890, 1020, 1180, 1340, 1450], [56, 44, 40, 48, 56]), y);
          const collarBackCut = 1448 + 0.006 * aOut * aOut;
          if ((front > 0.5 && aOut < frontGap) || (front <= 0.5 && y > collarBackCut)) {
            if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.25, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
            rowPts.length = 0;
            continue;
          }

          const { zBase } = evalTorsoZ(y, u, front, aBase);
          const shoulderPad = 7.0 * fade((y - 1372) / 48) * fade((aOut - 105) / 45);
          const lapel = bell((aOut - (frontGap + 18)) / 14) * fade((y - 1150) / 40) * front;
          const flapPocket = bell((y - 994) / 6.5) * fade((24 - Math.abs(aOut - 112)) / 10) * front;
          const chestWelt = bell((y - 1296) / 3.2) * fade((24 - Math.abs(aOut - 106)) / 6) * front * (s > 0 ? 1 : 0);
          const centerVent = bell(aOut / 3.0) * fade((1020 - y) / 30) * (1 - front);

          let z = zBase + front * (20.0 + 3.5 * lapel + 2.5 * flapPocket) + (1 - front) * (-21.0 - shoulderPad * 0.4) + shoulderPad * 0.3;
          const x = s * (aOut + 1.5 + shoulderPad * 0.45);

          let col = mixRGB(pal.blazerBase, pal.blazerDark, sat(0.20 * flank + 0.25 * (1 - front) + 0.45 * centerVent + 0.4 * flapPocket + 0.5 * chestWelt));
          col = mixRGB(col, pal.blazerHi, sat(0.32 * lapel + 0.25 * shoulderPad / 7.0));
          const btn1 = bell(Math.hypot(aOut - (frontGap + 12), y - 1124) / 4.2);
          const btn2 = bell(Math.hypot(aOut - (frontGap + 12), y - 1054) / 4.2);
          if (front > 0.7 && s < 0 && (btn1 > 0.35 || btn2 > 0.35)) {
            col = [22, 26, 34];
            z += 2.2;
          }
          const edgeBorder = bell((aOut - frontGap) / 2.6) * front + bell((y - 894) / 2.6);
          col = mixRGB(col, pal.blazerDark, sat(edgeBorder * 0.75));
          rowPts.push([x, y, z, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.25, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
      }
    }

    // Gola alta inclinada do blazer abraçando a base do pescoço (igual s2_front.png & s2_side.png!)
    for (let y = 1434; y <= 1476; y += 2.0) {
      const tC = (y - 1434) / 42;
      const [w] = evalTorso(y);
      const uStartCollar = mix(1.4, 4.1, Math.pow(tC, 0.82));
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < 42; i++) {
          const u = mix(uStartCollar, 8, i / 41);
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const { zBase } = evalTorsoZ(y, u, front, w * xNorm);
          const pad = mix(16.0, 9.5, tC);
          const x = s * ((w + pad) * xNorm + 2.0);
          const z = zBase + front * pad * 0.9 - (1 - front) * pad * 1.15;
          const rimDark = bell((tC - 0.95) / 0.10) + bell((u - uStartCollar) / 0.35);
          let col = mixRGB(pal.blazerBase, pal.blazerDark, sat(0.22 * (1 - front) + 0.55 * rimDark));
          rowPts.push([x, y, z, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 2.0, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
      }
    }

    // Mangas do blazer (y = 980..1432) envolvendo exatamente evalArmOutline + evalArmDepth!
    emitConformalGarment({
      yStart: 980,
      yEnd: 1432,
      yStep: 2.2,
      uSteps: 60,
      evalOut: evalArmOutline,
      evalDep: evalArmDepth,
      padXIn: 9.0,
      padXOut: 10.5,
      padZF: 10.5,
      padZB: 10.5,
      layerFn: s => (s < 0 ? 'blazerMangaL' : 'blazerMangaR'),
      colorFn: ({ a, y, u, front, flank, z }) => {
        const slCrease = 2.6 * bell((y - 1172 + 0.1 * a) / 8) - 2.2 * bell((y - 1148) / 6);
        const zOut = z + (front * 2 - 1) * slCrease;
        let col = mixRGB(pal.blazerBase, pal.blazerDark, sat(0.24 * flank + 0.22 * (1 - front) - 0.08 * slCrease));
        if (Math.abs(u - 4.5) < 0.7) {
          const cuffBtn = bell((y - 994) / 2.6) + bell((y - 1006) / 2.6) + bell((y - 1018) / 2.6);
          col = mixRGB(col, [22, 26, 34], sat(cuffBtn));
        }
        return { z: zOut, c: col };
      },
    });
  }

  // 2F. Sapatênis de Couro Marrom Escuro com Solado Branco — exatamente centralizado em ±123 mm!
  {
    const sneakerTable = [
      // [t, cxOff, halfW, rimY, bordaZ, topY, topZ]
      [0.00,  0, 35, 102, -54, 108, -52], // Contraforte traseiro até encaixe da calça chino (y=102)
      [0.14,  0, 38,  72, -34,  80, -12], // Boca acolchoada
      [0.32,  0, 41,  48,  14,  74,  26], // Língua & peito alto
      [0.54, -1, 45,  35,  58,  60,  64], // Cadarço cruzado
      [0.76, -2, 49,  27, 104,  45, 108], // Gáspea / ante-pé largo
      [0.90, -3, 45,  23, 146,  33, 148], // Biqueira
      [1.00, -4, 21,  14, 174,  20, 174], // Ponta frontal do tênis
    ];
    const evalShoe = compileTablePchip(sneakerTable);
    const shoeTopH = buildPchip([-1, -0.85, -0.58, -0.22, 0, 0.22, 0.58, 0.85, 1], [0, 0.42, 0.76, 0.94, 1, 0.94, 0.76, 0.42, 0]);
    const uShape = buildPchip([-1, -0.86, -0.62, -0.30, 0, 0.30, 0.62, 0.86, 1], [-1, -0.955, -0.76, -0.40, 0, 0.40, 0.76, 0.955, 1]);

    for (const s of [-1, 1]) {
      const shoeLayer = s < 0 ? 'tenisL' : 'tenisR';
      const centerX = s * Math.abs(RIG_META.ankleL[0]); // -123 mm (L) e +123 mm (R)!

      // Cabedal marrom + cadarços
      for (let t = 0; t <= 1.0001; t += 1 / 92) {
        const [cxOff, hw, rimY, bz, topY, tz] = evalShoe(t);
        const rowPts = [];
        for (let i = 0; i < 54; i++) {
          const u = (i / 53) * 2 - 1;
          const U = evalPchip(uShape, u);
          const h = evalPchip(shoeTopH, u);
          const lx = cxOff + hw * U;
          const y = mix(22, mix(rimY, topY, h), Math.max(0.05, h));
          const z = mix(bz, tz, h);

          const laceZone = t > 0.26 && t < 0.68 && Math.abs(U) < 0.38;
          const laceWave = Math.max(
            bell(((t - 0.34) - U * 0.15) / 0.024),
            bell(((t - 0.46) + U * 0.15) / 0.024),
            bell(((t - 0.58) - U * 0.15) / 0.024)
          );
          const quarterSeam = bell((t - 0.68) / 0.022) + bell((Math.abs(U) - 0.42) / 0.05) * fade((t - 0.26) / 0.1) * fade((0.70 - t) / 0.1);

          let col = mixRGB(pal.sneakerBase, [50, 34, 28], sat(0.35 * (1 - h) + 0.45 * quarterSeam));
          if (laceZone && laceWave > 0.3) col = mixRGB(col, [34, 22, 18], sat(laceWave * 0.85));
          rowPts.push([centerX + s * lx, y, z, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.5, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
      }

      // Solado branco contínuo (faixas horizontais lisas + biqueira frontal e calcanhar curvos!)
      for (let y = 0; y <= 23; y += 2.2) {
        const groove = bell((y - 22) / 2.2) + bell((y - 3) / 1.8) * 0.45;
        const c = mixRGB(pal.sneakerSole, [198, 198, 196], sat(groove * 0.65));
        for (const sideU of [-1, 1]) {
          const wallPts = [];
          for (let t = 0; t <= 1.0001; t += 1 / 64) {
            const [cxOff, hw, , bz, , tz] = evalShoe(t);
            const lx = cxOff + (hw + 1.5) * sideU;
            const zSole = mix(bz, tz, 0.35);
            wallPts.push([centerX + s * lx, y, zSole, c[0], c[1], c[2]]);
          }
          resampleRowArc3D(wallPts, 1.75, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
        }
        // Fechamento curvo da biqueira frontal (t = 1) e traseiro (t = 0)
        for (const tCap of [0, 1]) {
          const [cxOff, hw, , bz, , tz] = evalShoe(tCap);
          const zBaseCap = mix(bz, tz, 0.35);
          const capPts = [];
          for (let i = 0; i < 24; i++) {
            const u = (i / 23) * 2 - 1;
            const lx = cxOff + (hw + 1.5) * u;
            const bulge = (tCap > 0.5 ? 1 : -1) * (1 - u * u) * 5.0;
            capPts.push([centerX + s * lx, y, zBaseCap + bulge, c[0], c[1], c[2]]);
          }
          resampleRowArc3D(capPts, 1.7, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
        }
      }
      // Sola plana no chão (y = 0.5)
      for (let t = 0; t <= 1.0001; t += 1 / 48) {
        const [cxOff, hw, , bz, , tz] = evalShoe(t);
        const zSole = mix(bz, tz, 0.35);
        const soleRow = [];
        for (let i = 0; i < 32; i++) {
          const u = (i / 31) * 2 - 1;
          soleRow.push([centerX + s * (cxOff + hw * u), 0.5, zSole, 212, 212, 208]);
        }
        resampleRowArc3D(soleRow, 1.9, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
      }
    }
  }
}
