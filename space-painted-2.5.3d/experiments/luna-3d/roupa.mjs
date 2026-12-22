/**
 * Traje esportivo da Luna ajustado 1:1 à nova `TORSO_TABLE` e `buildTorsoCrossSection` orgânicas:
 *  - `top.base`: top esportivo preto canelado justo (segunda pele!), alças finas na frente,
 *    decote em U feminino e racerback estreito fiel a `luna_costa.png`
 *  - `shorts.cintura` + `shorts.pernaE/D`: shorts justo cintura alta com barra curta (`y=962`)
 *    e arco natural na virilha (ZERO bloco/caixote entre as coxas!)
 *  - `colar.corrente` + `colar.pingente`: colar delicado prateado sobre as clavículas
 */
import {
  PchipMulti, periodicSection, fade, bell, clamp, mix1, mix3, smooth,
} from './math_png.mjs';
import { LUNA_PAL } from './paleta.mjs';
import { TORSO_TABLE, evalTorsoRelief, buildTorsoCrossSection } from './corpo.mjs';

function sampleHeights(table, stepY) {
  const ys = [];
  for (let i = 0; i < table.length - 1; i++) {
    const y0 = table[i][0], y1 = table[i + 1][0];
    const n = Math.max(2, Math.ceil((y1 - y0) / stepY));
    for (let k = 0; k < n; k++) ys.push(y0 + (y1 - y0) * k / n);
  }
  ys.push(table[table.length - 1][0]);
  const spline = new PchipMulti(table);
  return { ys, vals: ys.map(y => spline.eval(y)) };
}

export function buildRoupa(emit) {
  const { rxArr, rzArr, nHalf, nCols } = buildTorsoCrossSection(55);
  const torsoSp = new PchipMulti(TORSO_TABLE);

  // ---- 1. Top esportivo preto canelado (segunda pele justa + decote U + racerback real + alças contínuas!) ----
  {
    const nR = 54, nC = nCols;
    const pos = new Float64Array(nR * nC * 3);
    const col = new Float64Array(nR * nC * 3);
    for (let r = 0; r < nR; r++) {
      const fR = r / (nR - 1);
      for (let c = 0; c < nC; c++) {
        const isLeft = c < nHalf - 1;
        const j = isLeft ? (nHalf - 1 - c) : (c - (nHalf - 1));
        const sign = isLeft ? -1 : 1;
        const rx = rxArr[j], rz = rzArr[j];

        // Escala pela largura real do ombro (~96..114) para frente e costas alinharem na axila (`yArmpit = 486`)
        const absXEst = 98 * rx;
        const frontW = smooth((rz + 0.14) / 0.28);

        // Frente: decote em U suave até `y=464`, alça elegante em `absX ≈ 58..72`, cava lateral suave até `y=486`
        const fNeckScoop = (1 - smooth((absXEst - 26) / 30)) * 78;
        const fArmHole = smooth((absXEst - 72) / 24) * 96;
        const yTopF = 388 + fNeckScoop + fArmHole;

        // Costas: racerback esguio fiel a `REF COSTA`, contornando as escápulas até `y=496` na axila
        const bNeckScoop = (1 - smooth((absXEst - 18) / 22)) * 14;
        const bArmHole = Math.pow(smooth((absXEst - 30) / 42), 1.15) * 112;
        const yTopB = 388 + bNeckScoop + bArmHole;

        // Em `rz ≈ 0` (ombro/axila), `fArmHole` e `bArmHole` convergem suavemente sem degrau nem chifre!
        const yTop = mix1(yTopB, yTopF, frontW);
        const yBot = mix1(614, 610, frontW);
        const y = mix1(yTop, yBot, fR);
        const [w, f, b, zc] = torsoSp.eval(clamp(y, 334, 944));

        const isBand = smooth((fR - 0.80) / 0.14);
        const off = 2.6 + 1.0 * (1 - isBand);
        const pt = evalTorsoRelief(w, f, b, zc, y, rx, rz, sign, off);
        const idx = (r * nC + c) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];

        const rib = 0.5 + 0.5 * Math.cos(pt[0] * 1.15);
        const bustLit = bell((Math.abs(pt[0]) - 48) / 36) * bell((y - 520) / 44) * fade(rz / 0.35);
        const bandLine = bell((fR - 0.82) / 0.03);
        let rgb = mix3(LUNA_PAL.clothBlack, LUNA_PAL.clothMid, rib * 0.28 + bustLit * 0.72);
        rgb = mix3(rgb, LUNA_PAL.clothHi, clamp(bustLit * 0.44 + (1 - fR) * 0.08, 0, 0.52));
        rgb = mix3(rgb, LUNA_PAL.elastic, clamp(isBand * 0.42 + bandLine * 0.54 + (1 - smooth(fR / 0.06)) * 0.34, 0, 0.66));
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('top.base', pos, col, nR, nC);

    // Alças contínuas rentes ao arco real do ombro (`top.alcaE/D`) ligando frente -> topo -> racerback sem fresta!
    const nU = 28, nV = 9;
    for (const s of [-1, 1]) {
      const sp = new Float64Array(nU * nV * 3);
      const sc = new Float64Array(nU * nV * 3);
      for (let i = 0; i < nU; i++) {
        const t = i / (nU - 1); // 0 = frente, 0.48 = crista do ombro, 1 = costas racerback
        const cx = s * mix1(mix1(62, 59, clamp(t * 2.0, 0, 1)), 39, clamp((t - 0.5) * 2.0, 0, 1));
        const halfW = mix1(10.0, 8.2, Math.sin(t * Math.PI));
        const cyBase = mix1(402, 418, t) - 23 * Math.sin(Math.pow(t, 0.92) * Math.PI);
        const czBase = mix1(60, -22, t) + 5 * Math.sin(t * Math.PI);
        const tiltZ = -Math.cos(t * Math.PI);
        const upY = Math.sin(t * Math.PI);
        for (let k = 0; k < nV; k++) {
          const u = -1 + 2 * (k / (nV - 1));
          const edgeDrop = u * u * 2.4;
          const idx = (i * nV + k) * 3;
          sp[idx] = cx + s * u * halfW;
          sp[idx + 1] = cyBase + edgeDrop * (1 - 0.55 * upY);
          sp[idx + 2] = czBase + tiltZ * edgeDrop * 0.4;
          const seam = bell((Math.abs(u) - 0.85) / 0.16);
          const rgb = mix3(LUNA_PAL.clothBlack, LUNA_PAL.elastic, 0.25 + seam * 0.35 + upY * 0.18);
          sc[idx] = rgb[0]; sc[idx + 1] = rgb[1]; sc[idx + 2] = rgb[2];
        }
      }
      emit('top.alca' + (s < 0 ? 'E' : 'D'), sp, sc, nU, nV);
    }
  }

  // ---- 2. Shorts justo cintura alta (veda cintura, quadril e entrepernas sem faixa de pele nem fenda lateral!) ----
  {
    const shTable = TORSO_TABLE.filter(([y]) => y >= 712 && y <= 934).slice();
    // Extensão inferior contínua dentro do shorts para cobrir totalmente o fundo do tronco
    shTable.push([946, 120, 88, -44, 22]);
    shTable.push([952,  54, 66, -22, 22]);
    const { ys: sy, vals: sd } = sampleHeights(shTable, 4.0);
    const nR = sy.length;
    const pos = new Float64Array(nR * nCols * 3);
    const col = new Float64Array(nR * nCols * 3);
    for (let r = 0; r < nR; r++) {
      const fR = r / (nR - 1);
      const y = sy[r];
      const [w, f, b, zc] = sd[r];
      for (let c = 0; c < nCols; c++) {
        const isLeft = c < nHalf - 1;
        const j = isLeft ? (nHalf - 1 - c) : (c - (nHalf - 1));
        const sign = isLeft ? -1 : 1;
        const rx = rxArr[j], rz = rzArr[j];
        const pt = evalTorsoRelief(w, f, b, zc, y, rx, rz, sign, 3.0);
        const idx = (r * nCols + c) * 3;
        pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];

        const isWaistBand = 1 - smooth((y - 746) / 14);
        const waistSeam = bell((y - 752) / 3.5);
        const centerSeam = bell(pt[0] / 3.0);
        const gluteLit = bell((Math.abs(pt[0]) - 50) / 44) * bell((y - 878) / 50) * fade(-rz / 0.35);
        let rgb = mix3(LUNA_PAL.clothBlack, LUNA_PAL.clothMid, 0.24 + gluteLit * 0.58 + fade(rz / 0.35) * 0.14);
        rgb = mix3(rgb, LUNA_PAL.clothDeep, clamp(waistSeam * 0.55 + centerSeam * 0.42 + isWaistBand * 0.22, 0, 0.65));
        rgb = mix3(rgb, LUNA_PAL.clothHi, clamp(gluteLit * 0.36 + (1 - fR) * 0.08, 0, 0.38));
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('shorts.cintura', pos, col, nR, nCols);

    // Pernas curtas justas do shorts (`y = 898 .. 964`) com costura fechada `shCols = shN + 1` (ZERO fenda lateral!)
    const shN = 40, shCols = shN + 1;
    const shSec = periodicSection([
      [1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71],
      [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71],
    ], shN);
    const { ys: ply, vals: pld } = sampleHeights([
      [898, -12, 169, 125, -76, 22],
      [926,  -8, 170, 118, -64, 24],
      [948,   0, 169, 108, -52, 26],
      [964,   9, 169, 103, -46, 26],
    ], 4.0);
    for (const s of [-1, 1]) {
      const lp = new Float64Array(ply.length * shCols * 3);
      const lc = new Float64Array(ply.length * shCols * 3);
      for (let i = 0; i < ply.length; i++) {
        const y = ply[i];
        const [xIn, xOut, zF, zB, zc] = pld[i];
        const cx = (xIn + xOut) * 0.5, rx = (xOut - xIn) * 0.5;
        const hemBand = smooth((y - 950) / 10);
        for (let k = 0; k < shCols; k++) {
          const kw = k % shN;
          const u = shSec[0][kw], v = shSec[1][kw];
          const x = s * (cx + rx * u);
          const z = zc + (v > 0 ? (zF - zc) : (zc - zB)) * v;
          const idx = (i * shCols + k) * 3;
          lp[idx] = x; lp[idx + 1] = y; lp[idx + 2] = z;
          let rgb = mix3(LUNA_PAL.clothBlack, LUNA_PAL.clothMid, 0.24 + smooth(v / 0.5) * 0.26);
          rgb = mix3(rgb, LUNA_PAL.clothDeep, hemBand * 0.48);
          lc[idx] = rgb[0]; lc[idx + 1] = rgb[1]; lc[idx + 2] = rgb[2];
        }
      }
      emit('shorts.perna' + (s < 0 ? 'E' : 'D'), lp, lc, ply.length, shCols);
    }

    // Selo interno do entrepernas (garante 0 buraco visto de frente, 3/4, costas ou de baixo!)
    {
      const gr = 12, gc = 14;
      const gp = new Float64Array(gr * gc * 3);
      const gcol = new Float64Array(gr * gc * 3);
      for (let r = 0; r < gr; r++) {
        const v = r / (gr - 1);
        const z = mix1(-58, 108, v);
        const yArc = 954 - 18 * Math.pow(Math.abs(2 * v - 1), 1.5);
        for (let c = 0; c < gc; c++) {
          const u = -1 + 2 * (c / (gc - 1));
          const x = u * 36;
          const idx = (r * gc + c) * 3;
          gp[idx] = x; gp[idx + 1] = yArc - 5 * u * u; gp[idx + 2] = z;
          const rgb = mix3(LUNA_PAL.clothDeep, LUNA_PAL.clothBlack, 0.35 + 0.35 * (1 - u * u));
          gcol[idx] = rgb[0]; gcol[idx + 1] = rgb[1]; gcol[idx + 2] = rgb[2];
        }
      }
      emit('shorts.fundo', gp, gcol, gr, gc);
    }
  }

  // ---- 3. Colar delicado prateado + pingente nas clavículas ----
  {
    const nS = 28, prof = [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 1]], nT = prof.length;
    const pos = new Float64Array(nS * nT * 3);
    const col = new Float64Array(nS * nT * 3);
    for (let i = 0; i < nS; i++) {
      const f = i / (nS - 1);
      const ang = -1.22 + f * 2.44;
      const x = Math.sin(ang) * 40;
      const y = 374 + Math.cos(ang * 0.9) * 30;
      const z = 58 + Math.cos(ang * 1.15) * 11 - Math.abs(Math.sin(ang)) * 16;
      for (let k = 0; k < nT; k++) {
        const [pu, pv] = prof[k];
        const idx = (i * nT + k) * 3;
        pos[idx] = x + pu * 0.85;
        pos[idx + 1] = y + pv * 0.95;
        pos[idx + 2] = z + pu * 0.95;
        const rgb = mix3(LUNA_PAL.silverDark, LUNA_PAL.silverHi, 0.55 + 0.45 * pv);
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    emit('colar.corrente', pos, col, nS, nT);

    const pr = 6, pc = 8;
    const pp = new Float64Array(pr * pc * 3);
    const pcol = new Float64Array(pr * pc * 3);
    for (let r = 0; r < pr; r++) {
      const v = -1 + 2 * (r / (pr - 1));
      for (let c = 0; c < pc; c++) {
        const u = -1 + 2 * (c / (pc - 1));
        const d = Math.min(1, Math.hypot(u, v));
        const bulge = Math.max(0.05, 1 - d * d * 0.92);
        const idx = (r * pc + c) * 3;
        pp[idx] = u * 2.5;
        pp[idx + 1] = 407 + v * 3.5;
        pp[idx + 2] = 68.5 + bulge * 2.2;
        const rgb = mix3(LUNA_PAL.silver, LUNA_PAL.silverHi, clamp(bulge * 0.9, 0, 1));
        pcol[idx] = rgb[0]; pcol[idx + 1] = rgb[1]; pcol[idx + 2] = rgb[2];
      }
    }
    emit('colar.pingente', pp, pcol, pr, pc);
  }
}
