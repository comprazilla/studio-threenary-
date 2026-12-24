"""Sora facial identity: fit two actual drawing contours, not a global head resize.
Input V12 compact geometry, output patch affecting head/hair/ear only.
"""
from pathlib import Path
import json,re,base64,gzip,numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from PIL import Image
D=Path(__file__).parent
data=json.load(open(D/'Sora-compact-data.json'));S=data['scale'];FLOOR=data['floor']
def dec(a,t):return np.frombuffer(gzip.decompress(base64.b64decode(a)),dtype=t).copy()
def enc(a):return base64.b64encode(gzip.compress(a.tobytes(),9,mtime=0)).decode()
def positions(m):
 q=dec(m['p'],np.uint16).reshape(3,-1);q=np.cumsum(q.astype(np.uint64),axis=1)%65536
 p=(q*np.asarray(m['pq']['step'])[:,None]+np.asarray(m['pq']['lo'])[:,None]).T/S;p[:,1]=FLOOR-p[:,1];return p
def store_pos(m,p):
 q=p.copy();q[:,1]=FLOOR-q[:,1];q*=S;lo=q.min(0).astype(np.float32);st=np.maximum((q.max(0)-lo)/65535,1e-10).astype(np.float32)
 a=np.rint((q-lo)/st).clip(0,65535).astype(np.uint16).T.copy();a[:,1:]=(a[:,1:]-a[:,:-1]).astype(np.uint16)
 m['p']=enc(a);m['pq']={'lo':lo.tolist(),'step':st.tolist(),'n':len(p)}
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
# Invert accumulated remaps, then recover the calibrated reference-scale facial height.
text=(D/'viewer.mjs').read_text();table=np.array(json.loads(re.search(r'const headYTable=(\[.*?\]);',text).group(1)))
refY=np.arange(104,315.0,.10);raw=np.interp(refY-104,np.arange(len(table)),table)
oldY=raw+13*sm((335-raw)/62)+14*sm((214-raw)/110)
# above true scalp and below chin smoothly preserve the current body/neck attachment.
def newY(y):
 inv=np.interp(y,oldY,refY);inv=np.where(y<oldY[0],y-(oldY[0]-104),inv)
 # align to original portrait's common scale, chin about 282.5; preserve the actual current neck y>305.
 w=1-sm((y-282)/29)
 return y+(inv-y)*w
# Reference profile: trace actual warm skin silhouettes per scanline.
im=np.array(Image.open(D/'inputs/view0/sora_hair_headsheet_3views_1797003054452.jpg')).astype(float)
r,g,b=im.transpose(2,0,1);mask=(r>130)&(r>g+5)&(r>b+12)&(g>b+4)
yy=np.arange(340,529);xx=[]
for y in yy:
 a=np.flatnonzero(mask[y,515:700])+515
 xx.append(a.min() if len(a) else np.nan)
xx=np.asarray(xx,float);g=np.isfinite(xx);xx=np.interp(yy,yy[g],xx[g]);xx=gaussian_filter1d(xx,1.6)
# Extract actual front jaw contour beneath the ears. Manually traced upper cheek occluded by hair:
# points are source image pixels, not generic anatomy or Eliana values.
jawY=np.array([338,350,370,390,410,425,440,450,460,470,480,490,500,510,520,528,536])
jawX=np.array([382,380,377,374,370,365,363,359,354,348,342,332,320,306,287,272,256])
jaw=PchipInterpolator(jawY,(jawX-256)*.424)
# Anatomical profile target depth in the same world coordinate alignment.
prof=PchipInterpolator(yy,(700-xx)*.424)
m=data['meshes'][0];p=positions(m);original=p.copy();old=p.copy();old[:,1]=newY(old[:,1]);x,y,z=old.T;sheetY=(y-104)/.424+115
# Profile corrections only on central forward face, preserve temples and back of skull.
# Compute central actual silhouette per row on corrected old surface; match captured profile softly.
rows=np.arange(340,529,2);actual=[]
for sy in rows:
 q=z[(abs(sheetY-sy)<4)&(abs(x)<6)&(z>22)]
 actual.append(np.quantile(q,.91) if len(q)>2 else np.nan)
actual=np.asarray(actual);gg=np.isfinite(actual);actual=np.interp(rows,rows[gg],actual[gg]);actual=gaussian_filter1d(actual,.8)
delta=np.clip(prof(rows)-actual,-7.5,8.0)
delta=gaussian_filter1d(delta,1.0)
delta_at=np.interp(sheetY,rows,delta)
# Narrow correction to bridge/tip/lip; preserve lower jaw through depth based broad taper.
center=np.exp(-(abs(x)/np.interp(sheetY,[340,400,420,445,475,505,528],[16,13,11,14,23,27,22]))**2)
mask_profile=sm((sheetY-337)/13)*sm((530-sheetY)/9)*sm((z-27)/17)
old[:,2]+=delta_at*center*mask_profile
# Fit frontal width measured at the same Y, only face surface in front of ears (not skull).
width=[]
for sy in jawY:
 q=abs(x[(abs(sheetY-sy)<6)&(z>24)])
 width.append(np.quantile(q,.98) if len(q)>2 else np.nan)
width=np.asarray(width);gg=np.isfinite(width);width=np.interp(jawY,jawY[gg],width[gg])
# Select lower cheeks/jaw; preserve human neck under jaw at y near the chin, avoid pinching.
ratio=np.clip(jaw(jawY)/np.maximum(width,3),.76,1.12);ratio[-1]=ratio[-2]
ratio_at=np.interp(sheetY,jawY,gaussian_filter1d(ratio,.8))
w=sm((sheetY-340)/45)*sm((536-sheetY)/15)*sm((z-20)/22)
old[:,0]*=1+(ratio_at-1)*w
# Nose tip and small lip depression: genuine localized surface, not a floating plane.
x,y,z=old.T;sheetY=(y-104)/.424+115
# gentler chin contour and slightly fuller lower lip silhouette
lip=np.exp(-(x/11.5)**2-((sheetY-478)/9.5)**2)*sm((z-40)/15)
old[:,2]+=0.75*lip
# Mouth corners recede into the cheek, restoring the side-view smile length.
corner=np.exp(-((abs(x)-12.3)/7.0)**2-((sheetY-476)/12.5)**2)*sm((z-35)/16)*sm(abs(x)/8)
old[:,2]-=3.0*corner
# Preserve the new eye-to-chin height; round the cheek/jaw branch and soften tip,
# correcting local curvature only (no global skull resize).
roundJaw=np.exp(-((sheetY-484)/31)**2)*sm((abs(x)-10)/17)*sm((z-25)/15)
old[:,0]+=np.sign(x)*2.3*roundJaw
chin=np.exp(-(x/15)**2-((sheetY-521)/13)**2)*sm((z-35)/15)
old[:,2]+=1.25*chin
# Smooth the actual triangulated profile and cheek transition, with a small
# TAUBIN displacement limit that retains the measured contours.
from scipy.sparse import coo_matrix,diags
idx=(np.cumsum(dec(m['i'],np.uint16).astype(np.uint64))%65536).reshape(-1,3).astype(int)
edges=np.vstack([idx[:,[0,1]],idx[:,[1,2]],idx[:,[2,0]]]);edges=np.vstack([edges,edges[:,::-1]])
A=coo_matrix((np.ones(len(edges)),(edges[:,0],edges[:,1])),shape=(len(old),len(old))).tocsr();A.data[:]=1;W=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
wt=np.maximum(np.exp(-((sheetY-422)/20)**2-(x/15)**2)*sm((z-45)/17),np.exp(-((sheetY-485)/40)**2)*sm((z-23)/22)*.85)
orig=old.copy()
for _ in range(8):old+=.48*wt[:,None]*(W@old-old);old-=.41*wt[:,None]*(W@old-old)
delta0=old-orig;mag=np.linalg.norm(delta0,axis=1);old=orig+delta0*np.minimum(1,1.1/np.maximum(mag,1e-6))[:,None]

# Keep all body vertices above the actual shoulder exactly unchanged.
# delta world patch: only local vertex IDs, original body packed positions retained.
delta=old-original;delta[original[:,1]>=311]=0
ids=np.flatnonzero(np.max(abs(delta),axis=1)>1e-5)
worldD=delta[ids]*S;worldD[:,1]*=-1
scale=.000002;qd=np.rint(worldD/scale).astype(np.int16)
assert np.max(abs(worldD))<32767*scale
m['headPatch']={'ids':enc(ids.astype(np.uint16)),'d':enc(qd),'scale':scale,'count':len(ids)}
# Direct native skin pigment from Sora sheet: sampled palette, no projection/outline baked.
colors=dec(m['c'],np.uint8).reshape(-1,3);co=colors.copy()
def med(cx,cy,r=9):
 q=im[cy-r:cy+r,cx-r:cx+r];return np.median(q.reshape(-1,3),0)
base=med(282,437,9);blush=med(342,418,7);shadow=med(641,529,9)
x,y,z=old.T;sy=(y-104)/.424+115
skinW=sm((311-original[:,1])/22)
# Subtle peach color follows cheek geometry; no fixed cartoon boundary except controlled nape shadow.
cheek=np.exp(-((abs(x)-32)/17)**2-((sy-427)/25)**2)*sm((z-21)/24)
nose=np.exp(-(x/10)**2-((sy-421)/13)**2)*sm((z-48)/17)
under=np.exp(-((sy-540)/29)**2)*sm((29-z)/33)
c0=np.broadcast_to(base,(len(p),3)).copy()
c0=c0*(1-cheek[:,None]*.36)+blush[None,:]*cheek[:,None]*.36
c0=c0*(1-nose[:,None]*.13)+np.array([249,198,174])*nose[:,None]*.13
c0=c0*(1-under[:,None]*.22)+shadow[None,:]*under[:,None]*.22
co=np.rint(co*(1-skinW[:,None])+c0*skinW[:,None]).clip(0,255).astype(np.uint8)
m['c']=enc(co)
# Hair and ears stay separate. Retarget hair y using same aligned drawing, not shrinking entire skull;
# curve hairline outward near the forehead to avoid z-fighting with refitted forehead.
for mesh in data['meshes']:
 if mesh['kind'] not in ('hair','head'):continue
 q=positions(mesh);q[:,1]=newY(q[:,1])
 if mesh['kind']=='hair':
  # Crown y shape preserved. Align cheeks with skin face, smooth front bang depth.
  sy=(q[:,1]-104)/.424+115;xx=q[:,0];zz=q[:,2]
  # Nose/eye region and forehead: enforce front shell outside skin without scaling all hair.
  f=old[(old[:,1]>145)&(old[:,1]<255)&(old[:,2]>24)&(abs(old[:,0])<65)]
  dist,ix=cKDTree(f[:,:2]).query(q[:,:2],k=5);ww=1/(dist+.3)**2;ww/=ww.sum(1,keepdims=True);front=(f[ix,2]*ww).sum(1)
  gap=front-zz;lift=np.minimum(5.5,np.maximum(0,gap+1.5))*sm((sy-280)/30)*sm((430-sy)/25)*sm((zz-31)/16)*sm((13-dist[:,0])/8)*sm((20-gap)/9)
  q[:,2]+=lift
  # Ref Sora's silhouette is tapered at the jaw, not a round helmet.
  taper=sm((sy-440)/50)*sm((592-sy)/45)
  q[:,0]*=1-.035*taper
  # Fit the *actual captured fringe* in the frontal projection, but only
  # in the exposed forehead/eye region and on the outer frontal hair shell.
  from scipy.ndimage import distance_transform_edt
  hairmask=(im[:,:,:2].mean(2)<177)&(im[:,:,2]>im[:,:,0]*.91)&(im[:,:,2]>im[:,:,1]*1.02)
  fm=hairmask[:,:488];distance,nearest=distance_transform_edt(~fm,return_indices=True)
  px=256+q[:,0]/.424;py=115+(q[:,1]-104)/.424
  ix=np.clip(np.rint(px).astype(int),0,487);iy=np.clip(np.rint(py).astype(int),0,len(fm)-1)
  dx=nearest[1,iy,ix]-px;dy=nearest[0,iy,ix]-py
  de=distance[iy,ix];w=sm((q[:,2]-34)/14)*sm((py-260)/28)*sm((464-py)/20)*sm((px-118)/20)*sm((395-px)/20)*sm((24-de)/12)
  mag=np.hypot(dx,dy);fac=np.minimum(1,12/np.maximum(mag,1e-6))
  q[:,0]+=dx*.424*w*fac;q[:,1]+=dy*.424*w*fac
  # The 2D Sora has a left-swept central bang ending near source x=226,
  # y=381. The captured old tip had drifted toward x=248 and hung over the eye in 3/4.
  px=256+q[:,0]/.424;py=115+(q[:,1]-104)/.424
  zone=sm((px-197)/24)*sm((307-px)/30)*sm((py-316)/49)*sm((q[:,2]-43)/15)
  q[:,0]-=17*.424*zone
  q[:,1]-=6.0*.424*zone*sm((py-366)/25)
  # Outer bangs stop short of the iris; pull just their inner edge outward.
  edge=sm((py-347)/19)*sm((425-py)/20)*sm((q[:,2]-28)/24)
  L=sm((px-109)/16)*sm((175-px)/24);R=sm((px-344)/22)*sm((405-px)/23)
  q[:,0]+=5.0*.424*edge*(R-L)
  # Bring loose frontal tips toward the head surface to reduce the stand-off in profile.
  # The actual silhouette remains intact; no painted background/occlusion.
  sy=(q[:,1]-104)/.424+115;dd,ii=cKDTree(f[:,:2]).query(q[:,:2],k=4);ww=1/(dd+.5)**2;ww/=ww.sum(1,keepdims=True);scalp=(f[ii,2]*ww).sum(1)
  protrude=q[:,2]-scalp;pull=sm((sy-320)/35)*sm((448-sy)/40)*sm((q[:,2]-40)/15)*sm((7-dd[:,0])/5)
  q[:,2]-=np.minimum(4.0,np.maximum(0,protrude-5.4))*pull

  # Close small accidental nape holes only by regularizing true boundary curves,
  # not inserting a blocking face or covering the skin.
  
 else:
  # Native ear relief: ring and concha darkened according to its actual 3D side.
  sign=-1 if mesh['name'].endswith('-1') else 1
  E=q[:,1];Z=q[:,2];X=sign*q[:,0]
  ey=(E-np.median(E))/12;ez=(Z-np.median(Z))/8;rr=np.sqrt(ey*ey+ez*ez);rim=np.exp(-((rr-.79)/.17)**2)*sm((X-48)/4)
  bowl=np.exp(-((ey-.10)**2/.47+(ez+.04)**2/.49))*sm((X-46)/5)
  q[:,0]+=sign*(.8*rim-1.05*bowl)
  ec=np.broadcast_to(base,(len(q),3)).copy();ec=ec*(1-bowl[:,None]*.67)+np.array([213,146,129])*bowl[:,None]*.67
  fold=np.exp(-((ey+.10+(ez-.14)**2*.77)/.12)**2)*np.exp(-((ez-.10)/.74)**2)*sm((X-46)/5)
  ec=ec*(1-fold[:,None]*.35)+np.array([169,104,91])*fold[:,None]*.35
  ec+=rim[:,None]*[2,2,2];mesh['c']=enc(ec.clip(0,255).astype(np.uint8))
 store_pos(mesh,q)
# Actual face surface sampled after head repair for conforming eyebrow, mouth and nose paint.
P=old
f=P[(P[:,2]>23)&(P[:,1]>172)&(P[:,1]<291)&(abs(P[:,0])<64)]
xs=np.arange(-62,62.01,.6);ys=np.arange(175,290.01,.6);X,Y=np.meshgrid(xs,ys);target=np.c_[X.ravel(),Y.ravel()]
dd,ii=cKDTree(f[:,:2]).query(target,k=7);ww=1/(dd+.10)**2;ww/=ww.sum(1,keepdims=True);depth=(f[ii,2]*ww).sum(1)
data['lipSurface']={'x0':float(xs[0]),'y0':float(ys[0]),'dx':.6,'dy':.6,'w':len(xs),'h':len(ys),'z':enc(depth.astype(np.float32))}
data['faceRevision']={'method':'masked 2D frontal jaw + measured profile silhouette aligned at common scale; no whole-body refit','headVertices':int(len(ids)),'bodyVerticesUnchanged':int(len(p)-len(ids)),'headPatchQuantizationMm':scale*1000,'source':'sora_hair_headsheet_3views_1797003054452.jpg'}
(D/'Sora-face-data.json').write_text(json.dumps(data,separators=(',',':')))
print('base palette',base,blush,shadow,'head patch count',len(ids),'body vertices unchanged',len(p)-len(ids),'profile delta range',delta.min(),delta.max())
