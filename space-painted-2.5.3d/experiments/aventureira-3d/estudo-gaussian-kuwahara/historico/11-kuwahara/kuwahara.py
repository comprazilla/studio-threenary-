"""Kuwahara pigment reconstruction from the successful capture's rest-space field.
All filtering is offline; the renderer still receives one opaque 3D pigment volume.
Generalized eight octants in 3D; standard four quadrants on the angular head chart.
"""
from pathlib import Path
import numpy as np,base64,gzip,json
from scipy.ndimage import map_coordinates,uniform_filter,gaussian_filter
from PIL import Image
H=Path(__file__).resolve().parent;P=H.parent
src=json.loads((P/'gaussian-rbf-sem-contornos/field.json').read_text())
nx,ny,nz=src['n'];W,HH=src['width'],src['height'];cols=src['cols']
a=np.frombuffer(gzip.decompress(base64.b64decode(src['data'])),np.uint8).reshape(HH,W,3);a=np.cumsum(a,axis=1,dtype=np.uint8)
v=np.stack([a[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx] for z in range(nz)])
mask=np.any(v,axis=-1).astype(np.float32)
# Reduce the spacing from 2.4 to 3.6 reference units, retaining the same extent.
step=3.6; low=np.array(src['low']); nd=np.ceil((np.array(src['n'])-1)*src['step']/step).astype(int)+1
X=np.arange(nd[0])*step/src['step'];Y=np.arange(nd[1])*step/src['step'];Z=np.arange(nd[2])*step/src['step']
zz,yy,xx=np.meshgrid(Z,Y,X,indexing='ij');coords=np.stack([zz,yy,xx])
M=map_coordinates(mask,coords,order=1,mode='nearest')
V=np.stack([map_coordinates(v[:,:,:,i].astype(np.float32),coords,order=1,mode='nearest')/np.maximum(M,1e-7) for i in range(3)],-1)
valid=M>.45;V=np.clip(V,0,255).astype(np.float32);V[~valid]=0
del a,v,coords,zz,yy,xx,mask
m=valid.astype(np.float32)
# 3D Kuwahara: eight overlapping octants sharing the center.
# Each octant has a color mean and total variance; low-variance octants dominate.
def octants(A,m,r):
 size=r+1; # size 3 for radius 2, origin +/-1
 candidates=[-r//2,r//2] if r%2==0 else [-1,0]
 numerator=np.zeros_like(A);den=np.zeros(A.shape[:-1],np.float32)
 for z0 in candidates:
  for y0 in candidates:
   for x0 in candidates:
    origin=(z0,y0,x0)
    w=uniform_filter(m,size=size,origin=origin,mode='constant')
    mu=np.stack([uniform_filter(A[:,:,:,c]*m,size=size,origin=origin,mode='constant')/np.maximum(w,1e-6) for c in range(3)],-1)
    var=np.zeros_like(w)
    for c in range(3):
     second=uniform_filter((A[:,:,:,c]**2)*m,size=size,origin=origin,mode='constant')/np.maximum(w,1e-6)
     var+=np.maximum(0,second-mu[:,:,:,c]**2)
    # Soft generalized Kuwahara instead of discontinuous winner-take-all.
    weight=(w>.20)*w*w/(1+var/95)**2
    numerator+=mu*weight[:,:,:,None];den+=weight
 result=numerator/np.maximum(den[:,:,:,None],1e-7)
 return np.where(den[:,:,:,None]>1e-7,result,A)
K=octants(V,m,2)
# Keep captured small detail (nails/hands/feet) and fine shade signals in the mix.
y=low[1]+np.arange(nd[1])*step;x=abs(low[0]+np.arange(nd[0])*step)
ext=((x[None,None,:]>180)&(y[None,:,None]>945)) | (y[None,:,None]>1585)
amount=np.where(ext,.35,.76).astype(np.float32)
B=V*(1-amount[:,:,:,None])+K*amount[:,:,:,None]
B[~valid]=0;B=np.round(np.clip(B,0,255)).astype(np.uint8)
nz2,ny2,nx2=B.shape[:3];cols2=int(np.ceil(np.sqrt(nz2*ny2/nx2)));rows2=int(np.ceil(nz2/cols2));W2=nx2*cols2;H2=ny2*rows2
atlas=np.zeros((H2,W2,3),np.uint8)
for z in range(nz2):
 atlas[(z//cols2)*ny2:(z//cols2+1)*ny2,(z%cols2)*nx2:(z%cols2+1)*nx2]=B[z]
atlas[:,1:]-=atlas[:,:-1].copy()
data=base64.b64encode(gzip.compress(atlas.tobytes(),9)).decode()
f=dict(low=low.tolist(),step=step,n=[nx2,ny2,nz2],cols=cols2,rows=rows2,width=W2,height=H2,data=data,count=int(valid.sum()),source=src['source'],strong=src['strong'],method='soft generalized Kuwahara over 8 3D octants')
(H/'field.json').write_text(json.dumps(f,separators=(',',':')))
print('body',nx2*ny2*nz2,'vs',nx*ny*nz,'active',valid.sum(),'payload',len(data),flush=True)
# Head: existing rest-space pigment samples, not a new face or source PNG overlay.
F=np.asarray(Image.open(P/'gaussian-captura-rbf-hd/pigment-rbf-hd.png').convert('RGB'),np.float32)
# The input is the successfully refined pigment chart, not the original reference.
h,w=F.shape[:2];r=6;size=r+1
num=np.zeros_like(F);den=np.zeros((h,w),np.float32)
for iy in (-r//2,r//2):
 for ix in (-r//2,r//2):
  ori=(iy,ix,0)
  mean=uniform_filter(F,size=(size,size,1),origin=ori,mode=('nearest','wrap','nearest'))
  sq=uniform_filter(F*F,size=(size,size,1),origin=ori,mode=('nearest','wrap','nearest'))
  var=np.sum(np.maximum(0,sq-mean*mean),2)
  wi=1/(1+var/75)**2
  num+=mean*wi[:,:,None];den+=wi
oil=num/den[:,:,None]
# Quiet skin becomes painterly; high-gradient contours retain their source line.
lum=F@np.array([.2126,.7152,.0722],np.float32)
gy,gx=np.gradient(gaussian_filter(lum,1.1,mode=('nearest','wrap')))
edge=np.clip(np.hypot(gx,gy)/5,0,1)
mix=.76-.50*edge
res=np.clip(F*(1-mix[:,:,None])+oil*mix[:,:,None],0,255).astype(np.uint8)
# Use two-thirds linear resolution (44% the texture pixels) to test the lighter representation.
newW,newH=1536,1024
im=Image.fromarray(res).resize((newW,newH),Image.Resampling.LANCZOS);im.save(H/'oil-head.png')
rgb=np.asarray(im).copy();rgb[:,1:]-=rgb[:,:-1].copy()
payload=base64.b64encode(gzip.compress(rgb.tobytes(),9)).decode()
(H/'face.json').write_text(json.dumps(dict(width=newW,height=newH,data=payload),separators=(',',':')))
print('face',newW*newH,'vs',w*h,'payload',len(payload),flush=True)
