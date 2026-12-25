from pathlib import Path
from PIL import Image,ImageDraw
import base64,io
p=Path('Luna-Showroom-Teste.html');s=p.read_text()
def enc(im,quality=86):
 b=io.BytesIO();im.convert('RGB').save(b,format='JPEG',quality=quality);return base64.b64encode(b.getvalue()).decode()
def resized(path):
 im=Image.open(path).convert('RGB');im.thumbnail((850,1350));return enc(im,83)
def panel(title,html):return '<details style="position:relative"><summary style="cursor:pointer">'+title+'</summary><div style="position:fixed;z-index:7;inset:70px 10px 14px;background:#202a37;overflow:auto;text-align:center;padding:12px"><small>Clique no título para voltar ao modelo interativo.</small><br>'+html+'</div></details>'
images=[]
for d in ['front','side','hair']:
 images.append('<img style="max-width:96%;max-height:83vh;height:auto;margin:8px;object-fit:contain" src="data:image/jpeg;base64,'+resized(next(Path(d).glob('*')))+'">')
# same camera, actual rendered modes, not generated or edited pictures
out=Image.new('RGB',(780,555),(32,42,55));draw=ImageDraw.Draw(out)
for i,(name,label) in enumerate([('face','CGI refinado'),('anime-face','Anime 2D')]):
 im=Image.open('proof-showroom/'+name+'.jpg').crop((425,130,825,685));im.thumbnail((390,520));out.paste(im,(i*390+(390-im.width)//2,0));draw.text((i*390+12,530),label,fill='white')
out.save('Luna-CGI-Anime-Comparacao.jpg',quality=92)
compar='<img style="max-width:98%;height:auto" src="data:image/jpeg;base64,'+enc(out)+'">'
s=s.replace('</header>',panel('CGI × Anime',compar)+panel('Folhas originais',''.join(images))+'</header>',1)
# Actual render while WebGL loads (keeps a useful preview on slow devices).
im=Image.open('proof-showroom/body.jpg').crop((440,65,825,735));face=Image.open('proof-showroom/face.jpg').crop((430,135,825,675));face.thumbnail((380,670))
out=Image.new('RGB',(770,670),(32,42,55));out.paste(im,(0,0));out.paste(face,(385+(385-face.width)//2,(670-face.height)//2))
poster='<div id="load-screen" style="position:absolute;inset:0;background:#202a37;display:grid;align-content:center;justify-items:center;z-index:0;pointer-events:none"><img alt="Render real da Luna" style="max-width:96%;max-height:80vh;object-fit:contain" src="data:image/jpeg;base64,'+enc(out)+'"><p id="load-status">Carregando a Luna Showroom…</p></div>'
s=s.replace('<div id="stage"></div>','<div id="stage"></div>'+poster)
s=s.replace('</body>','<script>let elapsed=0;let loader=setInterval(()=>{if(window.ready){document.getElementById("load-screen")?.remove();clearInterval(loader)}else if(++elapsed>300){document.getElementById("load-status").textContent="WebGL2 não iniciou; prévia preservada.";clearInterval(loader)}},100)</script></body>')
s=s.replace('>Cabelo</label>','>Cabelo (estudo)</label>').replace('Pose V','Braços altos')
p.write_text(s)
