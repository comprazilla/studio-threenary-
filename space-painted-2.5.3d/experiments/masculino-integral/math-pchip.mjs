// Núcleo matemático PCHIP monotônico, reamostragem por comprimento de arco 3D e empacotamento de gotas
// 100% independente — sem primitivas Three.js, sem anéis 2*PI empilhados, sem balão sqrt(1-u^2).

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const bell = t => Math.exp(-t * t);
export const fade = t => {
  const u = sat(t);
  return u * u * (3 - 2 * u);
};
export const smooth = (a, b, x) =>
  a <= b
    ? fade((x - a) / Math.max(1e-6, b - a))
    : 1 - fade((x - b) / Math.max(1e-6, a - b));

export function mixRGB(c0, c1, t) {
  const k = sat(t);
  return [
    c0[0] + (c1[0] - c0[0]) * k,
    c0[1] + (c1[1] - c0[1]) * k,
    c0[2] + (c1[2] - c0[2]) * k,
  ];
}

// Coeficientes PCHIP (Fritsch-Carlson) para série monotônica sem overshoot
export function buildPchip(xs, ys) {
  const n = xs.length;
  if (n < 2) throw new Error('PCHIP requer >= 2 pontos');
  const h = new Float64Array(n - 1);
  const delta = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-9, xs[i + 1] - xs[i]);
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const d = new Float64Array(n);
  if (n === 2) {
    d[0] = delta[0];
    d[1] = delta[0];
  } else {
    for (let k = 1; k < n - 1; k++) {
      if (delta[k - 1] * delta[k] <= 0) {
        d[k] = 0;
      } else {
        const w1 = 2 * h[k] + h[k - 1];
        const w2 = h[k] + 2 * h[k - 1];
        d[k] = (w1 + w2) / (w1 / delta[k - 1] + w2 / delta[k]);
      }
    }
    const edgeSlope = (h0, h1, d0, d1) => {
      let slope = ((2 * h0 + h1) * d0 - h0 * d1) / Math.max(1e-9, h0 + h1);
      if (Math.sign(slope) !== Math.sign(d0)) slope = 0;
      else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(slope) > Math.abs(3 * d0)) slope = 3 * d0;
      return slope;
    };
    d[0] = edgeSlope(h[0], h[1], delta[0], delta[1]);
    d[n - 1] = edgeSlope(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  }
  return { xs, ys, h, d };
}

export function evalPchip(pchip, x) {
  const { xs, ys, h, d } = pchip;
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let lo = 0, hi = n - 2;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (x >= xs[mid] && x <= xs[mid + 1]) { lo = mid; break; }
    if (x < xs[mid]) hi = mid - 1;
    else lo = mid + 1;
  }
  const i = Math.min(n - 2, Math.max(0, lo));
  const hiLen = h[i];
  const t = (x - xs[i]) / hiLen;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * ys[i] + h10 * hiLen * d[i] + h01 * ys[i + 1] + h11 * hiLen * d[i + 1];
}

// Compila tabela [t, col0, col1, ...] em avaliador PCHIP rápido
export function compileTablePchip(table) {
  const rows = table.length;
  const cols = table[0].length - 1;
  const xs = new Float64Array(rows);
  for (let r = 0; r < rows; r++) xs[r] = table[r][0];
  const splines = [];
  for (let c = 0; c < cols; c++) {
    const ys = new Float64Array(rows);
    for (let r = 0; r < rows; r++) ys[r] = table[r][c + 1];
    splines.push(buildPchip(xs, ys));
  }
  return t => {
    const out = new Array(cols);
    for (let c = 0; c < cols; c++) out[c] = evalPchip(splines[c], t);
    return out;
  };
}

export function gaussianSmooth1D(arr, sigma = 2.0) {
  const n = arr.length;
  const rad = Math.max(1, Math.ceil(sigma * 2.5));
  const kernel = [];
  let sum = 0;
  for (let k = -rad; k <= rad; k++) {
    const w = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel.push(w);
    sum += w;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let k = -rad; k <= rad; k++) {
      const idx = clamp(i + k, 0, n - 1);
      acc += arr[idx] * kernel[k + rad];
    }
    out[i] = acc;
  }
  return out;
}

// Reamostragem uniforme pelo comprimento de arco euclidiano 3D (elimina acúmulos em dedos/unhas)
// Cada item de `pts` = [x, y, z, r, g, b]
export function resampleRowArc3D(pts, pitch, emitFn) {
  const m = pts.length;
  if (m < 2) {
    if (m === 1) emitFn(pts[0][0], pts[0][1], pts[0][2], pts[0][3], pts[0][4], pts[0][5], pitch);
    return;
  }
  const cum = new Float64Array(m);
  for (let i = 1; i < m; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const dz = pts[i][2] - pts[i - 1][2];
    cum[i] = cum[i - 1] + Math.hypot(dx, dy, dz);
  }
  const total = cum[m - 1];
  const steps = Math.max(2, Math.ceil(total / Math.max(0.2, pitch)));
  let seg = 0;
  for (let s = 0; s <= steps; s++) {
    const target = (s / steps) * total;
    while (seg < m - 2 && cum[seg + 1] < target) seg++;
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen > 1e-6 ? clamp((target - cum[seg]) / segLen, 0, 1) : 0;
    const a = pts[seg];
    const b = pts[seg + 1];
    emitFn(
      mix(a[0], b[0], t),
      mix(a[1], b[1], t),
      mix(a[2], b[2], t),
      mix(a[3], b[3], t),
      mix(a[4], b[4], t),
      mix(a[5], b[5], t),
      pitch
    );
  }
}

export const RIG_META = {
  // Altura total ~1770 mm (em coordenadas 3D: Y=0 no chão, +Y cima, +Z frente, +X direita do modelo)
  floorY: 0,
  crownY: 1742,
  chinY: 1510,
  headPivot: [0, 1528, -14],
  jawPivot: [0, 1578, 4],
  eyeLeft: [-38.5, 1621.5, 84],
  eyeRight: [38.5, 1621.5, 84],
  eyeHalfW: 17.5,
  browY: 1639,
  mouthY: 1554.5,
  lipHalfW: 21.0,

  hipPivot: [0, 888, -6],
  waistPivot: [0, 1020, -4],
  chestPivot: [0, 1220, -8],

  shoulderL: [-162, 1396, -8],
  elbowL: [-212, 1172, -10],
  wristL: [-265, 960, 14],
  shoulderR: [162, 1396, -8],
  elbowR: [212, 1172, -10],
  wristR: [265, 960, 14],

  hipL: [-98, 854, -4],
  kneeL: [-114, 486, 4],
  ankleL: [-123, 98, -16],
  ballL: [-126, 22, 88],
  hipR: [98, 854, -4],
  kneeR: [114, 486, 4],
  ankleR: [123, 98, -16],
  ballR: [126, 22, 88],
};

// Conversão oficial Folha (px: xRight, yDown) <-> Espaço 3D (mm: xRight, yUp, Y=0 chão)
// Folha 1 tem chão em yPx = 1179, topo careca em yPx = 69 (span = 1110 px -> 1742 mm -> ~1.5694 mm/px)
export const SHEET_SCALE = 1742 / 1110;
export const SHEET1_FLOOR_PX = 1179;
export const SHEET1_CX = 243;
export const pxToMmY = yPx => (SHEET1_FLOOR_PX - yPx) * SHEET_SCALE;
export const mmToPxY = yMm => SHEET1_FLOOR_PX - yMm / SHEET_SCALE;

export const LAYERS = [
  'pele',
  // Camadas da Folha 1 (Base)
  'regata',
  'bermuda',
  'chineloL',
  'chineloR',
  // Camadas da Folha 2 (Visual Completo)
  'cabelo',
  'camiseta',
  'blazer',
  'blazerMangaL',
  'blazerMangaR',
  'cinto',
  'chino',
  'tenisL',
  'tenisR',
  // Extremidades
  'bracoL',
  'bracoR',
  'maoL',
  'unhasMaoL',
  'maoR',
  'unhasMaoR',
  'peL',
  'unhasPeL',
  'peR',
  'unhasPeR',
  // Rosto articulado
  'sobrancelhas',
  'sclera',
  'olhos',
  'pupila',
  'brilho',
  'palpebraL',
  'palpebraR',
  'ciliosL',
  'ciliosR',
  'boca',
  'labios',
];

export function createCloud(layerOrder = LAYERS) {
  const buckets = {};
  for (const k of layerOrder) buckets[k] = [];

  // Mistura suave nas juntas (punhos e tornozelos) para apagar emenda de pigmento
  const put = (x, y, z, r, g, b, d, layer) => {
    const arr = buckets[layer];
    if (!arr) throw new Error(`Camada desconhecida: ${layer}`);
    let rr = r, gg = g, bb = b;
    if (layer === 'pele' || layer === 'bracoL' || layer === 'bracoR' || layer === 'maoL' || layer === 'maoR' || layer === 'peL' || layer === 'peR') {
      // Punho (Y ~ 960 mm, |X| > 220)
      const distWrist = Math.abs(y - RIG_META.wristL[1]);
      if (Math.abs(x) > 220 && distWrist < 32) {
        const w = fade((32 - distWrist) / 22);
        const shade = clamp((z - 8) * 0.45, -14, 12);
        rr = mix(rr, 240 + shade, w * 0.72);
        gg = mix(gg, 198 + shade * 0.85, w * 0.72);
        bb = mix(bb, 164 + shade * 0.75, w * 0.72);
      }
      // Tornozelo (Y ~ 98 mm)
      const distAnkle = Math.abs(y - RIG_META.ankleL[1]);
      if (distAnkle < 36) {
        const w = fade((36 - distAnkle) / 24);
        const shade = clamp((z + 10) * 0.42, -14, 12);
        rr = mix(rr, 241 + shade, w * 0.72);
        gg = mix(gg, 199 + shade * 0.85, w * 0.72);
        bb = mix(bb, 165 + shade * 0.75, w * 0.72);
      }
    }
    arr.push(
      x,
      y,
      z,
      clamp(Math.round(rr), 0, 255),
      clamp(Math.round(gg), 0, 255),
      clamp(Math.round(bb), 0, 255),
      d
    );
  };

  return { buckets, put };
}
