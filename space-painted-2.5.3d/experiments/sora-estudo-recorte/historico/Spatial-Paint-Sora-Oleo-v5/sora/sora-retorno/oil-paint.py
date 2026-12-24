"""V5: canonical eye aperture and local, edge-preserving spatial oil pigment.
Repaints every native mesh, independently of the screen or viewer orientation."""
import json,gzip,base64
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
D=Path(__file__).parent
d=json.load(open(D/'Sora-face-data.json')); S=d['scale']; FLOOR=d['floor']
def dec(v,t):return np.frombuffer(gzip.decompress(base64.b64decode(v)),t).copy()
def enc(v):return base64.b64encode(gzip.compress(np.ascontiguousarray(v).tobytes(),9,mtime=0)).decode()
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def getpos(m):
 q=(np.cumsum(dec(m['p'],np.uint16).reshape(3,-1).astype(np.uint64),axis=1)%65536)
 p=(q*np.asarray(m['pq']['step'])[:,None]+np.asarray(m['pq']['lo'])[:,None]).T
 if 'headPatch' in m:
  h=m['headPatch'];p[dec(h['ids'],np.uint16)]+=dec(h['d'],np.int16).reshape(-1,3)*h['scale']
 return p
def indices(m):return (np.cumsum(dec(m['i'],np.uint16).astype(np.uint64))%65536).reshape(-1,3).astype(int)
def normals(p,f):
 n=np.zeros(p.shape); fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for k in range(3):np.add.at(n,f[:,k],fn)
 return n/np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
def quantile(c,src,dst):
 # piecewise measured transfer, with individual channel mapping but same ref sample ranks
 return np.stack([np.interp(c[:,i],src[:,i],dst[:,i]) for i in range(3)],1)
def paint(m,p,c):
 kind=m['kind'];x,y,z=p.T; sy=FLOOR-y/S
 if kind in ['skin','head']:
  # unify head and body base to front/back references; warmer shaded zones, consistent tone throughout.
  if kind=='skin':
   w=smooth((sy-293)/36)
   # existing body mid tone [240,212,193], reference [253,225,205].
   dst=c + w[:,None]*np.array([11,12,11])
   X=abs(x/S);Z=z/S
   # Polychromatic skin deposits, as in the drawing (not lines or UV projection).
   # Soft transition under the chin, warm knees and elbow; front and rear get paint.
   neck=np.exp(-((sy-300)/20)**2)*np.exp(-(X/26)**2)*smooth((Z+19)/38)
   cheek=np.exp(-((X-32)/15)**2-((sy-240)/17)**2)*smooth((Z-24)/25)
   elbow=np.exp(-((sy-470)/31)**2-((X-148)/40)**2)
   knee=np.exp(-((sy-832)/24)**2)*smooth((72-X)/40)*smooth((Z+2)/31)
   calf=np.exp(-((sy-922)/66)**2)*smooth((-Z-21)/27)
   ankle=np.exp(-((sy-1060)/18)**2)*smooth((Z+38)/36)
   warm=np.minimum(1,cheek*.65+elbow*.32+knee*.68+ankle*.30)
   shade=np.minimum(1,neck*.65+calf*.36)
   dst+=warm[:,None]*np.array([-2,-8,-8])+shade[:,None]*np.array([-12,-17,-18])
   # face already close: do not recolour eye margins as if generic skin.
   # keep light pigment modulation over the back, palms and ankle.
   return np.clip(dst,0,255)
  return c
 if m['name']=='top':
  base=quantile(c,np.array([[20,35,80],[40,64,131],[45,72,145],[51,81,164],[95,130,210]]),
   np.array([[21,39,91],[29,55,122],[55,92,177],[60,98,185],[96,130,213]]))
  X=abs(x/S);Z=z/S
  front=smooth((Z-18)/35)
  # broad underside pigment arc across the curved cloth, not a drawn seam.
  band=np.exp(-((sy-(418-.11*X))/10.5)**2)*front*smooth((80-X)/24)
  side=smooth((X-39)/29)*smooth((sy-349)/39)*smooth((471-sy)/37)
  fold=np.exp(-((sy-(455-.18*X))/7)**2)*front*smooth((X-22)/25)
  base+=band[:,None]*np.array([-19,-29,-43])+side[:,None]*np.array([-6,-10,-17])+fold[:,None]*np.array([-5,-8,-12])
  return np.clip(base,0,255)
 if m['name']=='shorts':
  return quantile(c,np.array([[12,22,30],[31,51,67],[45,67,84],[66,89,106],[108,130,159]]),
   np.array([[17,27,40],[34,53,74],[57,80,105],[70,91,116],[112,133,160]]))
 if kind=='hair':
  # Preserve deep creases and highlights, lift purple-blue midtone toward actual drawing.
  return quantile(c,np.array([[15,14,26],[39,38,67],[61,59,96],[72,70,110],[123,115,164],[220,211,250]]),
   np.array([[22,20,37],[42,38,67],[80,77,115],[87,85,124],[130,119,169],[223,212,250]]))
 return c
def oil(p,f,c,kind):
 # Standard Kuwahara principle: choose a low-variance sector; implement on the local
 # tangent surface, with geodesic-friendly distance and normal rejection. Not screen blur.
 n=normals(p,f)
 guide=np.zeros_like(n);guide[:,1]=1
 guide[np.abs(n[:,1])>.88]=[1,0,0]
 t=np.cross(n,guide);t/=np.maximum(1.e-8,np.linalg.norm(t,axis=1,keepdims=True));b=np.cross(n,t)
 tree=cKDTree(p);dist,ii=tree.query(p,k=36,workers=-1)
 delta=p[ii]-p[:,None,:];u=(delta*t[:,None,:]).sum(2);v=(delta*b[:,None,:]).sum(2)
 same=np.maximum(0,np.sum(n[ii]*n[:,None,:],2));w0=np.exp(-2.0*(dist/np.maximum(dist[:,[-1]],.0004))**2)*smooth((same-.60)/.35)
 # protect geometry islands and material boundaries; each mesh handled separately.
 # Four overlapping directional sectors select the most coherent pigment neighborhood.
 mus=[];vars=[]
 for su,sv in [(1,1),(-1,1),(-1,-1),(1,-1)]:
  a=np.maximum(.001,dist[:,[-1]]*.33)
  w=w0*smooth(.5+su*u/a)*smooth(.5+sv*v/a);w[:,0]+=.28
  z=w.sum(1,keepdims=True);mu=(c[ii]*w[:,:,None]).sum(1)/np.maximum(z,1e-8)
  variance=((c[ii]-mu[:,None,:])**2*w[:,:,None]).sum((1,2))/np.maximum(z[:,0],1e-8)
  mus.append(mu);vars.append(variance)
 mus=np.stack(mus,1);var=np.stack(vars,1)
 # Generalized soft minimum avoids sharp discontinuities between strokes.
 score=(var+36)**-1.8;cc=(mus*score[:,:,None]).sum(1)/score.sum(1,keepdims=True)
 strength={'skin':.53,'head':.47,'hair':.48,'cloth':.57}.get(kind,.5)
 # leave high contrast details on hair / seams visible, avoid rounded cartoon blur.
 return np.clip(c*(1-strength)+cc*strength,0,255)
# local eye orbit relief: preserve skull topology, retract only under aperture.
m=d['meshes'][0];p=getpos(m);x=p[:,0]/S/.985;y=FLOOR-p[:,1]/S;z=p[:,2]/S
sx=256+x/.424;sy=115+(y-104)/.424
ex=np.array([292,301,310,319,329,340,350,361,373])
edgeTop=np.array([384,377,372,369,369,370,372,375,379])
edgeBot=np.array([384,397,404,408,409,407,402,392,379])
rx=256+abs(sx-256)
top=np.interp(rx,ex,edgeTop);bottom=np.interp(rx,ex,edgeBot)
mid=(top+bottom)/2;half=np.maximum(1,(bottom-top)/2)
distance=abs(sy-mid)/half
profile=(700-np.interp(rx,ex,[572,579,583,587,591,596,602,619,633]))*.424*.985
mask=smooth((rx-290)/6)*smooth((375-rx)/6)*smooth((1.45-distance)/.50)*smooth((z-23)/10)
retract=np.maximum(0,z-profile+.75)*mask
retract=np.minimum(retract,3.4)
p[:,2]-=retract*S
# add orbital correction to previous patch (same quantization).
original=getpos(m)
h=m['headPatch'];ids=dec(h['ids'],np.uint16);d0=np.zeros(p.shape)
d0[ids]=dec(h['d'],np.int16).reshape(-1,3)*h['scale']
d0+=p-original;ids=np.flatnonzero(np.max(abs(d0),axis=1)>1e-8)
qd=np.rint(d0[ids]/h['scale']).astype(np.int16)
h.update(ids=enc(ids.astype(np.uint16)),d=enc(qd),count=len(ids))
# refresh local face surface after orbit carve, so lids taper into intact skin.
fg=d['lipSurface'];xp=fg['x0']+np.arange(fg['w'])*fg['dx'];yp=fg['y0']+np.arange(fg['h'])*fg['dy'];X,Y=np.meshgrid(xp,yp)
q=p.copy()/S;q[:,1]=FLOOR-q[:,1];q=q[(q[:,2]>23)&(q[:,1]>172)&(q[:,1]<291)&(abs(q[:,0])<64)]
dist,ii=cKDTree(q[:,:2]).query(np.c_[X.ravel(),Y.ravel()],k=7);w=1/(dist+.10)**2;w/=w.sum(1,keepdims=True);fg['z']=enc((q[ii,2]*w).sum(1).astype(np.float32))
log=[]
for m in d['meshes']:
 p=getpos(m);c=dec(m['c'],np.uint8).reshape(-1,3).astype(float)
 ca=np.rint(paint(m,p,c)).clip(0,255).astype(np.uint8);co=np.rint(oil(p,indices(m),ca.astype(float),m['kind'])).astype(np.uint8)
 m['c']=enc(co);m['calibrated']=enc(ca)
 log.append(dict(mesh=m['name'],vertices=len(c),oldMedian=np.median(c,0).tolist(),newMedian=np.median(co,0).tolist(),oilMeanAbs=float(np.mean(abs(co.astype(float)-ca.astype(float))))))
d['oilStudy']={'method':'Kuwahara 3D, 36 neighbors, tangent sectors with normal and distance rejection, 4 soft variance-minimizing sectors, calibrated native pigment','reference':['view0 face sheet','view2 front body','view3 rear body'],'eyesOrbitRecessVertices':int(np.sum(retract>.05)),'meshes':log}
(D/'Sora-oil-data.json').write_text(json.dumps(d,separators=(',',':')))
print(json.dumps(d['oilStudy'],indent=2))
