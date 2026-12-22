// Teste automatizado offline do MasculinoPipeline.html (0 requisições externas, 0 erros, retorno exato ao neutro, mobile)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '/usr/local/share/bun-global/node_modules/playwright-core/index.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(dir, 'MasculinoPipeline.html');
const rawDir = path.join(dir, 'provas', 'raw');
fs.mkdirSync(rawDir, { recursive: true });

if (!fs.existsSync(htmlPath)) {
  throw new Error('MasculinoPipeline.html não encontrado. Rode: node gerar.mjs');
}

const chromeBin = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({
  executablePath: chromeBin,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
});

const requests = [];
const errors = [];

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, offline: true });
  const page = await context.newPage();
  page.on('request', req => requests.push(req.resourceType()));
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`file://${htmlPath}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 25000 });
  const canvas = page.locator('canvas');

  const snap = async (filename, opts) => {
    await page.evaluate(o => window.qaView({ hud: false, ...o }), opts);
    await page.waitForTimeout(80);
    const buf = await canvas.screenshot();
    fs.writeFileSync(path.join(rawDir, filename), buf);
    return buf;
  };

  // --- ETAPA 3: VOLUME / ARGILA (base neutra sem roupa/cabelo) ---
  await snap('vol_frente.png', { s: 1, f: 'corpo', a: 0, surf: 'clay', outfit: false, hair: false });
  await snap('vol_perfil_sem_bracos.png', { s: 1, f: 'corpo', a: 90, surf: 'clay', outfit: false, hair: false, noArms: true });
  await snap('vol_34.png', { s: 1, f: 'corpo', a: 45, surf: 'clay', outfit: false, hair: false });
  await snap('vol_costas.png', { s: 1, f: 'corpo', a: 180, surf: 'clay', outfit: false, hair: false });

  // --- ETAPA 4: ROSTO (base careca + cabelo + argila + expressões + retorno exato ao neutro) ---
  await snap('rosto_frente_base.png', { s: 1, f: 'face', a: 0, surf: 'paint', outfit: false, hair: false });
  await snap('rosto_34_base.png', { s: 1, f: 'face', a: 45, surf: 'paint', outfit: false, hair: false });
  await snap('rosto_perfil_base.png', { s: 1, f: 'face', a: 90, surf: 'paint', outfit: false, hair: false });
  await snap('rosto_clay_perfil.png', { s: 1, f: 'face', a: 90, surf: 'clay', outfit: false, hair: false });
  const faceNeutral1 = await snap('rosto_frente_cabelo.png', { s: 2, f: 'face', a: 0, surf: 'paint', outfit: true, hair: true });
  await snap('rosto_perfil_cabelo.png', { s: 2, f: 'face', a: 90, surf: 'paint', outfit: true, hair: true });
  await snap('rosto_piscar.png', { s: 2, f: 'face', a: 0, surf: 'paint', outfit: true, hair: true, pose: { blinkL: 1, blinkR: 1 } });
  await snap('rosto_falar.png', { s: 2, f: 'face', a: 0, surf: 'paint', outfit: true, hair: true, pose: { mouthOpen: 0.85 } });
  await snap('rosto_sorrir.png', { s: 2, f: 'face', a: 0, surf: 'paint', outfit: true, hair: true, pose: { smile: 0.92 } });
  await snap('rosto_olhar.png', { s: 2, f: 'face', a: 0, surf: 'paint', outfit: true, hair: true, pose: { lookX: 0.90 } });

  // Testa botão Neutro / reset determinístico (comparação byte a byte no canvas!)
  await page.click('#resetBtn');
  await page.waitForTimeout(80);
  const faceNeutral2 = await canvas.screenshot();
  if (!faceNeutral1.equals(faceNeutral2)) {
    throw new Error('Falha no retorno exato ao neutro facial após expressões');
  }

  // --- ETAPA 5: EXTREMOS (Mãos e Pés isolados, 2 lados) ---
  await snap('mao_palma.png', { s: 1, f: 'maos', a: 0, surf: 'paint', outfit: false, hair: false });
  await snap('mao_polegar.png', { s: 1, f: 'maos', a: 45, surf: 'paint', outfit: false, hair: false });
  await snap('mao_dorso.png', { s: 1, f: 'maos', a: 180, surf: 'paint', outfit: false, hair: false });
  await snap('mao_outra.png', { s: 1, f: 'maos', a: 0, surf: 'paint', outfit: false, hair: false, other: true });
  await snap('pe_frente.png', { s: 1, f: 'pes', a: 0, surf: 'paint', outfit: false, hair: false });
  await snap('pe_34.png', { s: 1, f: 'pes', a: 45, surf: 'paint', outfit: false, hair: false });
  await snap('pe_perfil.png', { s: 1, f: 'pes', a: 90, surf: 'paint', outfit: false, hair: false });
  await snap('pe_outro.png', { s: 1, f: 'pes', a: 45, surf: 'paint', outfit: false, hair: false, other: true });

  // --- ETAPA 6: PINTURA (Visual Completo 360°) ---
  const bodyNeutral1 = await snap('pint_frente.png', { s: 2, f: 'corpo', a: 0, surf: 'paint', outfit: true, hair: true });
  await snap('pint_34.png', { s: 2, f: 'corpo', a: 45, surf: 'paint', outfit: true, hair: true });
  await snap('pint_perfil.png', { s: 2, f: 'corpo', a: 90, surf: 'paint', outfit: true, hair: true });
  await snap('pint_costas.png', { s: 2, f: 'corpo', a: 180, surf: 'paint', outfit: true, hair: true });
  await snap('pint_gotas.png', { s: 2, f: 'corpo', a: 45, surf: 'dots', outfit: true, hair: true });

  // --- ETAPA 7: CAMADAS INDEPENDENTES ---
  await snap('cam_base.png', { s: 1, f: 'corpo', a: 0, surf: 'paint', outfit: false, hair: false });
  await snap('cam_folha1.png', { s: 1, f: 'corpo', a: 0, surf: 'paint', outfit: true, hair: false });
  await snap('cam_folha2_sem_cabelo.png', { s: 2, f: 'corpo', a: 0, surf: 'paint', outfit: true, hair: false });
  await snap('cam_folha2_completo.png', { s: 2, f: 'corpo', a: 0, surf: 'paint', outfit: true, hair: true });

  // --- ETAPA 8: MOVIMENTO & EXPRESSÕES ---
  await snap('mov_repouso.png', { s: 2, f: 'corpo', a: 25, act: 'repouso', t: 0 });
  await snap('mov_andar.png', { s: 2, f: 'corpo', a: 35, act: 'andar', t: 0.45 });
  await snap('mov_falar.png', { s: 2, f: 'face', a: 0, act: 'falar', t: 0.24 });
  await snap('mov_bracos.png', { s: 2, f: 'corpo', a: 0, act: 'bracos', t: 1.45 });
  await snap('mov_dedos.png', { s: 2, f: 'maos', a: 35, act: 'repouso', t: 0, outfit: false, pose: { fingerCurl: 0.88 } });
  await snap('mov_sorrir.png', { s: 2, f: 'face', a: 0, act: 'repouso', t: 0, pose: { smile: 0.92 } });

  // Verifica retorno exato do corpo ao repouso após andar/bracos
  await page.evaluate(() => window.qaView({ hud: false, s: 2, f: 'corpo', a: 0, act: 'repouso', t: 0, surf: 'paint', outfit: true, hair: true }));
  await page.waitForTimeout(80);
  const bodyNeutral2 = await canvas.screenshot();
  if (!bodyNeutral1.equals(bodyNeutral2)) {
    throw new Error('Falha no retorno exato do corpo ao repouso após animação');
  }

  // --- VERIFICAÇÃO MOBILE (390 x 844, zero overflow horizontal) ---
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, offline: true });
  const mobPage = await mobCtx.newPage();
  mobPage.on('pageerror', err => errors.push(`mobile: ${err.message}`));
  await mobPage.goto(`file://${htmlPath}`, { waitUntil: 'load' });
  await mobPage.waitForFunction(() => window.ready === true, null, { timeout: 25000 });
  const overflow = await mobPage.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  await mobCtx.close();

  if (overflow.scrollW > overflow.innerW) {
    throw new Error(`Overflow horizontal no mobile: scrollWidth=${overflow.scrollW} > innerWidth=${overflow.innerW}`);
  }
  if (requests.length !== 1 || requests[0] !== 'document') {
    throw new Error(`Requisições inesperadas em modo offline: ${JSON.stringify(requests)}`);
  }
  if (errors.length > 0) {
    throw new Error(`Erros de página encontrados: ${errors.join(' | ')}`);
  }

  console.log(`OK · offline (${requests.join(',')}) · 0 erros · retorno exato neutro/repouso · mobile ${overflow.scrollW}/${overflow.innerW}px`);
} finally {
  await browser.close();
}
