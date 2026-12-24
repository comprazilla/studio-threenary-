"""Smooth, topology-aware weights, one consistent shoulder deformation field,
and independent clothing shells embedded in the deforming body surface.
Keeps rest pose except local smoothing at shoulder cap."""
import sys,json,gzip,base64
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
def dec(s,t,sh):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
def smooth(a):a=np.clip(a,0,1);return a*a*(3-2*a)
def normal(p,f):
 n=np.zeros_like(p);v=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for i in range(3):np.add.at(n,f[:,i],v)
 return n/np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-8)
def run(src,dst):
 d=json.load(open(src));m=next(x for x in d['meshes'] if x['name']=='skin');S,F=d['scale'],d['floor']
 p=dec(m['p'],np.float32,(-1,3)); f=dec(m['i'],np.uint32,(-1,3))
 rp=p/S;rp[:,1]=F-rp[:,1];x,y,z=rp.T; w=dec(d['armWeights'],np.uint8,(-1,)).astype(float)/255
 # Retain proven association of forearm with its component. Use graph diffusion
 # across the cap rather than a fixed y cutoff (previous weights jumped at y=543).
 e=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0)
 ee=np.concatenate([e,e[:,::-1]])
 lens=np.linalg.norm(rp[ee[:,0]]-rp[ee[:,1]],axis=1); v=1/np.maximum(lens,.75)
 A=coo_matrix((v,(ee[:,0],ee[:,1])),shape=(len(p),len(p))).tocsr()
 A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1e-8))@A
 blend=smooth((abs(x)-82)/30)*smooth((y-416)/35)*smooth((648-y)/60)
 cap=smooth((abs(x)-105)/44)*np.exp(-((y-465)/65)**2)*.55
 target=np.maximum(w,cap)
 # Freeze central chest, torso and distal limbs. Broad bilateral falloff.
 for _ in range(42):target+=.42*blend*(A@target-target)
 # eliminate hard cut at the edge, constrain low weights to chest origin
 w2=w*(1-blend)+target*blend
 w2=np.clip(w2,0,1)
 d['armWeights']=enc(np.rint(w2*255).astype(np.uint8))
 # Small smoothing solely on the shoulder surface to reduce scan ridges.
 geom=smooth((abs(x)-99)/35)*smooth((y-431)/19)*smooth((544-y)/25)
 q=p.copy()
 for _ in range(6):
  delta=A@q-q; q+=.20*geom[:,None]*delta
 m['p']=enc(q.astype(np.float32))
 # Weighted attachment preserves each hollow garment independently; nothing
 # is deleted/hidden. Bind to actual closest skin points once in rest pose.
 # For top avoid attaching to the moving upper arm. For shorts both hips/legs.
 rp=q/S;rp[:,1]=F-rp[:,1];x,y,z=rp.T
 binding={}
 for name in ('top','shorts'):
  c=next(x for x in d['meshes'] if x['name']==name)
  g=dec(c['p'],np.float32,(-1,3))
  if name=='top':
   valid=(y>445)&(y<830)&(w2<.40)
  else: valid=(y>750)&(y<1060)&(w2<.02)
  ix=np.flatnonzero(valid); tree=cKDTree(q[ix]); distances,idx=tree.query(g,k=6,workers=-1)
  ids=ix[idx].astype(np.uint32)
  # Soft neighborhood preserves continuity across seams.
  wt=1/(distances**2+(S*2.3)**2)**1.5;wt/=wt.sum(1)[:,None]
  binding[name]={'ids':enc(ids),'weights':enc(wt.astype(np.float32)),'k':6}
 d['clothSkinBind']=binding
 d['meta']['rigRevision']='continuous weighted shoulder + constrained torso; separate garment attachment to nearby skin with offset rotation'
 Path(dst).write_text(json.dumps(d,separators=(',',':')))
 print('shoulder weights', np.sum(w2!=w),'max adjacency',np.max(abs(w2[e[:,0]]-w2[e[:,1]])), 'bound garment vertices',sum(len(dec(x['ids'],np.uint32,(-1,)))//6 for x in binding.values()))
if __name__=='__main__':run(*sys.argv[1:3])
