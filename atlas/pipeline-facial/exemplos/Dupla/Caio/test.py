from playwright.sync_api import sync_playwright
from pathlib import Path
import json,math
n=json.load(open('DNA.json'))['nome']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':680,'height':750})
 t.on('pageerror',lambda e:print(str(e)[:150],flush=True))
 t.set_content(Path(n+'.html').read_text())
 t.add_style_tag(content='header,footer{display:none}')
 def shot(label,expr):
  t.evaluate(expr)
  t.screenshot(path=label+'.jpg',quality=94)
  print(label,flush=True)
 for a,m,l in [(0,0,'frente'),(1.5708,0,'perfil'),(-.72,0,'angulo'),(0,1,'argila'),(1.5708,1,'lateral'),(3.14,0,'nuca'),(0,3,'malha')]:
  shot(l,f'test({m},{a})')
 shot('topo',"test(0,0);document.getElementById('topo').click()")
 shot('base','test(0,0);document.querySelectorAll("button")[11].click()')
 t.evaluate('document.querySelectorAll("button")[11].click()')
 t.mouse.move(115,210);t.mouse.move(527,267)
 t.wait_for_function('balanco().some(a=>Math.abs(a[0])>.05)',timeout=30000)
 t.wait_for_function('balanco().every(a=>a.every(x=>x===0))',timeout=95000)
 shot('sorriso','poseFacial("Sorriso",.7);poseFacial("Olhar",.65)')
 t.evaluate('test(1,-.67);document.querySelectorAll("button")[9].click()')
 t.wait_for_timeout(620);t.screenshot(path='giro.jpg')
 t.evaluate('document.querySelectorAll("button")[9].click();test(0,0)')
 with t.expect_download(timeout=90000) as d:t.evaluate('document.querySelectorAll("button")[10].click()')
 d.value.save_as(n+'.glb')
 shot('reaberto','restore()')
