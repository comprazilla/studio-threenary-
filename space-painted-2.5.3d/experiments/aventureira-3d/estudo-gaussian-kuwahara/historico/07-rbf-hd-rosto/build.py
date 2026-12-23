from pathlib import Path
import gzip,base64,re
from PIL import Image
import numpy as np
P=Path(__file__).resolve().parent
s=(P.parent/'gaussian-palpebra-fixa/Aventureira-palpebra-olhar-fixo.html').read_text()
a=np.asarray(Image.open(P/'pigment-rbf-hd.png').convert('RGB'),dtype=np.uint8).copy()
height,width=a.shape[:2]
# lossless horizontal differential code stored as 3D pigment samples (not a PNG).
a[:,1:]-=a[:,:-1].copy()
payload=base64.b64encode(gzip.compress(a.tobytes(),9)).decode()
s=s.replace('<script type="module">',f'<script type="text/plain" id="rbfHD">{payload}</script><script type="module">',1)
s=s.replace('s.uniforms.brushAtlas={value:tex};','s.uniforms.brushAtlas=hdUniform;',1)
token='const sharpSkin=new TC'
inject=f'''
const hdData=new Uint8Array(await unzip64(yA('rbfHD').textContent.trim()));yA('rbfHD').remove();
const hdRgba=new Uint8Array({height*width*4});
for(let y=0;y<{height};y++){{let r=0,g=0,b=0;for(let x=0;x<{width};x++){{const i=y*{width}+x;r=(r+hdData[i*3])&255;g=(g+hdData[i*3+1])&255;b=(b+hdData[i*3+2])&255;hdRgba.set([r,g,b,255],i*4)}}}}
const hdTex=new Tg(hdRgba,{width},{height});hdTex.colorSpace='srgb';hdTex.wrapS=1000;hdTex.wrapT=1001;hdTex.minFilter=1006;hdTex.magFilter=1006;hdTex.needsUpdate=true;
const hdUniform={{value:hdTex}};let hdOn=true;
window.setPigmentHD=(on)=>{{hdOn=!!on;hdUniform.value=hdOn?hdTex:tex;yA('pigmentHD').value=hdOn?'hd':'old';mQ()}};
yA('pigmentHD').onchange=()=>window.setPigmentHD(yA('pigmentHD').value==='hd');
'''
assert token in s
s=s.replace(token,inject+'\n'+token,1)
s=s.replace('<button id="paintToggle">Repintura espacial</button>','<button id="paintToggle">Pintura espacial</button><label>Pigmentos<select id="pigmentHD"><option value="hd">RBF HD · captura refinada</option><option value="old">Captura anterior (A/B)</option></select></label>',1)
# Offline compress bundled code to meet attachment size.
m=re.search(r'<script type="module">([\s\S]*?)</script>',s);assert m
z=base64.b64encode(gzip.compress(m.group(1).encode(),6)).decode()
bootstrap='<script type="text/plain" id="modulePack">'+z+'</script><script type="module">const raw=Uint8Array.from(atob(document.getElementById("modulePack").textContent),c=>c.charCodeAt(0));document.getElementById("modulePack").remove();const code=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).text();await import(URL.createObjectURL(new Blob([code],{type:"text/javascript"})));</script>'
s=s[:m.start()]+bootstrap+s[m.end():]
(P/'Aventureira-captura-RBF-HD.html').write_text(s)
print('HTML bytes',len(s.encode()),'RBF payload',len(payload))
