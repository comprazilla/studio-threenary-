from pathlib import Path
import json
H=Path(__file__).resolve().parent;src=(H.parent/'gaussian-rig-malha/Aventureira-malha-facial-animada.html').read_text()
pack=json.dumps({'face':json.loads((H/'face-corrected.json').read_text()),'body':json.loads((H.parent/'gaussian-repintura/body.json').read_text())},separators=(',',':'))
src=src.replace('<script type="module">','<script type="application/json" id="newPaint">'+pack+'</script><script type="module">',1)
src=src.replace('/*! Bundled license information:',(H/'paint-corrected.js').read_text()+'\n/*! Bundled license information:',1)
src=src.replace('Pintura sólida</button>','Repintura espacial</button>',1).replace('Argila animada</button>','Argila integral</button>',1)
(H/'Aventureira-olhos-proporcionais.html').write_text(src)
print(len(src.encode()))
