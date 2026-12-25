"""Reusable toe articulation and sculpted nail plates. 
Bones and joint centres from showroom_feet.py; skin weights live on actual
continuous foot geometry and nails rigidly follow the innermost distal bone.
"""
import numpy as np
from scipy.ndimage import distance_transform_edt,map_coordinates,gaussian_filter
from showroom_feet import TOES, smoothstep
def toe_rig_joints(rig):
 return {sg:[t['joints'] for t in row['toes']] for sg,row in rig.items()}
def bone_names(rig=None):
 return ['toe'+str(sg)+'_'+str(k)+'_'+str(j) for sg in [-1,1] for k in range(5) for j in range(2)]

def append_toe_weights(v,WI,WW,bi,rig):
 """Patch source-pixel skin influence arrays in place, after ordinary smoothing.
 The web is still foot-weighted. Each free proximal/distal segment has
 independent rotation and no leakage across interdigital gaps.
 """
 for sg in [-1,1]:
  ids=np.flatnonzero((sg*v[:,0]>0)&(v[:,1]>1900)&(v[:,2]>53))
  q=v[ids];cx=rig[str(sg)]['center'][0];u=(q[:,0]-cx)*sg;z=q[:,2]
  score=[];ts=[]
  for k,(u0,u1,z0,z1,rx,ry) in enumerate(TOES):
   t=(z-z0)/(z1-z0);xc=u0+(u1-u0)*smoothstep(t)
   # Signed normalized transverse distance plus penalty beyond actual tip.
   sc=((u-xc)/rx)**2+6*np.maximum(t-1,0)**2+2*np.maximum(-t,0)**2
   score.append(sc);ts.append(t)
  score=np.stack(score,1);ts=np.stack(ts,1)
  best=np.argmin(score,axis=1);t=ts[np.arange(len(ids)),best]
  # toe influence begins near MTP web, is full on the isolated digits;
  # distal weight blends across the actual interphalangeal bend.
  whole=smoothstep((t-.18)/.31);dist=smoothstep((t-.48)/.28);prox=whole*(1-dist);dst=whole*dist
  for n,i in enumerate(ids):
   if whole[n]<1e-5:continue
   k=int(best[n]);names=['foot'+str(sg),'toe'+str(sg)+'_'+str(k)+'_0','toe'+str(sg)+'_'+str(k)+'_1']
   wi=np.array([bi[a] for a in names],np.uint16);ww=np.array([1-whole[n],prox[n],dst[n]],float)
   # Keep 4th empty and normalize exactly. At isolated digits no neighbor's
   # toe receives any weight; do not diffuse through spatial nearest.
   a=np.argsort(-ww);WI[i]=0;WW[i]=0;WI[i,:3]=wi[a];WW[i,:3]=ww[a]/ww.sum()
 return WI,WW

def _depth_raster(v,f,sg):
 foot=v[(sg*v[:,0]>0)&(v[:,1]>1925)&(v[:,2]>52)]
 xmin=float(foot[:,0].min()-2);xmax=float(foot[:,0].max()+2);zmin=57.;zmax=150.;step=.43
 tr=v[f];tr=tr[(sg*tr[:,:,0].mean(1)>0)&(tr[:,:,1].min(1)>1920)&(tr[:,:,2].max(1)>55)]
 W=int(np.ceil((xmax-xmin)/step))+1;H=int(np.ceil((zmax-zmin)/step))+1;D=np.full((H,W),1e6)
 for q0 in tr:
  x=(q0[:,0]-xmin)/step;z=(q0[:,2]-zmin)/step;i=max(0,int(np.floor(x.min())));j=min(W-1,int(np.ceil(x.max())));k=max(0,int(np.floor(z.min())));l=min(H-1,int(np.ceil(z.max())))
  if i>j or k>l:continue
  det=(z[1]-z[2])*(x[0]-x[2])+(x[2]-x[1])*(z[0]-z[2])
  if abs(det)<1e-10:continue
  I,J=np.meshgrid(np.arange(i,j+1),np.arange(k,l+1));A=((z[1]-z[2])*(I-x[2])+(x[2]-x[1])*(J-z[2]))/det;B=((z[2]-z[0])*(I-x[2])+(x[0]-x[2])*(J-z[2]))/det;C=1-A-B;m=(A>=-1e-5)&(B>=-1e-5)&(C>=-1e-5)
  q=A*q0[0,1]+B*q0[1,1]+C*q0[2,1];t=D[k:l+1,i:j+1];t[m]=np.minimum(t[m],q[m])
 valid=D<1e5
 _,ix=distance_transform_edt(~valid,return_indices=True);d=gaussian_filter(D[tuple(ix)],.55)
 return d,valid,xmin,zmin,step

def _closed_nail(cx,sg,k,rig,D,valid,xmin,zmin,step):
 u0,u1,z0,z1,rx,ry=TOES[k];t0=.875 if k==4 else .82;za=z0+(z1-z0)*t0;xx=cx+sg*(u0+(u1-u0)*smoothstep(t0))
 rw=rx*(.66 if k==0 else .55 if k==4 else .62);rz=(z1-z0)*(.074 if k==4 else .104)
 # Rounded rectangle: broad cuticle, slightly tapered distal edge, curved
 # dorsal profile exactly seated to the new toe surface.
 theta=np.linspace(0,2*np.pi,36,endpoint=False);R=8;M=len(theta);P=[]
 for r in np.linspace(1/R,1,R):
  X=rw*r*np.sign(np.cos(theta))*np.abs(np.cos(theta))**.81
  Z=rz*r*np.sign(np.sin(theta))*np.abs(np.sin(theta))**.81
  X*=1-.10*np.clip(Z/max(rz,.1),-1,1)
  P.extend(np.c_[xx+X,np.zeros(M),za+Z])
 P=np.asarray(P)
 # fitting must be within actual toe silhouette, not painted outside toe.
 for _ in range(13):
  u=np.rint((P[:,0]-xmin)/step).astype(int).clip(0,valid.shape[1]-1);w=np.rint((P[:,2]-zmin)/step).astype(int).clip(0,valid.shape[0]-1)
  if valid[w,u].all():break
  P[:,0]=xx+(P[:,0]-xx)*.9;P[:,2]=za+(P[:,2]-za)*.9
 u=(P[:,0]-xmin)/step;w=(P[:,2]-zmin)/step
 depth=map_coordinates(D,[w,u],order=1,mode='nearest')
 r0=np.repeat(np.linspace(1/R,1,R),M)
 P[:,1]=depth-0.82-(1-r0*r0)*.73
 # underside is slightly embedded into skin, with real thickness.
 U=P.copy();U[:,1]=depth+.38
 # Dome center top and bottom, fan topology closed. No degenerate poles.
 cy=float(map_coordinates(D,[[(za-zmin)/step],[(xx-xmin)/step]],order=1,mode='nearest')[0])
 P=np.r_[P,[[xx,cy-1.55,za]]];U=np.r_[U,[[xx,cy+.38,za]]];N=len(P)
 f=[]
 for j in range(R-1):
  for i in range(M):
   a=j*M+i;b=j*M+(i+1)%M;c=a+M;d=b+M;f.extend([[a,c,b],[b,c,d]])
 for i in range(M):f.append([N-1,i,(i+1)%M])
 P=np.r_[P,U];f=np.asarray(f)
 f=np.r_[f,f[:,[0,2,1]]+N]
 a=(R-1)*M
 f=np.r_[f,[[a+i,a+i+N,a+(i+1)%M] for i in range(M)],[[a+(i+1)%M,a+i+N,a+(i+1)%M+N]for i in range(M)]]
 vol=np.einsum('ij,ij->i',P[f[:,0]],np.cross(P[f[:,1]],P[f[:,2]])).sum()/6
 if vol<0:f=f[:,[0,2,1]]
 grad=np.clip((P[:,2]-za)/max(rz,1),-.8,1)
 # pale translucent keratin, a small ivory free margin, no dark cutout.
 tip=smoothstep((grad-.56)/.44)
 color=np.array([238.,193.,179.])+tip[:,None]*[4,13,16]
 return P,f.astype(np.uint32),color

def add_showroom_toe_nails(v,f,rig,add,bi=None,pack=None):
 """Emit 10 closed sculpted nails. If rig indices+packer provided, assign
 rigid distal attachments by actual bone names to avoid lag on flexion.
 """
 result=[]
 for sg in [-1,1]:
  D,valid,xmin,zmin,step=_depth_raster(v,f,sg);cx=rig[str(sg)]['center'][0]
  for k in range(5):
   P,F,C=_closed_nail(cx,sg,k,rig,D,valid,xmin,zmin,step)
   pp=add('toe-nail'+str(sg)+'-'+str(k),P,F,C,'skin')
   if pp is not None and bi is not None and pack is not None:
    wi=np.zeros((len(P),4),np.uint16);ww=np.zeros((len(P),4),np.float32);wi[:,0]=bi['toe'+str(sg)+'_'+str(k)+'_1'];ww[:,0]=1.
    pp['si']=pack(wi);pp['sw']=pack(ww)
   result.append(pp)
 return result
