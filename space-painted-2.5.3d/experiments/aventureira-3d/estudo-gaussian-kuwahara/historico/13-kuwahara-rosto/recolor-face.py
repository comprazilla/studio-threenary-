"""Calibrate face, temples and nape pigments from the existing spatial capture.
Lips, eyebrows, underlying eye socket paint and image-derived detail are protected.
No geometry or rig changes, no new photo projection."""
from pathlib import Path
import numpy as np,json,gzip,base64
from PIL import Image
from scipy.ndimage import gaussian_filter
H=Path(__file__).resolve().parent;P=H.parent
F=np.asarray(Image.open(P/'gaussian-kuwahara-captura/oil-head.png').convert('RGB'),np.float32)
h,w=F.shape[:2];meta=json.loads((P/'gaussian-olhos-correcao/face-corrected.json').read_text())
theta=(np.arange(w)+.5)/w*2*np.pi-np.pi
yv=meta['ymin']+(np.arange(h)+.5)/h*(meta['ymax']-meta['ymin'])
T,Y=np.meshgrid(theta,yv,indexing='xy');A=abs(T)
r,g,b=F.transpose(2,0,1);rg=r-g;gb=g-b;L=F@np.array([.2126,.7152,.0722],np.float32)
def smooth(a,b,t):
 u=np.clip((t-a)/(b-a),0,1);return u*u*(3-2*u)
# measured healthy face skin palette from actual front/profile reference ROIs,
# intentionally excluding eyes, lip pigment, background and grayscale contamination.
refs=[]
for name,box in [('frente',(462,319,598,500)),('perfil',(477,318,633,495))]:
 im=np.asarray(Image.open(P/'gaussian-aventureira'/f'{name}.png').convert('RGB'),float);x0,y0,x1,y1=box
 Q=im[y0:y1,x0:x1].reshape(-1,3);R,G,B=Q.T;ok=(R>135)&(R-G>27)&(G-B>15)&(R-G<77)&(G-B<47)
 refs.append(Q[ok])
C=np.concatenate(refs);CR=C[:,0]-C[:,1];CB=C[:,1]-C[:,2];CL=C@np.array([.2126,.7152,.0722])
levels=[100,120,140,160,180,200,220];rr=[];bb=[]
for k in levels:
 m=abs(CL-k)<11
 rr.append(float(np.percentile(CR[m],35)) if m.any() else 42);bb.append(float(np.percentile(CB[m],35)) if m.any() else 21)
levels=[65]+levels+[245];rr=[26]+rr+[9];bb=[12]+bb+[5]
print('Face healthy palette',list(zip(levels,rr,bb)))
tr=np.interp(L,levels,rr);tb=np.interp(L,levels,bb)
dr=np.maximum(0,tr-rg);db=np.maximum(0,tb-gb)
# Restrict potentially large adjustments to gray skin; keep blush and lips chroma.
skin=smooth(105,145,L)
brow=np.exp(-((Y-386)/10.5)**4)*smooth(.08,.20,A)*(1-smooth(.87,1.02,A))
eye=np.exp(-((Y-412)/14)**4)*smooth(.08,.22,A)*(1-smooth(.83,1.02,A))
lip=np.exp(-((Y-477)/14)**4)*(1-smooth(.26,.44,A))
nose=np.exp(-((Y-446)/24)**4)*(1-smooth(.12,.35,A))
protect=np.maximum.reduce([brow*.95,eye*.90,lip*.99,nose*.80])
# Keep central identity as close to original as possible; fully correct temple/cheek sides.
lateral=smooth(.53,.95,A)*(1-smooth(1.45,2.15,A))
central=.28+.68*lateral
gray=np.maximum(smooth(3,22,dr),smooth(2,14,db))*skin*(1-protect)
chroma=gray*central
nr=rg+dr*chroma
nb=gb+db*chroma
# Extend only gray transition zones with nearby healthy skin luminance. 
# Normalized broad blending repairs uneven captured light at temples, not facial shadows.
healthy=skin*(1-protect)*(1-gray)
weight=gaussian_filter(healthy,(25,48),mode=('nearest','wrap'))
local=gaussian_filter(L*healthy,(25,48),mode=('nearest','wrap'))/np.maximum(weight,1e-6)
mix=.73*gray*lateral*smooth(315,335,Y)*(1-smooth(468,490,Y))
# The gray strip is frequently excessively bright as well as desaturated.
# Do not pull the original rosy cheeks, nasal shadow or highlight into the temple.
newL=L+np.clip(local-L,-20,18)*mix
# Under-jaw side grain comes from sampling the old edge at the bottom of the chart.
# Blend high-frequency stripe only outside the face center; preserve the central chin/lip.
jaw=smooth(487,508,Y)*smooth(.42,.82,A)*(1-smooth(1.65,2.25,A))
# smooth a low amplitude residual in the original luminance and chroma field
# without introducing a boundary around the lip or chin.
newL=newL*(1-.55*jaw)+gaussian_filter(newL,(5,11),mode=('nearest','wrap'))*.55*jaw
nr=nr*(1-.48*jaw)+gaussian_filter(nr,(5,11),mode=('nearest','wrap'))*.48*jaw
nb=nb*(1-.48*jaw)+gaussian_filter(nb,(5,11),mode=('nearest','wrap'))*.48*jaw

# Broad, continuous temple brush. Unlike a pointwise "gray mask", its soft
# spatial support cannot trace the outline of the discolored rectangle.
temple=smooth(.47,.77,A)*(1-smooth(1.27,1.8,A))*smooth(319,345,Y)*(1-smooth(465,493,Y))
pale=smooth(132,158,L)*np.maximum(smooth(5,18,tr-rg),smooth(3,12,tb-gb))
pale=gaussian_filter(pale,(26,35),mode=('nearest','wrap'))
baseSide=(A>1.37)&(A<1.68)
anchorL=np.sum(L*baseSide,axis=1)/np.maximum(baseSide.sum(axis=1),1)
anchorR=np.sum(rg*baseSide,axis=1)/np.maximum(baseSide.sum(axis=1),1)
anchorB=np.sum(gb*baseSide,axis=1)/np.maximum(baseSide.sum(axis=1),1)
anchorL=gaussian_filter(anchorL,12)[:,None];anchorR=gaussian_filter(anchorR,12)[:,None];anchorB=gaussian_filter(anchorB,12)[:,None]
# Gentle measured side light, broad colour falloff around the temple.
aimL=anchorL+9*(1-smooth(.58,1.50,A))+2
aimR=np.maximum(anchorR-3,np.interp(aimL,levels,rr))
aimB=np.maximum(anchorB-2,np.interp(aimL,levels,bb))
# Keep high frequency pigment detail, but exclude the low-frequency projection seam.
lowL=gaussian_filter(L,(24,34),mode=('nearest','wrap'))
lowR=gaussian_filter(rg,(24,34),mode=('nearest','wrap'))
lowB=gaussian_filter(gb,(24,34),mode=('nearest','wrap'))
# Retain the original blush on the cheek and preserve eye/brow contours by protecting
# actual dark/high-chroma ink, not a rectangle enclosing it.
ink=smooth(115,158,L)
blush=smooth(54,76,rg)*np.exp(-((Y-441)/22)**2)
t=np.clip(temple*pale*2.8,0,.94)*ink*(1-.88*blush)
# feather the weight in the chart to avoid sharp color edges
t=gaussian_filter(t,(6,10),mode=('nearest','wrap'))*ink
newL=newL*(1-t)+(aimL+np.clip(L-lowL,-13,13)*.55)*t
nr=nr*(1-t)+(aimR+np.clip(rg-lowR,-10,10)*.55)*t
nb=nb*(1-t)+(aimB+np.clip(gb-lowB,-7,7)*.55)*t
G=newL-.2126*nr+.0722*nb
out=np.clip(np.round(np.stack([G+nr,G,G-nb],-1)),0,255).astype(np.uint8)
Image.fromarray(out).save(H/'head-corrected.png')
print('face changed',np.count_nonzero(np.any(out!=F,axis=-1)),'pixels of',h*w)
diff=out.copy();diff[:,1:]-=diff[:,:-1].copy()
data=base64.b64encode(gzip.compress(diff.tobytes(),9)).decode()
(H/'face.json').write_text(json.dumps(dict(width=w,height=h,data=data),separators=(',',':')))
# Ears and upper neck: all attached to already-corrected Kuwahara body.
# Recalibrate gray pigment in this small 3D region only, in the same skin palette.
f=json.loads((P/'gaussian-kuwahara-pele-corrigida/field.json').read_text())
nx,ny,nz=f['n'];W,HH=f['width'],f['height'];cols=f['cols']
a=np.frombuffer(gzip.decompress(base64.b64decode(f['data'])),np.uint8).reshape(HH,W,3);a=np.cumsum(a,axis=1,dtype=np.uint8)
v=np.stack([a[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx] for z in range(nz)])
zz,yy,xx=np.where(np.any(v,axis=3));p=np.column_stack([xx,yy,zz])*f['step']+np.array(f['low']);c=v[zz,yy,xx].astype(float);R,G,B=c.T;dR=R-G;dB=G-B;L=c@np.array([.2126,.7152,.0722])
tr=np.interp(L,levels,rr);tb=np.interp(L,levels,bb)
dr=np.maximum(0,tr-dR);db=np.maximum(0,tb-dB);gray=np.maximum(smooth(4,18,dr),smooth(3,12,db))
area=(1-smooth(535,568,p[:,1]))*smooth(95,130,L)
# Keep natural ear recess dark, enhance missing chroma.
R2=dR+dr*area*gray*.85;B2=dB+db*area*gray*.88
G2=L-.2126*R2+.0722*B2;N=np.clip(np.round(np.column_stack([G2+R2,G2,G2-B2])),0,255).astype(np.uint8)
v[zz,yy,xx]=N
atlas=np.zeros((HH,W,3),np.uint8)
for z in range(nz):atlas[(z//cols)*ny:(z//cols+1)*ny,(z%cols)*nx:(z%cols+1)*nx]=v[z]
atlas[:,1:]-=atlas[:,:-1].copy();f['data']=base64.b64encode(gzip.compress(atlas.tobytes(),9)).decode()
(H/'field.json').write_text(json.dumps(f,separators=(',',':')))
