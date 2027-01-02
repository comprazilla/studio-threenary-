from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':690,'height':720})
 t.on('pageerror',lambda e:print(str(e)[:150]))
 t.set_content(Path('Sol-v1.2.html').read_text())
 t.add_style_tag(content='header,footer{display:none}')
 def gaze():
  l,r,u,d=t.evaluate('estadoOlhar()')
  return l-r,u-d
 for a in [-.46,0,.46]:
  t.evaluate(f'test(0,{a})')
  x,y=gaze()
  print(a,x,y,flush=True)
  assert abs(x)<.001 if a==0 else a*x>.29
  t.screenshot(path=f'foco{a}.jpg',quality=94)
 t.keyboard.press('f')
 t.mouse.move(560,289)
 t.wait_for_function('estadoOlhar()[0]>.35',timeout=45000)
 t.evaluate('document.getElementById("foco").click();test(0,0)')
 assert abs(gaze()[0])<.001
 t.evaluate('document.querySelectorAll("button:not(#foco)")[9].click()')
 t.wait_for_function('Math.abs(estadoOlhar()[0]-estadoOlhar()[1])>.35',timeout=45000)
 print('Movimento',gaze(),flush=True)
