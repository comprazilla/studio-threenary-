"""Revisão espacial da Sora: somente sua própria captura e geometria."""
import numpy as np, json, gzip, base64
from pathlib import Path
from scipy.sparse import coo_matrix,diags
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
D=Path(__file__).parent; src=json.load(open(D/'spatial-data-lite.json')); S=src['scale']; FLOOR=src['floor']
def dec(a,t):return np.frombuffer(gzip.decompress(base64.b64decode(a)),dtype=t).copy()
def enc(a):return base64.b64encode(gzip.compress(a.tobytes(),6,mtime=0)).decode()
def unpack(m):
 p=dec(m['p'],np.float32).reshape(-1,3).astype(float)/S;p[:,1]=FLOOR-p[:,1]
 return p,dec(m['i'],np.uint32).reshape(-1,3).astype(int),dec(m['c'],np.uint8).reshape(-1,3).astype(float)
def pack(name,kind,p,f,c):
 q=p.copy();q[:,1]=FLOOR-q[:,1];q*=S
 return {'name':name,'kind':kind,'p':enc(q.astype(np.float32)),'i':enc(f.astype(np.uint32)),'c':enc(np.clip(np.rint(c),0,255).astype(np.uint8))}
def sm(v):v=np.clip(v,0,1);return v*v*(3-2*v)
def adj(f,n):
 e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);e=np.vstack([e,e[:,::-1]])
 a=coo_matrix((np.ones(len(e),np.float32),(e[:,0],e[:,1])),shape=(n,n)).tocsr();a.data[:]=1
 return diags(1/np.maximum(np.asarray(a.sum(1)).ravel(),1))@a
def normal(p,f):
 # Outward normals in actual 3D world, corrected for reflected reference coordinates.
 q=p*np.array([1,-1,1]);a=q[f[:,0]];b=q[f[:,1]];c=q[f[:,2]]
 n=np.cross(b-a,c-a);out=np.zeros_like(q)
 for k in range(3):np.add.at(out,f[:,k],n)
 out/=np.maximum(np.linalg.norm(out,axis=1,keepdims=True),1e-9)
 # determine outward orient through median central torso normals.
 x,y,z=p.T;test=(y>430)&(y<570)&(abs(x)<40)&(z>30)
 if test.any() and np.median(out[test,2])<0:out*=-1
 return out*np.array([1,-1,1])
def headmap(p):
 x,y,z=p.T
 p[:,1]=y+13*sm((335-y)/62)+14*sm((214-y)/110)
 return p
def smoothgeom(p,f,w,steps=12):
 W=adj(f,len(p));q=p.copy()
 for _ in range(steps):
  q+=.56*w[:,None]*(W@q-q);q-=.50*w[:,None]*(W@q-q)
 return q,W
meshes={m['name']:unpack(m) for m in src['meshes']}
p,f,old=meshes['skin-body']; x,y,z=p.T
# Local geometry: remove short's cuff imprint and flattening underneath garment, soften voxel terracing.
w=.65+.35*np.exp(-((y-642)/45)**2); w*=1-.55*sm((230-y)/50)*np.exp(-(x/32)**2)*(z>40)
p,W=smoothgeom(p,f,w,18);x,y,z=p.T
# Smooth each anatomical section from its own neighboring leg shape, not a transferred mannequin.
for lo,hi,center,band in [(610,735,48,14),(1010,1122,38,9)]:
 for s in [-1,1]:
  rows=np.arange(lo,hi+1,3); vals=[]
  for yy in rows:
   v=p[(np.abs(y-yy)<2.6)&(s*x>0)&(np.abs(x)<125)]
   if len(v)<8:vals.append([np.nan]*4);continue
   q=np.quantile(v[:,[0,2]],[.015,.985],axis=0);vals.append([q[:,0].mean(),q[:,1].mean(),(q[1,0]-q[0,0])/2,(q[1,1]-q[0,1])/2])
  a=np.asarray(vals)
  for j in range(4):
   g=np.isfinite(a[:,j]);a[:,j]=np.interp(rows,rows[g],a[g,j]);a[:,j]=gaussian_filter1d(a[:,j],band/3,mode='nearest')
  q=(s*x>0)&(y>lo)&(y<hi)&(abs(x)<122); yy=y[q];u=np.column_stack([np.interp(yy,rows,a[:,j]) for j in range(4)])
  cx,cz,rx,rz=u.T;dx=x[q]-cx;dz=z[q]-cz;ang=np.arctan2(dx/np.maximum(rx,1),dz/np.maximum(rz,1)); rr=np.sqrt((dx/np.maximum(rx,1))**2+(dz/np.maximum(rz,1))**2)
  # Correct only vertical ridge departures, preserving anatomical horizontal detail.
  targetx=cx+rx*np.sin(ang)*np.clip(rr,.94,1.035);targetz=cz+rz*np.cos(ang)*np.clip(rr,.94,1.035)
  bw=sm((yy-lo)/22)*sm((hi-yy)/22)*(.90 if lo==610 else .72)
  if lo==610:
   contract=3.2*sm((680-yy)/46)*sm((yy-614)/16)
   targetx-=contract*np.sin(ang);targetz-=contract*np.cos(ang)
  p[q,0]+=bw*(targetx-x[q]);p[q,2]+=bw*(targetz-z[q])
 x,y,z=p.T
# Pelvis underneath shorts: remove exaggerated pants width and fabric bulge with a smooth anatomical envelope.
q=(y>505)&(y<642)&(abs(x)<107)
w=sm((y[q]-505)/40)*sm((642-y[q])/40)
p[q,0]*=1-.045*w;p[q,2]=8+(p[q,2]-8)*(1-.055*w)
# Foot: retain five toes; lift the medial arch and round dorsal toe profile, soften the ankle step.
x,y,z=p.T
side=np.sign(x);inner=side*(39-x*side) # unused nomenclature; medial falls toward center
med=sm((47-abs(x))/23)
arch=np.exp(-((z-11)/25)**2)*med*sm((y-1134)/12)
p[:,1]-=5.2*arch
for j,(cx,tip,rad) in enumerate(zip([19,30.8,41.1,50.6,59.5],[87,85,81,76,71],[6.6,4.8,4.4,4,3.6])):
 zone=np.exp(-((abs(x)-cx)/max(4,rad))**2-((z-(tip-8))/9)**2)*sm((y-1117)/12)*sm((1146-y)/7)
 p[:,1]-=2.1*zone
# Neck head reposition uses one transform for all facial features, ears and hair.
p=headmap(p)
x,y,z=p.T
# Mild rounded nose tip relief, no enlargement of whole face; small nostril depressions.
nose=np.exp(-(x/7.8)**2-((y-236)/5.8)**2)*sm((z-50)/13)
p[:,2]+=1.6*nose
# Rounded throat transition instead of a sharp straight neck wall.
neckrise=np.exp(-((y-287)/13)**2)*sm((z-5)/19)*sm((23-abs(x))/12)
p[:,2]+=2.6*neckrise
# painting from regional 3D pigments: remove source JPEG outlines; skin continuous around 360 degrees
def skinpaint(p,f,old=None):
 n=normal(p,f);x,y,z=p.T;d=np.maximum(0,n@np.array([-.30,-.52,.80]));fill=np.maximum(0,n@np.array([.65,-.12,-.75]))
 base=np.array([249,220,200.])
 shade=(.94+.055*d+.023*fill+.018*np.maximum(0,-n[:,1]));c=base[None,:]*shade[:,None]
 # Local anatomical blush and subtle cool relief; flatter anime but not a flat photograph.
 cheek=np.exp(-((abs(x)-38)/15)**2-((y-244)/12)**2)*sm((z-32)/20)
 nose=np.exp(-(x/13)**2-((y-235)/9)**2)*sm((z-42)/23)
 elbow=np.exp(-((abs(x)-135)/21)**2-((y-454)/20)**2)
 knee=np.exp(-((abs(x)-38)/20)**2-((y-835)/23)**2)*sm((z+10)/28)
 toe=sm((y-1120)/22)*sm((z-48)/30)
 blush=np.clip(cheek*.64+nose*.22+knee*.22+elbow*.16+toe*.24,0,.72)
 c=c*(1-blush[:,None])+np.array([247,183,165])*blush[:,None]
 # Low-frequency native pigment with small variation; no traced graphic outlines.
 grain=np.sin(x*.23+y*.15)*np.cos(z*.38-y*.13)
 c+=grain[:,None]*np.array([.65,.85,.75])
 if old is not None:
  # Preserve only broad low-contrast residual pigment, blend all skin equally.
  c+=np.clip(old-base,-15,15)*.13
 return np.clip(c,0,255)
c=skinpaint(p,f,old)
# Repaint each toenail on its actual dorsal curved surface with rounded pigment, not a flat overlay.
x,y,z=p.T
for cx,tip,rx in zip([19,30.8,41.1,50.6,59.5],[87,85,81,76,71],[4.9,3.8,3.3,3.1,2.6]):
 ell=((abs(x)-cx)/rx)**2+((z-(tip-5.5))/4.3)**2
 q=(ell<1.15)&(y>1120)&(y<1146)
 if q.any():
  yp=np.quantile(y[q],.17)
  w=sm((1.1-ell)/.27)*np.exp(-((y-yp)/2.8)**2)
  c=c*(1-w[:,None]*.85)+np.array([238,185,174])*w[:,None]*.85
# Preserve fingers; weld hand wrist to body later, improve nail pigment, round skin using reference anatomical proportions.
hands=[]
for name in ['hand-1','hand1']:
 hp,hf,hc=meshes[name]; hp,HW=smoothgeom(hp,hf,np.ones(len(hp)),10)
 hn=normal(hp,hf); base=skinpaint(hp,hf,hc);x,y,z=hp.T
 # Captured hand's own nails are localized by its native warm pigments and dorsal-facing normals.
 nail=np.clip((hc[:,0]-hc[:,1]-19)/35,0,1)*np.clip((230-hc[:,1])/35,0,1)*sm((y-590)/25)*np.maximum(0,hn[:,2])
 nail=HW@HW@nail;base=base*(1-nail[:,None]*.8)+np.array([238,190,175])*nail[:,None]*.8
 # Reference-local knuckles and nail bed: identify five actual distal surfaces in the measured A-pose.
 s=-1 if name.endswith('-1') else 1
 a,b,wrist=np.array(src['armA'][str(s)]);direction=wrist-b;direction/=np.linalg.norm(direction);side=np.cross(direction,[0,0,1.]);side/=np.linalg.norm(side);side*=s;dorsal=np.cross(side,direction);dorsal*=np.sign(dorsal[2])
 R=hp-wrist;u=R@direction;v=R@side;dn=R@dorsal
 for cu,cv,ru,rv in [(25,-24,4.1,3.0),(61,-11.6,4.8,2.6),(65,2.5,5.0,2.8),(60,16.7,4.8,2.65),(50,28,4,2.4)]:
  # Smooth the tapered fingertip without merging adjacent fingers.
  vol=np.exp(-((u-(cu-3))/5.0)**2-((v-cv)/4.5)**2);hp-=vol[:,None]*direction[None,:]*.45
  ell=((u-(cu-4.0))/ru)**2+((v-cv)/rv)**2;zone=(ell<1.3)
  if not zone.any():continue
  top=np.quantile(dn[zone],.78);nw=sm((1.12-ell)/.28)*np.exp(-((dn-top)/1.75)**2)
  base=base*(1-nw[:,None]*.86)+[236,182,167]*nw[:,None]*.86
  hp+=nw[:,None]*dorsal[None,:]*.27

 hands.append((name,hp,hf,base))
# Boundary-conforming garment clipping on the actual corrected body surface.
# Triangles intersecting a scalar cut are clipped and crossing vertices welded.
def clipmesh(p,f,field,attrs=None):
 inside=field>=0; P=[];C=[];FF=[];cache={}
 def vertex(i):
  k=('v',int(i))
  if k not in cache:cache[k]=len(P);P.append(p[i]);C.append(attrs[i] if attrs is not None else p[i])
  return cache[k]
 def cross(i,j):
  k=('e',min(i,j),max(i,j))
  if k not in cache:
   t=field[i]/(field[i]-field[j]);cache[k]=len(P);P.append(p[i]+t*(p[j]-p[i]));C.append((attrs[i]+t*(attrs[j]-attrs[i])) if attrs is not None else P[-1])
  return cache[k]
 valid=np.any(inside[f],axis=1)
 for tri in f[valid]:
  out=[]
  for i,j in zip(tri,np.roll(tri,-1)):
   if inside[i]:out.append(vertex(i))
   if inside[i]!=inside[j]:out.append(cross(i,j))
  for j in range(1,len(out)-1):FF.append([out[0],out[j],out[j+1]])
 return np.asarray(P),np.asarray(FF,int),np.asarray(C)
def edges(f):
 ee=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);se=np.sort(ee,axis=1);_,idx,num=np.unique(se,axis=0,return_index=True,return_counts=True)
 return ee[idx[num==1]]
def loops(b):
 # undirected boundary loops.
 a={}
 for u,v in b:a.setdefault(u,[]).append(v);a.setdefault(v,[]).append(u)
 out=[];seen=set()
 for u in a:
  if u in seen:continue
  seq=[u];prev=-1;cur=u
  while True:
   seen.add(cur);n=[x for x in a[cur] if x!=prev and x not in seen]
   if not n:break
   nxt=n[0];seq.append(nxt);prev,cur=cur,nxt
  out.append(np.array(seq))
 return out
# Weld the two hands at their measured wrist plane with a triangulated annulus.
def join_hand(p,f,c,hp,hf,hc,s):
 wrist=np.array(src['armA'][str(s)][2]);el=np.array(src['armA'][str(s)][1]);d=(wrist-el);d/=np.linalg.norm(d)
 # Near the wrist and away from thighs; clip only the terminating arm.
 armcut=(p-wrist)@d
 field=np.maximum(-armcut, np.maximum(145-s*p[:,0],np.maximum(490-p[:,1],p[:,1]-680)))
 pp,ff,cc=clipmesh(p,f,field,c)
 ph,fh,ch=clipmesh(hp,hf,(hp-wrist)@d,hc)
 lb=loops(edges(ff));lh=loops(edges(fh))
 if not lb or not lh:print('wrist fallback',s);return p,f,c,False
 b=min(lb,key=lambda L:np.linalg.norm(pp[L].mean(0)-wrist));h=min(lh,key=lambda L:np.linalg.norm(ph[L].mean(0)-wrist))
 # The rings can have different vertex counts. Connect angularly with zipper triangulation.
 u=np.cross(d,[0,0,1.]);u/=np.linalg.norm(u);v=np.cross(d,u)
 def ordered(A,L):
  q=A[L]-wrist;t=np.arctan2(q@v,q@u);o=np.argsort(t);return L[o],t[o]
 b,bt=ordered(pp,b);h,ht=ordered(ph,h);base=len(pp)
 # Align radius of each ring toward the other's shape with a small smooth common midpoint.
 center=(pp[b].mean(0)+ph[h].mean(0))/2
 for L,A in [(b,pp),(h,ph)]:
  C=A[L].mean(0);A[L]+=(center-C)*.65
 hf2=fh+base;pair=[];i=j=0
 while i<len(b) or j<len(h):
  b0=b[i%len(b)];h0=h[j%len(h)]+base
  nb=bt[(i+1)%len(b)]+(2*np.pi if i+1>=len(b) else 0);nh=ht[(j+1)%len(h)]+(2*np.pi if j+1>=len(h) else 0)
  if i<len(b) and (j>=len(h) or nb<=nh):pair.append([b0,b[(i+1)%len(b)],h0]);i+=1
  else:pair.append([b0,h[(j+1)%len(h)]+base,h0]);j+=1
 outp=np.vstack([pp,ph]);outf=np.vstack([ff,hf2,np.array(pair)]);outc=np.vstack([cc,ch])
 print('wrist rings',s,len(b),len(h),'remaining edges',len(edges(outf)),flush=True)
 return outp,outf,outc,len(edges(outf))==0
# Garments constructed before wrist weld; wrist area is outside cut.
def shell(name,p,f,field,base,paint):
 pp,ff,orig=clipmesh(p,f,field)
 b=edges(ff);ll=loops(b);print(name,'boundary loops',list(map(len,ll)),flush=True)
 n=normal(pp,ff)
 # Mesh may be open; normals verified later against original surface offsets.
 # For each vertex derive normal from body's actual closed surface, not from clipped boundary.
 sn=normal(p,f);dist,ii=cKDTree(p).query(pp,k=3);ww=1/(dist+.06)**2;nn=(sn[ii]*ww[:,:,None]).sum(1)/ww.sum(1)[:,None];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
 # True shell with outside, inside and a rim on each opening.
 off=np.full(len(pp),3.2 if name=='top' else 4.2)
 if name=='shorts':off+=1.9*sm((pp[:,1]-636)/6)*sm((653-pp[:,1])/4)
 outer=pp+nn*off[:,None];inner=pp+nn*(off-1.35)[:,None];L=len(pp)
 walls=np.vstack([np.column_stack([b[:,1],b[:,0],b[:,0]+L]),np.column_stack([b[:,1],b[:,0]+L,b[:,1]+L])])
 ff2=np.vstack([ff,ff[:,::-1]+L,walls]);P=np.vstack([outer,inner]);
 # Native cloth pigments: use boundary proximity as trim, independently draw seams and details in 3D.
 bd=np.unique(b);bdist=cKDTree(pp[bd]).query(pp)[0]
 co=paint(outer,nn,bdist);co2=np.vstack([co,co*.88])
 return pack(name,'cloth',P,ff2,co2)
def top_paint(p,n,bd):
 x,y,z=p.T;fr=sm((z+4)/30);bk=1-fr
 base=np.tile([49.,78.,158.],(len(p),1))
 diff=.95+.10*np.maximum(0,n@np.array([-.3,-.4,.82]));base*=diff[:,None]
 # Bust / waist fabric folds are stylized local strokes, not full bands across the shirt.
 folds=np.exp(-((y-403-.17*abs(x))/4.8)**2)*sm((abs(x)-22)/25)*fr + .8*np.exp(-((y-449+.13*abs(x))/3.8)**2)*sm((abs(x)-18)/25)*fr
 folds+=.42*np.exp(-((y-400+.34*(abs(x)-25))/6)**2)*sm((abs(x)-20)/38)*bk
 base-=folds[:,None]*np.array([11,13,19])
 trim=np.exp(-((bd-1.6)/1.1)**2);base=base*(1-trim[:,None]*.35)+[65,92,174]*trim[:,None]*.35
 hem=np.exp(-((y-471)/1.5)**2);base=base*(1-hem[:,None]*.35)+[36,60,122]*hem[:,None]*.35
 return base
def shorts_paint(p,n,bd):
 x,y,z=p.T;ax=abs(x);fr=sm((z+1)/28);bk=1-fr
 base=np.tile([48.,72.,91.],(len(p),1));base*= (.96+.1*np.maximum(0,n@np.array([-.3,-.4,.82])))[:,None]
 # pockets, fly, waistband, rolled cuffs; use geometric rest-space coordinates.
 waist=sm((541-y)/5);base=base*(1-waist[:,None]*.22)+[55,80,99]*waist[:,None]*.22
 seam=np.exp(-((y-540)/1.8)**2)*.78
 # curved front pocket: quadratic trough, and belt loop strokes.
 pocketY=545+19*np.sqrt(np.clip(1-((ax-60)/25)**2,0,1));pc=np.exp(-((y-pocketY)/2.0)**2)*sm((ax-36)/6)*sm((85-ax)/8)*fr
 # back pentagonal pocket seam, scalar boundary distances.
 py=y-575;px=ax-52;edge=np.minimum(np.minimum(abs(px-21),abs(px+21)),np.minimum(abs(py+22),abs(py-17+abs(px)*.43)))
 bp=np.exp(-(edge/1.9)**2)*(abs(px)<22)*(py>-24)*(py<19)*bk
 fly=np.exp(-((ax-5.8)/1.85)**2)*sm((y-541)/4)*sm((593-y)/8)*fr
 side=np.exp(-((ax-84)/2.0)**2)*sm((y-538)/7)*sm((649-y)/8)
 cuff=sm((y-637)/4);base=base*(1-cuff[:,None]*.62)+[66,90,108]*cuff[:,None]*.62
 cuffline=np.exp(-((y-638)/1.65)**2)
 seam=np.maximum.reduce([seam,pc,bp,fly,side*.6,cuffline*.9])
 base=base*(1-seam[:,None]*.70)+[23,43,62]*seam[:,None]*.70
 # seam highlights and native belt button
 button=(x/3.15)**2+((y-535)/3.15)**2;bt=sm((1.12-button)/.35)*fr; base=base*(1-bt[:,None])+[158,165,162]*bt[:,None]
 return base
x,y,z=p.T
# Anatomical neckline and cavas: actual shoulder surface; y coordinate increases downwards.
front=sm((z+7)/25); neck=303+36*np.sqrt(np.maximum(0,1-(abs(x)/44)**2))*front+24*np.sqrt(np.maximum(0,1-(abs(x)/40)**2))*(1-front)
# armhole cutoff incl torso side, shoulders retained as straps
outer=np.interp(y,[300,312,332,350,368,385,410,440,475],[60,71,64,58,63,78,80,69,66])
ft=np.minimum.reduce([y-neck,475-y,outer-abs(x)])
top=shell('top',p,f,ft,[49,78,158],top_paint)
# each leg opening is on the real separated leg, not two painted rings.
fs=np.minimum.reduce([y-521,650-y,107-abs(x)])
shorts=shell('shorts',p,f,fs,[48,72,91],shorts_paint)
# weld hands if boundary is manifold (never lose a digit).
for name,hp,hf,hc in hands:
 s=-1 if name.endswith('-1') else 1
 pp,ff,cc,ok=join_hand(p,f,c,hp,hf,hc,s)
 if ok:p,f,c=pp,ff,cc
 else: print('Retain original hand as separate piece',name); # appended below if needed
 if not ok: meshes[name]=(hp,hf,hc)
 else: meshes.pop(name,None)
# Weld shading continuity: orient the joined manifold consistently, then fair only the wrist seam.
def orient_faces(p,f):
 # Every edge of this closed skin has two incident faces. Propagate orientation parity.
 M=len(f);u=f.ravel();v=f[:,[1,2,0]].ravel();key=np.minimum(u,v).astype(np.int64)*len(p)+np.maximum(u,v)
 idx=np.argsort(key);ii=idx[::2];jj=idx[1::2]
 if len(ii)!=len(jj) or not np.all(key[ii]==key[jj]):return f
 a=ii//3;b=jj//3;par=(u[ii]==u[jj]).astype(np.int8)
 from scipy.sparse import coo_matrix
 G=coo_matrix((par+1,(a,b)),shape=(M,M)).tocsr();H=coo_matrix((par+1,(b,a)),shape=(M,M)).tocsr();G=G+H
 state=np.full(M,-1,np.int8)
 from collections import deque
 for root in range(M):
  if state[root]>=0:continue
  state[root]=0;q=deque([root])
  while q:
   k=q.popleft()
   for l,t in zip(G.indices[G.indptr[k]:G.indptr[k+1]],G.data[G.indptr[k]:G.indptr[k+1]]):
    if state[l]<0:state[l]=state[k]^(t-1);q.append(l)
 f=f.copy();f[state==1]=f[state==1][:,::-1]
 q=p*np.array([1,-1,1]);tri=q[f];vol=np.einsum('ij,ij->i',tri[:,0],np.cross(tri[:,1],tri[:,2])).sum()
 if vol<0:f=f[:,::-1]
 return f
f=orient_faces(p,f)
w=np.zeros(len(p))
for side in [-1,1]:
 wrist=np.asarray(src['armA'][str(side)][2]);dist=np.linalg.norm(p-wrist,axis=1);w=np.maximum(w,np.exp(-(dist/12.5)**2))
W=adj(f,len(p))
for _ in range(22):p+=.47*w[:,None]*(W@p-p)
# Smooth paint across the former wrist boundary without touching nails.
for _ in range(8):c+=.36*w[:,None]*(W@c-c)
out=[pack('skin-body','skin',p,f,c)]
for name in ['hand-1','hand1']:
 if name in meshes:
  hp,hf,hc=meshes[name];out.append(pack(name,'skin',hp,hf,hc))
out += [top,shorts]
for name in ['ear-1','ear1']:
 ep,ef,ec=meshes[name];ep,EW=smoothgeom(ep,ef,np.ones(len(ep)),8);ep=headmap(ep);ec=skinpaint(ep,ef,ec);out.append(pack(name,'head',ep,ef,ec))
# Hair: preserve Sora's measured bob shape; paint native bands following its 3D direction.
hp,hf,hc=meshes['hair-profile-rebuild'];hp,HW=smoothgeom(hp,hf,np.ones(len(hp)),13);hp=headmap(hp)
x,y,z=hp.T;hn=normal(hp,hf);a=np.arctan2(x,z-3)
# Structure-driven velvet-purple base and shaped broad silky highlight.
ridge=.5+.5*np.cos(a*13+.006*(y-150)**2/10+1.35*np.sin((y-100)/41))
hf0=np.exp(-((y-172-7*np.sin(a*2)-3*np.sin(a*7))/13)**2)
front=.63+.37*sm((z+37)/70);light=np.clip(.14+.20*ridge+.53*hf0*front+.13*np.maximum(0,hn@np.array([-.3,-.55,.78])),0,1)
base=np.array([49,48,80]);hi=np.array([134,126,173])
hc2=base+light[:,None]*(hi-base)
# Keep only a tiny smoothed color residual from her own captured palette, not outlines or raster highlights.
res=hc-np.array([75,74,116])
for _ in range(8):res=.32*res+.68*(HW@res)
luma=res@np.array([.3,.5,.2]);groove=sm((-luma-4)/23);highlight=sm((luma-8)/30)
# A continuous shallow sculpted groove follows the captured flow. Paint rebuilt in XYZ.
hp-=hn*groove[:,None]*1.15
hc2=hc2*(1-groove[:,None]*.40)+np.array([34,32,61])*groove[:,None]*.40
hc2=hc2*(1-highlight[:,None]*.24)+np.array([152,141,189])*highlight[:,None]*.24
hc2+=np.clip(res,-10,10)*.13
# Edge fairing at cut bangs and nape: smooth the materialized boundary rather than aliasing.
bd=edges(hf)
if len(bd):
 bidx=np.unique(bd);WB=adj(hf,len(hp));ww=np.zeros(len(hp));ww[bidx]=1
 for _ in range(12):hp+=.29*ww[:,None]*(WB@hp-hp)

out.append(pack('hair-profile-rebuild','hair',hp,hf,hc2))
src['meshes']=out;src.pop('armSupport',None);src.pop('shoulderCorrection',None);src.pop('headStart',None);src.pop('headVertexCount',None)
src['meta']['revision']='Sora native pigments, reconstructed body contours, physical top and shorts shells, integrated hand wrist, local head/neck and hair refinement.'
(D/'Sora-revisada.json').write_text(json.dumps(src,separators=(',',':')))
print('result',[(m['name'],len(dec(m['p'],np.float32))//3,len(dec(m['i'],np.uint32))//3) for m in out])
