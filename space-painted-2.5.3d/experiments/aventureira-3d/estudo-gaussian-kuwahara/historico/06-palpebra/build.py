from pathlib import Path
import json
H=Path(__file__).resolve().parent;src=(H.parent/'gaussian-rig-malha/Aventureira-malha-facial-animada.html').read_text()
pack=json.dumps({'face':json.loads((H.parent/'gaussian-olhos-correcao/face-corrected.json').read_text()),'body':json.loads((H.parent/'gaussian-repintura/body.json').read_text())},separators=(',',':'))
src=src.replace('<script type="module">','<script type="application/json" id="newPaint">'+pack+'</script><script type="module">',1)
src=src.replace('/*! Bundled license information:',(H/'paint-lids.js').read_text()+'\n/*! Bundled license information:',1)
src=src.replace('Pintura sólida</button>','Repintura espacial</button>',1).replace('Argila animada</button>','Argila integral</button>',1)
src=src.replace('<label>Olhar<input id="lookEye"', '<label>Olhar<select id="gazeMode"><option value="camera">Acompanha câmera</option><option value="fixed">Alvo fixo</option><option value="manual">Manual</option></select></label><button id="fixTarget">Fixar alvo atual</button><label>Girar cabeça<input id="headTurn" type="range" min="-35" max="35" value="0"></label><label>Olhar manual<input id="lookEye"',1)
assert 'id="gazeMode"' in src
(H/'Aventureira-palpebra-olhar-fixo.html').write_text(src)
print(len(src.encode()))
