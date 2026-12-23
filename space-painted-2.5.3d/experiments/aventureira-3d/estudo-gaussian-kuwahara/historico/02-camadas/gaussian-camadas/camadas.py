"""Divide a captura original em camadas, mantém partes expostas e reconstrói somente regiões ocultas."""
import json,hashlib,gzip,base64
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation
from pathlib import Path
H=Path(__file__).resolve().parent;S=H.parent/'gaussian-aventureira';U=1.66/1396
raw=np.load(S/'splats.npy');counts=json.loads((S/'meta.json').read_text())['counts']
a={};k=0
for name,n in counts.items():a[name]=raw[k:k+n];k+=n
assert k==len(raw)
def yp(v):return 1699-v[:,1]/U
def interp(xs,ys):return PchipInterpolator(xs,ys,extrapolate=True)
# Derived from cross sections of the *captured* torso, then locally corrected for folds, belt and skirt.
# Width/radii in reference pixels. The belt and skirt are deliberately smaller in the mannequin.
Y=[548,565,585,610,650,700,750,800,850,900,950,985,1010,1030,1050]
RX=[63,102,116,119,107,101,94,91,104,120,128,125,123,112,78]
ZMIN=[-65,-75,-78,-76,-73,-67,-63,-62,-63,-72,-83,-82,-77,-68,-58]
ZMAX=[25,30,44,61,82,91,78,66,67,77,81,77,69,56,49]
rx=interp(Y,RX);zb=interp(Y,ZMIN);zf=interp(Y,ZMAX)
def surf(y,t):
 x=rx(y)*np.sin(t)
 # mild paired chest curvature; no anatomical intimate detail.
 z=(zb(y)+zf(y))*.5+(zf(y)-zb(y))*.5*np.cos(t)
 z+=np.maximum(np.cos(t),0)*np.exp(-((y-680)/65)**2)*7*np.exp(-((np.abs(x)-42)/28)**2)
 return np.stack([x,0*t+(1699-y),z],-1)*U
def skin_rgb(w,ys):
 # sample actual clean forearm pigment (rather than arbitrary face-color substitute).
 base=np.array([.795,.599,.511]);d=np.clip(w[:,2],-1,1)
 # directional pigments kept mild (light is baked into reference).
 f=.96+.10*d+.035*(-w[:,0])
 return np.clip(base[None,:]*f[:,None]+.017*np.exp(-((ys-675)/75)**2)[:,None],0,1)
def shell(f,y0,y1,dy=2.1,tag='skin',tone=None):
 arr=[]
 for y in np.arange(y0+.5,y1,dy):
  test=f(y,np.linspace(0,2*np.pi,48,endpoint=False))
  length=np.linalg.norm(np.roll(test,-1,axis=0)-test,axis=1).sum()
  n=max(10,int(length/(U*dy)));t=np.linspace(0,2*np.pi,n,endpoint=False)+(np.sin(y*2.399963)*.5+.5)*2*np.pi/n
  p=f(y,t);v0=f(y,t+np.pi/n)-f(y,t-np.pi/n);v1=f(min(y1,y+dy*.5),t)-f(max(y0,y-dy*.5),t)
  l0=np.maximum(1e-7,np.linalg.norm(v0,axis=1));u=v0/l0[:,None];v1-=u*np.sum(v1*u,axis=1)[:,None]
  l1=np.maximum(1e-7,np.linalg.norm(v1,axis=1));v=v1/l1[:,None];w=np.cross(u,v)
  ok=np.linalg.norm(w,axis=1)>.1;p,u,v,w,l0,l1=p[ok],u[ok],v[ok],w[ok],l0[ok],l1[ok]
  w/=np.linalg.norm(w,axis=1)[:,None]
  # theta direction x increasing at front, y decreases as reference y increases -> cross normal points inward: use outward for color.
  out=-w
  q=Rotation.from_matrix(np.stack([u,v,w],axis=-1)).as_quat()
  sc=np.stack([np.clip(l0,U*.7,U*dy*1.6)*.76,np.clip(l1,U*.7,U*dy*1.65)*.87,np.minimum(np.clip(l0,U*.7,U*dy*1.6),np.clip(l1,U*.7,U*dy*1.65))*.46],axis=1)
  if tone is None:rgb=skin_rgb(out,np.full(len(p),y))
  else:
   base=np.array(tone);f0=.92+.15*np.maximum(out[:,2],-.7)-.04*out[:,0]
   # subtle cloth knit and contact shadow, baked into garment splats only.
   grain=1+.025*np.sin(p[:,0]*2900)*np.sin(p[:,1]*2200)
   rgb=np.clip(base[None,:]*(f0*grain)[:,None],0,1)
  arr.append(np.concatenate([p,sc,q,rgb,np.ones((len(p),1))*.98],axis=1))
 return np.concatenate(arr).astype(np.float32)
# Preserve the radii information from the scan, but resample smoothed torso only where the original garment covered it.
body=shell(surf,548,1051,2.25)
# Extend hips into thighs that are hidden by skirt/shorts. Match visible thigh from scan at reference y=1135.
def thigh(s):
 v=a[f'leg{s}'];vy=yp(v);vv=v[np.abs(vy-1140)<4];xx=vv[:,0]/U;zz=vv[:,2]/U
 cxEnd=(xx.min()+xx.max())*.5*s;rEnd=(xx.max()-xx.min())*.5;zLo,zHi=zz.min(),zz.max()
 def f(y,t):
  cy=np.array([995,1015,1045,1085,1135,1150]);# match the two hidden thigh extensions to the measured original lower-thigh rings.
  cx=interp(cy,[65,68,73,76,cxEnd,cxEnd])(y)*s
  r=interp(cy,[49,55,61,57,rEnd,rEnd])(y)
  a0=interp(cy,[-58,-66,-67,-64,zLo,zLo])(y);b0=interp(cy,[60,66,65,62,zHi,zHi])(y)
  return np.stack([cx+r*np.sin(t),0*t+(1699-y),(a0+b0)/2+(b0-a0)/2*np.cos(t)],-1)*U
 return f
thighs={f'thigh{s}':shell(thigh(s),995,1140,2.3) for s in [-1,1]}
# New shirt: an independent 0.6-1.2 cm shell offset from torso, with genuine collar/hem openings.
def shirt(y,t):
 p=surf(y,t);offset=(7+3*np.sin((y-570)/278*np.pi))*U
 p[:,0]+=offset*np.sin(t);p[:,2]+=offset*np.cos(t)
 return p
shirt0=shell(shirt,549,855,2.25,tone=[.16,.47,.53])
ys=yp(shirt0);xs=abs(shirt0[:,0])/U
# curved neckline (front lower than back). Shoulders are preserved; shirt not a color mask on skin.
collar=550+38*np.exp(-(xs/45)**2)*(np.where(shirt0[:,2]>0,1,.42))
shirt0=shirt0[ys>collar]
# Hem/collar trims on separate pigments at actual cut edge.
yy=yp(shirt0);rr=abs(shirt0[:,0])/U;cc=550+38*np.exp(-(rr/45)**2)*np.where(shirt0[:,2]>0,1,.42)
trim=(yy>849)|(yy-cc<5);shirt0[trim,10:13]=[.09,.29,.34]
# Preserve upper-arm scan contours, duplicate as true sleeve shell and restyle. Covered band on arm is repainted in body by viewer.
def sleeve(s):
 v=a[f'arm{s}'];y=yp(v);v=v[(y>=561)&(y<=688)].copy();y=yp(v)
 # centers and radial directions per slice in original arm; offsets independent of underlying skin.
 keys=np.round(y,2)
 for yy in np.unique(keys):
  m=keys==yy;c=v[m,:3].mean(0);delta=v[m,:3]-c;delta[:,1]=0
  norm=np.maximum(np.linalg.norm(delta,axis=1),1e-6);v[m,:3]+=delta/norm[:,None]*(.007+.003*(yy-561)/127)
  v[m,3:6]*=1.12
 # own pigment; cuffs have a separate seam
 shade=.90+.14*np.cos(np.linspace(0,2*np.pi,len(v)))
 v[:,10:13]=np.clip(np.array([.16,.47,.53])*shade[:,None],0,1)
 v[y>682,10:13]=[.09,.29,.34]
 return v
# shorts waistband/seat overlap upper-thigh garment pieces. Hem and thigh openings have independent points.
def shortWaist(y,t):
 p=surf(y,t);p[:,0]+=.013*np.sin(t);p[:,2]+=.013*np.cos(t);return p
shorts0=shell(shortWaist,850,1053,2.3,tone=[.17,.22,.28]);ys=yp(shorts0);shorts0[ys<861,10:13]=[.11,.14,.19]
def shortLeg(s):
 def f(y,t):
  p=thigh(s)(y,t);off=.014+(.003*max(0,(y-1030)/90))
  p[:,0]+=off*np.sin(t);p[:,2]+=off*np.cos(t);return p
 v=shell(f,987,1120,2.3,tone=[.17,.22,.28]);v[yp(v)>1114,10:13]=[.10,.15,.20];return v
segments={'source':raw,'bodyTorso':body,**thighs,'shirtTorso':shirt0,'sleeve-1':sleeve(-1),'sleeve1':sleeve(1),'shortsWaist':shorts0,'shorts-1':shortLeg(-1),'shorts1':shortLeg(1)}
# store source unchanged plus only NEW parts, no duplicate head/body data on disk.
dt=np.dtype([('p','<i2',(3,)),('s','<u2',(3,)),('q','<i2',(4,)),('rgb','u1',(3,)),('alpha','u1')])
def packed(v):
 b=np.zeros(len(v),dt);b['p']=np.round(v[:,:3]*10000).astype('int16');b['s']=np.clip(np.round(v[:,3:6]*100000),1,65535).astype('uint16');b['q']=np.clip(np.round(v[:,6:10]*32767),-32767,32767).astype('int16');b['rgb']=np.clip(np.round(v[:,10:13]*255),0,255).astype('uint8');b['alpha']=np.round(v[:,13]*255).astype('uint8');return b
out=b''.join(packed(v).tobytes() for v in segments.values());(H/'camadas.b64').write_text(base64.b64encode(gzip.compress(out,6)).decode())
meta={'sourceSha256':hashlib.sha256((S/'splats.npy').read_bytes()).hexdigest(),'sourceCounts':counts,'segments':{k:len(v) for k,v in segments.items()},'sourceCount':len(raw),'unchangedOriginal':True,'unit':U,'note':'captured source unchanged, reconstructed obscured torso and thighs only; separate shirt and shorts shells.'};(H/'meta.json').write_text(json.dumps(meta))
print(meta,flush=True)
