import numpy as np,json,struct,sys
from pathlib import Path
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def audit(file):
 b=file.read_bytes()
 magic,ver,total,size=struct.unpack_from('<4sIII',b)
 assert magic==b'glTF' and ver==2 and total==len(b)
 j=json.loads(b[20:20+size])
 def read(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']]
  n={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
  dt={5121:'u1',5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
  return np.frombuffer(b,dtype=dt,offset=28+size+v.get('byteOffset',0)+a.get('byteOffset',0),count=n*a['count']).reshape(-1,n)
 assert len(j['meshes'])==len(j['skins'])==1
 m=j['meshes'][0]['primitives'][0];att=m['attributes']
 p=read(att['POSITION']);idx=read(m['indices']).reshape(-1,3).astype(int)
 weights=read(att['WEIGHTS_0']);ids=read(att['JOINTS_0'])
 assert abs(weights.sum(1)-1).max()<1e-5 and len(j['skins'][0]['joints'])==79 and ids.max()<79
 assert np.isfinite(p).all() and np.isfinite(read(j['skins'][0]['inverseBindMatrices'])).all()
 assert len(m['targets'])==6
 assert all(np.isfinite(read(u['POSITION'])).all() and np.max(abs(read(u['POSITION'])))>.0001 for u in m['targets'])
 e=idx.ravel();f=np.roll(idx,1,axis=1).ravel()
 counts=np.unique(np.minimum(e,f)*len(p)+np.maximum(e,f),return_counts=True)[1]
 assert np.all(counts==2) and connected_components(coo_matrix((np.ones(len(e)),(e,f)),shape=(len(p),len(p))),directed=False)[0]==1
 h=np.ptp(p[:,1])*100;dna=j['nodes'][0]['extras']['dna']
 assert abs(h-dna['altura'])<.25
 a,c,d=p[idx].transpose(1,0,2)
 area=np.linalg.norm(np.cross(c-a,d-a),axis=1)
 assert not (area==0).any()
 if file.stem=="Brasa":
  import base64
  source=json.load(open("brasa-origem.json"))[0]
  orig=np.frombuffer(base64.b64decode(source['p']),'<i2').astype(float).reshape(-1,3)/16
  orig[:,1]=1753-orig[:,1]
  error=np.linalg.norm(p*1000-orig,axis=1).max()
  print('Brasa, desvio máximo de repouso em mm',error)
  assert error<.001
 print(file.stem,'altura cm',round(float(h),3),'faces',len(idx),'área zero',(area==0).sum(),'corretivos',len(m['targets']),'ossos com peso',len(np.unique(ids[weights>0])))
for f in sorted(Path(sys.argv[1] if len(sys.argv)>1 else 'modelos').glob('*.glb')):audit(f)
