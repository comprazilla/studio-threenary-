from playwright.sync_api import sync_playwright
import base64,sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport=dict(width=800,height=840))
 t.on('pageerror',lambda e:print(str(e)[:180]))
 t.set_content(open('Rainha.html').read())
 def shot(n,cmd):
  t.evaluate(cmd);t.screenshot(path=n+'.jpg',quality=93)
 shot('frente','vista()')
 shot('lado','vista(-1.57)')
 shot('tres','vista(-.65)')
 shot('inteiro','vista(0,0,1110,546)')
 shot('nuca','vista(3.14,0,1110,546)')
 shot('coroa','vista(0,1.57,740)')
 shot('rosto','document.querySelectorAll("button")[4].click();vista()')
 if len(sys.argv)==1:sys.exit()
 t.evaluate('document.querySelectorAll("button")[4].click()')
 dx,end=t.evaluate('provar()');print('mola',dx,end);assert abs(dx)>0 and abs(end)<.001
 t.evaluate('document.querySelectorAll("button")[6].click()');t.mouse.move(340,330);t.mouse.wheel(0,-170);t.mouse.down(button='right');t.mouse.move(355,345);t.mouse.up(button='right');t.screenshot(path='malha.jpg');t.evaluate('document.querySelectorAll("button")[6].click()')
 size=t.evaluate('exportar()')
 print(size)
 with open('Rainha.glb','wb') as f:
  for start in range(0,size,240000):f.write(base64.b64decode(t.evaluate(f'btoa(Array.from(glb.subarray({start},{start+240000}),v=>String.fromCharCode(v)).join(""))')))
 shot('glb','vista(-.42)')
 shot('argila','let btn=document.querySelectorAll("button");btn[4].click();btn[5].click();vista(-.8)')
 t.evaluate('document.querySelectorAll("button")[7].click()');t.wait_for_timeout(670);t.screenshot(path='giro.jpg')
