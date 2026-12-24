"""Top hem outside the shorts waist, independently of body skin.
Shared shift for inner and outer shell; distributed smoothly up the shirt."""
import sys,json,gzip,base64,numpy as np
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
def dec(s,t,sh):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
d=json.load(open(sys.argv[1]));S,F=d['scale'],d['floor'];m={a['name']:a for a in d['meshes']}
def coords(a):
 p=dec(a['p'],np.float32,(-1,3))/S;p[:,1]=F-p[:,1];return p
top=coords(m['top']);short=coords(m['shorts']);n=len(top)//2;outer=short[:len(short)//2];z0=20
x,y,z=outer.T; r=np.hypot(x,z-z0);theta=np.arctan2(x,z-z0);keep=(y>781)&(y<815)
# Angular and longitudinal correspondence in the overlapping waist.
sample=np.stack([np.cos(theta[keep])*130,np.sin(theta[keep])*130,y[keep]],1)
query=cKDTree(sample);inner=top[n:];x,y,z=inner.T;rr=np.hypot(x,z-z0);th=np.arctan2(x,z-z0)
ds,ix=query.query(np.stack([np.cos(th)*130,np.sin(th)*130,np.maximum(y,785)],1),k=16,workers=-1)
# maximum outer radius over a small nearby patch guards triangle interiors.
target=r[keep][ix].max(1)+3.0
deficit=np.clip(target-rr,0,20)*sm((y-748)/34)
# Smooth around the actual outer garment surface.
f=dec(m['top']['i'],np.uint32,(-1,3));f=f[np.all(f<n,axis=1)]
e=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0);ee=np.concatenate([e,e[:,::-1]]);A=coo_matrix((np.ones(len(ee)),(ee[:,0],ee[:,1])),shape=(n,n)).tocsr();A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1e-8))@A
for _ in range(12):deficit=.7*deficit+.3*(A@deficit)
shift=np.stack([np.sin(th)*deficit,np.zeros(n),np.cos(th)*deficit],1)
top+=np.concatenate([shift,shift])
top[:,1]=F-top[:,1];top*=S;m['top']['p']=enc(top.astype(np.float32))
# renew the top-to-body binding after the geometric change
p=dec(m['skin']['p'],np.float32,(-1,3)); y=F-p[:,1]/S;w=dec(d['armWeights'],np.uint8,(-1,))/255
ix=np.flatnonzero((y>445)&(y<830)&(w<.4));dist,j=cKDTree(p[ix]).query(top,k=6,workers=-1)
wt=1/(dist**2+(S*2.3)**2)**1.5;wt/=wt.sum(1)[:,None]
d['clothSkinBind']['top']={'ids':enc(ix[j].astype(np.uint32)),'weights':enc(wt.astype(np.float32)),'k':6}
d['meta']['waistLayer']='hem shaped radially outside shorts waist; smooth shift paired inner and outer shells'
Path(sys.argv[2]).write_text(json.dumps(d,separators=(',',':')));print('max shaping px',deficit.max(),'vertices',sum(deficit>.01)*2)
