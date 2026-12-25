"""New Luna CGI: fresh front + side measured anisotropic Gaussian seeds and 3D oil.
Code lineage Maia/Aventureira: independent oriented cross-section deposition.
No old character mesh or pigment asset is opened."""
import numpy as np,json,time,hashlib
from pathlib import Path
from PIL import Image
from scipy.ndimage import distance_transform_edt,binary_closing,binary_fill_holes,label,gaussian_filter1d,map_coordinates
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree
T=time.perf_counter();R=Path.cwd();F=np.asarray(Image.open(next((R/'front').glob('*'))).convert('RGB'),float);P=np.asarray(Image.open(next((R/'side').glob('*'))).convert('RGB'),float)
CX=580.;Z0=560.;FLOOR=1990.;S=1.66/(FLOOR-150)
def masks(A):
 r,g,b=A.transpose(2,0,1);skin=(r-b>14)&(r-g>5)&(r>115);cloth=(A.max(2)<105)
 fg=binary_closing(skin|cloth,iterations=2);lab,n=label(fg);cnt=np.bincount(lab.ravel());cnt[0]=0;fg=cnt[lab]>100
 # dress and footwear masks separate, shoes from silhouette measured manually
 skin=skin&fg;cloth=cloth&fg
 def fill(m):
  _,ix=distance_transform_edt(~m,return_indices=True);return A[tuple(ix)]
 return fg,skin,cloth,fill(skin),fill(cloth)
MF,FS,FC,FS0,FC0=masks(F);MP,PS,PC,PS0,PC0=masks(P)
def sm(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def interp(a,b,x):return PchipInterpolator(a,b,extrapolate=False)(np.clip(x,a[0],a[-1]))
def read(im,x,y):
 return np.stack([map_coordinates(im[:,:,i],[y,x],order=1,mode='nearest')for i in range(3)],1)
def runs(m,y):
 row=m[int(np.clip(round(y),0,len(m)-1))];a=np.flatnonzero(np.diff(np.r_[False,row,False].astype(int)));return [(i,j-1)for i,j in zip(a[::2],a[1::2])if j-i>3]
# landmark tables: actual independent views. body y is front source image y;
# lateral aligned by crown and ankle (offset 4 px at head gradually goes to 0).
def prof(y):return y+4*np.clip((480-y)/330,0,1)
# measured head profile does not include ears/neck projected into lower jaw.
headRows=np.array([
[150,579,581,557,563],[160,540,620,520,604],[180,512,650,496,639],[200,493,667,474,660],[220,484,676,467,674],[240,481,680,460,680],[260,480,682,459,683],[280,483,680,461,684],[295,487,674,465,680],[310,491,670,474,675],[325,496,665,482,671],[340,501,658,493,671],[350,506,653,503,676],[360,511,648,514,683],[370,519,641,530,669],[380,529,630,553,670],[390,540,620,568,665],[400,551,608,589,657],[410,566,594,613,650],[421,577,583,638,647],[424,579,581,641,644]],float)
neckRows=np.array([[350,544,616,507,567],[370,540,620,509,568],[390,537,623,511,563],[420,537,619,507,568],[440,532,624,497,590],[455,519,640,489,582],[470,489,664,482,591],[486,468,687,475,601],[500,456,702,473,611]],float)
# body silhouette measured (not copying Maia width); profile front/back excluding occluding arm.
torsoRows=np.array([[465,493,667,482,580],[480,466,693,477,588],[500,451,707,473,605],[530,445,714,480,630],[560,440,718,486,669],[600,442,718,489,700],[635,449,710,494,703],[670,459,704,507,692],[700,469,690,517,683],[735,480,679,529,683],[770,482,677,533,680],[800,476,684,533,679],[830,463,699,521,680],[850,459,708,510,680],[875,445,719,495,680],[900,431,731,480,679],[930,418,741,460,675],[950,411,747,452,673],[980,402,756,445,666],[1000,398,761,445,655],[1020,390,769,448,658],[1040,389,771,452,659],[1053,420,739,457,660]],float)
# source front legs independent measured silhouettes, profile depth shared visible near leg.
legY=np.array([1010,1030,1050,1080,1100,1150,1200,1250,1300,1350,1400,1450,1500,1550,1600,1650,1700,1750,1800,1825,1840,1857],float)
left=np.array([[397,575],[390,573],[387,571],[387,565],[386,563],[388,558],[393,546],[400,534],[406,525],[409,516],[405,509],[396,493],[384,488],[379,489],[381,482],[387,471],[394,463],[400,457],[401,457],[400,459],[400,459],[405,452]])
right=np.array([[585,763],[587,770],[584,772],[594,773],[596,774],[602,772],[613,769],[625,761],[635,754],[642,751],[650,754],[666,762],[672,775],[672,782],[677,780],[688,773],[696,766],[702,759],[703,758],[701,760],[701,760],[706,755]])
profileLeg=np.array([[447,657],[449,657],[456,659],[468,661],[476,662],[482,661],[485,655],[492,647],[498,634],[500,622],[492,612],[482,594],[468,582],[461,575],[460,570],[468,565],[476,559],[483,556],[485,556],[483,558],[484,561],[486,562]])
# arm cross-section: reference front silhouette separate; profile centre traces own arm.
armRowsL=np.array([[475,430,491,510,8],[490,415,489,509,25],[515,399,483,506,37],[550,387,476,500,41],[600,384,465,489,43],[650,373,450,478,39],[700,364,435,466,37],[750,348,418,451,35],[800,320,405,440,38],[850,301,383,429,36],[900,282,351,415,32],[950,258,317,403,27],[975,249,303,400,23],[990,238,298,394,22]],float)
armRowsR=np.array([[475,669,729,510,8],[490,670,743,509,25],[515,678,758,506,37],[550,684,771,500,41],[600,696,774,489,43],[650,708,785,478,39],[700,724,795,466,37],[750,742,811,451,35],[800,753,841,440,38],[850,777,858,429,36],[900,811,877,415,32],[950,843,901,403,27],[975,858,911,400,23],[990,862,918,394,22]],float)
arr=[];groups=[];P0=[]
def add_seeds(name,p,du,dv,col,step):
 p=np.asarray(p);du=np.asarray(du);dv=np.asarray(dv);l=np.maximum(.35,np.linalg.norm(du,axis=1));u=du/l[:,None];v=dv-u*np.sum(dv*u,axis=1)[:,None];ll=np.maximum(.35,np.linalg.norm(v,axis=1));v/=ll[:,None];w=np.cross(u,v);ok=np.linalg.norm(w,axis=1)>.1
 p,u,v,w,l,ll,col=[a[ok]for a in (p,u,v,w,l,ll,col)];u[:,1]*=-1;v[:,1]*=-1;w=np.cross(u,v);w/=np.maximum(np.linalg.norm(w,axis=1)[:,None],1e-8)
 q=Rotation.from_matrix(np.stack([u,v,w],axis=2)).as_quat();sc=np.stack([np.clip(l,.5,step*1.5)*.91,np.clip(ll,.5,step*1.6)*.95,np.minimum(np.clip(l,.5,step*1.5),np.clip(ll,.5,step*1.6))*.55],1)
 a=np.c_[np.c_[p[:,0],FLOOR-p[:,1],p[:,2]]*S,sc*S,q,np.clip(col,0,255)/255,np.full(len(p),.975)].astype('f4')
 arr.append(a);groups.extend([name]*len(a))
def palette(name,p,t):
 x,y,z=p.T;ct=np.cos(t);sn=np.abs(np.sin(t))
 ff=read(F0 if name in ['head','ear'] else FS0,CX+x,y)
 pp=read(PS0,Z0+z,prof(y))
 w=sm((sn-.62)/.34);w=np.where(ct<0,np.maximum(w,.8),w)
 if name.startswith(('arm','hand','finger')):w*=.22
 # use actual closest skin palette for back, avoid attaching dark contour to unobserved side.
 c=ff*(1-w[:,None])+pp*w[:,None]
 if name=='head':
  # Keep facial pigment only facing front; source no other skin imported.
  ff=read(F0,CX+x,y);c=ff*(1-w[:,None])+pp*w[:,None]
 return c
F0=F.copy()
def ring(name,rows,step=2.0,arm=False):
 Y=rows[:,0];func=[PchipInterpolator(Y,rows[:,i])for i in range(1,5)]
 def xyz(y,t):
  l,r,a,b=[f(np.clip(y,Y[0],Y[-1])) for f in func]
  if arm:a,b=a-b,a+b
  rx=max(.5,(r-l)/2);rz=max(.6,(b-a)/2)
  x=(l+r)/2-CX+rx*np.sin(t);z=(a+b)/2-Z0+rz*np.cos(t)
  if name=='head':
   # localize actual nose/lip extrema to centre, flatten cheeks at lower temple.
   ridge=float(np.interp(y,[280,306,325,340,350,360,370,380,390,403,424],[0,1,4,6,12,18,9,6,4,1,0]))
   z-=ridge*(1-np.exp(-(x/17)**2))*np.maximum(np.cos(t),0)
   z-=4.5*np.exp(-((y-317)/13)**2)*np.exp(-((abs(x)-44)/18)**2)*np.maximum(np.cos(t),0)
   z+=3.5*np.maximum(np.cos(t),0)*(1-np.maximum(np.cos(t),0))
  if name.startswith('ear'):
   z-=3.8*np.exp(-((y-326)/15)**2)*np.exp(-((abs(x)-94)/9)**2)*np.maximum(np.cos(t),0)
  return np.c_[x,np.full(len(t),y),z]
 for y in np.arange(Y[0]+.12,Y[-1],step):
  l,r,a,b=[f(y)for f in func];rad=(b if arm else (b-a)/2);rx=max(1,(r-l)/2);rz=max(1,rad);n=max(12,int(np.ceil(np.pi*(3*(rx+rz)-np.sqrt((3*rx+rz)*(rx+3*rz)))/step)))
  t=np.linspace(0,2*np.pi,n,endpoint=False);pts=xyz(y,t);du=xyz(y,t+np.pi/n)-xyz(y,t-np.pi/n);dv=xyz(y+step/2,t)-xyz(y-step/2,t);cc=palette('ear' if name.startswith('ear') else name,pts,t)
  add_seeds(name,pts,du,dv,cc,step)
# head & neck actual measured profile, smooth jaw curve as Maia correction.
ring('head',headRows,1.6);ring('neck',neckRows,2.1)
for sg in [-1,1]:
 if sg<0:ee=np.array([[294,490,497,535,541],[304,474,505,527,551],[320,472,510,526,561],[337,480,511,532,564],[350,492,508,544,568],[357,499,504,554,565]])
 else:ee=np.array([[300,666,677,535,541],[309,657,685,527,551],[325,651,687,526,561],[341,649,677,532,564],[353,651,664,544,568],[359,653,658,554,565]])
 ring('ear'+str(sg),ee,1.5)
ring('torso',torsoRows,3.0)
ring('arm-1',armRowsL,2.5,True);ring('arm1',armRowsR,2.5,True)
ring('leg-1',np.c_[legY,left,profileLeg],3.0);ring('leg1',np.c_[legY,right,profileLeg],3.0)
# hands measured own silhouette and separate five actual digits via curved local trajectories.
def sweep(name,points,step=1.6):
 pts=np.array(points,float);m=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts[:,:3],axis=0),axis=1))];fun=[PchipInterpolator(m,pts[:,i])for i in range(5)]
 def geo(q,t):
  q=np.clip(q,0,m[-1]);cen=np.array([f(q)for f in fun[:3]]);dir=np.array([f.derivative()(q)for f in fun[:3]]);dir/=max(.001,np.linalg.norm(dir));a=np.cross(dir,[0,0,1]);a/=max(.001,np.linalg.norm(a));b=np.cross(dir,a)
  return cen+np.sin(t)[:,None]*a*max(.6,fun[3](q))+np.cos(t)[:,None]*b*max(.65,fun[4](q))
 for j in np.arange(.05,m[-1],step):
  n=max(14,int(np.pi*(fun[3](j)+fun[4](j))/step));t=np.linspace(0,2*np.pi,n,endpoint=False);p=geo(j,t);p[:,0]-=CX;p[:,2]-=Z0;du=geo(j,t+np.pi/n)-geo(j,t-np.pi/n);dv=geo(j+step/2,t)-geo(j-step/2,t);c=palette('hand',p,t);add_seeds(name,p,du,dv,c,step)
hands=[]
for sg in [-1,1]:
 def X(x):return x if sg<0 else 1160-x
 def pt(x,y,z,rx,rz):return [X(x),y,z,rx,rz]
 palm=[pt(267,977,395,20,18),pt(249,1000,386,37,23),pt(234,1030,379,42,22),pt(233,1054,374,34,18),pt(234,1071,369,18,8)]
 sweep('hand'+str(sg),palm,1.65)
 digit=[
 [(220,1013,382,15,13),(197,1026,370,13,11),(173,1038,357,10,9),(154,1039,355,3,3)],
 [(210,1061,369,10.7,9),(189,1084,352,10,8),(168,1113,325,8.2,6.5),(158,1126,314,2.8,3)],
 [(227,1066,366,11,10),(211,1103,349,9.2,8),(194,1135,331,7.5,6.6),(188,1150,325,2.5,2.8)],
 [(244,1067,365,10.5,9.4),(233,1104,352,8.4,7.4),(222,1139,343,6.5,6),(217,1153,340,2.3,2.7)],
 [(260,1056,366,9.5,8.7),(258,1090,356,7.7,6.7),(258,1118,351,6.0,5.4),(258,1132,350,2.4,2.6)]]
 for k,ds in enumerate(digit):sweep('finger'+str(sg)+'_'+str(k),[pt(*a)for a in ds],1.3)
 hands.append([sg,[palm[0][:3],palm[2][:3]],[[pt(*a)[:3] for a in d]for d in digit]])
# Bare foot inferred under shoe; own anatomy kernel is regenerated separately,
# here the continuous foot envelope connects to true lower leg profile.
for sg in [-1,1]:
 xc=429 if sg<0 else 731
 rr=np.array([[1835,xc-29,xc+29,486,562],[1860,xc-35,xc+35,480,576],[1890,xc-39,xc+39,478,608],[1920,xc-45,xc+45,476,662],[1940,xc-47,xc+47,478,693],[1955,xc-43,xc+43,483,699],[1967,xc-35,xc+35,500,692],[1974,xc-29,xc+29,526,670]])
 ring('foot'+str(sg),rr,2.8)
A=np.concatenate(arr);G=np.array(groups,dtype='U20');np.save(R/'capture/raw.npy',A);np.save(R/'capture/regions.npy',G)
# 3D oil, only same anatomical region, with local variance-preserving octants.
C=A[:,10:13].copy()*255;B=C.copy()
for name in np.unique(G):
 ids=np.flatnonzero(G==name);p=A[ids,:3]/S;c=C[ids];tree=cKDTree(p)
 for k in range(0,len(ids),12000):
  j=min(k+12000,len(ids));d,ii=tree.query(p[k:j],k=min(24,len(p)),workers=2);cc=c[ii];delta=p[ii]-p[k:j,None];w=np.exp(-(d/3.6)**2);num=np.zeros((j-k,3));den=np.zeros(j-k)
  for bit in range(8):
   sign=np.array([1 if bit&(1<<t) else -1 for t in range(3)]);ww=w*np.all(delta*sign>=-.5,axis=2);sw=ww.sum(1);mu=(cc*ww[:,:,None]).sum(1)/np.maximum(sw[:,None],1e-8);var=((cc-mu[:,None])**2*ww[:,:,None]).sum((1,2))/np.maximum(sw,1e-8);wt=(sw>1.1)*sw/(1+var/90)**2;num+=mu*wt[:,None];den+=wt
  oil=np.where(den[:,None]>1e-7,num/np.maximum(den[:,None],1e-8),c[k:j]);B[ids[k:j]]=c[k:j]*.40+oil*.60
A[:,10:13]=np.clip(B,0,255)/255;np.save(R/'capture/splats.npy',A)
meta={'method':'Fresh Maia/Aventureira anisotropic Gaussian initialization, actual side/front landmarks, spatial Kuwahara octants. No prior geometry.','counts':{str(n):int((G==n).sum())for n in np.unique(G)},'total':len(A),'elapsed_seconds':time.perf_counter()-T,'scale':S,'floor':FLOOR,'sources':{p.name:hashlib.sha256(p.read_bytes()).hexdigest()for dd in ['front','side','hair']for p in (R/dd).glob('*')},'hand_landmarks':hands,'capture_limits':'Back and foot under shoe inferred; guide images differ slightly in arm position; profile used for arm depth. Oriented Gaussian initialized, not trained radiance-field optimization.'}
(R/'capture/meta.json').write_text(json.dumps(meta,indent=2));print(meta['total'],meta['elapsed_seconds'],meta['counts'],flush=True)
