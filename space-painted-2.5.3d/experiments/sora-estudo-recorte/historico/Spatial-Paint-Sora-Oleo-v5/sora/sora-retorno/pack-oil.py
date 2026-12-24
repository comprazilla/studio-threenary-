from pathlib import Path
import gzip,base64,re
D=Path(__file__).parent
s=(D.parent.parent/'Sora-rosto-reconstruido.html').read_text()
s=s.replace('Sora · revisão espacial','Sora · olhos e pintura a óleo').replace('<b>Pintura e camadas</b>','<b>Pintura e camadas</b><p id="oilStyle">Óleo Kuwahara 3D</p><p><button id="oil">Óleo</button><button id="calibrated">Sem óleo</button></p>')
s=re.sub(r'(<script id="asset" type="text/plain">).*?(</script>)',lambda m:m[1]+(D/'Sora-oil-data.json').read_text()+m[2],s,count=1,flags=re.S)
js=base64.b64encode(gzip.compress((D/'viewer-oil.js').read_bytes(),9,mtime=0)).decode()
s=re.sub(r'atob\("[A-Za-z0-9+/=]+"\)',lambda _:f'atob("{js}")',s,count=1)
(D.parent.parent/'Sora-olhos-e-oleo.html').write_text(s)
