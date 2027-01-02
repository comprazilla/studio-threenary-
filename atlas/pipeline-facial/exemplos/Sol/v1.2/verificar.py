import json,numpy as np
d=json.load(open('forma.json'));v=np.array(d['v']);f=np.array(d['f'])
def check(v):
 a,b,c=v[f].transpose(1,0,2)
 from scipy.spatial import cKDTree
 center=(a+b+c)/3
 radius=np.max(np.linalg.norm(v[f]-center[:,None],axis=2),axis=1)
 edges=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0)
 mid=v[edges].mean(1)
 near=[[] for _ in edges]
 length=np.linalg.norm(v[edges[:,0]]-mid,axis=1)
 for level in range(-4,9):
  ids=np.flatnonzero((radius>2.**(level-1))&(radius<=2.**level))
  if not len(ids):continue
  tree=cKDTree(center[ids])
  for i,ns in enumerate(tree.query_ball_point(mid,length+radius[ids].max())):
   if ns:near[i].extend(ids[ns].tolist())
 assert radius.min()>2**-5 and radius.max()<512
 hits=0
 for start in range(0,len(edges),1000):
  near1=near[start:start+1000]
  ix=np.repeat(np.arange(start,start+len(near1)),list(map(len,near1)))
  k=np.concatenate(near1);i,j=edges[ix].T
  e1=b[k]-a[k];e2=c[k]-a[k]
  ray=v[j]-v[i];s=v[i]-a[k];h=np.cross(ray,e2);q=np.cross(s,e1)
  dot=lambda a,b:np.sum(a*b,axis=1)
  det=dot(e1,h);det[abs(det)<1e-9]=np.nan
  u=dot(s,h)/det;w=dot(ray,q)/det;t=dot(e2,q)/det
  hits+=np.count_nonzero((u>1e-7)&(w>1e-7)&(1-u-w>1e-7)&(t>1e-7)&(t<1-1e-7))
 print('interseções internas',hits)
 assert hits==0, 'Pele com interseções'
check(v)
import struct
g=open('Sol-v1.2.glb','rb').read()
j=json.loads(g[20:20+struct.unpack_from('<I',g,12)[0]])
def read(i):
 a=j['accessors'][i];buf=j['bufferViews'][a['bufferView']];off=28+struct.unpack_from('<I',g,12)[0]+buf.get('byteOffset',0)+a.get('byteOffset',0)
 return np.frombuffer(g,{5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],count=a['count']*dict(SCALAR=1,VEC3=3,VEC4=4)[a['type']],offset=off).reshape(a['count'],-1)
p=j['meshes'][0]['primitives'][0];attr=p['attributes'];pos=read(attr['POSITION']);w=read(attr['WEIGHTS_0']);idx=read(p['indices']).reshape(-1,3)
orig=v.copy();orig[:,1]=384-orig[:,1]
assert np.allclose(pos[idx],orig[f],atol=.0001)
assert np.allclose(w.sum(axis=1),1)
assert np.unique(np.c_[pos,w],axis=0).shape[0]==len(v)
print('GLB',len(pos),len(idx),len(j['skins'][0]['joints']))
weights=np.zeros(len(v));weights[f]=w[idx,1]
for t in [-.39,.39]:
 from scipy.spatial.transform import Rotation
 pivot=[0,384-json.load(open('DNA.json'))['rig'][0],0]
 check(orig+weights[:,None]*(Rotation.from_euler('YX',[t,.105]).apply(orig-pivot)+pivot-orig))
if 'morfes' in d:
 names=j['meshes'][0]['extras']['targetNames']
 assert set(names)==set(d['morfes'])
 for name,target in zip(names,p['targets'],strict=True):
  delta=read(target['POSITION'])
  assert np.allclose(delta[idx],np.array(d['morfes'][name])[f]*[1,-1,1],atol=.0001)
 assert sum(set(mesh.get('extras',{}).get('targetNames',[]))=={'left','right','up','down'} for mesh in j['meshes'])==2
 blink=np.array(d['morfes']['blink_L'])+np.array(d['morfes']['blink_R'])
 for t in [.5,.98,1.]:
  print('Piscada',t)
  check(v+t*blink)
 print('Morfes conferidos',names)
hair=[mesh for mesh in j['meshes'] if mesh.get('extras',{}).get('targetNames')==['Lateral','Vertical']]
assert len(hair)==3
for mesh in hair:
 for target in mesh['primitives'][0]['targets']:
  delta=read(target['POSITION']).reshape(-1,25,7,3)
  assert np.max(np.abs(delta[:,:7]))==0 and np.max(np.abs(delta[:,-1]))>0
print('Três camadas móveis com raízes fixas')
# A região central deve subir do centro para a periferia da íris nos dois olhos.
cx,cy,cz,rx,ry,rz,k=d['globo']
for mesh in j['meshes']:
 if set(mesh.get('extras',{}).get('targetNames',[]))!={'left','right','up','down'}:continue
 prim=mesh['primitives'][0]
 X,Y,Z=read(prim['attributes']['POSITION']).T
 dx=np.abs(X)-cx;dy=Y-(490-cy)
 h=Z-k*dx-cz
 radial=(dx/rx)**2+(dy/ry)**2
 centro=h[(radial<.001)&(h>0)].mean()
 borda=h[(radial>.135)&(radial<.17)&(h>0)].mean()
 print('Recuo central',round(float(rz-centro),2),'concavidade',round(float(borda-centro),2))
 assert centro<rz-6 and borda>centro+.75
