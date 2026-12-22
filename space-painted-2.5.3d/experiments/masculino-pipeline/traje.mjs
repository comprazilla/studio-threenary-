// Roupas e cabelo 3D das duas folhas (Folha 1: Regata + Bermuda | Folha 2: Cabelo repicado anime + Camiseta + Blazer com lapelas entalhadas + Cinto + Chino + Tênis)
// Motor de estrias de cabelo e costuras anime portado do padrão Ana Integral (ana-integral/cabelo.py + corpo.py).
// Zero anéis 2*PI empilhados, zero primitivas Three.js, zero recorte raster.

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
import { createBodyMetrics } from './corpo.mjs';

export function buildMaleWardrobeAndHair(put, medidas, rigMeta, metrics = createBodyMetrics(medidas, rigMeta)) {
  const pal = medidas.palette;
  const sneakerBase = pal.shoeUpper || pal.sneakerBase || [78, 56, 44];
  const sneakerSole = pal.shoeSole || pal.sneakerSole || [238, 236, 232];
  const hairDark = [22, 17, 14];
  const hairBase = [54, 42, 35];
  const hairHi = [106, 84, 68];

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

  // Inverte xNorm(u) no hemisfério frontal (u in [0..4]) para parametrizar bordas lisas sem serrilhado!
  const findFrontUForXNorm = target => {
    const t = clamp(target, 0, 1);
    let lo = 0;
    let hi = 4;
    for (let it = 0; it < 14; it++) {
      const mid = 0.5 * (lo + hi);
      if (evalPchip(xShapeSpline, mid) < t) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };

  const emitConformalGarment = ({
    yStart,
    yEnd,
    yStep = 1.9,
    uSteps = 78,
    evalOut,
    evalDep,
    padXIn = 7,
    padXOut = 9,
    padZF = 9,
    padZB = 9,
    waistMergeY = null,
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
          resampleRowArc3D(rowPts, 1.95, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, targetLayer));
        }
      }
    }
  };

  // =========================================================================
  // 1. FOLHA 1 — REGATA BRANCA + BERMUDA MOLETOM CINZA (costuras anime limpas)
  // =========================================================================
  {
    const U_STEPS = 176;
    for (let y = 1002; y <= 1444; y += 1.85) {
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

          const neckBottom = front * 1322 + (1 - front) * 1368;
          const innerEdge = y <= neckBottom
            ? -1
            : mix(0, 68, Math.pow(sat((y - neckBottom) / (1444 - neckBottom)), 0.55));
          const outerEdge = y <= 1272
            ? w + 10
            : mix(w + 6, 110, Math.pow(sat((y - 1272) / (1444 - 1272)), 0.65));

          if (a < innerEdge || a > outerEdge) {
            if (rowPts.length >= 2) resampleRowArc3D(rowPts, 1.9, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'regata'));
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
          const edgeTrim = bell(borderDist / 1.9);
          const chestFoldInk = bell((y - 1212) / 2.2) * fade((70 - a) / 20) * front;
          const waistFoldInk = bell((y - (1046 + 0.14 * a)) / 2.2) * fade((a - 42) / 14) * fade((120 - a) / 18) * front;
          const pec = bell((a - 70) / 42) * bell((y - 1265) / 42);
          const lum = -16 * flank - 10 * (1 - front) + 8 * pec + 3 * ribFold
            - 16 * bell((y - 1208) / 7) * fade((105 - a) / 30)
            - 14 * bell((y - 1046) / 6);
          let col = mixRGB(pal.tankBase, pal.tankShade, sat(-lum / 26));
          col = mixRGB(col, [96, 102, 114], sat(edgeTrim * 0.78 + chestFoldInk * 0.55 + waistFoldInk * 0.45));
          rowPts.push([ax, y, az, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 1.9, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'regata'));
      }
    }
  }

  emitConformalGarment({
    yStart: 572,
    yEnd: 1018,
    yStep: 1.95,
    uSteps: 80,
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
      const pocket = bell((a - (116 + 0.22 * (1000 - y))) / 2.4) * fade((y - 865) / 15) * fade((982 - y) / 12) * front;
      const flyLine = bell(a / 1.9) * fade((y - 835) / 18) * fade((995 - y) / 10) * front;
      const creaseInk = (bell((y - (824 + 0.16 * a)) / 2.2) + bell((y - (792 - 0.14 * a)) / 2.2)) * fade((110 - a) / 22) * front;
      const waistband = fade((y - 982) / 6);
      const hem = bell((y - 576) / 2.6);
      const zOut = z + (front * 2 - 1) * (crease + 1.8 * waistband + 1.5 * hem);

      let col = mixRGB(pal.shortsBase, pal.shortsShade, sat(0.18 + 0.22 * flank + 0.34 * (1 - front) - 0.09 * crease + 0.24 * waistband));
      col = mixRGB(col, [58, 62, 68], sat(pocket * 0.88 + flyLine * 0.72 + creaseInk * 0.55 + hem * 0.78));
      const waistGroove = bell((y - 984) / 1.9) + bell((y - 1004) / 1.8) * 0.45;
      col = mixRGB(col, [62, 66, 72], sat(waistGroove * 0.78));
      const heather = ((Math.sin(x * 0.8 + y * 1.1) + Math.cos(y * 0.7 - x * 0.9)) * 0.5) * 5;
      return { z: zOut, c: [col[0] + heather, col[1] + heather, col[2] + heather] };
    },
  });

  for (let y = 786; y <= 846; y += 2.0) {
    const spanX = mix(10, 42, smooth(786, 846, y));
    for (let u = -1; u <= 1.001; u += 0.09) {
      const x = u * spanX;
      const z = mix(-56, 52, 0.5 + 0.5 * Math.sin(u * Math.PI * 0.5));
      const col = mixRGB(pal.shortsBase, pal.shortsShade, 0.42);
      put(x, y, z, col[0], col[1], col[2], 2.0, 'bermuda');
    }
  }

  // =========================================================================
  // 2. FOLHA 2 — CABELO MASCULINO REPICADO ANIME (FIEL À SILHUETA DA FOLHA 2!)
  // =========================================================================
  // - Volume arredondado e encorpado com mechas largas e curvas naturais (zero espinhos agulha!)
  // - Franja diagonal em camadas deixando AMBOS os olhos e sobrancelhas nitidamente visíveis
  // - Tom castanho-espresso profundo com cel-shading limpo, faixa de brilho na coroa e contorno de tinta
  {
    const paintHairFiber = (q, y, valor, cume = 0, edge = 0) => {
      const fase = q + 0.04 * Math.sin(2.4 * q + 0.012 * y);
      const sulco = Math.cos(6.28318 * fase);
      const fibra = 0.55 * Math.sin(q * 11.5) + 0.35 * Math.cos(q * 5.2);
      const linha = fade((sulco - 0.78) * 4.5);
      // Faixa de brilho anime suave na coroa/franja superior (igual Folha 2: y ~ 1702 mm)
      const halo = bell((y - 1704 - 2.5 * fibra - 2.5 * sulco) / 16) * fade((1752 - y) / 24);
      const brilho = halo * (1 - 0.65 * linha) * (0.45 + 0.22 * fibra) * (0.75 + 0.45 * cume);
      const tom = valor * (1 - 0.18 * linha + 0.035 * fibra + 0.14 * cume - 0.04 * sulco);
      const edgeInk = 1 - 0.66 * edge;
      const r = (12 + (hairBase[0] - 10) * tom + (hairHi[0] - hairBase[0]) * brilho * 1.05) * edgeInk;
      const g = (9 + (hairBase[1] - 8) * tom + (hairHi[1] - hairBase[1]) * brilho * 0.96) * edgeInk;
      const b = (7 + (hairBase[2] - 6) * tom + (hairHi[2] - hairBase[2]) * brilho * 0.86) * edgeInk;
      return [clamp(r, 12, 148), clamp(g, 9, 124), clamp(b, 7, 106)];
    };

    // 2A. Calota interna ajustada ao crânio (linha frontal alta em y=1696 para ZERO barra escura atrás da franja!)
    const HAIR_CAP_TABLE = [
      [1556, 48.0,   4.0,   0.0, -34.0,  -72.0], // Base da nuca afunilada atrás do pescoço
      [1580, 62.0,  16.0,  10.0, -28.0,  -81.0], // Nuca média
      [1604, 72.0,  28.0,  22.0, -22.0,  -91.0], // Atrás da orelha
      [1628, 79.0,  44.0,  36.0, -16.0, -101.0], // Acima da orelha / têmpora
      [1652, 84.5,  68.0,  58.0, -13.0, -107.0], // Têmpora superior
      [1678, 88.0,  89.0,  78.0, -12.0, -109.0], // Testa alta / parietal
      [1706, 85.0,  88.0,  76.0, -11.0, -103.0], // Parietal superior
      [1732, 72.0,  74.0,  62.0,  -9.0,  -87.0], // Coroa
      [1750, 48.0,  50.0,  42.0,  -6.0,  -60.0], // Topo
      [1760, 22.0,  23.0,  18.0,  -3.0,  -28.0], // Fechamento superior
      [1764,  2.5,   2.5,   1.5,   0.0,   -2.5], // Vértice da coroa
    ];
    const evalHairCap = compileTablePchip(HAIR_CAP_TABLE);
    const skullWShape = buildPchip(uAxis, [0, 0.30, 0.64, 0.91, 1.0, 0.91, 0.64, 0.31, 0]);

    for (let y = 1556; y <= 1764; y += 1.25) {
      const [hw, zF, zC, zT, zB] = evalHairCap(y);
      const zSpline = buildPchip(uAxis, [
        zF, 0.84 * zF + 0.16 * zC, zC, 0.54 * zC + 0.46 * zT, zT,
        0.46 * zT + 0.54 * zB, 0.20 * zT + 0.80 * zB, 0.04 * zT + 0.96 * zB, zB,
      ]);
      // Linha de implantação frontal elevada (y = 1696) -> pele da testa respira limpa nos Vs da franja!
      const uStart = y >= 1696 ? 0.0 : mix(4.65, 0.0, smooth(1618, 1696, y));
      const nCols = 96;

      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < nCols; i++) {
          const tU = i / (nCols - 1);
          const u = mix(uStart, 8, tU);
          const xNorm = evalPchip(skullWShape, u);
          const a = hw * xNorm;
          const z = evalPchip(zSpline, u);
          const q = u * 1.9 + 0.012 * (y - 1660) * s;
          const val = 0.78 + 0.15 * fade((y - 1640) / 80);
          const c = paintHairFiber(q, y, val, 0.18, 0.0);
          rowPts.push([s * a, y, z, c[0], c[1], c[2]]);
        }
        resampleRowArc3D(rowPts, 1.30, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'cabelo'));
      }
    }

    // 2B. Gerador de mecha 3D esculpida dupla-face com borda de tinta anime nítida
    const emitLock = (keys, opts = {}) => {
      const {
        seed = 0,
        val = 0.96,
        pitch = 0.94,
        ridgeDepth = 0.34,
        doubleSided = true,
      } = opts;
      const dist = [0];
      for (let i = 1; i < keys.length; i++) {
        dist.push(dist[i - 1] + Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][1] - keys[i - 1][1], keys[i][2] - keys[i - 1][2]));
      }
      const total = dist[dist.length - 1];
      const evalKey = compileTablePchip(keys.map((k, idx) => [dist[idx], ...k]));
      const nSteps = Math.max(20, Math.ceil(total / (pitch * 0.92)));

      for (const face of (doubleSided ? [1, -1] : [1])) {
        for (let i = 0; i <= nSteps; i++) {
          const t = i / nSteps;
          const [cx, cy, cz, w0, tiltZ, normOutX = 0, normOutZ = 1] = evalKey(t * total);
          const w = Math.max(0.32, w0);
          const nLen = Math.hypot(normOutX, normOutZ) || 1;
          const nx = normOutX / nLen;
          const nz = normOutZ / nLen;
          const tx = nz;
          const tz = -nx;
          const cols = Math.max(10, Math.round(w * 2.1));
          const rowPts = [];
          const rootFade = smooth(0.0, 0.18, t);
          for (let cIdx = 0; cIdx < cols; cIdx++) {
            const v = (cIdx / (cols - 1)) * 2 - 1;
            const cume = (1 - v * v) * (0.88 + 0.12 * Math.cos(3.6 * v));
            const edge = fade((Math.abs(v) - 0.74) / 0.22) * rootFade;
            const tipDark = fade((t - 0.85) / 0.15) * 0.36;
            const bulge = face * cume * Math.min(7.2, w * ridgeDepth) * (0.38 + 0.62 * rootFade);
            const lx = cx + v * w * tx + nx * bulge;
            const lz = cz + v * w * tz + nz * bulge + v * tiltZ;
            const q = seed + 0.42 * v + 0.012 * Math.sin(0.06 * cy + seed);
            const faceVal = face < 0 ? val * 0.70 : val;
            const col = paintHairFiber(q, cy, faceVal, cume, sat(edge + tipDark));
            rowPts.push([lx, cy, lz, col[0], col[1], col[2]]);
          }
          resampleRowArc3D(rowPts, pitch, (px, py, pz, r, g, bCol, pt) => put(px, py, pz, r, g, bCol, pt, 'cabelo'));
        }
      }
    };

    // 2C. FRANJA ANIME EM CAMADAS DIAGONAIS (FIEL À FOLHA 2: olhos e sobrancelhas 95% VISÍVEIS!)
    // Mechas largas, curvadas e limpas terminando logo acima das sobrancelhas (y = 1635..1648),
    // com apenas a mecha central afunilada descendo entre os olhos até y = 1624 mm!
    const bangs = [
      // 1. Mecha central triangular entre os olhos (da divisão em +12 descendo em curva até -3, y=1624)
      [
        [ 14, 1750,  42, 13.5, 0.0,  0.04, 0.99],
        [  6, 1714,  98, 15.0, 0.5,  0.00, 1.00],
        [  0, 1670, 106, 11.0, 0.5, -0.02, 1.00],
        [ -3, 1625,  97,  0.4, 0.2, -0.04, 0.99],
      ],
      // 2. Mecha esquerda interna parando logo acima da ponta interna da sobrancelha (-19, y=1638)
      [
        [  6, 1752,  40, 14.0, 0.0, -0.08, 0.99],
        [-12, 1716, 100, 16.0, 0.6, -0.16, 0.98],
        [-20, 1674, 105, 12.0, 0.5, -0.22, 0.97],
        [-19, 1638,  95,  0.4, 0.2, -0.20, 0.98],
      ],
      // 3. Mecha larga sobre a sobrancelha esquerda curvando suave para esquerda (-38, y=1640)
      [
        [ -6, 1750,  36, 15.0, 0.0, -0.18, 0.98],
        [-28, 1712,  95, 16.5, 0.5, -0.34, 0.94],
        [-38, 1674,  98, 12.5, 0.4, -0.42, 0.91],
        [-38, 1640,  89,  0.4, 0.1, -0.40, 0.91],
      ],
      // 4. Mecha lateral esquerda da testa sobre a ponta externa da sobrancelha (-56, y=1636)
      [
        [-20, 1746,  26, 15.0, 0.0, -0.34, 0.94],
        [-48, 1704,  84, 16.0, 0.3, -0.54, 0.84],
        [-58, 1666,  84, 11.5, 0.2, -0.64, 0.77],
        [-56, 1634,  76,  0.4, 0.1, -0.60, 0.80],
      ],
      // 5. Mecha de moldura da têmpora esquerda (-72, y=1622)
      [
        [-36, 1738,  16, 15.0, 0.0, -0.52, 0.85],
        [-68, 1694,  64, 15.5, 0.1, -0.76, 0.65],
        [-76, 1656,  60, 11.0, 0.1, -0.84, 0.54],
        [-71, 1620,  52,  0.4, 0.0, -0.82, 0.57],
      ],
      // 6. Mecha central-direita da risca descendo suave entre olho e sobrancelha (+18, y=1636)
      [
        [ 16, 1752,  42, 13.5, 0.0,  0.12, 0.99],
        [ 22, 1716, 100, 15.0, -0.5, 0.20, 0.98],
        [ 22, 1674, 104, 11.5, -0.5, 0.24, 0.97],
        [ 18, 1636,  95,  0.4, -0.2, 0.20, 0.98],
      ],
      // 7. Mecha larga sobre a sobrancelha direita (+38, y=1640)
      [
        [ 20, 1750,  36, 15.0, 0.0,  0.24, 0.97],
        [ 38, 1712,  94, 16.5, -0.5, 0.40, 0.91],
        [ 44, 1674,  96, 12.5, -0.4, 0.46, 0.89],
        [ 40, 1640,  88,  0.4, -0.1, 0.42, 0.90],
      ],
      // 8. Mecha lateral direita da testa (+58, y=1635)
      [
        [ 30, 1746,  26, 15.0, 0.0,  0.38, 0.92],
        [ 56, 1704,  82, 16.0, -0.3, 0.58, 0.81],
        [ 62, 1666,  80, 11.5, -0.2, 0.66, 0.75],
        [ 58, 1634,  73,  0.4, -0.1, 0.62, 0.78],
      ],
      // 9. Mecha de moldura da têmpora direita (+72, y=1620)
      [
        [ 40, 1738,  16, 15.0, 0.0,  0.56, 0.83],
        [ 70, 1694,  62, 15.5, -0.1, 0.78, 0.62],
        [ 77, 1656,  58, 11.0, -0.1, 0.85, 0.52],
        [ 72, 1620,  50,  0.4,  0.0, 0.83, 0.55],
      ],
      // 10. Camada superior macia dando volume frontal arredondado no perfil (Folha 2 Perfil: z~+110 @ y=1695)
      [
        [  8, 1758,  34, 15.0, 0.0,  0.02, 0.99],
        [ -8, 1730,  94, 16.0, 0.3, -0.08, 0.99],
        [-20, 1696, 110, 11.0, 0.3, -0.16, 0.98],
        [-26, 1668, 105,  0.4, 0.1, -0.20, 0.98],
      ],
      [
        [ 14, 1758,  34, 15.0, 0.0,  0.14, 0.99],
        [ 28, 1728,  92, 15.5, -0.3, 0.26, 0.96],
        [ 36, 1694, 108, 10.5, -0.3, 0.34, 0.94],
        [ 32, 1666, 102,  0.4, -0.1, 0.30, 0.95],
      ],
      // Mecha frontal da coroa suavemente curvada à frente (perfil natural sem degrau!)
      [
        [  4, 1764,  14, 16.0, 0.0,  0.00, 1.00],
        [  2, 1752,  68, 14.5, 0.0,  0.00, 1.00],
        [ -4, 1736,  98,  0.5, 0.0, -0.04, 0.99],
      ],
    ];
    bangs.forEach((lock, idx) => emitLock(lock, { seed: idx * 1.37, val: 0.98, pitch: 0.88, ridgeDepth: 0.34 }));

    // 2D. COSTELETAS E VOLUME LATERAL ENCORPADO + MECHAS CURVAS SUAVES (ZERO ESPINHOS AGULHA!)
    for (const s of [-1, 1]) {
      // Costeleta afunilada na frente da orelha
      emitLock([
        [s * 74, 1682,  24, 11.5, 0, s * 0.96, 0.28],
        [s * 78, 1636,  16,  9.5, 0, s * 0.98, 0.20],
        [s * 71, 1584,  11,  0.4, 0, s * 0.98, 0.16],
      ], { seed: 20 + s, val: 0.93, pitch: 0.90, ridgeDepth: 0.30 });

      // Mecha larga envolvendo acima da orelha (contorno suave estilo Folha 2)
      emitLock([
        [s * 70, 1702,   6, 15.5, 0, s * 0.98, 0.08],
        [s * 86, 1662,   0, 13.0, 0, s * 0.99, 0.02],
        [s * 93, 1626,  -4,  0.4, 0, s * 0.99, -0.04],
      ], { seed: 25 + s, val: 0.95, pitch: 0.92, ridgeDepth: 0.32 });

      // Mecha atrás da orelha cobrindo lateral da nuca
      emitLock([
        [s * 68, 1684, -34, 15.0, 0, s * 0.88, -0.46],
        [s * 82, 1632, -42, 12.5, 0, s * 0.90, -0.42],
        [s * 72, 1574, -40,  0.5, 0, s * 0.88, -0.46],
      ], { seed: 28 + s, val: 0.89, pitch: 0.98, ridgeDepth: 0.30 });
    }

    // Silhueta externa encorpada e arredondada com pequenas pontas curvas orgânicas (igual Folha 2!)
    const outerClumps = [
      // Volume parietal esquerdo + pequena ponta curva para fora/baixo (x=-100 @ y=1668)
      [
        [-36, 1746,  -6, 18.0, 0, -0.78,  0.14],
        [-78, 1712,  -4, 16.0, 0, -0.94,  0.08],
        [-96, 1676,  -6,  8.5, 0, -0.98,  0.02],
        [-101, 1656, -8,  0.4, 0, -0.99,  0.00],
      ],
      // Ponta superior esquerda curta e curva (x=-98 @ y=1702)
      [
        [-28, 1756, -18, 17.0, 0, -0.72, -0.16],
        [-68, 1734, -18, 14.0, 0, -0.92, -0.16],
        [-98, 1702, -18,  0.4, 0, -0.97, -0.14],
      ],
      // Volume parietal direito + pequena ponta curva para fora/baixo (x=+100 @ y=1666)
      [
        [ 38, 1746,  -8, 18.0, 0,  0.78, -0.10],
        [ 78, 1712, -10, 16.0, 0,  0.94, -0.10],
        [ 96, 1676, -10,  8.5, 0,  0.98, -0.06],
        [100, 1654, -12,  0.4, 0,  0.99, -0.04],
      ],
      // Ponta superior direita curta e curva (x=+98 @ y=1700)
      [
        [ 30, 1756, -18, 17.0, 0,  0.72, -0.16],
        [ 70, 1734, -18, 14.0, 0,  0.92, -0.16],
        [ 98, 1700, -18,  0.4, 0,  0.97, -0.14],
      ],
      // Camada arredondada da coroa esquerda
      [
        [ -4, 1758, -12, 18.0, 0, -0.25,  0.14],
        [-38, 1762, -10, 14.5, 0, -0.58,  0.08],
        [-64, 1748, -12,  0.5, 0, -0.82,  0.02],
      ],
      // Camada arredondada da coroa direita + pequeno tufo curvo característico da Folha 2 (y=1770)
      [
        [ -6, 1756, -10, 17.5, 0,  0.22,  0.14],
        [ 22, 1768,  -4, 13.0, 0,  0.48,  0.12],
        [ 48, 1766,  -4,  0.4, 0,  0.72,  0.06],
      ],
      // Segundo tufo suave da coroa arqueando para a direita/trás (perfil natural sem chifre!)
      [
        [  2, 1756, -24, 17.0, 0,  0.10, -0.55],
        [ 14, 1768, -46, 12.0, 0,  0.18, -0.78],
        [ 18, 1766, -68,  0.5, 0,  0.20, -0.88],
      ],
    ];
    outerClumps.forEach((lock, idx) => emitLock(lock, { seed: 40 + idx * 1.9, val: 0.97, pitch: 0.94, ridgeDepth: 0.34 }));

    // 2E. CAMADA TRASEIRA ENCORPADA E REPICADA (PERFIL + COSTAS LIMPOS SEM FURO)
    const backUpperSpikes = [
      [-48, -110, 1692, 1648],
      [-26, -118, 1702, 1656],
      [  0, -122, 1706, 1662],
      [ 26, -119, 1700, 1654],
      [ 48, -111, 1690, 1646],
    ];
    backUpperSpikes.forEach(([cx, zPeak, yMid, yTip], idx) => {
      const ang = cx / 72;
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);
      emitLock([
        [cx * 0.40, 1748, -42 + Math.abs(cx) * 0.20, 17.0, 0, nx, nz],
        [cx * 0.86, yMid, zPeak * 0.92,              16.5, 0, nx, nz],
        [cx * 0.96, yTip, zPeak,                      0.5, 0, nx, nz],
      ], { seed: 70 + idx * 2.1, val: 0.94, pitch: 1.02, ridgeDepth: 0.32 });
    });

    const backMidSpikes = [
      [-62, -92, 1606],
      [-40, -106, 1612],
      [-18, -114, 1618],
      [  4, -115, 1614],
      [ 26, -112, 1610],
      [ 48, -104, 1606],
      [ 64, -90, 1602],
    ];
    backMidSpikes.forEach(([cx, zOut, yTip], idx) => {
      const ang = cx / 78;
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);
      emitLock([
        [cx * 0.55, 1722, -62 + Math.abs(cx) * 0.25, 16.0, 0, nx, nz],
        [cx * 0.94, 1662, zOut * 0.96,               15.0, 0, nx, nz],
        [cx * 0.98, yTip, zOut,                       0.5, 0, nx, nz],
      ], { seed: 90 + idx * 1.7, val: 0.91, pitch: 1.04, ridgeDepth: 0.30 });
    });

    for (const [idx, cx] of [-52, -36, -20, -4, 12, 28, 44].entries()) {
      const ang = cx / 72;
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);
      const yTip = 1546 + Math.abs(cx) * 0.36 + (idx % 2 === 0 ? 0 : 6);
      const zMid = -94 + Math.abs(cx) * 0.32;
      const zBot = -70 + Math.abs(cx) * 0.22;
      emitLock([
        [cx * 0.78, 1656, zMid,        14.0, 0, nx, nz],
        [cx * 0.80, 1602, zMid * 0.86, 11.5, 0, nx, nz],
        [cx * 0.68, yTip, zBot,         0.5, 0, nx, nz],
      ], { seed: 110 + idx * 1.5, val: 0.85, pitch: 1.04, ridgeDepth: 0.28 });
    }
  }

  // =========================================================================
  // 2B. CAMISETA BRANCA AJUSTADA + DOBRAS ANIME + PUNHOS SOB O BLAZER
  // =========================================================================
  {
    const U_STEPS = 148;
    for (let y = 995; y <= 1434; y += 1.9) {
      const [w, f, p, l, k, b] = evalTorso(y);
      const zSpline = buildPchip(uAxis, [f, 0.62 * f + 0.38 * p, p, 0.54 * p + 0.46 * l, l, 0.44 * l + 0.56 * k, k, 0.78 * k + 0.22 * b, b]);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_STEPS; i++) {
          const u = (i / (U_STEPS - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const a = w * xNorm;
          const front = fade((4.4 - u) / 1.15);
          // Gola redonda limpa da Folha 2 (abre um pouco abaixo das clavículas em y=1376)
          const collarCut = front * (1374 + 0.011 * a * a) + (1 - front) * (1422 + 0.008 * a * a);
          if (y > collarCut || a > 158) {
            if (rowPts.length >= 2) resampleRowArc3D(rowPts, 1.95, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
            rowPts.length = 0;
            continue;
          }
          const zSkin = evalPchip(zSpline, u) + torsoSculptZ(a, y, front);
          const teeFold = 2.4 * bell((y - 1196 + 0.04 * a) / 6) * fade((72 - a) / 24)
            + 2.0 * bell((y - 1068 - 0.1 * a) / 5.5) * fade((76 - a) / 26);
          const pad = 5.4 + teeFold * 0.5;
          const x = s * (a + pad * Math.pow(xNorm, 1.15));
          const az = zSkin + (front * 2 - 1) * pad * 0.96;
          const rib = bell((y - collarCut) / 2.6);
          const foldInk = (
            bell((y - (1200 + 0.05 * a)) / 2.2) * fade((58 - a) / 16) +
            bell((y - (1068 - 0.08 * a)) / 2.1) * fade((56 - a) / 18) * 0.85
          ) * front;
          let col = mixRGB(pal.teeBase, [198, 204, 216], sat(0.28 * (1 - front) - 0.1 * teeFold + 0.35 * rib));
          col = mixRGB(col, [96, 102, 114], sat(rib * 0.65 + foldInk * 0.62));
          rowPts.push([x, y, az, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 1.95, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
      }
    }
    for (let y = 958; y <= 988; y += 1.85) {
      const [xIn, xOut] = evalArmOutline(y);
      const [zAx, dF, dB] = evalArmDepth(y);
      const f = zAx + dF + 4.2;
      const b = zAx + dB - 4.2;
      const zSpline = buildPchip(uAxis, [zAx, 0.65 * f + 0.35 * zAx, f, 0.65 * f + 0.35 * zAx, zAx, 0.68 * b + 0.32 * zAx, b, 0.62 * b + 0.38 * zAx, zAx]);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < 46; i++) {
          const u = (i / 45) * 8;
          const q = evalPchip(qSpline, u);
          const a = mix(xIn - 4.2, xOut + 4.2, q);
          const z = evalPchip(zSpline, u);
          const cuffEdge = bell((y - 960) / 1.8);
          let c = mixRGB(pal.teeBase, [198, 204, 214], 0.25 * fade((u - 3) / 2));
          c = mixRGB(c, [88, 94, 106], sat(cuffEdge * 0.72));
          rowPts.push([s * a, y, z, c[0], c[1], c[2]]);
        }
        resampleRowArc3D(rowPts, 1.8, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'camiseta'));
      }
    }
  }

  // =========================================================================
  // 2C. CALÇA CHINO CÁQUI COM COSTURAS E VINCOS ANIME NÍTIDOS (y = 102..1038)
  // =========================================================================
  emitConformalGarment({
    yStart: 102,
    yEnd: 1038,
    yStep: 1.9,
    uSteps: 80,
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

      // Traços nítidos de costura e vincos estilo Ana Integral + Folha 2:
      const pocket = bell((a - (112 + 0.24 * (1020 - y))) / 2.1) * fade((y - 905) / 14) * fade((1015 - y) / 10) * front;
      const flyCenter = bell(a / 1.7) * fade((y - 845) / 16) * fade((1012 - y) / 10) * front;
      const flyCurve = bell((a - 12) / 1.8) * fade((y - 868) / 16) * fade((1012 - y) / 10) * front * (s > 0 ? 1 : 0);
      const crotchCrease = (
        bell((y - (832 + 0.22 * a)) / 2.2) +
        bell((y - (806 + 0.14 * a)) / 2.2) * 0.7
      ) * fade((118 - a) / 22) * front;
      const kneeCrease = (
        bell((y - (492 + 0.12 * (a - 110))) / 2.3) +
        bell((y - (468 - 0.10 * (a - 110))) / 2.2) * 0.8
      ) * fade((52 - Math.abs(a - 112)) / 14) * front;
      const ankleCrease = bell((y - (152 + 0.14 * (a - 120))) / 2.4) * fade((48 - Math.abs(a - 120)) / 14) * front;
      const backPocket = bell((y - 946) / 2.2) * fade((46 - Math.abs(a - 76)) / 8) * (1 - front);
      const cuff = bell((y - 106) / 2.4);

      const zOut = z + (front * 2 - 1) * (folds + kneeClear + 1.5 * cuff);
      let col = mixRGB(pal.chinoBase, pal.chinoShade, sat(0.16 + 0.24 * flank + 0.28 * (1 - front) - 0.08 * folds));
      const seamInk = sat(pocket * 0.85 + flyCenter * 0.78 + flyCurve * 0.75 + crotchCrease * 0.65 + kneeCrease * 0.62 + ankleCrease * 0.58 + backPocket * 0.78 + cuff * 0.78);
      col = mixRGB(col, [78, 62, 46], seamInk);
      return { z: zOut, c: col };
    },
  });

  for (let y = 786; y <= 846; y += 2.0) {
    const spanX = mix(10, 42, smooth(786, 846, y));
    for (let u = -1; u <= 1.001; u += 0.09) {
      const x = u * spanX;
      const z = mix(-56, 52, 0.5 + 0.5 * Math.sin(u * Math.PI * 0.5));
      const col = mixRGB(pal.chinoBase, pal.chinoShade, 0.42);
      put(x, y, z, col[0], col[1], col[2], 2.0, 'chino');
    }
  }

  // =========================================================================
  // 2D. CINTO DE COURO ESCURO + FIVELA PRATEADA NÍTIDA + PASSANTES
  // =========================================================================
  {
    const U_BELT = 112;
    for (let y = 1004; y <= 1038; y += 1.55) {
      const [w] = evalTorso(y);
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_BELT; i++) {
          const u = (i / (U_BELT - 1)) * 8;
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const { zBase } = evalTorsoZ(y, u, front, w * xNorm);
          const a = (w + 11.8) * xNorm;
          let z = zBase + (front * 2 - 1) * 11.8;
          const isBuckle = front > 0.7 && a < 22 && y >= 1003 && y <= 1039;
          let col = pal.beltBase;
          if (isBuckle) {
            const frame = Math.max(fade((Math.abs(y - 1021) - 10.5) / 2.2), fade((a - 14.5) / 2.2));
            const prong = bell((a - 1.0) / 1.8) * bell((y - 1021) / 10);
            const outerInk = bell((a - 21.2) / 1.2) + bell((Math.abs(y - 1021) - 16.5) / 1.2);
            col = mixRGB([42, 36, 34], pal.buckle, sat(Math.max(frame, prong)));
            col = mixRGB(col, [26, 24, 24], sat(outerInk * 0.85));
            z += 3.8;
          } else {
            const loop = bell((a - 62) / 5.2) * bell((y - 1021) / 16) * front;
            const loopBorder = bell((Math.abs(a - 62) - 5.2) / 1.3) * front;
            const topBotInk = bell((y - 1005) / 1.4) + bell((y - 1037) / 1.4);
            z += 2.6 * loop;
            col = mixRGB(pal.beltBase, pal.chinoBase, sat(loop * 0.85));
            col = mixRGB(col, [28, 22, 18], sat(topBotInk * 0.82 + loopBorder * 0.72));
          }
          rowPts.push([s * a, y, z, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.60, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'cinto'));
      }
    }
  }

  // =========================================================================
  // 2E. BLAZER AZUL-MARINHO ESTRUTURADO COM BORDA LISA + LAPELAS ENTALHADAS 3D!
  // =========================================================================
  {
    const frontGapSpline = buildPchip([890, 990, 1110, 1230, 1340, 1410, 1450], [66, 58, 54, 56, 60, 65, 68]);
    const U_BL = 170;

    for (let y = 890; y <= 1450; y += 1.85) {
      const [w] = evalTorso(y);
      const flare = 12 * fade((1050 - y) / 150) + 12 * fade((y - 1340) / 85);
      const halfSpan = w + 17 + flare;
      const frontGap = evalPchip(frontGapSpline, y);
      // Parametrização direta a partir da borda frontal exata -> ZERO serrilhado!
      const uFrontStart = findFrontUForXNorm(frontGap / Math.max(1, halfSpan));
      const collarBackCut = 1448;

      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < U_BL; i++) {
          const tU = i / (U_BL - 1);
          const u = mix(uFrontStart, 8.0, tU);
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const flank = bell((u - 4.0) / 0.85);
          const aBase = w * xNorm;
          const aOut = halfSpan * xNorm;

          if (front <= 0.5 && y > collarBackCut + 0.004 * aOut * aOut) continue;

          const { zBase } = evalTorsoZ(y, u, front, aBase);
          const shoulderPad = 8.5 * fade((y - 1368) / 48) * fade((aOut - 105) / 45);
          const flapPocket = bell((y - 1002) / 5.2) * fade((30 - Math.abs(aOut - 118)) / 8) * front;
          const flapLine = bell((y - 1009) / 1.8) * fade((32 - Math.abs(aOut - 118)) / 6) * front
            + bell((y - 994) / 1.7) * fade((30 - Math.abs(aOut - 118)) / 6) * front;
          const chestWelt = bell((y - 1286) / 1.9) * fade((28 - Math.abs(aOut - 110)) / 5) * front * (s > 0 ? 1 : 0);
          const centerVent = bell(aOut / 2.2) * fade((1030 - y) / 28) * (1 - front);
          const sideSeam = bell((u - 4.0) / 0.16);

          const frontPad = mix(16.8, 19.6, smooth(1040, 1260, y));
          let z = zBase + front * (frontPad + 2.4 * flapPocket) + (1 - front) * (-20.0 - shoulderPad * 0.4) + shoulderPad * 0.35;
          const x = s * (aOut + 1.5 + shoulderPad * 0.5);

          let col = mixRGB(pal.blazerBase, pal.blazerDark, sat(0.22 * flank + 0.26 * (1 - front) + 0.50 * centerVent + 0.35 * flapPocket));
          col = mixRGB(col, pal.blazerHi, sat(0.28 * shoulderPad / 8.5));

          // 2 botões escuros nítidos na frente esquerda (Folha 2: y=1140 e y=1070)
          const dBtn1 = Math.hypot(aOut - (frontGap + 14.0), y - 1140);
          const dBtn2 = Math.hypot(aOut - (frontGap + 14.0), y - 1070);
          if (front > 0.7 && s < 0 && (dBtn1 < 7.2 || dBtn2 < 7.2)) {
            const dMin = Math.min(dBtn1, dBtn2);
            const ring = fade((dMin - 5.2) / 1.6);
            col = mixRGB([22, 28, 42], [10, 14, 22], ring);
            z += 3.0 * fade((7.0 - dMin) / 2.2);
          }

          // Traços anime limpos nas bordas frontais, bainha, bolsos e costura lateral
          const frontEdgeInk = bell((aOut - frontGap) / 2.1) * front;
          const hemInk = bell((y - 893) / 2.2);
          const seamTotal = sat(frontEdgeInk * 0.94 + hemInk * 0.88 + flapLine * 0.92 + chestWelt * 0.95 + sideSeam * 0.48);
          col = mixRGB(col, [14, 19, 30], seamTotal);

          rowPts.push([x, y, z, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) {
          resampleRowArc3D(rowPts, 1.9, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
        }
      }
    }

    // 2E-BIS. LAPELAS ENTALHADAS 3D ESCULPIDAS (Notched Lapels bem legíveis em corpo inteiro!)
    const lapelOuterW = buildPchip(
      [1138, 1210, 1295, 1344, 1358, 1370, 1408, 1446],
      [ 3.0, 17.0, 32.0, 42.0, 28.0, 38.0, 30.0, 15.0]
    );
    for (let y = 1138; y <= 1446; y += 1.45) {
      const [w] = evalTorso(y);
      const flare = 12 * fade((y - 1340) / 85);
      const halfSpan = w + 17 + flare;
      const frontGap = evalPchip(frontGapSpline, y);
      const lapW = evalPchip(lapelOuterW, y);
      const uEdge = findFrontUForXNorm(frontGap / Math.max(1, halfSpan));
      const uOuter = findFrontUForXNorm((frontGap + lapW) / Math.max(1, halfSpan));

      for (const s of [-1, 1]) {
        const rowPts = [];
        const cols = Math.max(12, Math.round(lapW * 0.95));
        for (let i = 0; i < cols; i++) {
          const v = i / (cols - 1); // 0 = borda interna junto à camiseta, 1 = ponta externa da lapela
          const u = mix(uEdge, uOuter, v);
          const xNorm = evalPchip(xShapeSpline, u);
          const aBase = w * xNorm;
          const aLap = frontGap + lapW * v;
          const { zBase } = evalTorsoZ(y, u, 1.0, aBase);
          const frontPad = mix(16.8, 19.6, smooth(1040, 1260, y));
          const z = zBase + frontPad + 4.0 + 1.5 * Math.sin(v * Math.PI);
          const borderInk = fade((0.15 - v) / 0.14) + fade((v - 0.84) / 0.15);
          const notchInk = bell((y - 1358) / 2.6) * fade((v - 0.48) / 0.16);
          let col = mixRGB(pal.blazerBase, pal.blazerHi, 0.36 + 0.22 * (1 - v));
          col = mixRGB(col, [12, 16, 28], sat(borderInk * 0.96 + notchInk * 0.92));
          rowPts.push([s * aLap, y, z, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.45, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
      }
    }

    // Gola alta traseira do blazer (contorna o pescoço nas costas e encontra a lapela!)
    for (let y = 1432; y <= 1474; y += 1.55) {
      const tC = (y - 1432) / 42;
      const [w] = evalTorso(y);
      const uStartCollar = mix(1.9, 4.1, Math.pow(tC, 0.85));
      for (const s of [-1, 1]) {
        const rowPts = [];
        for (let i = 0; i < 48; i++) {
          const u = mix(uStartCollar, 8, i / 47);
          const xNorm = evalPchip(xShapeSpline, u);
          const front = fade((4.4 - u) / 1.15);
          const { zBase } = evalTorsoZ(y, u, front, w * xNorm);
          const pad = mix(15.5, 9.5, tC);
          const aCol = (w + pad) * xNorm + 2.0;
          if (front > 0.5 && aCol < 58) continue;
          const x = s * aCol;
          const z = zBase + front * pad * 0.92 - (1 - front) * pad * 1.15;
          const rimDark = bell((tC - 0.95) / 0.10) + bell((u - uStartCollar) / 0.30);
          const col = mixRGB(pal.blazerBase, [18, 24, 38], sat(0.22 * (1 - front) + 0.80 * rimDark));
          rowPts.push([x, y, z, col[0], col[1], col[2]]);
        }
        if (rowPts.length >= 2) resampleRowArc3D(rowPts, 1.65, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, 'blazer'));
      }
    }

    // Mangas estruturadas do blazer + vincos de cotovelo + 3 botões no punho (visíveis no perfil!)
    emitConformalGarment({
      yStart: 980,
      yEnd: 1432,
      yStep: 1.9,
      uSteps: 66,
      evalOut: evalArmOutline,
      evalDep: evalArmDepth,
      padXIn: 9.5,
      padXOut: 11.5,
      padZF: 11.0,
      padZB: 11.0,
      layerFn: s => (s < 0 ? 'blazerMangaL' : 'blazerMangaR'),
      colorFn: ({ a, y, u, front, flank, z }) => {
        const slCrease = 2.6 * bell((y - 1172 + 0.1 * a) / 8) - 2.2 * bell((y - 1148) / 6);
        const creaseInk = (
          bell((y - (1178 + 0.12 * a)) / 2.2) +
          bell((y - (1152 - 0.08 * a)) / 2.1) * 0.8 +
          bell((y - 983) / 1.9)
        );
        const zOut = z + (front * 2 - 1) * slCrease;
        let col = mixRGB(pal.blazerBase, pal.blazerDark, sat(0.24 * flank + 0.22 * (1 - front) - 0.08 * slCrease));
        col = mixRGB(col, [18, 24, 38], sat(creaseInk * 0.72));
        if (Math.abs(u - 4.5) < 0.75) {
          const cuffBtn = bell((y - 996) / 2.6) + bell((y - 1009) / 2.6) + bell((y - 1022) / 2.6);
          col = mixRGB(col, [14, 18, 28], sat(cuffBtn * 0.95));
        }
        return { z: zOut, c: col };
      },
    });
  }

  // =========================================================================
  // 2F. TÊNIS DE COURO MARROM ESCURO COM CADARÇOS NÍTIDOS E SOLADO BRANCO
  // =========================================================================
  {
    const sneakerTable = [
      [0.00,  0, 35, 102, -54, 108, -52],
      [0.14,  0, 38,  72, -34,  80, -12],
      [0.32,  0, 41,  48,  14,  74,  26],
      [0.54, -1, 45,  35,  58,  60,  64],
      [0.76, -2, 49,  27, 104,  45, 108],
      [0.90, -3, 45,  23, 146,  33, 148],
      [1.00, -4, 21,  14, 174,  20, 174],
    ];
    const evalShoe = compileTablePchip(sneakerTable);
    const shoeTopH = buildPchip([-1, -0.85, -0.58, -0.22, 0, 0.22, 0.58, 0.85, 1], [0, 0.42, 0.76, 0.94, 1, 0.94, 0.76, 0.42, 0]);
    const uShape = buildPchip([-1, -0.86, -0.62, -0.30, 0, 0.30, 0.62, 0.86, 1], [-1, -0.955, -0.76, -0.40, 0, 0.40, 0.76, 0.955, 1]);

    for (const s of [-1, 1]) {
      const shoeLayer = s < 0 ? 'tenisL' : 'tenisR';
      const centerX = s * Math.abs(rigMeta.ankleL[0]);

      for (let t = 0; t <= 1.0001; t += 1 / 96) {
        const [cxOff, hw, rimY, bz, topY, tz] = evalShoe(t);
        const rowPts = [];
        for (let i = 0; i < 58; i++) {
          const u = (i / 57) * 2 - 1;
          const U = evalPchip(uShape, u);
          const h = evalPchip(shoeTopH, u);
          const lx = cxOff + hw * U;
          const y = mix(22, mix(rimY, topY, h), Math.max(0.05, h));
          const z = mix(bz, tz, h);

          const laceZone = t > 0.24 && t < 0.72 && Math.abs(U) < 0.40;
          const laceWave = Math.max(
            bell(((t - 0.32) - U * 0.14) / 0.020),
            bell(((t - 0.32) + U * 0.14) / 0.020),
            bell(((t - 0.44) - U * 0.14) / 0.020),
            bell(((t - 0.44) + U * 0.14) / 0.020),
            bell(((t - 0.56) - U * 0.14) / 0.020),
            bell(((t - 0.56) + U * 0.14) / 0.020),
            bell(((t - 0.66) - U * 0.12) / 0.020)
          );
          const quarterSeam = bell((t - 0.72) / 0.018) + bell((Math.abs(U) - 0.42) / 0.04) * fade((t - 0.24) / 0.08) * fade((0.74 - t) / 0.08);
          const soleEdgeInk = bell((y - 23.5) / 1.8);

          let col = mixRGB(sneakerBase, [44, 30, 24], sat(0.35 * (1 - h) + 0.65 * quarterSeam + 0.85 * soleEdgeInk));
          if (laceZone && laceWave > 0.25) col = mixRGB(col, [24, 16, 14], sat(laceWave * 0.92));
          rowPts.push([centerX + s * lx, y, z, col[0], col[1], col[2]]);
        }
        resampleRowArc3D(rowPts, 1.4, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
      }

      for (let y = 0; y <= 23; y += 2.0) {
        const groove = bell((y - 22.5) / 1.8) + bell((y - 2.5) / 1.6) * 0.6;
        const c = mixRGB(sneakerSole, [110, 108, 106], sat(groove * 0.78));
        for (const sideU of [-1, 1]) {
          const wallPts = [];
          for (let t = 0; t <= 1.0001; t += 1 / 64) {
            const [cxOff, hw, , bz, , tz] = evalShoe(t);
            const lx = cxOff + (hw + 1.5) * sideU;
            const zSole = mix(bz, tz, 0.35);
            wallPts.push([centerX + s * lx, y, zSole, c[0], c[1], c[2]]);
          }
          resampleRowArc3D(wallPts, 1.65, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
        }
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
          resampleRowArc3D(capPts, 1.6, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
        }
      }

      for (let t = 0; t <= 1.0001; t += 1 / 48) {
        const [cxOff, hw, , bz, , tz] = evalShoe(t);
        const zSole = mix(bz, tz, 0.35);
        const soleRow = [];
        for (let i = 0; i < 32; i++) {
          const u = (i / 31) * 2 - 1;
          soleRow.push([centerX + s * (cxOff + hw * u), 0.5, zSole, 212, 212, 208]);
        }
        resampleRowArc3D(soleRow, 1.85, (px, py, pz, r, g, bCol, pitch) => put(px, py, pz, r, g, bCol, pitch, shoeLayer));
      }
    }
  }
}
