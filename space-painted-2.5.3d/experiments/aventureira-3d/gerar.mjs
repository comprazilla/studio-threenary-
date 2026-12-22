/**
 * Etapa 9 (entrega): Empacotador binário 10B/vértice + bundler Three.js -> Aventureira3D.html
 * 100% REPINTADO PROCEDURALMENTE ("papel vegetal" — nem sequer abre PNG para gerar a malha final!).
 * Zero <img> ou PNG/JPEG embutido, replicado para public/assets/aventureira-3d/Aventureira3D.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clamp } from './math_png.mjs';
import { buildCorpo, SOLE_Y, SCALE, UNIT } from './corpo.mjs';
import { buildRosto } from './rosto.mjs';
import { buildExtremos } from './extremos.mjs';
import { buildRoupa } from './roupa.mjs';
import { buildCabelo } from './cabelo.mjs';
import { buildAllPictorialModes } from './captura_pictorica.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT_SP = path.resolve(HERE, '../..');
const ROOT_APP = path.resolve(HERE, '../../..');
const OUT_EXP = path.join(HERE, 'Aventureira3D.html');
const OUT_PUB = path.join(ROOT_APP, 'public/assets/aventureira-3d/Aventureira3D.html');

function runNoBurla() {
  execFileSync('node', [path.join(ROOT_SP, 'scripts/verify-no-burla.mjs')], { cwd: ROOT_SP, stdio: 'inherit' });
}

function findEsbuild() {
  for (const cand of [
    path.join(ROOT_SP, 'node_modules/.bin/esbuild'),
    path.join(ROOT_APP, 'node_modules/.bin/esbuild'),
  ]) {
    if (fs.existsSync(cand)) return cand;
  }
  throw new Error('esbuild não encontrado em node_modules/.bin/esbuild');
}

function packPart(part, baseCol) {
  const { nome, pos, rows, cols, tri, poses = {} } = part;
  const col = baseCol || part.col;
  const n = pos.length / 3;
  const isGrid = !tri;
  const w = isGrid ? cols : 0;
  const nIndices = isGrid ? (rows - 1) * (cols - 1) * 6 : tri.length;

  const diam = new Float32Array(n);
  if (isGrid) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const p = i * 3;
        let step = 0, cnt = 0;
        if (c + 1 < cols) {
          const q = (i + 1) * 3;
          step += Math.hypot(pos[q] - pos[p], pos[q + 1] - pos[p + 1], pos[q + 2] - pos[p + 2]);
          cnt++;
        }
        if (r + 1 < rows) {
          const q = (i + cols) * 3;
          step += Math.hypot(pos[q] - pos[p], pos[q + 1] - pos[p + 1], pos[q + 2] - pos[p + 2]);
          cnt++;
        }
        diam[i] = cnt ? (step / cnt) * 1.35 : 2.0;
      }
    }
  } else {
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t], b = tri[t + 1], c = tri[t + 2];
      const pa = a * 3, pb = b * 3, pc = c * 3;
      const dab = Math.hypot(pos[pb] - pos[pa], pos[pb + 1] - pos[pa + 1], pos[pb + 2] - pos[pa + 2]);
      const dac = Math.hypot(pos[pc] - pos[pa], pos[pc + 1] - pos[pa + 1], pos[pc + 2] - pos[pa + 2]);
      const d = (dab + dac) * 0.65;
      if (d > diam[a]) diam[a] = d;
      if (d > diam[b]) diam[b] = d;
      if (d > diam[c]) diam[c] = d;
    }
  }

  const poseNames = Object.keys(poses);
  const idxBytes = isGrid ? 0 : nIndices * 4;
  const poseBytes = poseNames.length * n * 3 * 2;
  const buf = Buffer.allocUnsafe(n * 10 + idxBytes + poseBytes);
  let off = 0;

  const kPos = (SCALE / UNIT) * 16;
  const kDiam = (SCALE / UNIT) * 100;

  for (let i = 0; i < n; i++) {
    const p = i * 3;
    const x = pos[p];
    const yUp = SOLE_Y - pos[p + 1];
    const z = pos[p + 2];
    buf.writeInt16LE(clamp(Math.round(x * kPos), -32767, 32767), off);
    buf.writeInt16LE(clamp(Math.round(yUp * kPos), -32767, 32767), off + 2);
    buf.writeInt16LE(clamp(Math.round(z * kPos), -32767, 32767), off + 4);
    buf.writeUInt8(clamp(Math.round(col[p]), 0, 255), off + 6);
    buf.writeUInt8(clamp(Math.round(col[p + 1]), 0, 255), off + 7);
    buf.writeUInt8(clamp(Math.round(col[p + 2]), 0, 255), off + 8);
    buf.writeUInt8(clamp(Math.round(diam[i] * kDiam), 1, 255), off + 9);
    off += 10;
  }

  if (!isGrid) {
    for (let i = 0; i < nIndices; i++) {
      buf.writeUInt32LE(tri[i], off);
      off += 4;
    }
  }

  for (const key of poseNames) {
    const mArr = poses[key];
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      buf.writeInt16LE(clamp(Math.round(mArr[p] * 64), -32767, 32767), off);
      buf.writeInt16LE(clamp(Math.round(-mArr[p + 1] * 64), -32767, 32767), off + 2);
      buf.writeInt16LE(clamp(Math.round(mArr[p + 2] * 64), -32767, 32767), off + 4);
      off += 6;
    }
  }

  return {
    meta: { nome, n, w, indices: nIndices, poses: poseNames },
    buf,
  };
}

function packExtraRgb(colsPerPart) {
  let totalBytes = 0;
  for (const c of colsPerPart) totalBytes += c.length;
  const buf = Buffer.allocUnsafe(totalBytes);
  let off = 0;
  for (const c of colsPerPart) {
    for (let i = 0; i < c.length; i++) {
      buf[off++] = clamp(Math.round(c[i]), 0, 255);
    }
  }
  return buf;
}

function main() {
  console.log('1/4 Executando verificação anti-burla antes da geração...');
  runNoBurla();

  console.log('2/4 Construindo geometria 3D real e gerando os 3 modos de captura pictórica + Procedural...');
  const parts = [];
  const emit = (nome, pos, col, rows, cols, tri = null, poses = {}) => {
    parts.push({ nome, pos, col, rows, cols, tri, poses });
  };

  buildCorpo(emit);
  buildRosto(emit);
  buildExtremos(emit);
  buildRoupa(emit);
  buildCabelo(emit);

  const pictorial = buildAllPictorialModes(parts);
  const paletas = ['kuwahara', 'fortiche', 'gotas', 'procedural'];
  const procCols = parts.map(p => p.col);

  console.log(`   -> ${parts.length} peças geradas com 4 modos de pintura 3D (ZERO PNG no HTML!). Empacotando binário...`);
  const packed = parts.map((p, i) => packPart(p, pictorial.kuwahara[i]));
  const extraBufs = [
    packExtraRgb(pictorial.fortiche),
    packExtraRgb(pictorial.gotas),
    packExtraRgb(procCols),
  ];
  const raw = Buffer.concat([...packed.map(p => p.buf), ...extraBufs]);
  const gz = zlib.gzipSync(raw, { level: 6 });
  const b64 = gz.toString('base64');
  const metaJson = JSON.stringify({
    partes: packed.map(p => p.meta),
    paletas,
    escala: SCALE,
    unit: UNIT,
    soleY: SOLE_Y,
    completo: true,
  });

  console.log(`   -> Raw: ${(raw.length / 1024 / 1024).toFixed(2)} MB | Gzip: ${(gz.length / 1024 / 1024).toFixed(2)} MB`);

  console.log('3/4 Empacotando palco Three.js via esbuild...');
  const esbuild = findEsbuild();
  const bundleJs = execFileSync(esbuild, [
    path.join(HERE, 'palco.js'),
    '--bundle',
    '--format=iife',
    '--minify',
  ], {
    cwd: ROOT_APP,
    env: { ...process.env, NODE_PATH: path.join(ROOT_APP, 'node_modules') },
    maxBuffer: 20 * 1024 * 1024,
  }).toString('utf8');

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aventureira 3D — 100% Repintada Procedural</title>
</head>
<body>
<div id="loading" style="position:fixed;inset:0;display:grid;place-items:center;background:#111822;color:#b8cade;font:500 13px system-ui">Carregando pigmentos 3D…</div>
<script id="meta" type="application/json">${metaJson}</script>
<script id="pigmentos" type="text/plain">${b64}</script>
<script>${bundleJs}</script>
</body>
</html>
`;

  fs.writeFileSync(OUT_EXP, html, 'utf8');
  fs.mkdirSync(path.dirname(OUT_PUB), { recursive: true });
  fs.writeFileSync(OUT_PUB, html, 'utf8');

  console.log(`4/4 Aventureira3D.html gravado (${(html.length / 1024 / 1024).toFixed(2)} MB) em:`);
  console.log('   - ' + OUT_EXP);
  console.log('   - ' + OUT_PUB);

  if (/<img\b|data:image\//i.test(html)) {
    throw new Error('FALHA DE INTEGRIDADE: <img> ou data:image encontrado em Aventureira3D.html!');
  }
  runNoBurla();
  console.log('OK! Aventureira3D.html 100% 3D repintado (sem PNG) e auditado.');
}

main();
