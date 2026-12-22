// Empacotador determinístico do Masculino Integral -> MasculinoIntegral.html (10B/gota gzip, zero imagem no runtime)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { build } from 'esbuild';
import { captureSheets } from './capturar.mjs';
import { createCloud, LAYERS } from './math-pchip.mjs';
import { buildMaleBody } from './corpo-masculino.mjs';
import { buildMaleHeadAndFace } from './cabeca-masculina.mjs';
import { buildMaleHands } from './maos-masculinas.mjs';
import { buildMaleFeetAndFlipFlops } from './pes-masculinos.mjs';
import { buildMaleWardrobeAndHair } from './traje-masculino.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../..');
const publicDir = path.join(root, 'public/assets/masculino-integral');
fs.mkdirSync(publicDir, { recursive: true });

// Verifica anti-burla antes
execFileSync('node', ['scripts/verify-no-burla.mjs'], { cwd: root, stdio: 'inherit' });

const medidas = captureSheets();
const { buckets, put } = createCloud(LAYERS);

buildMaleBody(put, medidas);
buildMaleHeadAndFace(put, medidas);
const handMeta = buildMaleHands(put, medidas);
buildMaleFeetAndFlipFlops(put, medidas);
buildMaleWardrobeAndHair(put, medidas);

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
for (const c of chunks) { packed.set(c, off); off += c.length; }
const gz = zlib.gzipSync(packed, { level: 9 });
const b64 = gz.toString('base64');

const bundle = await build({
  entryPoints: [path.join(dir, 'estudio.mjs')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
});
const appJs = bundle.outputFiles[0].text;
const metaJson = JSON.stringify({ counts, hands: handMeta });
const tpl = fs.readFileSync(path.join(dir, 'estudio.html'), 'utf8');
const html = tpl
  .replace('/*INK*/', () => b64)
  .replace('/*META*/', () => metaJson)
  .replace('/*APP*/', () => appJs);

if (/<img\b|data:image/i.test(html)) throw new Error('Proibido incorporar imagem raster no HTML final');

const outLocal = path.join(dir, 'MasculinoIntegral.html');
const outPublic = path.join(publicDir, 'MasculinoIntegral.html');
fs.writeFileSync(outLocal, html);
fs.writeFileSync(outPublic, html);

const totalGotas = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`MasculinoIntegral.html gravado! Total: ${totalGotas.toLocaleString('pt-BR')} gotas | gzip: ${gz.length.toLocaleString('pt-BR')} bytes`);
console.log(JSON.stringify(counts, null, 2));

execFileSync('node', ['scripts/verify-no-burla.mjs'], { cwd: root, stdio: 'inherit' });
