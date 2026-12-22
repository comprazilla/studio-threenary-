import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const {chromium} = require('/home/dre/Ia/anime three js/space-painted-3d/node_modules/playwright-core')

const HTML_URL = 'file:///home/dre/Ia/anime%20three%20js/space-painted-3d/experiments/kaito-pintura-espacial/viewer.html'
const OUT_DIR = '/home/dre/.gemini/antigravity/brain/3ac28a63-88c9-468a-9208-1734e048416a/scratch/kaito_shots'
fs.mkdirSync(OUT_DIR, {recursive: true})

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
})
const page = await browser.newPage({viewport: {width: 1000, height: 920}})
const errors = []
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

await page.goto(HTML_URL, {waitUntil: 'load'})
await page.waitForFunction(() => window.__READY === true, {timeout: 30000})
const total = await page.evaluate(() => window.__TOTAL_DOTS)
console.log('TOTAL_DOTS:', total)

const shots = [
  ['b1_frente', {view: 'body', mode: 'paint', angleDeg: 0}],
  ['b2_34',     {view: 'body', mode: 'paint', angleDeg: 45}],
  ['b3_perfil', {view: 'body', mode: 'paint', angleDeg: 90}],
  ['b4_costas', {view: 'body', mode: 'paint', angleDeg: 180}],
  ['f1_frente', {view: 'face', mode: 'paint', angleDeg: 0}],
  ['f2_34',     {view: 'face', mode: 'paint', angleDeg: 38}],
  ['f3_perfil', {view: 'face', mode: 'paint', angleDeg: 90}],
  ['f4_costas', {view: 'face', mode: 'paint', angleDeg: 180}],
  ['g1_gotas',  {view: 'face', mode: 'dots',  angleDeg: 38}],
  ['z_34',      {view: 'face', mode: 'paint', angleDeg: 38, zoom: 1.65}],
  ['z_perfil',  {view: 'face', mode: 'paint', angleDeg: 90, zoom: 1.65}],
]

for (const [name, opts] of shots) {
  const b64 = await page.evaluate(o => window.__renderShot(o), opts)
  fs.writeFileSync(path.join(OUT_DIR, `${name}.png`), Buffer.from(b64, 'base64'))
}

await browser.close()
console.log(`SHOTS_OK ${shots.length} ERRORS ${errors.length}`)
if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
