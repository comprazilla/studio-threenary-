// Gerador determinístico de 1 comando -> MasculinoPipeline.html (10B/gota gzip mtime=0, zero imagem no runtime)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { build } from 'esbuild';
import { buildRigMeta, createCloud, LAYERS } from './math-pchip.mjs';
import { buildMaleBody, createBodyMetrics } from './corpo.mjs';
import { buildMaleHeadAndFace } from './cabeca.mjs';
import { buildMaleHands } from './maos.mjs';
import { buildMaleFeetAndFlipFlops } from './pes.mjs';
import { buildMaleWardrobeAndHair } from './traje.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const medidasPath = path.join(dir, 'medidas.json');

// Se medidas.json não existir (ex: reconstrução limpa em verificar.sh), executa capturar.mjs primeiro
if (!fs.existsSync(medidasPath)) {
  execFileSync('node', [path.join(dir, 'capturar.mjs')], { cwd: dir, stdio: 'inherit' });
}

const medidas = JSON.parse(fs.readFileSync(medidasPath, 'utf8'));
const rigMeta = buildRigMeta(medidas);
const metrics = createBodyMetrics(medidas, rigMeta);
const { buckets, put } = createCloud(LAYERS, rigMeta, medidas);

buildMaleBody(put, medidas, rigMeta, metrics);
buildMaleHeadAndFace(put, medidas, rigMeta);
const handMeta = buildMaleHands(put, medidas, rigMeta);
buildMaleFeetAndFlipFlops(put, medidas, rigMeta);
buildMaleWardrobeAndHair(put, medidas, rigMeta, metrics);

const counts = {};
const chunks = [];
for (const k of LAYERS) {
  const arr = buckets[k];
  const n = arr.length / 7;
  counts[k] = n;
  const buf = new Uint8Array(10 * n);
  for (let i = 0; i < n; i++) {
    const o = 7 * i;
    const ix = Math.max(-32768, Math.min(32767, Math.round(arr[o] * 16)));
    const iy = Math.max(-32768, Math.min(32767, Math.round(arr[o + 1] * 16)));
    const iz = Math.max(-32768, Math.min(32767, Math.round(arr[o + 2] * 16)));
    buf[i]         = ix & 255; buf[n + i]     = (ix >> 8) & 255;
    buf[2 * n + i] = iy & 255; buf[3 * n + i] = (iy >> 8) & 255;
    buf[4 * n + i] = iz & 255; buf[5 * n + i] = (iz >> 8) & 255;
    buf[6 * n + i] = arr[o + 3];
    buf[7 * n + i] = arr[o + 4];
    buf[8 * n + i] = arr[o + 5];
    buf[9 * n + i] = Math.max(1, Math.min(255, Math.round(arr[o + 6] * 48)));
  }
  chunks.push(buf);
}

const totalBytes = chunks.reduce((s, c) => s + c.length, 0);
const packed = new Uint8Array(totalBytes);
let off = 0;
for (const c of chunks) {
  packed.set(c, off);
  off += c.length;
}

// Gzip determinístico: zera cabeçalho MTIME [4..7] e fixa OS [9] = 3 (Unix) para reprodutibilidade byte a byte
const gz = Buffer.from(zlib.gzipSync(packed, { level: 9 }));
gz[4] = 0;
gz[5] = 0;
gz[6] = 0;
gz[7] = 0;
gz[9] = 3;
const b64 = gz.toString('base64');

const workspaceRoot = path.resolve(dir, '../../..');
const nodePaths = [
  path.join(workspaceRoot, 'node_modules'),
  path.join(path.resolve(dir, '../..'), 'node_modules'),
  '/app/applet/node_modules',
];

const bundle = await build({
  entryPoints: [path.join(dir, 'estudio.mjs')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  nodePaths,
});
const appJs = bundle.outputFiles[0].text;
const metaJson = JSON.stringify({ counts, hands: handMeta, rigMeta });
const tpl = fs.readFileSync(path.join(dir, 'estudio.html'), 'utf8');
const html = tpl
  .replace('/*INK*/', () => b64)
  .replace('/*META*/', () => metaJson)
  .replace('/*APP*/', () => appJs);

if (/<img\b|data:image/i.test(html)) {
  throw new Error('Proibido incorporar imagem raster no HTML final');
}

const outLocal = path.join(dir, 'MasculinoPipeline.html');
fs.writeFileSync(outLocal, html);

// Se estiver dentro do repositório principal, espelha também em public/assets/masculino-pipeline/
const publicRoot = path.join(workspaceRoot, 'public');
if (fs.existsSync(publicRoot)) {
  const pubDir = path.join(publicRoot, 'assets/masculino-pipeline');
  fs.mkdirSync(pubDir, { recursive: true });
  fs.writeFileSync(path.join(pubDir, 'MasculinoPipeline.html'), html);
}

const totalGotas = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`MasculinoPipeline.html gravado! Total: ${totalGotas.toLocaleString('pt-BR')} gotas | gzip: ${gz.length.toLocaleString('pt-BR')} bytes`);
