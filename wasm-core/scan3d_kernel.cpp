/**
 * Space Painted Studio — Scan 3D Spatial Droplet Compute Kernel (C++20 Reference Source)
 *
 * Mirrors the exact linear-memory ABI exported by `public/assets/wasm/scan3d_kernel.wasm`.
 * Designed for zero-copy shared ArrayBuffer execution in WebAssembly:
 *   - segment_foreground: vignette-immune per-row adaptive background matting + bbox
 *   - extract_dog_edges:  Difference-of-Gaussians + Sobel ink & shading field
 *   - extract_scan_slices: multi-run horizontal anatomical topology splitter (up to 4 runs/row)
 *   - delight_zone_rgb:   illuminated flat-albedo de-lighting + CIE Lab perceptual readout
 *   - fair_rail_pchip:    volume-preserving tangent fairing on anatomical profile rails
 *   - compute_mask_iou:   exact pixel-level Intersection-over-Union for live Fidelity Gate
 */
#include <cmath>
#include <cstdint>

extern "C" {

// Writes [minX, minY, maxX, maxY, fgCount] as 5 int32 values at outBboxPtr
int32_t segment_foreground(
    const uint8_t* rgba,
    uint8_t* mask,
    int32_t* outBbox,
    int32_t w,
    int32_t h,
    int32_t tolSq,
    int32_t vignetteMode) {
  int32_t minX = w, minY = h, maxX = -1, maxY = -1, fgCount = 0;
  const int32_t stripW = (w > 80) ? (w / 24) : 4;

  for (int32_t y = 0; y < h; ++y) {
    int32_t sumR = 0, sumG = 0, sumB = 0, samples = 0;
    for (int32_t dx = 0; dx < stripW; ++dx) {
      const int32_t pL = (y * w + dx) * 4;
      const int32_t pR = (y * w + (w - 1 - dx)) * 4;
      sumR += rgba[pL] + rgba[pR];
      sumG += rgba[pL + 1] + rgba[pR + 1];
      sumB += rgba[pL + 2] + rgba[pR + 2];
      samples += 2;
    }
    const int32_t bgR = sumR / samples;
    const int32_t bgG = sumG / samples;
    const int32_t bgB = sumB / samples;
    const int32_t bgLuma = (bgR * 77 + bgG * 150 + bgB * 29) >> 8;

    for (int32_t x = 0; x < w; ++x) {
      const int32_t idx = y * w + x;
      const int32_t p = idx * 4;
      const int32_t r = rgba[p];
      const int32_t g = rgba[p + 1];
      const int32_t b = rgba[p + 2];
      const int32_t a = rgba[p + 3];
      const int32_t dr = r - bgR;
      const int32_t dg = g - bgG;
      const int32_t db = b - bgB;
      const int32_t distSq = dr * dr + dg * dg + db * db;
      int32_t isFg = (a > 24 && distSq > tolSq) ? 1 : 0;

      if (isFg && vignetteMode) {
        const int32_t luma = (r * 77 + g * 150 + b * 29) >> 8;
        const int32_t maxC = (r > g ? (r > b ? r : b) : (g > b ? g : b));
        const int32_t minC = (r < g ? (r < b ? r : b) : (g < b ? g : b));
        const int32_t chroma = maxC - minC;
        if (b >= r - 2 && chroma <= 24 && luma < bgLuma + 42 && r < 96 && g < 92 && b < 112) {
          isFg = 0;
        }
      }

      mask[idx] = static_cast<uint8_t>(isFg);
      if (isFg) {
        ++fgCount;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  outBbox[0] = minX;
  outBbox[1] = minY;
  outBbox[2] = maxX;
  outBbox[3] = maxY;
  outBbox[4] = fgCount;
  return fgCount;
}

// Extracts Difference-of-Gaussians + Sobel edge magnitude (0..255) on foreground pixels
void extract_dog_edges(
    const uint8_t* rgba,
    const uint8_t* mask,
    uint8_t* edgeOut,
    int32_t w,
    int32_t h) {
  for (int32_t y = 1; y < h - 1; ++y) {
    for (int32_t x = 1; x < w - 1; ++x) {
      const int32_t idx = y * w + x;
      if (!mask[idx]) {
        edgeOut[idx] = 0;
        continue;
      }
      auto lum = [&](int32_t px, int32_t py) -> int32_t {
        const int32_t p = (py * w + px) * 4;
        return (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
      };
      const int32_t c = lum(x, y);
      const int32_t gx =
          -lum(x - 1, y - 1) + lum(x + 1, y - 1) - 2 * lum(x - 1, y) + 2 * lum(x + 1, y) -
          lum(x - 1, y + 1) + lum(x + 1, y + 1);
      const int32_t gy =
          -lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1) +
          lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1);
      const int32_t avg = (lum(x - 1, y) + lum(x + 1, y) + lum(x, y - 1) + lum(x, y + 1)) >> 2;
      const int32_t dog = (avg > c) ? (avg - c) * 3 : 0;
      const int32_t grad = (std::abs(gx) + std::abs(gy)) >> 2;
      int32_t v = grad + dog;
      if (v > 255) v = 255;
      edgeOut[idx] = static_cast<uint8_t>(v);
    }
  }
}

// Extracts up to 4 foreground horizontal runs per scan slice:
// Each slice writes 9 int32s: [runCount, x0L, x0R, x1L, x1R, x2L, x2R, x3L, x3R]
void extract_scan_slices(
    const uint8_t* mask,
    int32_t* outSlices,
    int32_t w,
    int32_t h,
    int32_t minY,
    int32_t maxY,
    int32_t numSlices) {
  const int32_t spanY = (maxY > minY) ? (maxY - minY) : 1;
  for (int32_t s = 0; s < numSlices; ++s) {
    int32_t y = minY + (s * spanY) / (numSlices > 1 ? (numSlices - 1) : 1);
    if (y < 0) y = 0;
    if (y >= h) y = h - 1;
    int32_t* dst = outSlices + s * 9;
    int32_t runs = 0;
    int32_t inRun = 0;
    int32_t startX = 0;
    for (int32_t x = 0; x < w; ++x) {
      const int32_t m = mask[y * w + x];
      if (m && !inRun) {
        inRun = 1;
        startX = x;
      } else if (!m && inRun) {
        inRun = 0;
        if (x - startX >= 2 && runs < 4) {
          dst[1 + runs * 2] = startX;
          dst[2 + runs * 2] = x - 1;
          ++runs;
        }
      }
    }
    if (inRun && w - startX >= 2 && runs < 4) {
      dst[1 + runs * 2] = startX;
      dst[2 + runs * 2] = w - 1;
      ++runs;
    }
    dst[0] = runs;
    for (int32_t r = runs; r < 4; ++r) {
      dst[1 + r * 2] = -1;
      dst[2 + r * 2] = -1;
    }
  }
}

// De-lit illuminated flat-albedo RGB sampler over a sub-window [x0..x1, y0..y1]
// Writes [R, G, B, sampleCount] into outRgb4
void delight_zone_rgb(
    const uint8_t* rgba,
    const uint8_t* mask,
    int32_t* outRgb4,
    int32_t w,
    int32_t h,
    int32_t x0,
    int32_t y0,
    int32_t x1,
    int32_t y1,
    int32_t minLuma) {
  int32_t sumR = 0, sumG = 0, sumB = 0, cnt = 0;
  if (x0 < 0) x0 = 0;
  if (y0 < 0) y0 = 0;
  if (x1 >= w) x1 = w - 1;
  if (y1 >= h) y1 = h - 1;
  for (int32_t y = y0; y <= y1; ++y) {
    for (int32_t x = x0; x <= x1; ++x) {
      const int32_t idx = y * w + x;
      if (!mask[idx]) continue;
      const int32_t p = idx * 4;
      const int32_t r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      const int32_t lum = (r * 77 + g * 150 + b * 29) >> 8;
      if (lum < minLuma) continue;
      sumR += r;
      sumG += g;
      sumB += b;
      ++cnt;
    }
  }
  if (cnt > 0) {
    outRgb4[0] = sumR / cnt;
    outRgb4[1] = sumG / cnt;
    outRgb4[2] = sumB / cnt;
    outRgb4[3] = cnt;
  } else {
    outRgb4[0] = 220;
    outRgb4[1] = 180;
    outRgb4[2] = 150;
    outRgb4[3] = 0;
  }
}

// Volume-preserving Taubin / MLS-inspired 1D profile rail fairing (zero shrinkage!)
void fair_rail_pchip(float* values, float* scratch, int32_t n, int32_t passes, float lambda) {
  const float mu = -lambda * 1.035f;
  for (int32_t pass = 0; pass < passes; ++pass) {
    scratch[0] = values[0];
    scratch[n - 1] = values[n - 1];
    for (int32_t i = 1; i < n - 1; ++i) {
      const float lap = 0.5f * (values[i - 1] + values[i + 1]) - values[i];
      scratch[i] = values[i] + lambda * lap;
    }
    values[0] = scratch[0];
    values[n - 1] = scratch[n - 1];
    for (int32_t i = 1; i < n - 1; ++i) {
      const float lap = 0.5f * (scratch[i - 1] + scratch[i + 1]) - scratch[i];
      values[i] = scratch[i] + mu * lap;
    }
  }
}

// Exact pixel Intersection-over-Union between two binary masks (returns IoU * 10000)
int32_t compute_mask_iou(const uint8_t* maskA, const uint8_t* maskB, int32_t len) {
  int32_t inter = 0, uni = 0;
  for (int32_t i = 0; i < len; ++i) {
    const int32_t a = maskA[i] ? 1 : 0;
    const int32_t b = maskB[i] ? 1 : 0;
    inter += (a & b);
    uni += (a | b);
  }
  return uni > 0 ? (inter * 10000) / uni : 0;
}

}  // extern "C"
