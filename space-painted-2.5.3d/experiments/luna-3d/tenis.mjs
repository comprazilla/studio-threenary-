/**
 * Tênis esportivos brancos de corrida (low-top) da Luna — esculpidos fielmente a partir de
 * `luna_perfil.png`, `luna_frente_careca.png` e `luna_costa.png`:
 *  - Colarinho baixo acolchoado curvando abaixo dos maléolos (`y = 1678`) + forro cinza claro
 *  - Língua elevada acolchoada atrás dos cadarços cruzados
 *  - Entressola atlética robusta em curva com queda do calcanhar ao bico elevado (toe spring)
 *  - Inserção lateral preta esculpida na região medial/traseira (exatamente como `luna_perfil.png`!)
 *  - Contraforte traseiro cinza claro, puxador compacto e biqueira esportiva
 */
import { smooth, bell, clamp, mix1, mix3, PchipMulti } from './math_png.mjs';
import { LUNA_PAL } from './paleta.mjs';
import { SOLE_Y } from './corpo.mjs';

const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vNorm = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function emitRibbon(emit, name, pts, hw, th, colorFn) {
  const nR = pts.length;
  const halfPts = 5;
  const loopLen = halfPts * 2 - 2;
  const pos = new Float64Array(nR * loopLen * 3);
  const col = new Float64Array(nR * loopLen * 3);
  let prevR = null;
  for (let ir = 0; ir < nR; ir++) {
    const v = ir / (nR - 1);
    const p = pts[ir];
    const t = vNorm(vSub(pts[Math.min(nR - 1, ir + 1)], pts[Math.max(0, ir - 1)]));
    let up = [0, -1, 0.25];
    up = vSub(up, vScale(t, vDot(up, t)));
    if (Math.hypot(...up) < 1e-4) up = [0, 0, 1];
    up = vNorm(up);
    let right = vNorm(vCross(up, t));
    if (prevR && vDot(right, prevR) < 0) right = vScale(right, -1);
    prevR = right;
    up = vNorm(vCross(t, right));

    const ring = [];
    for (let i = 0; i < halfPts - 1; i++) {
      const u = 1 - 2 * (i / (halfPts - 1));
      const e = Math.pow(Math.max(0, 1 - u * u), 0.52);
      ring.push([u * hw, th * e]);
    }
    for (let i = 0; i < halfPts - 1; i++) {
      const u = 2 * (i / (halfPts - 1)) - 1;
      const e = Math.pow(Math.max(0, 1 - u * u), 0.52);
      ring.push([u * hw, -th * e]);
    }
    for (let ic = 0; ic < loopLen; ic++) {
      const [lx, ly] = ring[ic];
      const q = vAdd(p, vAdd(vScale(right, lx), vScale(up, ly)));
      const idx = (ir * loopLen + ic) * 3;
      pos[idx] = q[0]; pos[idx + 1] = q[1]; pos[idx + 2] = q[2];
      const rgb = colorFn(v, q[0], q[1], q[2]);
      col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
    }
  }
  const tri = new Uint32Array((nR - 1) * loopLen * 6);
  let k = 0;
  for (let i = 0; i < nR - 1; i++) {
    const oA = i * loopLen, oB = (i + 1) * loopLen;
    for (let c = 0; c < loopLen; c++) {
      const cn = (c + 1) % loopLen;
      tri[k++] = oA + c; tri[k++] = oA + cn; tri[k++] = oB + c;
      tri[k++] = oA + cn; tri[k++] = oB + cn; tri[k++] = oB + c;
    }
  }
  emit(name, pos, col, 0, 0, tri, {});
}

// Forma real do tênis esportivo low-top (`luna_perfil.png`):
// [z, halfWidth, yTop, ySole, xCenterShift]
const SHOE_STATIONS = [
  [-82, 20, 1742, 1784,  0],
  [-74, 34, 1686, 1791,  0],
  [-54, 41, 1676, 1795,  0],
  [-24, 41, 1682, 1795,  0], // leve mergulho anatômico abaixo do maléolo!
  [  8, 42, 1666, 1795,  0], // língua/peito do pé subindo
  [ 44, 44, 1684, 1793,  1],
  [ 84, 48, 1712, 1794,  2],
  [124, 50, 1732, 1794,  2],
  [154, 44, 1744, 1788,  0], // leve elevação esportiva no bico (toe spring!)
  [172, 28, 1754, 1778, -1],
  [180, 10, 1762, 1770, -1],
];
const shoeSpline = new PchipMulti(SHOE_STATIONS);

export function buildOneSneaker(emit, sideSign, suffix) {
  const cxFoot = sideSign * 124;
  const nZ = 48, halfPts = 15;
  const loopLen = halfPts * 2 - 2;
  const pos = new Float64Array(nZ * loopLen * 3);
  const col = new Float64Array(nZ * loopLen * 3);

  for (let ir = 0; ir < nZ; ir++) {
    const vz = ir / (nZ - 1);
    const z = mix1(-82, 180, vz);
    const [hwBase, yTop0, ySole, xShift] = shoeSpline.eval(z);
    const hw = Math.max(2, hwBase);
    const yMid = mix1(yTop0, ySole, 0.56);
    const halfHTop = Math.max(4, yMid - yTop0);
    const halfHBot = Math.max(4, ySole - yMid);
    // Entressola robusta no calcanhar, afinando suavemente até a ponta
    const soleH = mix1(36, 20, smooth((z + 60) / 195));
    const soleLineY = ySole - soleH;

    const ring = [];
    for (let i = 0; i < halfPts - 1; i++) {
      const u = 1 - 2 * (i / (halfPts - 1));
      const uAbs = Math.abs(u);
      const arch = Math.pow(Math.max(0, 1 - Math.pow(uAbs, 2.25)), 0.46);
      const y = yMid - halfHTop * arch;
      const x = cxFoot + sideSign * (xShift + u * hw);
      ring.push({ x, y, u, isTop: true, soleLineY });
    }
    for (let i = 0; i < halfPts - 1; i++) {
      const u = 2 * (i / (halfPts - 1)) - 1;
      const uAbs = Math.abs(u);
      const flat = Math.pow(Math.max(0, 1 - Math.pow(uAbs, 3.8)), 0.24);
      // Entressola chunky projetada para fora no calcanhar e antepé!
      const heelChunk = 0.08 * bell((z + 44) / 38);
      const foreChunk = 0.05 * bell((z - 92) / 48);
      const soleFlare = 1.07 + heelChunk + foreChunk;
      const x = cxFoot + sideSign * (xShift + u * hw * soleFlare);
      const y = yMid + halfHBot * flat;
      ring.push({ x, y, u, isTop: false, soleLineY });
    }

    for (let ic = 0; ic < loopLen; ic++) {
      const { x, y, u, isTop, soleLineY: sY } = ring[ic];
      const idx = (ir * loopLen + ic) * 3;
      pos[idx] = x; pos[idx + 1] = Math.min(y, SOLE_Y); pos[idx + 2] = z;

      const uAbs = Math.abs(u);
      let rgb = LUNA_PAL.shoeWhite;
      if (!isTop || y > sY) {
        const tread = smooth((y - (SOLE_Y - 9)) / 8);
        rgb = mix3(LUNA_PAL.shoeSole, LUNA_PAL.shoeGrey, tread * 0.72 + (1 - isTop ? 0.14 : 0));
      } else {
        // Painel cinza claro do contraforte traseiro, forro do colarinho e guarda-lama da biqueira
        const heelCounter = bell((z + 58) / 24) * smooth((y - 1704) / 16) * 0.40;
        const collarTrim = bell((z + 16) / 36) * smooth((1690 - y) / 12) * 0.34;
        const toeOverlay = smooth((z - 128) / 22) * smooth((y - 1742) / 14) * 0.26;
        const eyestay = bell((uAbs - 0.50) / 0.14) * bell((z - 46) / 44) * smooth((1716 - y) / 16) * 0.18;
        rgb = mix3(rgb, LUNA_PAL.shoeGrey, clamp(heelCounter + collarTrim + toeOverlay + eyestay, 0, 0.54));
      }
      col[idx] = clamp(rgb[0], 0, 255); col[idx + 1] = clamp(rgb[1], 0, 255); col[idx + 2] = clamp(rgb[2], 0, 255);
    }
  }

  // Fechamento de calcanhar e biqueira
  const nBody = nZ * loopLen;
  const fullPos = new Float64Array((nBody + 2) * 3);
  const fullCol = new Float64Array((nBody + 2) * 3);
  fullPos.set(pos); fullCol.set(col);
  for (const [end, sliceIdx] of [[0, 0], [1, nZ - 1]]) {
    let sx = 0, sy = 0, sz = 0, sr = 0, sg = 0, sb = 0;
    const base = sliceIdx * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const p = (base + k) * 3;
      sx += pos[p]; sy += pos[p + 1]; sz += pos[p + 2];
      sr += col[p]; sg += col[p + 1]; sb += col[p + 2];
    }
    const o = (nBody + end) * 3;
    fullPos[o] = sx / loopLen; fullPos[o + 1] = sy / loopLen; fullPos[o + 2] = sz / loopLen;
    fullCol[o] = sr / loopLen; fullCol[o + 1] = sg / loopLen; fullCol[o + 2] = sb / loopLen;
  }

  const tri = new Uint32Array(((nZ - 1) * loopLen * 2 + loopLen * 2) * 3);
  let t = 0;
  for (let i = 0; i < nZ - 1; i++) {
    const oA = i * loopLen, oB = (i + 1) * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const kn = (k + 1) % loopLen;
      tri[t++] = oA + k; tri[t++] = oB + k; tri[t++] = oA + kn;
      tri[t++] = oA + kn; tri[t++] = oB + k; tri[t++] = oB + kn;
    }
  }
  for (let k = 0; k < loopLen; k++) {
    const kn = (k + 1) % loopLen;
    tri[t++] = nBody; tri[t++] = k; tri[t++] = kn;
  }
  const last = (nZ - 1) * loopLen;
  for (let k = 0; k < loopLen; k++) {
    const kn = (k + 1) % loopLen;
    tri[t++] = nBody + 1; tri[t++] = last + kn; tri[t++] = last + k;
  }
  emit('tenis.corpo' + suffix, fullPos, fullCol, 0, 0, tri, {});

  // Inserção lateral preta robusta na entressola/calcanhar (fiel à cunha preta de `luna_perfil.png`!)
  for (const sSide of [-1, 1]) {
    const wedgePts = [];
    for (let k = 0; k <= 10; k++) {
      const f = k / 10;
      const z = mix1(-42, 38, f);
      const [hwBase, yTop0, ySole, xShift] = shoeSpline.eval(z);
      const soleH = mix1(36, 20, smooth((z + 60) / 195));
      const y = ySole - soleH - 7 + 5 * f;
      const flare = 1.05 + 0.04 * bell((z + 24) / 38);
      const x = cxFoot + sideSign * (xShift + sSide * (hwBase * flare + 1.4));
      wedgePts.push([x, y, z]);
    }
    emitRibbon(
      emit,
      `tenis.faixa${sSide < 0 ? 'I' : 'O'}${suffix}`,
      wedgePts,
      2.6,
      5.2,
      () => LUNA_PAL.shoeBlack,
    );

    // Linha de escultura cinza escura separando cabedal da entressola chunky
    const solePts = [];
    for (let k = 0; k <= 16; k++) {
      const f = k / 16;
      const z = mix1(-70, 160, f);
      const [hwBase, , ySole, xShift] = shoeSpline.eval(z);
      const soleH = mix1(36, 20, smooth((z + 60) / 195));
      const y = ySole - soleH;
      const flare = 1.07 + 0.08 * bell((z + 44) / 38) + 0.05 * bell((z - 92) / 48);
      const x = cxFoot + sideSign * (xShift + sSide * (hwBase * flare + 1.0));
      solePts.push([x, y, z]);
    }
    emitRibbon(
      emit,
      `tenis.entressola${sSide < 0 ? 'I' : 'O'}${suffix}`,
      solePts,
      1.6,
      2.2,
      () => [124, 128, 136],
    );
  }

  // Língua acolchoada branca destacando no peito do pé atrás dos cadarços
  {
    const tr = 8, tc = 10;
    const tp = new Float64Array(tr * tc * 3);
    const tcol = new Float64Array(tr * tc * 3);
    for (let r = 0; r < tr; r++) {
      const v = r / (tr - 1);
      const z = mix1(16, 56, v);
      const y = mix1(1658, 1682, v);
      for (let c = 0; c < tc; c++) {
        const u = -1 + 2 * (c / (tc - 1));
        const roundTop = Math.max(0, 1 - u * u);
        const arch = roundTop * 6.5;
        const idx = (r * tc + c) * 3;
        tp[idx] = cxFoot + u * 21;
        tp[idx + 1] = y - arch * 0.55 + (1 - roundTop) * 8.0 * (1 - v);
        tp[idx + 2] = z + arch;
        const rgb = mix3(LUNA_PAL.shoeWhite, LUNA_PAL.shoeGrey, smooth((v - 0.65) / 0.35) * 0.25);
        tcol[idx] = rgb[0]; tcol[idx + 1] = rgb[1]; tcol[idx + 2] = rgb[2];
      }
    }
    emit('tenis.lingua' + suffix, tp, tcol, tr, tc);
  }

  // Cadarços brancos cruzados em X sobre a língua
  const laceColor = () => LUNA_PAL.shoeWhite;
  for (let li = 0; li < 4; li++) {
    const zA = mix1(28, 96, li / 3.2);
    const zB = zA + 15;
    const [, yTA] = shoeSpline.eval(zA);
    const [, yTB] = shoeSpline.eval(zB);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        const x = cxFoot + mix1(s * -23, s * 23, f);
        const z = mix1(zA, zB, f);
        const y = mix1(yTA, yTB, f) - 6.0 * Math.sin(f * Math.PI) + 1.0;
        pts.push([x, y, z]);
      }
      emitRibbon(emit, `tenis.cadarco${li}${s < 0 ? 'a' : 'b'}${suffix}`, pts, 2.8, 2.0, laceColor);
    }
  }

  // Puxador traseiro curto e arredondado encostado no calcanhar
  {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const f = k / 6;
      const y = mix1(1690, 1666, Math.sin(f * Math.PI * 0.90));
      const z = -72 - 6.5 * Math.sin(f * Math.PI);
      pts.push([cxFoot, y, z]);
    }
    emitRibbon(emit, 'tenis.puxador' + suffix, pts, 5.2, 2.2, () => LUNA_PAL.shoeWhite);
  }
}
