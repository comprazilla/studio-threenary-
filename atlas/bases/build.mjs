import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'

const optionalJsonPlugin = {
  name: 'optional-atlas-json',
  setup(b) {
    b.onResolve({ filter: /(acervo|banco)\.json$/ }, (args) => {
      const target = path.resolve(args.resolveDir, args.path)
      if (!fs.existsSync(target)) {
        return { path: target, namespace: 'empty-json' }
      }
      return null
    })
    b.onLoad({ filter: /.*/, namespace: 'empty-json' }, () => ({
      contents: '{}',
      loader: 'json',
    }))
  },
}

const js = (await build({
  entryPoints: ['app.js'],
  bundle: true,
  write: false,
  minify: true,
  plugins: [optionalJsonPlugin],
})).outputFiles[0].text

fs.writeFileSync('Corpo.html', fs.readFileSync('index.in', 'utf8') + '<script>' + js + '</script>')
fs.writeFileSync(
  'Atelie.html',
  fs.readFileSync('index.in', 'utf8')
    .replace('Atlas · Corpo', 'Ateliê · Brasa')
    .replace('03 / CORPO', '04 / ATELIÊ') + '<script>' + js + '</script>'
)
fs.writeFileSync('OrFenn.html', fs.readFileSync('Atelie.html', 'utf8').replace('Ateliê · Brasa', 'Ateliê · OrFenn'))

// Independent proof: the archive meshes are excluded from this bundle.
const standalone = await build({
  entryPoints: ['app.js'],
  bundle: true,
  write: false,
  minify: true,
  plugins: [
    {
      name: 'no-archive',
      setup(b) {
        b.onResolve({ filter: /(acervo|banco)\.json$/ }, (args) => ({
          path: path.resolve(args.resolveDir, args.path),
          namespace: 'empty-json',
        }))
        b.onLoad({ filter: /.*/, namespace: 'empty-json' }, () => ({
          contents: '{}',
          loader: 'json',
        }))
      },
    },
  ],
})
fs.writeFileSync(
  'Ametista.html',
  fs.readFileSync('index.in', 'utf8')
    .replace('Atlas · Corpo', 'Ametista modular')
    .replace('03 / CORPO', '05 / AMETISTA') + '<script>' + standalone.outputFiles[0].text + '</script>'
)
