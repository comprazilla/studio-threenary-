from pathlib import Path
import base64,gzip,re
p=Path(__file__).resolve().parent;s=(p/'base.html').read_text()
s=s.replace('<script type="text/plain" id="modulePack">','<script type="application/json" id="rigMotionData">'+(p/'walk-cycle.json').read_text()+'</script><script type="text/plain" id="modulePack">',1)
s=s.replace('<script type="text/plain" id="modulePack">','<script type="application/json" id="rigGarmentBind">'+(p/'garment-bind.json').read_text()+'</script><script type="text/plain" id="modulePack">',1)
m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s)
j=gzip.decompress(base64.b64decode(m[1])).decode()
for name in ['shoulder-runtime.js','rig-runtime.js','garment-skin.js','rig-bones.js']:j+='\n'+(p/name).read_text()
out=p/'Aventureira-rig-movimentos.html';out.write_text(s[:m.start(1)]+base64.b64encode(gzip.compress(j.encode(),9)).decode()+s[m.end(1):]);print(out,out.stat().st_size)
