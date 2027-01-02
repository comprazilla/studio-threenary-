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
        // Use the expression-enabled variants only in Ayla, with the shared Atlas data.
        const versions = [
          'bases/body.js',
          'bases/brasa.js',
          'bases/partes/conjunto.js',
          'bases/partes/portrait.js',
          'modulos/heads.js',
          'modulos/portrait.js',
        ]
        b.onResolve({ filter: /cobre[.]js$/ }, () => ({ path: path.resolve('runtime/bases/cobre.js') }))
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
        b.onLoad({ filter: /[.]js$/ }, (args) => {
          const file = path.relative('..', args.path).split(path.sep).join('/')
          if (versions.includes(file)) {
            return { contents: fs.readFileSync('runtime/' + file, 'utf8'), loader: 'js', resolveDir: path.dirname(args.path) }
          }
        })
      },
    },
  ],
})
fs.writeFileSync('Ayla.html', fs.readFileSync('index.in', 'utf8') + '<script>' + r.outputFiles[0].text + '</script></html>')
fs.writeFileSync('dependencias.json', JSON.stringify(Object.keys(r.metafile.inputs).filter((p) => !p.includes('node_modules')), null, 2))
