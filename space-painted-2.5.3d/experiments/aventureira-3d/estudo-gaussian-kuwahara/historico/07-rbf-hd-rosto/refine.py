"""Preserve the capture's pigment field; deposit smaller, edge-aware RBFs in its rest-space chart.
No new face, eye, silhouette, garment, source image or model is introduced.
"""
from pathlib import Path
import numpy as np, json, gzip,base64
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, minimum_filter
from PIL import Image
H=Path(__file__).resolve().parent
C=json.loads((H.parent/'gaussian-olhos-correcao/face-corrected.json').read_text())
h,w=C['height'],C['width']
p=np.frombuffer(gzip.decompress(base64.b64decode(C['data'])),np.uint8).reshape(h,w,4)[:,:,:3].astype(np.float32)
# sharpen only gradients already present in the capture; no invented texture
def blur(a,s):return gaussian_filter(a,(s,s,0),mode=('nearest','wrap','nearest'))
l=p@np.array([.2126,.7152,.0722],np.float32)
dy,dx=np.gradient(gaussian_filter(l,1.1,mode=('nearest','wrap')))
strength=np.hypot(dx,dy)
# Fine and mid-scale pigment restoration, bounded by existing local palette.
detail=.90*(p-blur(p,1.6))+.55*(p-blur(p,4.2))
factor=np.clip((strength-0.32)/3.2,0,1)
# Soft skin shading is deliberately protected; strong edges receive more reconstruction.
pr=p+np.clip(detail,-23,23)*(.22+.78*factor[:,:,None])
lo=minimum_filter(p,size=(9,9,1),mode=('nearest','wrap','nearest'))
hi=maximum_filter(p,size=(9,9,1),mode=('nearest','wrap','nearest'))
pr=np.clip(pr,lo,hi).astype(np.float32)
# The old capture has abrupt seams at the temple and chart boundary. 
# Fuse only the external transition zone using an extended anisotropic pigment footprint.
# The actual nose, lips, eyes, brows and central cheek capture remain intact.
yy,xx=np.meshgrid(np.arange(h),np.arange(w),indexing='ij')
xabs=np.abs(xx-w/2)
threshold=np.where(yy<270,120,np.where(yy<450,172,188))
threshold=gaussian_filter(threshold.astype(np.float32), (10,0),mode='nearest')
feather=np.clip((xabs-threshold)/38,0,1)
feather=feather*feather*(3-2*feather)
lateral=gaussian_filter(p,(10,18,0),mode=('nearest','wrap','nearest'))
pr=(pr*(1-feather[:,:,None]*.83)+lateral*(feather[:,:,None]*.83)).astype(np.float32)

# 2x axes = four times the spatial deposits. Angular coordinate is periodic.
scale=2;Hh=h*scale;Ww=w*scale
q=np.empty((Hh,Ww,3),np.uint8)
# Rest-chart distances are scaled to local physical sizes of head surface:
# angle*estimated local radius, vertical position in original world units.
ys=np.linspace(C['ymin'],C['ymax'],h)
rad=62*np.sqrt(np.maximum(.06, 1-((ys-(C['ymin']+C['ymax'])/2)/(0.60*(C['ymax']-C['ymin'])))**2))
dyunit=(C['ymax']-C['ymin'])/h
for y0 in range(0,Hh,48):
 y1=min(Hh,y0+48)
 y,x=np.meshgrid((np.arange(y0,y1)+.5)/scale-.5,(np.arange(Ww)+.5)/scale-.5,indexing='ij')
 i=np.floor(y).astype(int);j=np.floor(x).astype(int)
 yi=np.clip(i,0,h-1);r=np.interp(y, np.arange(h),rad)
 # A smooth source interpolant seeds color similarities but contributes no new hue.
 guide=np.stack([map_coordinates(pr[:,:,c],[y,x],order=1,mode='grid-wrap') for c in range(3)],-1)
 # Override the vertical boundaries (only angular axis may wrap).
 edge=(y<0)|(y>h-1)
 if edge.any():
  for c in range(3):guide[:,:,c][edge]=map_coordinates(pr[:,:,c],[np.clip(y[edge],0,h-1),x[edge]],order=1,mode='grid-wrap')
 acc=np.zeros_like(guide);den=np.zeros_like(y,dtype=np.float32)
 for a in (-1,0,1,2):
  for b in (-1,0,1,2):
   ii=np.clip(i+a,0,h-1);jj=(j+b)%w
   col=pr[ii,jj];dist2=((y-(i+a))*dyunit)**2+((x-(j+b))*r*2*np.pi/w)**2
   # Compact local RBF, with a range barrier to avoid crossing lip/brow pigment boundaries.
   weight=np.exp(-dist2/(.72*dyunit)**2)*np.exp(-np.sum((col-guide)**2,axis=-1)/(19**2*3))
   acc+=col*weight[:,:,None];den+=weight
 rbf=acc/np.maximum(den[:,:,None],1e-9)
 # Retain thin lines and monotonicity at subpixel positions through the guide.
 out=.78*rbf+.22*guide
 q[y0:y1]=np.round(np.clip(out,0,255)).astype(np.uint8)
# RGB storage (alpha constant); PNG losslessly compressed then decoded into THREE data texture.
Image.fromarray(q).save(H/'pigment-rbf-hd.png',optimize=True)
print('old',h*w,'RBF',Hh*Ww,'size', (H/'pigment-rbf-hd.png').stat().st_size)
print('source-anchor mean absolute difference',np.abs(q.reshape(h,2,w,2,3).mean((1,3))-p).mean())
# diagnostic enlarged atlas crops
Image.fromarray(p.astype('uint8')).save(H/'capture.png')
