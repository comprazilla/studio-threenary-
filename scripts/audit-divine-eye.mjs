import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * DIVINE EYE — Automated 4-Tier Visual Fidelity Auditor (docs/17)
 *
 * Adapted from `img2threejs` Stage 4 Review for Female Base Studio (Space Painted 3D):
 *  - Tier 1: Macro Silhouette IoU & Aspect Ratio alignment (feet-grounded normalized bbox)
 *  - Tier 2: Per-Zone Perceptual CIE Lab Delta-E76 (Hair, Face/Skin, White Tank, Denim Shorts, Legs)
 *  - Tier 3: Microscope Focus Verification (Rosto & Maos HUD focus coverage)
 *  - Tier 4: Critical-Feature AND Gate (no global score can hide a broken critical zone)
 *
 * Usage:
 *   npm run audit:fidelity
 *   node scripts/audit-divine-eye.mjs --strict
 *   node scripts/audit-divine-eye.mjs --url=http://localhost:3000/?tab=showroom
 */

const args = process.argv.slice(2);
const getArg = (prefix, fallback) => {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
};

const TARGET_URL = getArg('--url=', 'http://localhost:3000/?tab=showroom');
const REF_PATH = getArg(
  '--ref=',
  '/assets/aistudio/media-generation-a-mesma-personagem-da-primeira-0-38689201-6f4e-4801-bc7d-d2e1aef933ce_8853b60e.webp'
);
const STRICT_MODE = args.includes('--strict');

async function loadPlaywright() {
  const candidates = [
    'playwright',
    'playwright-core',
    '/usr/local/share/bun-global/node_modules/playwright/index.mjs',
    '/usr/local/share/bun-global/node_modules/playwright-core/index.mjs',
  ];
  for (const mod of candidates) {
    try {
      if (mod.startsWith('/')) {
        if (!fs.existsSync(mod)) continue;
        return await import(pathToFileURL(mod).href);
      }
      return await import(mod);
    } catch {
      // try next candidate
    }
  }
  throw new Error('Playwright nao encontrado no ambiente. Instale playwright ou verifique playwright-cli.');
}

async function captureMainCanvasPng(page) {
  const handle = await page.evaluateHandle(() => {
    const list = Array.from(document.querySelectorAll('canvas'));
    let best = null;
    let bestArea = 0;
    for (const c of list) {
      const r = c.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = c;
      }
    }
    return best;
  });
  const el = handle.asElement();
  if (!el) throw new Error('Nenhum <canvas> 3D encontrado na pagina.');
  const buf = await el.screenshot({ animations: 'disabled', timeout: 25000 });
  await handle.dispose();
  return buf.toString('base64');
}

function fmtRgb(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function pad(str, len) {
  return String(str).padEnd(len, ' ');
}

async function runAudit() {
  const pw = await loadPlaywright();
  const chromium = pw.chromium ?? pw.default?.chromium;
  if (!chromium) throw new Error('Objeto chromium indisponivel no modulo Playwright.');

  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait for main canvas to appear and character loading overlay ("Preparando ...") to clear
    await page.waitForSelector('canvas', { timeout: 20000 });
    await page
      .waitForFunction(
        () => !document.body.innerText.includes('Preparando '),
        undefined,
        { timeout: 25000 }
      )
      .catch(() => {});

    // Give WebGL a clean couple of frames to settle in idle pose
    await page.waitForTimeout(1100);

    // Tier 1 + Tier 2 capture (Full body idle)
    const fullBodyB64 = await captureMainCanvasPng(page);

    // Tier 3: Microscope focus check on Rosto & Maos
    const microscope = { face: null, hands: null };

    const faceBtn = page.locator('button[aria-label="Rosto"]').first();
    if ((await faceBtn.count()) > 0) {
      await faceBtn.click({ timeout: 5000 });
      await page.waitForTimeout(900);
      microscope.face = await captureMainCanvasPng(page);
    }

    const handsBtn = page.locator('button[aria-label="Mãos"]').first();
    if ((await handsBtn.count()) > 0) {
      await handsBtn.click({ timeout: 5000 });
      await page.waitForTimeout(900);
      microscope.hands = await captureMainCanvasPng(page);
    }

    // Run zero-dependency pixel & CIE Lab Delta-E76 analysis in-browser via 2D Canvas
    const analysis = await page.evaluate(
      async ({ renderB64, refUrl, faceB64, handsB64 }) => {
        const loadImg = (src) =>
          new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${src.slice(0, 80)}`));
            img.src = src;
          });

        const toPixels = (img, maxW = 512) => {
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          return { w, h, data: ctx.getImageData(0, 0, w, h).data };
        };

        const median = (arr) => {
          if (!arr.length) return 0;
          const sorted = arr.slice().sort((a, b) => a - b);
          return sorted[Math.floor(sorted.length / 2)];
        };

        const buildMaskAndBbox = (
          imgData,
          tol = 24,
          cropX0 = 0.08,
          cropX1 = 0.92,
          cropY0 = 0.04,
          cropY1 = 0.96,
          isStudioVignette = false
        ) => {
          const { w, h, data } = imgData;
          const xStart = Math.floor(w * cropX0);
          const xEnd = Math.ceil(w * cropX1);
          const yStart = Math.floor(h * cropY0);
          const yEnd = Math.ceil(h * cropY1);

          // Estimate per-row backdrop from left/right outer strips (immune to vertical & radial studio vignettes)
          const rowBgR = new Float32Array(h);
          const rowBgG = new Float32Array(h);
          const rowBgB = new Float32Array(h);
          const stripW = Math.max(6, Math.floor(w * 0.045));
          const leftStripX = Math.max(2, xStart - Math.floor(w * 0.02));
          const rightStripX = Math.min(w - stripW - 2, xEnd - stripW);

          for (let y = 0; y < h; y++) {
            const rs = [], gs = [], bs = [];
            for (let dx = 0; dx < stripW; dx += 2) {
              const pL = (y * w + Math.min(w - 1, leftStripX + dx)) * 4;
              const pR = (y * w + Math.min(w - 1, rightStripX + dx)) * 4;
              rs.push(data[pL], data[pR]);
              gs.push(data[pL + 1], data[pR + 1]);
              bs.push(data[pL + 2], data[pR + 2]);
            }
            rowBgR[y] = median(rs);
            rowBgG[y] = median(gs);
            rowBgB[y] = median(bs);
          }

          // For dark radial studio spotlights, also estimate center spotlight brightness boost vs outer strips
          // (spotlight is cool-neutral slate where B >= R and low chroma; warm hair/skin & bright cloth stand out cleanly)
          const mask = new Uint8Array(w * h);
          let minX = w, minY = h, maxX = -1, maxY = -1, fgCount = 0;

          for (let y = yStart; y < yEnd; y++) {
            const br = rowBgR[y], bg = rowBgG[y], bb = rowBgB[y];
            const bgLuma = 0.299 * br + 0.587 * bg + 0.114 * bb;
            for (let x = xStart; x < xEnd; x++) {
              const i = y * w + x;
              const p = i * 4;
              const r = data[p], g = data[p + 1], b = data[p + 2];
              const dr = r - br;
              const dg = g - bg;
              const db = b - bb;
              const dist = Math.sqrt(dr * dr + dg * dg + db * db);

              let isFg = dist > tol;
              if (isFg && isStudioVignette) {
                // Reject smooth monochrome radial vignette halo (cool slate B >= R - 2, low chroma, mild lift above border)
                const luma = 0.299 * r + 0.587 * g + 0.114 * b;
                const chroma = Math.max(r, g, b) - Math.min(r, g, b);
                const isCoolSlateHalo = b >= r - 2 && chroma <= 24 && luma < bgLuma + 42 && r < 96 && g < 92 && b < 112;
                if (isCoolSlateHalo) isFg = false;
              }

              if (isFg) {
                mask[i] = 1;
                fgCount++;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          const valid = fgCount > 120 && maxX > minX && maxY > minY;
          return {
            mask,
            fgCount,
            coverage: fgCount / Math.max(1, (xEnd - xStart) * (yEnd - yStart)),
            bbox: valid ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null,
          };
        };

        const rgbToLab = (r, g, b) => {
          const lin = (c) => {
            const v = c / 255;
            return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          };
          const rl = lin(r), gl = lin(g), bl = lin(b);
          const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
          const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
          const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;
          const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
          const fx = f(x), fy = f(y), fz = f(z);
          return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
        };

        const deltaE76 = (a, b) => {
          const l1 = rgbToLab(a[0], a[1], a[2]);
          const l2 = rgbToLab(b[0], b[1], b[2]);
          return Math.hypot(l1[0] - l2[0], l1[1] - l2[1], l1[2] - l2[2]);
        };

        const sampleZoneMedian = (imgData, mask, bbox, z) => {
          const { w, data } = imgData;
          const x0 = Math.max(0, Math.floor(bbox.x + bbox.w * z.x0));
          const x1 = Math.min(w - 1, Math.ceil(bbox.x + bbox.w * z.x1));
          const y0 = Math.max(0, Math.floor(bbox.y + bbox.h * z.y0));
          const y1 = Math.min(imgData.h - 1, Math.ceil(bbox.y + bbox.h * z.y1));
          const rs = [], gs = [], bs = [];
          for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
              const i = y * w + x;
              if (!mask[i]) continue;
              const p = i * 4;
              const r = data[p], g = data[p + 1], b = data[p + 2];
              // Optional zone filter to skip dark ink outlines when sampling skin/white tank
              if (z.filter === 'skin' && !(r > b + 12 && r > 115)) continue;
              if (z.filter === 'lightCloth' && !((r + g + b) / 3 >= 175 && Math.max(r, g, b) - Math.min(r, g, b) <= 36)) continue;
              if (z.filter === 'denim' && !(b >= r - 8 && (r + g + b) / 3 < 215)) continue;
              rs.push(r);
              gs.push(g);
              bs.push(b);
            }
          }
          if (rs.length < 10) {
            // Fallback to unfiltered foreground pixels in zone
            for (let y = y0; y <= y1; y++) {
              for (let x = x0; x <= x1; x++) {
                const i = y * w + x;
                if (!mask[i]) continue;
                const p = i * 4;
                rs.push(data[p]);
                gs.push(data[p + 1]);
                bs.push(data[p + 2]);
              }
            }
          }
          return {
            samples: rs.length,
            rgb: [Math.round(median(rs)), Math.round(median(gs)), Math.round(median(bs))],
          };
        };

        const computeNormalizedIoU = (imgA, maskA, boxA, imgB, maskB, boxB) => {
          const NW = 96;
          const NH = 160;
          const sampleNorm = (img, mask, box) => {
            const out = new Uint8Array(NW * NH);
            for (let ny = 0; ny < NH; ny++) {
              const sy = Math.min(img.h - 1, Math.floor(box.y + (ny / NH) * box.h));
              for (let nx = 0; nx < NW; nx++) {
                const sx = Math.min(img.w - 1, Math.floor(box.x + (nx / NW) * box.w));
                out[ny * NW + nx] = mask[sy * img.w + sx];
              }
            }
            return out;
          };
          const a = sampleNorm(imgA, maskA, boxA);
          const b = sampleNorm(imgB, maskB, boxB);
          let inter = 0, union = 0;
          for (let i = 0; i < NW * NH; i++) {
            if (a[i] && b[i]) inter++;
            if (a[i] || b[i]) union++;
          }
          return union > 0 ? inter / union : 0;
        };

        const [renderImg, refImg] = await Promise.all([
          loadImg(`data:image/png;base64,${renderB64}`),
          loadImg(refUrl),
        ]);

        const renderPx = toPixels(renderImg, 540);
        const refPx = toPixels(refImg, 540);

        // Exclude left/right HUD overlays on the live canvas (x: 24%..82%); full clean crop on reference sheet
        const renderSeg = buildMaskAndBbox(renderPx, 24, 0.24, 0.82, 0.06, 0.94, true);
        const refSeg = buildMaskAndBbox(refPx, 22, 0.04, 0.96, 0.02, 0.98, false);

        if (!renderSeg.bbox || !refSeg.bbox) {
          return { error: 'Falha ao segmentar silhueta no render ou na referencia.' };
        }

        const silhouetteIoU = computeNormalizedIoU(
          renderPx,
          renderSeg.mask,
          renderSeg.bbox,
          refPx,
          refSeg.mask,
          refSeg.bbox
        );
        const renderAspect = renderSeg.bbox.w / renderSeg.bbox.h;
        const refAspect = refSeg.bbox.w / refSeg.bbox.h;
        const aspectRatioDiff = Math.abs(renderAspect - refAspect) / Math.max(0.01, refAspect);

        const ZONES = [
          { id: 'Cabelo (Coroa)', x0: 0.34, x1: 0.66, y0: 0.01, y1: 0.06, filter: null, maxDe: 24 },
          { id: 'Rosto / Pele', x0: 0.40, x1: 0.60, y0: 0.07, y1: 0.14, filter: 'skin', maxDe: 18 },
          { id: 'Regata Branca', x0: 0.36, x1: 0.64, y0: 0.19, y1: 0.32, filter: 'lightCloth', maxDe: 18 },
          { id: 'Shorts Jeans', x0: 0.34, x1: 0.66, y0: 0.39, y1: 0.50, filter: 'denim', maxDe: 24 },
          { id: 'Pernas / Pele', x0: 0.30, x1: 0.70, y0: 0.58, y1: 0.82, filter: 'skin', maxDe: 18 },
        ];

        const zones = ZONES.map((z) => {
          const rSample = sampleZoneMedian(renderPx, renderSeg.mask, renderSeg.bbox, z);
          const fSample = sampleZoneMedian(refPx, refSeg.mask, refSeg.bbox, z);
          const de = deltaE76(rSample.rgb, fSample.rgb);
          return {
            id: z.id,
            renderRgb: rSample.rgb,
            refRgb: fSample.rgb,
            samples: rSample.samples,
            deltaE: Number(de.toFixed(1)),
            maxDe: z.maxDe,
            status: de <= z.maxDe * 0.7 ? 'PASS' : de <= z.maxDe ? 'WARN' : 'FAIL',
          };
        });

        const measureMicroscope = async (b64) => {
          if (!b64) return null;
          const img = await loadImg(`data:image/png;base64,${b64}`);
          const px = toPixels(img, 420);
          const seg = buildMaskAndBbox(px, 24, 0.22, 0.82, 0.08, 0.92, true);
          return {
            coveragePct: Number((seg.coverage * 100).toFixed(1)),
            ok: seg.coverage >= 0.08,
          };
        };

        const faceMicro = await measureMicroscope(faceB64);
        const handsMicro = await measureMicroscope(handsB64);

        return {
          silhouetteIoU: Number(silhouetteIoU.toFixed(3)),
          renderAspect: Number(renderAspect.toFixed(3)),
          refAspect: Number(refAspect.toFixed(3)),
          aspectRatioDiffPct: Number((aspectRatioDiff * 100).toFixed(1)),
          zones,
          microscope: { face: faceMicro, hands: handsMicro },
        };
      },
      {
        renderB64: fullBodyB64,
        refUrl: REF_PATH,
        faceB64: microscope.face,
        handsB64: microscope.hands,
      }
    );

    if (analysis.error) {
      throw new Error(analysis.error);
    }

    // Print crisp 4-tier Divine Eye fidelity report
    console.log('\n======================================================================');
    console.log('  DIVINE EYE — AUDITORIA VISUAL DE FIDELIDADE 3D (docs/17)');
    console.log('======================================================================');
    console.log(`  Alvo:       ${TARGET_URL}`);
    console.log(`  Referencia: ${path.basename(REF_PATH)}`);
    console.log(`  Erros JS:   ${consoleErrors.length + pageErrors.length}`);
    console.log('----------------------------------------------------------------------');
    console.log(
      `  [Tier 1] Silhueta Macro IoU: ${(analysis.silhouetteIoU * 100).toFixed(1)}%  |  Aspecto: ${analysis.renderAspect} vs Ref ${analysis.refAspect} (desvio ${analysis.aspectRatioDiffPct}%)`
    );
    console.log('----------------------------------------------------------------------');
    console.log('  [Tier 2] Fidelidade Cromatica por Zona Critica (CIE Lab Delta-E76):');
    console.log(`  ${pad('Zona', 18)} ${pad('Render', 18)} ${pad('Referencia', 18)} ${pad('dE76', 8)} Gate`);
    for (const z of analysis.zones) {
      console.log(
        `  ${pad(z.id, 18)} ${pad(fmtRgb(z.renderRgb), 18)} ${pad(fmtRgb(z.refRgb), 18)} ${pad(z.deltaE, 8)} ${z.status} (<= ${z.maxDe})`
      );
    }
    console.log('----------------------------------------------------------------------');
    const faceStr = analysis.microscope.face
      ? `${analysis.microscope.face.coveragePct}% (${analysis.microscope.face.ok ? 'PASS' : 'FAIL'})`
      : 'N/A';
    const handsStr = analysis.microscope.hands
      ? `${analysis.microscope.hands.coveragePct}% (${analysis.microscope.hands.ok ? 'PASS' : 'FAIL'})`
      : 'N/A';
    console.log(`  [Tier 3] Microscopio Close-up -> Rosto: ${faceStr}  |  Maos: ${handsStr}`);
    console.log('----------------------------------------------------------------------');

    const failedZones = analysis.zones.filter((z) => z.status === 'FAIL');
    const warnZones = analysis.zones.filter((z) => z.status === 'WARN');
    const silFail = analysis.silhouetteIoU < 0.62;
    const microFail =
      (analysis.microscope.face && !analysis.microscope.face.ok) ||
      (analysis.microscope.hands && !analysis.microscope.hands.ok);
    const runtimeFail = consoleErrors.length + pageErrors.length > 0;

    const gateFailed = failedZones.length > 0 || silFail || microFail || runtimeFail;

    if (!gateFailed && warnZones.length === 0) {
      console.log('  [Tier 4] GATE AND: [DIVINE EYE PASS] Todas as zonas criticas aprovadas!');
    } else if (!gateFailed) {
      console.log(
        `  [Tier 4] GATE AND: [DIVINE EYE PASS WITH WARNINGS] Ajustar suavemente: ${warnZones.map((z) => z.id).join(', ')}`
      );
    } else {
      console.log('  [Tier 4] GATE AND: [DIVINE EYE FAIL] Regressao detectada:');
      if (runtimeFail) console.log(`    - Erros de console/runtime: ${[...consoleErrors, ...pageErrors].join(' | ')}`);
      if (silFail) console.log(`    - Silhueta macro IoU abaixo de 62% (${(analysis.silhouetteIoU * 100).toFixed(1)}%)`);
      for (const z of failedZones) {
        console.log(
          `    - Zona "${z.id}": Delta-E76 = ${z.deltaE} (limite ${z.maxDe}). Usar delightSampleRgb() / compensacao de sheen na paleta.`
        );
      }
      if (microFail) console.log('    - Enquadramento de microscopio (Rosto/Maos) sem cobertura suficiente.');
    }
    console.log('======================================================================\n');

    if (STRICT_MODE && gateFailed) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

runAudit().catch((err) => {
  console.error(`\n[DIVINE EYE ERRO] ${err.message}\n`);
  process.exit(1);
});
