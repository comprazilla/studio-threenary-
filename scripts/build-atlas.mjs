import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ATLAS_DIR = path.resolve(ROOT, 'atlas');

const steps = [
  { cwd: path.join(ATLAS_DIR, 'bases'), script: 'build.mjs', label: 'Bases (Corpo, Ateliê, OrFenn, Ametista)' },
  { cwd: path.join(ATLAS_DIR, 'modulos'), script: 'rostos.mjs', label: 'Rostos (2 estilos · 6 cabeças)' },
  { cwd: path.join(ATLAS_DIR, 'nara'), script: 'build.mjs', label: 'Nara' },
  { cwd: path.join(ATLAS_DIR, 'ayla'), script: 'build.mjs', label: 'Ayla · Sentinela do Bosque' },
];

for (const step of steps) {
  if (!fs.existsSync(path.join(step.cwd, step.script))) {
    console.warn(`[build-atlas] Ignorando ${step.label} (${step.script} ausente)`);
    continue;
  }
  console.log(`[build-atlas] Compilando ${step.label}...`);
  execFileSync(process.execPath, [step.script], {
    cwd: step.cwd,
    stdio: 'inherit',
  });
}

console.log('[build-atlas] Todos os módulos do Atlas compilados com sucesso.');
