"""Verify garment cuff loops remain closed and circumference stable in deformed poses."""
import sys,json,numpy as np,gzip,base64
from pathlib import Path
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
d=json.load(open(sys.argv[1]));pdir=Path(sys.argv[2]);m=next(m for m in d['meshes'] if m['name']=='shorts')
dec=lambda s,t,sh:np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh)
p=dec(m['p'],np.float32,(-1,3))*1000; f=dec(m['i'],np.uint32,(-1,3));n=len(p)//2
F=f[np.all(f<n,axis=1)];e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1);u,c=np.unique(e,axis=0,return_counts=True);ed=u[c==1]
g=coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(n,n));_,lab=connected_components(g,directed=False);cnt=np.bincount(lab)
loops=[ed[lab[ed[:,0]]==j] for j in np.argsort(cnt)[-3:]]
# two smaller loops are cuffs, larger is waist.
base=[np.linalg.norm(p[a[:,0]]-p[a[:,1]],axis=1).sum() for a in loops]
r={}
for file in pdir.glob('*-shorts.bin'):
 data=np.fromfile(file,dtype='<f4',offset=4).reshape(-1,3);v=np.zeros_like(p);v[f.ravel()]=data
 r[file.stem]={str(i):round(float((np.linalg.norm(v[a[:,0]]-v[a[:,1]],axis=1).sum()/b-1)*100),5) for i,(a,b) in enumerate(zip(loops,base))}
print(json.dumps({'loops':{'0':'cuff','1':'cuff','2':'waist'},'circumference_change_percent':r},indent=2))
