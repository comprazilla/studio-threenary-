import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'

const r = await build({
  entryPoints: ['view.js'],
  bundle: true,
  minify: true,
  write: false,
  metafile: true,
  plugins: [
    {
      name: 'atlas-modular',
      setup(b) {
        b.onResolve({ filter: /(acervo|externa|brasa|banco)\.json$/ }, (args) => {
          const target = path.resolve(args.resolveDir, args.path)
          if (target.includes('/bases/') || target.endsWith('banco.json')) {
            return { path: target, namespace: 'empty-json' }
          }
          return null
        })
        b.onLoad({ filter: /.*/, namespace: 'empty-json' }, () => ({
          contents: '{}',
          loader: 'json',
        }))
      },
    },
  ],
})
fs.writeFileSync('Nara.html', fs.readFileSync('index.in', 'utf8') + '<script>' + r.outputFiles[0].text + '</script></html>')
fs.writeFileSync('dependencias.json', JSON.stringify(Object.keys(r.metafile.inputs).filter((p) => !p.includes('node_modules')), null, 2))
