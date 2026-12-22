import {depositar} from './depositar.mjs'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const js=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.mjs'],bundle:true,minify:true,write:false})
const img=async file=>'data:image/png;base64,'+(await readFile(file+'.png')).toString('base64')
await writeFile('estudo-anterior.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Landmarker • Sora, Luna e Ana</title>
<style>
body{background:#101b23;color:#deeeee;font:16px system-ui;margin:auto;max-width:1320px;padding:2vw}
h1,h2{font-weight:550;letter-spacing:-.03em}h1{margin:0 0 12px;font-size:26px}
nav{display:flex;gap:6px;flex-wrap:wrap}button,a{font:inherit;border:none;padding:8px 13px;border-radius:7px;background:#263947;color:white;cursor:pointer;text-decoration:none}
button[aria-pressed=true],button:hover,a:hover{background:#84e6d8;color:#122936}
main{height:68vh;background:radial-gradient(#354b5c,#172531);margin-top:16px;border-radius:16px;overflow:hidden}
p{color:#b4cbd5}img{display:block;width:100%}#wire{margin-right:auto}
section{display:grid;grid-template-columns:minmax(0,1fr) 282px;gap:15px;margin-top:14px}
main{height:clamp(555px,73vh,970px);margin:0}
aside{background:#1a2934;padding:19px;border-radius:16px}
aside h2{font-size:19px;margin:0 0 15px}label{display:block;font-size:14px;margin:12px 0}
output{float:right;color:#8adfd4;font-variant-numeric:tabular-nums}
input{display:block;width:100%;accent-color:#7cdbcb;margin:6px 0}
aside p{font-size:13px;line-height:1.4}button,a{font-size:14px}
@media(max-width:760px){section{grid-template-columns:1fr}main{height:57vh}#ranges{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}}
</style>
<h1>Pintura espacial · Proporções</h1>
<nav><button data-face="Sora">Sora</button><button data-face="Luna">Luna</button><button data-face="Ana">Ana</button>
<button id="drops" aria-pressed="false">Ver gotas</button><button id="hair" aria-pressed="true">Cabelo</button><button id="paint">Ver bruto</button><button id="wire" aria-pressed="false">Wireframe</button>
<button data-angle="0">Frente</button><button data-angle="45">¾</button><button data-angle="90">Perfil</button><button data-angle="180">Costas</button><a href="#comparar">Capturas ↓</a></nav>
<section><main>Carregando os pigmentos da Sora…</main>
<aside><h2>Enquadramento</h2><nav><button data-view="body">Corpo</button><button data-view="head">Cabeça</button><button data-view="mask">Máscara</button></nav>
<p>Sora Índigo · Base original. Luna e Ana usam a cabeça adaptada.</p>
<div id="ranges"></div><button id="reset">Restaurar proporções</button></aside></section>
<p>Arraste para girar e use a roda para aproximar. <span id="count"></span></p>
<h2 id="comparar">Malha girada e referência lateral</h2><img alt="Comparação das três malhas" src="${await img('prancha')}">
<h2>Olhos e boca</h2><img alt="Bordas em ciano e centros das íris em rosa" src="${await img('bordas')}">
<script type="application/json" id="deposits">${JSON.stringify(await depositar())}</script><script>${js.outputFiles[0].text}</script></html>`)
