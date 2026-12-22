// Mãos masculinas articuláveis em duas folhas assimétricas (dorso firme + polpa palmar),
// com pregas da palma, tendões, nós dos dedos e unhas embutidas por SDF (zero placas flutuantes).
// Orientação fiel às duas folhas: palmas abertas voltadas à frente (+Z) e polegares laterais (±X).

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
} from './math-pchip.mjs';

// Comprimento ao longo de cada raio [0..1] -> [eixoLocalX, eixoLocalY, eixoLocalZ, raioLat, espDorso, espPalma]
// Eixo local da mão direita (s = +1): origem no centro do punho [282, 962, 16]
//  +dx = lateral (polegar), -dx = ulnar (mínimo), -dy = para baixo (dedos), +dz = palmar (+Z frente)
const PALM_TABLE = [
  // t, cx,  dy,   dz,   halfW, hPalm(+Z), hDors(-Z), tilt
  [0.00,  0,   8,    0,   27.5,   22.0,     17.0,     0.0], // Punho (casa exata com corpo-masculino!)
  [0.18,  2, -16,   -1,   28.5,   18.5,     15.0,     1.5], // Carpo
  [0.42,  4, -40,   -2,   34.5,   17.5,     13.0,     2.8], // Palma média / base tenar
  [0.68,  3, -66,   -3,   39.5,   16.0,     12.5,     3.2], // Cabeças dos metacarpos
  [0.86,  0, -84,   -4,   36.0,   12.0,     10.0,     2.0], // Comissura interdigital
  [1.00, -4, -93,   -4,   28.0,    5.5,      5.0,     0.0], // Fechamento limpo entre médio e anelar
];

// 5 Raios em espaço local da mão direita (dx, dy, dz, halfW, hPalm, hDors)
// Polegar sai para fora (+dx); indicador, médio, anelar e mínimo descem abrindo em leque!
const FINGERS = [
  {
    name: 'polegar',
    // Polegar aponta lateralmente para fora e levemente para a frente
    table: [
      [0.00, 26, -24,  5, 13.0, 12.0, 10.5],
      [0.24, 42, -40, 10, 11.2, 10.5,  9.5],
      [0.52, 57, -58, 12,  9.8,  9.2,  8.6],
      [0.78, 69, -74, 13,  8.8,  8.2,  7.8],
      [0.93, 76, -84, 13,  7.2,  6.2,  6.0],
      [1.00, 79, -89, 13,  2.2,  2.2,  2.2],
    ],
    jointTs: [0.30, 0.66],
    nailAnchor: 0.74,
    curlAxis: [-0.62, 0.55, 0.56],
  },
  {
    name: 'indicador',
    table: [
      [0.00, 29, -82, -2, 10.0, 9.6, 8.8],
      [0.26, 36, -106, 0,  9.4, 9.0, 8.2],
      [0.55, 43, -130, 1,  8.5, 8.2, 7.6],
      [0.82, 48, -151, 2,  7.6, 7.2, 6.8],
      [0.94, 51, -161, 2,  6.2, 5.4, 5.2],
      [1.00, 52, -166, 2,  2.0, 2.0, 2.0],
    ],
    jointTs: [0.36, 0.68],
    nailAnchor: 0.77,
    curlAxis: [0.96, 0.22, 0.16],
  },
  {
    name: 'medio',
    table: [
      [0.00, 11, -86, -3, 10.4, 10.0, 9.2],
      [0.26, 13, -114, -1,  9.8,  9.4, 8.6],
      [0.55, 15, -142,  0,  8.8,  8.4, 7.8],
      [0.82, 17, -166,  1,  7.8,  7.4, 7.0],
      [0.94, 18, -177,  1,  6.4,  5.6, 5.2],
      [1.00, 18, -182,  1,  2.0,  2.0, 2.0],
    ],
    jointTs: [0.36, 0.68],
    nailAnchor: 0.78,
    curlAxis: [0.98, 0.08, 0.14],
  },
  {
    name: 'anelar',
    table: [
      [0.00, -8, -84, -4,  9.8, 9.4, 8.6],
      [0.26, -11, -110, -2, 9.2, 8.8, 8.0],
      [0.55, -13, -136, -1, 8.2, 7.8, 7.4],
      [0.82, -15, -158,  0, 7.3, 7.0, 6.6],
      [0.94, -16, -168,  0, 6.0, 5.2, 4.8],
      [1.00, -16, -173,  0, 2.0, 2.0, 2.0],
    ],
    jointTs: [0.36, 0.68],
    nailAnchor: 0.77,
    curlAxis: [0.98, -0.06, 0.14],
  },
  {
    name: 'minimo',
    table: [
      [0.00, -25, -77, -6,  8.4, 8.2, 7.6],
      [0.26, -32, -98,  -4,  7.8, 7.6, 7.0],
      [0.55, -38, -118, -3,  7.0, 6.8, 6.4],
      [0.82, -43, -135, -2,  6.2, 6.0, 5.8],
      [0.94, -45, -143, -2,  5.0, 4.6, 4.4],
      [1.00, -46, -147, -2,  1.8, 1.8, 1.8],
    ],
    jointTs: [0.36, 0.68],
    nailAnchor: 0.75,
    curlAxis: [0.95, -0.22, 0.18],
  },
];

export function buildMaleHands(put, medidas) {
  const skin = medidas.palette.skinBase;
  const paintSkin = (luz, warm = 0) => [
    clamp(skin[0] + luz + warm * 6, 95, 255),
    clamp(skin[1] + luz * 0.92 - warm * 9, 72, 245),
    clamp(skin[2] + luz * 0.84 - warm * 10, 58, 228),
  ];

  // Perfis assimétricos de seção (dorso firme com quina lateral para leito ungueal vs almofada palmar gordinha)
  const uCtrl = [-1, -0.94, -0.68, -0.30, 0.14, 0.56, 0.90, 1];
  const dorsalProf = buildPchip(uCtrl, [0, 0.44, 0.85, 0.97, 1.0, 0.91, 0.56, 0]);
  const palmarProf = buildPchip(uCtrl, [0, -0.36, -0.72, -0.96, -1.0, -0.87, -0.44, 0]);

  const handMeta = { left: { fingers: [] }, right: { fingers: [] } };

  for (const s of [-1, 1]) {
    const isL = s < 0;
    const handLayer = isL ? 'maoL' : 'maoR';
    const nailLayer = isL ? 'unhasMaoL' : 'unhasMaoR';
    const wrist = isL ? RIG_META.wristL : RIG_META.wristR; // [±282, 962, 16]

    // Torção natural leve da palma (frente +Z virada suavemente para dentro ~18°)
    const yaw = -s * 0.28;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const toWorld = (lx, ly, lz) => {
      const rx = lx * cy + lz * sy;
      const rz = -lx * sy + lz * cy;
      return [wrist[0] + s * rx, wrist[1] + ly, wrist[2] + rz];
    };

    // -----------------------------------------------------------------------
    // A. PALMA MASCULINA (Dorso -Z local / Palma +Z local)
    // -----------------------------------------------------------------------
    const evalPalm = compileTablePchip(PALM_TABLE);
    for (let t = 0; t <= 1.0001; t += 1 / 72) {
      const [cx, dy, dz, halfW, hPalm, hDors, tilt] = evalPalm(t);
      const rowSteps = 58;

      for (const isPalmFace of [true, false]) {
        const rowPts = [];
        for (let i = 0; i < rowSteps; i++) {
          const rawT = (i / (rowSteps - 1)) * 2 - 1;
          const u = rawT * (1.42 - 0.42 * rawT * rawT); // concentra pontos nas bordas laterais
          const lx = cx + halfW * u;
          const prof = evalPchip(isPalmFace ? palmarProf : dorsalProf, u);
          // Lembre: palmarProf é negativo; aqui +dz é palmar (+Z) e -dz é dorsal (-Z)!
          let lz = dz + (isPalmFace ? -prof * hPalm : -prof * hDors) + tilt * u * 0.35;
          let ly = dy;

          const edge = sat((Math.abs(u) - 0.65) / 0.35);
          let luz = isPalmFace ? (-4 - 14 * edge + 3 * u) : (2 - 15 * edge - 3 * u);
          let warm = bell((t - 0.85) / 0.22) * 0.5;

          if (isPalmFace) {
            // Almofada tenar (base do polegar) + hipotenar + pregas da palma!
            const thenar = bell((lx - 18) / 14) * bell((dy + 42) / 22);
            const hypo = bell((lx + 22) / 11) * bell((dy + 48) / 24);
            lz += 4.2 * thenar + 2.8 * hypo - 2.0 * bell(lx / 14) * bell((dy + 52) / 16);
            const lifeLine = bell((lx - (16 - 0.015 * (dy + 32) ** 2)) / 1.3) * bell((dy + 44) / 22);
            const headLine = bell((dy + 54 - 0.14 * lx) / 1.4) * bell((lx - 4) / 24);
            const heartLine = bell((dy + 66 + 0.16 * lx) / 1.35) * bell((lx + 10) / 22);
            luz += 7 * thenar + 4 * hypo - 28 * lifeLine - 26 * headLine - 24 * heartLine;
          } else {
            // Tendões extensores e nós dos metacarpos no dorso
            for (const kx of [24, 9, -8, -22]) {
              const dxTendon = lx - mix(kx * 0.48, kx, t);
              const tendon = bell(dxTendon / 3.0) * bell((t - 0.55) / 0.28);
              const knuckle = bell((lx - kx) / 6.2) * bell((t - 0.84) / 0.10);
              lz -= 1.3 * tendon + 2.5 * knuckle;
              luz += 6 * tendon + 10 * knuckle - 16 * bell((lx - kx + 4.5) / 1.8) * bell((t - 0.84) / 0.08);
            }
          }

          const [wx, wy, wz] = toWorld(lx, ly, lz);
          const [r, g, bCol] = paintSkin(luz, warm);
          rowPts.push([wx, wy, wz, r, g, bCol]);
        }
        resampleRowArc3D(rowPts, 1.45, (px, py, pz, r, g, bCol, pitch) => {
          put(px, py, pz, r, g, bCol, pitch, handLayer);
        });
      }
    }

    // -----------------------------------------------------------------------
    // B. 5 DEDOS MASCULINOS COM PREGAS INTERFALÂNGICAS E UNHAS EMBUTIDAS POR SDF
    // -----------------------------------------------------------------------
    for (let fIdx = 0; fIdx < FINGERS.length; fIdx++) {
      const f = FINGERS[fIdx];
      const evalF = compileTablePchip(f.table);

      const knuckleLocal = evalF(0.05);
      const [kx, ky, kz] = toWorld(knuckleLocal[0], knuckleLocal[1], knuckleLocal[2]);
      const axis = f.curlAxis;
      const axisW = [
        s * (axis[0] * cy + axis[2] * sy),
        axis[1],
        -axis[0] * sy + axis[2] * cy,
      ];
      const targetList = isL ? handMeta.left.fingers : handMeta.right.fingers;
      targetList.push({ name: f.name, knuckle: [kx, ky, kz], axis: axisW });

      const fSteps = f.name === 'polegar' ? 76 : 84;
      for (let step = 0; step <= fSteps; step++) {
        const t = step / fSteps;
        const [cx, cyF, cz, hw, hp, hd] = evalF(t);
        const colSteps = 34;

        for (const isPalmFace of [true, false]) {
          const rowPts = [];
          const nailPts = [];
          for (let i = 0; i < colSteps; i++) {
            const rawT = (i / (colSteps - 1)) * 2 - 1;
            const u = rawT * (1.38 - 0.38 * rawT * rawT);
            const prof = evalPchip(isPalmFace ? palmarProf : dorsalProf, u);

            // Direção radial do dedo (no polegar, dorso vira um pouco mais lateral/para trás!)
            const thumbTilt = f.name === 'polegar' ? 0.55 : 0.0;
            const nx = u * hw;
            const nProf = isPalmFace ? -prof * hp : -prof * hd;
            let lx = cx + nx * Math.cos(thumbTilt) - nProf * Math.sin(thumbTilt) * 0.5;
            let ly = cyF;
            let lz = cz + nProf * Math.cos(thumbTilt) + nx * Math.sin(thumbTilt) * 0.4;

            const edge = sat((Math.abs(u) - 0.66) / 0.34);
            let luz = isPalmFace ? (-4 - 13 * edge + 2 * u) : (2 - 14 * edge - 2 * u);

            // Pregas articulares proximal e distal
            for (const jt of f.jointTs) {
              const jDist = (t - jt) / 0.032;
              if (isPalmFace) {
                luz -= 24 * bell(jDist) * fade((0.85 - Math.abs(u)) / 0.25);
              } else {
                luz -= 14 * bell(jDist) * fade((0.80 - Math.abs(u)) / 0.25);
                lz -= 0.7 * bell(jDist);
              }
            }

            // Campo de distância analítico (SDF) para UNHA EMBUTIDA no dorso distal!
            let isNail = false;
            let nailCol = null;
            if (!isPalmFace && t >= f.nailAnchor - 0.05 && t <= 0.97) {
              const qt = (t - (f.nailAnchor + 0.08)) / 0.11;
              const qu = u / 0.68;
              const sdf = Math.pow(qt, 4) + Math.pow(qu, 4);
              const trench = bell((sdf - 1.05) / 0.24);
              const plate = fade((1.02 - sdf) / 0.18);
              if (plate > 0.05) {
                isNail = true;
                lz -= (0.95 * plate - 0.45 * trench) * 0.9; // sulco cuticular + placa dorsal elevada
                const freeEdge = fade((qt - 0.52) / 0.35);
                const lunula = bell((qt + 0.65) / 0.28) * bell(qu / 0.65);
                const glint = bell((qu + 0.25) / 0.22) * bell((qt - 0.1) / 0.55);
                let nc = mixRGB([246, 206, 186], [254, 240, 228], Math.max(freeEdge * 0.78, lunula * 0.6));
                nc = mixRGB(nc, [255, 252, 248], glint * 0.62);
                nc = mixRGB(nc, [176, 122, 102], trench * 0.55);
                nailCol = nc;
              } else {
                lz += 0.45 * trench;
                luz -= 18 * trench;
              }
            }

            const [wx, wy, wz] = toWorld(lx, ly, lz);
            if (isNail && nailCol) {
              nailPts.push([wx, wy, wz, nailCol[0], nailCol[1], nailCol[2]]);
            } else {
              const [r, g, bCol] = paintSkin(luz, bell((t - 0.85) / 0.18) * 0.55);
              rowPts.push([wx, wy, wz, r, g, bCol]);
            }
          }
          if (rowPts.length) {
            resampleRowArc3D(rowPts, 1.15, (px, py, pz, r, g, bCol, pitch) => {
              put(px, py, pz, r, g, bCol, pitch, handLayer);
            });
          }
          if (nailPts.length) {
            resampleRowArc3D(nailPts, 0.95, (px, py, pz, r, g, bCol, pitch) => {
              put(px, py, pz, r, g, bCol, pitch, nailLayer);
            });
          }
        }
      }
    }
  }

  return handMeta;
}
