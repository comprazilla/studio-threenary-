"""Feather the color across the previously clothed upper thigh.
The old test extrapolated the source only at the shorts hem, leaving a color band
when the mannequin is exposed. Here blend between observed adjacent pigment rows.
"""
from pathlib import Path
import numpy as np,json,gzip,base64
from scipy.spatial import cKDTree
H=Path(__file__).resolve().parent;src=H.parent/'gaussian-rbf-sem-linhas/field.json'
f=json.loads(src.read_text());nx,ny,nz=f['n'];W,HH=f['width'],f['height'];cols=f['cols']
buf=np.frombuffer(gzip.decompress(base64.b64decode(f['data'])),np.uint8).reshape(HH,W,3)
a=np.cumsum(buf,axis=1,dtype=np.uint8)
v=np.stack([a[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx] for z in range(nz)])
valid=np.any(v,axis=3);zz,yy,xx=np.where(valid)
coords=np.column_stack([xx,yy,zz])*f['step']+np.asarray(f['low'])
c=v[zz,yy,xx].astype(float);p=coords
# Continuous spatial extrapolation from the coherent upper-body row and actual bare thigh.
top=(p[:,1]>=1015)&(p[:,1]<=1035)&(np.abs(p[:,0])<155)
bottom=(p[:,1]>=1195)&(p[:,1]<=1218)&(np.abs(p[:,0])<155)
def samples(mask,q):
 t=cKDTree(p[mask][:,[0,2]]);d,j=t.query(q[:,[0,2]],k=18,workers=4)
 w=np.exp(-((d-d[:,:1])/6.5)**2);w/=w.sum(1,keepdims=True)
 return (c[mask][j]*w[:,:,None]).sum(1)
m=(p[:,1]>1015)&(p[:,1]<1220)&(np.abs(p[:,0])<165)
q=p[m];t=np.clip((q[:,1]-1030)/178,0,1);t=t*t*(3-2*t)
upper=samples(top,q);lower=samples(bottom,q);coat=upper*(1-t[:,None])+lower*t[:,None]
# meet the untouched row smoothly at both ends of the band.
def smooth(a,b,x):
 z=np.clip((x-a)/(b-a),0,1);return z*z*(3-2*z)
w=smooth(1015,1040,q[:,1])*(1-smooth(1190,1220,q[:,1]))
w*=1-smooth(140,165,np.abs(q[:,0]))
v[zz[m],yy[m],xx[m]]=np.round(c[m]*(1-w[:,None])+coat*w[:,None]).astype(np.uint8)
atlas=np.zeros((HH,W,3),np.uint8)
for z in range(nz):atlas[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx]=v[z]
atlas[:,1:]-=atlas[:,:-1].copy();f['data']=base64.b64encode(gzip.compress(atlas.tobytes(),9)).decode()
(H/'field.json').write_text(json.dumps(f,separators=(',',':')))
print('blended upper thigh samples',m.sum(),'payload',len(f['data']))
