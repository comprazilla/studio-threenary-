// Montador de pranchas rotuladas (Canvas 2D via Chromium headless) para provas de cada etapa e painel final 5x4
// Aceita argumento opcional de alvo (etapa3 | etapa4 | etapa5 | etapa6 | etapa7 | etapa8 | finais | all)
// para nunca sobrescrever provas já registradas em pipeline.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '/usr/local/share/bun-global/node_modules/playwright-core/index.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const provasDir = path.join(dir, 'provas');
const rawDir = path.join(provasDir, 'raw');
const targetArg = process.argv[2] || 'all';

const BOARDS = {
  etapa3: {
    file: '03-argila.png',
    format: 'png',
    cols: 2,
    cellW: 480,
    cellH: 520,
    title: 'ETAPA 3 · VOLUME / ARGILA (BASE NEUTRA)',
    items: [
      ['vol_frente.png', 'Frente (Argila)'],
      ['vol_perfil_sem_bracos.png', 'Perfil sem braços (Argila)'],
      ['vol_34.png', '3/4 (Argila)'],
      ['vol_costas.png', 'Costas (Argila)'],
    ],
  },
  etapa4: {
    file: '04-rosto.jpg',
    format: 'jpeg',
    cols: 3,
    cellW: 420,
    cellH: 420,
    title: 'ETAPA 4 · ROSTO & IDENTIDADE (BASE + CABELO + EXPRESSÕES)',
    items: [
      ['rosto_frente_base.png', 'Frente (Base Careca)'],
      ['rosto_perfil_base.png', 'Perfil (Base Careca)'],
      ['rosto_clay_perfil.png', 'Perfil Relevo (Argila)'],
      ['rosto_frente_cabelo.png', 'Frente (Com Cabelo)'],
      ['rosto_piscar.png', 'Piscar (Pálpebra 3D)'],
      ['rosto_falar.png', 'Falar (Cavidade Oral 3D)'],
    ],
  },
  etapa5: {
    file: '05-extremos.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 360,
    cellH: 360,
    title: 'ETAPA 5 · EXTREMOS (MÃOS E PÉS ISOLADOS, 2 LADOS)',
    items: [
      ['mao_palma.png', 'Mão Dir. — Palma (0°)'],
      ['mao_polegar.png', 'Mão Dir. — Polegar (45°)'],
      ['mao_dorso.png', 'Mão Dir. — Dorso/Unhas (180°)'],
      ['mao_outra.png', 'Mão Esq. — Trocar Lado'],
      ['pe_frente.png', 'Pé Dir. — 5 Dedos (0°)'],
      ['pe_34.png', 'Pé Dir. — 3/4 + Unhas (45°)'],
      ['pe_perfil.png', 'Pé Dir. — Arco & Calcanhar (90°)'],
      ['pe_outro.png', 'Pé Esq. — Trocar Lado'],
    ],
  },
  etapa6: {
    file: '06-pintura.jpg',
    format: 'jpeg',
    cols: 2,
    cellW: 480,
    cellH: 520,
    title: 'ETAPA 6 · PINTURA PROCEDURAL 360° (ZERO PNG)',
    items: [
      ['pint_frente.png', 'Frente (0°)'],
      ['pint_34.png', '3/4 (45°)'],
      ['pint_perfil.png', 'Perfil (90°)'],
      ['pint_costas.png', 'Costas (180°)'],
    ],
  },
  etapa7: {
    file: '07-camadas.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 360,
    cellH: 480,
    title: 'ETAPA 7 · CAMADAS INDEPENDENTES (ROUPA & CABELO)',
    items: [
      ['cam_base.png', 'Base Nua Isolada'],
      ['cam_folha1.png', 'Folha 1 (Regata + Bermuda + Chinelo)'],
      ['cam_folha2_sem_cabelo.png', 'Folha 2 (Blazer sem Cabelo)'],
      ['cam_folha2_completo.png', 'Folha 2 (Visual Completo)'],
    ],
  },
  etapa8: {
    file: '08-movimento.jpg',
    format: 'jpeg',
    cols: 3,
    cellW: 420,
    cellH: 440,
    title: 'ETAPA 8 · RIG UNIVERSAL & EXPRESSÕES',
    items: [
      ['mov_repouso.png', 'Repouso Neutro'],
      ['mov_andar.png', 'Andar (Ciclo LBS)'],
      ['mov_bracos.png', 'Braços Erguidos'],
      ['mov_falar.png', 'Falar (Boca 3D)'],
      ['mov_sorrir.png', 'Sorrir'],
      ['mov_dedos.png', 'Flexão dos 5 Dedos'],
    ],
  },
  vistas: {
    file: 'vistas.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 380,
    cellH: 500,
    title: 'VISTAS 360° · MASCULINO PIPELINE',
    items: [
      ['pint_frente.png', 'Frente (0°)'],
      ['pint_34.png', '3/4 (45°)'],
      ['pint_perfil.png', 'Perfil (90°)'],
      ['pint_costas.png', 'Costas (180°)'],
    ],
  },
  detalhes: {
    file: 'detalhes.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 360,
    cellH: 360,
    title: 'DETALHES · ROSTO, MÃOS & PÉS',
    items: [
      ['rosto_frente_cabelo.png', 'Rosto Frente'],
      ['rosto_perfil_cabelo.png', 'Rosto Perfil'],
      ['mao_palma.png', 'Mão Palma'],
      ['mao_dorso.png', 'Mão Dorso/Unhas'],
      ['pe_frente.png', 'Pé 5 Dedos'],
      ['pe_perfil.png', 'Pé Perfil/Arco'],
      ['vol_perfil_sem_bracos.png', 'Relevo Perfil s/ Braços'],
      ['pint_gotas.png', 'Gotas 3D Puras'],
    ],
  },
  expressoes: {
    file: 'expressoes.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 360,
    cellH: 360,
    title: 'EXPRESSÕES & RIG · RETORNO EXATO AO NEUTRO',
    items: [
      ['rosto_frente_cabelo.png', 'Neutro'],
      ['rosto_sorrir.png', 'Sorrir'],
      ['rosto_falar.png', 'Falar'],
      ['rosto_piscar.png', 'Piscar'],
      ['rosto_olhar.png', 'Olhar Lateral'],
      ['mov_andar.png', 'Andar'],
      ['mov_bracos.png', 'Braços'],
      ['mov_dedos.png', 'Flexão Dedos'],
    ],
  },
  camadas: {
    file: 'camadas.jpg',
    format: 'jpeg',
    cols: 4,
    cellW: 360,
    cellH: 480,
    title: 'CAMADAS · BASE, FOLHA 1 E FOLHA 2',
    items: [
      ['cam_base.png', 'Base Nua'],
      ['cam_folha1.png', 'Folha 1'],
      ['cam_folha2_sem_cabelo.png', 'Folha 2 s/ Cabelo'],
      ['cam_folha2_completo.png', 'Folha 2 Completo'],
    ],
  },
  painel: {
    file: 'painel.jpg',
    format: 'jpeg',
    cols: 5,
    cellW: 320,
    cellH: 340,
    title: 'PAINEL FINAL 5x4 · MASCULINO PIPELINE (9 ETAPAS OFICIAIS)',
    items: [
      ['pint_frente.png', 'Frente'],
      ['pint_34.png', '3/4'],
      ['pint_perfil.png', 'Perfil'],
      ['pint_costas.png', 'Costas'],
      ['vol_perfil_sem_bracos.png', 'Argila Perfil'],
      ['rosto_frente_base.png', 'Rosto Base'],
      ['rosto_frente_cabelo.png', 'Rosto Cabelo'],
      ['rosto_perfil_cabelo.png', 'Rosto Perfil'],
      ['rosto_piscar.png', 'Piscar'],
      ['rosto_falar.png', 'Falar'],
      ['mao_palma.png', 'Mão Palma'],
      ['mao_dorso.png', 'Mão Dorso'],
      ['pe_frente.png', 'Pé 5 Dedos'],
      ['pe_perfil.png', 'Pé Perfil'],
      ['pint_gotas.png', 'Gotas 3D'],
      ['cam_base.png', 'Base Nua'],
      ['cam_folha1.png', 'Folha 1'],
      ['mov_andar.png', 'Andar'],
      ['mov_bracos.png', 'Braços'],
      ['mov_dedos.png', 'Dedos Flex'],
    ],
  },
};

const groups = targetArg === 'all'
  ? Object.keys(BOARDS)
  : targetArg === 'finais'
    ? ['vistas', 'detalhes', 'expressoes', 'camadas', 'painel']
    : [targetArg];

const chromeBin = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: chromeBin, headless: true, args: ['--no-sandbox'] });

try {
  const page = await browser.newPage();

  for (const key of groups) {
    const spec = BOARDS[key];
    if (!spec) throw new Error(`Prancha desconhecida: ${key}`);

    const imgs = spec.items.map(([fname, label]) => {
      const full = path.join(rawDir, fname);
      if (!fs.existsSync(full)) throw new Error(`Falta captura bruta: ${full}`);
      return {
        label,
        dataUrl: 'data:image/png;base64,' + fs.readFileSync(full).toString('base64'),
      };
    });

    const dataUrl = await page.evaluate(async ({ spec, imgs }) => {
      const pad = 12;
      const headerH = 40;
      const labelH = 26;
      const rows = Math.ceil(imgs.length / spec.cols);
      const W = spec.cols * spec.cellW + (spec.cols + 1) * pad;
      const H = headerH + rows * (spec.cellH + labelH) + (rows + 1) * pad;

      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#141720';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f48c6a';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(spec.title, pad, 26);

      const load = src => new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = src;
      });

      for (let idx = 0; idx < imgs.length; idx++) {
        const col = idx % spec.cols;
        const row = Math.floor(idx / spec.cols);
        const x = pad + col * (spec.cellW + pad);
        const y = headerH + pad + row * (spec.cellH + labelH + pad);

        ctx.fillStyle = '#1e222c';
        ctx.fillRect(x, y, spec.cellW, spec.cellH);
        const im = await load(imgs[idx].dataUrl);
        const scale = Math.min(spec.cellW / im.width, spec.cellH / im.height);
        const dw = im.width * scale;
        const dh = im.height * scale;
        ctx.drawImage(im, x + (spec.cellW - dw) * 0.5, y + (spec.cellH - dh) * 0.5, dw, dh);

        ctx.strokeStyle = '#303748';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, spec.cellW, spec.cellH);

        ctx.fillStyle = '#202532';
        ctx.fillRect(x, y + spec.cellH, spec.cellW, labelH);
        ctx.fillStyle = '#eef2f7';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillText(imgs[idx].label, x + 8, y + spec.cellH + 17);
      }

      return spec.format === 'png'
        ? c.toDataURL('image/png')
        : c.toDataURL('image/jpeg', 0.90);
    }, { spec, imgs });

    const outBuf = Buffer.from(dataUrl.split(',')[1], 'base64');
    const outPath = path.join(provasDir, spec.file);
    fs.writeFileSync(outPath, outBuf);
    console.log(`Prancha gerada: provas/${spec.file} (${outBuf.length.toLocaleString('pt-BR')} bytes)`);
  }
} finally {
  await browser.close();
}
