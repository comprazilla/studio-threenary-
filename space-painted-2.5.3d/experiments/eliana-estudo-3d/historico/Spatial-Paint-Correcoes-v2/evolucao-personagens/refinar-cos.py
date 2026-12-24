"""Resolve remaining intersections of independent cloth shells in rest.
Minimal radial response, smooth on surface, equal inner/outer displacement."""
import sys,json,numpy as np,subprocess
from pathlib import Path
from scipy.sparse import coo_matrix,diags
from importlib.machinery import SourceFileLoader
m=SourceFileLoader("contact",str(Path(__file__).parent/'corrigir-contato-shorts.py')).load_module()
d=json.load(open(sys.argv[1]));top=next(x for x in d['meshes'] if x['name']=='top');short=next(x for x in d['meshes'] if x['name']=='shorts');sk=next(x for x in d['meshes'] if x['name']=='skin')
tf=m.dec(top['i'],np.uint32,(-1,3));sf=m.dec(short['i'],np.uint32,(-1,3));p=m.dec(top['p'],np.float32,(-1,3))*1000;q=m.dec(short['p'],np.float32,(-1,3))*1000;n=len(p)//2;orig=p.copy();zz=20*d['scale']*1000
e=np.unique(np.sort(np.concatenate([tf[:,[0,1]],tf[:,[1,2]],tf[:,[2,0]]]),axis=1),axis=0);e=e[np.all(e<n,axis=1)];ee=np.concatenate([e,e[:,::-1]]);ww=1/np.maximum(np.linalg.norm(p[ee[:,0]]-p[ee[:,1]],axis=1),.6);A=coo_matrix((ww,(ee[:,0],ee[:,1])),shape=(n,n)).tocsr();A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1.e-8))@A
m.dump('/tmp/waist-short.bin',q,sf)
best=(1e20,p.copy())
for it in range(36):
 m.dump('/tmp/waist-top.bin',p,tf)
 r=json.loads(subprocess.check_output(['/tmp/eliana-intersection-detail','/tmp/waist-short.bin','/tmp/waist-top.bin']))
 count=r['triangle_pairs'];print(it,count,flush=True)
 if count<best[0]:best=(count,p.copy())
 if not count:break
 pairs=np.array([[a['a'],a['b']] for a in r['examples']]);verts=tf[pairs[:,1]].ravel()%n
 step=np.zeros(n,np.float32);step[np.unique(verts)]=2.4
 # Smooth broad correction to avoid a ring of bumps
 for j in range(7):step=np.maximum(step*.9,A@step)
 for j in range(4):step=.65*step+.35*(A@step)
 rad=p[:n].copy();rad[:,1]=0;rad[:,2]-=zz;rad/=np.maximum(np.linalg.norm(rad,axis=1)[:,None],1e-8)
 delta=step[:,None]*rad
 p+=np.concatenate([delta,delta])
p=best[1];print('best',best[0],'peak displacement',np.max(np.linalg.norm(p-orig,axis=1)))
top['p']=m.enc((p/1000).astype(np.float32))
# update binding for adjusted top
from scipy.spatial import cKDTree
sp=m.dec(sk['p'],np.float32,(-1,3));S,F=d['scale'],d['floor'];y=F-sp[:,1]/S;w=m.dec(d['armWeights'],np.uint8,(-1,))/255
ix=np.flatnonzero((y>445)&(y<830)&(w<.40));dist,j=cKDTree(sp[ix]).query(p/1000,k=6,workers=-1)
wt=1/(dist**2+(S*2.3)**2)**1.5;wt/=wt.sum(1)[:,None];d['clothSkinBind']['top']={'ids':m.enc(ix[j].astype(np.uint32)),'weights':m.enc(wt.astype(np.float32)),'k':6}
Path(sys.argv[2]).write_text(json.dumps(d,separators=(',',':')))
