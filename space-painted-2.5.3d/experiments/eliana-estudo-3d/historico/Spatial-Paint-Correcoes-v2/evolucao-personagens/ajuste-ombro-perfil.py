"""Reference-derived upper-back continuity. Apply same smooth spatial warp
to skin and independent top so cloth clearance is not lost in rest pose.
Rest of body, face, shorts and contact keyframes aren't touched."""
import sys,json,numpy as np,gzip,base64
from pathlib import Path
from scipy.spatial import cKDTree
def dec(s,t,sh):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
d=json.load(open(sys.argv[1])); S=d['scale'];F=d['floor'];m={a['name']:a for a in d['meshes']}
for name in ('skin','top'):
 a=m[name];p=dec(a['p'],np.float32,(-1,3));x=p[:,0]/S;y=F-p[:,1]/S;z=p[:,2]/S
 g=sm((y-490)/27)*np.exp(-((y-541)/51)**2)*sm((-z-27)/25)*sm((128-abs(x))/33)*sm((650-y)/25)
 p[:,2]-=g*14.0*S
 a['p']=enc(p.astype(np.float32))
p=dec(m['skin']['p'],np.float32,(-1,3)); y=F-p[:,1]/S;w=dec(d['armWeights'],np.uint8,(-1,))/255;g=dec(m['top']['p'],np.float32,(-1,3))
ix=np.flatnonzero((y>445)&(y<830)&(w<.40));dist,j=cKDTree(p[ix]).query(g,k=6,workers=-1)
wt=1/(dist**2+(S*2.3)**2)**1.5;wt/=wt.sum(1)[:,None]
d['clothSkinBind']['top']={'ids':enc(ix[j].astype(np.uint32)),'weights':enc(wt.astype(np.float32)),'k':6}
d['meta']['shoulderProfile']='reference profile upper-back silhouette interpolation; shared smooth warp to skin and garment'
Path(sys.argv[2]).write_text(json.dumps(d,separators=(',',':')))
