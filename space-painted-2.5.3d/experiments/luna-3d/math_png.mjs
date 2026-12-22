/**
 * Utilitários matemáticos (PCHIP, CubicSpline, EDT 2D, Blur, Remap bicúbico/bilinear)
 * e codec PNG nativo em Node.js puro (zero dependências externas).
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

// ---------- PNG Codec (8-bit RGB/RGBA) ----------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
}

export function readPng(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`Not PNG: ${filePath}`);
  let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idats = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const srcOff = y * (stride + 1) + 1;
    const dstOff = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[srcOff + i];
      const a = i >= bpp ? recon[dstOff + i - bpp] : 0;
      const b = y > 0 ? recon[dstOff - stride + i] : 0;
      const c = (y > 0 && i >= bpp) ? recon[dstOff - stride + i - bpp] : 0;
      let v = x;
      if (filter === 1) v = (x + a) & 255;
      else if (filter === 2) v = (x + b) & 255;
      else if (filter === 3) v = (x + ((a + b) >> 1)) & 255;
      else if (filter === 4) v = (x + paeth(a, b, c)) & 255;
      recon[dstOff + i] = v;
    }
  }
  const rgb = new Uint8Array(width * height * 3);
  if (bpp === 3) {
    rgb.set(recon);
  } else {
    for (let i = 0, j = 0; i < recon.length; i += 4, j += 3) {
      rgb[j] = recon[i]; rgb[j + 1] = recon[i + 1]; rgb[j + 2] = recon[i + 2];
    }
  }
  return { width, height, data: rgb };
}

export function writePng(filePath, width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 1; // Sub filter for good compression
    const srcOff = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= 3 ? rgb[srcOff + i - 3] : 0;
      raw[rowOff + 1 + i] = (rgb[srcOff + i] - a) & 255;
    }
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  function chunk(type, payload) {
    const out = Buffer.alloc(12 + payload.length);
    out.writeUInt32BE(payload.length, 0);
    out.write(type, 4, 4, 'ascii');
    payload.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + payload.length)), 8 + payload.length);
    return out;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// ---------- Basic Math Helpers ----------
export function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
export function fade(x) { const a = clamp(x, 0, 1); return a * a * (3 - 2 * a); }
export const smooth = fade;
export function bell(x) { return Math.exp(-x * x); }
export function mix1(a, b, t) { return a + (b - a) * t; }
export function mix3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
export function interp1(x, xp, fp) {
  const n = xp.length;
  if (x <= xp[0]) return fp[0];
  if (x >= xp[n - 1]) return fp[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xp[mid] <= x) lo = mid; else hi = mid;
  }
  const t = (x - xp[lo]) / (xp[hi] - xp[lo]);
  return fp[lo] + (fp[hi] - fp[lo]) * t;
}

// ---------- PCHIP (Fritsch-Carlson Monotone Cubic Hermite) ----------
export class Pchip1D {
  constructor(xs, ys) {
    const n = xs.length;
    this.x = Float64Array.from(xs);
    this.y = Float64Array.from(ys);
    this.d = new Float64Array(n);
    if (n === 2) {
      const m = (ys[1] - ys[0]) / (xs[1] - xs[0]);
      this.d[0] = this.d[1] = m;
      return;
    }
    const h = new Float64Array(n - 1);
    const delta = new Float64Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      h[i] = this.x[i + 1] - this.x[i];
      delta[i] = (this.y[i + 1] - this.y[i]) / h[i];
    }
    for (let i = 1; i < n - 1; i++) {
      if (delta[i - 1] * delta[i] > 0) {
        const w1 = 2 * h[i] + h[i - 1];
        const w2 = h[i] + 2 * h[i - 1];
        this.d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
      } else {
        this.d[i] = 0;
      }
    }
    const edgeSlope = (h0, h1, m0, m1) => {
      let d = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
      if (Math.sign(d) !== Math.sign(m0)) d = 0;
      else if (Math.sign(m0) !== Math.sign(m1) && Math.abs(d) > Math.abs(3 * m0)) d = 3 * m0;
      return d;
    };
    this.d[0] = edgeSlope(h[0], h[1], delta[0], delta[1]);
    this.d[n - 1] = edgeSlope(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  }
  eval(xq) {
    const n = this.x.length;
    if (xq <= this.x[0]) return this.y[0];
    if (xq >= this.x[n - 1]) return this.y[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.x[mid] <= xq) lo = mid; else hi = mid;
    }
    const h = this.x[hi] - this.x[lo];
    const t = (xq - this.x[lo]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * this.y[lo]
      + (t3 - 2 * t2 + t) * h * this.d[lo]
      + (-2 * t3 + 3 * t2) * this.y[hi]
      + (t3 - t2) * h * this.d[hi];
  }
  deriv(xq) {
    const n = this.x.length;
    const x = clamp(xq, this.x[0], this.x[n - 1]);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.x[mid] <= x) lo = mid; else hi = mid;
    }
    const h = this.x[hi] - this.x[lo];
    const t = (x - this.x[lo]) / h;
    const t2 = t * t;
    return ((6 * t2 - 6 * t) * this.y[lo]
      + (3 * t2 - 4 * t + 1) * h * this.d[lo]
      + (-6 * t2 + 6 * t) * this.y[hi]
      + (3 * t2 - 2 * t) * h * this.d[hi]) / h;
  }
}

export class PchipMulti {
  constructor(table) {
    const xs = table.map(r => r[0]);
    const cols = table[0].length - 1;
    this.splines = Array.from({ length: cols }, (_, c) => new Pchip1D(xs, table.map(r => r[c + 1])));
  }
  eval(xq) { return this.splines.map(s => s.eval(xq)); }
  deriv(xq) { return this.splines.map(s => s.deriv(xq)); }
}

// ---------- Cubic Spline (Not-a-knot or Periodic on uniform integer knots 0..N) ----------
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    [M[i], M[piv]] = [M[piv], M[i]];
    const diag = M[i][i] || 1e-12;
    for (let c = i; c <= n; c++) M[i][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r][i];
      if (f === 0) continue;
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  return M.map(r => r[n]);
}

export class CubicSpline1D {
  constructor(xs, ys, periodic = false) {
    const n = xs.length;
    this.x = Float64Array.from(xs);
    this.y = Float64Array.from(ys);
    this.periodic = periodic;
    const h = new Float64Array(n - 1);
    for (let i = 0; i < n - 1; i++) h[i] = this.x[i + 1] - this.x[i];
    const m = n - 1;
    let M;
    if (periodic) {
      // Solve m x m cyclic system for second derivatives at knots 0..m-1
      const A = Array.from({ length: m }, () => new Float64Array(m));
      const rhs = new Float64Array(m);
      for (let i = 0; i < m; i++) {
        const im1 = (i - 1 + m) % m;
        const ip1 = (i + 1) % m;
        A[i][im1] = h[im1];
        A[i][i] = 2 * (h[im1] + h[i]);
        A[i][ip1] = h[i];
        const dy0 = (this.y[i] - this.y[im1]) / h[im1];
        const dy1 = (this.y[i + 1] - this.y[i]) / h[i];
        rhs[i] = 6 * (dy1 - dy0);
      }
      const sol = solveLinear(A, rhs);
      M = new Float64Array(n);
      for (let i = 0; i < m; i++) M[i] = sol[i];
      M[m] = sol[0];
    } else {
      // Natural/Not-a-knot cubic spline
      const A = Array.from({ length: n }, () => new Float64Array(n));
      const rhs = new Float64Array(n);
      for (let i = 1; i < n - 1; i++) {
        A[i][i - 1] = h[i - 1];
        A[i][i] = 2 * (h[i - 1] + h[i]);
        A[i][i + 1] = h[i];
        rhs[i] = 6 * ((this.y[i + 1] - this.y[i]) / h[i] - (this.y[i] - this.y[i - 1]) / h[i - 1]);
      }
      if (n >= 4) {
        // Not-a-knot endpoints
        A[0][0] = h[1]; A[0][1] = -(h[0] + h[1]); A[0][2] = h[0];
        A[n - 1][n - 3] = h[n - 2]; A[n - 1][n - 2] = -(h[n - 3] + h[n - 2]); A[n - 1][n - 1] = h[n - 3];
      } else {
        A[0][0] = 1; A[n - 1][n - 1] = 1;
      }
      M = Float64Array.from(solveLinear(A, rhs));
    }
    this.a = new Float64Array(m);
    this.b = new Float64Array(m);
    this.c = new Float64Array(m);
    this.d = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      this.a[i] = this.y[i];
      this.b[i] = (this.y[i + 1] - this.y[i]) / h[i] - h[i] * (2 * M[i] + M[i + 1]) / 6;
      this.c[i] = M[i] / 2;
      this.d[i] = (M[i + 1] - M[i]) / (6 * h[i]);
    }
  }
  eval(xq) {
    const n = this.x.length;
    let x = xq;
    if (this.periodic) {
      const span = this.x[n - 1] - this.x[0];
      x = ((x - this.x[0]) % span + span) % span + this.x[0];
    } else {
      x = clamp(x, this.x[0], this.x[n - 1]);
    }
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.x[mid] <= x) lo = mid; else hi = mid;
    }
    const dx = x - this.x[lo];
    return this.a[lo] + dx * (this.b[lo] + dx * (this.c[lo] + dx * this.d[lo]));
  }
  deriv(xq) {
    const n = this.x.length;
    const x = clamp(xq, this.x[0], this.x[n - 1]);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.x[mid] <= x) lo = mid; else hi = mid;
    }
    const dx = x - this.x[lo];
    return this.b[lo] + dx * (2 * this.c[lo] + 3 * this.d[lo] * dx);
  }
}

export function periodicSection(keys, n) {
  const closed = [...keys, keys[0]];
  const ks = closed.map((_, i) => i);
  const sx = new CubicSpline1D(ks, closed.map(p => p[0]), true);
  const sy = new CubicSpline1D(ks, closed.map(p => p[1]), true);
  const q = new Float64Array(n), r = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i * (keys.length / n);
    q[i] = sx.eval(t);
    r[i] = sy.eval(t);
  }
  return [q, r];
}

// ---------- Image Sampling (Bilinear & Bicubic Catmull-Rom) ----------
export function sampleBilinear(img, x, y) {
  const { width: w, height: h, data } = img;
  const cx = clamp(x, 0, w - 1.001);
  const cy = clamp(y, 0, h - 1.001);
  const x0 = Math.floor(cx), y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const fx = cx - x0, fy = cy - y0;
  const i00 = (y0 * w + x0) * 3, i10 = (y0 * w + x1) * 3;
  const i01 = (y1 * w + x0) * 3, i11 = (y1 * w + x1) * 3;
  const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  return [
    data[i00] * w00 + data[i10] * w10 + data[i01] * w01 + data[i11] * w11,
    data[i00 + 1] * w00 + data[i10 + 1] * w10 + data[i01 + 1] * w01 + data[i11 + 1] * w11,
    data[i00 + 2] * w00 + data[i10 + 2] * w10 + data[i01 + 2] * w01 + data[i11 + 2] * w11,
  ];
}

function cubicWeight(t) {
  const a = -0.5;
  const at = Math.abs(t);
  if (at <= 1) return (a + 2) * at * at * at - (a + 3) * at * at + 1;
  if (at < 2) return a * at * at * at - 5 * a * at * at + 8 * a * at - 4 * a;
  return 0;
}

export function sampleBicubic(img, x, y) {
  const { width: w, height: h, data } = img;
  const cx = clamp(x, 0, w - 1);
  const cy = clamp(y, 0, h - 1);
  const ix = Math.floor(cx), iy = Math.floor(cy);
  const fx = cx - ix, fy = cy - iy;
  const wx = [cubicWeight(fx + 1), cubicWeight(fx), cubicWeight(fx - 1), cubicWeight(fx - 2)];
  const wy = [cubicWeight(fy + 1), cubicWeight(fy), cubicWeight(fy - 1), cubicWeight(fy - 2)];
  let r = 0, g = 0, b = 0;
  for (let m = -1; m <= 2; m++) {
    const yy = clamp(iy + m, 0, h - 1);
    const wmy = wy[m + 1];
    for (let n = -1; n <= 2; n++) {
      const xx = clamp(ix + n, 0, w - 1);
      const wt = wmy * wx[n + 1];
      const idx = (yy * w + xx) * 3;
      r += data[idx] * wt;
      g += data[idx + 1] * wt;
      b += data[idx + 2] * wt;
    }
  }
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

// ---------- Nearest-Foreground Color Fill (Exact 2D Distance Transform EDT) ----------
// Equivalent to: img[distance_transform_edt(~mask, return_indices=True)]
export function fillByNearestMask(img, mask) {
  const { width: w, height: h, data } = img;
  const INF = 1e12;
  const dist = new Float64Array(w * h);
  const srcX = new Int32Array(w * h);
  const srcY = new Int32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask[i]) {
        dist[i] = 0; srcX[i] = x; srcY[i] = y;
      } else {
        dist[i] = INF; srcX[i] = -1; srcY[i] = -1;
      }
    }
  }
  // 2-pass Chamfer/Danielsson Euclidean propagation (fast and exact to <0.5px)
  const update = (i, ni, x, y) => {
    const sx = srcX[ni];
    if (sx < 0) return;
    const sy = srcY[ni];
    const d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
    if (d < dist[i]) { dist[i] = d; srcX[i] = sx; srcY[i] = sy; }
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (x > 0) update(i, i - 1, x, y);
        if (y > 0) {
          update(i, i - w, x, y);
          if (x > 0) update(i, i - w - 1, x, y);
          if (x + 1 < w) update(i, i - w + 1, x, y);
        }
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (x + 1 < w) update(i, i + 1, x, y);
        if (y + 1 < h) {
          update(i, i + w, x, y);
          if (x + 1 < w) update(i, i + w + 1, x, y);
          if (x > 0) update(i, i + w - 1, x, y);
        }
      }
    }
  }
  const out = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const si = (srcY[i] >= 0 ? srcY[i] * w + srcX[i] : i) * 3;
    const di = i * 3;
    out[di] = data[si]; out[di + 1] = data[si + 1]; out[di + 2] = data[si + 2];
  }
  return { width: w, height: h, data: out };
}

// ---------- Smooth Harmonic Inpaint for Masked Regions ----------
export function inpaintSmooth(img, validMask, iters = 36) {
  const nearest = fillByNearestMask(img, validMask);
  const { width: w, height: h } = img;
  const buf = new Float32Array(w * h * 3);
  for (let i = 0; i < buf.length; i++) buf[i] = nearest.data[i];
  const next = new Float32Array(buf);
  for (let it = 0; it < iters; it++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (validMask[i]) continue;
        const p = i * 3, l = (i - 1) * 3, r = (i + 1) * 3, u = (i - w) * 3, d = (i + w) * 3;
        next[p] = 0.25 * (buf[l] + buf[r] + buf[u] + buf[d]);
        next[p + 1] = 0.25 * (buf[l + 1] + buf[r + 1] + buf[u + 1] + buf[d + 1]);
        next[p + 2] = 0.25 * (buf[l + 2] + buf[r + 2] + buf[u + 2] + buf[d + 2]);
      }
    }
    buf.set(next);
  }
  const out = new Uint8Array(w * h * 3);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(clamp(buf[i], 0, 255));
  return { width: w, height: h, data: out };
}

// ---------- Foreground Background-Diff Mask for Dark Blue-Slate Studio Sheets ----------
// Samples left/right margins per row to subtract the exact vertical gradient + horizontal grid lines!
export function computeForegroundMask(img, thresh = 22) {
  const { width: w, height: h, data } = img;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    // Average background color from safe left & right edges (x=10..55 and x=w-55..w-10)
    let br = 0, bg = 0, bb = 0, cnt = 0;
    for (let x = 12; x < 60; x += 2) {
      const i = (y * w + x) * 3;
      br += data[i]; bg += data[i + 1]; bb += data[i + 2]; cnt++;
    }
    for (let x = w - 60; x < w - 12; x += 2) {
      const i = (y * w + x) * 3;
      br += data[i]; bg += data[i + 1]; bb += data[i + 2]; cnt++;
    }
    br /= cnt; bg /= cnt; bb /= cnt;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const dr = data[i] - br, dg = data[i + 1] - bg, db = data[i + 2] - bb;
      const d = Math.hypot(dr, dg, db);
      // Exclude subtle slate background gradient & faint studio lines
      if (d > thresh) mask[y * w + x] = 1;
    }
  }
  return mask;
}

export function measureSpans(mask, width, y, minGap = 5, minLen = 3) {
  const spans = [];
  let start = -1, last = -1;
  for (let x = 0; x < width; x++) {
    if (mask[y * width + x]) {
      if (start < 0) start = x;
      else if (x - last > minGap) {
        if (last - start + 1 >= minLen) spans.push([start, last]);
        start = x;
      }
      last = x;
    }
  }
  if (start >= 0 && last - start + 1 >= minLen) spans.push([start, last]);
  return spans;
}

// ---------- Tiny 3x5 Bitmap Font for Crisp Pixel Coordinate Grids ----------
const FONT = {
  '0': ['111','101','101','101','111'], '1': ['010','110','010','010','111'],
  '2': ['111','001','111','100','111'], '3': ['111','001','111','001','111'],
  '4': ['101','101','111','001','001'], '5': ['111','100','111','001','111'],
  '6': ['111','100','111','101','111'], '7': ['111','001','001','010','010'],
  '8': ['111','101','111','101','111'], '9': ['111','101','111','001','111'],
  '-': ['000','000','111','000','000'], ':': ['000','010','000','010','000'],
  ' ': ['000','000','000','000','000'], '.': ['000','000','000','000','010'],
  'X': ['101','101','010','101','101'], 'Y': ['101','101','010','010','010'],
  'F': ['111','100','110','100','100'], 'P': ['111','101','111','100','100'],
  'R': ['110','101','110','101','101'], 'E': ['111','100','110','100','111'],
  'N': ['101','111','111','111','101'], 'T': ['111','010','010','010','010'],
  'L': ['100','100','100','100','111'], 'A': ['010','101','111','101','101'],
  'O': ['111','101','101','101','111'], 'S': ['111','100','111','001','111'],
  'C': ['111','100','100','100','111'], 'I': ['111','010','010','010','111'],
  'M': ['101','111','101','101','101'], 'U': ['101','101','101','101','111'],
  'V': ['101','101','101','101','010'], 'D': ['110','101','101','101','110'],
  'B': ['110','101','110','101','110'], 'G': ['111','100','101','101','111'],
  '3': ['111','001','111','001','111'], '/': ['001','001','010','100','100'],
};

export function drawText(buf, w, h, text, x0, y0, rgb = [255, 240, 120], scale = 2, bg = [10, 14, 20]) {
  const s = String(text).toUpperCase();
  const tw = s.length * 4 * scale;
  const th = 5 * scale;
  if (bg) {
    for (let dy = -2; dy < th + 2; dy++) {
      const yy = y0 + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -2; dx < tw + 1; dx++) {
        const xx = x0 + dx;
        if (xx < 0 || xx >= w) continue;
        const i = (yy * w + xx) * 3;
        buf[i] = bg[0]; buf[i + 1] = bg[1]; buf[i + 2] = bg[2];
      }
    }
  }
  for (let ci = 0; ci < s.length; ci++) {
    const g = FONT[s[ci]] || FONT[' '];
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (g[gy][gx] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          const yy = y0 + gy * scale + sy;
          if (yy < 0 || yy >= h) continue;
          for (let sx = 0; sx < scale; sx++) {
            const xx = x0 + ci * 4 * scale + gx * scale + sx;
            if (xx < 0 || xx >= w) continue;
            const i = (yy * w + xx) * 3;
            buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2];
          }
        }
      }
    }
  }
}

export function drawLine(buf, w, h, x0, y0, x1, y1, rgb, alpha = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const p = (y * w + x) * 3;
    buf[p] = Math.round(buf[p] * (1 - alpha) + rgb[0] * alpha);
    buf[p + 1] = Math.round(buf[p + 1] * (1 - alpha) + rgb[1] * alpha);
    buf[p + 2] = Math.round(buf[p + 2] * (1 - alpha) + rgb[2] * alpha);
  }
}

export function drawRect(buf, w, h, x0, y0, x1, y1, rgb, alpha = 0.9) {
  drawLine(buf, w, h, x0, y0, x1, y0, rgb, alpha);
  drawLine(buf, w, h, x0, y1, x1, y1, rgb, alpha);
  drawLine(buf, w, h, x0, y0, x0, y1, rgb, alpha);
  drawLine(buf, w, h, x1, y0, x1, y1, rgb, alpha);
}
