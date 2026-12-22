import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFile, writeFile} from 'node:fs/promises'
import {guides, profile} from './loomis.mjs'

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('app3d.mjs', import.meta.url))],
  bundle: true,
  write: false,
  minify: true,
})
const local = name => new URL(name, import.meta.url)
const imgB64 = async rel => 'data:image/png;base64,' + (await readFile(local(rel))).toString('base64')

await writeFile(local('viewer.html'), `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kaito · Pintura Espacial 3D</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101a23;color:#eef5fa;font:16px system-ui}
main{display:grid;grid-template-columns:minmax(260px,325px) 1fr;gap:24px;max-width:1380px;padding:24px;margin:auto}
aside{align-self:center}small{color:#f08a7c;letter-spacing:.15em}h1{font-size:30px;line-height:1.12;margin:10px 0 18px;font-weight:520}
p{line-height:1.5;color:#b9ccd8;font-size:14px}aside img{width:min(100%,210px);display:block;border-radius:12px;margin:12px 0 6px}
figure{margin:0;height:calc(100dvh - 48px);background:#1f3040;border-radius:14px;overflow:hidden}
svg{width:100%;height:100%;display:block}svg text{font:600 26px system-ui;fill:#effbff;stroke:#192a39;stroke-width:4;paint-order:stroke}#profile text,#labels text{font-size:8px;stroke-width:2.2}
.ink{stroke:#61efdf}.accent{stroke:#ffbd73}.ruler{stroke:#b5e9ff}
[data-view=body] #profile,figure:not([data-mode=lines]) #profile,[data-view=face] #figure,[data-view=body] #labels,[data-mode=lines] image,[data-mode=paint] #guides{display:none}
[data-mode=overlay] image{opacity:.68}[data-mode=overlay] #guides{filter:drop-shadow(0 0 1px #001323)}
nav{display:flex;gap:6px;margin:10px 0;flex-wrap:wrap}button{background:#273b49;border:none;border-radius:8px;color:inherit;padding:9px 11px;cursor:pointer;font:inherit;font-size:14px}
button[aria-pressed=true]{background:#e06c62;color:#fff}button:disabled{opacity:.4}
figure[data-space="3d"].ready svg,figure[data-space="2d"] canvas,figure:not(.ready) canvas{display:none}
canvas{display:block;touch-action:none;cursor:grab}
@media(max-width:740px){main{display:flex;flex-direction:column;padding:12px;gap:6px}aside{width:100%}aside img,aside small{display:none}h1{font-size:21px;margin:0}p{font-size:12px;margin:4px 0}button{padding:7px;font-size:13px}figure{height:calc(100dvh - 252px);min-height:330px;flex-shrink:0}}
</style>
<main><aside>
<small>KAITO / PINTURA ESPACIAL</small><h1>Processo Completo 3D</h1>
<nav><button data-space="3d" aria-pressed="true">Estudo 3D</button><button data-space="2d">Prancha 2D</button></nav>
<nav><button data-view="body" aria-pressed="true">Corpo inteiro</button><button data-view="face">Rosto</button></nav>
<nav><button data-mode="paint" aria-pressed="true">Pintura</button><button data-mode="dots">Gotas</button><button data-mode="overlay">Sobreposicao</button><button data-mode="lines">Loomis</button></nav>
<nav><button data-angle="0">Frente</button><button data-angle="45">3/4</button><button data-angle="90">Perfil</button><button data-angle="180">Costas</button></nav>
<p id="note"></p>
<img src="${await imgB64('kaito-2d.png')}" alt="Referencia frontal do Kaito">
<small>Referencia frontal (kaito-2d.png)</small>
</aside><figure data-view="body" data-mode="paint" data-space="3d"><svg viewBox="0 0 1024 1536" xmlns="http://www.w3.org/2000/svg">
<image width="1024" height="1536" href="${await imgB64('kaito-2d.png')}"/>
${guides()}${profile()}</svg></figure></main>
<script>${bundle.outputFiles[0].text}</script></html>`)
console.log('BUILT kaito viewer.html')
