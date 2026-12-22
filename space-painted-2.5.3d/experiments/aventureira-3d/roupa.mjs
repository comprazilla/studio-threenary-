/**
 * Etapas 6 & 7 (pintura & camadas): Traje completo da Aventureira 3D — 100% REPINTADO PROCEDURALMENTE
 * ("papel vegetal"): zero cópia de pixels de PNG! Trama canelada da túnica verde/bege, debrum e costura
 * da lapela, sarja grafite da saia envelope + aba bege canelada, cinto trançado em espinha de peixe,
 * fivela e ponta V de latão envelhecido, bolsa de couro com botão metálico e faixas de linho nos pulsos.
 */
import {
  Pchip1D, PchipMulti, periodicSection, smooth, fade, bell, clamp, mix1, mix3,
} from './math_png.mjs';
import {
  PAL, fbm3, brushGrain, knitRibFactor, twillFactor, leatherBraidColor,
} from './pincel.mjs';

function closedTubeEmit(emit, name, rows, cols, posGrid, colGrid) {
  const nBody = rows * cols;
  const nTotal = nBody + 2;
  const pos = new Float64Array(nTotal * 3);
  const col = new Float64Array(nTotal * 3);
  pos.set(posGrid);
  col.set(colGrid);
  let x0 = 0, y0 = 0, z0 = 0, r0 = 0, g0 = 0, b0 = 0;
  let x1 = 0, y1 = 0, z1 = 0, r1 = 0, g1 = 0, b1 = 0;
  for (let c = 0; c < cols; c++) {
    const i0 = c * 3, i1 = ((rows - 1) * cols + c) * 3;
    x0 += posGrid[i0]; y0 += posGrid[i0 + 1]; z0 += posGrid[i0 + 2];
    r0 += colGrid[i0]; g0 += colGrid[i0 + 1]; b0 += colGrid[i0 + 2];
    x1 += posGrid[i1]; y1 += posGrid[i1 + 1]; z1 += posGrid[i1 + 2];
    r1 += colGrid[i1]; g1 += colGrid[i1 + 1]; b1 += colGrid[i1 + 2];
  }
  pos[nBody * 3] = x0 / cols; pos[nBody * 3 + 1] = y0 / cols; pos[nBody * 3 + 2] = z0 / cols;
  col[nBody * 3] = r0 / cols; col[nBody * 3 + 1] = g0 / cols; col[nBody * 3 + 2] = b0 / cols;
  pos[(nBody + 1) * 3] = x1 / cols; pos[(nBody + 1) * 3 + 1] = y1 / cols; pos[(nBody + 1) * 3 + 2] = z1 / cols;
  col[(nBody + 1) * 3] = r1 / cols; col[(nBody + 1) * 3 + 1] = g1 / cols; col[(nBody + 1) * 3 + 2] = b1 / cols;

  const nTris = (rows - 1) * cols * 2 + cols * 2;
  const tri = new Uint32Array(nTris * 3);
  let p = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      const a0 = r * cols + c, b0_ = r * cols + cn;
      const a1 = (r + 1) * cols + c, b1_ = (r + 1) * cols + cn;
      tri[p++] = a0; tri[p++] = b0_; tri[p++] = a1;
      tri[p++] = b0_; tri[p++] = b1_; tri[p++] = a1;
    }
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    tri[p++] = nBody; tri[p++] = cn; tri[p++] = c;
    tri[p++] = nBody + 1; tri[p++] = (rows - 1) * cols + c; tri[p++] = (rows - 1) * cols + cn;
  }
  emit(name, pos, col, 0, 0, tri);
}

export function buildRoupa(emit) {
  // =========================================================================
  // 1. TÚNICA ASSIMÉTRICA CANELADA (y = 548 .. 902 — 100% repintada com trama!)
  // =========================================================================
  const tunicTracks = new PchipMulti([
    [0.00, 108,  68,  74, -12, 602, 548],
    [0.10, 114,  82,  82, -10, 634, 578],
    [0.20, 116,  94,  86,  -7, 662, 622],
    [0.34, 114, 108,  88,  -2, 692, 668],
    [0.50, 106, 104,  84,   2, 732, 722],
    [0.65,  98,  94,  80,   4, 774, 770],
    [0.77,  96,  92,  82,   3, 814, 812],
    [0.89, 109,  95,  89,   0, 860, 858],
    [1.00, 127,  96,  96,  -4, 902, 896],
  ]);
  const kTunic = new Pchip1D([0, 0.28, 0.53, 0.72, 0.88, 0.96, 1], [0, 0.34, 0.64, 0.83, 0.956, 0.991, 1]);
  const fTunic = new Pchip1D([0, 0.28, 0.53, 0.72, 0.88, 0.96, 1], [1, 0.965, 0.866, 0.708, 0.437, 0.184, 0]);
  const vNeckScoop = new Pchip1D([0, 0.14, 0.28, 0.40, 0.52, 0.66, 1], [1.0, 0.94, 0.78, 0.46, 0.16, 0.02, 0.0]);

  for (const side of [-1, 1]) {
    const sk = side < 0 ? 'L' : 'R';
    for (const face of [1, -1]) {
      const fk = face > 0 ? 'F' : 'B';
      const nV = 98, nU = 56;
      const pos = new Float64Array(nV * nU * 3);
      const col = new Float64Array(nV * nU * 3);

      for (let iv = 0; iv < nV; iv++) {
        const v = iv / (nV - 1);
        const [w, df, db, axis, yc, ys] = tunicTracks.eval(v);
        const shoulderZone = 1 - fade((v - 0.18) / 0.16);
        for (let iu = 0; iu < nU; iu++) {
          const u = iu / (nU - 1);
          const k = kTunic.eval(u);
          let f = fTunic.eval(u);
          f = mix1(f, Math.pow(Math.max(0, 1 - Math.pow(u, 2.8)), 0.75), shoulderZone * 0.40);
          const absX = k * w;
          const x = side * absX;
          const openW = mix1(vNeckScoop.eval(k), f, fade((v - 0.14) / 0.18));
          const vNotch = (face > 0) ? 14.0 * bell(absX / 9.5) * (1 - fade(v / 0.14)) : 0;
          let y = mix1(ys, yc, openW) + vNotch;
          if (face < 0) {
            const backNeck = 12.0 * (1 - fade(k / 0.42)) * (1 - fade(v / 0.18));
            y = mix1(548 + backNeck, 898, v);
          }

          // Linha diagonal da lapela bege cruzada: vai de (x=+50, y=550) até (x=-74, y=804)
          const diagRightLapel = 50 - (y - 550) * (124 / 254);
          // Linha diagonal da lapela verde esquerda: vai de (x=-48, y=550) até (x=+4, y=674)
          const diagLeftLapel = -48 + (y - 550) * (52 / 124);

          const aboveBelt = smooth((808 - y) / 10);
          const beigeOverlap = (face > 0) ? smooth((x - diagRightLapel) / 4.2) * aboveBelt : 0;
          const lapelCrease = (face > 0) ? bell((x - diagRightLapel) / 4.5) * aboveBelt : 0;
          const peplumFlare = 4.5 * smooth((y - 855) / 36);
          const bustSculpt = (face > 0) ? (8.0 * bell((absX - 50) / 40) * bell((y - 688) / 38) - 4.0 * bell(absX / 16) * bell((y - 685) / 40)) : 0;
          const topSeal = (1 - fade(v / 0.045)) * smooth((k - 0.38) / 0.08);
          const depthMult = mix1(1.0, 0.12, topSeal);
          const lift = 3.0 * beigeOverlap + peplumFlare + bustSculpt + 1.8 * bell((y - 896) / 4.5);
          const z = axis + face * f * ((face > 0 ? df : db) + lift) * depthMult;
          const wx = x + side * Math.pow(k, 4) * peplumFlare * 0.65;

          // --- PINTURA 100% PROCEDURAL DA TÚNICA ---
          const rib = knitRibFactor(wx, y, z, 1.55);
          const lit = clamp(0.32 + 0.68 * f + 0.16 * bustSculpt / 8.0, 0, 1);
          const underBustShade = (face > 0) ? 0.24 * bell((y - 742) / 24) * bell((absX - 42) / 44) : 0;
          const waistShade = 0.22 * bell((y - 818) / 30);
          const foldWave = 0.04 * Math.sin(wx * 0.16 + y * 0.045) * smooth((y - 710) / 110);

          let rgb;
          if (face > 0) {
            // 1. Base verde-petróleo canelado (lado esquerdo + peplum abaixo do cinto)
            let teal = mix3(PAL.tealDeep, PAL.tealMid, smooth(lit));
            teal = mix3(teal, PAL.tealLit, smooth((lit - 0.55) / 0.45) * 0.72);
            // Borda/lapela verde dupla à esquerda
            const greenTrimBand = smooth((x - (diagLeftLapel - 26)) / 3.2) * smooth((diagLeftLapel - x) / 3.2) * smooth((682 - y) / 10);
            const greenStitch = bell((x - (diagLeftLapel - 25)) / 1.8) * smooth((682 - y) / 10);
            teal = mix3(teal, PAL.tealLit, 0.24 * greenTrimBand);
            teal = mix3(teal, PAL.tealDeep, 0.38 * greenStitch);

            // 2. Painel interno bege no decote V (entre as duas lapelas diagonais, acima de y = 668)
            const inInnerV = smooth((x - diagLeftLapel) / 3.5) * smooth((diagRightLapel - x) / 3.5) * smooth((668 - y) / 10);
            const vNotchRim = bell((v - 0.015) / 0.025) * smooth((42 - absX) / 12);
            let innerBeige = mix3(PAL.beigeMid, PAL.beigeLit, 0.65 * lit);
            innerBeige = mix3(innerBeige, PAL.beigeDeep, 0.32 * vNotchRim);

            // 3. Lapela direita bege canelada (cruza diagonalmente sobre o verde!)
            let beige = mix3(PAL.beigeDeep, PAL.beigeMid, smooth(lit));
            beige = mix3(beige, PAL.beigeLit, smooth((lit - 0.42) / 0.55) * 0.78);
            // Faixa de lapela dobrada (~28px junto à borda diagonal) com costura limpa!
            const lapelBand = smooth((x - diagRightLapel) / 2.8) * smooth(((diagRightLapel + 30) - x) / 3.2) * aboveBelt;
            const lapelStitch = bell((x - (diagRightLapel + 29)) / 1.9) * aboveBelt;
            beige = mix3(beige, PAL.beigeLit, 0.22 * lapelBand);
            beige = mix3(beige, PAL.beigeDeep, 0.42 * lapelStitch);

            // Debrum fino bege na cava esquerda (detalhe fiel à referência!)
            const leftArmTrim = (side < 0) ? smooth((k - 0.88) / 0.08) * smooth((688 - y) / 16) : 0;

            rgb = mix3(teal, innerBeige, inInnerV);
            rgb = mix3(rgb, beige, beigeOverlap);
            rgb = mix3(rgb, PAL.beigeMid, 0.78 * leftArmTrim);

            // Sombra projetada da lapela bege sobre o verde + sombra sob busto e cintura + trama canelada!
            const castLapel = bell((x - (diagRightLapel - 4.5)) / 4.2) * aboveBelt;
            const peplumHem = bell((y - 896) / 3.8);
            const sh = (1 - 0.24 * castLapel - 0.10 * lapelCrease - underBustShade - waistShade - 0.14 * peplumHem + foldWave) * rib;
            rgb = [rgb[0] * sh, rgb[1] * sh, rgb[2] * sh];
          } else {
            // Costas: malha canelada verde-petróleo limpa com alça direita bege e debrum fino na cava!
            let backCol = mix3(PAL.tealDeep, PAL.tealMid, 0.35 + 0.55 * f);
            backCol = mix3(backCol, PAL.tealLit, smooth((f - 0.65) / 0.35) * 0.42);
            const spineShade = 0.12 * bell(absX / 18) * bell((y - 700) / 120);
            const rightShoulderBeige = (side > 0) ? (1 - fade((y - 574) / 34)) * smooth((k - 0.38) / 0.12) : 0;
            const armholeTrim = smooth((k - 0.88) / 0.09) * smooth((690 - y) / 16);
            backCol = mix3(backCol, PAL.beigeMid, Math.max(rightShoulderBeige, armholeTrim * 0.75));
            const sh = (0.94 - spineShade - waistShade * 0.85) * rib;
            rgb = [backCol[0] * sh, backCol[1] * sh, backCol[2] * sh];
          }

          const idx = (iv * nU + iu) * 3;
          pos[idx] = wx; pos[idx + 1] = y; pos[idx + 2] = z;
          col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
        }
      }
      emit('tunica.' + sk + fk, pos, col, nV, nU);
    }
  }

  // =========================================================================
  // 2. SHORTS GRAFITE ATLÉTICO (y = 955 .. 1148 — 100% repintado com sarja e barra!)
  // =========================================================================
  const shortsTrack = new PchipMulti([
    [955,   0, 128, -8, 76, 86],
    [1010,  4, 136, -8, 78, 86],
    [1055,  8, 139, -6, 75, 78],
    [1100, 14, 141, -4, 70, 72],
    [1135, 17, 140, -4, 66, 68],
    [1148, 18, 139, -4, 65, 67],
  ]);
  const kLeg = new Pchip1D([0, 0.10, 0.25, 0.50, 0.75, 0.92, 1], [0, 0.04, 0.18, 0.50, 0.82, 0.97, 1]);
  const fLeg = new Pchip1D([0, 0.10, 0.25, 0.50, 0.75, 0.92, 1], [0, 0.42, 0.82, 1.0, 0.82, 0.42, 0]);
  const fHip = new Pchip1D([0, 0.22, 0.50, 0.78, 0.94, 1], [1, 0.98, 0.92, 0.70, 0.28, 0]);

  for (const side of [-1, 1]) {
    const sk = side < 0 ? 'L' : 'R';
    for (const face of [1, -1]) {
      const fk = face > 0 ? 'F' : 'B';
      const nV = 44, nU = 42;
      const pos = new Float64Array(nV * nU * 3);
      const col = new Float64Array(nV * nU * 3);
      for (let iv = 0; iv < nV; iv++) {
        const v = iv / (nV - 1);
        const y = 955 + (1148 - 955) * v;
        const [inn, out, axis, df, db] = shortsTrack.eval(y);
        for (let iu = 0; iu < nU; iu++) {
          const u = iu / (nU - 1);
          const k = kLeg.eval(u);
          const taper = fade((1015 - y) / (25 + 65 * k));
          const f = mix1(fLeg.eval(u), fHip.eval(u), taper);
          const x = side * mix1(inn, out, k);
          const hemRidge = 1.4 * bell((y - 1138) / 3.0);
          const z = axis + face * f * ((face > 0 ? df : db) + hemRidge);

          const tw = twillFactor(x, y, z);
          let rgb = mix3(PAL.shortsDeep, PAL.shortsMid, 0.35 + 0.65 * f);
          const hemStitch = bell((y - 1136) / 1.8);
          const hemEdge = bell((y - 1147) / 2.2);
          rgb = mix3(rgb, PAL.charcoalLit, 0.24 * hemStitch);
          const sh = (1 - 0.18 * hemEdge) * tw;
          const idx = (iv * nU + iu) * 3;
          pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
          col[idx] = clamp(rgb[0] * sh, 0, 255); col[idx + 1] = clamp(rgb[1] * sh, 0, 255); col[idx + 2] = clamp(rgb[2] * sh, 0, 255);
        }
      }
      emit('shorts.' + sk + fk, pos, col, nV, nU);
    }
  }

  // =========================================================================
  // 3. SAIA ENVELOPE ASSIMÉTRICA GRAFITE + ABA BEGE CANELADA (y = 885 .. 1122)
  // =========================================================================
  const skirtProfile = new PchipMulti([
    [885, 128,  96,  98, -4],
    [930, 142, 102, 110, -6],
    [985, 155, 106, 114, -7],
    [1045, 166, 108, 118, -8],
    [1095, 172, 109, 120, -8],
    [1124, 174, 109, 120, -8],
  ]);

  // 3a. Aba bege canelada interna visível na fenda (saia.abaBege)
  {
    const nV = 34, nU = 28;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const yTop = 948, yBot = 1054 + 8 * u;
        const y = mix1(yTop, yBot, v);
        const x = mix1(-116, -54, u);
        const [w, df, , axis] = skirtProfile.eval(y);
        const k = clamp(Math.abs(x) / w, 0, 1);
        const f = fTunic.eval(k);
        const z = axis + f * (df - 5.5);

        const rib = knitRibFactor(x, y, z, 1.85);
        const slitShade = 0.72 + 0.28 * smooth((v - 0.12) / 0.55);
        let rgb = mix3(PAL.beigeDeep, PAL.beigeLit, 0.35 + 0.45 * f);
        const hemBand = bell((v - 0.94) / 0.06);
        rgb = mix3(rgb, PAL.beigeDeep, 0.30 * hemBand);
        const sh = slitShade * rib;
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0] * sh, 0, 255); col[idx + 1] = clamp(rgb[1] * sh, 0, 255); col[idx + 2] = clamp(rgb[2] * sh, 0, 255);
      }
    }
    emit('saia.abaBege', pos, col, nV, nU);
  }

  // Helper de pintura de tecido grafite para os painéis da saia
  function paintSkirtCloth(x, y, z, f, foldVal, edgeDistU, edgeDistV) {
    const tw = twillFactor(x, y, z);
    let rgb = mix3(PAL.charcoalDeep, PAL.charcoalMid, smooth(f * 0.95));
    rgb = mix3(rgb, PAL.charcoalLit, smooth((f - 0.45) / 0.55) * 0.52 + 0.16 * Math.max(0, foldVal));
    // Pesponto claro sutil a ~6px da barra e da abertura envelope
    const stitchU = bell((edgeDistU - 0.045) / 0.016);
    const stitchV = bell((edgeDistV - 0.042) / 0.016);
    const rimEdge = Math.max(bell(edgeDistU / 0.018), bell(edgeDistV / 0.018));
    rgb = mix3(rgb, [92, 98, 112], 0.35 * Math.max(stitchU, stitchV));
    rgb = mix3(rgb, PAL.charcoalDeep, 0.26 * rimEdge);
    // Sutil desgaste quente de poeira de aventura próximo à barra inferior
    const scuff = smooth((fbm3(x * 0.06, y * 0.06, 2.3) - 0.58) / 0.22) * smooth((y - 1015) / 70);
    rgb = mix3(rgb, [96, 86, 82], 0.28 * scuff);
    // Sombra suave sob o peplum/cinto no topo da saia
    const topAO = 1 - 0.20 * (1 - smooth((y - 888) / 32));
    const sh = topAO * (0.95 + 0.07 * foldVal) * tw;
    return [clamp(rgb[0] * sh, 0, 255), clamp(rgb[1] * sh, 0, 255), clamp(rgb[2] * sh, 0, 255)];
  }

  // 3b. Painel frontal esquerdo da saia
  {
    const nV = 54, nU = 34;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const yHem = mix1(1054, 1076, u);
        const y = mix1(888, yHem, v);
        const [w, df, , axis] = skirtProfile.eval(y);
        const slitX = mix1(-84, -118, v);
        const x = mix1(-w, slitX, u);
        const k = clamp(Math.abs(x) / w, 0, 1);
        const f = fTunic.eval(k);
        const foldVal = Math.sin(u * Math.PI * 2.2) * v;
        const z = axis + f * (df + 2.6 * foldVal);
        const rgb = paintSkirtCloth(x, y, z, f, foldVal, 1 - u, 1 - v);
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('saia.frenteEsq', pos, col, nV, nU);
  }

  // 3c. Painel frontal direito envelope (ponta icônica em x=-45, y=1122 -> +166, 1052!)
  {
    const nV = 66, nU = 68;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const yHem = mix1(1122, 1052, u);
        const y = mix1(888, yHem, v);
        const [w, df, , axis] = skirtProfile.eval(y);
        const leftEdgeX = mix1(-83, -45, v);
        const x = mix1(leftEdgeX, w, u);
        const k = clamp(Math.abs(x) / w, 0, 1);
        const f = fTunic.eval(k);
        const foldVal = Math.sin(u * Math.PI * 3.0) * v;
        const lift = 3.2 * (1 - fade((u - 0.15) / 0.35)) + 2.2 * foldVal;
        const z = axis + f * (df + lift);
        const rgb = paintSkirtCloth(x, y, z, f, foldVal, u, 1 - v);
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('saia.frenteDir', pos, col, nV, nU);
  }

  // 3d. Painel traseiro completo da saia
  for (const side of [-1, 1]) {
    const nV = 54, nU = 42;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const k = kTunic.eval(u);
        const f = fTunic.eval(u);
        const yHem = mix1(1094, 1053, k * k);
        const y = mix1(888, yHem, v);
        const [w, , db, axis] = skirtProfile.eval(y);
        const x = side * k * w;
        const foldVal = Math.sin(k * Math.PI * 3.5) * v;
        const z = axis - f * (db + 3.0 * foldVal);
        const rgb = paintSkirtCloth(x, y, z, f * 0.88, foldVal, 1.0, 1 - v);
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('saia.costas' + (side < 0 ? 'L' : 'R'), pos, col, nV, nU);
  }

  // =========================================================================
  // 4. FAIXA + CINTO TRANÇADO + FIVELA + CAUDA V + ALÇA + BOLSA 3D (100% REPINTADOS!)
  // =========================================================================
  const waistOval = (y, extra = 0) => {
    const t = clamp((y - 796) / 76, 0, 1);
    return {
      w: mix1(102, 120, t) + extra,
      df: mix1(95, 100, t) + extra,
      db: mix1(84, 92, t) + extra,
      axis: mix1(3, -1, t),
    };
  };

  // 4a. Faixa larga grafite da cintura com dobra diagonal verde-petróleo na frente (cinto.faixa)
  for (const face of [1, -1]) {
    const nV = 22, nU = 72;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const y = mix1(796, 865, v);
      const ov = waistOval(y, 4.0);
      for (let iu = 0; iu < nU; iu++) {
        const q = -1 + 2 * iu / (nU - 1);
        const aq = Math.abs(q);
        const k = kTunic.eval(aq);
        const f = fTunic.eval(aq);
        const x = Math.sign(q) * k * ov.w;
        const z = ov.axis + face * f * (face > 0 ? ov.df : ov.db);
        const pleat = 0.08 * Math.sin(v * Math.PI * 5.0 + q * 2.2);
        let rgb = mix3(PAL.charcoalDeep, PAL.charcoalMid, 0.25 + 0.65 * f);
        // Faixa verde-petróleo cruzada sob o topo direito da faixa grafite na frente
        if (face > 0) {
          const tealSash = smooth((x - (-18 + (v - 0.18) * 140)) / 10) * (1 - smooth((v - 0.42) / 0.14));
          rgb = mix3(rgb, PAL.tealMid, 0.85 * tealSash);
        }
        const sh = (0.94 + pleat) * twillFactor(x, y, z);
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0] * sh, 0, 255); col[idx + 1] = clamp(rgb[1] * sh, 0, 255); col[idx + 2] = clamp(rgb[2] * sh, 0, 255);
      }
    }
    emit('cinto.faixa' + (face > 0 ? 'F' : 'B'), pos, col, nV, nU);
  }

  // 4b. Cinto de couro marrom trançado 3D (espinha de peixe nítida 360°!)
  for (const face of [1, -1]) {
    const nV = 22, nU = 112;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const y = mix1(824, 862, v);
      const ov = waistOval(y, 8.5);
      const profBulge = 4.2 * Math.sin(v * Math.PI);
      for (let iu = 0; iu < nU; iu++) {
        const q = -1 + 2 * iu / (nU - 1);
        const aq = Math.abs(q);
        const k = kTunic.eval(aq);
        const f = fTunic.eval(aq);
        const x = Math.sign(q) * k * (ov.w + profBulge * 0.55);
        const weave = 2.4 * Math.sin(q * 32 + (v > 0.5 ? 1.5 : -1.5)) * Math.sin(v * Math.PI);
        const z = ov.axis + face * f * ((face > 0 ? ov.df : ov.db) + profBulge + weave);
        const rgb = leatherBraidColor(q * 115 + (face < 0 ? 40 : 0), v, face > 0 ? (0.45 + 0.55 * f) : (0.35 + 0.45 * f));
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('cinto.tranca' + (face > 0 ? 'F' : 'B'), pos, col, nV, nU);
  }

  // 4c. Fivela retangular de latão envelhecido (moldura metálica brilhante + couro trançado no vão!)
  {
    const nV = 26, nU = 32;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const y = mix1(825, 864, v);
      const ov = waistOval(y, 13.5);
      for (let iu = 0; iu < nU; iu++) {
        const u = iu / (nU - 1);
        const x = mix1(-59, -23, u);
        const k = clamp(Math.abs(x) / ov.w, 0, 1);
        const f = fTunic.eval(k);
        const frame = Math.max(
          bell(u / 0.13), bell((1 - u) / 0.13),
          bell(v / 0.15), bell((1 - v) / 0.15),
          bell((v - 0.5) / 0.09) * smooth((u - 0.20) / 0.15)
        );
        const z = ov.axis + f * ov.df + 3.4 * frame;
        // Latão envelhecido na moldura e pino; couro trançado escuro no vão interno!
        const metalShine = 0.5 + 0.5 * Math.sin(u * 4.5 - v * 3.8 + 0.8);
        let brass = mix3(PAL.brassDark, PAL.brassMid, 0.45 + 0.55 * frame);
        brass = mix3(brass, PAL.brassHi, smooth((metalShine - 0.42) / 0.52) * 0.85);
        const innerLeather = leatherBraidColor(x * 1.2, v, 0.75);
        const rgb = mix3(innerLeather, brass, smooth((frame - 0.34) / 0.24));
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
      }
    }
    emit('cinto.fivela', pos, col, nV, nU);
  }

  // 4d. Alça diagonal de couro marrom com pesponto de borda (cinto.alca)
  for (const face of [1, -1]) {
    const nV = 16, nU = 74;
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      for (let iu = 0; iu < nU; iu++) {
        const q = -1 + 2 * iu / (nU - 1);
        const aq = Math.abs(q);
        const k = kTunic.eval(aq);
        const f = fTunic.eval(aq);
        const yCenter = mix1(858, 908, (q + 1) * 0.5);
        const y = yCenter + (v - 0.5) * 19.0;
        const ov = waistOval(y, 9.5);
        const bulge = 3.2 * Math.sin(v * Math.PI);
        const x = Math.sign(q) * k * (ov.w + bulge * 0.4);
        const z = ov.axis + face * f * ((face > 0 ? ov.df : ov.db) + bulge);

        const bevel = Math.sin(v * Math.PI);
        const edgeStitch = Math.max(bell((v - 0.16) / 0.05), bell((v - 0.84) / 0.05));
        let rgb = mix3(PAL.leatherDark, PAL.leatherMid, (0.30 + 0.70 * bevel) * (face > 0 ? 1.0 : 0.78));
        rgb = mix3(rgb, PAL.leatherHi, 0.35 * edgeStitch + 0.20 * bevel * f);
        const g = brushGrain(x, y, z, 0.09, 0.045);
        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0] * g, 0, 255); col[idx + 1] = clamp(rgb[1] * g, 0, 255); col[idx + 2] = clamp(rgb[2] * g, 0, 255);
      }
    }
    emit('cinto.alca' + (face > 0 ? 'F' : 'B'), pos, col, nV, nU);
  }

  // 4e. Cauda trançada vertical + ponta metálica em V de latão (cinto.cauda)
  {
    const nV = 54, nU = 24;
    const [sq, sr] = periodicSection([[-1, 0], [-0.85, 0.75], [0, 1], [0.85, 0.75], [1, 0], [0.85, -0.75], [0, -1], [-0.85, -0.75]], nU);
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const y = mix1(840, 983, v);
      const tipTaper = 1 - 0.85 * smooth((y - 962) / 21);
      const halfW = 14.5 * tipTaper;
      const halfD = 7.0 * (0.4 + 0.6 * tipTaper);
      const cx = mix1(56, 59, v);
      const [w, df, , axis] = skirtProfile.eval(clamp(y, 885, 1020));
      const fBase = fTunic.eval(clamp(Math.abs(cx) / w, 0, 1));
      const cz = axis + fBase * df + 12.5 + 3.0 * bell((y - 848) / 14);
      for (let iu = 0; iu < nU; iu++) {
        const x = cx + sq[iu] * halfW;
        const z = cz + sr[iu] * halfD + (y < 956 ? 1.4 * Math.sin(y * 0.42 + sq[iu] * 2.2) : 0);
        // Ponta metálica em V de latão abaixo de y = 958 + leve recorte V no topo da ponteira!
        const tipLine = 958 + 5.5 * (1 - Math.abs(sq[iu]));
        const isTip = smooth((y - tipLine) / 2.2);
        const lit = 0.45 + 0.55 * smooth((sr[iu] + 0.3) / 1.1);
        const leatherCol = leatherBraidColor(y * 1.05, (sq[iu] + 1) * 0.5, lit);
        const brassShine = 0.5 + 0.5 * Math.cos(sq[iu] * 2.4 - (y - 965) * 0.12);
        let brassCol = mix3(PAL.brassDark, PAL.brassMid, lit);
        brassCol = mix3(brassCol, PAL.brassHi, 0.72 * brassShine * lit);
        const rgb = mix3(leatherCol, brassCol, isTip);

        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
      }
    }
    closedTubeEmit(emit, 'cinto.cauda', nV, nU, pos, col);
  }

  // 4f. Bolsa lateral 3D de couro escuro com tampa costurada e botão de latão (cinto.bolsa)
  {
    const nV = 40, nU = 46;
    const [pq, pr] = periodicSection([
      [-1, 0], [-0.95, 0.55], [-0.72, 0.92], [0, 1], [0.72, 0.92], [0.95, 0.55],
      [1, 0], [0.95, -0.55], [0.72, -0.92], [0, -1], [-0.72, -0.92], [-0.95, -0.55],
    ], nU);
    const pos = new Float64Array(nV * nU * 3);
    const col = new Float64Array(nV * nU * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const y = mix1(876, 972, v);
      const profileW = (0.35 + 0.65 * Math.pow(Math.sin(v * Math.PI), 0.35)) * mix1(34, 42, v);
      const profileD = (0.32 + 0.68 * Math.pow(Math.sin(v * Math.PI), 0.38)) * mix1(18, 26, v);
      const cx = mix1(122, 134, v);
      const cz = mix1(46, 36, v);
      for (let iu = 0; iu < nU; iu++) {
        const x = cx + pq[iu] * profileW;
        const frontFace = smooth((pr[iu] - 0.05) / 0.55);
        // Curva arredondada da tampa frontal da bolsinha
        const flapEdgeY = 934 - 14 * pq[iu] * pq[iu];
        const onFlap = smooth((flapEdgeY - y) / 3.5) * frontFace;
        const flapLift = 2.8 * onFlap;
        // Botão metálico redondo de latão no centro da tampa (pq ≈ 0.08, y ≈ 919)
        const btnDist = Math.hypot((x - (cx + 4)) / 5.4, (y - 919) / 5.4);
        const onBtn = (1 - smooth((btnDist - 0.78) / 0.25)) * frontFace;
        const z = cz + pr[iu] * (profileD + flapLift) + 2.2 * onBtn;

        const lit = 0.38 + 0.62 * smooth((pr[iu] + 0.45) / 1.35);
        let rgb = mix3(PAL.leatherDark, PAL.leatherMid, lit);
        rgb = mix3(rgb, PAL.leatherHi, 0.26 * onFlap * smooth((922 - y) / 35));
        // Sombra logo abaixo da tampa + costura fina contornando a tampa
        const flapShadow = bell((y - (flapEdgeY + 3.2)) / 3.0) * frontFace;
        const flapStitch = bell((y - (flapEdgeY - 3.0)) / 1.4) * frontFace;
        rgb = mix3(rgb, [24, 16, 14], 0.65 * flapShadow);
        rgb = mix3(rgb, PAL.leatherHi, 0.42 * flapStitch);
        // Botão de latão envelhecido brilhante!
        const btnCol = mix3(PAL.brassMid, PAL.brassHi, clamp(1 - btnDist * 0.7, 0, 1));
        rgb = mix3(rgb, btnCol, onBtn);
        const g = brushGrain(x, y, z, 0.08, 0.04);

        const idx = (iv * nU + iu) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0] * g, 0, 255);
        col[idx + 1] = clamp(rgb[1] * g, 0, 255);
        col[idx + 2] = clamp(rgb[2] * g, 0, 255);
      }
    }
    closedTubeEmit(emit, 'cinto.bolsa', nV, nU, pos, col);
  }

  // =========================================================================
  // 5. FAIXAS DE LINHO BEGE NOS PULSOS (faixas.D, faixas.E — trama cruzada!)
  // =========================================================================
  const wrapArmRail = new PchipMulti([
    [894, 218, 268, -22, 24.5, 25.5],
    [918, 226, 276, -20, 23.5, 24.5],
    [942, 234, 281, -19, 22.5, 23.5],
    [966, 241, 285, -18, 21.5, 22.5],
  ]);
  const [wq, wr] = periodicSection([
    [-0.12, 1], [0.43, 0.88], [0.84, 0.53], [1, 0.04], [0.91, -0.48], [0.56, -0.86],
    [0.06, -1], [-0.57, -0.84], [-0.91, -0.48], [-1, 0.09], [-0.78, 0.66],
  ], 48);

  for (const [s, suffix] of [[-1, 'D'], [1, 'E']]) {
    const nV = 30, nC = 48;
    const cols = nC + 1;
    const pos = new Float64Array(nV * cols * 3);
    const col = new Float64Array(nV * cols * 3);
    for (let iv = 0; iv < nV; iv++) {
      const v = iv / (nV - 1);
      const yBase = mix1(894, 964, v);
      const [li, ro, zc, zf, zb] = wrapArmRail.eval(yBase);
      for (let j = 0; j < cols; j++) {
        const jj = j % nC;
        const X = wq[jj], Z = wr[jj];
        const y = yBase - X * 9.5;
        const spiral = (v * 3.8 + jj / nC * 0.65);
        const wrapPhase = spiral - Math.floor(spiral);
        const bandRelief = 1.6 * Math.sin(wrapPhase * Math.PI);
        const cx = (li + ro) * 0.5;
        const rx = (ro - li) * 0.5 + 3.6 + bandRelief;
        const x = s * (cx + rx * X);
        const z = zc + ((Z > 0 ? zf : zb) + 3.4 + bandRelief) * Z;

        // Trama de linho bege com sombra nítida entre cada volta da faixa!
        const lit = smooth((Z + 0.55) / 1.35);
        const crease = bell(wrapPhase / 0.09) + bell((1 - wrapPhase) / 0.09);
        const weave = 1 + 0.028 * Math.sin(y * 2.4) * Math.cos((jj / nC) * 44) + (fbm3(x * 0.1, y * 0.1, z * 0.1) - 0.5) * 0.09;
        let rgb = mix3(PAL.wrapDeep, PAL.wrapMid, 0.35 + 0.65 * lit);
        rgb = mix3(rgb, PAL.wrapLit, smooth((lit - 0.48) / 0.50) * 0.62);
        rgb = mix3(rgb, PAL.wrapDeep, clamp(0.45 * crease, 0, 0.55));

        const idx = (iv * cols + j) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        col[idx] = clamp(rgb[0] * weave, 0, 255);
        col[idx + 1] = clamp(rgb[1] * weave, 0, 255);
        col[idx + 2] = clamp(rgb[2] * weave, 0, 255);
      }
    }
    emit('faixas.' + suffix, pos, col, nV, cols);
  }
}
