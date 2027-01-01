from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('shutil').which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':850,'height':900})
 errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_content(Path('Sol-v1.1.html').read_text())
 t.add_style_tag(content='header,footer{display:none}')
 for name,m,a in [('FrontalArgila',1,0),('Posterior',0,2.75),('Outro',0,.85),('Frente',0,0),('Tres',0,-.68),('Perfil',0,1.570796),('Argila',1,-.75),('Planos',2,-1.57),('Malha',3,0),('Nuca',1,2.65)]:
  t.evaluate(f'test({m},{a})');t.screenshot(path=name+'.png')
 t.evaluate("document.querySelectorAll('button')[11].click();test(0,0)");t.screenshot(path="ComCabelo.png");t.evaluate("document.querySelectorAll('button')[11].click()")
 t.evaluate('document.querySelectorAll("button")[9].click()');t.evaluate('test(1,-.65)');t.wait_for_timeout(680);t.screenshot(path='Giro.png');t.evaluate('document.querySelectorAll("button")[9].click()')

 if t.evaluate('typeof poseFacial==="function"'):
  for name,pose in [('Meio',{'blink_L':.5,'blink_R':.5}),('Piscar',{'blink_L':1,'blink_R':1}),('Olhar',{'Olhar':.85,'Altura':.3}),('Expressao',{'Sorriso':.8,'Sobrancelhas':.6})]:
   t.evaluate('test(0,0)')
   t.evaluate('(p)=>Object.entries(p).forEach(([k,v])=>{if(k in window.controles)poseFacial(k,v)})',pose)
   t.screenshot(path=name+'.png')
   t.evaluate('window.neutro()')
 t.evaluate("document.querySelectorAll('button')[11].click();test(0,1.57)");t.screenshot(path='Corte.png')
 with t.expect_download(timeout=45000) as d:t.evaluate('document.querySelectorAll("button")[10].click()')
 d.value.save_as("Sol-v1.1-Cabelo.glb");t.evaluate("document.querySelectorAll('button')[11].click()")
 with t.expect_download(timeout=45000) as d:t.evaluate('document.querySelectorAll("button")[10].click()')
 d.value.save_as('Sol-v1.1.glb');t.evaluate('restore()');t.screenshot(path='Reaberto.png')
 assert not errors,errors
