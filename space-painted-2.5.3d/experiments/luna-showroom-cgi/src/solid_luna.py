"""Fresh anisotropic Gaussian field → closed, continuous mesh (Maia density route)."""
import json,numpy as np,time
from pathlib import Path
from scipy.ndimage import binary_closing,binary_fill_holes,gaussian_filter,label
from scipy.spatial.transform import Rotation
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
import fast_simplification as fs
R=Path.cwd();T=time.perf_counter();A=np.load('capture/splats.npy');G=np.load('capture/regions.npy');M=json.load(open('capture/meta.json'));S=M['scale'];FLOOR=M['floor']
p=A[:,:3].copy()/S;p[:,1]=FLOOR-p[:,1]
r=Rotation.from_quat(A[:,6:10]).as_matrix().astype('f4');r[:,1,:]*=-1
cov=np.einsum('nik,nk,njk->nij',r,(A[:,3:6]/S)**2,r).astype('f4')
step=2.15;lo=np.floor((p.min(0)-10)/step)*step;hi=np.ceil((p.max(0)+10)/step)*step;shape=np.ceil((hi-lo)/step).astype(int)+1
out=np.zeros(tuple(shape),bool);raw=np.zeros(tuple(shape),bool);infos={}
for name in np.unique(G):
 ids=np.flatnonzero(G==name);pp=p[ids];cv=cov[ids];al=A[ids,13]
 mn=np.maximum(0,np.floor((pp.min(0)-7-lo)/step).astype(int));mx=np.minimum(shape-1,np.ceil((pp.max(0)+7-lo)/step).astype(int));localshape=mx-mn+1;origin=lo+mn*step
 inv=np.linalg.inv(cv+np.eye(3)[None]*(step*.45)**2).astype('f4');near=np.rint((pp-origin)/step).astype('i4');d0=near*step+origin-pp;D=np.zeros(tuple(localshape),'f4')
 width=min(5,int(np.ceil(np.sqrt(np.max(np.diagonal(cv,axis1=1,axis2=2))+step**2*.45**2)*2.7/step)))
 for i in range(-width,width+1):
  for j in range(-width,width+1):
   for k in range(-width,width+1):
    d=d0+np.array([i,j,k],np.float32)*step;ma=np.einsum('ni,nij,nj->n',d,inv,d);good=ma<7.4
    if not good.any():continue
    q=near[good]+[i,j,k];ok=np.all((q>=0)&(q<localshape),axis=1);q=q[ok];ww=al[good][ok]*np.exp(-.5*ma[good][ok]);np.add.at(D,(q[:,0],q[:,1],q[:,2]),ww)
 shell=binary_closing(D>(.28 if name.startswith(('hand','finger','ear'))else .32),iterations=1);del D
 sl=tuple(slice(mn[i],mx[i]+1)for i in range(3));raw[sl]|=shell
 for j in range(shell.shape[1]):
  q=shell[:,j,:];filled=binary_fill_holes(q)
  # cross-section convex envelope of each *separate* traced anatomical part;
  # independent finger populations remain separate, never fill entire hand.
  z1=np.maximum.accumulate(q,axis=0)&np.maximum.accumulate(q[::-1],axis=0)[::-1];z2=np.maximum.accumulate(q,axis=1)&np.maximum.accumulate(q[:,::-1],axis=1)[:,::-1];shell[:,j,:]=filled|z1&z2
 shell=binary_fill_holes(shell)
 out[sl]|=shell;infos[str(name)]=int(shell.sum());print(name,infos[str(name)],flush=True)
out=binary_closing(out,iterations=1)|out;out=binary_fill_holes(out)
lab,n=label(out);cnt=np.bincount(lab.ravel());cnt[0]=0;print('components before retain',n,sorted(cnt[1:],reverse=True)[:14],flush=True);out=lab==cnt.argmax();del lab
np.savez_compressed('results/capture-skin-volume.npz',shell=np.packbits(raw.ravel()),solid=np.packbits(out.ravel()),shape=shape,origin=lo,step=step,source_gaussians=len(A));del raw
field=gaussian_filter(out.astype('f4'),(.72,.88,.72))
# preserve finger gaps, face narrow jaw, and hand/thumb tips.
xs=lo[0]+step*np.arange(shape[0]);ys=lo[1]+step*np.arange(shape[1]);hx=np.flatnonzero(abs(xs)>260);hy=np.flatnonzero((ys>975)&(ys<1160));local=gaussian_filter(out[:,hy,:].astype('f4'),(.43,.56,.43));field[np.ix_(hx,hy,np.arange(shape[2]))]=local[hx]
v,f,_,_=marching_cubes(field,.46,spacing=(step,step,step),allow_degenerate=False);v+=lo;del field,out
print('raw',len(v),len(f),flush=True)
v,f=fs.simplify(v.astype(float),f.astype('i4'),target_count=145000,agg=6);v=v.astype('f4');f=f.astype('u4')
e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);aa,bb=e.T;w=1/np.maximum(.65,np.linalg.norm(v[aa]-v[bb],axis=1));Q=coo_matrix((np.r_[w,w],(np.r_[aa,bb],np.r_[bb,aa])),shape=(len(v),len(v))).tocsr();den=np.maximum(np.asarray(Q.sum(1)).ravel(),1e-8)
x,y,z=v.T;fac=np.ones(len(v));fac[(abs(x)>265)&(y>970)&(y<1160)]=.35
# geometric face fairing and smooth cheek outline, protect ears and lips/nose.
face=(y<450)&(abs(x)<106);fac[face]=.85;fac[(y>294)&(y<362)&(abs(x)>82)]=.18
protect=np.exp(-(x/11)**2-((y-360)/13)**2);fac*=1-.77*protect
for _ in range(13):v+=.42*fac[:,None]*(Q@v/den[:,None]-v);v-=.27*fac[:,None]*(Q@v/den[:,None]-v)
vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()/6
if vol<0:f=f[:,[0,2,1]]
np.savez_compressed('results/body.npz',v=v,f=f)
edges=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1);ct=np.unique(edges,axis=0,return_counts=True)[1]
info={'voxel_px':step,'gaussians':len(A),'population':infos,'triangles':len(f),'vertices':len(v),'boundary_edges':int((ct==1).sum()),'nonmanifold_edges':int((ct>2).sum()),'seconds':time.perf_counter()-T};Path('results/solid-report.json').write_text(json.dumps(info,indent=2));print(info,flush=True)
