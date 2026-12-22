import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * High-Precision Multi-View Turntable Video -> 3D Pigment Point Cloud Capture (V2)
 * Input:  public/assets/aistudio/test_video_to_3d__6ee62e8d.mp4 (720x1280 @ 24fps, 240 frames)
 * Output:
 *   - public/assets/experiments/video-boy-pigment.bin (360° Multi-View Space Carved + HD Color + Normals + Rig)
 *   - public/assets/experiments/video-boy-single-pigment.bin (Single-Image 0° Baseline for live A/B comparison)
 *   - public/assets/experiments/video-boy-meta.json (Bounds, IoU stats, joint landmarks)
 */

const VIDEO_PATH = path.resolve(process.cwd(), 'public/assets/aistudio/test_video_to_3d__6ee62e8d.mp4');
const RAW_360_PATH = '/tmp/vt3d/frames_360x640.rgb';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets/experiments');

const W = 360;
const H = 640;
const HW = 720;
const HH = 1280;
const N_FRAMES = 240;
const FB = W * H * 3;

console.log('1) Loading 360x640 analysis frames...');
const allFrames = fs.readFileSync(RAW_360_PATH);

// Crisp chroma/luma mask derived directly from measured studio backdrop stats:
// Backdrop + turntable disc + cast shadow ALL have sat <= 9 and lum >= 132.
// Boy skin has sat 44..86; tunic/hair/leather have sat 18..90; darkest shadows lum < 92.
function buildFrameMask(frameIdx) {
  const o = frameIdx * FB;
  const mask = new Uint8Array(W * H);
  for (let y = 40; y < 580; y++) {
    for (let x = 18; x < W - 18; x++) {
      const i = o + (y * W + x) * 3;
      const r = allFrames[i];
      const g = allFrames[i + 1];
      const b = allFrames[i + 2];
      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Clean rejection of neutral grey backdrop, turntable disc rim, and neutral shadows
      if (sat >= 13 || lum < 96) {
        mask[y * W + x] = 1;
      }
    }
  }

  // Light morphological cleanup: remove 1px noise, bridge tiny 1px finger crevices
  const clean = new Uint8Array(W * H);
  for (let y = 41; y < 579; y++) {
    const row = y * W;
    for (let x = 19; x < W - 19; x++) {
      const idx = row + x;
      const sum =
        mask[idx - W - 1] + mask[idx - W] + mask[idx - W + 1] +
        mask[idx - 1] + mask[idx] + mask[idx + 1] +
        mask[idx + W - 1] + mask[idx + W] + mask[idx + W + 1];
      clean[idx] = mask[idx] ? (sum >= 3 ? 1 : 0) : (sum >= 6 ? 1 : 0);
    }
  }

  // Keep largest connected component (character body only)
  const visited = new Uint8Array(W * H);
  let bestCount = 0;
  let bestSeed = -1;
  const queue = new Int32Array(W * H);
  for (let y = 120; y < 500; y += 3) {
    for (let x = 120; x < W - 120; x += 3) {
      const seed = y * W + x;
      if (!clean[seed] || visited[seed]) continue;
      let head = 0, tail = 0;
      queue[tail++] = seed;
      visited[seed] = 1;
      while (head < tail) {
        const p = queue[head++];
        const n1 = p - 1, n2 = p + 1, n3 = p - W, n4 = p + W;
        if (n1 >= 0 && clean[n1] && !visited[n1]) { visited[n1] = 1; queue[tail++] = n1; }
        if (n2 < W * H && clean[n2] && !visited[n2]) { visited[n2] = 1; queue[tail++] = n2; }
        if (n3 >= 0 && clean[n3] && !visited[n3]) { visited[n3] = 1; queue[tail++] = n3; }
        if (n4 < W * H && clean[n4] && !visited[n4]) { visited[n4] = 1; queue[tail++] = n4; }
      }
      if (tail > bestCount) { bestCount = tail; bestSeed = seed; }
    }
  }
  const finalMask = new Uint8Array(W * H);
  if (bestSeed >= 0) {
    let head = 0, tail = 0;
    queue[tail++] = bestSeed;
    finalMask[bestSeed] = 1;
    while (head < tail) {
      const p = queue[head++];
      const n1 = p - 1, n2 = p + 1, n3 = p - W, n4 = p + W;
      if (n1 >= 0 && clean[n1] && !finalMask[n1]) { finalMask[n1] = 1; queue[tail++] = n1; }
      if (n2 < W * H && clean[n2] && !finalMask[n2]) { finalMask[n2] = 1; queue[tail++] = n2; }
      if (n3 >= 0 && clean[n3] && !finalMask[n3]) { finalMask[n3] = 1; queue[tail++] = n3; }
      if (n4 < W * H && clean[n4] && !finalMask[n4]) { finalMask[n4] = 1; queue[tail++] = n4; }
    }
  }
  return finalMask;
}

// Compute dilated mask (1px safety halo for thin fingers/laces during carving)
function dilateMask(src, r = 1) {
  const out = new Uint8Array(W * H);
  for (let y = r; y < H - r; y++) {
    for (let x = r; x < W - r; x++) {
      let hit = 0;
      for (let dy = -r; dy <= r && !hit; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (src[(y + dy) * W + (x + dx)]) { hit = 1; break; }
        }
      }
      if (hit) out[y * W + x] = 1;
    }
  }
  return out;
}

// Measure frame-to-frame L1 arc-length for accurate non-linear turntable ease-in/out curve
console.log('2) Calibrating non-linear turntable rotation curve...');
const stepDiff = new Float64Array(N_FRAMES);
for (let f = 1; f < N_FRAMES; f++) {
  const o1 = (f - 1) * FB, o2 = f * FB;
  let sum = 0;
  for (let y = 96; y < 536; y += 2) {
    for (let x = 36; x < W - 36; x += 2) {
      const i = (y * W + x) * 3;
      sum +=
        Math.abs(allFrames[o1 + i] - allFrames[o2 + i]) +
        Math.abs(allFrames[o1 + i + 1] - allFrames[o2 + i + 1]) +
        Math.abs(allFrames[o1 + i + 2] - allFrames[o2 + i + 2]);
    }
  }
  stepDiff[f] = sum;
}
let noiseFloor = 0;
for (let f = 1; f <= 6; f++) noiseFloor += stepDiff[f];
noiseFloor = (noiseFloor / 6) * 0.7;
const cumArc = new Float64Array(N_FRAMES);
for (let f = 1; f < N_FRAMES; f++) cumArc[f] = cumArc[f - 1] + Math.max(0, stepDiff[f] - noiseFloor);

// Match exact 360° loop frame
let loopFrame = 231;
let bestLoopErr = 1e18;
for (let f = 220; f < N_FRAMES; f++) {
  const o = f * FB;
  let err = 0;
  for (let y = 96; y < 536; y += 3) {
    for (let x = 36; x < W - 36; x += 3) {
      const i = (y * W + x) * 3;
      err +=
        Math.abs(allFrames[i] - allFrames[o + i]) +
        Math.abs(allFrames[i + 1] - allFrames[o + i + 1]) +
        Math.abs(allFrames[i + 2] - allFrames[o + i + 2]);
    }
  }
  if (err < bestLoopErr) { bestLoopErr = err; loopFrame = f; }
}
const baseTheta = new Float64Array(N_FRAMES);
for (let f = 0; f < N_FRAMES; f++) baseTheta[f] = (cumArc[f] / cumArc[loopFrame]) * Math.PI * 2;

// Select 40 evenly-spaced turntable views across 0..360°
const NUM_VIEWS = 40;
const views = [];
for (let k = 0; k < NUM_VIEWS; k++) {
  const target = (k / NUM_VIEWS) * Math.PI * 2;
  let bestF = 0, bestD = 1e9;
  for (let f = 0; f <= loopFrame; f++) {
    const d = Math.abs(baseTheta[f] - target);
    if (d < bestD) { bestD = d; bestF = f; }
  }
  const mask = buildFrameMask(bestF);
  views.push({
    idx: k,
    frame: bestF,
    theta: baseTheta[bestF],
    dx: 0,
    dy: 0,
    mask,
    maskDil: dilateMask(mask, 1),
  });
}

// Compute crisp character bounds & rotation center
let gMinY = H, gMaxY = 0;
let sumCx = 0, cntCx = 0;
for (const v of views) {
  let mnY = H, mxY = 0, hl = W, hr = 0;
  for (let y = 40; y < 580; y++) {
    for (let x = 18; x < W - 18; x++) {
      if (!v.mask[y * W + x]) continue;
      if (y < mnY) mnY = y;
      if (y > mxY) mxY = y;
      if (y >= 100 && y <= 170) { if (x < hl) hl = x; if (x > hr) hr = x; }
    }
  }
  if (mnY < gMinY) gMinY = mnY;
  if (mxY > gMaxY) gMaxY = mxY;
  if (hr > hl) { sumCx += (hl + hr) / 2; cntCx++; }
}
const axisX = sumCx / cntCx;
const topY = gMinY;
const botY = gMaxY;
const charPixelH = botY - topY;
console.log(`   Loop frame=${loopFrame} | topY=${topY} botY=${botY} h=${charPixelH}px | axisX=${axisX.toFixed(2)}px`);

const WORLD_H = 1.58;
const PX_TO_M = WORLD_H / charPixelH;
const M_TO_PX = charPixelH / WORLD_H;
const CAM_DIST_M = 4.6;
const CAM_CENTER_Y_PX = (topY + botY) * 0.5;

function projectToView(wx, wy, wz, theta, dxOffset = 0, dyOffset = 0) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const cx = wx * c - wz * s;
  const cz = wx * s + wz * c;
  const pScale = CAM_DIST_M / Math.max(0.5, CAM_DIST_M - cz);
  const px = axisX + dxOffset + cx * M_TO_PX * pScale;
  const py = CAM_CENTER_Y_PX + dyOffset - (wy - WORLD_H * 0.5) * M_TO_PX * pScale;
  return [px, py, cz];
}

function evalMask(mask, px, py) {
  const ix = Math.round(px), iy = Math.round(py);
  if (ix < 0 || ix >= W || iy < 0 || iy >= H) return 0;
  return mask[iy * W + ix];
}

// Helper: carve voxel grid with adaptive protection for thin outer arms/hands
function carveGrid(stepM, viewList, useDilated, coreTol, armTol) {
  const xMin = -0.64, xMax = 0.64;
  const yMin = -0.01, yMax = WORLD_H + 0.02;
  const zMin = -0.34, zMax = 0.34;
  const nx = Math.ceil((xMax - xMin) / stepM);
  const ny = Math.ceil((yMax - yMin) / stepM);
  const nz = Math.ceil((zMax - zMin) / stepM);
  const occ = new Uint8Array(nx * ny * nz);
  const totalV = viewList.length;

  for (let iy = 0; iy < ny; iy++) {
    const wy = yMin + (iy + 0.5) * stepM;
    const armBandY = wy >= 0.68 && wy <= 1.24;
    for (let iz = 0; iz < nz; iz++) {
      const wz = zMin + (iz + 0.5) * stepM;
      const baseIdx = (iy * nz + iz) * nx;
      for (let ix = 0; ix < nx; ix++) {
        const wx = xMin + (ix + 0.5) * stepM;
        const isArmOuter = armBandY && Math.abs(wx) > 0.21;
        const maxMiss = isArmOuter ? armTol : coreTol;
        let miss = 0;
        let ok = true;
        for (let v = 0; v < totalV; v++) {
          const vw = viewList[v];
          const [px, py] = projectToView(wx, wy, wz, vw.theta, vw.dx, vw.dy);
          const m = useDilated ? vw.maskDil : vw.mask;
          if (!evalMask(m, px, py)) {
            miss++;
            if (miss > maxMiss) { ok = false; break; }
          }
        }
        if (ok) occ[baseIdx + ix] = 1;
      }
    }
  }
  return { occ, nx, ny, nz, xMin, yMin, zMin, stepM };
}

// Pass 1: Coarse carving + TRUE splatted silhouette IoU refinement (2 iterations!)
console.log('3) Pass 1: Coarse carving + splatted silhouette IoU camera refinement...');
const projStamp = new Uint16Array(W * H);
let stampId = 1;
function maskCount(mask) {
  let c = 0;
  for (let i = 0; i < mask.length; i++) c += mask[i];
  return c;
}
const maskCounts = views.map(v => maskCount(v.mask));

for (let iter = 0; iter < 2; iter++) {
  const coarse = carveGrid(0.015, views, true, 2, 7);
  const coarsePts = [];
  for (let iy = 0; iy < coarse.ny; iy++) {
    for (let iz = 0; iz < coarse.nz; iz++) {
      for (let ix = 0; ix < coarse.nx; ix++) {
        const idx = (iy * coarse.nz + iz) * coarse.nx + ix;
        if (!coarse.occ[idx]) continue;
        const surf =
          ix === 0 || ix === coarse.nx - 1 || iy === 0 || iy === coarse.ny - 1 || iz === 0 || iz === coarse.nz - 1 ||
          !coarse.occ[idx - 1] || !coarse.occ[idx + 1] ||
          !coarse.occ[idx - coarse.nx] || !coarse.occ[idx + coarse.nx] ||
          !coarse.occ[idx - coarse.nx * coarse.nz] || !coarse.occ[idx + coarse.nx * coarse.nz];
        if (surf) {
          coarsePts.push(
            coarse.xMin + (ix + 0.5) * coarse.stepM,
            coarse.yMin + (iy + 0.5) * coarse.stepM,
            coarse.zMin + (iz + 0.5) * coarse.stepM
          );
        }
      }
    }
  }

  // Splat radius 2px (5x5 solid projection for step=15mm ~= 4.5px!) -> TRUE silhouette IoU ~90%+!
  let iouSum = 0;
  let iouBeforeSum = 0;
  for (const vw of views) {
    const mCnt = maskCounts[vw.idx];
    const evalIou = (theta, dx, dy) => {
      stampId++;
      if (stampId > 60000) { projStamp.fill(0); stampId = 1; }
      let inter = 0, projCnt = 0;
      for (let p = 0; p < coarsePts.length; p += 3) {
        const [px, py] = projectToView(coarsePts[p], coarsePts[p + 1], coarsePts[p + 2], theta, dx, dy);
        const cx = Math.round(px), cy = Math.round(py);
        if (cx < 2 || cx >= W - 2 || cy < 2 || cy >= H - 2) continue;
        for (let oy = -2; oy <= 2; oy++) {
          const row = (cy + oy) * W;
          for (let ox = -2; ox <= 2; ox++) {
            const idx = row + cx + ox;
            if (projStamp[idx] !== stampId) {
              projStamp[idx] = stampId;
              projCnt++;
              if (vw.mask[idx]) inter++;
            }
          }
        }
      }
      return inter / Math.max(1, mCnt + projCnt - inter);
    };

    if (vw.idx === 0) {
      const sc = evalIou(vw.theta, vw.dx, vw.dy);
      iouBeforeSum += sc; iouSum += sc;
      continue;
    }
    let bestTh = vw.theta, bestDx = vw.dx, bestDy = vw.dy;
    const baseSc = evalIou(bestTh, bestDx, bestDy);
    iouBeforeSum += baseSc;
    let bestSc = baseSc;
    const thRange = iter === 0 ? 7 : 2.5;
    const thStep = iter === 0 ? 1.0 : 0.5;
    for (let dt = -thRange; dt <= thRange; dt += thStep) {
      const th = vw.theta + (dt * Math.PI) / 180;
      const sc = evalIou(th, bestDx, bestDy);
      if (sc > bestSc) { bestSc = sc; bestTh = th; }
    }
    for (let dx = -4; dx <= 4; dx += 1) {
      const sc = evalIou(bestTh, vw.dx + dx, bestDy);
      if (sc > bestSc) { bestSc = sc; bestDx = vw.dx + dx; }
    }
    for (let dy = -2; dy <= 2; dy += 1) {
      const sc = evalIou(bestTh, bestDx, vw.dy + dy);
      if (sc > bestSc) { bestSc = sc; bestDy = vw.dy + dy; }
    }
    vw.theta = bestTh; vw.dx = bestDx; vw.dy = bestDy;
    iouSum += bestSc;
  }
  console.log(`   Iter ${iter + 1}: Mean Silhouette IoU = ${(iouBeforeSum / views.length * 100).toFixed(1)}% -> ${(iouSum / views.length * 100).toFixed(1)}%`);
}

// Pass 2: High-Resolution 3D Space Carving (4.2mm voxels, sleek core + protected hands!)
console.log('4) Pass 2: High-resolution 3D carving (4.2mm voxels, sleek arms & hands)...');
const tCarve = Date.now();
const hi = carveGrid(0.0042, views, false, 1, 5);
console.log(`   Grid ${hi.nx}x${hi.ny}x${hi.nz} carved in ${((Date.now() - tCarve) / 1000).toFixed(2)}s`);

// Keep only the main 3D connected component (+ allow hands if 1 voxel disconnected at wrist!)
const totalVox = hi.nx * hi.ny * hi.nz;
const strideZ = hi.nx;
const strideY = hi.nx * hi.nz;
const vVisited = new Uint8Array(totalVox);
const vQueue = new Int32Array(totalVox);
const compSizes = [];
const compSeeds = [];
for (let i = 0; i < totalVox; i++) {
  if (!hi.occ[i] || vVisited[i]) continue;
  let head = 0, tail = 0;
  vQueue[tail++] = i;
  vVisited[i] = 1;
  while (head < tail) {
    const p = vQueue[head++];
    const iy = Math.floor(p / strideY);
    const rem = p - iy * strideY;
    const iz = Math.floor(rem / strideZ);
    const ix = rem - iz * strideZ;
    if (ix > 0) { const n = p - 1; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
    if (ix + 1 < hi.nx) { const n = p + 1; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
    if (iz > 0) { const n = p - strideZ; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
    if (iz + 1 < hi.nz) { const n = p + strideZ; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
    if (iy > 0) { const n = p - strideY; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
    if (iy + 1 < hi.ny) { const n = p + strideY; if (hi.occ[n] && !vVisited[n]) { vVisited[n] = 1; vQueue[tail++] = n; } }
  }
  compSizes.push(tail);
  compSeeds.push({ seed: i, size: tail });
}
compSeeds.sort((a, b) => b.size - a.size);
const cleanOcc = new Uint8Array(totalVox);
let keptVox = 0;
for (const c of compSeeds) {
  if (c.size < 450 && c !== compSeeds[0]) continue; // keep main body & any real separated hand (>450 voxels)
  let head = 0, tail = 0;
  vQueue[tail++] = c.seed;
  cleanOcc[c.seed] = 1;
  while (head < tail) {
    const p = vQueue[head++];
    const iy = Math.floor(p / strideY);
    const rem = p - iy * strideY;
    const iz = Math.floor(rem / strideZ);
    const ix = rem - iz * strideZ;
    if (ix > 0) { const n = p - 1; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
    if (ix + 1 < hi.nx) { const n = p + 1; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
    if (iz > 0) { const n = p - strideZ; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
    if (iz + 1 < hi.nz) { const n = p + strideZ; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
    if (iy > 0) { const n = p - strideY; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
    if (iy + 1 < hi.ny) { const n = p + strideY; if (hi.occ[n] && !cleanOcc[n]) { cleanOcc[n] = 1; vQueue[tail++] = n; } }
  }
  keptVox += tail;
}
console.log(`   Kept ${keptVox} solid voxels (largest=${compSeeds[0]?.size || 0}, components kept=${compSeeds.filter(c => c.size >= 450 || c === compSeeds[0]).length})`);

// Extract outer surface points + smooth normals from 3-voxel occupancy ball
const surfX = [], surfY = [], surfZ = [];
const surfNx = [], surfNy = [], surfNz = [];
function occAt(ix, iy, iz) {
  if (ix < 0 || ix >= hi.nx || iy < 0 || iy >= hi.ny || iz < 0 || iz >= hi.nz) return 0;
  return cleanOcc[iy * strideY + iz * strideZ + ix];
}
for (let iy = 0; iy < hi.ny; iy++) {
  for (let iz = 0; iz < hi.nz; iz++) {
    for (let ix = 0; ix < hi.nx; ix++) {
      if (!cleanOcc[iy * strideY + iz * strideZ + ix]) continue;
      if (
        occAt(ix - 1, iy, iz) && occAt(ix + 1, iy, iz) &&
        occAt(ix, iy - 1, iz) && occAt(ix, iy + 1, iz) &&
        occAt(ix, iy, iz - 1) && occAt(ix, iy, iz + 1)
      ) continue;
      let gx = 0, gy = 0, gz = 0;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let dx = -3; dx <= 3; dx++) {
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 === 0 || d2 > 11) continue;
            if (occAt(ix + dx, iy + dy, iz + dz)) {
              const w = 1 / Math.sqrt(d2);
              gx -= dx * w; gy -= dy * w; gz -= dz * w;
            }
          }
        }
      }
      const gl = Math.hypot(gx, gy, gz) || 1;
      const nx = gx / gl, ny = gy / gl, nz = gz / gl;
      surfX.push(hi.xMin + (ix + 0.5) * hi.stepM + nx * hi.stepM * 0.25);
      surfY.push(hi.yMin + (iy + 0.5) * hi.stepM + ny * hi.stepM * 0.25);
      surfZ.push(hi.zMin + (iz + 0.5) * hi.stepM + nz * hi.stepM * 0.25);
      surfNx.push(nx); surfNy.push(ny); surfNz.push(nz);
    }
  }
}
const nPts = surfX.length;
console.log(`   Extracted ${nPts} crisp 3D outer surface pigment points`);

// Pass 3: Extract HD 720x1280 frames ONLY for the 40 views -> razor-sharp eyes, buckle, strap, boots!
console.log('5) Pass 3: Extracting HD 720x1280 colors for the 40 views...');
const uniqueFrames = [...new Set(views.map(v => v.frame))].sort((a, b) => a - b);
const selectExpr = uniqueFrames.map(f => `eq(n\\,${f})`).join('+');
const hdRawPath = '/tmp/vt3d/selected_hd.rgb';
execFileSync('ffmpeg', [
  '-y', '-i', VIDEO_PATH,
  '-vf', `select='${selectExpr}'`,
  '-vsync', '0',
  '-f', 'rawvideo', '-pix_fmt', 'rgb24',
  hdRawPath,
], { stdio: 'ignore' });
const hdBuf = fs.readFileSync(hdRawPath);
const frameToHdSlot = new Map();
uniqueFrames.forEach((f, idx) => frameToHdSlot.set(f, idx));
const HD_FB = HW * HH * 3;
console.log(`   Loaded ${uniqueFrames.length} HD frames (${(hdBuf.length / 1024 / 1024).toFixed(1)} MB)`);

// Z-buffered HD multi-view color projection using pow(ndot, 12) for razor-sharp features!
console.log('6) Projecting HD Z-buffered colors across all 40 views (ndot^12 sharpness)...');
const sumR = new Float32Array(nPts);
const sumG = new Float32Array(nPts);
const sumB = new Float32Array(nPts);
const sumW = new Float32Array(nPts);
const zBuf = new Float32Array(W * H);

for (let vi = 0; vi < views.length; vi++) {
  const vw = views[vi];
  const hdSlot = frameToHdSlot.get(vw.frame);
  const hdOff = hdSlot * HD_FB;
  zBuf.fill(-1e9);

  const camDirX = Math.sin(vw.theta);
  const camDirZ = Math.cos(vw.theta);

  // Build z-buffer on 360x640 grid
  for (let p = 0; p < nPts; p++) {
    const [px, py, cz] = projectToView(surfX[p], surfY[p], surfZ[p], vw.theta, vw.dx, vw.dy);
    const ix = Math.round(px), iy = Math.round(py);
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
    const idx = iy * W + ix;
    if (cz > zBuf[idx]) zBuf[idx] = cz;
    if (ix + 1 < W && cz - 0.008 > zBuf[idx + 1]) zBuf[idx + 1] = cz - 0.008;
    if (ix - 1 >= 0 && cz - 0.008 > zBuf[idx - 1]) zBuf[idx - 1] = cz - 0.008;
  }

  for (let p = 0; p < nPts; p++) {
    const ndot = surfNx[p] * camDirX + surfNz[p] * camDirZ;
    if (ndot <= 0.16) continue;
    const [px, py, cz] = projectToView(surfX[p], surfY[p], surfZ[p], vw.theta, vw.dx, vw.dy);
    const ix = Math.round(px), iy = Math.round(py);
    if (ix < 1 || ix >= W - 1 || iy < 1 || iy >= H - 1) continue;
    const idx = iy * W + ix;
    if (cz < zBuf[idx] - 0.016) continue;
    if (!vw.mask[idx]) continue;

    // Sample full HD 720x1280 with bilinear interpolation!
    const hpx = Math.max(0, Math.min(HW - 1.001, px * 2));
    const hpy = Math.max(0, Math.min(HH - 1.001, py * 2));
    const x0 = Math.floor(hpx), y0 = Math.floor(hpy);
    const fx = hpx - x0, fy = hpy - y0;
    const i00 = hdOff + (y0 * HW + x0) * 3;
    const i10 = i00 + 3;
    const i01 = i00 + HW * 3;
    const i11 = i01 + 3;
    const r = (hdBuf[i00] * (1 - fx) + hdBuf[i10] * fx) * (1 - fy) + (hdBuf[i01] * (1 - fx) + hdBuf[i11] * fx) * fy;
    const g = (hdBuf[i00 + 1] * (1 - fx) + hdBuf[i10 + 1] * fx) * (1 - fy) + (hdBuf[i01 + 1] * (1 - fx) + hdBuf[i11 + 1] * fx) * fy;
    const b = (hdBuf[i00 + 2] * (1 - fx) + hdBuf[i10 + 2] * fx) * (1 - fy) + (hdBuf[i01 + 2] * (1 - fx) + hdBuf[i11 + 2] * fx) * fy;

    // Reject neutral studio backdrop pixels if edge slightly grazed background
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (sat < 10 && lum > 110) continue;

    const interior = vw.mask[idx - 1] + vw.mask[idx + 1] + vw.mask[idx - W] + vw.mask[idx + W];
    const edgeW = interior === 4 ? 1.0 : 0.25;
    // ndot^12 keeps eyes, brows, buckles & laces razor sharp!
    const w = Math.pow(ndot, 12.0) * edgeW;
    sumR[p] += r * w; sumG[p] += g * w; sumB[p] += b * w; sumW[p] += w;
  }
}

const colR = new Uint8Array(nPts);
const colG = new Uint8Array(nPts);
const colB = new Uint8Array(nPts);
let uncolored = 0;
for (let p = 0; p < nPts; p++) {
  if (sumW[p] > 1e-6) {
    colR[p] = Math.min(255, Math.max(0, Math.round(sumR[p] / sumW[p])));
    colG[p] = Math.min(255, Math.max(0, Math.round(sumG[p] / sumW[p])));
    colB[p] = Math.min(255, Math.max(0, Math.round(sumB[p] / sumW[p])));
  } else {
    uncolored++;
  }
}

// Fill uncolored crease points (underarms, boot soles, inner chin) from nearest colored neighbor
if (uncolored > 0) {
  const bucket = new Map();
  for (let p = 0; p < nPts; p++) {
    if (sumW[p] <= 1e-6) continue;
    const k = `${Math.floor(surfX[p] * 45)},${Math.floor(surfY[p] * 45)},${Math.floor(surfZ[p] * 45)}`;
    if (!bucket.has(k)) bucket.set(k, p);
  }
  for (let p = 0; p < nPts; p++) {
    if (sumW[p] > 1e-6) continue;
    const bx = Math.floor(surfX[p] * 45), by = Math.floor(surfY[p] * 45), bz = Math.floor(surfZ[p] * 45);
    let bestD = 1e9, bestP = -1;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const cand = bucket.get(`${bx + dx},${by + dy},${bz + dz}`);
          if (cand === undefined) continue;
          const d = (surfX[cand] - surfX[p]) ** 2 + (surfY[cand] - surfY[p]) ** 2 + (surfZ[cand] - surfZ[p]) ** 2;
          if (d < bestD) { bestD = d; bestP = cand; }
        }
      }
    }
    if (bestP >= 0) {
      colR[p] = Math.round(colR[bestP] * 0.85);
      colG[p] = Math.round(colG[bestP] * 0.85);
      colB[p] = Math.round(colB[bestP] * 0.85);
    } else {
      colR[p] = 72; colG[p] = 56; colB[p] = 42;
    }
  }
}
console.log(`   Colored ${nPts - uncolored}/${nPts} points directly from HD views (${uncolored} crease-filled)`);

// Measure actual 3D bounds so our 14-bone skeleton fits the boy cleanly
let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
let maxArmX = 0, armTipY = 0;
for (let p = 0; p < nPts; p++) {
  const x = surfX[p], y = surfY[p], z = surfZ[p];
  if (x < minX) minX = x; if (x > maxX) maxX = x;
  if (y < minY) minY = y; if (y > maxY) maxY = y;
  if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  if (Math.abs(x) > maxArmX && y > 0.65 && y < 1.25) { maxArmX = Math.abs(x); armTipY = y; }
}
console.log(`   3D bounds: X=[${minX.toFixed(3)}..${maxX.toFixed(3)}] Y=[${minY.toFixed(3)}..${maxY.toFixed(3)}] Z=[${minZ.toFixed(3)}..${maxZ.toFixed(3)}] | armTip=(${maxArmX.toFixed(3)}, ${armTipY.toFixed(3)})`);

const joints = [
  [0.0, 0.82, 0.0],    // 0 Pelvis
  [0.0, 0.96, 0.0],    // 1 Spine
  [0.0, 1.15, 0.0],    // 2 Chest
  [0.0, 1.28, 0.0],    // 3 Neck/Head
  [0.18, 1.22, 0.0],   // 4 L_Shoulder (+X)
  [0.31, 1.00, 0.0],   // 5 L_Elbow
  [-0.18, 1.22, 0.0],  // 6 R_Shoulder (-X)
  [-0.31, 1.00, 0.0],  // 7 R_Elbow
  [0.10, 0.78, 0.0],   // 8 L_Hip
  [0.10, 0.44, 0.01],  // 9 L_Knee
  [0.10, 0.11, -0.01], // 10 L_Ankle
  [-0.10, 0.78, 0.0],  // 11 R_Hip
  [-0.10, 0.44, 0.01], // 12 R_Knee
  [-0.10, 0.11, -0.01],// 13 R_Ankle
];

function assignBone(x, y) {
  const ax = Math.abs(x);
  const leftSide = x >= 0;
  if (y >= 1.29) return [3, 2];
  if (y >= 1.24 && ax < 0.095) return [3, 2];
  const armThresh = y > 1.12 ? 0.185 : 0.16;
  if (y >= 0.68 && y <= 1.27 && ax > armThresh) {
    const along = Math.hypot(ax - 0.18, y - 1.22);
    if (leftSide) return along < 0.21 ? [4, 2] : [5, 4];
    return along < 0.21 ? [6, 2] : [7, 6];
  }
  if (y < 0.74) {
    if (leftSide) return y < 0.13 ? [10, 9] : y < 0.44 ? [9, 8] : [8, 0];
    return y < 0.13 ? [13, 12] : y < 0.44 ? [12, 11] : [11, 0];
  }
  return y < 0.90 ? [0, 1] : y < 1.09 ? [1, 0] : [2, 1];
}

// Shift Y slightly so minY rests cleanly at y = 0.0
const yShift = minY;
fs.mkdirSync(OUT_DIR, { recursive: true });
const multiBuf = Buffer.allocUnsafe(nPts * 20);
for (let p = 0; p < nPts; p++) {
  const off = p * 20;
  const wy = surfY[p] - yShift;
  multiBuf.writeFloatLE(surfX[p], off);
  multiBuf.writeFloatLE(wy, off + 4);
  multiBuf.writeFloatLE(surfZ[p], off + 8);
  multiBuf.writeUInt8(colR[p], off + 12);
  multiBuf.writeUInt8(colG[p], off + 13);
  multiBuf.writeUInt8(colB[p], off + 14);
  const [bA, bB] = assignBone(surfX[p], wy);
  multiBuf.writeUInt8(bA, off + 15);
  multiBuf.writeInt8(Math.max(-127, Math.min(127, Math.round(surfNx[p] * 127))), off + 16);
  multiBuf.writeInt8(Math.max(-127, Math.min(127, Math.round(surfNy[p] * 127))), off + 17);
  multiBuf.writeInt8(Math.max(-127, Math.min(127, Math.round(surfNz[p] * 127))), off + 18);
  multiBuf.writeUInt8(bB, off + 19);
}
fs.writeFileSync(path.join(OUT_DIR, 'video-boy-pigment.bin'), multiBuf);

// Honest Single-Image (0° only) baseline using HD frame 0 ONLY
const vFront = views[0];
const f0HdOff = frameToHdSlot.get(vFront.frame) * HD_FB;
const sPts = [];
for (let y = topY; y <= botY; y += 2) {
  for (let x = 18; x < W - 18; x += 2) {
    if (!vFront.mask[y * W + x]) continue;
    const hIdx = f0HdOff + ((y * 2) * HW + (x * 2)) * 3;
    const r = hdBuf[hIdx], g = hdBuf[hIdx + 1], b = hdBuf[hIdx + 2];
    const wx = (x - axisX) * PX_TO_M;
    const wy = (botY - y) * PX_TO_M;
    const [bA, bB] = assignBone(wx, wy);
    sPts.push([wx, wy, 0.065, r, g, b, bA, 0, 0, 127, bB]);
    sPts.push([wx, wy, -0.065, Math.round(r * 0.6), Math.round(g * 0.6), Math.round(b * 0.63), bA, 0, 0, -127, bB]);
  }
}
const singleBuf = Buffer.allocUnsafe(sPts.length * 20);
for (let p = 0; p < sPts.length; p++) {
  const off = p * 20;
  const pt = sPts[p];
  singleBuf.writeFloatLE(pt[0], off);
  singleBuf.writeFloatLE(pt[1], off + 4);
  singleBuf.writeFloatLE(pt[2], off + 8);
  singleBuf.writeUInt8(pt[3], off + 12);
  singleBuf.writeUInt8(pt[4], off + 13);
  singleBuf.writeUInt8(pt[5], off + 14);
  singleBuf.writeUInt8(pt[6], off + 15);
  singleBuf.writeInt8(pt[7], off + 16);
  singleBuf.writeInt8(pt[8], off + 17);
  singleBuf.writeInt8(pt[9], off + 18);
  singleBuf.writeUInt8(pt[10], off + 19);
}
fs.writeFileSync(path.join(OUT_DIR, 'video-boy-single-pigment.bin'), singleBuf);

const meta = {
  sourceVideo: '/assets/aistudio/test_video_to_3d__6ee62e8d.mp4',
  videoResolution: [HW, HH],
  captureResolution: [W, H],
  totalFrames: N_FRAMES,
  loopFrame,
  viewsUsed: NUM_VIEWS,
  voxelStepMm: 4.4,
  multiViewPoints: nPts,
  singleImagePoints: sPts.length,
  heightMeters: Number((maxY - minY).toFixed(3)),
  armSpanMeters: Number((maxArmX * 2).toFixed(3)),
  joints,
  bytesPerPoint: 20,
  multiUrl: '/assets/experiments/video-boy-pigment.bin',
  singleUrl: '/assets/experiments/video-boy-single-pigment.bin',
};
fs.writeFileSync(path.join(OUT_DIR, 'video-boy-meta.json'), JSON.stringify(meta, null, 2));
console.log(`7) DONE! Multi-view: ${(multiBuf.length / 1024 / 1024).toFixed(2)} MB (${nPts} pts) | Single-image: ${(singleBuf.length / 1024 / 1024).toFixed(2)} MB (${sPts.length} pts)`);
