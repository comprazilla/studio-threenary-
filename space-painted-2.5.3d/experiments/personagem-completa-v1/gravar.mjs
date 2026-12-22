// Empacotador determinístico zero-imagem -> PersonagemCompleta.html (CSP img-src 'none', 10 bytes/gota gzip)
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { createCloud } from './math-core.mjs'
import { buildBodyAndOutfit, evalNeckAt } from './corpo-anatomico.mjs'
import { buildHeadAndFace } from './cabeca-rosto.mjs'
import { buildHands } from './maos-articuladas.mjs'
import { buildBareFeet } from './pes-descalcos.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(dir, '../../../public/assets/personagem-completa-v1')
fs.mkdirSync(publicDir, { recursive: true })

const LAYERS = [
  'pele', 'top', 'shorts',
  'maoL', 'unhasMaoL', 'maoR', 'unhasMaoR',
  'peL', 'unhasPeL', 'peR', 'unhasPeR',
  'sobrancelhas', 'sclera', 'olhos', 'pupila', 'brilho',
  'palpebraL', 'palpebraR', 'ciliosL', 'ciliosR',
  'boca', 'labios',
]

const { buckets, put } = createCloud(LAYERS)
buildBodyAndOutfit(put)
buildHeadAndFace(put, evalNeckAt)
const handMeta = buildHands(put)
buildBareFeet(put)

// Empacota em 10 bytes por gota (6B signed int16 xyz * 16 + 3B RGB + 1B diam * 48)
// Nota: escala *16 permite representar até ±2047.9 mm (perfeito para corpo 0..1582 mm com precisão 0.06mm!)
const counts = {}
const chunks = []
for (const k of LAYERS) {
  const arr = buckets[k]
  const n = arr.length / 7
  counts[k] = n
  const buf = new Uint8Array(10 * n)
  for (let i = 0; i < n; i++) {
    const o = 7 * i
    const ix = Math.max(-32768, Math.min(32767, Math.round(arr[o] * 16)))
    const iy = Math.max(-32768, Math.min(32767, Math.round(arr[o + 1] * 16)))
    const iz = Math.max(-32768, Math.min(32767, Math.round(arr[o + 2] * 16)))
    buf[i]         = ix & 255; buf[n + i]     = (ix >> 8) & 255
    buf[2 * n + i] = iy & 255; buf[3 * n + i] = (iy >> 8) & 255
    buf[4 * n + i] = iz & 255; buf[5 * n + i] = (iz >> 8) & 255
    buf[6 * n + i] = arr[o + 3]
    buf[7 * n + i] = arr[o + 4]
    buf[8 * n + i] = arr[o + 5]
    buf[9 * n + i] = Math.max(1, Math.min(255, Math.round(arr[o + 6] * 48)))
  }
  chunks.push(buf)
}

const totalBytes = chunks.reduce((s, c) => s + c.length, 0)
const packed = new Uint8Array(totalBytes)
let off = 0
for (const c of chunks) { packed.set(c, off); off += c.length }
const gz = zlib.gzipSync(packed, { level: 9 })
const b64 = gz.toString('base64')

const bundle = await build({
  entryPoints: [path.join(dir, 'estudio.mjs')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
})
const appJs = bundle.outputFiles[0].text
const metaJson = JSON.stringify({ counts, hands: handMeta })
const tpl = fs.readFileSync(path.join(dir, 'estudio.html'), 'utf8')
const html = tpl
  .replace('/*INK*/', () => b64)
  .replace('/*META*/', () => metaJson)
  .replace('/*APP*/', () => appJs)

const outLocal = path.join(dir, 'PersonagemCompleta.html')
const outPublic = path.join(publicDir, 'PersonagemCompleta.html')
fs.writeFileSync(outLocal, html)
fs.writeFileSync(outPublic, html)

const totalGotas = Object.values(counts).reduce((a, b) => a + b, 0)
console.log(`PersonagemCompleta.html gravado! Total: ${totalGotas.toLocaleString('pt-BR')} gotas | gzip: ${gz.length.toLocaleString('pt-BR')} bytes`)
console.log(JSON.stringify(counts, null, 2))
