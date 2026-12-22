// Pés masculinos contínuos (Aquiles -> calcâneo -> arco -> metatarso -> 5 dedos separados com unhas SDF)
// + Chinelos 3D ergonômicos da Folha 1 (solado + tiras em Y passando entre o hálux e o 2º dedo)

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

// Trajetória longitudinal do pé direito (em mm relativos ao eixo x = ±86 mm, piso Y = 0)
// [t, cxOff, halfW, bordaY, bordaZ, dorsoY, dorsoZ, plantaY, plantaZ]
const FOOT_SWEEP = [
  [0.00,  0.0, 28.5, 108, -18, 108,  15, 108, -53], // Tornozelo (casa com perna em ±123 mm!)
  [0.10,  0.2, 31.0,  82, -22,  84,  18,  78, -54], // Aquiles / maléolos
  [0.20,  0.4, 34.5,  54, -26,  66,  24,  52, -58], // Transição calcâneo
  [0.32,  0.6, 36.5,  30, -28,  58,  34,  28, -62], // Calcâneo posterior
  [0.44,  0.5, 37.0,  14, -18,  50,  48,   3, -52], // Apoio de calcanhar (Y ~ 0..3)
  [0.54,  0.0, 38.0,  13,   6,  44,  68,   2, -26], // Médio-pé / início arco
  [0.64, -0.5, 40.5,  14,  34,  40,  88,   4,   8], // Arco longitudinal
  [0.74, -1.0, 44.5,  15,  62,  35, 108,   2,  42], // Ante-pé proximal
  [0.85, -1.5, 47.0,  14,  88,  29, 126,   1,  74], // Metatarso / bola do pé (apoiada em Y=1)
  [0.94, -1.8, 44.5,  12, 108,  24, 134,   3, 102], // Base dos dedos
  [1.00, -2.0, 38.0,  11, 122,  18, 132,   8, 120], // Fechamento interdigital
];

// 5 dedos do pé direito (em espaço local cx = +86 mm: interno = hálux na esquerda do pé, externo = mínimo à direita)
// [cxRoot, cxTip, zStart, zEnd, halfW, dorsY, plantY]
const TOES = [
  { name: 'halux',  cx0: -28.0, cx1: -31.5, z0: 108, z1: 158, hw: 13.5, dy: 25.0, py: 2.0 },
  { name: 'segundo',cx0:  -7.5, cx1:  -9.0, z0: 112, z1: 155, hw:  8.8, dy: 23.0, py: 2.0 },
  { name: 'terc',   cx0:   9.0, cx1:   9.5, z0: 109, z1: 148, hw:  7.8, dy: 21.5, py: 2.0 },
  { name: 'quarto', cx0:  23.5, cx1:  25.0, z0: 104, z1: 140, hw:  7.2, dy: 20.0, py: 2.5 },
  { name: 'minimo', cx0:  36.5, cx1:  38.5, z0:  96, z1: 129, hw:  6.2, dy: 17.5, py: 3.0 },
];

export function buildMaleFeetAndFlipFlops(put, medidas) {
  const pal = medidas.palette;
  const skin = pal.skinBase;
  const paintSkin = (luz, warm = 0) => [
    clamp(skin[0] + luz + warm * 6, 95, 255),
    clamp(skin[1] + luz * 0.92 - warm * 9, 72, 245),
    clamp(skin[2] + luz * 0.84 - warm * 10, 58, 228),
  ];

  const evalFoot = compileTablePchip(FOOT_SWEEP);
  const uCtrl = [-1, -0.86, -0.62, -0.30, 0, 0.30, 0.62, 0.86, 1];
  const uShape = buildPchip(uCtrl, [-1, -0.955, -0.76, -0.40, 0, 0.40, 0.76, 0.955, 1]);
  const dorsoH = buildPchip([-1, -0.82, -0.56, -0.22, 0.12, 0.48, 0.80, 1], [0, 0.40, 0.72, 0.92, 1.0, 0.90, 0.54, 0]);
  const soleH = buildPchip([-1, -0.80, -0.50, 0, 0.52, 0.82, 1], [0, 0.54, 0.90, 1.0, 0.88, 0.48, 0]);

  for (const s of [-1, 1]) {
    const isL = s < 0;
    const footLayer = isL ? 'peL' : 'peR';
    const nailLayer = isL ? 'unhasPeL' : 'unhasPeR';
    const flipLayer = isL ? 'chineloL' : 'chineloR';
    const centerX = s * Math.abs(RIG_META.ankleL[0]); // -123 mm (L) e +123 mm (R)!

    // =========================================================================
    // 1. PÉ DESCALÇO CONTÍNUO (Aquiles -> Calcanhar -> Arco -> Dorso -> Sola)
    // =========================================================================
    for (let t = 0; t <= 1.0001; t += 1 / 118) {
      const [cxOff, hw, by, bz, dy, dz, py, pz] = evalFoot(t);
      const colSteps = 68;

      for (const isDors of [true, false]) {
        const cy = isDors ? dy : py;
        const cz = isDors ? dz : pz;
        const hSpline = isDors ? dorsoH : soleH;
        const rowPts = [];

        for (let i = 0; i < colSteps; i++) {
          const u = (i / (colSteps - 1)) * 2 - 1;
          const U = evalPchip(uShape, u);
          const h = evalPchip(hSpline, u);

          // X em espaço local do pé direito (+U = lateral externa, -U = lado medial/hálux)
          let lx = cxOff + hw * U;
          let y = mix(by, cy, h);
          let z = mix(bz, cz, h);

          // Avanço assimétrico do 1º metatarso em relação ao 5º
          z += fade((t - 0.55) / 0.35) * (-9.0 * U - 3.5 * U * U);
          y -= fade((t - 0.65) / 0.25) * 1.5 * U;

          // Maléolo medial (mais alto) e lateral
          const mal = bell((y - 78 + 5 * U) / 11) * bell((Math.abs(U) - 0.94) / 0.14);
          lx += 3.2 * mal * U;

          // Cavidade real do arco plantar medial (lado -U)
          const arch = bell((t - 0.64) / 0.16) * fade((0.25 - U) / 0.85);
          lx += 7.5 * arch;
          if (!isDors) {
            y += 14.5 * arch * bell((U + 0.50) / 0.48);
          }

          // Tendões extensores sutis no peito do pé
          let luz = isDors ? 4 - 16 * fade((Math.abs(U) - 0.72) / 0.28) : -14 - 12 * fade((Math.abs(U) - 0.65) / 0.35);
          if (isDors && t > 0.35 && t < 0.92) {
            for (const tx of [-0.52, -0.22, 0.05, 0.32, 0.56]) {
              const td = bell((U - tx) / 0.07) * bell((t - 0.68) / 0.20);
              y += 1.4 * td;
              luz += 6 * td;
            }
          }
          luz += 8 * mal - 16 * bell((y - 84) / 10) * bell((Math.abs(U) - 0.78) / 0.15);

          const wx = centerX + s * lx;
          const [r, g, bCol] = paintSkin(luz, isDors ? 0.12 : 0.42);
          rowPts.push([wx, y, z, r, g, bCol]);
        }

        resampleRowArc3D(rowPts, 1.35, (px, pyOut, pzOut, r, g, bCol, pitch) => {
          put(px, pyOut, pzOut, r, g, bCol, pitch, footLayer);
        });
      }
    }

    // =========================================================================
    // 2. 5 DEDOS SEPARADOS DO PÉ + UNHAS EMBUTIDAS POR SDF
    // =========================================================================
    for (const toe of TOES) {
      const steps = 38;
      for (let k = 0; k <= steps; k++) {
        const q = k / steps;
        const cx = mix(toe.cx0, toe.cx1, q);
        const cz = mix(toe.z0, toe.z1, q);
        const arch = Math.sin(q * Math.PI);
        const hw = toe.hw * evalPchip(buildPchip([0, 0.45, 0.85, 1], [0.95, 1.0, 0.88, 0.35]), q);
        const colSteps = 26;

        for (const isDors of [true, false]) {
          const rowPts = [];
          const nailPts = [];
          for (let i = 0; i < colSteps; i++) {
            const u = (i / (colSteps - 1)) * 2 - 1;
            const U = evalPchip(uShape, u);
            const h = evalPchip(isDors ? dorsoH : soleH, u);
            const midY = mix(toe.dy * 0.48, toe.dy * 0.42, q);
            const yTop = toe.dy - 5.5 * q * q + 1.8 * arch;
            const yBot = toe.py + 2.5 * Math.pow(q, 3);
            let y = mix(midY, isDors ? yTop : yBot, h);
            let z = cz + (isDors ? 0 : -1.5) * h;
            const lx = cx + hw * U;

            let luz = isDors ? 2 - 14 * fade((Math.abs(u) - 0.65) / 0.35) : -14 - 12 * fade((Math.abs(u) - 0.60) / 0.40);
            luz -= 16 * bell((q - 0.42) / 0.12) * (isDors ? 0.6 : 1.0);

            // SDF de unha dorsal embutida no dedo
            let isNail = false;
            let nailCol = null;
            if (isDors && q >= 0.46 && q <= 0.91) {
              const qt = (q - 0.69) / 0.16;
              const qu = u / 0.64;
              const sdf = Math.pow(qt, 4) + Math.pow(qu, 4);
              const trench = bell((sdf - 1.04) / 0.25);
              const plate = fade((1.0 - sdf) / 0.18);
              if (plate > 0.05) {
                isNail = true;
                y += 1.0 * plate - 0.4 * trench;
                const tip = fade((qt - 0.45) / 0.40);
                const glint = bell((qu + 0.22) / 0.24) * bell(qt / 0.6);
                let nc = mixRGB([244, 200, 178], [254, 238, 224], tip * 0.72);
                nc = mixRGB(nc, [255, 252, 248], glint * 0.58);
                nc = mixRGB(nc, [172, 118, 98], trench * 0.58);
                nailCol = nc;
              } else {
                y -= 0.4 * trench;
                luz -= 16 * trench;
              }
            }

            const wx = centerX + s * lx;
            if (isNail && nailCol) {
              nailPts.push([wx, y, z, nailCol[0], nailCol[1], nailCol[2]]);
            } else {
              const [r, g, bCol] = paintSkin(luz, 0.35);
              rowPts.push([wx, y, z, r, g, bCol]);
            }
          }
          if (rowPts.length) {
            resampleRowArc3D(rowPts, 1.05, (px, pyOut, pzOut, r, g, bCol, pitch) => {
              put(px, pyOut, pzOut, r, g, bCol, pitch, footLayer);
            });
          }
          if (nailPts.length) {
            resampleRowArc3D(nailPts, 0.85, (px, pyOut, pzOut, r, g, bCol, pitch) => {
              put(px, pyOut, pzOut, r, g, bCol, pitch, nailLayer);
            });
          }
        }
      }
    }

    // =========================================================================
    // 3. CHINELO 3D DA FOLHA 1 (Solado anatômico + Tiras em Y entre hálux e 2º dedo)
    // =========================================================================
    const soleTable = [
      [0.00, -1, 39.5, -72], // Borda posterior do calcanhar
      [0.14,  0, 42.5, -42],
      [0.34,  1, 43.0,   0],
      [0.56,  0, 47.0,  52],
      [0.78, -2, 51.0, 108], // Ante-pé largo
      [0.92, -3, 47.5, 146],
      [1.00, -5, 24.0, 170], // Biqueira arredondada à frente dos dedos
    ];
    const evalSole = compileTablePchip(soleTable);

    // Sola acolchoada + borda lateral chanfrada (y = -11 .. +1.8 mm)
    for (let t = 0; t <= 1.0001; t += 1 / 78) {
      const [cxS, hwS, zS] = evalSole(t);
      const rowTop = [];
      const rowBot = [];
      for (let i = 0; i < 44; i++) {
        const u = (i / 43) * 2 - 1;
        const edge = smooth(0.84, 1.0, Math.abs(u));
        const lx = cxS + hwS * u - 5 * Math.sin(t * Math.PI) * (u < 0 ? 0.6 : 0);
        const wx = centerX + s * lx;
        const rimShade = 1 - 0.34 * edge;
        const colTop = pal.flipSole.map(v => v * (1 - 0.14 * edge));
        const colBot = pal.flipFlop.map(v => v * rimShade);
        rowTop.push([wx, 1.5 - 3.5 * edge, zS, colTop[0], colTop[1], colTop[2]]);
        rowBot.push([wx, -10.5 + 2.5 * edge, zS, colBot[0], colBot[1], colBot[2]]);
      }
      resampleRowArc3D(rowTop, 1.65, (px, pyOut, pzOut, r, g, bCol, pitch) => put(px, pyOut, pzOut, r, g, bCol, pitch, flipLayer));
      resampleRowArc3D(rowBot, 1.85, (px, pyOut, pzOut, r, g, bCol, pitch) => put(px, pyOut, pzOut, r, g, bCol, pitch, flipLayer));
    }

    // Parede perimetral do solado para visualização de perfil 100% fechada
    for (let t = 0; t <= 1.0001; t += 1 / 90) {
      const [cxS, hwS, zS] = evalSole(t);
      for (const sideU of [-1, 1]) {
        const lx = cxS + hwS * sideU - 5 * Math.sin(t * Math.PI) * (sideU < 0 ? 0.6 : 0);
        const wx = centerX + s * lx;
        for (let yRim = -9.5; yRim <= 0.5; yRim += 1.8) {
          const band = yRim > -3.5 ? 1.15 : 0.92;
          put(wx, yRim, zS, pal.flipFlop[0] * band, pal.flipFlop[1] * band, pal.flipFlop[2] * band, 1.7, flipLayer);
        }
      }
    }

    // Tiras em Y ergonômicas passando por cima do peito do pé e entrando entre hálux (-30) e 2º dedo (-8) -> lx = -19!
    for (const branch of [-1, 1]) {
      // branch -1 = tira medial (vai até borda medial -36, z=32); branch +1 = tira lateral (vai até +42, z=28)
      const strapCurve = [
        [0.00, -19.0,  2.5, 110.0], // Poste vertical entre hálux e 2º dedo
        [0.14, -19.0, 27.5, 110.0], // Topo da forquilha em Y
        [0.42, branch < 0 ? -27.5 :  8.5, 41.5,  86.0], // Passa limpo sobre o dorso sem cortar pele
        [0.74, branch < 0 ? -36.5 : 32.0, 28.0,  56.0], // Curva lateral descendo ao solado
        [1.00, branch < 0 ? -39.0 : 41.5,  0.0,  32.0], // Encaixe na lateral da sola
      ];
      const evalStrap = compileTablePchip(strapCurve);
      for (let t = 0; t <= 1.0001; t += 1 / 72) {
        const [sx, sy, sz] = evalStrap(t);
        const strapPts = [];
        for (let w = -5.5; w <= 5.5; w += 1.1) {
          for (let h = -2.0; h <= 2.4; h += 1.4) {
            const normalTilt = branch * 0.35;
            const lx = sx + w * 0.85;
            const ly = sy + h + Math.abs(w) * -0.14;
            const lz = sz + w * normalTilt * 0.45;
            const hi = 1.12 - 0.18 * (Math.abs(w) / 5.5) - 0.10 * (h < 0 ? 1 : 0);
            strapPts.push([
              centerX + s * lx,
              ly,
              lz,
              pal.flipFlop[0] * hi,
              pal.flipFlop[1] * hi,
              pal.flipFlop[2] * hi,
            ]);
          }
        }
        resampleRowArc3D(strapPts, 1.35, (px, pyOut, pzOut, r, g, bCol, pitch) => {
          put(px, pyOut, pzOut, r, g, bCol, pitch, flipLayer);
        });
      }
    }
  }
}
