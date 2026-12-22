"""Recebe o viewer original enviado pelo usuário, sem executar seu JavaScript."""
from pathlib import Path
from PIL import Image
import base64, re, sys, io
s=Path(sys.argv[1]).read_text()
img=re.findall(r"data:image/(?:png|webp|jpeg);base64,([a-zA-Z0-9/=+]+)",s)
for r in img:
 p=Image.open(io.BytesIO(base64.b64decode(r)))
 if p.size==(1024,1536):
  p.convert('RGB').save('embed-1.png')
  break
else:raise RuntimeError('Pintura original 2D-v2 ausente')
s=s.replace('<title>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; form-action \'none\'; object-src \'none\';"><title>',1)
s=s.replace('Nc(n),Ha=jc(n)', 'Nc(n),window.__faceMeta=Array.from(n.attributes.position.array),Ha=jc(n)',1)
s=s.replace('b0=!0,ce.classList.add("ready")','window.__orbit=[ah,E0,ce,ai],b0=!0,ce.classList.add("ready")',1)
Path('before.html').write_text(s)
Path('script-0.js').write_text(re.findall(r'<script[^>]*>(.*?)</script>',s,re.S)[0])
