from pathlib import Path
import json,base64,gzip,numpy as np
from scipy.spatial import cKDTree
D=Path(__file__).parent
trace=json.load(open(D/'eye-measure.json'))
v5=json.load(open(D/'Sora-oil-data.json'));v4=json.load(open(D/'Sora-face-data.json'))
S=v5['scale'];FLOOR=v5['floor']
def dec(v,t):return np.frombuffer(gzip.decompress(base64.b64decode(v)),t).copy()
def enc(v):return base64.b64encode(gzip.compress(np.ascontiguousarray(v).tobytes(),9,mtime=0)).decode()
def p0(m):
 q=(np.cumsum(dec(m['p'],np.uint16).reshape(3,-1).astype(np.uint64),axis=1)%65536)
 return (q*np.asarray(m['pq']['step'])[:,None]+np.asarray(m['pq']['lo'])[:,None]).T
def getpos(m):
 p=p0(m)
 if 'headPatch' in m:
  h=m['headPatch'];p[dec(h['ids'],np.uint16)]+=dec(h['d'],np.int16).reshape(-1,3)*h['scale']
 return p
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
m=v5['meshes'][0]; original=getpos(v4['meshes'][0]);p=original.copy()
x=p[:,0]/S/.985;y=FLOOR-p[:,1]/S;z=p[:,2]/S;sx=256+x/.424;sy=115+(y-104)/.424
rx=256+abs(sx-256)
pr=(700-np.interp(rx,[292,301,310,319,329,340,350,361,373],[572,579,583,587,591,596,602,619,633]))*.424*.985
retract=np.zeros(len(p))
for name,t in trace.items():
 X=np.array(t['x']);t_=np.interp(sx,X,t['top']);b_=np.interp(sx,X,t['bottom'])
 # opening and one small margin only; not broad elliptical mask.
 w=sm((sx-X[0]+2)/4)*sm((X[-1]+2-sx)/4)*sm((sy-t_+5)/6)*sm((b_+4-sy)/5)*sm((z-23)/10)
 retract+=np.minimum(3.2,np.maximum(0,z-pr+.65))*w
p[:,2]-=retract*S
delta=p-p0(m);h=m['headPatch'];ids=np.flatnonzero(np.max(abs(delta),axis=1)>1e-7);h.update(ids=enc(ids.astype(np.uint16)),d=enc(np.rint(delta[ids]/h['scale']).astype(np.int16)),count=len(ids))
fg=v5['lipSurface'];xp=fg['x0']+np.arange(fg['w'])*fg['dx'];yp=fg['y0']+np.arange(fg['h'])*fg['dy'];X,Y=np.meshgrid(xp,yp)
q=p.copy()/S;q[:,1]=FLOOR-q[:,1];q=q[(q[:,2]>23)&(q[:,1]>172)&(q[:,1]<291)&(abs(q[:,0])<64)]
dist,ii=cKDTree(q[:,:2]).query(np.c_[X.ravel(),Y.ravel()],k=7);w=1/(dist+.1)**2;w/=w.sum(1,keepdims=True);fg['z']=enc((q[ii,2]*w).sum(1).astype(np.float32))
v5['eyeMeasurement']=trace
v5['eyeCorrection']={'method':'pixel-classified independent aperture contours and outer ink traced separately; no stretching to fit broad eye','orbitVertices':int(np.sum(retract>.05)),'skinVertexCount':len(p)}
(D/'Sora-measured-data.json').write_text(json.dumps(v5,separators=(',',':')))
print(v5['eyeCorrection'])
