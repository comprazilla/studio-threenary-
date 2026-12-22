/**
 * Cabelo loiro-dourado em rabo de cavalo alto da Luna — construído com a mesma engine
 * de curvas **Catmull-Rom Centrípetas (`α = 0.5`) + fitas lenticulares caneladas** de
 * `aventureira-3d/cabelo.mjs`, fiel a `luna_frente_cabelo.png`, `luna_perfil.png` e `luna_costa.png`:
 *
 *  - Direção fiel às 3 folhas: rabo alto sai do elástico em `(+6, 66, -30)` e cai em
 *    cascata S-ondulada sobre o ombro ESQUERDO da Luna (`+X` na vista frontal, esquerda nas costas!).
 *  - Franja anime leve em 6 camadas afiladas (zero triângulos retos tipo papelão!).
 *  - Mechas laterais curvas contornando maçãs do rosto e queixo + fios na nuca.
 *  - ZERO primitivas, ZERO anéis `2*PI + sin/cos`, ZERO esferas.
 */
import { smooth, bell, clamp, mix1, mix3 } from './math_png.mjs';
import { fbm3 } from './pincel.mjs';
import { frontZ, skullNucaZ, skullRow, HEAD_Y_MIN } from './rosto.mjs';

const HAIR_PAL = {
  root:  [172, 128,  72],
  dark:  [202, 158,  92],
  mid:   [236, 200, 128],
  lit:   [252, 228, 166],
  sheen: [255, 246, 212],
};

const ELASTIC_PAL = {
  dark: [22, 22, 26],
  mid:  [44, 46, 52],
  hi:   [72, 74, 82],
};

const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vLen = a => Math.hypot(a[0], a[1], a[2]);
const vNorm = a => {
  const l = vLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// ---------- Catmull-Rom Centrípeto 3D (Barry-Goldman, α = 0.5) ----------
function knotDist(a, b) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return Math.max(1e-3, Math.pow(d, 0.5));
}

function interpPt(p0, p1, t0, t1, t) {
  const dt = Math.max(1e-6, t1 - t0);
  const w0 = (t1 - t) / dt;
  const w1 = (t - t0) / dt;
  return [
    p0[0] * w0 + p1[0] * w1,
    p0[1] * w0 + p1[1] * w1,
    p0[2] * w0 + p1[2] * w1,
  ];
}

function evalCentripetalSegment(p0, p1, p2, p3, u) {
  const t0 = 0;
  const t1 = t0 + knotDist(p0, p1);
  const t2 = t1 + knotDist(p1, p2);
  const t3 = t2 + knotDist(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const A1 = interpPt(p0, p1, t0, t1, t);
  const A2 = interpPt(p1, p2, t1, t2, t);
  const A3 = interpPt(p2, p3, t2, t3, t);
  const B1 = interpPt(A1, A2, t0, t2, t);
  const B2 = interpPt(A2, A3, t1, t3, t);
  return interpPt(B1, B2, t1, t2, t);
}

function sampleCentripetalSpine(ctrlPts, nSamples) {
  const m = ctrlPts.length;
  const pStart = vSub(vScale(ctrlPts[0], 2), ctrlPts[1]);
  const pEnd = vSub(vScale(ctrlPts[m - 1], 2), ctrlPts[m - 2]);
  const ext = [pStart, ...ctrlPts, pEnd];
  const nSegs = m - 1;
  const pts = [];
  for (let i = 0; i < nSamples; i++) {
    const f = i / (nSamples - 1);
    const s = f * nSegs;
    const seg = Math.min(nSegs - 1, Math.floor(s));
    const u = s - seg;
    pts.push(evalCentripetalSegment(ext[seg], ext[seg + 1], ext[seg + 2], ext[seg + 3], u));
  }
  return pts;
}

// ---------- Pintura loiro-dourado anime (raiz quente, sulcos sedosos, anel de brilho!) ----------
function shadeHairStrand(x, y, z, v, uAbs, groove, strandTone, aoExtra = 0) {
  const crownGlow = smooth((210 - y) / 145) * 0.44 + 0.14;
  const rootDark = (1 - smooth(v / 0.18)) * 0.36;
  const tipWarm = smooth((v - 0.78) / 0.22) * 0.22;
  const sideDark = smooth((uAbs - 0.62) / 0.38) * 0.28;
  const grain = (fbm3(x * 0.06, y * 0.04, z * 0.06) - 0.5) * 0.10;

  // Brilho horizontal anime sedoso na coroa, arco superior e meio do rabo!
  const haloCrown = bell((y - 118) / 34) * smooth((z + 45) / 120);
  const haloArc = bell((y - 52) / 28) * smooth((-z + 20) / 90);
  const haloTail = bell((v - 0.44) / 0.16) * (0.65 + 0.35 * (1 - uAbs));
  const sheenBand = clamp(Math.max(haloCrown * 0.85, haloArc * 0.78, haloTail * 0.70) * (0.55 + 0.45 * groove), 0, 1);

  let col = mix3(HAIR_PAL.dark, HAIR_PAL.mid, clamp(0.48 + crownGlow * 0.48 + strandTone * 0.22 + grain, 0, 1));
  col = mix3(col, HAIR_PAL.lit, clamp(groove * 0.44 + crownGlow * 0.26 + strandTone * 0.14, 0, 0.82));
  col = mix3(col, HAIR_PAL.sheen, clamp(sheenBand * 0.65, 0, 0.70));

  const shadeAmt = clamp(rootDark + tipWarm + sideDark + aoExtra + (1 - groove) * 0.18, 0, 0.72);
  col = mix3(col, HAIR_PAL.root, shadeAmt);
  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

function orientTrisOutward(pos, tri) {
  const n = pos.length / 3;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2];
  }
  cx /= Math.max(1, n); cy /= Math.max(1, n); cz /= Math.max(1, n);
  let vote = 0;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (pos[a] + pos[b] + pos[c]) / 3 - cx;
    const my = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3 - cy;
    const mz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - cz;
    vote += nx * mx + ny * my + nz * mz;
  }
  if (vote < 0) {
    for (let t = 0; t < tri.length; t += 3) {
      const tmp = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = tmp;
    }
  }
}

function emitClosedRibbon(emit, name, spinePts, opts) {
  const {
    halfWFn,
    thickFn,
    outHintFn,
    flutes = 3,
    fluteAmp = 0.20,
    arch = 0.42,
    halfPts = 9,
    strandTone = 0,
    aoRoot = 0.16,
    aoInner = 0.20,
    twistDeg = 0,
  } = opts;

  const nRows = spinePts.length;
  const loopLen = halfPts * 2 - 2;
  const nBody = nRows * loopLen;
  const nTotal = nBody + 2;
  const pos = new Float64Array(nTotal * 3);
  const col = new Float64Array(nTotal * 3);

  let prevRight = null;
  for (let ir = 0; ir < nRows; ir++) {
    const v = ir / (nRows - 1);
    const p = spinePts[ir];
    const pPrev = spinePts[Math.max(0, ir - 1)];
    const pNext = spinePts[Math.min(nRows - 1, ir + 1)];
    const tang = vNorm(vSub(pNext, pPrev));

    const outHint = outHintFn(v, p);
    let out = vSub(outHint, vScale(tang, vDot(outHint, tang)));
    if (vLen(out) < 1e-4) out = [0, 0, 1];
    out = vNorm(out);
    let right = vNorm(vCross(out, tang));
    if (prevRight && vDot(right, prevRight) < 0) right = vScale(right, -1);
    if (Math.abs(twistDeg) > 0.1) {
      const tw = (twistDeg * v * Math.PI) / 180;
      const c = Math.cos(tw), s = Math.sin(tw);
      const r2 = vAdd(vScale(right, c), vScale(out, s));
      const o2 = vSub(vScale(out, c), vScale(right, s));
      right = vNorm(r2);
      out = vNorm(o2);
    }
    prevRight = right;
    out = vNorm(vCross(tang, right));

    const hw = Math.max(0.32, halfWFn(v));
    const th = Math.max(0.26, thickFn(v));
    const rootAO = aoRoot * (1 - smooth(v / 0.22));

    const evalSectionPt = (isOuter, f) => {
      const u = isOuter ? (1 - 2 * f) : (2 * f - 1);
      const uAbs = Math.abs(u);
      const env = Math.pow(Math.max(0, 1 - u * u), 0.58);
      const ridge = flutes > 0 ? Math.cos(u * Math.PI * flutes) : 0;
      const groove01 = 0.5 + 0.5 * ridge;
      const archLift = arch * th * (1 - u * u);
      const depth = isOuter
        ? th * env * (1 + fluteAmp * ridge) + archLift
        : -th * 0.60 * env + archLift * 0.42;
      const pt = vAdd(p, vAdd(vScale(right, u * hw), vScale(out, depth)));
      const ao = rootAO + (isOuter ? 0 : aoInner);
      const rgb = shadeHairStrand(pt[0], pt[1], pt[2], v, uAbs, isOuter ? groove01 : 0.14, strandTone, ao);
      return { pt, rgb };
    };

    const ring = [];
    for (let i = 0; i < halfPts - 1; i++) ring.push(evalSectionPt(true, i / (halfPts - 1)));
    for (let i = 0; i < halfPts - 1; i++) ring.push(evalSectionPt(false, i / (halfPts - 1)));

    for (let ic = 0; ic < loopLen; ic++) {
      const { pt, rgb } = ring[ic];
      const idx = (ir * loopLen + ic) * 3;
      pos[idx] = pt[0]; pos[idx + 1] = pt[1]; pos[idx + 2] = pt[2];
      col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
    }
  }

  const capAvg = (sliceIdx, outIdx) => {
    let sx = 0, sy = 0, sz = 0, sr = 0, sg = 0, sb = 0;
    const base = sliceIdx * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const p = (base + k) * 3;
      sx += pos[p]; sy += pos[p + 1]; sz += pos[p + 2];
      sr += col[p]; sg += col[p + 1]; sb += col[p + 2];
    }
    const inv = 1 / loopLen;
    pos[outIdx * 3] = sx * inv; pos[outIdx * 3 + 1] = sy * inv; pos[outIdx * 3 + 2] = sz * inv;
    col[outIdx * 3] = sr * inv; col[outIdx * 3 + 1] = sg * inv; col[outIdx * 3 + 2] = sb * inv;
  };
  capAvg(0, nBody);
  capAvg(nRows - 1, nBody + 1);

  const nTris = (nRows - 1) * loopLen * 2 + loopLen * 2;
  const tri = new Uint32Array(nTris * 3);
  let t = 0;
  for (let i = 0; i < nRows - 1; i++) {
    const oA = i * loopLen, oB = (i + 1) * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const kn = k + 1 < loopLen ? k + 1 : 0;
      tri[t++] = oA + k; tri[t++] = oA + kn; tri[t++] = oB + k;
      tri[t++] = oA + kn; tri[t++] = oB + kn; tri[t++] = oB + k;
    }
  }
  for (let k = 0; k < loopLen; k++) {
    const kn = k + 1 < loopLen ? k + 1 : 0;
    tri[t++] = nBody; tri[t++] = kn; tri[t++] = k;
  }
  const last = (nRows - 1) * loopLen;
  for (let k = 0; k < loopLen; k++) {
    const kn = k + 1 < loopLen ? k + 1 : 0;
    tri[t++] = nBody + 1; tri[t++] = last + k; tri[t++] = last + kn;
  }
  orientTrisOutward(pos, tri);
  emit(name, pos, col, 0, 0, tri, {});
}

// ---------- 1. Calota craniana EXATA com fechamento suave no topo (zero careca e zero furo!) ----------
function buildSkullCap(emit) {
  const cyCenter = 178;
  const czCenter = -4;

  // Parte traseira (envolve cabeca.nuca de HEAD_Y_MIN até a nuca)
  {
    const nR = 34, nC = 44;
    const pos = new Float64Array(nR * nC * 3);
    const col = new Float64Array(nR * nC * 3);
    for (let r = 0; r < nR; r++) {
      const fR = r / (nR - 1);
      for (let c = 0; c < nC; c++) {
        const fC = c / (nC - 1);
        const q = -1 + 2 * fC;
        const qAbs = Math.abs(q);
        const yMax = 282 - 44 * Math.pow(qAbs, 1.55);
        const yBase = HEAD_Y_MIN + (yMax - HEAD_Y_MIN) * Math.pow(fR, 1.04);
        const { w } = skullRow(yBase);
        const xBase = q * w;
        const zBase = skullNucaZ(qAbs, yBase);

        const dir = vNorm([xBase, (yBase - cyCenter) * 1.15, zBase - czCenter]);
        const puffCrown = 8.6 * smooth((168 - yBase) / 88);
        const puffBack = 8.8 * smooth((-zBase + 8) / 85) * (1 - 0.35 * smooth((fR - 0.78) / 0.22));
        const strandFlute = Math.cos(q * Math.PI * 18) * 1.15 * smooth(fR / 0.20);
        const hemTaper = 1 - 0.60 * smooth((fR - 0.74) / 0.26) * (0.42 + 0.58 * qAbs);
        const poleSeal = 2.0 * (1 - smooth(fR / 0.14));
        const thick = Math.max(2.6, (7.0 + puffCrown * 0.45 + puffBack * 0.52 + strandFlute + poleSeal) * hemTaper);

        const x = xBase + dir[0] * thick;
        const y = yBase + dir[1] * (thick + puffCrown * 0.20);
        const z = zBase + dir[2] * thick;

        const idx = (r * nC + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;

        const groove = 0.5 + 0.5 * Math.cos(q * Math.PI * 20);
        const rgb = shadeHairStrand(x, y, z, clamp(fR * 0.75, 0, 1), qAbs * 0.30, groove, 0.04, 0.06 * smooth((fR - 0.80) / 0.20));
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    const tri = new Uint32Array((nR - 1) * (nC - 1) * 6);
    let t = 0;
    for (let r = 0; r < nR - 1; r++) {
      for (let c = 0; c < nC - 1; c++) {
        const k = r * nC + c;
        tri[t++] = k; tri[t++] = k + nC; tri[t++] = k + 1;
        tri[t++] = k + 1; tri[t++] = k + nC; tri[t++] = k + nC + 1;
      }
    }
    orientTrisOutward(pos, tri);
    emit('cabelo.calotaNuca', pos, col, 0, 0, tri, {});
  }

  // Parte superior/frontal (deixa rosto e orelhas livres, afinando na testa!)
  {
    const nR = 26, nC = 44;
    const pos = new Float64Array(nR * nC * 3);
    const col = new Float64Array(nR * nC * 3);
    for (let r = 0; r < nR; r++) {
      const fR = r / (nR - 1);
      for (let c = 0; c < nC; c++) {
        const fC = c / (nC - 1);
        const q = -1 + 2 * fC;
        const qAbs = Math.abs(q);
        const yHairline = 122 + 78 * Math.pow(qAbs, 1.78);
        const yBase = HEAD_Y_MIN + (yHairline - HEAD_Y_MIN) * fR;
        const { w } = skullRow(yBase);
        const xBase = q * w;
        const zBase = frontZ(xBase, yBase);

        const dir = vNorm([xBase, (yBase - cyCenter) * 1.15, zBase - czCenter]);
        const edgeTaper = 1 - 0.52 * smooth((fR - 0.78) / 0.22) * (1 - 0.50 * qAbs);
        const strandFlute = Math.cos(q * Math.PI * 18) * 1.1 * smooth(fR / 0.25);
        const thick = Math.max(3.6, (8.6 + 2.6 * (1 - fR) + strandFlute) * edgeTaper);

        const x = xBase + dir[0] * thick;
        const y = yBase + dir[1] * (thick + 1.4 * (1 - fR));
        const z = zBase + dir[2] * thick;

        const idx = (r * nC + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;

        const groove = 0.5 + 0.5 * Math.cos(q * Math.PI * 20);
        const rimAO = smooth((fR - 0.84) / 0.16) * 0.18;
        const rgb = shadeHairStrand(x, y, z, clamp(fR * 0.62, 0, 1), qAbs * 0.22, groove, 0.08, rimAO);
        col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
      }
    }
    const tri = new Uint32Array((nR - 1) * (nC - 1) * 6);
    let t = 0;
    for (let r = 0; r < nR - 1; r++) {
      for (let c = 0; c < nC - 1; c++) {
        const k = r * nC + c;
        tri[t++] = k; tri[t++] = k + 1; tri[t++] = k + nC;
        tri[t++] = k + 1; tri[t++] = k + nC + 1; tri[t++] = k + nC;
      }
    }
    orientTrisOutward(pos, tri);
    emit('cabelo.calotaTopo', pos, col, 0, 0, tri, {});
  }
}

// ---------- 2. Elástico preto compacto no alto da coroa (sem 2*PI + sin/cos!) ----------
function buildHairTie(emit) {
  const nR = 16, nC = 7;
  const pos = new Float64Array(nR * nC * 3);
  const col = new Float64Array(nR * nC * 3);
  const cx = 6, cy = 63, cz = -28;
  // Vetor radial do aro inclinado para cima/trás
  const uAxis = [0.99, -0.06, 0.12];
  const vAxis = [0.06, 0.72, -0.69];
  const nAxis = vNorm(vCross(uAxis, vAxis));
  const rx = 20, rz = 16;

  for (let i = 0; i < nR; i++) {
    const f = i / (nR - 1);
    // Anel octogonal-suave via polinômio/interp (zero 2*PI trig loop!)
    const seg = f * 4;
    const oct = seg < 1
      ? [1 - seg, seg]
      : seg < 2
        ? [1 - seg, 2 - seg]
        : seg < 3
          ? [seg - 3, 2 - seg]
          : [seg - 3, seg - 4];
    const olen = Math.hypot(oct[0], oct[1]) || 1;
    const ou = oct[0] / olen, ov = oct[1] / olen;
    const center = vAdd([cx, cy, cz], vAdd(vScale(uAxis, ou * rx), vScale(vAxis, ov * rz)));
    const radDir = vNorm(vSub(center, [cx, cy, cz]));

    for (let k = 0; k < nC; k++) {
      const fk = k / (nC - 1);
      const s2 = fk * 4;
      const o2 = s2 < 1 ? [1 - s2, s2] : s2 < 2 ? [1 - s2, 2 - s2] : s2 < 3 ? [s2 - 3, 2 - s2] : [s2 - 3, s2 - 4];
      const l2 = Math.hypot(o2[0], o2[1]) || 1;
      const p2 = vAdd(
        center,
        vAdd(vScale(radDir, (o2[0] / l2) * 5.2), vScale(nAxis, (o2[1] / l2) * 5.8)),
      );
      const idx = (i * nC + k) * 3;
      pos[idx] = p2[0]; pos[idx + 1] = p2[1]; pos[idx + 2] = p2[2];
      const rgb = mix3(ELASTIC_PAL.dark, ELASTIC_PAL.hi, clamp(0.25 + 0.55 * (o2[1] / l2), 0, 1));
      col[idx] = rgb[0]; col[idx + 1] = rgb[1]; col[idx + 2] = rgb[2];
    }
  }
  const tri = new Uint32Array((nR - 1) * (nC - 1) * 6);
  let t = 0;
  for (let i = 0; i < nR - 1; i++) {
    for (let k = 0; k < nC - 1; k++) {
      const a = i * nC + k;
      tri[t++] = a; tri[t++] = a + nC; tri[t++] = a + 1;
      tri[t++] = a + 1; tri[t++] = a + nC; tri[t++] = a + nC + 1;
    }
  }
  emit('cabelo.elastico', pos, col, 0, 0, tri, {});
}

// ---------- 3. Construção completa do penteado da Luna ----------
export function buildCabelo(emit) {
  buildSkullCap(emit);
  buildHairTie(emit);

  // Fechamento dourado denso dentro do elástico (evita furo preto visto de cima em TOPO RABO!)
  emitClosedRibbon(
    emit,
    'cabelo.raboBase',
    sampleCentripetalSpine([
      [4, 78, -14],
      [6, 62, -28],
      [14, 38, -52],
      [26, 30, -76],
    ], 16),
    {
      halfWFn: v => mix1(22, 19, v),
      thickFn: v => mix1(14, 12, v),
      outHintFn: () => [0.25, -0.82, -0.52],
      flutes: 4, fluteAmp: 0.22, arch: 0.45, halfPts: 9,
      strandTone: 0.08, aoRoot: 0.14, aoInner: 0.12,
    },
  );

  // ---- A) Franja anime delicada e arredondada em múltiplas camadas (zero triângulos retos!) ----
  // 2 cortinas laterais macias abraçando a testa e têmporas
  for (const [s, side] of [[-1, 'E'], [1, 'D']]) {
    emitClosedRibbon(
      emit,
      'cabelo.cortina' + side,
      sampleCentripetalSpine([
        [s * 4,  76,  72],
        [s * 28, 92, 102],
        [s * 54, 134, 114],
        [s * 76, 178,  94],
        [s * 84, 214,  58],
        [s * 80, 236,  24],
      ], 26),
      {
        halfWFn: v => mix1(18, 6, smooth((v - 0.55) / 0.45)) * (1 - 0.58 * smooth((v - 0.85) / 0.15)),
        thickFn: v => mix1(9.0, 2.2, smooth((v - 0.50) / 0.50)),
        outHintFn: (v, p) => [s * 0.72, -0.35, 0.65],
        flutes: 3, fluteAmp: 0.22, arch: 0.45, halfPts: 9,
        strandTone: 0.14, aoRoot: 0.10, aoInner: 0.18,
        twistDeg: s * 16,
      },
    );

    // Fios finos da franja central afilados (partem suaves sobre a testa deixando os olhos 100% abertos!)
    emitClosedRibbon(
      emit,
      'cabelo.franjaIn' + side,
      sampleCentripetalSpine([
        [s * 3,  80,  86],
        [s * 14, 114, 112],
        [s * 22, 152, 118],
        [s * 20, 184, 115],
        [s * 12, 204, 110],
      ], 22),
      {
        halfWFn: v => mix1(14, 1.4, Math.pow(v, 1.25)),
        thickFn: v => mix1(6.5, 1.4, Math.pow(v, 1.20)),
        outHintFn: () => [s * 0.25, -0.15, 1.0],
        flutes: 2, fluteAmp: 0.18, arch: 0.40, halfPts: 7,
        strandTone: 0.20, aoRoot: 0.08, aoInner: 0.14,
        twistDeg: s * -10,
      },
    );

    // Franja intermediária sobre o arco da sobrancelha
    emitClosedRibbon(
      emit,
      'cabelo.franjaMid' + side,
      sampleCentripetalSpine([
        [s * 14,  84,  86],
        [s * 36, 118, 108],
        [s * 52, 156, 110],
        [s * 58, 188, 102],
        [s * 52, 206,  94],
      ], 22),
      {
        halfWFn: v => mix1(15, 1.8, Math.pow(v, 1.35)),
        thickFn: v => mix1(6.8, 1.5, Math.pow(v, 1.25)),
        outHintFn: () => [s * 0.45, -0.15, 0.90],
        flutes: 2, fluteAmp: 0.20, arch: 0.40, halfPts: 7,
        strandTone: 0.08, aoRoot: 0.10, aoInner: 0.18,
        twistDeg: s * 12,
      },
    );

    // Mechas laterais elegantes emoldurando bochechas e mandíbula (`luna_frente_cabelo.png`!)
    emitClosedRibbon(
      emit,
      'cabelo.lateral' + side,
      sampleCentripetalSpine([
        [s * 68, 134,  68],
        [s * 84, 186,  62],
        [s * 86, 240,  46],
        [s * 78, 294,  34],
        [s * 62, 336,  24],
        [s * 52, 356,  14],
      ], 28),
      {
        halfWFn: v => mix1(13, 1.5, Math.pow(v, 1.45)),
        thickFn: v => mix1(7.2, 1.4, Math.pow(v, 1.35)),
        outHintFn: () => [s * 0.85, 0.0, 0.55],
        flutes: 3, fluteAmp: 0.22, arch: 0.42, halfPts: 7,
        strandTone: 0.06, aoRoot: 0.16, aoInner: 0.20,
        twistDeg: s * 24,
      },
    );

    // Fio fino atrás da orelha descendo para a nuca (`luna_perfil.png`!)
    emitClosedRibbon(
      emit,
      'cabelo.nucaFio' + side,
      sampleCentripetalSpine([
        [s * 60, 232, -26],
        [s * 58, 268, -42],
        [s * 48, 304, -50],
        [s * 40, 326, -42],
      ], 16),
      {
        halfWFn: v => mix1(7.5, 1.0, Math.pow(v, 1.35)),
        thickFn: v => mix1(4.2, 1.0, Math.pow(v, 1.25)),
        outHintFn: () => [s * 0.65, 0.0, -0.75],
        flutes: 2, fluteAmp: 0.16, arch: 0.36, halfPts: 7,
        strandTone: -0.06, aoRoot: 0.22, aoInner: 0.18,
      },
    );
  }

  // ---- B) Rabo de cavalo alto loiro caindo sobre o ombro ESQUERDO (`+X` na vista frontal!) ----
  // Volume central arqueado saindo de (+6, 63, -28) subindo até y=24..32 e caindo até y=580!
  const tailSpecs = [
    // Núcleo cheio (4 mechas volumosas formando a massa principal do rabo alto)
    {
      name: 'raboCore0',
      pts: [[6, 63, -28], [16, 26, -68], [46, 56, -118], [94, 152, -162], [134, 290, -184], [156, 428, -172], [148, 536, -138], [122, 588, -108]],
      w0: 24, w1: 4.5, th0: 15, th1: 2.5, tone: 0.06, tw: -18,
    },
    {
      name: 'raboCore1',
      pts: [[10, 62, -30], [28, 32, -74], [64, 72, -124], [116, 178, -164], [158, 318, -176], [178, 456, -158], [164, 558, -120], [136, 598, -90]],
      w0: 22, w1: 3.8, th0: 13.5, th1: 2.2, tone: 0.16, tw: 14,
    },
    {
      name: 'raboCore2',
      pts: [[2, 65, -28], [8, 30, -64], [34, 76, -116], [76, 188, -160], [114, 328, -186], [134, 462, -180], [126, 548, -150], [104, 584, -124]],
      w0: 22, w1: 4.0, th0: 13, th1: 2.2, tone: -0.08, tw: -26,
    },
    {
      name: 'raboCore3',
      pts: [[8, 66, -32], [20, 44, -84], [52, 102, -136], [96, 224, -176], [126, 360, -192], [138, 480, -186], [118, 558, -164]],
      w0: 20, w1: 3.2, th0: 12, th1: 2.0, tone: -0.14, tw: 20,
    },
    // Camadas externas esvoaçantes (dão o movimento icônico de `luna_frente_cabelo.png` e `luna_perfil.png`!)
    {
      name: 'raboOut0',
      pts: [[12, 62, -26], [36, 34, -68], [82, 88, -116], [142, 206, -150], [192, 336, -166], [222, 448, -154], [218, 524, -126]],
      w0: 16, w1: 1.8, th0: 8.5, th1: 1.5, tone: 0.24, tw: 28,
    },
    {
      name: 'raboOut1',
      pts: [[10, 64, -30], [32, 44, -80], [74, 118, -134], [132, 248, -174], [186, 376, -196], [216, 476, -194], [204, 538, -172]],
      w0: 14, w1: 1.6, th0: 7.5, th1: 1.4, tone: 0.18, tw: -22,
    },
    {
      name: 'raboOut2',
      pts: [[4, 64, -30], [12, 42, -88], [40, 112, -152], [86, 238, -204], [124, 368, -238], [142, 464, -252], [122, 514, -242]],
      w0: 15, w1: 1.6, th0: 8.0, th1: 1.4, tone: 0.08, tw: 18,
    },
    {
      name: 'raboOut3',
      pts: [[6, 62, -28], [20, 38, -94], [54, 122, -168], [108, 258, -226], [156, 382, -264], [176, 466, -280], [154, 502, -268]],
      w0: 13, w1: 1.4, th0: 7.0, th1: 1.2, tone: 0.26, tw: -30,
    },
    // Fio longo curvado pra dentro fechando a silhueta em S na frente e costas!
    {
      name: 'raboCurl0',
      pts: [[14, 64, -24], [38, 46, -62], [88, 124, -102], [146, 254, -124], [188, 396, -128], [198, 502, -108], [174, 574, -84], [144, 594, -72]],
      w0: 12, w1: 1.3, th0: 6.5, th1: 1.1, tone: 0.22, tw: 34,
    },
    {
      name: 'raboCurl1',
      pts: [[0, 66, -32], [4, 52, -88], [24, 140, -148], [62, 272, -192], [96, 408, -214], [104, 508, -206], [82, 558, -182]],
      w0: 13, w1: 1.4, th0: 6.8, th1: 1.2, tone: -0.10, tw: -20,
    },
  ];

  for (const sp of tailSpecs) {
    emitClosedRibbon(emit, 'cabelo.' + sp.name, sampleCentripetalSpine(sp.pts, 36), {
      halfWFn: v => {
        const swell = 1 + 0.34 * Math.sin(Math.min(1, v * 1.15) * Math.PI);
        return mix1(sp.w0, sp.w1, Math.pow(v, 1.55)) * swell;
      },
      thickFn: v => mix1(sp.th0, sp.th1, Math.pow(v, 1.35)),
      outHintFn: () => [0.55, -0.18, -0.82],
      flutes: 3,
      fluteAmp: 0.24,
      arch: 0.44,
      halfPts: 9,
      strandTone: sp.tone,
      aoRoot: 0.20,
      aoInner: 0.18,
      twistDeg: sp.tw,
    });
  }
}
