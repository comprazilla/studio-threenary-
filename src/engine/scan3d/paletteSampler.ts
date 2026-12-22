import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { DEFAULT_LUNA_PALETTE, type SampledFacePalette } from './lunaFinalizedHeadEngine';

/**
 * Samples representative average skin, lip, and eyebrow tones from a small region
 * around real MediaPipe landmark coordinates so the 3D repainted anime head matches
 * the active character's color mood. Falls back to Luna's porcelain palette on
 * monochrome / DoG lineart frames.
 */
export function sampleCleanPaletteFromCanvas(
  canvas: HTMLCanvasElement,
  lm: NormalizedLandmark[]
): Partial<SampledFacePalette> {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !canvas.width || !canvas.height) return DEFAULT_LUNA_PALETTE;
    const readAvg = (ids: number[], radius = 3): [number, number, number] | null => {
      let rs = 0, gs = 0, bs = 0, n = 0;
      for (const id of ids) {
        const p = lm[id];
        if (!p) continue;
        const px = Math.round(p.x * canvas.width);
        const py = Math.round(p.y * canvas.height);
        const x0 = Math.max(0, px - radius);
        const y0 = Math.max(0, py - radius);
        const w = Math.min(canvas.width - x0, radius * 2 + 1);
        const h = Math.min(canvas.height - y0, radius * 2 + 1);
        if (w <= 0 || h <= 0) continue;
        const data = ctx.getImageData(x0, y0, w, h).data;
        for (let i = 0; i < data.length; i += 4) {
          rs += data[i];
          gs += data[i + 1];
          bs += data[i + 2];
          n++;
        }
      }
      return n ? [rs / n, gs / n, bs / n] : null;
    };

    const skinRaw = readAvg([10, 151, 50, 280, 118, 347], 4);
    if (!skinRaw) return DEFAULT_LUNA_PALETTE;
    const spread = Math.max(skinRaw[0], skinRaw[1], skinRaw[2]) - Math.min(skinRaw[0], skinRaw[1], skinRaw[2]);
    if (spread < 12) return DEFAULT_LUNA_PALETTE;

    const skin: [number, number, number] = [
      Math.min(252, Math.max(210, skinRaw[0] * 0.6 + 248 * 0.4)),
      Math.min(234, Math.max(176, skinRaw[1] * 0.6 + 222 * 0.4)),
      Math.min(220, Math.max(158, skinRaw[2] * 0.6 + 206 * 0.4)),
    ];
    const skinShadow: [number, number, number] = [
      Math.max(150, skin[0] * 0.87),
      Math.max(120, skin[1] * 0.78),
      Math.max(110, skin[2] * 0.76),
    ];
    const lipRaw = readAvg([13, 14, 17, 0], 2);
    const lip: [number, number, number] = lipRaw
      ? [
          Math.min(238, lipRaw[0] * 0.5 + 216 * 0.5),
          Math.min(182, lipRaw[1] * 0.5 + 148 * 0.5),
          Math.min(170, lipRaw[2] * 0.5 + 138 * 0.5),
        ]
      : DEFAULT_LUNA_PALETTE.lip;
    const browRaw = readAvg([105, 334, 66, 296], 1);
    const brow: [number, number, number] = browRaw
      ? [
          Math.min(148, browRaw[0] * 0.55 + 108 * 0.45),
          Math.min(118, browRaw[1] * 0.55 + 78 * 0.45),
          Math.min(108, browRaw[2] * 0.55 + 68 * 0.45),
        ]
      : DEFAULT_LUNA_PALETTE.brow;
    return {
      skin,
      skinShadow,
      blush: [
        Math.min(248, skin[0] * 0.96),
        Math.max(120, skin[1] * 0.71),
        Math.max(116, skin[2] * 0.72),
      ],
      lip,
      brow,
    };
  } catch {
    return DEFAULT_LUNA_PALETTE;
  }
}
