import * as THREE from 'three';

/**
 * HUMANOIT STRAND HAIR GROOMING, OPTICAL ROOT PIGMENT & REVERSIBLE TRIM (MIT Port)
 *
 * Ported from `azakhary/humanoit`:
 *  - `src/hair-studio/root-pigment.js` (log-space optical density root regrowth + golden-ratio stagger)
 *  - `src/hair-studio/trim.js` (reversible hair cut height with organic follicle tip variation)
 *  - `src/hair-studio/sculpt.js` (lock spread / volume / lift sculpting preserving scalp anchor)
 *
 * Works non-destructively on ANY triangulated 3D hair wig in Space Painted Studio
 * by caching each mesh's original rest positions and vertex colors in `userData`.
 */

export interface HumanoitHairGroomState {
  /** Whether custom Humanoit grooming overrides are active */
  enabled: boolean;
  /** Main dyed hair color hex (null = preserve character's original painted pigment) */
  baseTintHex: string | null;
  /** Root regrowth color hex */
  rootColorHex: string;
  /** Root regrowth distance from crown in millimetres (0..120) */
  rootLengthMm: number;
  /** Root transition feathering in millimetres (4..45) */
  rootFeatherMm: number;
  /** Accent streak / ombre highlight color hex */
  accentColorHex: string;
  /** Accent streak intensity 0..100 */
  accentStrength: number;
  /** Reversible length trim 0..100 (100 = full length, 25 = short chin bob) */
  lengthPercent: number;
  /** Organic tip stagger variation in millimetres (0..40) */
  tipVariationMm: number;
  /** Lateral lock flare / volume -30..+60 */
  volumeSpread: number;
}

export const DEFAULT_HUMANOIT_HAIR_GROOM: HumanoitHairGroomState = {
  enabled: false,
  baseTintHex: null,
  rootColorHex: '#261812',
  rootLengthMm: 0,
  rootFeatherMm: 18,
  accentColorHex: '#d97b38',
  accentStrength: 0,
  lengthPercent: 100,
  tipVariationMm: 14,
  volumeSpread: 0,
};

export interface HumanoitHairPreset {
  id: string;
  label: string;
  state: Partial<HumanoitHairGroomState>;
}

export const HUMANOIT_HAIR_PRESETS: readonly HumanoitHairPreset[] = [
  {
    id: 'original',
    label: 'Original',
    state: { ...DEFAULT_HUMANOIT_HAIR_GROOM, enabled: false },
  },
  {
    id: 'sunlit-balayage',
    label: 'Balayage',
    state: {
      enabled: true,
      baseTintHex: null,
      rootColorHex: '#2a160c',
      rootLengthMm: 42,
      rootFeatherMm: 26,
      accentColorHex: '#f0b16a',
      accentStrength: 58,
      lengthPercent: 100,
      tipVariationMm: 16,
      volumeSpread: 14,
    },
  },
  {
    id: 'shadow-blonde',
    label: 'Loiro Raiz',
    state: {
      enabled: true,
      baseTintHex: '#d8ba8a',
      rootColorHex: '#31231c',
      rootLengthMm: 48,
      rootFeatherMm: 24,
      accentColorHex: '#f7e4bc',
      accentStrength: 45,
      lengthPercent: 100,
      tipVariationMm: 18,
      volumeSpread: 10,
    },
  },
  {
    id: 'violet-bob',
    label: 'Bob Violeta',
    state: {
      enabled: true,
      baseTintHex: '#3e5488',
      rootColorHex: '#1c1d30',
      rootLengthMm: 36,
      rootFeatherMm: 22,
      accentColorHex: '#b366e6',
      accentStrength: 68,
      lengthPercent: 56,
      tipVariationMm: 14,
      volumeSpread: 18,
    },
  },
  {
    id: 'crimson-tips',
    label: 'Pontas Rubi',
    state: {
      enabled: true,
      baseTintHex: '#231b20',
      rootColorHex: '#151014',
      rootLengthMm: 25,
      rootFeatherMm: 18,
      accentColorHex: '#d43a54',
      accentStrength: 78,
      lengthPercent: 92,
      tipVariationMm: 20,
      volumeSpread: 12,
    },
  },
];

/**
 * Optical density channel blend (exact port from Humanoit `root-pigment.js`):
 * Holds rich dark tones through the root-to-length transition without grey washout.
 */
export function blendOpticalHairChannel(root: number, end: number, grow: number): number {
  const r = Math.max(0.0001, root);
  const e = Math.max(0.0001, end);
  return Math.exp(Math.log(r) + (Math.log(e) - Math.log(r)) * grow);
}

/**
 * Golden-ratio staggered root growth curve along arc distance (in metres).
 */
export function evalHairRootGrowth(
  rootLengthM: number,
  rootFeatherM: number,
  arcDistM: number,
  lockId: number
): number {
  if (rootLengthM <= 1e-5) return 1;
  const start = rootLengthM * (0.845 + 0.32 * ((lockId * 0.618034) % 1));
  const t = Math.max(0, Math.min(1, (arcDistM - start) / Math.max(0.002, rootFeatherM)));
  return t * t * (3 - 2 * t);
}

interface CachedHairOriginal {
  basePos: Float32Array;
  baseColor: Float32Array | Uint8Array;
  colorNormalized: boolean;
  crownY: number;
  lowestY: number;
  centerX: number;
  centerZ: number;
}

const _tmpBase = new THREE.Color();
const _tmpTint = new THREE.Color();
const _tmpRoot = new THREE.Color();
const _tmpAccent = new THREE.Color();

function ensureHairCache(mesh: THREE.Mesh): CachedHairOriginal | null {
  const existing = mesh.userData.__humanoitHairCache as CachedHairOriginal | undefined;
  if (existing) return existing;
  const geom = mesh.geometry as THREE.BufferGeometry | undefined;
  const posAttr = geom?.getAttribute('position') as THREE.BufferAttribute | undefined;
  const colAttr = (geom?.getAttribute('color') ?? geom?.getAttribute('pigment')) as
    | THREE.BufferAttribute
    | undefined;
  if (!posAttr || !colAttr || posAttr.count < 3) return null;

  const basePos = new Float32Array(posAttr.array.length);
  basePos.set(posAttr.array as ArrayLike<number>);
  const baseColor =
    colAttr.array instanceof Uint8Array
      ? new Uint8Array(colAttr.array)
      : new Float32Array(colAttr.array as ArrayLike<number>);

  let crownY = -Infinity;
  let lowestY = Infinity;
  let sumX = 0;
  let sumZ = 0;
  for (let i = 0; i < posAttr.count; i++) {
    const x = basePos[i * 3];
    const y = basePos[i * 3 + 1];
    const z = basePos[i * 3 + 2];
    if (y > crownY) crownY = y;
    if (y < lowestY) lowestY = y;
    sumX += x;
    sumZ += z;
  }

  const cache: CachedHairOriginal = {
    basePos,
    baseColor,
    colorNormalized: colAttr.normalized || colAttr.array instanceof Uint8Array,
    crownY,
    lowestY,
    centerX: sumX / posAttr.count,
    centerZ: sumZ / posAttr.count,
  };
  mesh.userData.__humanoitHairCache = cache;
  return cache;
}

/**
 * Apply Humanoit grooming (optical root pigment, dyed base, streaked highlights,
 * reversible length trim with tip variation, and volume flare) directly to a hair mesh.
 * Restores exact original vertex buffers when `groom.enabled === false`.
 */
export function applyHumanoitHairGroomToMeshes(
  meshes: THREE.Mesh[],
  groom: HumanoitHairGroomState
): void {
  const useTint = Boolean(groom.baseTintHex);
  if (groom.baseTintHex) _tmpTint.set(groom.baseTintHex);
  _tmpRoot.set(groom.rootColorHex);
  _tmpAccent.set(groom.accentColorHex);

  const rootLenM = Math.max(0, Math.min(120, groom.rootLengthMm)) * 0.001;
  const rootFeatherM = Math.max(4, Math.min(60, groom.rootFeatherMm)) * 0.001;
  const accentAmt = Math.max(0, Math.min(100, groom.accentStrength)) * 0.01;
  const lenRatio = Math.max(0.28, Math.min(1, groom.lengthPercent / 100));
  const tipVarM = Math.max(0, Math.min(40, groom.tipVariationMm)) * 0.001;
  const spreadAmt = Math.max(-0.35, Math.min(0.65, groom.volumeSpread / 100));

  for (let mIdx = 0; mIdx < meshes.length; mIdx++) {
    const mesh = meshes[mIdx];
    const cache = ensureHairCache(mesh);
    if (!cache) continue;

    const geom = mesh.geometry as THREE.BufferGeometry;
    const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = (geom.getAttribute('color') ?? geom.getAttribute('pigment')) as
      | THREE.BufferAttribute
      | undefined;
    if (!posAttr || !colAttr) continue;

    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array | Uint8Array;
    const { basePos, baseColor, colorNormalized, crownY, lowestY, centerX, centerZ } = cache;

    if (!groom.enabled) {
      posArr.set(basePos);
      colArr.set(baseColor as ArrayLike<number>);
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      continue;
    }

    const totalDrop = Math.max(0.06, crownY - lowestY);
    const isCapMesh = totalDrop < 0.18;
    const targetCutDrop = totalDrop * lenRatio;
    const scale255 = colorNormalized && colArr instanceof Uint8Array ? 255 : 1;
    const inv255 = colorNormalized && baseColor instanceof Uint8Array ? 1 / 255 : 1;

    for (let i = 0; i < posAttr.count; i++) {
      const k = i * 3;
      const bx = basePos[k];
      const by = basePos[k + 1];
      const bz = basePos[k + 2];

      const drop = Math.max(0, crownY - by);
      const tLen = Math.min(1, drop / totalDrop);

      // Stable per-lock azimuthal bucket for golden-ratio streaks & organic tip stagger
      const az = Math.atan2(bx - centerX, bz - centerZ);
      const lockBucket = Math.floor(((az + Math.PI) / (2 * Math.PI)) * 18) + mIdx * 7;
      const hashU = ((lockBucket * 2654435761) >>> 0) / 4294967296;

      // 1. Reversible length trim & lateral lock volume flare (keeps scalp cap anchored!)
      let nx = bx;
      let ny = by;
      let nz = bz;
      if (!isCapMesh) {
        const localMaxDrop = Math.max(0.09, targetCutDrop + (hashU * 2 - 1) * tipVarM);
        let trimTuck = 1;
        if (drop > localMaxDrop) {
          // Smoothly compress excess lower tail upward toward cut line and tuck tips slightly inward
          const excess = drop - localMaxDrop;
          ny = crownY - (localMaxDrop + excess * 0.11);
          trimTuck = Math.max(0.74, 1 - excess * 1.45);
        }
        // Volume spread kicks in below crown (tLen > 0.18) so cap stays snugly fitted on skull
        const flareEnv = Math.max(0, (tLen - 0.16) / 0.84);
        const flareWeight = flareEnv * flareEnv * (3 - 2 * flareEnv);
        const dx = (bx - centerX) * trimTuck;
        const dz = (bz - centerZ) * trimTuck;
        nx = centerX + dx * (1 + spreadAmt * 0.42 * flareWeight);
        nz = centerZ + dz * (1 + spreadAmt * 0.22 * flareWeight);
      }

      posArr[k] = nx;
      posArr[k + 1] = ny;
      posArr[k + 2] = nz;

      // 2. Optical-density root pigment + tint dye + streak/ombre highlights
      const r0 = baseColor[k] * inv255;
      const g0 = baseColor[k + 1] * inv255;
      const b0 = baseColor[k + 2] * inv255;
      const origLuma = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;

      if (useTint) {
        // Preserve original painted highlight/shadow modulation while shifting hue to chosen dye
        const shadeFactor = Math.max(0.28, Math.min(1.65, origLuma / 0.26));
        _tmpBase.setRGB(
          Math.min(1, _tmpTint.r * shadeFactor),
          Math.min(1, _tmpTint.g * shadeFactor),
          Math.min(1, _tmpTint.b * shadeFactor)
        );
      } else {
        _tmpBase.setRGB(r0, g0, b0);
      }

      // Painted lock streaks + mid-to-tip ombre accent
      if (accentAmt > 0.001) {
        const lockStreak = 0.5 + 0.5 * Math.sin(az * 9 + lockBucket * 1.7);
        const lengthMask = Math.max(0, Math.min(1, (tLen - 0.22) / 0.52));
        const wAccent = accentAmt * (0.35 + 0.65 * lockStreak) * lengthMask;
        _tmpBase.lerp(_tmpAccent, Math.min(0.88, wAccent));
      }

      // Log-space optical density root regrowth
      const arcDistM = Math.hypot(bx - centerX, drop * 1.05, (bz - centerZ) * 0.6);
      const grow = evalHairRootGrowth(rootLenM, rootFeatherM, arcDistM, lockBucket);
      if (grow < 0.999) {
        const nr = blendOpticalHairChannel(_tmpRoot.r, _tmpBase.r, grow);
        const ng = blendOpticalHairChannel(_tmpRoot.g, _tmpBase.g, grow);
        const nb = blendOpticalHairChannel(_tmpRoot.b, _tmpBase.b, grow);
        _tmpBase.setRGB(nr, ng, nb);
      }

      colArr[k] = scale255 === 255 ? Math.round(Math.min(1, _tmpBase.r) * 255) : _tmpBase.r;
      colArr[k + 1] = scale255 === 255 ? Math.round(Math.min(1, _tmpBase.g) * 255) : _tmpBase.g;
      colArr[k + 2] = scale255 === 255 ? Math.round(Math.min(1, _tmpBase.b) * 255) : _tmpBase.b;
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geom.computeVertexNormals();
  }
}
