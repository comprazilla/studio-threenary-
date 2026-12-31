from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as s:
 b=s.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(offline=True,viewport={'width':1060,'height':820},accept_downloads=True)
 p.on('pageerror',lambda e:print(str(e)[:180],flush=True))
 p.set_content(Path('Ayla.html').read_text(),timeout=90000)
 p.evaluate("document.querySelector('footer').style.display='none'")
 with p.expect_download(timeout=120000) as ev:p.click('#save')
 ev.value.save_as('Ayla.glb')
 p.evaluate("document.querySelector('aside').style.display='none';document.querySelector('header').style.display='none';test.view(3)")
 def grab(name):
  p.screenshot(path='/tmp/'+name+'.png',clip={'x':192,'y':0,'width':676,'height':820})
 grab('cA')
 p.mouse.move(520,450);p.mouse.down(button='right');p.mouse.move(584,450);p.mouse.up(button='right')
 grab('panA')
 p.evaluate("test.view(0);test.updateDNA({cintura:30,largura:-14});test.draw()")
 grab('dnaA')
 p.evaluate("test.updateDNA({});test.view(7)")
 p.mouse.move(530,440);p.mouse.down();p.mouse.move(795,440);p.mouse.up()
 grab('perfA')
 p.evaluate("""()=>{for(let i=0;i<45;i++)test.pose(1,i/28,1/28);test.draw()
 test.group.traverse(o=>{if(o.isMesh && !o.geometry.attributes.position.array.every(Number.isFinite))throw Error(o.name)})}""")
 print('ok',flush=True)
