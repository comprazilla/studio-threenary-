"""Two-reference direct Gaussian initialization. No original Aventureira model, mesh, vertices or rig loaded."""
from pathlib import Path
import numpy as np,json,hashlib
from PIL import Image
from scipy.ndimage import distance_transform_edt,gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation
H=Path(__file__).resolve().parent
F=np.array(Image.open(H/'frente.png').convert('RGB'));P=np.array(Image.open(H/'perfil.png').convert('RGB'))
MF=np.array(Image.open(H/'frente-mask.png'))>0;MP=np.array(Image.open(H/'perfil-mask.png'))>0
def fill(im,m):
 from scipy.ndimage import binary_erosion
 clean=binary_erosion(m,iterations=4)
 ix=distance_transform_edt(~clean,return_distances=False,return_indices=True);return im[ix[0],ix[1]]
F=fill(F,MF);P=fill(P,MP)
def runs(m,y):
 row=m[int(np.clip(round(y),0,len(m)-1))];e=np.flatnonzero(np.diff(np.r_[False,row,False].astype(int)));return list(zip(e[::2],e[1::2]-1))
def bounds(m,y):
 r=runs(m,y);return (r[0][0],r[-1][1]) if r else (531,532)
# Data-dependent mask profiles. Only manually define partitions where front/profile overlaps.
xy=[];profiles={}
def smooth_curve(y,v,sig=1.2):
 return PchipInterpolator(y,gaussian_filter1d(np.array(v,float),sig),extrapolate=True)
def add_profile(name,y0,y1,fn):
 yy=np.arange(y0,y1+1,dtype=float);v=np.array([fn(y) for y in yy]);
 if name.startswith('leg'):
  from scipy.ndimage import median_filter
  v=median_filter(v,size=(7,1))
 profiles[name]=(y0,y1,[smooth_curve(yy,v[:,i],1.1 if name=='head' else 1.7) for i in range(4)])
def side(y):
 a,b=bounds(MP,y+3 if y<335 else y);return a-536,b-536
def front(y):return tuple(np.array(bounds(MF,y))-531)
# Head and ear partitions only from image silhouette. Ear bulges removed from skull profile.
def head(y):
 l,r=front(y);a,b=side(y)
 if 405<y<460:
  # smooth skull outline across external auricles (width inferred from neighboring visible skull).
  cap=np.interp(y,[405,416,434,450,460],[73,71,68,64,61])
  l=max(l,-cap);r=min(r,cap)
 if y>474:
  cap=np.interp(y,[474,480,490,499,505,510,512],[56,51,42,29,20,9,.9]);l=max(l,-cap);r=min(r,cap)
  a=max(a,np.interp(y,[474,480,490,500,508,512],[-35,-26,-9,12,32,50]))
  b=max(b,a+1)
 if y<315:
  cap=np.interp(y,[301,304,309,315],[1,18,32,44]);l=max(l,-cap);r=min(r,cap)
 return l,r,a,b
add_profile('head',301,512,head)
def ears(s):
 def ear(y):
  l,r=front(y);outer=r if s>0 else l;inner=s*np.interp(y,[409,420,440,454],[69,64,63,63])
  lo,hi=sorted([inner,outer]);mid=(lo+hi)/2
  # approximate ear attachment and thickness (profile ear centered at u=535 in source).
  return lo,hi,-7-(hi-lo)*.45,-7+(hi-lo)*.7
 return ear
for s in [-1,1]:add_profile('ear'+str(s),407,453,ears(s))
def neck(y):
 l,r=front(y);a,b=side(y)
 cap=np.interp(y,[470,490,513,535,549,565],[31,35,38,45,64,95])
 if y<517:
  b=min(b,np.interp(y,[470,480,490,496,505,515,517],[-4,3,16,23,27,32,34]))
 return max(l,-cap),min(r,cap),a,b
add_profile('neck',470,571,neck)
# Torso partition measured from the front sheet: armpit/arm separation; beyond y710 use actual central connected component.
def torso(y):
 rr=runs(MF,y);l,r=front(y);a,b=side(y)
 cap=np.interp(y,[548,565,585,610,650,695,720,750],[64,112,128,126,115,107,101,100])
 if y<735:return max(l,-cap),min(r,cap),a,b
 if rr:
  c=min(rr,key=lambda q:abs((q[0]+q[1])/2-531));l,r=c[0]-531,c[1]-531
 return l,r,a,b
add_profile('torso',548,1125,torso)
# Arms: projected front bounds from each connected component, visible profile skin gives depth estimates.
def arm(s):
 def ff(y):
  rr=runs(MF,y);l,r=front(y)
  outer=r if s>0 else l
  if y<728:
   w=np.interp(y,[560,575,600,650,700,728],[8,38,70,77,72,65]);lo,hi=sorted([outer,outer-s*w])
  else:
   c=(rr[-1] if s>0 else rr[0]);lo,hi=c[0]-531,c[1]-531
   if (lo+hi)*s<180: # missing narrow fingertips in a few rows
    lo=outer-4 if s>0 else outer;hi=outer if s>0 else outer+4
  # Profile arm depth centers traced from exposed skin region, in profile coordinate.
  cz=np.interp(y,[560,620,700,800,900,1000,1090],[-21,-23,-19,-10,7,22,23])
  rz=max(2,(hi-lo)*.42)
  return lo,hi,cz-rz,cz+rz
 return ff
for s in [-1,1]:add_profile('arm'+str(s),560,1094,arm(s))
def leg(s):
 def fn(y):
  rr=[(max(370,i),min(690,j)) for i,j in runs(MF,y) if j>370 and i<690 and min(690,j)-max(370,i)>15]
  a,b=side(y)
  # Drop disconnected fingers and tiny segmentation fragments, selecting leg on its own side.
  candidates=[(max(531 if s>0 else 360,i),min(700 if s>0 else 531,j)) for i,j in rr]
  candidates=[(i,j) for i,j in candidates if j-i>=2]
  if candidates:
   row=max(candidates,key=lambda x:x[1]-x[0]);l,r=row[0]-531,row[1]-531
  else:l,r=(-95,-94) if s<0 else (94,95)
  if y<1120:
   # Legs emerge under the skirt, not from separately visible fingers.
   l=max(l,-133 if s<0 else 18);r=min(r,-18 if s<0 else 133)
  return l,r,a,b
 return fn
for s in [-1,1]:add_profile('leg'+str(s),1090,1699,leg(s))
# Sampling ellipsoidal longitudinal shells DIRECTLY as Gaussian centers, no triangulation or surface mesh.
def point(name,y,t):
 y0,y1,cs=profiles[name];y=np.clip(y,y0,y1)
 l,r,a,b=[c(y) for c in cs];rx=max(.7,(r-l)/2);rz=max(.7,(b-a)/2)
 x=(l+r)/2+rx*np.sin(t);z=(a+b)/2+rz*np.cos(t)
 if name=='head':
  # Localize visible nose tip to central nasal ridge instead of extruding it across the whole cheek.
  frontness=np.maximum(np.cos(t),0);normx=np.sin(t)
  ridge=np.interp(y,[395,415,429,442,451,461,474,490,512],[0,2,9,16,13,2,5,0,0])
  z-=ridge*(1-np.exp(-((x/17)**2)))*frontness
  # Separate visible orbital recess from cheek. Shapes from reference eye position.
  eye=5*np.exp(-((y-414)/11)**2)*np.exp(-((np.abs(x)-37)/15)**2)*frontness
  z-=eye
 return np.stack([x,0*t+(1699-y),z],axis=-1)
def sample_rgb(im,x,y):
 x=np.clip(x,0,im.shape[1]-1.001);y=np.clip(y,0,im.shape[0]-1.001)
 x0=np.floor(x).astype(int);y0=np.floor(y).astype(int);fx=(x-x0)[:,None];fy=(y-y0)[:,None]
 return ((1-fx)*(1-fy)*im[y0,x0]+fx*(1-fy)*im[y0,x0+1]+(1-fx)*fy*im[y0+1,x0]+fx*fy*im[y0+1,x0+1])
def make(name):
 y0,y1,cs=profiles[name];head=name=='head' or name.startswith('ear')
 step=1.1 if head else 2.5
 if name.startswith('arm'):step=1.9
 if name.startswith('leg'):step=2.65
 result=[]
 for y in np.arange(y0+.5,y1,step):
  l,r,a,b=[c(y) for c in cs];rx=max(.7,(r-l)/2);rz=max(.7,(b-a)/2)
  n=max(10,int(np.ceil(np.pi*(3*(rx+rz)-np.sqrt(max(0,(3*rx+rz)*(rx+3*rz))))/step)))
  t=np.linspace(0,2*np.pi,n,endpoint=False)+(0.5+0.5*np.sin(y*2.399963))*2*np.pi/n
  dtheta=2*np.pi/n
  pos=point(name,y,t);xt=point(name,y,t+dtheta*.5)-point(name,y,t-dtheta*.5);yt=point(name,y+step*.5,t)-point(name,y-step*.5,t)
  lx=np.linalg.norm(xt,axis=1);lx=np.maximum(lx,.4);u=xt/lx[:,None];v=yt-u*np.sum(yt*u,axis=1)[:,None];ly=np.maximum(.4,np.linalg.norm(v,axis=1));v=v/ly[:,None];w=np.cross(u,v);nn=np.linalg.norm(w,axis=1)
  good=nn>.1
  if not np.any(good):continue
  pos,u,v,w,lx,ly,t=pos[good],u[good],v[good],w[good],lx[good],ly[good],t[good]
  w=w/np.linalg.norm(w,axis=1)[:,None];rot=Rotation.from_matrix(np.stack([u,v,w],axis=2)).as_quat()
  fx=531+pos[:,0];px=536+pos[:,2];yy=np.full(len(pos),y)
  cf=sample_rgb(F,fx,yy);cp=sample_rgb(P,px,yy)
  # visibility-aware blend, no copying a premade material. Back is unobserved and uses profile color.
  ang=np.abs(np.sin(t));mix=np.clip((ang-.62)/.32,0,1);mix=mix*mix*(3-2*mix);back=np.cos(t)<0;mix=np.where(back,np.maximum(mix,.80),mix)
  if name.startswith('arm'):mix*=.30 # profile arm overlaps tunic; trust frontal skin.
  if name=='torso':
   mix*=.45 # profiled arm obscures part of torso
   # Reject occluding skin tone over a dark/teal garment. Beige drape is already visible in the frontal source.
   skinP=(cp[:,0]>cp[:,1]*1.14)&(cp[:,1]>cp[:,2]*1.07)&(cp[:,0]>100)
   skinF=(cf[:,0]>cf[:,1]*1.14)&(cf[:,1]>cf[:,2]*1.07)&(cf[:,0]>100)
   mix=np.where(skinP & ~skinF,0,mix)
   if y>750:mix=np.where(skinP,0,mix)
   # Side arm cannot be treated as skirt color, preserve observed front textile instead.
   if y>865 and y<1100:mix*=.2
  if name.startswith('ear'):mix*=.35
  if name=='head' and 395<y<490:
   mix=np.where(np.cos(t)>0,np.clip((ang-.80)/.20,0,1),mix)
  col=cf*(1-mix[:,None])+cp*mix[:,None]
  # Avoid front/projected eyes/lips on far side: backwards facing pigment receives profile-only.
  if name=='head':col[back]=cp[back]
  scales=np.stack([np.clip(lx,.7,step*1.8)*(.76 if head else .83),np.clip(ly,.7,step*1.65)*(.84 if head else .90),np.minimum(np.clip(lx,.7,step*1.8),np.clip(ly,.7,step*1.65))*.48],axis=1)
  # native world coordinate in metres, 1.66m from head to ground
  meter=1.66/1396.
  result.append(np.concatenate([pos*meter,scales*meter,rot,col/255,np.full((len(pos),1),.97)],axis=1))
 a=np.concatenate(result).astype(np.float32);return a
allarr=[];counts={}
for name in profiles:
 arr=make(name);counts[name]=len(arr);allarr.append(arr);print(name,len(arr),flush=True)
out=np.concatenate(allarr);assert np.isfinite(out).all()
# 14 floats/point: xyz, scale xyz, quaternion xyzw, rgb, opacity.
np.save(H/'splats.npy',out)
print('Total',len(out),out.shape)
meta={'method':'direct anisotropic Gaussian initialization from two silhouette masks and original pixel samples; no existing 3D data used; no triangle extraction','counts':counts,'total':len(out),'sourceSha256':{n:hashlib.sha256((H/(n+'.png')).read_bytes()).hexdigest() for n in ['frente','perfil']},'limits':'Back/occlusions inferred; direct initialization only, no trained 3DGS optimizer; no hair because input is bald.'}
(H/'meta.json').write_text(json.dumps(meta,indent=2))
