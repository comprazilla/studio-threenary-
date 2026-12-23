"""Chroma-only repair of cool/gray capture pigment using the character's healthy skin palette.
No shape, pose, clothing, face, brightness mask, or texture resolution changes."""
from pathlib import Path
import numpy as np,json,gzip,base64
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-kuwahara-captura'
f=json.loads((P/'field.json').read_text());nx,ny,nz=f['n'];W,HH=f['width'],f['height'];cols=f['cols']
a=np.frombuffer(gzip.decompress(base64.b64decode(f['data'])),np.uint8).reshape(HH,W,3);a=np.cumsum(a,axis=1,dtype=np.uint8)
v=np.stack([a[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx] for z in range(nz)])
zz,yy,xx=np.where(np.any(v,axis=3));p=np.column_stack([xx,yy,zz])*f['step']+np.array(f['low']);c=v[zz,yy,xx].astype(float);r,g,b=c.T
rg=r-g;gb=g-b;Y=c@np.array([.2126,.7152,.0722])
# derive measured safe chroma curve from well-observed healthy front skin in the same pigment field.
train=((((p[:,1]>620)&(p[:,1]<890)&(np.abs(p[:,0])>140))|((p[:,1]>1220)&(p[:,1]<1540)))&(rg>35)&(gb>18)&(p[:,2]>18))
bins=[110,130,150,170,190,205];rt=[];bt=[]
for k in bins:
 m=train&(abs(Y-k)<10)
 rt.append(float(np.percentile(rg[m],35)));bt.append(float(np.percentile(gb[m],35)))
# Shadow chroma is gentler at the lowest luminance. Preserve natural specular white nail paint.
levels=[65,90]+bins+[235];rt=[32,50]+rt+[18];bt=[12,17]+bt+[11]
tr=np.interp(Y,levels,rt);tb=np.interp(Y,levels,bt)
def smooth(a,b,t):
 u=np.clip((t-a)/(b-a),0,1);return u*u*(3-2*u)
x=abs(p[:,0]);y=p[:,1];z=p[:,2]
arm=smooth(92,129,x)*smooth(551,586,y)*(1-smooth(976,1012,y))
foot=smooth(1548,1598,y)
area=np.maximum(arm,foot)
# no change to nail white/highlights: keep distal, papery light samples.
nail=smooth(220,240,r)*(1-smooth(25,43,rg))*(smooth(1645,1675,y)*smooth(12,65,z))
area*=1-.98*nail
# continuous deficit adjustment only: healthy colored skin is unchanged.
deficitR=np.maximum(0,tr-rg);deficitB=np.maximum(0,tb-gb)
# Gray areas are not legitimate shadows. They are irregular blobs from captured boundaries.
# Calibrate a continuous, gentle spatial underpainting with the ORIGINAL side reference,
# then recover only contaminated/implausibly dark samples. No front/profile pixels are projected.
from PIL import Image
reference=np.asarray(Image.open(H.parent/'gaussian-aventureira/perfil.png').convert('RGB'),float)
def refpalette(box):
 x0,y0,x1,y1=box;Q=reference[y0:y1,x0:x1].reshape(-1,3);qr,qg,qb=Q.T
 m=(qr-qg>25)&(qg-qb>14)&(qr>140)&(qr<250)
 return np.percentile(Q[m]@np.array([.2126,.7152,.0722]),[25,50,75])
arm_ref=refpalette((455,575,570,900));foot_ref=refpalette((455,1600,650,1694))
# Center and cross-section of each arm from its existing captured pigment volumes.
outer=np.zeros(len(p));inner=np.zeros(len(p))
for side in [-1,1]:
 aa=(p[:,0]*side>0)&(arm>.25)
 ybins=np.arange(560,1014,16);cent=[];rad=[]
 for k in ybins:
  ss=aa&(abs(y-k)<12);vv=x[ss]
  if len(vv)>10:
   lo,hi=np.percentile(vv,[8,92]);cent.append((lo+hi)*.5);rad.append(max(5,(hi-lo)*.5))
  else:cent.append(np.nan);rad.append(np.nan)
 cent=np.array(cent);rad=np.array(rad);ok=np.isfinite(cent);cent=np.interp(ybins,ybins[ok],cent[ok]);rad=np.interp(ybins,ybins[ok],rad[ok])
 rel=np.clip((x[aa]-np.interp(y[aa],ybins,cent))/np.interp(y[aa],ybins,rad),-1,1)
 outer[aa]=np.maximum(rel,0);inner[aa]=np.maximum(-rel,0)
# Reference side skin has gentle directional shading (not the gray blotch).
armY=arm_ref[1]-5-17*inner**1.35-4*np.exp(-((y-775)/27)**2)-9*smooth(925,985,y)
bad=np.maximum(smooth(4,21,deficitR),smooth(3,12,deficitB))
sidebad=smooth(.20,.85,np.maximum(outer,inner))*smooth(12,35,armY-Y)
insideLift=.78*smooth(.20,.72,inner)*smooth(5,23,armY-Y)
wristLift=.97*smooth(920,948,y)*(1-smooth(986,1012,y))*smooth(7,27,armY-Y)
liftArm=np.maximum(0,armY-Y)*arm*np.maximum(.97*bad+.84*sidebad*(1-bad),np.maximum(insideLift,wristLift))
# Feet: the painted block at the lateral heel/arch should be a continuous skin
# gradient, measured from original profile skin. Keep sole/toe shadows and nail edges.
medial=smooth(0,19,88-x)
sideFoot=.58+.42*smooth(3,19,abs(x-88))
footY=foot_ref[2]+2-18*smooth(1669,1698,y)-5*medial
footArea=smooth(1614,1644,y)*sideFoot*(1-.82*nail)
liftFoot=np.maximum(0,footY-Y)*footArea*.96
Ynew=Y+np.maximum(liftArm,liftFoot)
# Suppress the remaining isolated dark capture blotches on the medial forearm;
# retain the real upper-arm/underarm shadow.
remaining=np.maximum(0,armY-12-Ynew)
Ynew+=remaining*arm*smooth(655,705,y)*(1-smooth(980,1010,y))*.87*smooth(2,18,remaining)
# Match warm chroma at the newly corrected luminance, retaining color details
# from confident original samples elsewhere.
tr=np.interp(Ynew,levels,rt);tb=np.interp(Ynew,levels,bt)
deficitR=np.maximum(0,tr-rg);deficitB=np.maximum(0,tb-gb)

# strong desaturation needs correction across both pigment axes, not a flat orange overlay.
newrg=rg+deficitR*area*(.66+.32*smooth(3,19,deficitR))
newgb=gb+deficitB*area*(.67+.30*smooth(2,12,deficitB))
# keep the original luminance so highlighted tendons, calf and arch remain visible.
G=Ynew-.2126*newrg+.0722*newgb
new=np.column_stack([G+newrg,G,G-newgb]);new=np.clip(np.round(new),0,255).astype(np.uint8)
changed=np.any(new!=c,axis=1);v[zz,yy,xx]=new
print('measured chroma',list(zip(levels,rt,bt)),'corrected',changed.sum(),'arm',np.sum(changed&(arm>.5)),'foot',np.sum(changed&(foot>.5)),flush=True)
print('mean quantization error at corrected luminance',np.abs(new[changed]@np.array([.2126,.7152,.0722])-Ynew[changed]).mean(),'max targeted lift',np.max(Ynew-Y))
atlas=np.zeros((HH,W,3),np.uint8)
for z in range(nz):atlas[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx]=v[z]
atlas[:,1:]-=atlas[:,:-1].copy();f['data']=base64.b64encode(gzip.compress(atlas.tobytes(),9)).decode()
(H/'field.json').write_text(json.dumps(f,separators=(',',':')))
