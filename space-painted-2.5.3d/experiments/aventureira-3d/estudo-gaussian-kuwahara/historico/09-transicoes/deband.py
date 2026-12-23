"""Normalized 3-D pigment reconstruction: no chart cutoffs, no hard voxel transition."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,binary_dilation
import json,base64,gzip
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-captura-rbf-integral'
f=json.loads((P/'field.json').read_text());nx,ny,nz=f['n'];W,HH=f['width'],f['height'];cols=f['cols']
a=np.frombuffer(gzip.decompress(base64.b64decode(f['data'])),np.uint8).reshape(HH,W,3)
a=np.cumsum(a,axis=1,dtype=np.uint8)
vol=np.stack([a[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx] for z in range(nz)])
valid=np.any(vol,axis=3)
mask=valid.astype(np.float32)
# normalized convolution prevents the empty 3D lattice from leaking black into the skin.
w=gaussian_filter(mask,1.05,mode='constant');w2=gaussian_filter(mask,2.25,mode='constant')
near=binary_dilation(valid,iterations=1)
ys=f['low'][1]+np.arange(ny)*f['step']
xs=f['low'][0]+np.arange(nx)*f['step']
y=ys[None,:,None];x=np.abs(xs)[None,None,:]
# Keep the tiny existing high contrast pigments (finger/toe nails) as sharp as possible.
ext=((x>185)&(y>967))|(y>1640)
joint=np.maximum(np.exp(-((y-941)/17)**2)*(x>180),np.exp(-((y-1596)/17)**2))
amount=np.where(ext,.26,.78)
# only use the wider kernel around the wrists and ankles, not the sculpted knees.
mix=joint*.76
out=np.zeros_like(vol)
for c in range(3):
 v=vol[:,:,:,c].astype(np.float32)
 s=gaussian_filter(v,1.05,mode='constant')/np.maximum(w,1e-7)
 b=gaussian_filter(v,2.25,mode='constant')/np.maximum(w2,1e-7)
 col=(v*(1-amount)+s*amount)*(1-mix)+b*mix
 col=np.where(valid,col,s)
 out[:,:,:,c]=np.where(near,np.clip(np.round(col),0,255),0).astype(np.uint8)
# Preserve hue/low frequency but eliminate grid noise; report only active cells.
d=np.abs(vol[valid].astype(float)-out[valid].astype(float))
print('original active',valid.sum(),'expanded',near.sum(),'mean delta',d.mean(),'max',d.max())
atlas=np.zeros((HH,W,3),np.uint8)
for z in range(nz):
 atlas[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx]=out[z]
atlas[:,1:]-=atlas[:,:-1].copy()
f['data']=base64.b64encode(gzip.compress(atlas.tobytes(),9)).decode();f['count']=int(near.sum())
(H/'field.json').write_text(json.dumps(f,separators=(',',':')))
print('payload',len(f['data']))
