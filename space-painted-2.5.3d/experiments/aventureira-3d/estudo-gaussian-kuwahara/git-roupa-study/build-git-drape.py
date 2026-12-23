from pathlib import Path
import json,re,gzip,base64
p=Path(__file__).resolve().parent;s=(p.parent/'rig-aventureira/Aventureira-rig-movimentos.html').read_text()
m=re.search(r'(<script[^>]*id="aventureiraGarments"[^>]*>)([^<]+)(</script>)',s);old=json.loads(m[2])
keep=[o for o in old if o['layer'] not in ['panels','innerSkirt']]
new=json.loads((p/'git-lower-garments.json').read_text());s=s[:m.start(2)]+json.dumps(keep+new,separators=(',',':'))+s[m.end(2):]

m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s);j=gzip.decompress(base64.b64decode(m[1])).decode()
j=j+'\n'+(p/'git-drape-runtime.js').read_text()
s=s[:m.start(1)]+base64.b64encode(gzip.compress(j.encode(),9)).decode()+s[m.end(1):]
out=p/'Aventureira-roupa-git.html';out.write_text(s);print(out,len(s.encode()))
