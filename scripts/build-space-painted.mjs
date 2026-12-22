/**
 * Compiles each Space Painted 2.5.3D viewer into a single self-contained ESM bundle
 * under `public/space-painted/` using the root `node_modules` (`esbuild` + `three`),
 * avoiding duplicate `node_modules`, duplicate binaries, and fragile multi-chunk chains.
 */
import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SP_DIR = path.resolve(ROOT, 'space-painted-2.5.3d');
const OUT_DIR = path.resolve(ROOT, 'public', 'space-painted');
const STUDIES = ['maya-pigment', 'maya-pigment-rig', 'maya-identidade', 'sora-manequim', 'sora-final', 'mechas'];

/** Resolves Vite-style `import shader from './foo.glsl?raw'` inside esbuild bundles. */
const rawQueryPlugin = {
  name: 'raw-query',
  setup(buildApi) {
    buildApi.onResolve({ filter: /\?raw$/ }, (args) => ({
      path: path.resolve(args.resolveDir, args.path.replace(/\?raw$/, '')),
      namespace: 'raw-text',
    }));
    buildApi.onLoad({ filter: /.*/, namespace: 'raw-text' }, async (args) => ({
      contents: await fs.readFile(args.path, 'utf8'),
      loader: 'text',
    }));
  },
};

const TARGETS = [
  ...STUDIES.map((id) => ({
    entry: `experiments/${id}/viewer.js`,
    out: path.resolve(OUT_DIR, 'experiments', id, 'viewer.js'),
  })),
  {
    entry: 'experiments/studio/app.js',
    out: path.resolve(OUT_DIR, 'experiments', 'studio', 'app.js'),
  },
];

await fs.rm(OUT_DIR, { recursive: true, force: true });
await fs.mkdir(OUT_DIR, { recursive: true });

await Promise.all(
  TARGETS.map(({ entry, out }) =>
    build({
      absWorkingDir: SP_DIR,
      entryPoints: [entry],
      outfile: out,
      format: 'esm',
      splitting: false,
      bundle: true,
      minify: true,
      loader: { '.glsl': 'text' },
      plugins: [rawQueryPlugin],
      nodePaths: [path.resolve(ROOT, 'node_modules')],
    })
  )
);

console.log(`Built ${TARGETS.length} self-contained Space Painted 2.5.3D bundles -> public/space-painted/`);
