import json,numpy as np,gzip,base64
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
D=Path(__file__).parent
import sys
d=json.load(open(sys.argv[1] if len(sys.argv)>1 else D/'Sora-revisada.json'))
S=d['scale'];floor=d['floor']
def unpack(x,t):return np.frombuffer(gzip.decompress(base64.b64decode(x)),dtype=t).copy()
def pack(x):return base64.b64encode(gzip.compress(x.tobytes(),6,mtime=0)).decode()
def coords(m):
 p=unpack(m['p'],np.float32).reshape(-1,3)/S;p[:,1]=floor-p[:,1];return p
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
skin=d['meshes'][0];P=coords(skin);F=unpack(skin['i'],np.uint32).reshape(-1,3);N=len(P);x,y,z=P.T
weights=np.zeros((N,4),np.float32)
for s in [-1,1]:
 a,b,c=np.array(d['armA'][str(s)])
 u=((P-a)@(b-a))/np.dot(b-a,b-a);v=((P-b)@(c-b))/np.dot(c-b,c-b)
 du=np.linalg.norm(P-(a+np.clip(u,0,1)[:,None]*(b-a)),axis=1);dl=np.linalg.norm(P-(b+np.clip(v,0,1)[:,None]*(c-b)),axis=1)
 boundary=np.interp(y,[300,320,345,375,410,445,500,590],[55,63,68,71,76,83,105,150])
 near=sm((53-np.minimum(du,dl))/25);outer=sm((s*x-boundary+9)/22)
 wt=near*outer*sm((u+.21)/.31)*(s*x>0)
 wt=np.maximum(wt,sm((s*x-167)/20)*sm((y-500)/35)*sm((680-y)/25))
 blend=sm((u-.81)/.40)
 weights[:,0]+=wt*(1-blend);weights[:,1]+=wt*blend
# Leg weights: continuous pelvis into independent legs, foot transition above ankle.
weights[:,2]=sm((y-589)/56)*(sm((np.abs(x)-4)/17)*(1-sm((y-626)/40))+sm((y-626)/40))*(1-sm((y-808)/64))*(1-weights[:,0]-weights[:,1])
weights[:,3]=sm((y-808)/64)*(1-weights[:,0]-weights[:,1])
# Smooth native weight fields over actual topology, protecting distal finger/leg weights.
e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);e=np.vstack([e,e[:,::-1]])
a=coo_matrix((np.ones(len(e),np.float32),(e[:,0],e[:,1])),shape=(N,N)).tocsr();a.data[:]=1
A=diags(1/np.maximum(np.asarray(a.sum(1)).ravel(),1))@a
for _ in range(9):weights=.67*weights+.33*(A@weights)
weights=np.clip(weights,0,1);weights/=np.maximum(weights.sum(1,keepdims=True),1)
d['armLegWeights']=pack(np.rint(weights*65535).astype(np.uint16))
tree=cKDTree(P)
def normals(p,f):
 q=p*np.array([1,-1,1]);tri=q[f];n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);N=np.zeros_like(q)
 for j in range(3):np.add.at(N,f[:,j],n)
 N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-8)
 return N*np.array([1,-1,1])
sn=normals(P,F)

d['clothBind']={}
for m in d['meshes']:
 if m['kind']!='cloth':continue
 pp=coords(m);L=len(pp)//2;midx=unpack(m['i'],np.uint32).reshape(-1,3);fo=midx[np.all(midx<L,axis=1)];no=normals(pp[:L],fo)
 # Pair inner and outer shell to the exact same skin neighborhood, normal-aware.
 mid=(pp[:L]+pp[L:])/2;target=mid-no*(2.6 if m['name']=='top' else 3.8)
 dd,ids=tree.query(target,k=20)
 sim=(sn[ids]*no[:,None,:]).sum(2)
 cost=dd+np.maximum(0,.50-sim)*12
 order=np.argsort(cost,axis=1)[:,:5];dd=np.take_along_axis(cost,order,1);ids=np.take_along_axis(ids,order,1)
 w=1/(dd+.20)**2;w/=w.sum(1,keepdims=True);ids=np.vstack([ids,ids]);w=np.vstack([w,w])
 d['clothBind'][m['name']]={'ids':pack(ids.astype(np.uint32)),'w':pack(np.rint(w*65535).astype(np.uint16)),'k':5}
print('sewn skins',N,'garment bind',d['clothBind'].keys())
(D/'Sora-rig-data.json').write_text(json.dumps(d,separators=(',',':')))
