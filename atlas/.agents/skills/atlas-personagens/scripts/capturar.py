"""Capturas locais para visualizadores que expõem o contrato da Eira 03."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageOps
from hashlib import sha256
import argparse,json,shutil
def digest(p):return sha256(p.read_bytes()).hexdigest()
a=argparse.ArgumentParser()
a.add_argument('html',type=Path)
a.add_argument('saida',type=Path)
o=a.parse_args()
out=o.saida
out.mkdir(parents=True,exist_ok=True)
html=o.html.read_bytes()
frames={}
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(offline=True,viewport={'width':1060,'height':820})
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(html.decode(),timeout=120000)
 if not p.evaluate('!!(window.test?.view && test.sceneAt && test.pose && test.draw && test.expression)'):
  raise RuntimeError('Adaptar window.test antes da captura. '+str(errors))
 p.add_style_tag(content='header,aside,footer,#dna{display:none!important}')
 def snap(name,k,act=0,t=0,buttons=(),scene=None):
  p.evaluate("""([k,a,t,ids,s])=>{
    for(const id of ids)document.getElementById(id).click()
    test.expression(0,0);test.pose(a,t);test.view(k)
    if(s!==null)test.sceneAt(s)
    test.draw()
  }""",[k,act,t,buttons,scene])
  f=out/(name+'.png')
  p.screenshot(path=str(f),clip={'x':192,'y':0,'width':676,'height':820})
  if Image.open(f).convert('L').getextrema()[1]-Image.open(f).convert('L').getextrema()[0]<50:raise RuntimeError('Render vazio ou baixo contraste em '+name)
  frames[name]=digest(f)
  print(name,flush=True)
 for i,n in enumerate(['frente','tres-quartos','costas','rosto','traje','mao','botas','perfil']):snap(n,i)
 snap('sem-cabelo',3,buttons=['hair'])
 snap('base',0,buttons=['hair','look'])
 snap('pes',6)
 snap('malha',0,buttons=['mesh'])
 snap('argila',0,buttons=['mesh','clay'])
 snap('aceno',0,2,1.15,['clay','look'])
 snap('passo',0,1,.39)
 for n,t in [('olhar',1.92),('sorriso',4.1),('piscada',5.61),('retorno',8)]:snap(n,3,scene=t)
 b.close()
if errors:raise RuntimeError(errors)
for a,b in [('frente','aceno'),('frente','passo'),('rosto','piscada'),('rosto','sorriso'),('rosto','sem-cabelo'),('base','argila'),('argila','malha')]:
 if frames[a]==frames[b]:raise RuntimeError('Quadros idênticos '+a+' e '+b)
sheet=Image.new('RGB',(1080,352*((len(frames)+3)//4)),'#f8f6f1')
for i,name in enumerate(frames):
 x,y=i%4*270,i//4*352
 with Image.open(out/(name+'.png')) as im:sheet.paste(ImageOps.contain(im,(268,324)),(x,y))
 ImageDraw.Draw(sheet).text((x+10,y+329),name,fill='black')
sheet.save(out/'prancha.jpg',quality=94)
(out/'capturas.json').write_text(json.dumps(dict(html=sha256(html).hexdigest(),frames=frames),indent=2))
