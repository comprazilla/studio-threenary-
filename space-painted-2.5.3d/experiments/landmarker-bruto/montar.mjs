import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
const bundle=await build({entryPoints:[fileURLToPath(new URL('luna3d.mjs',import.meta.url))],bundle:true,write:false,minify:true})
import {readFile,writeFile} from 'node:fs/promises'
import {guides,profile} from './loomis.mjs'
const local=name=>new URL(name,import.meta.url)
const image=async name=>'data:image/png;base64,'+(await readFile(local(name))).toString('base64')
await writeFile(local('viewer.html'),`<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Luna · Loomis 3D</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101a23;color:#eef5fa;font:16px system-ui}
main{display:grid;grid-template-columns:minmax(260px,325px) 1fr;gap:24px;max-width:1380px;padding:24px;margin:auto}
aside{align-self:center}small{color:#80dfcf;letter-spacing:.15em}h1{font-size:34px;line-height:1.1;margin:12px 0 24px;font-weight:520}
p{line-height:1.5;color:#b9ccd8;font-size:14px}aside img{width:100%;border-radius:12px;margin-top:18px}figure{margin:0;height:calc(100dvh - 48px);background:#20303f;border-radius:14px;overflow:hidden}
svg{width:100%;height:100%;display:block}svg text{font:600 26px system-ui;fill:#effbff;stroke:#192a39;stroke-width:4;paint-order:stroke}#profile text,#labels text{font-size:8px;stroke-width:2.2}
.ink{stroke:#61efdf}.accent{stroke:#ffbd73}.ruler{stroke:#b5e9ff}
[data-view=body] #profile,figure:not([data-mode=lines]) #profile,[data-view=face] #figure,[data-view=body] #labels,[data-mode=lines] image,[data-mode=paint] #guides{display:none}
[data-mode=overlay] image{opacity:.68}[data-mode=overlay] #guides{filter:drop-shadow(0 0 1px #001323)}
nav{display:flex;gap:6px;margin:10px 0}button{background:#273b49;border:none;border-radius:8px;color:inherit;padding:11px;cursor:pointer;font:inherit;font-size:14px}
button[aria-pressed=true]{background:#8be2d4;color:#122432}
@media(max-width:740px){main{display:flex;flex-direction:column;padding:12px;gap:6px}aside{width:100%}aside img,aside small{display:none}h1{font-size:21px;margin:0}p{font-size:12px;margin:4px 0}button{padding:7px;font-size:13px}figure{height:calc(100dvh - 252px);min-height:330px}}
figure[data-space="3d"].ready svg,figure[data-space="2d"] canvas,figure:not(.ready) canvas{display:none}
canvas{display:block;touch-action:none;cursor:grab}
button:disabled{opacity:.4}nav{flex-wrap:wrap}button{padding:9px}
aside img{width:min(100%,210px);display:block;margin:10px 0}
@media(max-width:740px),(max-height:760px){aside img,aside small{display:none}nav{margin:6px 0}button{padding:7px}p{margin:4px 0}}
@media(max-width:740px){nav{gap:4px}button{padding:7px 6px}p{font-size:11px}aside{min-height:199px}figure{flex-shrink:0}}
</style>
<main><aside>
<small>LUNA / PINTURA ESPACIAL</small><h1>Construção de Loomis</h1>
<nav><button data-space="3d">Estudo 3D</button><button data-space="2d">Prancha 2D</button></nav>
<nav><button data-view="face" aria-pressed="true">Rosto</button><button data-view="body">Corpo inteiro</button></nav>
<nav><button data-mode="lines">Loomis</button><button data-mode="overlay" aria-pressed="true">Sobreposição</button><button data-mode="paint">Pintura</button><button data-mode="dots">Gotas</button></nav>
<nav><button data-angle="0">Frente</button><button data-angle="45">¾</button><button data-angle="90">Perfil</button><button data-angle="180">Costas</button></nav>
<p id="note"></p>
<img src="${await image('pintura.png')}" alt="Máscara original da Luna">
<small>Máscara original</small>
</aside><figure data-view="body" data-mode="paint"><svg viewBox="310 97 396 268" xmlns="http://www.w3.org/2000/svg">
<image width="1024" height="1536" href="${await image('luna-continuacao-2d-v2.png')}"/>
${guides()}${profile()}</svg></figure></main>
<script>${bundle.outputFiles[0].text}</script></html>`)
