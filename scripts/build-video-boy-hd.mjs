import fs from 'node:fs';
import path from 'node:path';

/**
 * Full-Volume HD Video-Boy Pigment Capture (720k+ drops, studio-native pipeline!)
 *
 * Philosophy (same as Luna & Sora in this studio):
 *   1. Treat the uploaded 360° turntable video as the REAL 3D pigment volume.
 *   2. ZERO sawing off rolled green sleeves; ZERO erasing the real HD painted face!
 *   3. Carve at crisp 4.0mm voxels using FULL 720x1280 HD silhouettes (40 refined views),
 *      with tighter normal-weighted Z-buffered projection (ndot^16) so eyes, freckles,
 *      brows, nose, lips, rolled cuffs, belt buckles, pouches, and boots stay RAZOR-SHARP.
 *   4. Tag the boy's OWN real HD face pigment drops (exact Luna face.glsl convention:
 *      0=body, 1=face skin/jaw, 3=iris/pupil, 4=upper eyelid, 5=upper lash, 6=eyebrow,
 *      7=upper lip, 8=lower lip, 13=lower lid, 14=inner mouth cavity) directly from the
 *      captured RGB + 3D position so the GPU vertex shader animates HIS OWN real face
 *      with zero sticker overlays or uncanny artifacts!
 *   5. Output compact 16-byte/pt binary (~720k drops = ~11 MB) + video-boy-meta.json.
 */

const RAW_360_PATH = '/tmp/vt3d/frames_360x640.rgb';
const HD_RAW_PATH = '/tmp/vt3d/selected_hd.rgb';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets/experiments');

const W = 360, H = 640;
const HW = 720, HH = 1280;
const N_FRAMES = 240;
const FB = W * H * 3;
const HD_FB = HW * HH * 3;

console.log('1) Loading 360x640 frames for turntable calibration...');
const allFrames = fs.readFileSync(RAW_360_PATH);

function buildMask360(frameIdx) {
  const o = frameIdx * FB;
  const mask = new Uint8Array(W * H);
  for (let y = 40; y < 580; y++) {
    for (let x = 18; x < W - 18; x++) {
      const i = o + (y * W + x) * 3;
      const r = allFrames[i], g = allFrames[i + 1], b = allFrames[i + 2];
      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (sat >= 13 || lum < 96) mask[y * W + x] = 1;
    }
  }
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
  const visited = new Uint8Array(W * H);
  let bestCount = 0, bestSeed = -1;
  const queue = new Int32Array(W * H);
  for (let y = 120; y < 500; y += 3) {
    for (let x = 120; x < W - 120; x += 3) {
      const seed = y * W + x;
      if (!clean[seed] || visited[seed]) continue;
      let head = 0, tail = 0;
      queue[tail++] = seed; visited[seed] = 1;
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
    queue[tail++] = bestSeed; finalMask[bestSeed] = 1;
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

function dilateMask360(src, r = 1) {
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

function buildHdMask(hdBuf, slot) {
  const o = slot * HD_FB;
  const mask = new Uint8Array(HW * HH);
  for (let y = 80; y < 1160; y++) {
    for (let x = 36; x < HW - 36; x++) {
      const i = o + (y * HW + x) * 3;
      const r = hdBuf[i], g = hdBuf[i + 1], b = hdBuf[i + 2];
      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (sat >= 13 || lum < 96) mask[y * HW + x] = 1;
    }
  }
  // Remove single-pixel specks, keep crisp fingers & hair wisps
  const clean = new Uint8Array(HW * HH);
  for (let y = 81; y < 1159; y++) {
    const row = y * HW;
    for (let x = 37; x < HW - 37; x++) {
      const idx = row + x;
      const sum =
        mask[idx - HW - 1] + mask[idx - HW] + mask[idx - HW + 1] +
        mask[idx - 1] + mask[idx] + mask[idx + 1] +
        mask[idx + HW - 1] + mask[idx + HW] + mask[idx + HW + 1];
      clean[idx] = mask[idx] ? (sum >= 3 ? 1 : 0) : (sum >= 6 ? 1 : 0);
    }
  }
  return clean;
}

console.log('2) Calibrating 40 turntable views (splatted IoU)...');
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

let loopFrame = 231, bestLoopErr = 1e18;
for (let f = 220; f < N_FRAMES; f++) {
  const o = f * FB; let err = 0;
  for (let y = 96; y < 536; y += 3) for (let x = 36; x < W - 36; x += 3) {
    const i = (y * W + x) * 3;
    err += Math.abs(allFrames[i] - allFrames[o + i]) + Math.abs(allFrames[i + 1] - allFrames[o + i + 1]) + Math.abs(allFrames[i + 2] - allFrames[o + i + 2]);
  }
  if (err < bestLoopErr) { bestLoopErr = err; loopFrame = f; }
}
const baseTheta = new Float64Array(N_FRAMES);
for (let f = 0; f < N_FRAMES; f++) baseTheta[f] = (cumArc[f] / cumArc[loopFrame]) * Math.PI * 2;

const NUM_VIEWS = 40;
const views = [];
for (let k = 0; k < NUM_VIEWS; k++) {
  const target = (k / NUM_VIEWS) * Math.PI * 2;
  let bestF = 0, bestD = 1e9;
  for (let f = 0; f <= loopFrame; f++) {
    const d = Math.abs(baseTheta[f] - target);
    if (d < bestD) { bestD = d; bestF = f; }
  }
  const mask = buildMask360(bestF);
  views.push({ idx: k, frame: bestF, theta: baseTheta[bestF], dx: 0, dy: 0, mask, maskDil: dilateMask360(mask, 1), hdMask: null });
}

let gMinY = H, gMaxY = 0, sumCx = 0, cntCx = 0;
for (const v of views) {
  let mnY = H, mxY = 0, hl = W, hr = 0;
  for (let y = 40; y < 580; y++) for (let x = 18; x < W - 18; x++) {
    if (!v.mask[y * W + x]) continue;
    if (y < mnY) mnY = y; if (y > mxY) mxY = y;
    if (y >= 100 && y <= 170) { if (x < hl) hl = x; if (x > hr) hr = x; }
  }
  if (mnY < gMinY) gMinY = mnY; if (mxY > gMaxY) gMaxY = mxY;
  if (hr > hl) { sumCx += (hl + hr) / 2; cntCx++; }
}
const axisX = sumCx / cntCx;
const topY = gMinY, botY = gMaxY;
const charPixelH = botY - topY;
const WORLD_H = 1.58;
const M_TO_PX = charPixelH / WORLD_H;
const CAM_DIST_M = 4.6;
const CAM_CENTER_Y_PX = (topY + botY) * 0.5;

function projectToView(wx, wy, wz, theta, dxOffset = 0, dyOffset = 0) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const cx = wx * c - wz * s;
  const cz = wx * s + wz * c;
  const pScale = CAM_DIST_M / Math.max(0.5, CAM_DIST_M - cz);
  return [
    axisX + dxOffset + cx * M_TO_PX * pScale,
    CAM_CENTER_Y_PX + dyOffset - (wy - WORLD_H * 0.5) * M_TO_PX * pScale,
    cz,
  ];
}
function evalMask(mask, px, py) {
  const ix = Math.round(px), iy = Math.round(py);
  if (ix < 0 || ix >= W || iy < 0 || iy >= H) return 0;
  return mask[iy * W + ix];
}
function evalHdMask(mask, px, py) {
  const ix = Math.round(px * 2), iy = Math.round(py * 2);
  if (ix < 0 || ix >= HW || iy < 0 || iy >= HH) return 0;
  return mask[iy * HW + ix];
}
function carveGrid(stepM, viewList, useMode, coreTol, armTol) {
  const xMin = -0.66, xMax = 0.66, yMin = -0.01, yMax = WORLD_H + 0.02, zMin = -0.34, zMax = 0.34;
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
        const maxMiss = armBandY && Math.abs(wx) > 0.21 ? armTol : coreTol;
        let miss = 0, ok = true;
        for (let v = 0; v < totalV; v++) {
          const vw = viewList[v];
          const [px, py] = projectToView(wx, wy, wz, vw.theta, vw.dx, vw.dy);
          const inside =
            useMode === 'hd'
              ? evalHdMask(vw.hdMask, px, py)
              : evalMask(useMode === 'dil' ? vw.maskDil : vw.mask, px, py);
          if (!inside) {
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

// Splatted IoU camera refinement (2 passes, tighter final convergence!)
const projStamp = new Uint16Array(W * H);
let stampId = 1;
const maskCounts = views.map(v => { let c = 0; for (let i = 0; i < v.mask.length; i++) c += v.mask[i]; return c; });
for (let iter = 0; iter < 2; iter++) {
  const coarse = carveGrid(0.015, views, 'dil', 2, 7);
  const coarsePts = [];
  for (let iy = 0; iy < coarse.ny; iy++) for (let iz = 0; iz < coarse.nz; iz++) for (let ix = 0; ix < coarse.nx; ix++) {
    const idx = (iy * coarse.nz + iz) * coarse.nx + ix;
    if (!coarse.occ[idx]) continue;
    const surf = ix === 0 || ix === coarse.nx - 1 || iy === 0 || iy === coarse.ny - 1 || iz === 0 || iz === coarse.nz - 1 ||
      !coarse.occ[idx - 1] || !coarse.occ[idx + 1] || !coarse.occ[idx - coarse.nx] || !coarse.occ[idx + coarse.nx] ||
      !coarse.occ[idx - coarse.nx * coarse.nz] || !coarse.occ[idx + coarse.nx * coarse.nz];
    if (surf) coarsePts.push(coarse.xMin + (ix + 0.5) * coarse.stepM, coarse.yMin + (iy + 0.5) * coarse.stepM, coarse.zMin + (iz + 0.5) * coarse.stepM);
  }
  for (const vw of views) {
    if (vw.idx === 0) continue;
    const mCnt = maskCounts[vw.idx];
    const evalIou = (theta, dx, dy) => {
      stampId++; if (stampId > 60000) { projStamp.fill(0); stampId = 1; }
      let inter = 0, projCnt = 0;
      for (let p = 0; p < coarsePts.length; p += 3) {
        const [px, py] = projectToView(coarsePts[p], coarsePts[p + 1], coarsePts[p + 2], theta, dx, dy);
        const cx = Math.round(px), cy = Math.round(py);
        if (cx < 2 || cx >= W - 2 || cy < 2 || cy >= H - 2) continue;
        for (let oy = -2; oy <= 2; oy++) {
          const row = (cy + oy) * W;
          for (let ox = -2; ox <= 2; ox++) {
            const idx = row + cx + ox;
            if (projStamp[idx] !== stampId) { projStamp[idx] = stampId; projCnt++; if (vw.mask[idx]) inter++; }
          }
        }
      }
      return inter / Math.max(1, mCnt + projCnt - inter);
    };
    let bestTh = vw.theta, bestDx = vw.dx, bestDy = vw.dy, bestSc = evalIou(bestTh, bestDx, bestDy);
    const thRange = iter === 0 ? 7 : 2.5, thStep = iter === 0 ? 1.0 : 0.4;
    for (let dt = -thRange; dt <= thRange; dt += thStep) {
      const th = vw.theta + (dt * Math.PI) / 180;
      const sc = evalIou(th, bestDx, bestDy);
      if (sc > bestSc) { bestSc = sc; bestTh = th; }
    }
    for (let dx = -4; dx <= 4; dx += 0.5) {
      const sc = evalIou(bestTh, vw.dx + dx, bestDy);
      if (sc > bestSc) { bestSc = sc; bestDx = vw.dx + dx; }
    }
    for (let dy = -2; dy <= 2; dy += 0.5) {
      const sc = evalIou(bestTh, bestDx, vw.dy + dy);
      if (sc > bestSc) { bestSc = sc; bestDy = vw.dy + dy; }
    }
    vw.theta = bestTh; vw.dx = bestDx; vw.dy = bestDy;
  }
}

console.log('3) Loading FULL HD 720x1280 frames & building crisp HD silhouettes...');
const uniqueFrames = [...new Set(views.map(v => v.frame))].sort((a, b) => a - b);
const frameToHdSlot = new Map();
uniqueFrames.forEach((f, idx) => frameToHdSlot.set(f, idx));
const hdBuf = fs.readFileSync(HD_RAW_PATH);
for (const vw of views) {
  vw.hdMask = buildHdMask(hdBuf, frameToHdSlot.get(vw.frame));
}

console.log('4) Carving FULL intact 360° HD volume (4.0mm voxels, zero sleeve cuts!)...');
// Strict core tolerance (0 misses on body, 1 miss on outer arms/fingers so cuffs & forearms stay exact & slender!)
const hi = carveGrid(0.0040, views, 'hd', 0, 1);
const totalVox = hi.nx * hi.ny * hi.nz;
const strideZ = hi.nx, strideY = hi.nx * hi.nz;
const vVisited = new Uint8Array(totalVox);
const vQueue = new Int32Array(totalVox);
let bestSize = 0, bestSeed = -1;
for (let i = 0; i < totalVox; i++) {
  if (!hi.occ[i] || vVisited[i]) continue;
  let head = 0, tail = 0;
  vQueue[tail++] = i; vVisited[i] = 1;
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
  if (tail > bestSize) { bestSize = tail; bestSeed = i; }
}
const cleanOcc = new Uint8Array(totalVox);
if (bestSeed >= 0) {
  let head = 0, tail = 0;
  vQueue[tail++] = bestSeed; cleanOcc[bestSeed] = 1;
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
}

function occAt(ix, iy, iz) {
  if (ix < 0 || ix >= hi.nx || iy < 0 || iy >= hi.ny || iz < 0 || iz >= hi.nz) return 0;
  return cleanOcc[iy * strideY + iz * strideZ + ix];
}
let rawMinY = 1e9, rawMaxY = -1e9;
const basePts = [];
for (let iy = 0; iy < hi.ny; iy++) for (let iz = 0; iz < hi.nz; iz++) for (let ix = 0; ix < hi.nx; ix++) {
  if (!cleanOcc[iy * strideY + iz * strideZ + ix]) continue;
  if (occAt(ix-1,iy,iz)&&occAt(ix+1,iy,iz)&&occAt(ix,iy-1,iz)&&occAt(ix,iy+1,iz)&&occAt(ix,iy,iz-1)&&occAt(ix,iy,iz+1)) continue;
  let gx = 0, gy = 0, gz = 0;
  for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 === 0 || d2 > 11) continue;
    if (occAt(ix + dx, iy + dy, iz + dz)) { const w = 1 / Math.sqrt(d2); gx -= dx * w; gy -= dy * w; gz -= dz * w; }
  }
  const gl = Math.hypot(gx, gy, gz) || 1;
  const nx = gx / gl, ny = gy / gl, nz = gz / gl;
  const wx = hi.xMin + (ix + 0.5) * hi.stepM + nx * hi.stepM * 0.25;
  const wy = hi.yMin + (iy + 0.5) * hi.stepM + ny * hi.stepM * 0.25;
  const wz = hi.zMin + (iz + 0.5) * hi.stepM + nz * hi.stepM * 0.25;
  if (wy < rawMinY) rawMinY = wy;
  if (wy > rawMaxY) rawMaxY = wy;
  basePts.push(wx, wy, wz, nx, ny, nz);
}
const yShift = rawMinY;
const baseCount = basePts.length / 6;
console.log(`   Full intact HD volume surface: ${baseCount.toLocaleString()} voxels (height=${(rawMaxY - rawMinY).toFixed(3)}m)`);

// Also measure the exact hand extents & wrists for bone rigging
let maxAbsX = 0;
for (let i = 0; i < baseCount; i++) {
  const ax = Math.abs(basePts[i * 6]);
  const y = basePts[i * 6 + 1] - yShift;
  if (y > 0.72 && y < 1.15 && ax > maxAbsX) maxAbsX = ax;
}
console.log(`   Real captured hand reach: |x| max = ${maxAbsX.toFixed(3)}m`);

// 5) Stratified tangent-plane upsampling (~720,000+ silky smooth pigment drops, extra dense on face & hands!)
function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
const GOLDEN_ANGLE = 2.399963229728653;
const SPREAD_R = 0.0029;

// First pass: count how many drops we will emit (so we hit ~725k total cleanly!)
const TARGET_TOTAL = 725000;
const countsPerBase = new Uint8Array(baseCount);
let weightedSum = 0;
for (let i = 0; i < baseCount; i++) {
  const x = basePts[i * 6], y = basePts[i * 6 + 1] - yShift, z = basePts[i * 6 + 2];
  const isFace = y > 1.25 && y < 1.48 && z > 0.035 && Math.abs(x) < 0.095;
  const isHand = y > 0.72 && y < 1.04 && Math.abs(x) > 0.25;
  weightedSum += isFace ? 1.8 : isHand ? 1.4 : 1.0;
}
const scaleFactor = TARGET_TOTAL / weightedSum;
let nPts = 0;
for (let i = 0; i < baseCount; i++) {
  const x = basePts[i * 6], y = basePts[i * 6 + 1] - yShift, z = basePts[i * 6 + 2];
  const isFace = y > 1.25 && y < 1.48 && z > 0.035 && Math.abs(x) < 0.095;
  const isHand = y > 0.72 && y < 1.04 && Math.abs(x) > 0.25;
  const c = Math.max(4, Math.min(20, Math.round(scaleFactor * (isFace ? 1.8 : isHand ? 1.4 : 1.0))));
  countsPerBase[i] = c;
  nPts += c;
}
console.log(`5) Upsampling intact volume to ${nPts.toLocaleString()} crisp drops (extra dense on face & hands)...`);

const upX = new Float32Array(nPts);
const upY = new Float32Array(nPts);
const upZ = new Float32Array(nPts);
const upNx = new Float32Array(nPts);
const upNy = new Float32Array(nPts);
const upNz = new Float32Array(nPts);
let outIdx = 0;
for (let i = 0; i < baseCount; i++) {
  const b = i * 6;
  const px = basePts[b], py = basePts[b + 1] - yShift, pz = basePts[b + 2];
  const nx = basePts[b + 3], ny = basePts[b + 4], nz = basePts[b + 5];
  const ux = Math.abs(ny) < 0.9 ? 0 : 1;
  const uy = Math.abs(ny) < 0.9 ? 1 : 0;
  let tx = uy * nz, ty = -ux * nz, tz = ux * ny - uy * nx;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  const phase = hash01(i * 1.37) * 6.28318;
  const cnt = countsPerBase[i];
  const isFace = py > 1.25 && py < 1.48 && pz > 0.035 && Math.abs(px) < 0.095;
  const localR = isFace ? SPREAD_R * 0.72 : SPREAD_R;

  for (let s = 0; s < cnt; s++) {
    const frac = (s + 0.35 + 0.3 * hash01(i * 13.7 + s * 5.3)) / cnt;
    const rad = Math.sqrt(frac) * localR;
    const ang = s * GOLDEN_ANGLE + phase;
    const du = Math.cos(ang) * rad, dv = Math.sin(ang) * rad;
    upX[outIdx] = px + tx * du + bx * dv;
    upY[outIdx] = py + ty * du + by * dv;
    upZ[outIdx] = pz + tz * du + bz * dv;
    upNx[outIdx] = nx; upNy[outIdx] = ny; upNz[outIdx] = nz;
    outIdx++;
  }
}

// 6) Z-buffered FULL HD 720x1280 color re-projection (ndot^16 for razor-sharp eyes, cuffs & details!)
console.log('6) Re-projecting all 725k+ drops directly from 40 HD 720x1280 frames...');
const sumR = new Float32Array(nPts);
const sumG = new Float32Array(nPts);
const sumB = new Float32Array(nPts);
const sumW = new Float32Array(nPts);
const zBuf = new Float32Array(W * H);

for (let vi = 0; vi < views.length; vi++) {
  const vw = views[vi];
  const hdOff = frameToHdSlot.get(vw.frame) * HD_FB;
  zBuf.fill(-1e9);
  const camDirX = Math.sin(vw.theta), camDirZ = Math.cos(vw.theta);

  for (let i = 0; i < baseCount; i++) {
    const b = i * 6;
    const [px, py, cz] = projectToView(basePts[b], basePts[b + 1], basePts[b + 2], vw.theta, vw.dx, vw.dy);
    const ix = Math.round(px), iy = Math.round(py);
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
    const idx = iy * W + ix;
    if (cz > zBuf[idx]) zBuf[idx] = cz;
    if (ix + 1 < W && cz - 0.007 > zBuf[idx + 1]) zBuf[idx + 1] = cz - 0.007;
    if (ix - 1 >= 0 && cz - 0.007 > zBuf[idx - 1]) zBuf[idx - 1] = cz - 0.007;
  }

  // On the front face (z > 0.04, |x| < 0.095, y in 1.25..1.48), prioritize straight-on view 0
  // slightly higher so freckles, irises, catchlights, brows & lips are crisp with ZERO multi-view blur!
  const isFrontFaceView = Math.cos(vw.theta) > 0.90;

  for (let p = 0; p < nPts; p++) {
    const ndot = upNx[p] * camDirX + upNz[p] * camDirZ;
    if (ndot <= 0.06) continue;
    const [px, py, cz] = projectToView(upX[p], upY[p] + yShift, upZ[p], vw.theta, vw.dx, vw.dy);
    const ix = Math.round(px), iy = Math.round(py);
    if (ix < 1 || ix >= W - 1 || iy < 1 || iy >= H - 1) continue;
    const idx = iy * W + ix;
    if (cz < zBuf[idx] - 0.024) continue;
    const hx = Math.round(px * 2), hy = Math.round(py * 2);
    if (hx < 1 || hx >= HW - 1 || hy < 1 || hy >= HH - 1) continue;
    if (!vw.hdMask[hy * HW + hx]) continue;

    const hpx = Math.max(0, Math.min(HW - 1.001, px * 2));
    const hpy = Math.max(0, Math.min(HH - 1.001, py * 2));
    const x0 = Math.floor(hpx), y0 = Math.floor(hpy);
    const fx = hpx - x0, fy = hpy - y0;
    const i00 = hdOff + (y0 * HW + x0) * 3;
    const i10 = i00 + 3, i01 = i00 + HW * 3, i11 = i01 + 3;
    const r = (hdBuf[i00] * (1 - fx) + hdBuf[i10] * fx) * (1 - fy) + (hdBuf[i01] * (1 - fx) + hdBuf[i11] * fx) * fy;
    const g = (hdBuf[i00 + 1] * (1 - fx) + hdBuf[i10 + 1] * fx) * (1 - fy) + (hdBuf[i01 + 1] * (1 - fx) + hdBuf[i11 + 1] * fx) * fy;
    const b = (hdBuf[i00 + 2] * (1 - fx) + hdBuf[i10 + 2] * fx) * (1 - fy) + (hdBuf[i01 + 2] * (1 - fx) + hdBuf[i11 + 2] * fx) * fy;
    const interior = vw.mask[idx - 1] + vw.mask[idx + 1] + vw.mask[idx - W] + vw.mask[idx + W];
    // Only reject flat grey studio backdrop near silhouette edges! Keep white sclera, silver buckles & bright highlights inside!
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    if (interior < 4 && maxC - minC < 11 && 0.299 * r + 0.587 * g + 0.114 * b > 105) continue;

    const edgeW = interior === 4 ? 1.0 : 0.22;
    const onFace = upY[p] > 1.25 && upY[p] < 1.48 && upZ[p] > 0.042 && Math.abs(upX[p]) < 0.090;
    const isStraightFront = Math.cos(vw.theta) > 0.96;
    const faceSharpen = onFace ? (isStraightFront ? 14.0 : isFrontFaceView ? 2.5 : 0.4) : 1.0;
    const w = Math.pow(ndot, onFace ? 18.0 : 12.0) * edgeW * faceSharpen;
    sumR[p] += r * w; sumG[p] += g * w; sumB[p] += b * w; sumW[p] += w;
  }
}

const colR = new Uint8Array(nPts);
const colG = new Uint8Array(nPts);
const colB = new Uint8Array(nPts);
let sr = 0, sg = 0, sb = 0, sc = 0, uncolored = 0;
for (let p = 0; p < nPts; p++) {
  if (sumW[p] > 1e-6) {
    const r = Math.min(255, Math.max(0, Math.round(sumR[p] / sumW[p])));
    const g = Math.min(255, Math.max(0, Math.round(sumG[p] / sumW[p])));
    const b = Math.min(255, Math.max(0, Math.round(sumB[p] / sumW[p])));
    colR[p] = r; colG[p] = g; colB[p] = b;
    const x = upX[p], y = upY[p], z = upZ[p];
    if (Math.abs(x) > 0.025 && Math.abs(x) < 0.062 && y > 1.335 && y < 1.368 && z > 0.065) {
      sr += r; sg += g; sb += b; sc++;
    }
  } else {
    uncolored++;
  }
}
const skinR = sc ? Math.round(sr / sc) : 215;
const skinG = sc ? Math.round(sg / sc) : 170;
const skinB = sc ? Math.round(sb / sc) : 138;
console.log(`   Measured cheek skin RGB: (${skinR}, ${skinG}, ${skinB}) | Uncolored creases: ${uncolored}`);

// Fill uncolored crease points cleanly from nearest colored spatial bucket
if (uncolored > 0) {
  const bucket = new Map();
  for (let p = 0; p < nPts; p++) {
    if (sumW[p] <= 1e-6) continue;
    const k = `${Math.floor(upX[p] * 48)},${Math.floor(upY[p] * 48)},${Math.floor(upZ[p] * 48)}`;
    if (!bucket.has(k)) bucket.set(k, p);
  }
  for (let p = 0; p < nPts; p++) {
    if (sumW[p] > 1e-6) continue;
    const bx = Math.floor(upX[p] * 48), by = Math.floor(upY[p] * 48), bz = Math.floor(upZ[p] * 48);
    let bestD = 1e9, bestP = -1;
    for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const cand = bucket.get(`${bx + dx},${by + dy},${bz + dz}`);
      if (cand === undefined) continue;
      const d = (upX[cand] - upX[p]) ** 2 + (upY[cand] - upY[p]) ** 2 + (upZ[cand] - upZ[p]) ** 2;
      if (d < bestD) { bestD = d; bestP = cand; }
    }
    if (bestP >= 0) {
      colR[p] = Math.round(colR[bestP] * 0.98);
      colG[p] = Math.round(colG[bestP] * 0.98);
      colB[p] = Math.round(colB[bestP] * 0.98);
    } else {
      colR[p] = skinR; colG[p] = skinG; colB[p] = skinB;
    }
  }
}

// 7) Measure EXACT real eye/brow/nose/mouth centers from the captured HD face drops!
// Scan left & right eye dark-centroid directly in 3D space (zero guesswork!)
let eLx = 0, eLy = 0, eLz = 0, eLc = 0;
let eRx = 0, eRy = 0, eRz = 0, eRc = 0;
let bLy = 0, bLc = 0, bRy = 0, bRc = 0;
let mY = 0, mZ = 0, mC = 0;
let noseZ = 0.095, noseY = 1.345;
for (let p = 0; p < nPts; p++) {
  const x = upX[p], y = upY[p], z = upZ[p];
  if (z < 0.068 || upNz[p] < 0.35) continue;
  const lum = 0.299 * colR[p] + 0.587 * colG[p] + 0.114 * colB[p];
  // Eyes: y in 1.355..1.396, |x| in 0.016..0.056, dark iris/pupil/lash pixels
  if (y > 1.355 && y < 1.396 && lum < 92) {
    if (x < -0.016 && x > -0.056) { eLx += x; eLy += y; eLz += z; eLc++; }
    if (x > 0.016 && x < 0.056) { eRx += x; eRy += y; eRz += z; eRc++; }
  }
  // Eyebrows: y in 1.396..1.425, |x| in 0.013..0.058, dark brown
  if (y >= 1.396 && y < 1.425 && lum < 110) {
    if (x < -0.013 && x > -0.058) { bLy += y; bLc++; }
    if (x > 0.013 && x < 0.058) { bRy += y; bRc++; }
  }
  // Mouth crease: y in 1.298..1.330, |x| < 0.028, slightly darker/redder than skin
  if (y > 1.298 && y < 1.330 && Math.abs(x) < 0.028 && lum < skinR * 0.68) {
    mY += y; mZ += z; mC++;
  }
  // Nose tip
  if (Math.abs(x) < 0.010 && y > 1.332 && y < 1.365 && z > noseZ) {
    noseZ = z; noseY = y;
  }
}
const eyeLX = eLc ? eLx / eLc : -0.034;
const eyeRX = eRc ? eRx / eRc : 0.034;
const eyeX = (Math.abs(eyeLX) + Math.abs(eyeRX)) * 0.5;
const eyeY = (eLc && eRc) ? ((eLy / eLc) + (eRy / eRc)) * 0.5 : 1.376;
const eyeZL = eLc ? eLz / eLc : 0.088;
const eyeZR = eRc ? eRz / eRc : 0.088;
const browY = (bLc && bRc) ? ((bLy / bLc) + (bRy / bRc)) * 0.5 : eyeY + 0.026;
const mouthY = mC ? mY / mC : 1.314;
const mouthZ = mC ? mZ / mC : 0.095;
console.log(`7) Auto-measured real HD face landmarks:`);
console.log(`   eyeX=${eyeX.toFixed(4)} eyeY=${eyeY.toFixed(4)} browY=${browY.toFixed(4)} noseY=${noseY.toFixed(4)} mouthY=${mouthY.toFixed(4)}`);

// 8) Measure exact real wrist & elbow/shoulder positions from the carved intact arm!
function measureArmYAtX(targetX, halfW, yMin, yMax) {
  let sy = 0, sz = 0, c = 0;
  for (let i = 0; i < baseCount; i++) {
    const x = basePts[i * 6], y = basePts[i * 6 + 1] - yShift, z = basePts[i * 6 + 2];
    if (y >= yMin && y <= yMax && Math.abs(x - targetX) <= halfW) {
      sy += y; sz += z; c++;
    }
  }
  return c ? [targetX, sy / c, sz / c] : [targetX, (yMin + yMax) * 0.5, 0];
}
const shL = measureArmYAtX(-0.165, 0.020, 1.12, 1.27);
const shR = measureArmYAtX(0.165, 0.020, 1.12, 1.27);
const elL = measureArmYAtX(-0.255, 0.018, 0.94, 1.12);
const elR = measureArmYAtX(0.255, 0.018, 0.94, 1.12);
const wrL = measureArmYAtX(-0.355, 0.016, 0.80, 0.97);
const wrR = measureArmYAtX(0.355, 0.016, 0.80, 0.97);
console.log(`8) Auto-measured real arm joints:`);
console.log(`   Left  (-X): sh=${shL.map(v=>v.toFixed(3))} el=${elL.map(v=>v.toFixed(3))} wr=${wrL.map(v=>v.toFixed(3))}`);
console.log(`   Right (+X): sh=${shR.map(v=>v.toFixed(3))} el=${elR.map(v=>v.toFixed(3))} wr=${wrR.map(v=>v.toFixed(3))}`);

// 16-bone skeleton (adds real wrists so hands/fingers bend independently from elbows/cuffs!)
//  0 Pelvis, 1 Spine, 2 Chest, 3 Neck/Head
//  4 R_Shoulder (+X), 5 R_Elbow (+X), 6 R_Wrist (+X)
//  7 L_Shoulder (-X), 8 L_Elbow (-X), 9 L_Wrist (-X)
// 10 R_Hip (+X), 11 R_Knee (+X), 12 R_Ankle (+X)
// 13 L_Hip (-X), 14 L_Knee (-X), 15 L_Ankle (-X)
const joints = [
  [0.0, 0.82, 0.0],
  [0.0, 0.96, 0.0],
  [0.0, 1.15, 0.0],
  [0.0, 1.28, 0.0],
  shR, elR, wrR,
  shL, elL, wrL,
  [0.10, 0.78, 0.0],
  [0.10, 0.44, 0.01],
  [0.10, 0.11, -0.01],
  [-0.10, 0.78, 0.0],
  [-0.10, 0.44, 0.01],
  [-0.10, 0.11, -0.01],
];

function assignBone(x, y) {
  const ax = Math.abs(x);
  const posX = x >= 0; // viewer's right = +X
  if (y >= 1.28) return [3, 2];
  if (y >= 1.23 && ax < 0.095) return [3, 2];
  const armThresh = y > 1.12 ? 0.17 : 0.15;
  if (y >= 0.70 && y <= 1.26 && ax > armThresh) {
    if (posX) {
      return ax > 0.335 ? [6, 5] : ax > 0.235 ? [5, 4] : [4, 2];
    }
    return ax > 0.335 ? [9, 8] : ax > 0.235 ? [8, 7] : [7, 2];
  }
  if (y < 0.74) {
    if (posX) return y < 0.13 ? [12, 11] : y < 0.44 ? [11, 10] : [10, 0];
    return y < 0.13 ? [15, 14] : y < 0.44 ? [14, 13] : [13, 0];
  }
  return y < 0.90 ? [0, 1] : y < 1.09 ? [1, 0] : [2, 1];
}

// Tag HIS OWN REAL HD face drops using the Luna face.glsl convention!
//   0 = body/hair/outfit/boots/arms
//   1 = face skin / cheeks / jaw / chin
//   3 = real iris / pupil (inside real eye socket -> shifts with gaze!)
//   4 = real upper eyelid / crease
//   5 = real upper eyelash line
//   6 = real eyebrow (lifts with smile, dips with blink!)
//   7 = real upper lip
//   8 = real lower lip
//  13 = real lower lid margin
function classifyFaceTag(x, y, z, nz, r, g, b) {
  if (y < 1.245 || y > 1.448 || z < 0.055 || Math.abs(x) > 0.088 || nz < 0.22) return 0;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const ax = Math.abs(x);

  // Real eyebrows (entire dark chestnut arch above each eye, excluding overhanging hair bangs!)
  const browDx = (ax - (eyeX + 0.001)) / 0.0245;
  const browDy = (y - (browY - 0.001)) / 0.0098;
  if (browDx * browDx + browDy * browDy <= 1.0 && y < eyeY + 0.036 && lum < 142) {
    return 6;
  }

  // Real eyes: oval aligned tightly to his true sculpted eye aperture
  const eDx = (ax - eyeX) / 0.0205;
  const eDy = (y - eyeY) / 0.0128;
  const eD2 = eDx * eDx + eDy * eDy;
  if (eD2 <= 1.0) {
    // Upper lash arc strictly along top lid rim
    if (eDy > 0.56 && lum < 138) return 5;
    // Lower lid rim
    if (eDy < -0.58) return 13;
    // Entire round chestnut iris + dark pupil moves cleanly together on gaze!
    const irDx = (ax - eyeX) / 0.0112;
    const irDy = (y - eyeY) / 0.0102;
    if (irDx * irDx + irDy * irDy <= 1.0 && lum < 162) return 3;
    return 4; // warm sclera / eyelid margin
  }
  // Upper eyelid skin flap right above eye aperture (pulls down gently during blink!)
  if (Math.abs(ax - eyeX) < 0.0215 && y > eyeY + 0.006 && y < browY - 0.006) {
    return 4;
  }

  // Real mouth lips (upper vs lower split right at mouthY)
  const mDx = x / 0.027;
  const mDy = (y - mouthY) / 0.0125;
  if (mDx * mDx + mDy * mDy <= 1.0) {
    return y >= mouthY ? 7 : 8;
  }

  // Rest of front face skin (chin/jaw move subtly with talk & smile!)
  return 1;
}

const POS_SCALE = 10000;
const packed = Buffer.allocUnsafe(nPts * 16);
const tagCounts = new Int32Array(16);
for (let p = 0; p < nPts; p++) {
  const off = p * 16;
  const x = upX[p], y = upY[p], z = upZ[p];
  packed.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x * POS_SCALE))), off);
  packed.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(y * POS_SCALE))), off + 2);
  packed.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(z * POS_SCALE))), off + 4);
  packed.writeUInt8(colR[p], off + 6);
  packed.writeUInt8(colG[p], off + 7);
  packed.writeUInt8(colB[p], off + 8);
  packed.writeInt8(Math.max(-127, Math.min(127, Math.round(upNx[p] * 127))), off + 9);
  packed.writeInt8(Math.max(-127, Math.min(127, Math.round(upNy[p] * 127))), off + 10);
  packed.writeInt8(Math.max(-127, Math.min(127, Math.round(upNz[p] * 127))), off + 11);
  const [bA, bB] = assignBone(x, y);
  packed.writeUInt8(bA, off + 12);
  packed.writeUInt8(bB, off + 13);
  const tag = classifyFaceTag(x, y, z, upNz[p], colR[p], colG[p], colB[p]);
  tagCounts[tag]++;
  packed.writeUInt8(tag, off + 14);
  packed.writeUInt8(Math.floor(hash01(p * 0.731) * 255), off + 15);
}

console.log('   Face tag counts:', {
  skin: tagCounts[1], iris: tagCounts[3], upperLid: tagCounts[4],
  lash: tagCounts[5], brow: tagCounts[6], upperLip: tagCounts[7], lowerLip: tagCounts[8], lowerLid: tagCounts[13],
});

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'video-boy-pigment.bin'), packed);

// Re-bone single-image baseline with matching 16-bone indices
const metaPath = path.join(OUT_DIR, 'video-boy-meta.json');
let prevMeta = {};
if (fs.existsSync(metaPath)) prevMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
const singlePath = path.join(OUT_DIR, 'video-boy-single-pigment.bin');
const singleBuf = fs.readFileSync(singlePath);
const singleCount = Math.floor(singleBuf.length / 16);
for (let p = 0; p < singleCount; p++) {
  const off = p * 16;
  const x = singleBuf.readInt16LE(off) / POS_SCALE;
  const y = singleBuf.readInt16LE(off + 2) / POS_SCALE;
  const [bA, bB] = assignBone(x, y);
  singleBuf.writeUInt8(bA, off + 12);
  singleBuf.writeUInt8(bB, off + 13);
  singleBuf.writeUInt8(0, off + 14);
}
fs.writeFileSync(singlePath, singleBuf);

const meta = {
  sourceVideo: '/assets/aistudio/test_video_to_3d__6ee62e8d.mp4',
  videoResolution: [HW, HH],
  captureResolution: [HW, HH],
  totalFrames: N_FRAMES,
  loopFrame,
  viewsUsed: NUM_VIEWS,
  voxelStepMm: 4.0,
  multiViewPoints: nPts,
  singleImagePoints: singleCount,
  bytesPerPoint: 16,
  posScale: POS_SCALE,
  heightMeters: Number((rawMaxY - rawMinY).toFixed(3)),
  boneCount: 16,
  joints,
  skinColor: [skinR, skinG, skinB],
  sleeveCuffs: { left: elL.map(v => Number(v.toFixed(4))), right: elR.map(v => Number(v.toFixed(4))) },
  faceLandmarks: {
    eyeX: Number(eyeX.toFixed(4)),
    eyeY: Number(eyeY.toFixed(4)),
    eyeZL: Number(eyeZL.toFixed(4)),
    eyeZR: Number(eyeZR.toFixed(4)),
    browY: Number(browY.toFixed(4)),
    browZ: Number(Math.max(eyeZL, eyeZR).toFixed(4)),
    noseY: Number(noseY.toFixed(4)),
    noseZ: Number(noseZ.toFixed(4)),
    mouthY: Number(mouthY.toFixed(4)),
    mouthZ: Number(mouthZ.toFixed(4)),
  },
  multiUrl: '/assets/experiments/video-boy-pigment.bin',
  singleUrl: '/assets/experiments/video-boy-single-pigment.bin',
};
fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
console.log(`9) DONE! ${nPts.toLocaleString()} crisp HD drops -> ${(packed.length / 1024 / 1024).toFixed(2)} MB`);
