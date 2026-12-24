"""Three region skinning of independent garment: pelvis and two thigh cuffs.
Cuff rings are rigid in their respective thigh's coordinate system; weights
solve across the actual garment surface, not a hard sign/y split."""
import json,sys,gzip,base64,numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve
from pathlib import Path
def dec(s,t,sh):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
d=json.load(open(sys.argv[1]));m=next(a for a in d['meshes'] if a['name']=='shorts');p=dec(m['p'],np.float32,(-1,3))/d['scale'];p[:,1]=d['floor']-p[:,1];f=dec(m['i'],np.uint32,(-1,3));n=len(p)//2;g=p[:n];x,y,z=g.T
F=f[np.all(f<n,axis=1)];e=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1),axis=0);ee=np.concatenate([e,e[:,::-1]]);w=1/np.maximum(np.linalg.norm(g[ee[:,0]]-g[ee[:,1]],axis=1),.9)
A=coo_matrix((w,(ee[:,0],ee[:,1])),shape=(n,n)).tocsr();degree=np.asarray(A.sum(1)).ravel();L=diags(degree)-A
fixed=(y<817)|(y>943);free=np.flatnonzero(~fixed);fi=np.flatnonzero(fixed)
weights=np.zeros((n,2),np.float32);weights[(y>943)&(x<0),0]=1;weights[(y>943)&(x>=0),1]=1
B=L[free][:,free].tocsr()+diags(np.ones(len(free))*1e-6)
for k in range(2):weights[free,k]=spsolve(B,A[free][:,fi]@weights[fi,k])
weights=np.clip(weights,0,1);weights/=np.maximum(1.,weights.sum(1)[:,None]);weights=np.concatenate([weights,weights])
d['shortsRigWeights']=enc(weights.astype(np.float32));d.pop('shortsPoseCorrectives',None)
d['meta']['shortsRig']='three regional surface harmonic weights; cuff loops rigid to individual thighs, waist fixed to pelvis; inner/outer share weights'
Path(sys.argv[2]).write_text(json.dumps(d,separators=(',',':')))
print('cuff constraints',int(np.sum(y>943)),'max sum',weights.sum(1).max())
