import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { paintFace } from './rosto-livre.mjs'
import { FACE_META } from './anatomia-rosto.mjs'

const dir = fileURLToPath(new URL('.', import.meta.url))
process.chdir(dir)

const candidateNodeModules = [
  path.resolve(dir, '../node_modules'),
  path.resolve(dir, '../../node_modules'),
  path.resolve(dir, '../../../node_modules'),
  '/app/applet/node_modules',
].filter(p => existsSync(p))

const require = createRequire(import.meta.url)
const esbuildPath = candidateNodeModules
  .map(nm => path.join(nm, 'esbuild/lib/main.js'))
  .find(p => existsSync(p))
if (!esbuildPath) throw Error('esbuild não encontrado em node_modules')
const { build } = require(esbuildPath)

const layers = new Map()
function deposit(x, y, z, r, g, b, pitch, id = 'pele') {
  if (!Number.isFinite(x + y + z + r + g + b + pitch) || pitch <= 0 || pitch > 3.98) {
    throw Error('Gota inválida em ' + id)
  }
  if (!layers.has(id)) layers.set(id, { list: [], n: 0 })
  const a = layers.get(id)
  const i = a.n++ % 65536
  if (i === 0) a.list.push(Buffer.alloc(65536 * 10))
  const dst = a.list.at(-1), j = i * 10
  // Coordenadas assinadas em 1/32 mm (-1024..+1024 mm)
  dst.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x * 32))), j)
  dst.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(y * 32))), j + 2)
  dst.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(z * 32))), j + 4)
  dst[j + 6] = Math.max(0, Math.min(255, Math.round(r)))
  dst[j + 7] = Math.max(0, Math.min(255, Math.round(g)))
  dst[j + 8] = Math.max(0, Math.min(255, Math.round(b)))
  dst[j + 9] = Math.max(1, Math.min(255, Math.round(pitch * 64)))
}

paintFace(deposit)

const buffers = [], counts = {}
for (const [key, { n, list }] of layers) {
  const raw = Buffer.concat(list, n * 10)
  const dst = Buffer.alloc(raw.length)
  for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) dst[j * n + i] = raw[10 * i + j]
  buffers.push(dst)
  counts[key] = n
}

const bytes = gzipSync(Buffer.concat(buffers), { level: 6 })
const { outputFiles } = await build({
  absWorkingDir: dir,
  entryPoints: ['estudio.mjs'],
  bundle: true,
  write: false,
  minify: true,
  nodePaths: candidateNodeModules,
})

const html = (await readFile('estudio.html', 'utf8'))
  .replace('/*META*/', () => JSON.stringify({ counts, face: FACE_META }))
  .replace('/*INK*/', () => bytes.toString('base64'))
  .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))

if (/data:image|<img\b|<image\b|iVBORw0KGgo/i.test(html)) throw Error('Raster detectado na entrega')

await writeFile('Rosto.html', html)

const publicDir = path.resolve(dir, '../../../public/assets/rosto-teste')
if (existsSync(path.resolve(dir, '../../../public'))) {
  await mkdir(publicDir, { recursive: true })
  await writeFile(path.join(publicDir, 'Rosto.html'), html)
}

console.log('Rosto.html gravado:', counts, 'gzip:', bytes.length, 'bytes')
