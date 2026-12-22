import * as THREE from 'three';

/**
 * HUMANOIT SPECTRAL SKIN PIGMENT, SUBSURFACE DIFFUSION LUT & ANIME CEL SHADER (MIT Port)
 *
 * Ported directly from `azakhary/humanoit`:
 *  - `src/skin/spectrum.js` (Scott Prahl OMLC 400–700nm hemoglobin + Donner/Jensen melanin)
 *  - `src/skin/diffusion.js` (d'Eon et al. GPU Gems 3 six-Gaussian 129x65 HalfFloat SSS LUT)
 *  - `src/studio/anime-lighting.js` & `src/studio/anime-materials.js` (Anime cel bands,
 *    warm-rose vs cool-indigo shadow tinting, dark-dye lift, chin cast shade, Fresnel ink)
 */

// Scott Prahl, OMLC (Gratzer/Kollias). Molar extinction, 400–700 nm by 10 nm.
const OXY_HEMOGLOBIN = [
  266232, 466840, 480360, 246072, 102580, 62816, 44480, 33209.2, 26629.2, 23684.4,
  20932.8, 20035.2, 24202.4, 39956.8, 53236, 43016, 32613.2, 44496, 50104, 14400.8,
  3200, 1506, 942, 610, 442, 368, 319.6, 294, 277.6, 276, 290,
];

const DEOXY_HEMOGLOBIN = [
  223296, 303956, 407560, 528600, 413280, 103292, 23388.8, 16156.4, 14550, 16684,
  20862, 25773.6, 31589.6, 39036.4, 46592, 53412, 53788, 45072, 37020, 28324.4,
  14677.2, 9443.6, 6509.6, 5148.8, 4345.2, 3750.12, 3226.56, 2795.12, 2407.92, 2051.96, 1794.28,
];

const SPECTRAL_BANDS = OXY_HEMOGLOBIN.map((o, i) => {
  const w = 400 + 10 * i;
  const bell = (m: number, a: number, b: number) =>
    Math.exp(-0.5 * ((w - m) * (w < m ? a : b)) ** 2);
  const x =
    1.056 * bell(599.8, 0.0264, 0.0323) +
    0.362 * bell(442, 0.0624, 0.0374) -
    0.065 * bell(501.1, 0.049, 0.0382);
  const y = 0.821 * bell(568.8, 0.0213, 0.0247) + 0.286 * bell(530.9, 0.0613, 0.0322);
  const z = 1.217 * bell(437, 0.0845, 0.0278) + 0.681 * bell(459, 0.0385, 0.0725);
  return {
    x,
    y,
    z,
    eu: 6.6e10 * w ** -3.33,
    ph: 2.9e14 * w ** -4.75,
    o,
    h: DEOXY_HEMOGLOBIN[i],
  };
});

export interface SpectralSkinParams {
  /** -60..+60 (0 = neutral reference pigment) */
  skinMelanin: number;
  /** 0..100 (18 = neutral pheomelanin balance) */
  skinPheo: number;
  /** 40..140 um (80 = neutral epidermis thickness) */
  skinEpidermis: number;
  /** 0..100 (35 = neutral dermal hemoglobin blush) */
  skinBlood: number;
  /** 40..100 (76 = neutral arterial oxygenation) */
  skinOxygen: number;
  /** -50..+50 warm gold vs cool porcelain undertone */
  skinWarmth: number;
  /** -50..+50 olive green-gold vs rosy undertone */
  skinOlive: number;
}

export const DEFAULT_SPECTRAL_SKIN_PARAMS: SpectralSkinParams = {
  skinMelanin: 0,
  skinPheo: 18,
  skinEpidermis: 80,
  skinBlood: 35,
  skinOxygen: 76,
  skinWarmth: 0,
  skinOlive: 0,
};

function integrateSkinSpectrum(
  melanin: number,
  pheo: number,
  depthMm: number,
  blood: number,
  oxygen: number
): [number, number, number] {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (const { x, y, z, eu, ph, o, h } of SPECTRAL_BANDS) {
    const epidermis = 2 * depthMm * melanin * (eu + (ph - eu) * pheo);
    const dermis = blood * (h + (o - h) * oxygen) * ((Math.LN10 * 150) / 645000);
    const r =
      Math.exp(-epidermis) * (0.37 * Math.exp(-0.42 * dermis) + 0.63 * Math.exp(-2.4 * dermis));
    X += x * r;
    Y += y * r;
    Z += z * r;
  }
  return [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ];
}

/**
 * Compute multiplicative linear RGB gain relative to a neutral base albedo.
 * Compresses chroma in log-space as optical depth grows (prevents orange clipping).
 * Ported directly from Humanoit `src/skin/spectrum.js`.
 */
export function spectralSkinGain(
  params: SpectralSkinParams,
  baseRedLinear = 0.65
): [number, number, number] {
  const isNeutral =
    Math.abs(params.skinMelanin) < 0.01 &&
    Math.abs(params.skinPheo - 18) < 0.01 &&
    Math.abs(params.skinEpidermis - 80) < 0.01 &&
    Math.abs(params.skinBlood - 35) < 0.01 &&
    Math.abs(params.skinOxygen - 76) < 0.01 &&
    Math.abs(params.skinWarmth) < 0.01 &&
    Math.abs(params.skinOlive) < 0.01;
  if (isNeutral) return [1, 1, 1];

  const m = 0.036 + 0.145 * (1 - Math.max(0, Math.min(1, baseRedLinear))) ** 3;
  const ref = integrateSkinSpectrum(m, 0.18, 0.08, 0.012, 0.76);
  const mel = params.skinMelanin / 100;
  const rgb = integrateSkinSpectrum(
    Math.max(0.002, m + (mel < 0 ? m * 0.98 : 0.32) * mel),
    params.skinPheo / 100,
    params.skinEpidermis / 1000,
    (params.skinBlood * 0.012) / 35,
    params.skinOxygen / 100
  );
  const warmth = params.skinWarmth * 0.003;
  const olive = params.skinOlive * 0.002;
  const tint: [number, number, number] = [
    warmth - 0.45 * olive,
    olive,
    -warmth - 0.55 * olive,
  ];
  const ratio = rgb.map((v, i) => Math.log(Math.max(0.006, v / Math.max(0.006, ref[i]))));
  const mean = 0.27 * ratio[0] + 0.63 * ratio[1] + 0.1 * ratio[2];
  const chroma = 0.56 / (1 + 0.64 * Math.abs(mean));
  return [
    Math.exp(mean + chroma * (ratio[0] - mean) + tint[0]),
    Math.exp(mean + chroma * (ratio[1] - mean) + tint[1]),
    Math.exp(mean + chroma * (ratio[2] - mean) + tint[2]),
  ];
}

// d'Eon et al., GPU Gems 3 ch. 14, six radial Gaussians for pre-integrated skin SSS LUT.
const SSS_GAUSSIAN_PROFILE: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.08, 0.233, 0.455, 0.649],
  [0.22, 0.1, 0.336, 0.344],
  [0.432, 0.118, 0.198, 0],
  [0.753, 0.113, 0.007, 0.007],
  [1.411, 0.358, 0.004, 0],
  [2.722, 0.078, 0, 0],
];

const LUT_W = 129;
const LUT_H = 65;
let cachedDiffusionPixels: Uint16Array | null = null;

export function integrateSkinDiffusionProfile(): Uint16Array {
  if (cachedDiffusionPixels) return cachedDiffusionPixels;
  const data = new Uint16Array(LUT_W * LUT_H * 4);
  for (let j = 0; j < LUT_H; j++) {
    const curvature = 1.5 * (j / (LUT_H - 1)) ** 2;
    const samples: Array<[number, number, number, number, number, number]> = [];
    for (const [sigma, r, g, b] of SSS_GAUSSIAN_PROFILE) {
      for (let i = -32; i <= 32; i++) {
        const t = i / 8;
        const angle = curvature * sigma * t;
        if (Math.abs(angle) > Math.PI) continue;
        samples.push([Math.cos(angle), Math.sin(angle), Math.exp(-0.5 * t * t), r, g, b]);
      }
    }
    for (let i = 0; i < LUT_W; i++) {
      const cosine = (i * 2) / (LUT_W - 1) - 1;
      const sine = Math.sqrt(Math.max(0, 1 - cosine * cosine));
      let r = 0;
      let g = 0;
      let b = 0;
      let rw = 0;
      let gw = 0;
      let bw = 0;
      for (const [x, y, w, a, c, d] of samples) {
        const irradiance = w * (Math.max(0, x * cosine + y * sine) - Math.max(0, cosine));
        r += irradiance * a;
        g += irradiance * c;
        b += irradiance * d;
        rw += w * a;
        gw += w * c;
        bw += w * d;
      }
      const k = (j * LUT_W + i) * 4;
      data[k] = THREE.DataUtils.toHalfFloat(r / (rw || 1));
      data[k + 1] = THREE.DataUtils.toHalfFloat(g / (gw || 1));
      data[k + 2] = THREE.DataUtils.toHalfFloat(b / (bw || 1));
      data[k + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  cachedDiffusionPixels = data;
  return data;
}

export function createSkinDiffusionTexture(): THREE.DataTexture {
  const tex = new THREE.DataTexture(
    integrateSkinDiffusionProfile(),
    LUT_W,
    LUT_H,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.name = 'Humanoit Skin Diffusion LUT (cosine x curvature)';
  tex.needsUpdate = true;
  return tex;
}

export interface HumanoitAnimeLook {
  /** 0 = original reference pigments untouched; 0..100 blends Humanoit directional cel lighting */
  strength: number;
  /** Key light azimuth in degrees (-180..180) */
  azimuth: number;
  /** Key light elevation in degrees (-30..90) */
  elevation: number;
  /** 0..100 shadow depth */
  shadow: number;
  /** 0..100 cel band sharpness (0 = painterly wash, 100 = hard 2-step anime cel) */
  bands: number;
  /** 0..100 edge softness */
  softness: number;
  /** 0..100 cool indigo (0) to warm rose-peach (100) shadow tint */
  warmth: number;
  /** 0..100 crisp specular highlight */
  highlight: number;
  /** 0..100 Fresnel silhouette ink weight */
  ink: number;
}

export const DEFAULT_HUMANOIT_ANIME_LOOK: HumanoitAnimeLook = {
  strength: 0,
  azimuth: 28,
  elevation: 36,
  shadow: 54,
  bands: 68,
  softness: 28,
  warmth: 64,
  highlight: 42,
  ink: 35,
};

export interface HumanoitLookPreset {
  id: string;
  label: string;
  look: HumanoitAnimeLook;
  skin: SpectralSkinParams;
}

export const HUMANOIT_LOOK_PRESETS: readonly HumanoitLookPreset[] = [
  {
    id: 'reference',
    label: 'Referência',
    look: { ...DEFAULT_HUMANOIT_ANIME_LOOK, strength: 0 },
    skin: { ...DEFAULT_SPECTRAL_SKIN_PARAMS },
  },
  {
    id: 'anime-cel',
    label: 'Anime Cel',
    look: {
      strength: 72,
      azimuth: 30,
      elevation: 38,
      shadow: 58,
      bands: 82,
      softness: 18,
      warmth: 68,
      highlight: 52,
      ink: 42,
    },
    skin: { ...DEFAULT_SPECTRAL_SKIN_PARAMS, skinBlood: 42, skinWarmth: 6 },
  },
  {
    id: 'fortiche-warm',
    label: 'Fortiche',
    look: {
      strength: 82,
      azimuth: -36,
      elevation: 44,
      shadow: 66,
      bands: 42,
      softness: 48,
      warmth: 80,
      highlight: 46,
      ink: 28,
    },
    skin: { ...DEFAULT_SPECTRAL_SKIN_PARAMS, skinMelanin: 10, skinBlood: 48, skinWarmth: 12 },
  },
  {
    id: 'manga-ink',
    label: 'Mangá Ink',
    look: {
      strength: 88,
      azimuth: 22,
      elevation: 32,
      shadow: 74,
      bands: 94,
      softness: 10,
      warmth: 32,
      highlight: 60,
      ink: 72,
    },
    skin: { ...DEFAULT_SPECTRAL_SKIN_PARAMS, skinMelanin: -14, skinBlood: 28 },
  },
];

export function computeAnimeKeyDirection(azimuthDeg: number, elevationDeg: number): THREE.Vector3 {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const c = Math.cos(el);
  return new THREE.Vector3(Math.sin(az) * c, Math.sin(el), Math.cos(az) * c).normalize();
}

/**
 * Shared Humanoit Anime Cel GLSL helper functions (ported from `anime-lighting.js` & `anime-materials.js`).
 * Compatible with both Three.js ShaderMaterial (point/pigment) and MeshStandardMaterial onBeforeCompile.
 */
export const HUMANOIT_ANIME_GLSL_HELPERS = /* glsl */ `
uniform float uHumanoitStrength;
uniform vec3 uHumanoitKeyDir;
uniform float uHumanoitShadow;
uniform float uHumanoitBands;
uniform float uHumanoitSoftness;
uniform float uHumanoitWarmth;
uniform float uHumanoitHighlight;
uniform float uHumanoitInk;
uniform vec3 uHumanoitSkinGain;

vec3 humanoitAnimePalette(vec3 lightCol, vec3 tintCol, float shade, float shadowAmt) {
  float s = clamp(shade * (0.45 + 0.95 * shadowAmt), 0.0, 1.0);
  vec3 darkTone = lightCol * mix(vec3(1.0), tintCol, s);
  return mix(lightCol, darkTone, s);
}

vec3 applyHumanoitAnimeCel(vec3 baseColor, vec3 nWorld, vec3 viewDirWorld, float isCloth) {
  // Apply spectral skin gain gently only on warm skin-like hues when active
  float skinCue = clamp((baseColor.r - baseColor.b) * 3.4, 0.0, 1.0) * (1.0 - isCloth);
  vec3 tintedBase = baseColor * mix(vec3(1.0), uHumanoitSkinGain, skinCue);
  if (uHumanoitStrength <= 0.001) return tintedBase;

  vec3 n = normalize(nWorld);
  vec3 key = normalize(uHumanoitKeyDir);
  vec3 counter = normalize(vec3(-key.x * 0.72, max(0.18, key.y * 0.55), key.z * 0.65));
  float k = dot(n, key);
  float r = 0.78 * dot(n, counter);
  float level = mix(k, r, smoothstep(-0.14, 0.14, r - k));

  float edge = max(0.012, 0.012 + 0.24 * uHumanoitSoftness * uHumanoitSoftness);
  float midBand = 1.0 - smoothstep(0.36 - edge, 0.36 + edge, level);
  float deepBand = 1.0 - smoothstep(-0.04 - edge, -0.04 + edge, level);
  float wash = 1.0 - smoothstep(-0.32, 0.82, level);
  float shade = mix(wash, 0.68 * midBand + 0.32 * deepBand, 1.0 - pow(1.0 - uHumanoitBands, 3.0));

  // Lift dark dyes before multiplying cel shadow so dark cloth keeps fold readability
  float luma = dot(tintedBase, vec3(0.213, 0.715, 0.072));
  float darkLift = 1.0 - smoothstep(0.01, 0.16, luma);
  vec3 shadowTint = mix(
    mix(vec3(0.46, 0.50, 0.72), vec3(0.76, 0.46, 0.48), uHumanoitWarmth),
    mix(vec3(0.40, 0.44, 0.68), vec3(0.66, 0.38, 0.44), uHumanoitWarmth),
    isCloth
  );
  shadowTint = mix(shadowTint, vec3(0.84), 0.28 * darkLift);

  vec3 lit = tintedBase * vec3(1.04, 1.045, 1.06) + vec3(0.018, 0.016, 0.024) * darkLift;
  vec3 cel = humanoitAnimePalette(lit, shadowTint, shade, uHumanoitShadow);

  // Crisp cel specular & rim
  vec3 v = normalize(viewDirWorld);
  vec3 h = normalize(v + key);
  float ndh = max(0.0, dot(n, h));
  float specEdge = max(0.01, 0.025 * uHumanoitSoftness);
  float spec = smoothstep(0.93 - specEdge, 0.93 + specEdge, ndh) * smoothstep(-0.05, 0.3, k);
  cel += uHumanoitHighlight * spec * mix(vec3(0.30, 0.28, 0.25), vec3(0.18, 0.18, 0.20), isCloth);

  // Fresnel ink dyed by material so dark borders never turn pale
  float grazing = 1.0 - abs(dot(n, v));
  float outline = smoothstep(0.68, 0.90, grazing) * uHumanoitInk * 0.72;
  vec3 inkCol = min(cel * 0.28, mix(vec3(0.14, 0.055, 0.045), vec3(0.08, 0.055, 0.095), isCloth));
  cel = mix(cel, inkCol, outline);

  return mix(tintedBase, cel, uHumanoitStrength);
}
`;

export function createHumanoitAnimeUniforms(
  look: HumanoitAnimeLook = DEFAULT_HUMANOIT_ANIME_LOOK,
  skin: SpectralSkinParams = DEFAULT_SPECTRAL_SKIN_PARAMS
) {
  const gain = spectralSkinGain(skin);
  return {
    uHumanoitStrength: { value: look.strength / 100 },
    uHumanoitKeyDir: { value: computeAnimeKeyDirection(look.azimuth, look.elevation) },
    uHumanoitShadow: { value: look.shadow / 100 },
    uHumanoitBands: { value: look.bands / 100 },
    uHumanoitSoftness: { value: look.softness / 100 },
    uHumanoitWarmth: { value: look.warmth / 100 },
    uHumanoitHighlight: { value: look.highlight / 100 },
    uHumanoitInk: { value: look.ink / 100 },
    uHumanoitSkinGain: { value: new THREE.Vector3(gain[0], gain[1], gain[2]) },
  };
}

export function syncHumanoitAnimeUniforms(
  uniforms: Record<string, { value: unknown }>,
  look: HumanoitAnimeLook,
  skin: SpectralSkinParams
): void {
  if (!uniforms.uHumanoitStrength) return;
  uniforms.uHumanoitStrength.value = look.strength / 100;
  const key = computeAnimeKeyDirection(look.azimuth, look.elevation);
  (uniforms.uHumanoitKeyDir.value as THREE.Vector3).copy(key);
  uniforms.uHumanoitShadow.value = look.shadow / 100;
  uniforms.uHumanoitBands.value = look.bands / 100;
  uniforms.uHumanoitSoftness.value = look.softness / 100;
  uniforms.uHumanoitWarmth.value = look.warmth / 100;
  uniforms.uHumanoitHighlight.value = look.highlight / 100;
  uniforms.uHumanoitInk.value = look.ink / 100;
  const gain = spectralSkinGain(skin);
  (uniforms.uHumanoitSkinGain.value as THREE.Vector3).set(gain[0], gain[1], gain[2]);
}
