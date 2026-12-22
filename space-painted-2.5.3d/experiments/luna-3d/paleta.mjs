/**
 * Paleta e sombreadores procedurais exclusivos da Luna,
 * medidos diretamente das 6 folhas de referência dela (`luna_*.png`).
 */
import { clamp, smooth, bell, mix3 } from './math_png.mjs';
import { fbm3, brushGrain } from './pincel.mjs';

export const LUNA_PAL = {
  // Pele pêssego clara anime
  skinBase:   [252, 214, 182],
  skinLight:  [255, 232, 208],
  skinMid:    [244, 196, 162],
  skinShadow: [224, 162, 134],
  skinDeep:   [194, 128, 108],
  blush:      [246, 162, 146],

  // Olhos azul-acinzentados suaves + sobrancelhas loiras
  sclera:     [248, 249, 252],
  scleraShad: [204, 212, 224],
  irisDark:   [ 46,  64,  86],
  irisMid:    [ 92, 118, 148],
  irisLight:  [158, 184, 212],
  pupil:      [ 20,  26,  36],
  lash:       [ 30,  26,  28],
  brow:       [194, 150, 108],
  browDark:   [146, 108,  76],

  // Lábios pêssego-rosados
  lipBase:    [246, 164, 138],
  lipHi:      [255, 204, 186],
  lipDeep:    [198, 106,  92],
  mouthIn:    [118,  52,  56],
  tongue:     [218, 118, 118],
  teeth:      [248, 244, 240],

  // Top e shorts esportivos preto-grafite
  clothBlack: [ 42,  42,  46],
  clothMid:   [ 58,  58,  64],
  clothHi:    [ 86,  86,  94],
  clothDeep:  [ 22,  22,  26],
  elastic:    [ 28,  28,  32],

  // Tênis branco esportivo com detalhes grafite/preto
  shoeWhite:  [244, 242, 240],
  shoeCream:  [222, 220, 218],
  shoeGrey:   [176, 178, 182],
  shoeSole:   [206, 206, 210],
  shoeBlack:  [ 34,  34,  38],

  // Metais (colar e brincos prateados)
  silver:     [222, 228, 236],
  silverHi:   [252, 254, 255],
  silverDark: [132, 140, 154],

  // Cabelo loiro dourado luminoso
  hairRoot:   [168, 120,  76],
  hairDark:   [198, 148,  96],
  hairMid:    [232, 186, 126],
  hairLit:    [248, 218, 156],
  hairSheen:  [255, 242, 204],
};

export function paintLunaSkin(x, y, z, frontDot = 0, aoExtra = 0) {
  const g = (brushGrain(x * 0.08, y * 0.08, z * 0.08) - 0.5) * 0.05;
  const fbm = (fbm3(x * 0.035, y * 0.025, z * 0.035) - 0.5) * 0.06;
  const ax = Math.abs(x);

  const key = clamp(0.56 + frontDot * 0.24 - (ax / 340) * 0.16 + fbm + g, 0, 1);
  let col = mix3(LUNA_PAL.skinShadow, LUNA_PAL.skinBase, smooth(key));
  col = mix3(col, LUNA_PAL.skinLight, clamp((key - 0.62) * 1.4, 0, 0.52));

  // Leve rubor em joelhos, ombros e cotovelos
  const knee = bell((y - 1272) / 48) * smooth((frontDot + 0.2) / 0.8);
  const elbow = bell((y - 710) / 34) * smooth((ax - 170) / 45);
  const shoulder = bell((y - 404) / 34) * smooth((ax - 120) / 40);
  const warmJoint = clamp(knee * 0.20 + elbow * 0.12 + shoulder * 0.12, 0, 0.28);
  col = mix3(col, LUNA_PAL.blush, warmJoint);

  // Sombra de contato / profundidade
  if (aoExtra > 0) col = mix3(col, LUNA_PAL.skinDeep, clamp(aoExtra, 0, 0.68));
  return [clamp(col[0], 0, 255), clamp(col[1], 0, 255), clamp(col[2], 0, 255)];
}
