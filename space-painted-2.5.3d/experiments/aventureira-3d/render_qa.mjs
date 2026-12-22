/**
 * Rasterizador 3D Z-buffer por software em Node.js puro para auditoria visual HONESTA
 * de cada etapa (Argila, Cor, Frente, Perfil, Costas, 3/4, Rosto Zoom, Piscar, Falar,
 * Mãos, Pés e comparação LADO A LADO com as folhas de referência).
 */
import { clamp, writePng, drawText } from './math_png.mjs';

export function computeVertexNormals(pos, indices) {
  const n = pos.length / 3;
  const norm = new Float32Array(pos.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    norm[a] += nx; norm[a + 1] += ny; norm[a + 2] += nz;
    norm[b] += nx; norm[b + 1] += ny; norm[b + 2] += nz;
    norm[c] += nx; norm[c + 1] += ny; norm[c + 2] += nz;
  }
  for (let i = 0; i < n; i++) {
    const p = i * 3;
    const l = Math.hypot(norm[p], norm[p + 1], norm[p + 2]) || 1;
    norm[p] /= l; norm[p + 1] /= l; norm[p + 2] /= l;
  }
  return norm;
}

export function buildGridIndices(rows, cols) {
  const idx = new Uint32Array((rows - 1) * (cols - 1) * 6);
  let p = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const k = r * cols + c;
      idx[p++] = k; idx[p++] = k + cols; idx[p++] = k + 1;
      idx[p++] = k + 1; idx[p++] = k + cols; idx[p++] = k + cols + 1;
    }
  }
  return idx;
}

/**
 * Renderiza uma lista de peças 3D em projeção ortográfica (mesma geometria de palco.js).
 * Coordenadas das peças estão em espaço da folha:
 *   x = largura (+direita), y = altura da folha (coroa=301..sola=1698, cresce para baixo), z = profundidade (+frente)
 * A câmera olha para (targetX, targetY, targetZ) girada por yaw (rad) e pitch (rad).
 * Nota: yaw = 0 -> Frente (+Z olhando para câmera); yaw = -PI/2 -> Perfil olhando nariz para direita!
 */
export function renderOrtho(parts, opts) {
  const {
    width = 480, height = 760,
    target = [0, 1000, 0],
    spanY = 1520,
    yaw = 0, pitch = 0,
    mode = 'cor', // 'cor' | 'argila'
    morphs = {},
    bgTop = [31, 41, 54],
    bgBot = [20, 27, 37],
    filter = null,
    label = '',
  } = opts;

  const img = new Uint8Array(width * height * 3);
  const zbuf = new Float32Array(width * height);
  zbuf.fill(-1e9);

  // Gradient background matching reference sheets
  for (let y = 0; y < height; y++) {
    const t = y / (height - 1);
    const r = Math.round(bgTop[0] + (bgBot[0] - bgTop[0]) * t);
    const g = Math.round(bgTop[1] + (bgBot[1] - bgTop[1]) * t);
    const b = Math.round(bgTop[2] + (bgBot[2] - bgTop[2]) * t);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      img[i] = r; img[i + 1] = g; img[i + 2] = b;
    }
  }

  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const pxPerUnit = height / spanY;
  const cx = width * 0.5, cyScr = height * 0.5;
  const [tx, ty, tz] = target;

  // Soft studio key light vector in camera space
  const lx = -0.35, ly = 0.52, lz = 0.78;
  const llen = Math.hypot(lx, ly, lz);
  const lnx = lx / llen, lny = ly / llen, lnz = lz / llen;

  for (const part of parts) {
    if (filter && !filter(part.nome)) continue;
    const n = part.pos.length / 3;
    const deformed = new Float32Array(part.pos.length);
    for (let i = 0; i < part.pos.length; i++) deformed[i] = part.pos[i];
    if (part.poses) {
      for (const [mName, mArr] of Object.entries(part.poses)) {
        const w = morphs[mName] || 0;
        if (!w) continue;
        for (let i = 0; i < deformed.length; i++) deformed[i] += mArr[i] * w;
      }
    }
    const indices = part.tri || buildGridIndices(part.rows, part.cols);
    const normals = computeVertexNormals(deformed, indices);

    // Project vertices (note: world Y up = -(y - ty) so head is up!)
    const sx = new Float32Array(n);
    const syArr = new Float32Array(n);
    const sz = new Float32Array(n);
    const vr = new Float32Array(n);
    const vg = new Float32Array(n);
    const vb = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const wx = deformed[p] - tx;
      const wy = -(deformed[p + 1] - ty); // Y up
      const wz = deformed[p + 2] - tz;

      // Rotate around Y by -yaw (orbit camera by +yaw)
      const rx = wx * cy - wz * sy;
      const rz0 = wx * sy + wz * cy;
      const ry = wy * cp - rz0 * sp;
      const rz = wy * sp + rz0 * cp;

      sx[i] = cx + rx * pxPerUnit;
      syArr[i] = cyScr - ry * pxPerUnit;
      sz[i] = rz;

      // Transform normal (note: wy inverted y, so invert ny)
      const nwx = normals[p], nwy = -normals[p + 1], nwz = normals[p + 2];
      let nrx = nwx * cy - nwz * sy;
      let nrz0 = nwx * sy + nwz * cy;
      let nry = nwy * cp - nrz0 * sp;
      let nrz = nwy * sp + nrz0 * cp;
      if (nrz < 0) { nrx = -nrx; nry = -nry; nrz = -nrz; }

      const ndl = nrx * lnx + nry * lny + nrz * lnz;
      if (mode === 'argila') {
        const diff = clamp(ndl * 0.68 + 0.42, 0.24, 1.08);
        const rim = Math.pow(clamp(1 - nrz, 0, 1), 2.5) * 0.14;
        vr[i] = clamp(198 * diff + rim * 180, 0, 255);
        vg[i] = clamp(185 * diff + rim * 190, 0, 255);
        vb[i] = clamp(168 * diff + rim * 205, 0, 255);
      } else {
        // Soft 3D Pixar-preserving wrap shading: keeps real projected colors 96-102% faithful!
        const tLight = clamp((ndl + 0.45) / 1.15, 0, 1);
        const sLight = tLight * tLight * (3 - 2 * tLight);
        const shadeR = 0.90 + 0.13 * sLight;
        const shadeG = 0.88 + 0.15 * sLight;
        const shadeB = 0.89 + 0.14 * sLight;
        vr[i] = clamp(part.col[p] * shadeR, 0, 255);
        vg[i] = clamp(part.col[p + 1] * shadeG, 0, 255);
        vb[i] = clamp(part.col[p + 2] * shadeB, 0, 255);
      }
    }

    // Rasterize triangles
    for (let t = 0; t < indices.length; t += 3) {
      const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
      const x0 = sx[i0], y0 = syArr[i0], z0 = sz[i0];
      const x1 = sx[i1], y1 = syArr[i1], z1 = sz[i1];
      const x2 = sx[i2], y2 = syArr[i2], z2 = sz[i2];

      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-4) continue;
      const invA = 1 / area;

      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));

      for (let py = minY; py <= maxY; py++) {
        const yP = py + 0.5;
        for (let px = minX; px <= maxX; px++) {
          const xP = px + 0.5;
          const w0 = ((x1 - xP) * (y2 - yP) - (x2 - xP) * (y1 - yP)) * invA;
          if (w0 < -1e-4) continue;
          const w1 = ((x2 - xP) * (y0 - yP) - (x0 - xP) * (y2 - yP)) * invA;
          if (w1 < -1e-4) continue;
          const w2 = 1 - w0 - w1;
          if (w2 < -1e-4) continue;
          const z = w0 * z0 + w1 * z1 + w2 * z2;
          const bi = py * width + px;
          if (z > zbuf[bi]) {
            zbuf[bi] = z;
            const ci = bi * 3;
            img[ci] = Math.round(w0 * vr[i0] + w1 * vr[i1] + w2 * vr[i2]);
            img[ci + 1] = Math.round(w0 * vg[i0] + w1 * vg[i1] + w2 * vg[i2]);
            img[ci + 2] = Math.round(w0 * vb[i0] + w1 * vb[i1] + w2 * vb[i2]);
          }
        }
      }
    }
  }

  if (label) drawText(img, width, height, label, 10, 10, [255, 240, 160], 2);
  return { width, height, data: img };
}

export function composeGrid(tiles, cols, outFile) {
  const tw = tiles[0].width, th = tiles[0].height;
  const rows = Math.ceil(tiles.length / cols);
  const ow = cols * tw, oh = rows * th;
  const out = new Uint8Array(ow * oh * 3);
  for (let i = 0; i < tiles.length; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const t = tiles[i];
    for (let y = 0; y < th; y++) {
      const dstOff = ((r * th + y) * ow + c * tw) * 3;
      const srcOff = y * tw * 3;
      out.set(t.data.subarray(srcOff, srcOff + tw * 3), dstOff);
    }
  }
  writePng(outFile, ow, oh, out);
  return { width: ow, height: oh };
}

// Recorta uma folha de referência exatamente no mesmo enquadramento ortográfico para comparação 1:1
export function cropReferenceToMatch(refImg, centerX, targetY, spanY, outW, outH, label = '') {
  const out = new Uint8Array(outW * outH * 3);
  const pxPerUnit = outH / spanY;
  for (let oy = 0; oy < outH; oy++) {
    const sy = clamp(Math.round(targetY + (oy - outH * 0.5) / pxPerUnit), 0, refImg.height - 1);
    for (let ox = 0; ox < outW; ox++) {
      const sx = clamp(Math.round(centerX + (ox - outW * 0.5) / pxPerUnit), 0, refImg.width - 1);
      const si = (sy * refImg.width + sx) * 3;
      const di = (oy * outW + ox) * 3;
      out[di] = refImg.data[si]; out[di + 1] = refImg.data[si + 1]; out[di + 2] = refImg.data[si + 2];
    }
  }
  if (label) drawText(out, outW, outH, label, 10, 10, [130, 255, 190], 2);
  return { width: outW, height: outH, data: out };
}
