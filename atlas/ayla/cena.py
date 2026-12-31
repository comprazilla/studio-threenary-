from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as s:
 b=s.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(offline=True,viewport={'width':860,'height':620})
 p.on('pageerror',lambda e:print(str(e)[:170],flush=True))
 p.set_content(Path('Ayla.html').read_text(),timeout=90000)
 p.evaluate("test.view(3)")
 for i,t in enumerate([0,1.92,4.1,5.61]):
  p.evaluate('t=>test.sceneAt(t)',t)
  p.screenshot(path=f'/tmp/cobA{i}.png',clip={'x':245,'y':48,'width':370,'height':352})
  print(i,flush=True)
