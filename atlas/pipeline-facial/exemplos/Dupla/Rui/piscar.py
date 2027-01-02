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
 t.evaluate('document.querySelectorAll("button")[11].click();test(0,1.13)')
 for i,v in enumerate([.5,1]):
  shot(f'piscar{i}',f'poseFacial("blink_L",{v});poseFacial("blink_R",{v})')
