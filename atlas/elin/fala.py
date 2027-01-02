from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,os,shutil
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':760,'height':830})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_content(Path('Elin.html').read_text())
 t.add_style_tag(content='header,footer{display:none}')
 t.add_style_tag(content='header,footer{display:none}')
 t.on("console",lambda m:print(m.text[:100]) if m.type=='error' else None)
 for i,(a,modo,hair,v) in enumerate([(0,0,1,'A'),(-1.57,1,0,'A'),(0,0,0,'O'),(-1.57,0,0,'Repouso'),(0,0,1,'I'),(.64,1,0,'U'),(0,0,1,'Repouso')]):
  t.evaluate(f'test({a},{modo},{hair});letCtl=document.querySelector("select");letCtl.value="{v}";letCtl.onchange()')
  t.screenshot(path=f'voz{i}.jpg',quality=93)
 t.evaluate("document.querySelectorAll('button')[8].click()")
 t.wait_for_function("document.querySelector('header div').textContent==='' ",timeout=10000)
 t.evaluate('test(.48,1,false);articular(.9,0,0);document.querySelectorAll("button")[6].click()')
 t.wait_for_function('Math.abs(inspecao()[2])>.2')
 t.screenshot(path='giro.jpg')
 if len(sys.argv)>1:
  t.evaluate('document.querySelectorAll("button")[6].click();test(0);window.verificar=true;exportar()')
  print(t.evaluate('''()=>{reabrir();const m=copia.scene.getObjectByName("Rosto");const a=new (copia.animations[0].tracks[0].constructor)("t",[0,1],[0,1]);return [m.morphTargetDictionary,copia.animations[0].tracks[0].name,blob.length]}'''))
  t.evaluate('copia.scene.getObjectByName("Rosto").morphTargetInfluences[0]=1; test(-.53)')
  t.screenshot(path='fala-glb.jpg')
  assert t.evaluate('copia.animations[0].tracks[0].values.length===3*copia.animations[0].tracks[0].times.length')
  assert t.evaluate('Object.keys(copia.scene.getObjectByName("Rosto").morphTargetDictionary).join()==="jawOpen,mouthPucker,mouthStretch" && copia.animations[0].name==="Saudacao"')
  assert not errors,errors
  if sys.argv[1]=='check': sys.exit(0)
  import base64
  with open('Elin-fala.glb','wb') as f:
   for i in range(0,t.evaluate('blob.length'),480000):
    f.write(base64.b64decode(t.evaluate(f'btoa(Array.from(blob.subarray({i},{i+480000}),n=>String.fromCharCode(n)).join(""))')))
