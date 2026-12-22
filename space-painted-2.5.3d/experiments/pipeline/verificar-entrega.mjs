/**
 * Gatekeeper executável da Skill 19 (`docs/19_SKILL_EXTREMOS_E_CAPTURA_PICTORICA.md`):
 *   1. Executa anti-burla na raiz e em `space-painted-2.5.3d`;
 *   2. Regenera todas as auditorias e o HTML binário 3D (quando os scripts existirem);
 *   3. Confere que o HTML final tem ZERO PNG/JPEG/`data:image`/`<img>` embutidos;
 *   4. Valida a presença e tamanho das provas obrigatórias e lista os PNGs que
 *      DEVEM ser abertos e inspecionados visualmente antes da entrega.
 *
 * Uso:
 *   npm run verify:character -- aventureira-3d
 *   node space-painted-2.5.3d/experiments/pipeline/verificar-entrega.mjs <id> [--no-regen]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT_SP = path.resolve(HERE, '../..');
const ROOT_APP = path.resolve(ROOT_SP, '..');

const args = process.argv.slice(2);
const noRegen = args.includes('--no-regen');
const charId = args.find(a => !a.startsWith('--')) || 'aventureira-3d';
const expDir = path.join(ROOT_SP, 'experiments', charId);
const provasDir = path.join(expDir, 'provas');

if (!fs.existsSync(expDir)) {
  console.error(`[ERRO] Pasta do personagem não encontrada: ${expDir}`);
  process.exit(1);
}

function runNode(scriptPath, cwd = ROOT_APP) {
  console.log(`\n> node ${path.relative(ROOT_APP, scriptPath)}`);
  execFileSync('node', [scriptPath], { cwd, stdio: 'inherit' });
}

// 1. Anti-burla inicial (raiz + space-painted-2.5.3d)
console.log(`\n=== GATE DE ENTREGA: ${charId} ===`);
runNode(path.join(ROOT_APP, 'scripts/verify-no-burla.mjs'), ROOT_APP);
runNode(path.join(ROOT_SP, 'scripts/verify-no-burla.mjs'), ROOT_SP);

// 2. Regeneração opcional das provas + build binário 3D (ordem oficial da Skill 19)
const stageScripts = [
  'audit_full.mjs',
  'provar_extremos_modos.mjs',
  'comparar_modos.mjs',
  'gerar.mjs',
  'provar_movimento.mjs',
];
if (!noRegen) {
  for (const name of stageScripts) {
    const p = path.join(expDir, name);
    if (fs.existsSync(p)) {
      runNode(p, ROOT_APP);
    } else {
      console.log(`  [AVISO] Script opcional ausente: ${name}`);
    }
  }
}

// 3. Anti-burla final após geração
runNode(path.join(ROOT_SP, 'scripts/verify-no-burla.mjs'), ROOT_SP);

// 4. Auditoria de HTML binário (ZERO PNG/JPEG/data:image/<img> embutidos)
const htmlFiles = fs.readdirSync(expDir).filter(f => f.endsWith('.html'));
let errors = 0;
if (htmlFiles.length === 0) {
  console.warn('[AVISO] Nenhum HTML autônomo encontrado em', expDir);
} else {
  for (const file of htmlFiles) {
    const full = path.join(expDir, file);
    const stat = fs.statSync(full);
    const content = fs.readFileSync(full, 'utf8');
    const hasDataImg = /data:image\//i.test(content);
    const hasImgTag = /<img\b/i.test(content);
    const mb = (stat.size / (1024 * 1024)).toFixed(2);
    if (hasDataImg || hasImgTag) {
      console.error(`[FALHA HTML] ${file} contém imagem embutida (data:image=${hasDataImg}, <img>=${hasImgTag})`);
      errors++;
    } else {
      console.log(`[HTML OK] ${file} (${mb} MB, 0 data:image, 0 <img>)`);
    }

    const pubMirror = path.join(ROOT_APP, 'public/assets', charId, file);
    if (fs.existsSync(pubMirror)) {
      const pubSize = fs.statSync(pubMirror).size;
      if (pubSize !== stat.size) {
        console.error(`[FALHA ESPELHO] ${pubMirror} diverge em tamanho (${pubSize} vs ${stat.size})`);
        errors++;
      } else {
        console.log(`[ESPELHO OK] public/assets/${charId}/${file} (${mb} MB)`);
      }
    }
  }
}

// 5. Conferência das folhas de prova obrigatórias
const requiredProofs = [
  '05-extremos-modos.png',
  '05-extremos.png',
  '09-comparacao-modos.png',
  '08-movimento.png',
];
console.log('\n=== CHECKLIST DE PROVAS VISUAIS OBRIGATÓRIAS ===');
const inspectList = [];
for (const proof of requiredProofs) {
  const full = path.join(provasDir, proof);
  if (!fs.existsSync(full)) {
    console.error(`[FALHA PROVA] Ausente: ${proof}`);
    errors++;
    continue;
  }
  const kb = (fs.statSync(full).size / 1024).toFixed(1);
  if (fs.statSync(full).size < 1024) {
    console.error(`[FALHA PROVA] Arquivo suspeito/vazio: ${proof} (${kb} KB)`);
    errors++;
    continue;
  }
  console.log(`[PROVA OK] ${proof} (${kb} KB) -> INSPECIONAR VISUALMENTE!`);
  inspectList.push(path.relative(ROOT_APP, full));
}

if (errors > 0) {
  console.error(`\n[GATE REPROVADO] ${errors} falha(s) detectada(s). Corrija antes de entregar.`);
  process.exit(1);
}

console.log('\n[GATE TÉCNICO APROVADO] Agora abra e confira visualmente antes de responder ao usuário:');
for (const rel of inspectList) {
  console.log(`  - /${rel}`);
}
