from pathlib import Path
import re,gzip,base64,json
H=Path(__file__).resolve().parent
s=(H.parent/'gaussian-captura-rbf-hd/Aventureira-captura-RBF-HD.html').read_text()
m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s);assert m
js=gzip.decompress(base64.b64decode(m.group(1))).decode()
# Append after old implementation (all animation and face data untouched).
js=js.replace('/*! Bundled license information:',(H/'runtime.js').read_text()+'\n/*! Bundled license information:',1)
js=js.replace('var v0=new Se({antialias:!1','var v0=new Se({antialias:!0',1)
packed=base64.b64encode(gzip.compress(js.encode(),6)).decode()
s=s[:m.start(1)]+packed+s[m.end(1):]
s=s.replace('<script type="text/plain" id="modulePack">','<script type="application/json" id="neckJoinData">'+(H/'neck-join.json').read_text()+'</script><script type="text/plain" id="modulePack">',1)
s=s.replace('<script type="text/plain" id="modulePack">','<script type="application/json" id="bodyHDField">'+(H/'field.json').read_text()+'</script><script type="text/plain" id="modulePack">',1)
s=s.replace('<label>Pigmentos<select id="pigmentHD">','<label>Corpo<select id="bodyHDMode"><option value="hd">RBF contínuo · sem grade</option><option value="old">Corpo anterior (A/B)</option></select></label><label>Rosto<select id="pigmentHD">')
(H/'Aventureira-RBF-sem-linhas.html').write_text(s)
print('HTML bytes',len(s.encode()))
