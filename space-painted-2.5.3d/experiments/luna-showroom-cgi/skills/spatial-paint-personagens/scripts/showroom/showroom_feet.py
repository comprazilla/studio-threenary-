"""Luna anatomical foot: new spatial volume with joined articulated digits.
Coordinates in source pixels: X lateral, Y down, Z forward.  Original capture
shows footwear, so detailed barefoot anatomy is inferred from ankle+shoe
envelope, not presented as directly measured barefoot identity.
"""
from pathlib import Path
import argparse,json,time
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
import fast_simplification as fs
from mesh_util import clip,loops,order,consistent
cut=1808.
# base, tip, proximal width and central sole-pad height by medial→lateral toe
# All phalanx centres/radii are local to the captured ankle center, X and Z.
TOES=np.array([
 [-31.5,-34.0,76.,146., 12.2, 13.5],
 [-10.2,-11.0,78.,140., 10.4, 11.8],
 [ 10.0, 10.1,72.,130.,  9.3, 10.5],
 [ 27.3, 27.8,65.,118.,  8.2,  9.6],
 [ 42.2, 43.2,55.,104.,  7.2,  8.7],
],float)

def smoothstep(z):
 z=np.clip(z,0,1);return z*z*(3-2*z)
def smoothmax(a,b,k=1.0):
 # Polynomial SDF union; only membrane near the proximal digits is blended.
 h=np.maximum(k-np.abs(a-b),0.)/k
 return np.maximum(a,b)+h*h*k*.25

def cs(y,y0,v0):return PchipInterpolator(y0,v0,extrapolate=False)(np.clip(y,y0[0],y0[-1]))

def exact_ring(v,ids,cx,cz):
  aa=np.arctan2(v[ids,2]-cz,v[ids,0]-cx)
  rr=np.hypot(v[ids,2]-cz,v[ids,0]-cx)
  a=np.linspace(-np.pi,np.pi,256,endpoint=False)
  r=np.interp(a,aa,rr,period=2*np.pi)
  return a,gaussian_filter1d(r,1.4,mode='wrap')

def sculpt_foot(cx,cz,a,r,sg,st=1.20):
 # ankle section / arch / calcaneus. Width and depth are measured at the
 # actual cut; subsequent cross sections preserve taper then form heel arc.
 lo=np.array([cx-67,cut-9,-108.]);hi=np.array([cx+67,1981,157.])
 xs=np.arange(lo[0],hi[0]+st,st);ys=np.arange(lo[1],hi[1]+st,st);zs=np.arange(lo[2],hi[2]+st,st)
 X,Y,Z=np.meshgrid(xs,ys,zs,indexing='ij',sparse=True)
 U=sg*(X-cx)
 # Two orthogonal smooth anatomical section fields.  The leg/heel
 # follows actual ankle cross-sections in Y; the body/instep follows
 # longitudinal metatarsal cross-sections in Z. Their smooth spatial union
 # produces a round continuous foot, without a plane crease in the dorsum.
 yrs=np.array([1804,1816,1826,1838,1850,1865,1880,1896,1912,1928,1940,1952,1964,1970,1976],float)
 zback=cs(Y,yrs,[-76,-76,-75,-76,-77,-79,-82,-87,-92,-96,-98,-97,-93,-87,-68])
 zfront=cs(Y,yrs,[-1,0,2,7,14,21,27,33,37,39,41,40,35,26,-20])
 xr=cs(Y,yrs,[33,32,32,32.5,33.5,34.5,35,35.8,36,36.8,37.3,36.8,33.5,26,3])
 malLat=2.8*np.exp(-((Y-1831)/11)**2-((Z+48)/14)**2)*smoothstep((U-9)/19)
 malMed=2.1*np.exp(-((Y-1821)/10)**2-((Z+34)/13)**2)*smoothstep((-U-9)/19)
 ff=smoothstep((Y-1850)/72)
 width=xr+malLat+malMed
 zm=(zfront+zback)/2;zr=np.maximum(1.,(zfront-zback)/2)
 ank=(1-((U-ff*1.0)/np.maximum(width,1))**2-((Z-zm)/zr)**2)*np.minimum(width,zr)*.5
 ank=np.minimum(ank,np.minimum(Y-1804,1976-Y))
 # Dorsum slopes into a rounded transverse forefoot, with no straight plane.
 ztab=np.array([-98,-93,-85,-72,-55,-35,-18,0,22,42,61,75,88,98,107],float)
 top=cs(Z,ztab,[1930,1907,1886,1865,1853,1858,1863,1871,1882,1897,1910,1923,1932,1940,1951])
 bot=cs(Z,ztab,[1950,1966,1974,1976,1976,1975,1973,1974,1975,1976,1976,1975,1974,1971,1963])
 wid=cs(Z,ztab,[2.8,18,25,31,34,32,30.5,33,36,40,44,47,46,35,4])
 ctr=cs(Z,ztab,[0,2,3,3,1,0,1,2,3,4,4,3,0,-4,-8])
 arch=17*np.exp(-((Z-3)/40)**2)*smoothstep((-U+10)/28)
 sidearch=4.5*np.exp(-((Z-4)/43)**2)*(1-smoothstep((-U+10)/28))
 transverse=3.3*np.exp(-((Z-50)/40)**2)*np.exp(-((U-3)/20)**2)
 bot=bot-arch-sidearch-transverse
 yc=(top+bot)/2;yr=np.maximum(1.,(bot-top)/2)
 fore=(1-(np.abs((U-ctr)/np.maximum(wid,1)))**2.10-(np.abs((Y-yc)/yr))**2.15)*np.minimum(wid,yr)*.50
 fore=np.minimum(fore,np.minimum(Z+98,107-Z))
 # Smooth spatial union; shape of Achilles remains governed by ankle.
 main=smoothmax(ank,fore,11.5)
 floor=1976.2-arch-sidearch-transverse
 main=-smoothmax(-main,-(floor-Y),2.6)
 # Match the actual captured cut loop in xz, preserving the leg contour.
 ang=np.arctan2(Z-cz,X-cx);rad=np.hypot(X-cx,Z-cz)
 cuff=np.interp(ang,a,r,period=2*np.pi)-rad
 tr=smoothstep((Y-(cut+7))/42)
 main=np.where(Y<cut+49,cuff*(1.-tr)+main*tr,main)
 # Individually sculpted toes.  The taper, distal pads and slight knuckles
 # create true digits and free interdigital spaces, not linework.
 field=main
 for k,(u0,u1,z0,z1,rx,ry) in enumerate(TOES):
  tt=(Z-z0)/(z1-z0);t=np.clip(tt,0,1)
  uch=u0+(u1-u0)*smoothstep(t)
  yy0=1951.5+1.8*k/4+3.6*smoothstep(t)
  rscale=cs(t,[0,.13,.31,.51,.72,.84,.91,.96,1],[.98,1,.99,.96,.88,.82,.71,.48,.03])
  # Tiny flare at interphalangeal joint, then true distal taper.
  rscale*=1+.045*np.exp(-((t-.52)/.10)**2)
  # A flatter distal pad, no inflated bolus of spherical toes
  vy=ry*rscale;vx=rx*rscale
  q=(1-(np.abs((U-uch)/np.maximum(vx,.2)))**2.22-(np.abs((Y-yy0)/np.maximum(vy,.2)))**2.35)*np.minimum(vx,vy)*.50
  q=np.minimum(q,np.minimum((Z-z0)*1.3,(z1-Z)*1.35))
  q=np.minimum(q,1974.8-Y)
  # join to main forefoot only in web region, no soft bridge distally.
  join_soft=np.maximum(.18,4.2*(1-smoothstep((t-.31)/.26)))
  # variable radius smooth-max union
  h=np.maximum(join_soft-np.abs(field-q),0)/join_soft
  field=np.maximum(field,q)+h*h*join_soft*.25
 # Retain actual small gaps under subpixel smoothing.
 field=gaussian_filter(np.clip(field,-12,12).astype(np.float32),.83)
 p,f,_,_=marching_cubes(field,0,spacing=(st,st,st),allow_degenerate=False)
 p+=lo
 p,f=fs.simplify(p.astype(float),f.astype('i4'),target_count=15500,agg=5)
 p,f=clip(p,f,cut+7,False)
 # A small Taubin fairing keeps the continuous shell and toe gaps intact.
 ed=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0)
 ii,jj=ed.T
 w=1/np.maximum(.6,np.linalg.norm(p[ii]-p[jj],axis=1))
 Q=coo_matrix((np.r_[w,w],(np.r_[ii,jj],np.r_[jj,ii])),shape=(len(p),len(p))).tocsr()
 den=np.maximum(np.asarray(Q.sum(1)).ravel(),1e-10)
 fixed=p[:,1]<cut+8;save=p.copy()
 strength=smoothstep((p[:,1]-(cut+7))/10)*(.7-.2*smoothstep((p[:,2]-72)/40))
 for _ in range(3):
  p+=.36*strength[:,None]*(Q@p/den[:,None]-p)
  p-=.34*strength[:,None]*(Q@p/den[:,None]-p)
 p[fixed]=save[fixed]
 # Per toe rest joints, 2 true independently bendable bones, with base
 # (metatarsophalangeal joint at web), interphalangeal joint, and tip.
 joint=[]
 for k,(u0,u1,z0,z1,rx,ry) in enumerate(TOES):
  points=[]
  for t in [.35,.68,.96]:
   zz=z0+(z1-z0)*t;xx=cx+sg*(u0+(u1-u0)*smoothstep(t))
   yy=1951.5+1.8*k/4+3.6*smoothstep(t)
   points.append([float(xx),float(yy),float(zz)])
  joint.append({'k':k,'joints':points,'source_centers':[float(u0),float(u1),float(z0),float(z1),float(rx),float(ry)]})
 return p,f,joint

def build_feet(V,F):
 v,f=clip(V,F,cut,True);boundary=np.unique(loops(v,f));report=[];rig={}
 for sg in [-1,1]:
  ids=boundary[sg*v[boundary,0]>0]
  cx=float((v[ids,0].min()+v[ids,0].max())/2);cz=float((v[ids,2].min()+v[ids,2].max())/2)
  aa,rr=exact_ring(v,ids,cx,cz)
  p,t,j=sculpt_foot(cx,cz,aa,rr,sg)
  bl=np.unique(loops(p,t));off=len(v)
  a,aa=order(v,ids,(cx,cz));b,bb=order(p,bl,(cx,cz))
  # monotonic angular zipper connecting only the measured section and new
  # cuff; no duplicate skin pieces, all edges sewn exactly twice.
  i=k=0;join=[];na=len(a);nb=len(b)
  while i<na or k<nb:
   A=a[i%na];B=b[k%nb]+off
   an=aa[(i+1)%na]+(2*np.pi if i+1>=na else 0) if i<na else 100
   bn=bb[(k+1)%nb]+(2*np.pi if k+1>=nb else 0) if k<nb else 100
   if an<bn:join.append([A,a[(i+1)%na],B]);i+=1
   else:join.append([A,b[(k+1)%nb]+off,B]);k+=1
  v=np.r_[v,p];f=np.r_[f,t+off,np.array(join)]
  rig[str(sg)]={'center':[cx,cz],'toes':j}
  report.append({'side':sg,'cut':cut,'ankle_center':[cx,cz],'toe_count':5,'foot_vertices':len(p),'foot_triangles':len(t),'ankle_boundary':len(ids),'stitch':len(join)})
 f=consistent(v,f)
 ed=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1);c=np.unique(ed,axis=0,return_counts=True)[1]
 assert not (c!=2).any(),(int((c==1).sum()),int((c>2).sum()))
 return v.astype('f4'),f.astype('u4'),rig,{'feet':report,'boundary_edges':0,'nonmanifold_edges':0,'vertices':len(v),'triangles':len(f),'preservation':'Upper body untouched above 1808 px'}

def main():
 root=Path(__file__).resolve().parent.parent
 ap=argparse.ArgumentParser();ap.add_argument('--input',default=str(root/'results/body-original.npz'));ap.add_argument('--output',default=str(root/'showroom-feet/body.npz'));ap.add_argument('--rig',default=str(root/'showroom-feet/toe-rig.json'));ap.add_argument('--report',default=str(root/'showroom-feet/feet-report.json'));args=ap.parse_args()
 d=np.load(args.input);now=time.time()
 v,f,rig,r=build_feet(d['v'],d['f'])
 np.savez_compressed(args.output,v=v,f=f);Path(args.rig).write_text(json.dumps(rig,indent=2));r['seconds']=round(time.time()-now,3);Path(args.report).write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
if __name__=='__main__': main()
