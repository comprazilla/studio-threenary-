from pathlib import Path
import gzip,base64,re,sys
p=Path(__file__).resolve().parent;s=(p.parent/'Aventureira-identidade-restaurada.html').read_text()
m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s);j=gzip.decompress(base64.b64decode(m[1])).decode()
for f in sys.argv[1:]:j+='\n'+(p/f).read_text()
j+='\n'+(p/'proof-runtime.js').read_text()
out=p/('after.html' if len(sys.argv)>1 else 'before.html');out.write_text(s[:m.start(1)]+base64.b64encode(gzip.compress(j.encode(),9)).decode()+s[m.end(1):]);print(out,out.stat().st_size)
