from pathlib import Path
import numpy as np,json,gzip,base64
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d,map_coordinates
from PIL import Image
H=Path(__file__).resolve().parent;F=H.parent/'gaussian-funcional';G=H.parent/'gaussian-aventureira'
m=json.loads((F/'funcional-meta.json').read_text());dt=np.dtype([('p','<i2',(3,)),('c','u1',(3,)),('role','u1'),('n','i1',(3,)),('sigma','u1'),('m','<i2',(3,))]);a=np.frombuffer(gzip.decompress(base64.b64decode((F/'funcional.b64').read_text())),dt)[:m['faceCount']]
a=a[a['role']!=12];p=a['p'].astype(float)/16;c=a['c'];roles=a['role'];W=62
# exactly same head sections used in the extraction, but re-pigmented with much finer spatial strokes
ys0=np.linspace(p[:,1].min()+.15,p[:,1].max()-.15,235);zc=[]
for y in ys0:
 q=p[np.abs(p[:,1]-y)<3];zc.append((q[:,2].min()+q[:,2].max())*.5 if len(q) else np.nan)
zc=np.array(zc);ok=np.isfinite(zc);zc=gaussian_filter1d(np.interp(ys0,ys0[ok],zc[ok]),2)
ang=np.arctan2(p[:,0],p[:,2]-np.interp(p[:,1],ys0,zc));rad=np.hypot(p[:,0],p[:,2]-np.interp(p[:,1],ys0,zc))
uv=np.stack([ang*W,p[:,1]],-1);uv3=np.concatenate([uv+[-2*np.pi*W,0],uv,uv+[2*np.pi*W,0]]);r3=np.tile(rad,3)
# fine UV paint bake from spatial deposition, independent of geometry simplification
height=768;width=1152;ys=np.linspace(ys0[0],ys0[-1],height);theta=np.linspace(-np.pi,np.pi,width,endpoint=False);Y,T=np.meshgrid(ys,theta,indexing='ij');q=np.stack([T.ravel()*W,Y.ravel()],1)
d,i=cKDTree(uv3).query(q,k=8);rr=r3[i];w=np.exp(-((d-d[:,0,None])/1.2)**2);mx=np.max(np.where(d<d[:,0,None]+1.5,rr,-1e6),axis=1);wr=w*np.exp(-((mx[:,None]-rr)/1.6)**2);R=((rr*wr).sum(1)/wr.sum(1)).reshape(Y.shape)
R=gaussian_filter1d(gaussian_filter1d(R,.9,axis=0),1.,axis=1,mode='wrap')
X=np.sin(T)*R;Z=np.cos(T)*R+np.interp(Y,ys0,zc)
# Existing pigments provide the side/back underpaint; clean the orbit from all eye/lash tags.
skin=(roles!=2)&(roles!=3)&(roles!=5);pp=p[skin];cc=c[skin];D,J=cKDTree(pp).query(np.stack([X,Y,Z],-1).reshape(-1,3),k=3)
weights=np.exp(-((D-D[:,0,None])/.75)**2);base=((cc[J]*weights[:,:,None]).sum(1)/weights.sum(1)[:,None]).reshape(height,width,3)
Fimg=np.asarray(Image.open(G/'frente.png').convert('RGB'),dtype=float)
def pix(x,y):
 return np.stack([map_coordinates(Fimg[:,:,ch],[y,x+531],order=1,mode='nearest') for ch in range(3)],-1)
front=pix(X,Y)
# Remove any baked eye pigment and lashes; sculpted eye patches will supply all visible eye paint.
orbital=np.zeros_like(X)
for e in m['marks']['eyes']:
 xx=np.array(e['x']);up=np.array(e['upper']);lo=np.array(e['lower'])
 top=np.interp(X,xx,up);bottom=np.interp(X,xx,lo)
 # include eyelashes without erasing measured eyebrows
 inner=np.clip((X-xx[0]+5)/5,0,1)*np.clip((xx[-1]+5-X)/5,0,1)
 band=np.clip((Y-(top-8))/4,0,1)*np.clip(((bottom+5)-Y)/4,0,1)
 mask=inner*band
 # interpolate direct skin pigments over the eye from either side of contour
 hi=pix(X,top-8.5);low=pix(X,bottom+7.0);mix=np.clip((Y-top+8)/(bottom-top+15),0,1)
 clean=hi*(1-mix[:,:,None])+low*mix[:,:,None]
 # cleaner epidermis, warm side shadow
 clean=.75*clean+.25*np.array([229,165,138])
 front=front*(1-mask[:,:,None])+clean*mask[:,:,None]
 base=base*(1-mask[:,:,None]*np.maximum(np.cos(T),0)[:,:,None])+clean*mask[:,:,None]*np.maximum(np.cos(T),0)[:,:,None]
 orbital=np.maximum(orbital,mask)
# Front pigment only on anterior surface, smoothly transitions to original side pigments.
f=np.clip((np.cos(T)-.12)/.57,0,1);f=f*f*(3-2*f)
# avoid projected outside background near silhouette
lum=front.mean(2);safe=np.clip((front[:,:,0]-front[:,:,2]-10)/32,0,1)*np.clip((lum-65)/45,0,1);inside=(np.abs(X)<65)&(Y>365)&(Y<498)&(np.cos(T)>.46);safe[inside]=1;f*=safe
paint=base*(1-f[:,:,None])+front*f[:,:,None]
# broad scalp strokes replace the projection seam on the crown without changing the measured skull.
scalp=np.clip((381-Y)/42,0,1)*(.45+.55*np.clip((.95-np.cos(T))/.8,0,1))
scalpTone=np.stack([219+10*np.cos(T)-7*np.sin(T),166+11*np.cos(T)-6*np.sin(T),144+10*np.cos(T)-6*np.sin(T)],-1)
paint=paint*(1-scalp[:,:,None])+scalpTone*scalp[:,:,None]
# join the neck colour under the jaw with a gradual spatial brush, not an abrupt band.
blend=np.clip((Y-492)/23,0,1)*np.clip((.80-np.cos(T))/.85,0,1)*.58
neckTone=np.stack([208+9*np.cos(T),150+8*np.cos(T),125+8*np.cos(T)],-1)
paint=paint*(1-blend[:,:,None])+neckTone*blend[:,:,None]

# Dorsal scalp receives coherent paint even where the two reference views do not observe the nape.
rear=np.clip((.30-np.cos(T))/.48,0,1);rear=rear*rear*(3-2*rear)
rearTone=np.stack([212+9*np.sin(T)**2-9*np.clip((Y-450)/65,0,1),157+7*np.sin(T)**2-7*np.clip((Y-450)/65,0,1),133+6*np.sin(T)**2-5*np.clip((Y-450)/65,0,1)],-1)
paint=paint*(1-rear[:,:,None])+rearTone*rear[:,:,None]
# maintain the color family of body and scalp, without flattening all facial shading 
paint=np.clip(paint,0,255).astype('uint8')
# texture data layout is a 3-D paint atlas, not the reference bitmap (no PNG in renderer)
rgba=np.empty((height,width,4),dtype='uint8');rgba[:,:,:3]=paint;rgba[:,:,3]=255
data=base64.b64encode(gzip.compress(rgba.tobytes(),6)).decode()
# Build spatial eye curves from actual source eye points; nearest max z and contour shape. 
allf=np.frombuffer(gzip.decompress(base64.b64decode((F/'funcional.b64').read_text())),dt)[:m['faceCount']]
P=allf['p'].astype(float)/16;Role=allf['role'];eyes=[]
for e in m['marks']['eyes']:
 xx=np.array(e['x']);up=np.array(e['upper']);lo=np.array(e['lower']);cx,cy,rx,ry=e['iris'];mask=((P[:,0]<0)==(cx<0))&np.isin(Role,[2,3]);pts=P[mask];tree=cKDTree(pts[:,:2]);q=[]
 for i,x in enumerate(np.linspace(xx[0],xx[-1],65)):
  a0=np.interp(x,xx,up);b0=np.interp(x,xx,lo)
  for t in np.linspace(0,1,25):
   y=a0+(b0-a0)*t;d,j=tree.query([x,y],k=7);zz=np.max(pts[j[d<d[0]+1.5],2]);q.append([x,y,float(zz)+.38])
 # raise eye paint only enough to clear the already extracted native orbital skin.
 o=json.loads((H.parent/'gaussian-rig-malha/bound.json').read_text())[0]
 b=gzip.decompress(base64.b64decode(o['data']));surface=np.frombuffer(b,'<f4',o['vertices']*3).reshape(-1,3).copy();surface[:,1]=1699-surface[:,1];surface=surface[surface[:,2]>45]
 qq=np.array(q);dist,ii=cKDTree(surface[:,:2]).query(qq[:,:2],k=4);qq[:,2]=np.maximum(qq[:,2],surface[ii,2].max(1)+.8);q=qq.tolist()
 eyes.append({'x':xx.tolist(),'upper':up.tolist(),'lower':lo.tolist(),'iris':e['iris'],'grid':q,'nu':65,'nv':25})
(H/'face-paint.json').write_text(json.dumps({'width':width,'height':height,'ymin':float(ys0[0]),'ymax':float(ys0[-1]),'ys':ys0.tolist(),'zc':zc.tolist(),'data':data,'eyes':eyes},separators=(',',':')))
Image.fromarray(paint).resize((768,512)).save(H/'atlas-preview.jpg')
print('paint',len(data),'eye meshes',len(eyes),flush=True)
