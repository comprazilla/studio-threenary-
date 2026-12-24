from pathlib import Path
import gzip,base64,sys
D=Path(__file__).parent
js=(D/'viewer-revisado.js').read_text();b64=base64.b64encode(gzip.compress(js.encode(),9,mtime=0)).decode()
loader='window.__SORA_BYTES__=Number("0000000000");try{const b=Uint8Array.from(atob("'+b64+'"),c=>c.charCodeAt(0));const text=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();const url=URL.createObjectURL(new Blob([text],{type:"text/javascript"}));try{await import(url)}finally{URL.revokeObjectURL(url)}}catch(e){document.getElementById("status").textContent=String(e);console.error(e)}'
s=(D/'template-revisado.html').read_text().replace('__DATA__',(D/'Sora-compact-data.json').read_text()).replace('__JS__',loader);s=s.replace('Number("0000000000")',f'Number("{len(s.encode()):010}")');Path(sys.argv[1]).write_text(s);print('bytes',len(s.encode()))
