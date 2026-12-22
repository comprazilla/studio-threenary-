import { fileURLToPath } from 'node:url'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const { chromium } = await import('/usr/local/share/bun-global/node_modules/playwright/index.mjs')
const dir = fileURLToPath(new URL('.', import.meta.url))
const pth = name => fileURLToPath(new URL('provas/' + name, import.meta.url))
await mkdir(pth(''), { recursive: true })

const b = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
})

try {
  const p = await b.newPage({ offline: true, viewport: { width: 1050, height: 790 } })
  const errors = [], requests = []
  p.on('request', r => requests.push(r.resourceType()))
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('pageerror', e => errors.push(e.message))

  await p.goto(new URL('Personagem.html', import.meta.url).href)
  await p.waitForFunction(() => window.__READY, null, { timeout: 15000 }).catch(() => {
    throw Error(errors.join(' ') || 'Falha ao abrir Personagem.html')
  })

  const click = async name => p.getByRole('button', { name, exact: true }).click()
  const set = async (id, v) => p.locator('#' + id).evaluate((el, v) => {
    el.value = v; el.dispatchEvent(new Event('input'))
  }, v)

  async function shot(name) {
    await p.waitForTimeout(80)
    const s = await p.evaluate(() => document.querySelector('canvas').toDataURL().split(',')[1])
    const data = Buffer.from(s, 'base64')
    assert(data.length > 10000, 'Screenshot vazio em ' + name)
    await writeFile(pth(name + '.png'), data)
    return data
  }

  // 1. Cabeça / Rosto & Expressões
  const front = await shot('frente')
  await click('¾'); await shot('tres-quartos')
  await click('A'); await shot('fala')
  await click('Neutro'); await click('Perfil'); await shot('perfil')
  await click('Costas'); await shot('nuca')
  await click('Frente')
  await set('left', 100); await set('right', 100); await shot('piscar')
  await click('Neutro'); await set('gaze', 100); await set('smile', 85); await shot('olhar')
  await click('Neutro'); await click('O'); await shot('vogal')
  await click('Neutro'); assert(front.equals(await shot('repouso')), 'Repouso diferiu da frente inicial')

  // 2. Corpo inteiro em 4 vistas
  await click('Corpo')
  for (const [i, name] of ['Frente', '¾', 'Perfil', 'Costas'].entries()) {
    await click(name); await shot('corpo' + i)
  }

  // 3. Camadas, repintura e download PLY
  await click('Frente')
  await p.locator('#layer').selectOption('cut'); const cut = await shot('recorte')
  await p.locator('#layer').selectOption('clothes')
  assert(!cut.equals(await shot('traje')), 'Novo traje deve diferir do recorte original')
  await set('top', '#d97a6c'); await set('shorts', '#4e6f8c'); await shot('roupa')

  const download = p.waitForEvent('download')
  await click('Baixar gotas visíveis · PLY')
  const ply = await readFile(await (await download).path())
  const h = ply.subarray(0, 240).toString('latin1')
  const n = Number(h.match(/element vertex (\d+)/)[1])
  assert.equal(ply.length, h.indexOf('end_header\n') + 11 + n * 19, 'Tamanho PLY inválido')

  await p.locator('#layer').selectOption('cut'); assert(cut.equals(await shot('recorte')))
  await p.locator('#layer').selectOption('base'); await shot('manequim')
  await p.locator('#layer').selectOption('original'); await shot('original')
  await p.locator('#layer').selectOption('all')
  await click('Argila'); await shot('argila')
  await click('Gotas'); await shot('gotas')
  await click('Pintura'); await click('Restaurar cores')

  // 4. Layout móvel sem overflow horizontal
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(300)
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth), 'Overflow horizontal no móvel')
  await p.screenshot({ path: pth('movel.png') })

  assert.deepEqual(requests, ['document'], 'Houve requisição externa inesperada: ' + requests)
  assert.deepEqual(errors, [], 'Erros no console: ' + errors.join('; '))

  // 5. Monta pranchas visuais de comparação (Referência vs 3D + Vistas + Camadas)
  const boardPage = await b.newPage({ viewport: { width: 1600, height: 1200 } })
  const loadB64 = async (rel, mime = 'image/png') => {
    const buf = await readFile(new URL(rel, import.meta.url))
    return `data:${mime};base64,${buf.toString('base64')}`
  }
  const refUrl = await loadB64('01-frente-careca.jpg', 'image/jpeg')

  const makeGrid = async (items, cols, cellW, cellH, outName) => {
    const rows = Math.ceil(items.length / cols)
    const b64 = await boardPage.evaluate(async ({ items, cols, rows, cellW, cellH }) => {
      const cv = document.createElement('canvas')
      cv.width = cols * cellW; cv.height = rows * cellH
      const ctx = cv.getContext('2d')
      ctx.fillStyle = '#181a22'; ctx.fillRect(0, 0, cv.width, cv.height)
      for (let i = 0; i < items.length; i++) {
        const { url, label } = items[i]
        const img = new Image(); img.src = url; await img.decode()
        const c = i % cols, r = Math.floor(i / cols)
        const x0 = c * cellW, y0 = r * cellH
        const scale = Math.min((cellW - 16) / img.naturalWidth, (cellH - 42) / img.naturalHeight)
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale
        ctx.drawImage(img, x0 + (cellW - dw) / 2, y0 + 32 + (cellH - 40 - dh) / 2, dw, dh)
        ctx.fillStyle = '#f5f0ea'; ctx.font = 'bold 16px system-ui'
        ctx.fillText(label, x0 + 14, y0 + 22)
      }
      return cv.toDataURL('image/jpeg', 0.92).split(',')[1]
    }, { items, cols, rows, cellW, cellH })
    await writeFile(new URL(outName, import.meta.url), Buffer.from(b64, 'base64'))
  }

  // Prancha 1: Comparação direta Referência vs 3D + Vistas do corpo + Argila
  await makeGrid([
    { url: refUrl, label: '01 · Referência Frontal (Guia)' },
    { url: await loadB64('provas/corpo0.png'), label: '02 · 3D Frente (Pintura)' },
    { url: await loadB64('provas/corpo1.png'), label: '03 · 3D ¾' },
    { url: await loadB64('provas/corpo2.png'), label: '04 · 3D Perfil' },
    { url: await loadB64('provas/corpo3.png'), label: '05 · 3D Costas' },
    { url: await loadB64('provas/argila.png'), label: '06 · Argila (Relevo 3D)' },
  ], 3, 460, 560, '01-vistas-corpo.jpg')

  // Prancha 2: Rosto, Crânio 360° e Expressões
  await makeGrid([
    { url: await loadB64('provas/frente.png'), label: 'Rosto · Frente' },
    { url: await loadB64('provas/tres-quartos.png'), label: 'Rosto · ¾' },
    { url: await loadB64('provas/perfil.png'), label: 'Crânio · Perfil' },
    { url: await loadB64('provas/nuca.png'), label: 'Crânio · Costas' },
    { url: await loadB64('provas/piscar.png'), label: 'Expressão · Piscar' },
    { url: await loadB64('provas/olhar.png'), label: 'Expressão · Olhar + Sorriso' },
    { url: await loadB64('provas/fala.png'), label: 'Expressão · Vogal A' },
    { url: await loadB64('provas/vogal.png'), label: 'Expressão · Vogal O' },
  ], 4, 380, 390, '02-rosto-expressoes.jpg')

  // Prancha 3: Camadas & Repintura
  await makeGrid([
    { url: await loadB64('provas/original.png'), label: 'Roupa original' },
    { url: await loadB64('provas/manequim.png'), label: 'Só manequim' },
    { url: await loadB64('provas/recorte.png'), label: 'Só recorte original' },
    { url: await loadB64('provas/traje.png'), label: 'Só novo traje' },
    { url: await loadB64('provas/roupa.png'), label: 'Repintado ao vivo' },
    { url: await loadB64('provas/gotas.png'), label: 'Gotas (1 em 17)' },
  ], 3, 440, 480, '03-camadas.jpg')

  console.log('OK · offline, repouso, camadas, móvel, PLY (' + n + ' gotas) + 3 pranchas geradas')
} finally {
  await b.close()
}
