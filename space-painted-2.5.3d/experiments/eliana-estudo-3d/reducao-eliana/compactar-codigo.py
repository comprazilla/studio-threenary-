"""Losslessly compress the bundled viewer module; asset still independently readable.
Viewer is self-contained and uses the already-required DecompressionStream gzip API."""
from pathlib import Path
import re,sys,gzip,base64,hashlib
s=Path(sys.argv[1]).read_text();m=re.search(r'<script type="module">(.*?)</script>',s,re.S);assert m
js=m[1];j=re.sub(r'metricFileBytes=Number\("\d{10}"\)',r'metricFileBytes=window.__ELIANA_BYTES__||0',js,count=1);assert j!=js
compressed=base64.b64encode(gzip.compress(j.encode(),9,mtime=0)).decode()
assert gzip.decompress(base64.b64decode(compressed)).decode()==j
loader='''<script type="module">window.__ELIANA_BYTES__=Number("0000000000");try{const b=Uint8Array.from(atob("'''+compressed+'''"),c=>c.charCodeAt(0));const text=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();const url=URL.createObjectURL(new Blob([text],{type:"text/javascript"}));try{await import(url)}finally{URL.revokeObjectURL(url)}}catch(e){document.getElementById("status").textContent="Não foi possível iniciar o visor: "+String(e);console.error(e)}</script>'''
out=s[:m.start()]+loader+s[m.end():];n=len(out.encode());out=out.replace('Number("0000000000")',f'Number("{n:010d}")');assert len(out.encode())==n
Path(sys.argv[2]).write_text(out);print('module before',len(js.encode()),'packed',len(compressed),'HTML',n)
