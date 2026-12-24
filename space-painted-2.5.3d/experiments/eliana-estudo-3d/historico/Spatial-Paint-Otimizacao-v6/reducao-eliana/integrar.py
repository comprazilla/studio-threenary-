"""Combine independently decimated skin/garments; rebuild bindings on new skin.
Do not reuse stale indices after decimation. Retain all pigment/rig channels."""
import sys,json,gzip,base64,numpy as np
from pathlib import Path
from scipy.spatial import cKDTree
def dec(s,t,shape):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(shape).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),9,mtime=0)).decode()
d=json.load(open(sys.argv[1]));c=json.load(open(sys.argv[2]));skins={m['name']:m for m in d['meshes']};cloth={m['name']:m for m in c['meshes']}
d['meshes']=[cloth[m['name']] if m['name'] in ['top','shorts'] else m for m in d['meshes']]
d['shortsRigWeights']=c['shortsRigWeights']
sk=skins['skin'];top=cloth['top'];p=dec(sk['p'],np.float32,(-1,3));g=dec(top['p'],np.float32,(-1,3));S=d['scale'];y=d['floor']-p[:,1]/S;aw=dec(d['armWeights'],np.uint8,(-1,))
ix=np.flatnonzero((y>445)&(y<830)&(aw<102));dist,j=cKDTree(p[ix]).query(g,k=6,workers=-1);wt=1/(dist**2+(S*2.3)**2)**1.5;wt/=wt.sum(1)[:,None]
d['clothSkinBind']={'top':{'ids':enc(ix[j].astype(np.uint32)),'weights':enc(wt.astype(np.float32)),'k':6}}
mid=(g[:len(g)//2]+g[len(g)//2:])/2;valid=np.flatnonzero((y>=460)&(y<=910)&(aw<70));_,j=cKDTree(p[valid]).query(mid,k=3,workers=-1)
d['elasticGarment']={'top':{'ids':enc(valid[j].astype(np.uint32)),'count':3}}
d['meta']['optimization']='attribute-aware QEM; colors, weights and protected face/hand samples; paired garment shells; remapped all bindings onto simplified skin'
Path(sys.argv[3]).write_text(json.dumps(d,separators=(',',':')))
print([(m['name'],m['vertices'],m['triangles']) for m in d['meshes']])
