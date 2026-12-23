from pathlib import Path
import json,base64,gzip,numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-repintura';F=H.parent/'gaussian-rig-malha'
m=json.loads((P/'face-paint.json').read_text());m['oldEyes']=m['eyes']
# Trace the visible eye aperture from the actual original front sheet (pixel coordinates).
# Lashes are outside this sclera boundary.
marks=[
 {'x':[478,481,485,490,495,500,505,509,513],'upper':[411,408.8,406.3,404.5,404.2,405.0,407.6,411.5,416.3],'lower':[411,415.0,417.6,419.0,419.7,419.7,419.1,417.8,416.3],'iris':[495.3,410.6,8.5,9.65]},
 {'x':[549.3,553,558,563,568,573,578,582,585.2],'upper':[416.6,411.5,406.5,404.8,403.8,404.5,406.3,408.8,409.5],'lower':[416.6,418.2,419.2,420.0,419.9,419.4,417.8,414.6,409.5],'iris':[567.6,410.7,8.6,9.7]}
]
o=json.loads((F/'bound.json').read_text())[0];b=gzip.decompress(base64.b64decode(o['data']));n=o['vertices'];v=np.frombuffer(b,'<f4',n*3).reshape(-1,3).copy();v[:,1]=1699-v[:,1];i=np.frombuffer(b,'<u4',offset=n*15).reshape(-1,3)
tri=v[i];tri=tri[tri[:,:,2].mean(1)>48];cent=tri[:,:,:2].mean(1);tree=cKDTree(cent)
def exact_z(xy,fb):
 # projected triangle intersections, not nearest paint blobs. Use the outermost actual surface.
 dd,idx=tree.query(xy,k=45); t=tri[idx]
 a=t[:,:,0,:2];p=t[:,:,1,:2]-a;q=t[:,:,2,:2]-a;r=xy[:,None,:]-a
 det=p[:,:,0]*q[:,:,1]-p[:,:,1]*q[:,:,0];valid=abs(det)>1e-7;de=np.where(valid,det,1)
 u=(r[:,:,0]*q[:,:,1]-r[:,:,1]*q[:,:,0])/de;vv=(p[:,:,0]*r[:,:,1]-p[:,:,1]*r[:,:,0])/de
 valid&=(u>=-.0001)&(vv>=-.0001)&(u+vv<=1.0001)
 z=t[:,:,0,2]+u*(t[:,:,1,2]-t[:,:,0,2])+vv*(t[:,:,2,2]-t[:,:,0,2]);z=np.where(valid,z,-999).max(1)
 return np.where(z>-900,z,fb)
new=[]
for k,(mark,e) in enumerate(zip(marks,m['oldEyes'])):
 x=np.array(mark['x'])-531;upper=PchipInterpolator(x,mark['upper']);lower=PchipInterpolator(x,mark['lower']);xx=np.linspace(x[0],x[-1],65)
 top=upper(xx);bottom=lower(xx);iris=mark['iris'].copy();iris[0]-=531
 U,V=np.meshgrid(np.linspace(0,1,65),np.linspace(0,1,25),indexing='ij');xnew=np.broadcast_to(xx[:,None],U.shape);ynew=top[:,None]+V*(bottom-top)[:,None]
 g=np.array(e['grid']);old=g.reshape(65,25,3);oldxy=old[:,:,:2].reshape(-1,2)
 surf=exact_z(oldxy,(old[:,:,2]-.8).ravel()).reshape(U.shape)
 # correct placement: cover the recessed orbital skin by a fraction of a pixel rather than an arbitrary inflated shell
 z=surf+.20-.42*np.sin(np.pi*U)*np.sin(np.pi*V)
 grid=np.stack([xnew,ynew,z],axis=-1).reshape(-1,3)
 new.append({'x':xx.tolist(),'upper':top.tolist(),'lower':bottom.tolist(),'iris':iris,'grid':grid.tolist(),'nu':65,'nv':25})
 print(k,'old opening',e['x'][-1]-e['x'][0],max(np.array(e['lower'])-np.array(e['upper'])),'new',x[-1]-x[0],max(bottom-top),'iris',iris[2:])
m['eyes']=new
(H/'face-corrected.json').write_text(json.dumps(m,separators=(',',':')))
# Proof of exact aperture trace (original reference pixels, orange new and cyan previous raw contour).
im=Image.open(H.parent/'gaussian-aventureira/frente.png').convert('RGB');box=(460,391,602,434);sc=8;out=im.crop(box).resize(((box[2]-box[0])*sc,(box[3]-box[1])*sc),Image.Resampling.LANCZOS);d=ImageDraw.Draw(out)
def pos(x,y):return ((x+531-box[0])*sc,(y-box[1])*sc)
for old,e in zip(m['oldEyes'],m['eyes']):
 for key in ['upper','lower']:
  d.line([pos(x,y) for x,y in zip(old['x'],old[key])],fill='#55dadd',width=2)
  d.line([pos(x,y) for x,y in zip(e['x'],e[key])],fill='#ffd166',width=3)
 cx,cy,rx,ry=e['iris'];d.ellipse([pos(cx-rx,cy-ry),pos(cx+rx,cy+ry)],outline='#ffd166',width=2)
out.save(H/'medidas-olho.jpg',quality=95)
