from pathlib import Path
import re,json
H=Path(__file__).resolve().parent
s=(H.parent/'gaussian-kuwahara-pele-corrigida/Aventureira-Kuwahara-pele-corrigida.html').read_text()
f=json.loads((H/'face.json').read_text())
s=re.sub(r'(<script type="text/plain" id="rbfHD">)[^<]+',lambda m:m.group(1)+f['data'],s,count=1)
s=re.sub(r'(<script type="application/json" id="bodyHDField">)[^<]+',lambda m:m.group(1)+(H/'field.json').read_text(),s,count=1)
s=s.replace('Óleo · Kuwahara</option>','Óleo · pele harmonizada</option>')
(H/'Aventureira-Kuwahara-rosto-corrigido.html').write_text(s)
print('HTML',len(s.encode()))
