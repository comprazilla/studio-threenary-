from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as s:
 b=s.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(offline=True,viewport={'width':1000,'height':830})
 p.on('pageerror',lambda e:print(str(e)[:250],flush=True))
 p.set_content(Path('Nara.html').read_text(),timeout=90000)
 p.evaluate("document.querySelector('footer').remove()")
 for i,d in enumerate([{},dict(torax=15,cintura=55,quadril=5,largura=2),{}]):
  print(p.evaluate("""([i,d])=>{if(i)test.updateDNA(d);test.view(0);let data={};test.group.traverse(o=>{if(o.isSkinnedMesh){let a=o.geometry.attributes.position.array;if(!a.every(Number.isFinite))throw Error(o.name);data[o.name]=Math.round(a.reduce((s,x)=>s+Math.abs(x),0))}if(o.name==='L_UpperArm')data.bone=o.matrixWorld.elements.slice(12,15)});return data}""",[i,d]),flush=True)
  p.screenshot(path=f'/tmp/provaN{i}.png',clip={'x':210,'y':0,'width':580,'height':830})
