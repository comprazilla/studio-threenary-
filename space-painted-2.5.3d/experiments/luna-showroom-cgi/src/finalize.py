"""Luna post-capture: integral spatial pigment, reference-calibrated illumination,
independent layered clothes/shoes/hair, actual fresh body. No old asset read."""
import json,gzip,base64,time,numpy as np
from pathlib import Path
from PIL import Image
from scipy.ndimage import map_coordinates,distance_transform_edt,gaussian_filter,binary_closing,binary_fill_holes
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from scipy.optimize import least_squares
from scipy.sparse import coo_matrix
import sys
sys.path.insert(0,str(Path('showroom-feet').resolve()));sys.path.insert(0,str(Path('showroom-hands').resolve()))
from hands_showroom import replace_hands,hand_regions,add_hand_nails
from toe_articulation import toe_rig_joints,bone_names,append_toe_weights,add_showroom_toe_nails
R=Path.cwd();T=time.perf_counter();M=json.load(open('capture/meta.json'));S=M['scale'];FLOOR=M['floor'];CX=580;Z0=560
A=np.load('capture/splats.npy');G=np.load('capture/regions.npy');p=A[:,:3]/S;p[:,1]=FLOOR-p[:,1];C=A[:,10:13]*255
F=np.array(Image.open(next(Path('front').glob('*'))).convert('RGB'),float);P=np.array(Image.open(next(Path('side').glob('*'))).convert('RGB'),float);H=np.array(Image.open(next(Path('hair').glob('*'))).convert('RGB'),float)
D=np.load('showroom-feet/body.npz');v=D['v'].copy();f=D['f'].copy();parts=[]
footRig=json.load(open('showroom-feet/toe-rig.json'))
pack=lambda a:base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),5)).decode()
def sm(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def g(x,w):return np.exp(-(x/w)**2)
def normal(v,f):
 n=np.zeros_like(v);a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
 for k in range(3):np.add.at(n,f[:,k],a)
 return n/np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-10)
def read(im,x,y):return np.stack([map_coordinates(im[:,:,k],[y,x],order=1,mode='nearest')for k in range(3)],1)
def field(im,m):
 _,ix=distance_transform_edt(~m,return_indices=True);return im[tuple(ix)]
def world(v):
 a=v.copy();a[:,1]=FLOOR-a[:,1];return a*S
def colorlin(c):q=np.clip(c/255,0,1);return np.where(q<=.04045,q/12.92,((q+.055)/1.055)**2.4)
def enc(q):q=np.clip(q,0,1);return np.where(q<=.0031308,12.92*q,1.055*q**(1/2.4)-.055)*255
def grid(n,m,wrap=True):
 ar=[]
 for j in range(n-1):
  for k in range(m if wrap else m-1):
   a=j*m+k;b=j*m+(k+1)%m;c=a+m;d=b+m;ar.extend([(a,b,c),(b,d,c)])
 return np.asarray(ar,'u4')
def add(name,v,f,c,kind,attach=None,base=None,norms=None):
 v=np.asarray(v,'f4');f=np.asarray(f,'u4');c=np.uint8(np.clip(np.rint(c),0,255));w=world(v).astype('f4');f=f[:,[0,2,1]]
 p0={'name':name,'kind':kind,'p':pack(w),'i':pack(f),'c':pack(c),'vertices':len(w),'triangles':len(f)}
 if base is not None:p0['cBeforeOil']=pack(np.uint8(np.clip(np.rint(base),0,255)))
 if norms is not None:p0['n']=pack(norms.astype('f4'))
 if attach is not None:p0['attachI']=pack(attach[0].astype('u4'));p0['attachW']=pack(attach[1].astype('f4'))
 parts.append(p0)
 return p0
# source masks, no pigment from backdrop or eyes in skin.
fy,fx=np.indices(F.shape[:2]);r,gg,b=F.transpose(2,0,1)
skin=(r>153)&(r-gg>6)&(r-b>13)
eye=((fx>499)&(fx<561)|(fx>596)&(fx<665))&(fy>294)&(fy<336)
brow=((fx>500)&(fx<568)|(fx>597)&(fx<664))&(fy>277)&(fy<295)
mouth=(abs(fx-580)<28)&(abs(fy-384)<11)
skinFace=skin&~(eye|brow|mouth)&(fy<470)
FS=field(F,skin);FF=field(F,skinFace);distFace=distance_transform_edt(skinFace);distSkin=distance_transform_edt(skin)
pr,pg,pb=P.transpose(2,0,1);SKP=(pr>153)&(pr-pg>6)&(pr-pb>13)
PS=field(P,SKP)
# Accumulated Maia quality gate: round the chin apex locally and fair neck
# front to the actual side curve. Do not rescale head/eyes.
x0,y0,z0=v.T.copy()
chin=g(x0,13)*g(y0-422,7)*sm((z0-58)/20);v[:,1]-=4.6*chin;v[:,0]*=1+.095*g(y0-414,10)*sm((z0-55)/30)
# Under-jaw transition and front neck: original side contour x575 at y435,
# no isolated bulge caused by overlapping head/neck Gaussian shells.
# Actual side photo max x by row: [593,591,590,588,586,585,583,583...].
# Correct the original mesh against measured *difference*, not a guessed neck.
# The visible lateral auricle has a small real concha with intact helix,
# sculpted in X (lateral), not a frontal painted blotch.
earDent=3.8*g(y0-324,15)*g(z0+13,12)*sm((abs(x0)-83)/12)*(y0>301)*(y0<351)
v[:,0]-=np.sign(x0)*earDent
# Skin underneath sneakers is an inferred anatomical envelope; prevent it
# protruding through separately sculpted shoe. Preserve the exposed ankle.
from refine_anatomy import refine
footPreserve=v[:,1]>1780;originalFeet=v[footPreserve].copy()
v=refine(v,f,p,G);v[footPreserve]=originalFeet
v,f,hand_data=replace_hands(v,f,M)
M['hand_landmarks']=hand_data
# Relax actual topology at throat/wrist, preserving region transition and fingers.
E0=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);a0,b0=E0.T;ew=1/np.maximum(.7,np.linalg.norm(v[a0]-v[b0],axis=1));Q0=coo_matrix((np.r_[ew,ew],(np.r_[a0,b0],np.r_[b0,a0])),shape=(len(v),len(v))).tocsr();dd=np.maximum(np.asarray(Q0.sum(1)).ravel(),1e-7)
xx,yy,zz=v.T;fair=g(yy-454,29)*g(xx,64)*(1-sm((zz-42)/35))+g(yy-966,12)*sm((abs(xx)-250)/41)*sm((984-yy)/14)
v0=v.copy()
for _ in range(15):v+=.48*fair[:,None]*(Q0@v/dd[:,None]-v)
delta=v-v0;norm0=np.linalg.norm(delta,axis=1);v=v0+delta*np.minimum(1,5.5/np.maximum(norm0,1e-8))[:,None]
# Showroom: use measured neck section rather than patching repeated local bumps.
from showroom_neck import reshape_neck,repaint_neck
v=reshape_neck(v,f)
np.savez_compressed('results/body-showroom.npz',v=v,f=f)
# Geometry fairing normals in head region; retain nose relief and ear rim.
N=normal(v,f);Nw=N*np.array([1,-1,1])
E=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);aa,bb=E.T
Q=coo_matrix((np.ones(len(E)*2),(np.r_[aa,bb],np.r_[bb,aa])),shape=(len(v),len(v))).tocsr();den=np.maximum(np.asarray(Q.sum(1)).ravel(),1e-8)
for _ in range(11):
 Nw=.59*Nw+.41*(Q@Nw)/den[:,None];Nw/=np.maximum(1e-9,np.linalg.norm(Nw,axis=1)[:,None])
# outward orientation in world from signed volume (input oriented solid).
if np.median(np.sum(Nw*(world(v)-world(v).mean(0)),axis=1))<0:Nw=-Nw
x,y,z=v.T
# Truthful source direct colour measurement on mutually visible forehead and cheek.
rgb=read(F,CX+x,y);L=colorlin(rgb)@np.array([.2126,.7152,.0722])
sel=(z>35)&(Nw[:,2]>.60)&(((y>168)&(y<287)&(abs(x)<84))|((y>337)&(y<379)&(abs(x)>17)&(abs(x)<70))|((y>431)&(y<465)&(abs(x)<45)))&(rgb[:,0]>190)&(rgb[:,0]>rgb[:,1]+4)
# Maia robust irradiance fit with global unknown lighting, bounded to prevent over-correction.
key=np.array([-.20,.64,.75]);key/=np.linalg.norm(key);fill=np.array([.51,.16,.70]);fill/=np.linalg.norm(fill)
B=np.c_[np.ones(len(v)),np.maximum(0,Nw@key),np.maximum(0,Nw@fill)]
baseline=max(.3,float(np.median(L[sel])) if sel.any() else .65)
coef=least_squares(lambda a:np.r_[B[sel]@a-L[sel]/baseline,.55*(a-[.61,.36,.06])],x0=[.61,.36,.06],bounds=([.30,.26,0],[.82,.90,.25]),loss='soft_l1',f_scale=.12).x
# Frontal setup represents the reference. Fit scale is normalized by median lit normal.
cal= (B@coef);cal/=np.median(cal[sel]) if sel.any() else 1.
coeff=coef/(np.median(B[sel]@coef) if sel.any() else 1)
fit_samples=int(sel.sum());print('fit',coeff.tolist(),'samples',fit_samples,flush=True)
def inverse(c,n,strength=1):
 # solve per vertex albedo relative to the estimated frontal light, preserve chroma globally.
 sh=coeff[0]+coeff[1]*np.maximum(0,n@key)+coeff[2]*np.maximum(0,n@fill)
 lin=colorlin(c)/np.clip(1+(sh[:,None]-1)*strength,.55,1.5);lin/=np.maximum(1.,lin.max(1))[:,None];return enc(lin)
# fresh Gaussian pigment spatial donor query; skip garments, hair, eyes
warm=(C[:,0]>C[:,2]+12)&(C[:,0]>C[:,1]+3)&(C[:,0]>145);head=(G=='head')|(G=='neck')|np.char.startswith(G,'ear')
uu=CX+p[:,0];yy=p[:,1];eyeP=(((uu>499)&(uu<561))|((uu>596)&(uu<665)))&(yy>294)&(yy<336)
ok=warm&~(head&eyeP&(p[:,2]>24));kd=cKDTree(p[ok])
def pigment(v0):
 d,ii=kd.query(v0,k=12,workers=2);w=np.exp(-((d-d[:,:1])/4.5)**2);w/=w.sum(1)[:,None];return (C[ok][ii]*w[:,:,None]).sum(1)
c=pigment(v);pal=np.median(F[skinFace&(fy>220)&(fy<270)&(fx>520)&(fx<640)],axis=0)
# confidence excludes background, eye/liner, hidden skull; normal-aware blending.
sf=read(FF,CX+x,y);sb=read(FS,CX+x,y)
face=(y<442)&(abs(x)<107);vf=sm((z-8)/42)*sm((Nw[:,2]+.08)/.60)*sm(map_coordinates(distFace,[y,CX+x],order=1,mode='nearest')/4.2)*face
vb=sm((z+18)/56)*sm((Nw[:,2]+.1)/.68)*sm(map_coordinates(distSkin,[y,CX+x],order=1,mode='nearest')/7.)*(~face)
c=c*(1-.92*vf[:,None])+sf*.92*vf[:,None];c=c*(1-.68*vb[:,None])+sb*.68*vb[:,None]
# Smooth local reconstructed pigment where the reference light casts abrupt
# shadow from the chin. Keep its native skin hue, and let dynamic light provide
# shape-dependent contrast (the observed underside is not a grey photo patch).
neckMask=sm((y-422)/12)*(1-sm((y-483)/14))*g(x,64)
neckTarget=pal+np.array([-13.,-19.,-17.]);c=c*(1-.40*neckMask[:,None])+neckTarget*.40*neckMask[:,None]
# Wrist reference includes a dark watch strap; skin underneath must not stay grey.
wrist=g(y-979,38)*sm((abs(x)-250)/45);c=c*(1-.70*wrist[:,None])+pal*.70*wrist[:,None]
# Integral skin repaint: use a common warm body pigment, and controlled source
# residuals everywhere. Garment masks only guide confidence, never appear as bands.
bodyTone=np.array([251.,197.,170.])
bodyShading=bodyTone[None,:]+np.array([5.,7.,6.])[None,:]*np.clip(Nw[:,2:3],-.7,1)
bodyTarget=bodyShading.copy()
# Preserve subtle body-region coloration, deliberately independent of clothes.
bodyTarget+=g(y-1390,55)[:,None]*np.array([-2.,-7.,-8.])*sm((z+15)/50)[:,None]
bodyTarget+=g(y-757,88)[:,None]*np.array([0.,-2.,-2.])*sm((z+15)/65)[:,None]
bodyBlend=sm((y-446)/67)*.52
unseen=np.maximum(sm((y-453)/36)*sm((728-y)/36)*sm((160-abs(x))/26),sm((y-812)/38)*sm((1115-y)/41)*sm((207-abs(x))/26))
bodyBlend=np.maximum(bodyBlend,.95*unseen)
c=c*(1-bodyBlend[:,None])+bodyTarget*bodyBlend[:,None]
footPaint=sm((y-1760)/75);footPal=bodyTone+np.array([-1,-4,-4]);c=c*(1-footPaint[:,None])+footPal*footPaint[:,None]
# avoid baked bands on back, moderate actual captured RGB not erase blush.
back=sm((-z+25)/90);c=c*(1-.22*back[:,None])+pal*(.22*back[:,None])
# true spatial oil neighbours tangent normals; preserve features by small blend.
def oil(v,c,n):
 tree=cKDTree(v);out=c.copy()
 for i in range(0,len(v),3000):
  j=min(len(v),i+3000);d,k=tree.query(v[i:j],k=28,workers=2);dv=v[k]-v[i:j,None];nn=n[i:j];t=np.cross(nn,[0,1,0]);bad=np.linalg.norm(t,axis=1)<.2;t[bad]=np.cross(nn[bad],[1,0,0]);t/=np.maximum(np.linalg.norm(t,axis=1)[:,None],1e-9);t2=np.cross(nn,t);ang=np.arctan2(np.sum(dv*t2[:,None],2),np.sum(dv*t[:,None],2));ww=np.exp(-(d/5.0)**2)*sm((np.sum(n[k]*nn[:,None],2)-.55)/.4);cc=c[k];num=np.zeros((j-i,3));den=np.zeros(j-i)
  for q in range(4):
   wt=ww*np.clip((np.cos(ang-(q+.5)*np.pi/2)+.18)/1.18,0,1)**2;wt[:,0]=.7;d0=wt.sum(1);mu=(cc*wt[:,:,None]).sum(1)/d0[:,None];var=((cc-mu[:,None])**2*wt[:,:,None]).sum((1,2))/d0;a=(1+var/90)**-2;num+=mu*a[:,None];den+=a
  out[i:j]=.35*c[i:j]+.65*num/den[:,None]
 return out
oilC=oil(v,c,Nw)
# Anatomical region ownership derived from *fresh* Gaussian deposits.
# A torso vertex cannot be displaced by an arm just because it has similar x.
_,mi=cKDTree(p).query(v,k=5,workers=2);region=hand_regions(v,hand_data,G[mi[:,0]])
is_arm=np.char.startswith(region,'arm')|np.char.startswith(region,'hand')|np.char.startswith(region,'finger')
# 45-bone semantic weights, source-space anatomical proximity only, smooth joint bands.
names=['root','torso','head']
for sg in [-1,1]:
 names += ['upper'+str(sg),'lower'+str(sg),'hand'+str(sg),'thigh'+str(sg),'shin'+str(sg),'foot'+str(sg)]
 for k in range(5):
  for j in range(3):names.append('digit'+str(sg)+'_'+str(k)+'_'+str(j))
names+=bone_names(footRig)
bi={n:i for i,n in enumerate(names)};WI=np.zeros((len(v),4),np.uint16);WW=np.zeros((len(v),4),np.float32)
def setrow(i,ws):
 a=sorted([(k,w)for k,w in ws.items()if w>1e-6],key=lambda p:-p[1])[:4];d=sum(w for _,w in a)or 1
 for j,(k,w) in enumerate(a):WI[i,j]=bi[k];WW[i,j]=w/d
hand_data=M['hand_landmarks']
def nearseg(p,a,b):
 d=b-a;k=np.clip(np.dot(p-a,d)/max(1e-7,np.dot(d,d)),0,1);return np.linalg.norm(p-(a+k*d)),k
for i,(xx,yy,zz) in enumerate(v):
 sg=-1 if xx<0 else 1;Sg=str(sg);reg=region[i];ax=abs(xx)
 if yy<471:
  q=1-sm((yy-418)/56);setrow(i,{'head':q,'torso':1-q});continue
 if is_arm[i]:
  armw=max(sm((yy-470)/92)*sm((ax-80)/53),sm((ax-100)/65)*sm((yy-463)/38))
  if yy>590:armw=1.
  lower=sm((yy-711)/90);hand=sm((yy-950)/57)
  if reg.startswith('finger'):
   k=int(reg.split('_')[-1]);handpts=hand_data[0 if sg<0 else 1][2][k];r=np.array(handpts)-[580,0,560];q=np.array([xx,yy,zz]);dist=[nearseg(q,r[j],r[j+1]) for j in range(3)];j=min(range(3),key=lambda i:dist[i][0]);u=dist[j][1]
   if j==0:setrow(i,{'hand'+Sg:1-sm((u+.07)/.62),'digit'+Sg+'_'+str(k)+'_0':sm((u+.07)/.62)})
   elif j==1:setrow(i,{'digit'+Sg+'_'+str(k)+'_0':1-sm(u/.72),'digit'+Sg+'_'+str(k)+'_1':sm(u/.72)})
   else:setrow(i,{'digit'+Sg+'_'+str(k)+'_1':1-sm(u/.68),'digit'+Sg+'_'+str(k)+'_2':sm(u/.68)})
  else:setrow(i,{'torso':1-armw,'upper'+Sg:armw*(1-lower),'lower'+Sg:armw*lower*(1-hand),'hand'+Sg:armw*lower*hand})
  continue
 if yy>980:
  thigh=sm((yy-980)/115);knee=sm((yy-1325)/140);foot=sm((yy-1789)/68)
  setrow(i,{'torso':1-thigh,'thigh'+Sg:thigh*(1-knee),'shin'+Sg:thigh*knee*(1-foot),'foot'+Sg:thigh*knee*foot});continue
 # shoulder blend rounded top, never let lateral waist/chest inherit arm.
 if yy<590 and ax>102:
  aw=.22*sm((ax-102)/45)*sm((yy-479)/69);setrow(i,{'torso':1-aw,'upper'+Sg:aw})
 else:setrow(i,{'torso':1})
# Smooth influence weights at transitions using connected topology only.
# Make raised arms and deep squat less polygonal at the socket.
dense=np.zeros((len(v),len(names)),np.float32)
for j in range(4):np.add.at(dense,(np.arange(len(v)),WI[:,j]),WW[:,j])
zone=np.maximum.reduce([.80*g(y-525,63)*sm((abs(x)-75)/50),.55*g(y-750,37)*is_arm,.55*g(y-990,26)*is_arm,.68*g(y-1030,85)*(~is_arm),.52*g(y-1395,75)*(~is_arm)])
for _ in range(12):dense+=.48*zone[:,None]*((Q@dense)/den[:,None]-dense)
WI=np.argsort(-dense,axis=1)[:,:4].astype(np.uint16)
WW=np.take_along_axis(dense,WI,axis=1);WW/=np.maximum(1e-8,WW.sum(1)[:,None])
WW=WW.astype(np.float32)
WI,WW=append_toe_weights(v,WI,WW,bi,footRig)
# garment field from actual coverage, shape and observed source top.
ax=abs(x);front=sm((z+12)/61)
neckfront=462+93*np.sqrt(np.maximum(0,1-(ax/86)**2));neckback=464+35*np.sqrt(np.maximum(0,1-(ax/86)**2))
upper=neckfront*front+neckback*(1-front)
upper=np.maximum(upper,464+120*sm((ax-91)/43))
lim=np.interp(y,[456,490,530,565,610,650,700,716],[95,116,132,141,139,130,112,104])
topfield=np.minimum.reduce([y-upper,710+5*front-y,(lim+5-ax)*2.2]);topfield=np.maximum(topfield,np.minimum.reduce([y-595,710+5*front-y,(155-ax)*2]));topfield=np.where(is_arm& (y>525),-20,topfield);strap=np.minimum.reduce([y-458,555-y,(ax-61)*2,(122-ax)*2]);strap=np.where((~is_arm)|(y<507),strap,-35);topfield=np.maximum(topfield,strap)
waist=829+15*front+9*(1-sm((ax-45)/75));hem=1091-11*sm((ax-153)/28)
shortfield=np.minimum.reduce([y-waist,hem-y,(np.interp(y,[827,875,925,985,1040,1092],[135,155,175,193,203,202])-ax)*2]);shortfield=np.where(is_arm,-30,shortfield)
under=np.maximum(sm(topfield/7),sm(shortfield/7));sv=v.copy()
# Skin and anime pigments share the same continuous mesh and rig, not a flat PNG.
skinAlbedo,neckAlbedo=repaint_neck(v,Nw,inverse(oilC,Nw,.95))
baseAlbedo,_=repaint_neck(v,Nw,inverse(c,Nw,.95))
animeBase=np.c_[np.full(len(v),252.),np.full(len(v),210.),np.full(len(v),187.)]
# preserve characteristic warm cheek tint, lips (separate geometry), eyes, and
# subtle color on joints. Normal-derived cel lights are evaluated at runtime.
faceMask=(y<443);contrast=np.where(faceMask,.48,.23)
anime=animeBase+(skinAlbedo-np.array([249.,203.,178.]))*contrast[:,None]
cheek=g(abs(x)-56,23)*g(y-347,16)*sm((z-22)/22)
anime+=cheek[:,None]*np.array([1.,-11.,-12.])
anime+=g(y-1388,45)[:,None]*sm((z+10)/55)[:,None]*np.array([-1.,-4.,-4.])
bodyPart=add('skin-body',sv,f,skinAlbedo,'skin',base=baseAlbedo,norms=Nw)
bodyPart['cAnime']=pack(np.uint8(np.clip(np.rint(anime),0,255)))
# A separate smooth normal field for drawn/cel appearance; geometry and rig unchanged.
animeN=Nw.copy()
for _ in range(34):
 animeN=.65*animeN+.35*(Q@animeN)/den[:,None]
 animeN/=np.maximum(1e-9,np.linalg.norm(animeN,axis=1)[:,None])
bodyPart['nAnime']=pack(animeN.astype('f4'))
bodyPart['si']=pack(WI);bodyPart['sw']=pack(WW)
# separate double-wall garment, exact barycentric attachment to same skin
def cloth(name,field0,base):
 Q=[];NN=[];AI=[];AW=[];tri=[];mp={};ed={}
 def get(k):
  k=int(k)
  if k not in mp:mp[k]=len(Q);Q.append(sv[k]);NN.append(N[k]);AI.append([k,k]);AW.append([1,0])
  return mp[k]
 def edge(i,j):
  key=tuple(sorted((int(i),int(j))))
  if key not in ed:
   t=field0[i]/(field0[i]-field0[j]);ed[key]=len(Q);Q.append(sv[i]+t*(sv[j]-sv[i]));NN.append(N[i]+t*(N[j]-N[i]));AI.append([i,j]);AW.append([1-t,t])
  return ed[key]
 for a in f:
  yes=field0[a]>0
  if not yes.any():continue
  if yes.all():tri.append([get(k) for k in a]);continue
  poly=[]
  for i,j,k,l in zip(a,np.roll(a,-1),yes,np.roll(yes,-1)):
   if k:poly.append(get(i))
   if k!=l:poly.append(edge(i,j))
  for j in range(1,len(poly)-1):tri.append([poly[0],poly[j],poly[j+1]])
 q=np.array(Q);n=np.array(NN);t=np.array(tri,'u4');n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-8);outer=q+n*5.5;inner=q+n*1.2;k=len(q)
 e=np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]];_,ix,ct=np.unique(np.sort(e,axis=1),axis=0,return_index=True,return_counts=True)
 bd=e[ix[ct==1]];a,b=bd.T;ff=np.r_[t,t[:,[0,2,1]]+k,np.c_[b,a,a+k],np.c_[b,a+ k,b+k]]
 aim=(F.max(2)<105)&(fy>445)&(fy<1110)&(abs(fx-CX)<205);FC=field(F,aim)
 py,px=np.indices(P.shape[:2]);PC=field(P,(P.max(2)<107)&(py>445)&(py<1110)&(px>445))
 cf=read(FC,CX+outer[:,0],outer[:,1]);cp=read(PC,Z0+outer[:,2],outer[:,1]);vis=sm((n[:,2]+.25)/1.03)
 colors=cf*vis[:,None]+cp*(1-vis[:,None]);tone=np.clip(colors.mean(1)-np.mean(base),-15,22);colors=np.array(base)+tone[:,None]*np.array([.53,.56,.60]);colors+=np.array([1.2,1.1,1.3])*np.sin(outer[:,1,None]*.34+outer[:,0,None]*.11)
 # real seam relief via sewn edge and surface pigment.
 edge0=cKDTree(q[np.unique(bd)]).query(q)[0];colors+=g(edge0-2,1.2)[:,None]*9
 col=inverse(colors,n*np.array([1,-1,1]),.80) if not name.startswith('wrist') else np.broadcast_to(base,(len(q),3)).copy()
 add(name,np.r_[outer,inner],ff,np.r_[col,col],'cloth',attach=(np.tile(np.array(AI),(2,1)),np.tile(np.array(AW),(2,1))))
cloth('top',topfield,[31,30,32]);cloth('shorts',shortfield,[26,25,28])
for sg in [-1,1]:
 band=(6.5 if sg<0 else 11.0)-abs((y-975)+.42*(abs(x)-310));band=np.minimum(band,(abs(x)-260)*1.7);band=np.where(is_arm&(np.sign(x)==sg)&(y>941)&(y<1015),band,-100)
 cloth('wrist'+str(sg),band,[227,220,214] if sg<0 else [25,25,30])

# face depth from real skin triangles, no texture-plane. Local ray map.
gx=np.linspace(-113,113,270);gy=np.linspace(258,430,224);dx=gx[1]-gx[0];dy=gy[1]-gy[0];Dep=np.full((len(gy),len(gx)),-1e5,dtype='f4')
for a in sv[f][(sv[f][:,:,1].min(1)<gy[-1])&(sv[f][:,:,1].max(1)>gy[0])&(sv[f][:,:,2].max(1)>15)]:
 xx=(a[:,0]-gx[0])/dx;yy=(a[:,1]-gy[0])/dy;i=max(0,int(np.floor(xx.min())));j=min(len(gx)-1,int(np.ceil(xx.max())));k=max(0,int(np.floor(yy.min())));l=min(len(gy)-1,int(np.ceil(yy.max())))
 if i>j or k>l:continue
 den0=(yy[1]-yy[2])*(xx[0]-xx[2])+(xx[2]-xx[1])*(yy[0]-yy[2])
 if abs(den0)<1e-8:continue
 I,J=np.meshgrid(np.arange(i,j+1),np.arange(k,l+1));a0=((yy[1]-yy[2])*(I-xx[2])+(xx[2]-xx[1])*(J-yy[2]))/den0;b0=((yy[2]-yy[0])*(I-xx[2])+(xx[0]-xx[2])*(J-yy[2]))/den0;c0=1-a0-b0;ok=(a0>=-.001)&(b0>=-.001)&(c0>=-.001);z0=a0*a[0,2]+b0*a[1,2]+c0*a[2,2];sub=Dep[k:l+1,i:j+1];sub[ok]=np.maximum(sub[ok],z0[ok])
valid=Dep>-1e4;_,ix=distance_transform_edt(~valid,return_indices=True);Z=gaussian_filter(Dep[tuple(ix)],.55)
# Rest-space skin pigment atlas used only to colour actual dynamic eyelid surface.
GGX,GGY=np.meshgrid(gx,gy);Q0=np.c_[GGX.ravel(),GGY.ravel(),Z.ravel()];tree0=cKDTree(sv);dd0,ii0=tree0.query(Q0,k=5,workers=2);w0=np.exp(-((dd0-dd0[:,:1])/3.4)**2);w0/=w0.sum(1)[:,None];featureSkin=(skinAlbedo[ii0]*w0[:,:,None]).sum(1)

# shoe solids independently from measured front/profile footwear and lacing geometry.
def revolve(name,rows,color,kind='shoe',nc=88):
 rows=np.array(rows,float);yy=np.linspace(rows[0,0],rows[-1,0],max(10,int((rows[-1,0]-rows[0,0])/2.7)));curves=[PchipInterpolator(rows[:,0],rows[:,i])for i in range(1,5)];l,r,a,b=[q(yy)for q in curves];t=np.linspace(0,2*np.pi,nc,endpoint=False);X=(l+r)[:,None]/2-CX+(r-l)[:,None]/2*np.sin(t);Y=np.broadcast_to(yy[:,None],X.shape);Z0a=(a+b)[:,None]/2-Z0+(b-a)[:,None]/2*np.cos(t);V=np.stack([X,Y,Z0a],-1).reshape(-1,3);
 if name.startswith('shoe'):V[:,1]+=14*sm((1850-V[:,1])/32)*sm((-V[:,2]+5)/70)
 FF=grid(len(yy),nc);# closed end caps
 V=np.r_[V,V[:nc].mean(0)[None],V[-nc:].mean(0)[None]];k=len(V)-2;FF=np.r_[FF,np.array([[k,(i+1)%nc,i]for i in range(nc)]),np.array([[k+1,(len(yy)-1)*nc+i,(len(yy)-1)*nc+(i+1)%nc]for i in range(nc)])]
 n=normal(V,FF);vol=np.einsum('ij,ij->i',V[FF[:,0]],np.cross(V[FF[:,1]],V[FF[:,2]])).sum()/6
 if vol<0:FF=FF[:,[0,2,1]];n=-n
 add(name,V,FF,color(V,n) if callable(color) else np.broadcast_to(color,V.shape),kind)
 return V,FF
def tube(name,pts,base,kind='shoe',nc=22):
 pts=np.array(pts,float);p0=pts[:,:3];m=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p0,axis=0),axis=1))];f0=[PchipInterpolator(m,pts[:,i])for i in range(5)];tt=np.linspace(0,2*np.pi,nc,endpoint=False);out=[]
 for t in np.linspace(0,m[-1],max(12,int(m[-1]/2.6))):
  c=np.array([q(t)for q in f0[:3]]);n=np.array([q.derivative()(t)for q in f0[:3]]);n/=max(np.linalg.norm(n),1e-8);a=np.cross(n,[0,0,1]);a/=max(1e-8,np.linalg.norm(a));b=np.cross(n,a);groove=1.+(.033*np.cos(tt*12+1.2*np.sin(t*.013)) if kind=='hair' else np.zeros_like(tt));out.append(c+np.sin(tt)[:,None]*a*max(.35,f0[3](t))*groove[:,None]+np.cos(tt)[:,None]*b*max(.35,f0[4](t))*groove[:,None])
 V=np.concatenate(out);ff=grid(len(out),nc);V=np.r_[V,V[:nc].mean(0)[None],V[-nc:].mean(0)[None]];k=len(V)-2;ff=np.r_[ff,np.array([[k,(i+1)%nc,i]for i in range(nc)]),np.array([[k+1,(len(out)-1)*nc+i,(len(out)-1)*nc+(i+1)%nc]for i in range(nc)])]
 n=normal(V,ff);vol=np.einsum('ij,ij->i',V[ff[:,0]],np.cross(V[ff[:,1]],V[ff[:,2]])).sum()/6
 if vol<0:ff=ff[:,[0,2,1]];n=-n
 add(name,V,ff,base(V,n) if callable(base) else np.broadcast_to(base,V.shape),kind)
 return V
from fitted_showroom_shoes import add_fitted_shoes
add_fitted_shoes(sv,f,add,normal,grid,inverse,tube)
add_showroom_toe_nails(sv,f,footRig,add,bi,pack)
hand_nail_report=add_hand_nails(sv,f,hand_data,WI,WW,add,pack)
for q in parts:
 if q['name'].startswith('nail-hand'):
  # name has signed side, e.g. nail-hand-1-0
  for side in [-1,1]:
   for k in range(5):
    if q['name']==f'nail-hand{side}-{k}':
     wi=np.zeros((q['vertices'],4),np.uint16);ww=np.zeros((q['vertices'],4),np.float32)
     wi[:,0]=bi[f'digit{side}_{k}_2'];ww[:,0]=1.
     q['si']=pack(wi);q['sw']=pack(ww)
# Hair only from own frontal hair reference: closed sculpted coherent locks,
# scalp cap follows measured cranial profile; ponytail depth inferred behind skull.
hr,hg,hb=H.transpose(2,0,1);hm=(hr-hb>51)&(hg-hb>23)&(hg>80)&(hg-hr>-100)
hairColor=field(H,hm)
def hcolor(v,n):
 cc=read(hairColor,CX+v[:,0],v[:,1]);base=np.array([224,165,88]);tone=np.clip((cc[:,0]+cc[:,1]-400)*.17,-12,13);strand=3.4*np.sin(v[:,0]*.15+v[:,1]*.031+v[:,2]*.04);warm=base+np.c_[tone+strand,tone*.88+strand,tone*.69+strand*.8];return inverse(warm,n*np.array([1,-1,1]),.63)
# scalp hair ring, sculpted front locks cover hairline and match source flow.
rows=[[125,575,585,548,568],[142,532,627,514,633],[160,501,661,480,662],[190,477,686,463,682],[225,468,693,451,690],[252,472,689,453,679]]
revolve('hair-root',rows,hcolor,'hair',110)
# crown to fringe trajectories taken from image, front depth follows current cranial contour.
bangs=[[(574,162,669,14,13),(552,179,695,26,17),(538,226,706,30,13),(520,277,701,22,9),(505,301,680,2,1)],
[(583,161,676,13,14),(576,194,710,27,14),(563,246,716,22,11),(545,291,704,15,8),(537,317,682,1,1)],
[(589,162,675,15,14),(608,195,707,22,13),(605,244,715,19,12),(592,287,704,17,8),(567,315,683,1,1)],
[(595,163,668,14,14),(627,193,700,25,14),(649,233,708,20,13),(655,282,688,15,10),(645,312,671,1,1)],
[(600,165,650,14,13),(654,190,665,23,15),(677,235,668,22,13),(678,302,665,14,9),(663,356,650,10,6),(646,396,628,1,1)],
[(560,166,650,14,13),(505,201,669,27,17),(478,249,665,23,16),(477,309,650,16,10),(494,362,640,11,7),(520,398,621,1,1)]]
for k,a in enumerate(bangs):tube('hair-fringe'+str(k),[[x-CX,y,z-Z0,rx,rz]for x,y,z,rx,rz in a],hcolor,'hair',30)
# two face framing wisps with spatial depth / taper
for k,a in enumerate([[(485,260,650,10,9),(472,326,632,13,9),(487,402,620,10,6),(512,465,600,4,3),(531,475,592,1,1)],[(680,257,647,11,12),(692,334,636,14,10),(679,400,620,12,7),(659,453,609,7,4),(640,483,592,1,1)]]):
 tube('hair-side'+str(k),[[x-CX,y,z-Z0,rx,rz]for x,y,z,rx,rz in a],hcolor,'hair',28)
# Ponytail root high on crown, then swept left and behind shoulder as in image.
paths=[
[(580,117,502,17,24),(557,85,484,36,29),(516,120,463,47,34),(477,220,447,47,33),(416,339,431,43,30),(337,453,407,37,23),(250,547,399,24,18),(183,633,413,15,10),(151,689,424,1,1)],
[(578,118,488,20,23),(541,102,453,35,33),(483,177,442,42,34),(432,290,418,43,30),(365,426,396,39,27),(288,513,389,34,24),(226,600,402,20,14),(206,694,420,14,10),(252,768,437,1,1)],
[(578,120,480,19,23),(554,140,431,40,34),(500,243,416,46,35),(449,378,391,48,30),(387,493,365,34,24),(337,598,375,27,20),(314,705,402,17,12),(367,788,418,1,1)],
[(590,124,477,18,25),(572,169,433,33,35),(536,273,397,39,31),(476,410,369,39,28),(431,527,360,33,23),(383,656,372,26,18),(394,733,395,13,10),(450,749,423,1,1)],
[(578,117,463,13,17),(540,145,411,24,26),(495,248,394,31,25),(430,385,370,34,23),(347,498,364,28,22),(281,585,372,18,13),(281,674,387,9,7),(303,710,405,1,1)]]
for k,a in enumerate(paths):tube('hair-ponytail'+str(k),[[x-CX,y,z-Z0,rx*.79,rz*.87]for x,y,z,rx,rz in a],hcolor,'hair',40)
# simple black tie ring around ponytail root
revolve('hair-tie',[[108,558,598,470,508],[116,549,606,461,516],[127,555,602,464,511]],[29,25,24],'hair',64)
# eye pigment sampled on independent true surface, source RGB stored by normalized iris position.
irises={}
for sg,cx,cy,rx,ry in [(-1,536,318.5,13.5,13.0),(1,628.5,321,13.4,13.3)]:
 w=65;xx,yy=np.meshgrid(np.linspace(-1.04,1.04,w),np.linspace(-1.04,1.04,w));col=read(F,(cx+xx.ravel()*rx),(cy+yy.ravel()*ry));irises[str(sg)]={'w':w,'c':pack(np.uint8(np.rint(col)))}
# reference-derived skin and facial pigment grid, no PNG shader.
asset={'meshes':parts,'faceGrid':{'x0':float(gx[0]),'y0':float(gy[0]),'dx':float(dx),'dy':float(dy),'w':len(gx),'h':len(gy),'z':pack(Z.astype('f4')),'c':pack(np.uint8(np.clip(np.rint(featureSkin),0,255)))},'mouthPigment':{'x0':551,'y0':376,'w':60,'h':20,'c':pack(np.uint8(F[376:396,551:611]))},'irisPigment':irises,'meta':{'gaussians':len(A),'capture':M,'density':json.load(open('results/solid-report.json')),'triangles':sum(m['triangles'] for m in parts),'skin_palette':pal.tolist(),'lightFit':{'coeff':coeff.tolist(),'key':key.tolist(),'fill':fill.tolist(),'samples':fit_samples},'toeRig':toe_rig_joints(footRig),'bones':names,'neckAlbedo':neckAlbedo,'paint_seconds':time.perf_counter()-T}}
Path('results/asset.json').write_text(json.dumps(asset,separators=(',',':')))
print('asset',len(parts),sum(m['triangles']for m in parts),time.perf_counter()-T,flush=True)
