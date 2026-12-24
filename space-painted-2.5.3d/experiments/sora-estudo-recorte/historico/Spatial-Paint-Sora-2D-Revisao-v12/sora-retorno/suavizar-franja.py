import json,numpy as np,gzip,base64
from pathlib import Path
from scipy.sparse import coo_matrix,diags
from scipy.spatial import cKDTree
D=Path(__file__).parent;d=json.load(open(D/'Sora-compact-data.json'))
def get(m):
 a=np.frombuffer(gzip.decompress(base64.b64decode(m['p'])),np.uint16).reshape(3,-1)
 q=np.cumsum(a.astype(np.uint64),1)%65536
 return (q*np.asarray(m['pq']['step'])[:,None]+np.asarray(m['pq']['lo'])[:,None]).T
def inds(m):return (np.cumsum(np.frombuffer(gzip.decompress(base64.b64decode(m['i'])),np.uint16).astype(np.uint64))%65536).reshape(-1,3).astype(int)
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
m=next(m for m in d['meshes'] if m['kind']=='hair');P=get(m);F=inds(m);N=len(P);E=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);ee=np.sort(E,axis=1);U,c=np.unique(ee,axis=0,return_counts=True);B=U[c==1];print('cut boundaries',len(B))
# Boundary smoothing along cut itself rather than inward collapse toward surface triangles.
BE=np.vstack([B,B[:,::-1]]);Bmat=coo_matrix((np.ones(len(BE)),(BE[:,0],BE[:,1])),shape=(N,N)).tocsr();Bmat.data[:]=1;deg=np.asarray(Bmat.sum(1)).ravel();BL=diags(1/np.maximum(deg,1))@Bmat
Q=P.copy();ix=deg==2
for _ in range(30):Q[ix]+=.53*((BL@Q)[ix]-Q[ix])
D0=Q-P;mag=np.linalg.norm(D0,axis=1);D0*=np.minimum(1,.006/np.maximum(mag,1e-8))[:,None]
EE=np.vstack([E,E[:,::-1]]);A=coo_matrix((np.ones(len(EE)),(EE[:,0],EE[:,1])),shape=(N,N)).tocsr();A.data[:]=1;W=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
delta=D0.copy()
for _ in range(14):delta[~ix]=.72*(W@delta)[~ix]
P+=delta
# Front strands should actually lie outside the scalp. Lift only occupied forehead hair close to scalp.
skin=get(d['meshes'][0]);S=d['scale'];FLOOR=d['floor'];e=FLOOR-P[:,1]/S;ey=FLOOR-skin[:,1]/S
q=skin[(ey>158)&(ey<252)&(skin[:,2]>.03)&(abs(skin[:,0])<.10)]
dist,ids=cKDTree(q[:,:2]).query(P[:,:2],k=6);w=1/(dist+.0002)**2;w/=w.sum(1,keepdims=True);front=(q[ids,2]*w).sum(1)
gap=front-P[:,2]
mask=sm((e-170)/12)*sm((248-e)/16)*sm((P[:,2]-.042)/.025)*sm((.018-gap)/.008)*sm((.012-dist[:,0])/.007)
P[:,2]+=np.minimum(.010,np.maximum(0,gap+.0012))*mask
# Preserve exact vertex indices; compact transformed coordinates again.
lo=P.min(0).astype(np.float32);st=np.maximum((P.max(0)-lo)/65535,1e-10).astype(np.float32);q=np.rint((P-lo)/st).astype(np.uint16);q=q.T.copy();q[:,1:]=(q[:,1:]-q[:,:-1]).astype(np.uint16)
m['pq']={'lo':lo.tolist(),'step':st.tolist(),'n':len(P)};m['p']=base64.b64encode(gzip.compress(q.tobytes(),9,mtime=0)).decode()
(D/'Sora-compact-data.json').write_text(json.dumps(d,separators=(',',':')))
