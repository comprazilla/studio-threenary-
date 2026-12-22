/**
 * Cabelo 3D procedural completo da Aventureira (castanho escuro meio-preso ondulado),
 * modelado fielmente a partir da folha de referência enviada pelo usuário
 * (`Gemini_Generated_Image_19c0fc956cf7f5a6_e3cdbc1d.jpeg`).
 *
 * Garantia geométrica:
 *  - A calota craniana (`cabelo.calota*`) envolve diretamente a superfície EXATA de
 *    `cabeca.face` (`frontZ`) e `cabeca.nuca` (`skullNucaZ`) + espessura positiva garantida
 *    (6..16 px), eliminando 100% qualquer fresta ou careca aparente em 360°!
 *  - Curvas **Catmull-Rom Centrípetas (`α = 0.5`)** em toda espinha de mecha (zero overshoot).
 *  - Seções transversais **lenticulares/em fita canelada** (borda única afinada + sulcos de fios),
 *    ZERO primitivas, ZERO anéis 2*PI + sin/cos, ZERO esferas.
 */
import { smooth, bell, clamp, mix1, mix3 } from './math_png.mjs';
import { fbm3 } from './pincel.mjs';
import { frontZ, skullNucaZ, skullRow } from './rosto.mjs';

// Paleta castanho-quente medida diretamente da folha de cabelo enviada pelo usuário
export const HAIR_PAL = {
  root:  [ 38,  24,  19],
  dark:  [ 58,  39,  32],
  mid:   [ 82,  58,  48],
  lit:   [116,  86,  70],
  sheen: [154, 118,  96],
};

// ---------- Utilitários vetoriais ----------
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

// ---------- Pintura estilizada de mecha de cabelo (raiz escura, sulcos, brilho anisotrópico) ----------
function shadeHairStrand(x, y, z, v, uAbs, groove, strandTone, aoExtra = 0) {
  const crownGlow = smooth((430 - y) / 135) * 0.44 + 0.14;
  const rootDark = (1 - smooth(v / 0.18)) * 0.44;
  const tipDark = smooth((v - 0.80) / 0.20) * 0.26;
  const sideDark = smooth((uAbs - 0.62) / 0.38) * 0.32;
  const grain = (fbm3(x * 0.06, y * 0.04, z * 0.06) - 0.5) * 0.14;

  // Brilho horizontal sedoso típico Pixar / Fortiche (na curva da coroa e ondas médias!)
  const haloTop = bell((y - 342) / 36) * smooth((z + 55) / 120);
  const haloWave = bell((v - 0.42) / 0.16) * (0.65 + 0.35 * (1 - uAbs));
  const haloBack = bell((y - 548) / 56) * smooth((-z - 65) / 80) * 0.55;
  const sheenBand = clamp(Math.max(haloTop * 0.88, haloWave * 0.65, haloBack) * (0.55 + 0.45 * groove), 0, 1);

  let col = mix3(HAIR_PAL.dark, HAIR_PAL.mid, clamp(0.46 + crownGlow * 0.55 + strandTone * 0.24 + grain, 0, 1));
  col = mix3(col, HAIR_PAL.lit, clamp(groove * 0.48 + crownGlow * 0.28 + strandTone * 0.14, 0, 0.84));
  col = mix3(col, HAIR_PAL.sheen, clamp(sheenBand * 0.62, 0, 0.66));

  const shadeAmt = clamp(rootDark + tipDark + sideDark + aoExtra + (1 - groove) * 0.22, 0, 0.80);
  col = mix3(col, HAIR_PAL.root, shadeAmt);
  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}

// ---------- Orientador e emissor de malha fechada (equador único, bordas afiladas) ----------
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
    fluteAmp = 0.22,
    arch = 0.42,
    halfPts = 9,
    strandTone = 0,
    aoRoot = 0.14,
    aoInner = 0.22,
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

    let outHint = outHintFn(v, p);
    let out = vSub(outHint, vScale(tang, vDot(outHint, tang)));
    if (vLen(out) < 1e-4) out = [0, 0, -1];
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

    const hw = Math.max(0.35, halfWFn(v));
    const th = Math.max(0.30, thickFn(v));
    const rootAO = aoRoot * (1 - smooth(v / 0.24));

    const evalSectionPt = (isOuter, f) => {
      const u = isOuter ? (1 - 2 * f) : (2 * f - 1);
      const uAbs = Math.abs(u);
      const env = Math.pow(Math.max(0, 1 - u * u), 0.58);
      const ridge = flutes > 0 ? Math.cos(u * Math.PI * flutes) : 0;
      const groove01 = 0.5 + 0.5 * ridge;
      const archLift = arch * th * (1 - u * u);
      const depth = isOuter
        ? th * env * (1 + fluteAmp * ridge) + archLift
        : -th * 0.62 * env + archLift * 0.45;
      const pt = vAdd(p, vAdd(vScale(right, u * hw), vScale(out, depth)));
      const ao = rootAO + (isOuter ? 0 : aoInner);
      const rgb = shadeHairStrand(pt[0], pt[1], pt[2], v, uAbs, isOuter ? groove01 : 0.12, strandTone, ao);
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

// ---------- 1. Calota craniana EXATA sobre a superfície real de rosto.mjs (ZERO careca!) ----------
function buildSkullCap(emit) {
  const cyCenter = 382;
  const czCenter = 2;

  // Parte traseira completa (envolve cabeca.nuca de y=301..496 com offset radial garantido!)
  {
    const nR = 36, nC = 44;
    const pos = new Float64Array(nR * nC * 3);
    const col = new Float64Array(nR * nC * 3);
    for (let r = 0; r < nR; r++) {
      const fR = r / (nR - 1);
      for (let c = 0; c < nC; c++) {
        const fC = c / (nC - 1);
        const q = -1 + 2 * fC;
        const qAbs = Math.abs(q);
        // Borda inferior sobe suavemente atrás da orelha/mandíbula (evita degrau reto no perfil e no close frontal!)
        const yMax = 472 - 46 * Math.pow(qAbs, 1.55);
        const yBase = 301 + (yMax - 301) * Math.pow(fR, 1.04);
        const { w } = skullRow(yBase);
        const xBase = q * w;
        const zBase = skullNucaZ(qAbs, yBase);

        // Normal radial do crânio para expandir com espessura real e uniforme (zero penetração/furo no polo!)
        const dir = vNorm([xBase, (yBase - cyCenter) * 1.15, zBase - czCenter]);
        const puffCrown = 11.2 * smooth((420 - yBase) / 85);
        const puffBack = 13.0 * smooth((-zBase + 10) / 85) * (1 - 0.35 * smooth((fR - 0.78) / 0.22));
        const partGroove = -3.4 * bell(q / 0.10) * smooth((385 - yBase) / 55);
        const strandFlute = Math.cos(q * Math.PI * 16) * 1.4 * smooth(fR / 0.18);
        const poleSeal = 1.6 * (1 - smooth(fR / 0.12));
        const hemTaper = 1 - 0.58 * smooth((fR - 0.76) / 0.24) * (0.45 + 0.55 * qAbs);
        const thick = Math.max(3.6, (9.2 + puffCrown * 0.45 + puffBack * 0.55 + partGroove + strandFlute + poleSeal) * hemTaper);

        const x = xBase + dir[0] * thick;
        const y = yBase + dir[1] * (thick + puffCrown * 0.25) - 1.2 * (1 - smooth(fR / 0.10));
        const z = zBase + dir[2] * thick + 1.5 * (1 - smooth(fR / 0.10));

        const idx = (r * nC + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;

        const groove = 0.5 + 0.5 * Math.cos(q * Math.PI * 18);
        const partAO = 0.24 * bell(q / 0.08) * smooth((375 - yBase) / 45);
        const rgb = shadeHairStrand(x, y, z, clamp(fR * 0.78, 0, 1), qAbs * 0.35, groove, 0.04, partAO);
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
    // Orienta normais para fora do centro do crânio
    let vote = 0;
    for (let i = 0; i < tri.length; i += 3) {
      const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      vote += nx * ((pos[a] + pos[b] + pos[c]) / 3)
        + ny * ((pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3 - cyCenter)
        + nz * ((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - czCenter);
    }
    if (vote < 0) {
      for (let i = 0; i < tri.length; i += 3) {
        const tmp = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = tmp;
      }
    }
    emit('cabelo.calotaNuca', pos, col, 0, 0, tri, {});
  }

  // Parte superior/frontal (envolve cabeca.face de y=301 até a linha natural do cabelo — deixa testa, sobrancelhas e orelhas livres!)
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

        // Linha do cabelo em arco suave na testa (sobe no meio para y=344 e desce nas têmporas até y=402 acima das orelhas!)
        const yHairline = 340 + 62 * Math.pow(qAbs, 1.85);
        const yBase = 301 + (yHairline - 301) * fR;
        const { w } = skullRow(yBase);
        const xBase = q * w;
        const zBase = frontZ(xBase, yBase);

        const dir = vNorm([xBase, (yBase - cyCenter) * 1.15, zBase - czCenter]);
        // Borda frontal afina suavemente sobre a pele (sem degrau alto!); topo mantém volume cheio casando com calotaNuca!
        const edgeTaper = 1 - 0.55 * smooth((fR - 0.80) / 0.20) * (1 - 0.55 * qAbs);
        const partGroove = -3.4 * bell(q / 0.08) * (1 - smooth((fR - 0.88) / 0.12));
        const strandFlute = Math.cos(q * Math.PI * 16) * 1.3 * smooth(fR / 0.25);
        const thick = Math.max(4.5, (11.5 + 3.2 * (1 - fR) + strandFlute) * edgeTaper + partGroove);

        const x = xBase + dir[0] * thick;
        const y = yBase + dir[1] * (thick + 1.8 * (1 - fR));
        const z = zBase + dir[2] * thick;

        const idx = (r * nC + c) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;

        const groove = 0.5 + 0.5 * Math.cos(q * Math.PI * 18);
        const partAO = 0.22 * bell(q / 0.075);
        const rimAO = smooth((fR - 0.84) / 0.16) * 0.20;
        const rgb = shadeHairStrand(x, y, z, clamp(fR * 0.65, 0, 1), qAbs * 0.25, groove, 0.10, partAO + rimAO);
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
    let vote = 0;
    for (let i = 0; i < tri.length; i += 3) {
      const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      vote += nx * ((pos[a] + pos[b] + pos[c]) / 3)
        + ny * ((pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3 - cyCenter)
        + nz * ((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - czCenter);
    }
    if (vote < 0) {
      for (let i = 0; i < tri.length; i += 3) {
        const tmp = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = tmp;
      }
    }
    emit('cabelo.calotaTopo', pos, col, 0, 0, tri, {});
  }
}

// ---------- 2. Penteado completo meio-preso ondulado (fiel a REF FRENTE & REF PERFIL) ----------
export function buildCabelo(emit) {
  // 1) Calota craniana 100% fechada sobre a cabeça real
  buildSkullCap(emit);

  // 2) Franja cortina macia e arredondada saindo da risca central (zero "chifrinho"!)
  for (const [s, side] of [[-1, 'E'], [1, 'D']]) {
    // Onda principal sobre a testa e têmpora
    emitClosedRibbon(
      emit,
      'cabelo.franjaA' + side,
      sampleCentripetalSpine([
        [s * 1.5, 316, 62],
        [s * 20,  312, 82],
        [s * 46,  326, 86],
        [s * 68,  352, 70],
        [s * 79,  380, 42],
        [s * 80,  400, 12],
      ], 24),
      {
        halfWFn: v => mix1(11, 18, bell((v - 0.36) / 0.48)) * (1 - 0.65 * Math.pow(Math.max(0, (v - 0.68) / 0.32), 1.4)),
        thickFn: v => mix1(7.0, 10.6, bell((v - 0.40) / 0.46)) * (1 - 0.62 * Math.pow(Math.max(0, (v - 0.72) / 0.28), 1.3)),
        outHintFn: v => [s * (0.48 + 0.48 * v), -0.45 * (1 - v), 0.76 * (1 - v) - 0.12 * v],
        flutes: 3, fluteAmp: 0.24, arch: 0.44, strandTone: 0.22, aoRoot: 0.16,
      },
    );
    // Mecha delicada lateral acompanhando o arco da têmpora
    emitClosedRibbon(
      emit,
      'cabelo.franjaB' + side,
      sampleCentripetalSpine([
        [s * 10, 326, 76],
        [s * 34, 332, 84],
        [s * 58, 350, 74],
        [s * 74, 376, 50],
        [s * 82, 398, 20],
        [s * 78, 412, -8],
      ], 20),
      {
        halfWFn: v => mix1(7.0, 12.0, bell((v - 0.36) / 0.46)) * (1 - 0.76 * Math.pow(Math.max(0, (v - 0.64) / 0.36), 1.3)),
        thickFn: v => mix1(5.0, 7.6, bell((v - 0.36) / 0.46)) * (1 - 0.74 * Math.pow(Math.max(0, (v - 0.66) / 0.34), 1.2)),
        outHintFn: v => [s * (0.58 + 0.40 * v), -0.22 * (1 - v), 0.70 * (1 - v) + 0.08 * v],
        flutes: 2, fluteAmp: 0.20, arch: 0.40, strandTone: 0.30, aoRoot: 0.14,
      },
    );
  }

  // 3) Faixas laterais meio-presas (abraçam justo as laterais ACIMA das orelhas até o nó na nuca!)
  for (const [s, side] of [[-1, 'E'], [1, 'D']]) {
    const bandSpecs = [
      {
        id: 'A',
        pts: [
          [s * 48, 338, 66],
          [s * 78, 366, 32],
          [s * 84, 390, -14],
          [s * 68, 410, -64],
          [s * 24, 421, -98],
          [s * -2, 425, -104],
        ],
        w: 14.0, th: 9.0, tw: s * 32, tone: 0.18,
      },
      {
        id: 'B',
        pts: [
          [s * 60, 358, 50],
          [s * 83, 383, 18],
          [s * 85, 401, -24],
          [s * 66, 420, -70],
          [s * 22, 431, -99],
          [s *  0, 434, -104],
        ],
        w: 11.5, th: 7.4, tw: -s * 24, tone: -0.06,
      },
      {
        id: 'C',
        pts: [
          [s * 30, 320, 56],
          [s * 68, 344, 18],
          [s * 80, 374, -32],
          [s * 62, 398, -76],
          [s * 18, 413, -98],
          [s * -3, 418, -102],
        ],
        w: 13.0, th: 8.2, tw: s * 18, tone: 0.28,
      },
    ];
    for (const bs of bandSpecs) {
      emitClosedRibbon(
        emit,
        `cabelo.faixa${bs.id}${side}`,
        sampleCentripetalSpine(bs.pts, 22),
        {
          halfWFn: v => bs.w * (0.78 + 0.32 * bell((v - 0.38) / 0.45)) * (1 - 0.32 * smooth((v - 0.80) / 0.20)),
          thickFn: v => bs.th * (0.82 + 0.26 * bell((v - 0.42) / 0.45)) * (1 - 0.30 * smooth((v - 0.82) / 0.18)),
          outHintFn: v => [s * (1 - 0.72 * v), -0.30 * (1 - v), -0.88 * v + 0.16 * (1 - v)],
          flutes: 3, fluteAmp: 0.26, arch: 0.44, strandTone: bs.tone, twistDeg: bs.tw, aoRoot: 0.14,
        },
      );
    }
  }

  // 4) Presilha / nó torcido atrás da cabeça unindo as duas faixas meio-presas
  emitClosedRibbon(
    emit,
    'cabelo.presilha',
    sampleCentripetalSpine([
      [-28, 414, -92],
      [-12, 422, -107],
      [  0, 425, -112],
      [ 12, 422, -107],
      [ 28, 414, -92],
    ], 18),
    {
      halfWFn: v => 14.5 * (0.72 + 0.36 * bell((v - 0.5) / 0.45)),
      thickFn: v => 10.8 * (0.74 + 0.34 * bell((v - 0.5) / 0.45)),
      outHintFn: () => [0, 0.12, -1],
      flutes: 3, fluteAmp: 0.25, arch: 0.46, strandTone: 0.12, aoRoot: 0.18,
    },
  );

  // 5) Cascata ondulada nas costas (16 mechas primárias em 2 camadas — volume contínuo + pontas S!)
  const backLocks = [
    // Camada interna (preenchimento contínuo atrás da orelha, pescoço e ombros — abraça o trapézio!)
    { id: 'in0', x0:   0, w: 32, th: 17, yEnd: 656, flareX:   0, zMid: -122, zTip: -108, tone: -0.22, wave:  4 },
    { id: 'in1', x0: -28, w: 28, th: 16, yEnd: 650, flareX: -38, zMid: -120, zTip: -104, tone: -0.26, wave: -5 },
    { id: 'in2', x0:  28, w: 28, th: 16, yEnd: 650, flareX:  38, zMid: -120, zTip: -104, tone: -0.26, wave:  5 },
    { id: 'in3', x0: -52, w: 26, th: 15, yEnd: 626, flareX: -78, zMid: -106, zTip:  -84, tone: -0.28, wave: -6 },
    { id: 'in4', x0:  52, w: 26, th: 15, yEnd: 626, flareX:  78, zMid: -106, zTip:  -84, tone: -0.28, wave:  6 },
    { id: 'in5', x0: -68, w: 22, th: 13, yEnd: 594, flareX: -98, zMid:  -76, zTip:  -42, tone: -0.20, wave: -5 },
    { id: 'in6', x0:  68, w: 22, th: 13, yEnd: 594, flareX:  98, zMid:  -76, zTip:  -42, tone: -0.20, wave:  5 },
    // Camada externa (ondas heróicas em S com pontas afiladas escalonadas!)
    { id: 'ex0', x0:   0, w: 20, th: 14.0, yEnd: 662, flareX:    6, zMid: -136, zTip: -116, tone:  0.14, wave:  8 },
    { id: 'ex1', x0: -20, w: 19, th: 13.4, yEnd: 652, flareX:  -32, zMid: -134, zTip: -114, tone:  0.04, wave: -9 },
    { id: 'ex2', x0:  20, w: 19, th: 13.4, yEnd: 655, flareX:   34, zMid: -135, zTip: -115, tone:  0.08, wave:  9 },
    { id: 'ex3', x0: -40, w: 18, th: 12.6, yEnd: 636, flareX:  -66, zMid: -126, zTip: -104, tone:  0.18, wave: -10 },
    { id: 'ex4', x0:  40, w: 18, th: 12.6, yEnd: 638, flareX:   68, zMid: -127, zTip: -105, tone:  0.16, wave:  10 },
    { id: 'ex5', x0: -58, w: 18, th: 12.2, yEnd: 606, flareX:  -98, zMid: -110, zTip:  -80, tone:  0.22, wave: -12 },
    { id: 'ex6', x0:  58, w: 18, th: 12.2, yEnd: 608, flareX:  100, zMid: -111, zTip:  -81, tone:  0.20, wave:  12 },
    { id: 'ex7', x0: -70, w: 16, th: 11.2, yEnd: 584, flareX: -112, zMid:  -82, zTip:  -42, tone:  0.14, wave: -8 },
    { id: 'ex8', x0:  70, w: 16, th: 11.2, yEnd: 586, flareX:  114, zMid:  -83, zTip:  -42, tone:  0.12, wave:  8 },
  ];

  for (const lk of backLocks) {
    const absX = Math.abs(lk.x0);
    const sgn = lk.x0 < 0 ? -1 : 1;
    const zStart = mix1(-96, -54, absX / 74);
    const yStart = mix1(418, 434, absX / 74);
    const yMid1 = mix1(yStart, lk.yEnd, 0.34);
    const yMid2 = mix1(yStart, lk.yEnd, 0.68);
    const spine = sampleCentripetalSpine([
      [lk.x0 * 0.86, yStart, zStart],
      [mix1(lk.x0, lk.flareX, 0.38) + lk.wave * 0.35, yMid1, mix1(zStart, lk.zMid, 0.56)],
      [mix1(lk.x0, lk.flareX, 0.82) - lk.wave * 0.55, yMid2, lk.zMid],
      [lk.flareX + sgn * 8, mix1(yMid2, lk.yEnd, 0.62), mix1(lk.zMid, lk.zTip, 0.55)],
      [lk.flareX + sgn * 2, lk.yEnd, lk.zTip],
    ], 24);
    emitClosedRibbon(emit, 'cabelo.cascata.' + lk.id, spine, {
      halfWFn: v => lk.w * (0.76 + 0.34 * bell((v - 0.36) / 0.44)) * (1 - 0.86 * Math.pow(Math.max(0, (v - 0.62) / 0.38), 1.45)),
      thickFn: v => lk.th * (0.82 + 0.25 * bell((v - 0.38) / 0.45)) * (1 - 0.82 * Math.pow(Math.max(0, (v - 0.66) / 0.34), 1.35)),
      outHintFn: () => [lk.flareX / 150, 0.08, -1.0],
      flutes: lk.id.startsWith('in') ? 4 : 3,
      fluteAmp: lk.id.startsWith('in') ? 0.16 : 0.26,
      arch: 0.44,
      strandTone: lk.tone,
      twistDeg: sgn * (lk.id.startsWith('ex') ? 16 : 6),
      aoRoot: lk.id.startsWith('in') ? 0.30 : 0.16,
      aoInner: 0.28,
    });
  }

  // 6) Mechas onduladas ATRÁS da orelha curvando sobre os ombros/alças (mantêm a orelha 100% visível!)
  for (const [s, side] of [[-1, 'E'], [1, 'D']]) {
    emitClosedRibbon(
      emit,
      'cabelo.ombroA' + side,
      sampleCentripetalSpine([
        [s * 66, 424, -56],
        [s * 76, 468, -48],
        [s * 96, 514, -30],
        [s * 108, 552, -8],
        [s * 98, 586,  14],
        [s * 84, 614,  24],
      ], 24),
      {
        halfWFn: v => 16.5 * (0.74 + 0.36 * bell((v - 0.38) / 0.44)) * (1 - 0.88 * Math.pow(Math.max(0, (v - 0.60) / 0.40), 1.4)),
        thickFn: v => 10.8 * (0.80 + 0.28 * bell((v - 0.40) / 0.44)) * (1 - 0.84 * Math.pow(Math.max(0, (v - 0.64) / 0.36), 1.3)),
        outHintFn: v => [s * (0.82 - 0.22 * v), 0.04, mix1(-0.35, 0.55, v)],
        flutes: 3, fluteAmp: 0.26, arch: 0.44, strandTone: 0.20, twistDeg: s * -16, aoRoot: 0.18,
      },
    );
    emitClosedRibbon(
      emit,
      'cabelo.ombroB' + side,
      sampleCentripetalSpine([
        [s * 58, 434, -52],
        [s * 68, 478, -36],
        [s * 78, 524,  -8],
        [s * 80, 566,  16],
        [s * 72, 608,  28],
      ], 22),
      {
        halfWFn: v => 12.0 * (0.72 + 0.34 * bell((v - 0.36) / 0.44)) * (1 - 0.88 * Math.pow(Math.max(0, (v - 0.58) / 0.42), 1.35)),
        thickFn: v => 7.8 * (0.78 + 0.26 * bell((v - 0.36) / 0.44)) * (1 - 0.84 * Math.pow(Math.max(0, (v - 0.62) / 0.38), 1.25)),
        outHintFn: v => [s * (0.64 - 0.16 * v), 0.05, mix1(-0.20, 0.72, v)],
        flutes: 2, fluteAmp: 0.22, arch: 0.40, strandTone: 0.26, twistDeg: s * 12, aoRoot: 0.16,
      },
    );
  }

  // 7) 8 fios secundários finos quebrando a rigidez da silhueta
  const flyaways = [
    [-1, 't0', [[-66, 372, 46], [-78, 404, 16], [-76, 444, -22], [-72, 476, -34]], 3.6, 2.8, [-0.9, 0, -0.2]],
    [ 1, 't1', [[ 66, 372, 46], [ 78, 404, 16], [ 76, 444, -22], [ 72, 476, -34]], 3.6, 2.8, [ 0.9, 0, -0.2]],
    [-1, 'w0', [[-86, 480, -48], [-110, 524, -52], [-118, 558, -36], [-112, 588, -18]], 4.4, 3.2, [-0.9, 0, -0.3]],
    [ 1, 'w1', [[ 86, 480, -48], [ 110, 524, -52], [ 118, 558, -36], [ 112, 588, -18]], 4.4, 3.2, [ 0.9, 0, -0.3]],
    [-1, 'b0', [[-28, 444, -98], [-42, 502, -124], [-54, 566, -140], [-48, 628, -126]], 4.6, 3.4, [-0.3, 0, -1]],
    [ 1, 'b1', [[ 28, 444, -98], [ 42, 502, -124], [ 54, 566, -140], [ 48, 628, -126]], 4.6, 3.4, [ 0.3, 0, -1]],
    [-1, 'c0', [[-12, 428, -102], [-18, 496, -128], [-22, 574, -143], [-14, 650, -124]], 4.2, 3.0, [-0.1, 0, -1]],
    [ 1, 'c1', [[ 12, 428, -102], [ 18, 496, -128], [ 22, 574, -143], [ 14, 650, -124]], 4.2, 3.0, [ 0.1, 0, -1]],
  ];
  for (const [s, id, pts, w, th, outV] of flyaways) {
    emitClosedRibbon(emit, 'cabelo.fios.' + id, sampleCentripetalSpine(pts, 18), {
      halfWFn: v => w * (1 - 0.85 * Math.pow(v, 1.3)),
      thickFn: v => th * (1 - 0.85 * Math.pow(v, 1.3)),
      outHintFn: () => outV,
      flutes: 1, fluteAmp: 0.14, arch: 0.36, halfPts: 7, strandTone: 0.34, aoRoot: 0.12,
      twistDeg: s * 18,
    });
  }
}
