/**
 * Pincéis e texturas procedurais 100% repintadas ("papel vegetal") para a Aventureira 3D.
 * Zero cópia de pixels de PNG: toda cor, degradê de pele, trama de tecido, trança de couro,
 * pincelada de sobrancelha/íris e brilho metálico é pintada matematicamente sobre a malha 3D.
 */
import { clamp, mix1, mix3, smooth, bell } from './math_png.mjs';

// Ruído suave determinístico 2D/3D (sem artefatos de grade, ideal para toque pictórico de pincel)
function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}

export function fbm3(x, y, z) {
  return 0.62 * noise3(x, y, z) + 0.28 * noise3(x * 2.13 + 7.1, y * 2.13 - 3.4, z * 2.13 + 1.9)
    + 0.10 * noise3(x * 4.31 - 5.2, y * 4.31 + 2.8, z * 4.31 - 4.7);
}

// Paleta oficial calibrada da Aventureira 3D (usada como tintas puras de pincel, sem copiar PNG)
export const PAL = {
  // Pele quente pêssego/porcelana estilo Pixar
  skinLight:     [242, 204, 178],
  skinMid:       [226, 175, 147],
  skinWarm:      [212, 154, 126],
  skinShadow:    [186, 128, 108],
  skinDeep:      [152,  95,  80],
  scalpTop:      [226, 187, 163],
  scalpSide:     [210, 169, 147],
  scalpBack:     [194, 152, 134],
  blushCoral:    [216, 130, 110],
  noseBlush:     [222, 146, 124],
  kneeBlush:     [208, 136, 114],
  nailBase:      [242, 198, 180],
  nailTip:       [252, 224, 210],
  // Olhos, sobrancelhas e boca
  browDark:      [ 56,  25,  19],
  browSoft:      [112,  66,  52],
  creaseWarm:    [148,  88,  74],
  lidWash:       [188, 132, 116],
  lashBlack:     [ 24,  15,  18],
  scleraLit:     [238, 232, 228],
  scleraShade:   [178, 170, 178],
  tearPink:      [214, 142, 132],
  irisLimb:      [ 14,  34,  34],
  irisDeep:      [ 24,  96,  86],
  irisMid:       [ 48, 168, 150],
  irisGlow:      [138, 234, 214],
  pupil:         [ 12,  14,  18],
  lipUpper:      [182,  86,  70],
  lipLine:       [102,  34,  30],
  lipLower:      [224, 134, 114],
  lipGloss:      [248, 194, 174],
  nostril:       [ 92,  38,  34],
  // Tecidos, couro e latão envelhecido
  tealLit:       [ 88, 148, 138],
  tealMid:       [ 65, 118, 110],
  tealDeep:      [ 42,  82,  78],
  beigeLit:      [212, 196, 170],
  beigeMid:      [188, 168, 140],
  beigeDeep:     [146, 126, 102],
  charcoalLit:   [ 74,  79,  92],
  charcoalMid:   [ 56,  60,  71],
  charcoalDeep:  [ 38,  41,  50],
  shortsMid:     [ 44,  47,  56],
  shortsDeep:    [ 30,  32,  40],
  leatherHi:     [112,  84,  68],
  leatherMid:    [ 78,  58,  48],
  leatherDark:   [ 42,  30,  26],
  brassHi:       [242, 216, 144],
  brassMid:      [184, 146,  76],
  brassDark:     [ 98,  72,  34],
  wrapLit:       [204, 189, 164],
  wrapMid:       [176, 160, 136],
  wrapDeep:      [132, 117,  96],
};

// Sutil toque pictórico de pincelada (mantém acabamento suave e sedoso, nunca barulhento)
export function brushGrain(x, y, z, scale = 0.045, amp = 0.035) {
  const n = fbm3(x * scale, y * scale * 0.65, z * scale) - 0.5;
  return 1 + n * 2 * amp;
}

// Pintura procedural de pele corporal (suave, quente, com variação anatômica e pincelada orgânica)
export function paintBodySkin(x, y, z, frontFacing = 0.5, extraWarm = 0) {
  // Iluminação pintada suave: topo-frente levemente luminoso, laterais e costas mornas
  const f = clamp((frontFacing + 0.75) / 1.65, 0, 1);
  const topGlow = smooth((1450 - y) / 950);
  let col = mix3(PAL.skinShadow, PAL.skinMid, smooth(f));
  col = mix3(col, PAL.skinLight, smooth((f - 0.52) / 0.48) * (0.45 + 0.35 * topGlow));
  if (extraWarm > 0) col = mix3(col, PAL.kneeBlush, clamp(extraWarm, 0, 1));
  const g = brushGrain(x, y, z, 0.032, 0.022);
  return [clamp(col[0] * g, 0, 255), clamp(col[1] * g, 0, 255), clamp(col[2] * g, 0, 255)];
}

// Trama canelada vertical da túnica (malha grossa artesanal com micro-fibra horizontal)
export function knitRibFactor(x, y, z, freq = 1.65) {
  const rib = Math.cos(x * freq + 0.35 * Math.sin(y * 0.035));
  const cross = Math.cos(y * 2.15 + rib * 0.6) * 0.25;
  const grain = (fbm3(x * 0.08, y * 0.08, z * 0.08) - 0.5) * 0.14;
  return 1 + 0.068 * rib + 0.018 * cross + grain;
}

// Trama diagonal sutil de sarja para saia/shorts grafite
export function twillFactor(x, y, z) {
  const diag = Math.sin((x + y * 0.85) * 1.35) * 0.025;
  const grain = (fbm3(x * 0.055, y * 0.055, z * 0.055) - 0.5) * 0.11;
  return 1 + diag + grain;
}

// Padrão procedural de couro trançado (duas fileiras diagonais em espinha de peixe, sem quadriculado)
export function leatherBraidColor(uCoord, vCoord, isLit = 1.0) {
  const dv = Math.abs(vCoord - 0.5);
  // Tira diagonal contínua inclinada para o centro da trança (espinha de peixe limpa)
  const phase = uCoord * 0.48 - dv * 5.8 + (vCoord < 0.5 ? 0 : 1.15);
  const wave = 0.5 + 0.5 * Math.sin(phase);
  // Arredondamento transversal de cada cordão de couro
  const strandProfile = Math.pow(smooth((wave - 0.08) / 0.88), 0.72);
  const centerGroove = 1 - 0.44 * bell((vCoord - 0.5) / 0.065);
  const rimGroove = 0.78 + 0.22 * bell((vCoord - 0.5) / 0.42);
  let col = mix3(PAL.leatherDark, PAL.leatherMid, 0.25 + 0.75 * strandProfile);
  col = mix3(col, PAL.leatherHi, Math.pow(strandProfile, 2.2) * 0.58 * isLit);
  const sh = rimGroove * centerGroove * (0.82 + 0.22 * isLit);
  return [clamp(col[0] * sh, 0, 255), clamp(col[1] * sh, 0, 255), clamp(col[2] * sh, 0, 255)];
}
