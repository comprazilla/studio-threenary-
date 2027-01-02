import numpy as np,json,struct,io,sys
from PIL import Image
import trimesh
from pathlib import Path
buf=Path(sys.argv[1] if len(sys.argv)>1 else 'Rainha.glb').read_bytes()
n=struct.unpack_from('<I',buf,12)[0]
d=json.loads(buf[20:20+n]);data=memoryview(buf)[28+n:]
def block(i):
 v=d['bufferViews'][i];a=v.get('byteOffset',0)
 return data[a:a+v['byteLength']]
def read(i):
 a=d['accessors'][i]
 return np.frombuffer(block(a['bufferView']),dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],offset=a.get('byteOffset',0)).reshape(a['count'],-1)
def part(name):
 node=next(v for v in d['nodes'] if v.get('name')==name)
 return d['meshes'][node['mesh']]['primitives'][0]
p=part('Rainha');a=p['attributes']
V=read(a['POSITION']);F=read(p['indices']).reshape(-1,3)
m=trimesh.Trimesh(V,F,process=False)
x,y,z=V.T;y=490-y
checks={}
def test(key,val):
 checks[key]=bool(val)
 if not val:print('REVER',key)
test('Pele contínua, orelhas e pescoço',m.is_volume and m.body_count==1 and m.euler_number==2)
test('Pesos normalizados',np.allclose(read(a['WEIGHTS_0']).sum(1),1))
def depth(u,v):return float(z[np.argmin((x-u)**2+(y-v)**2+1e6*(z<100))])
for s in [-1,1]:
 test('Ponta da orelha '+str(s),np.min(np.hypot(x-s*437,y-422))<10)
 test('Órbita sem esfera '+str(s),depth(s*104,531)<(depth(s*54,551)+depth(s*154,523))*.5)
 test('Asa nasal '+str(s),depth(s*34,651)>depth(s*50,652)+8 and depth(s*34,652)>depth(s*22,664))
test('Ponta nasal',315<depth(0,643)<331)
mat=d['materials'][p['material']]['pbrMetallicRoughness']
tex=d['textures'][mat['baseColorTexture']['index']]
im=Image.open(io.BytesIO(block(d['images'][tex['source']]['bufferView']))).convert('RGB')
def color(x,y):return np.array(im.getpixel((round((512+x)*1.5),1535-round(y*1.5))))
for s in [-1,1]:
 test('Íris '+str(s),color(s*104,546)[1]>color(s*104,546)[0]+20)
 test('Arco da sobrancelha '+str(s),all(min(color(s*u,j)[1] for j in range(v-7,v+7))<125 for u,v in [(56,482),(111,462),(148,460)]))
 test('Delineado '+str(s),min(color(s*120,j)[1] for j in range(500,514))<55)
 test('Arco do batom '+str(s),color(s*17,710)[1]<color(0,706)[1]-20 and color(s*74,726)[1]>110)
for name in ['Coroa','Franja','Pontas']:
 q=part(name)
 for i,t in enumerate(q['targets']):
  delta=read(t['POSITION']).reshape(-1,25,7,3)
  test(name+' raiz e ponta '+str(i),np.max(abs(delta[:,:7]))==0 and np.max(abs(delta[:,-1]))>1)
 test('Faixas abertas '+name,len(read(q['indices']))==len(delta)*24*6*6)
print(sum(checks.values()),'/',len(checks))
json.dump(checks,open('controle.json','w'),ensure_ascii=False,indent=2)
if not all(checks.values()):sys.exit(1)
