from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as s:
 b=s.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(offline=True,viewport={'width':1300,'height':1050},accept_downloads=True)
 p.on('pageerror',lambda e:print(str(e)[:180],flush=True))
 p.set_content(Path('Nara.html').read_text(),timeout=90000)
 p.evaluate("document.querySelector('footer').style.display='none'")
 print(p.evaluate("""()=>{
 const peaks={}
 for(let i=0;i<64;i++){
 test.pose(1,i/30,1/30)
 test.group.traverse(o=>{const m=o.userData.movimentoMM;if(m){const a=o.geometry.attributes.position.array;if(!a.every(Number.isFinite))throw Error(o.name);peaks[o.name]=Math.max(peaks[o.name]||0,m.barra,m.busto)}})
 }
 return peaks
 }"""),flush=True)
 for k in [8,12,4,9]:
  if k==11:p.evaluate('test.expression(1,0)')
  p.evaluate('k=>{test.pose(k==9?2:k==10?1:0,k>=9?1.15:0);test.view(k==12?9:k==9?0:k);test.draw()}',k)
  p.screenshot(path=f'/tmp/arm{k}.png',clip={'x':240,'y':0,'width':820,'height':1050})
  print(k,flush=True)
 if len(sys.argv)>1:
  p.evaluate('test.expression(0,0)')
  with p.expect_download(timeout=90000) as ev:p.click('#save')
  ev.value.save_as('Nara.glb')
