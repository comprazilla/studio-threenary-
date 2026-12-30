from pathlib import Path
Path("pecas").mkdir(exist_ok=True)
import numpy as np,json,struct,sys
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
from pathlib import Path
# width, length, arch, toe tip positions, fan
feet=[(.91,.94,23,[200,192,181,166,149],.5),(.95,.97,16,[189,202,191,171,150],1.1),(1.03,.9,10,[192,193,189,175,156],.7),
(1.03,1.07,20,[204,194,182,163,142],.62),(1.01,1.1,26,[194,207,193,176,154],1.32),(1.13,1.02,11,[202,201,197,182,160],.98)]
# width, length, fan, thumb opening, fingertips
hands=[(.90,.96,.62,.83,[167,180,171,144]),(.97,.94,1.36,1.15,[165,174,170,144]),(1.02,.88,.83,.94,[155,168,166,142]),
(1.06,1.06,.58,.91,[168,177,175,146]),(1.03,1.09,1.2,1.12,[175,186,171,148]),(1.16,1,.86,1.04,[158,168,168,146])]
def blend(a,b,r):return np.minimum(a,b)-np.maximum(r-abs(a-b),0)**2/(4*r)
def ball(cx,cy,cz,a,b,c):
 return (np.sqrt(((X-cx)/a)**2+((Y-cy)/b)**2+((Z-cz)/c)**2)-1)*min(a,b,c)
def tube(nodes,k=2):
 out=999
 for (a,b,c,r),(d,e,f,s) in zip(nodes,nodes[1:]):
  u,v,w=d-a,e-b,f-c
  t=np.clip(((X-a)*u+(Y-b)*v+(Z-c)*w)/(u*u+v*v+w*w),0,1)
  out=blend(out,np.sqrt((X-a-t*u)**2+(Y-b-t*v)**2+(Z-c-t*w)**2)-r-(s-r)*t,k)
 return out
def section(rows,u):
 return np.moveaxis(PchipInterpolator(*[np.array(rows)[:,i] for i in (0,slice(1,None))])(u.clip(rows[0][0],rows[-1][0])).astype('f'),-1,0)
def foot():
 w,l,arch,tips,fan=feet[i]
 cx,r,hi,lo=section([(-73,0,1,35,33),(-69,0,15,56,13),(-58,0,26,72,3),(-37,0,32,91,0),(-10,0,33,103,0),(18,1,34,92,1),(55,2,40,67,2),(86,2,48,53,0),(106,1,52,45,0),(125,-3,48,39,0),(138,-9,37,34,2),(150,-16,21,25,7),(155,-18,2,18,15)],Z)
 u=(X-cx)/r
 lo=lo+arch*np.exp(-((Z-40)/37)**2)*np.clip(.45-.82*u,0,1)
 hi=hi-6*np.clip(u,-1,1)*np.clip((Z-8)/69,0,1)+(arch-17)*.5*np.exp(-((Z-48)/45)**2)
 h=np.maximum((hi-lo)/2,1)
 f=np.maximum(((abs(u)**2.4+abs((Y-lo-h)/h)**2.4)**(1/2.4)-1)*np.minimum(r,h),np.maximum(-73-Z,Z-155))
 a,b,c=section([(38,20,24,-20),(72,29,35,-17),(100,29,36,-15),(136,25,31,-17),(166,27,33,-19)],Y)
 f=blend(f,np.maximum(38-Y,(np.sqrt((X/a)**2+((Z-c)/b)**2)-1)*a),21)
 for p in [(-24,111,-5,7,12,12),(24,98,-17,8,14,12)]:f=blend(f,ball(*p),7)
 for j,(x,r) in enumerate(zip([-34,-7.5,13.8,32.6,49.8],[14.9,11.05,9.8,8.95,8.1])):
  z=tips[j]-r*.92-11; b=139-5*j; end=x+(j-1)*fan*.37
  row=[(x*.82,22-j*1.55,b-20,r+3),(x,15-j*1.5,b,r*1.04),((x+end)/2,r*.88+2,(b+z)/2,r*.91),(end,r*.95,z,r*.95)]
  digit(row,5)
  f=blend(f,tube(row),1.1+3.9*np.clip((b+13-Z)/12,0,1))
 return np.maximum(f,Y-160)
def hand():
 w,l,fan,th,tips=hands[i]
 cx,r,h=section([(-63,0,31,20),(-30,0,27,19),(0,0,25,16),(18,0,30,16),(43,0,38,15),(64,0,41,14),(78,2,40,12),(87,5,33,9),(94,9,19,6),(97,10,4,2)],Z)
 u=(X-cx)/np.maximum(1,r)
 y=-4*u*u+2*np.exp(-((Z-52)/32)**2)
 f=np.maximum(((abs(u)**2.55+abs((Y-y)/h)**2.55)**(1/2.55)-1)*h,np.maximum(-49-Z,Z-97))
 f=blend(f,ball(17,-10,34,16,10,31),7)
 f=blend(f,ball(-22,-10,39,13,7,32),6)
 for j,(x,r,root,dx) in enumerate(zip([30,9,-12,-31],[9.85,10,9.45,8.15],[83,87,82,72],[14,3,-9,-24])):
  L=tips[j]-root-r*.78
  row=[(x+dx*fan*t,1-3*(x/30)**2-12*t*t,root+t*L,r*k) for t,k in [(-.13,1.1),(.2,.91),(.46,.94),(.62,.81),(.77,.85),(1,.77)]]
  digit(row,4);f=blend(f,tube(row,1.35),3.3)
 row=[(19,-7,21,15),(36,-11,32,14),(45*th+3,-14,44,11),(59*th,-17,59,10),(69*th,-19,81,8.9)]
 digit(row,4);f=blend(f,tube(row),7)
 return f
def digit(row,k):digits.append(np.array(row))
def pack(name,p,idx,col,moves,meta):
 data=bytearray(); views=[];acc=[]
 def add(arr,typ=5126):
  a=np.ascontiguousarray(arr,'<f4' if typ==5126 else '<u4')
  views.append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes));data.extend(a.tobytes())
  acc.append(dict(bufferView=len(views)-1,componentType=typ,count=len(a),type='VEC3' if a.ndim==2 else 'SCALAR',min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist()))
  return len(acc)-1
 prim=dict(attributes=dict(POSITION=add(p),COLOR_0=add(col)),indices=add(idx.flatten(),5125),targets=[dict(POSITION=add(m)) for m in moves])
 a,b,c=p[idx].transpose(1,0,2)
 normal=np.zeros_like(p)
 face=np.cross(b-a,c-a)
 for corner in idx.T:np.add.at(normal,corner,face)
 length=np.linalg.norm(normal,axis=1)
 normal[length<1e-14]=[0,1,0]
 prim['attributes']['NORMAL']=add(normal/np.linalg.norm(normal,axis=1)[:,None])
 obj=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=name,extras=meta)],meshes=[dict(primitives=[prim],weights=[0]*5,extras=dict(targetNames=meta['dedos']))],bufferViews=views,accessors=acc,buffers=[dict(byteLength=len(data))])
 a=json.dumps(obj).encode();a+=b' '*(-len(a)%4)
 Path('pecas/'+name+'.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(a)+len(data),len(a),0x4e4f534a)+a+struct.pack('<I4s',len(data),b'BIN\0')+data)
def sat(v):return np.clip(v,0,1)
def smooth(v):
 a=sat(v);return a*a*(3-2*a)
def stroke(a,b):return np.exp(-(a/b)**2)
def paint():
 x,y,z=p.T
 tone=[[244,181,142],[200,128,95],[138,78,59]][i%3]
 c=np.tile(np.array(tone,dtype=float),(len(x),1))
 def tint(t,v):c[:]+=t[:,None]*np.array(v)
 if H:
  tint(smooth(-y/13)*smooth(z/30),[18,13,10])
  for curve in [70-.16*x-.003*x*x,53+.19*x,20+.79*x+.016*x*x,1+.05*x]:
   tint(stroke(z-curve,1.35)*smooth(-y/10)*sat((37-abs(x))/8),[-36,-30,-22])
  for a in [-31,-12,9,30]:
   tint(stroke(x-a*(.27+.73*z/81),2.6)*stroke(z-50,36)*smooth(y/10),[12,10,7])
 else:
  tint(smooth((8-y)/8),[14,8,5])
  for a in [-34,-7.5,13.8,32.6,49.8]:
   tint(stroke(x-a*(.28+.72*z/120),2.6)*stroke(z-85,38)*smooth((y-26)/15),[13,11,7])
  for a in [16,23]:tint(stroke(z-a+.25*(y-90),1.8)*stroke(y-94,18),[-19,-16,-12])
 weights=[];coords=[]
 for j,row in enumerate(digits):
  a,b=row[0,:3],row[-1,:3];v=b-a;v[1]=0;v/=np.linalg.norm(v);side=np.array([v[2],0,-v[0]])
  u=(p-b)@side;d=(p-b)@v;r=row[-1,3];L=(b-a)@v
  top=smooth((y-b[1])/r)
  mask=smooth((d+L)/(.34*L))*smooth((1.6*r-abs(u))/(.43*r))
  if H and j==4: mask*=smooth((x-31)/15)
  weights.append(mask);coords.append((u,d,r,L,v,side,b))
  tint(mask*stroke(d,1.65*r),[9,-10,-9])
  for t in [.29,.64]:
   tint(mask*stroke(d+L*t+.02*u*u,1.25),[-21,-19,-14])
  nail=((abs(u/(r*.69))**3+abs((d+.04*r)/(r*.65))**3)**(1/3))
  tint(top*stroke(nail-1,.18),[-52,-42,-35])
  m=smooth((1.04-nail)*6)*top
  c[:]+=m[:,None]*(np.array([248,185,164])-c)*(.75-.12*(i%3))
  tint(m*stroke(d-r*.46,1.25),[18,26,27])
  tint(m*stroke(u+r*.24,1.35),[14,12,11])
 # Subtle broken planes
 tint(np.sin(x*.31+z*.19+np.floor(y*.35))*np.sin(.38*z-.16*y),[4,4,3])
 moves=[]
 from scipy.sparse import coo_matrix
 dist=[]
 for row in digits:
  near=np.full(len(p),1e4)
  for a,b0 in zip(row,row[1:]):
   v=b0[:3]-a[:3];t=sat((p-a[:3])@v/(v@v))
   near=np.minimum(near,np.linalg.norm(p-a[:3]-t[:,None]*v,axis=1)-a[3]-t*(b0[3]-a[3]))
  dist.append(near)
 weights=np.eye(5)[np.argmin(dist,axis=0)]
 e=idx.ravel();g=coo_matrix((np.ones(len(e)),(e,idx[:,[1,2,0]].ravel())),shape=(len(p),len(p))).tocsr()
 degree=np.asarray(g.sum(axis=1))
 for _ in range(9):weights=.5*(weights+(g@weights)/degree)
 weights=weights.T
 for j,(u,d,r,L,v,side,b) in enumerate(coords):
  h=y-b[1]; q=d.copy()
  for t,angle in ([(.27,.43),(.61,.75),(.86,.58)] if H else [(.36,.16),(.78,.36)]):
   a=angle*smooth((d+t*L+7)/14)*((.54 if j==4 else .84) if H else -1)
   q,h=(q+t*L)*np.cos(a)+h*np.sin(a)-t*L,h*np.cos(a)-(q+t*L)*np.sin(a)
  delta=(q-d)[:,None]*v;delta[:,1]=h-y+b[1]
  if H and j==4:delta*=smooth((x-37)/24)[:,None]
  move=delta*weights[j,:,None]
  for _ in range(15 if H else 24):move=.35*move+.65*(g@move)/degree
  moves.append(move)
 return (sat(c/255)**2.2),moves
for H in [False,True]:
 for i in range(6):
  name=('Mao' if H else 'Pe')+('-FE' if i<3 else '-MD')+str(i%3+1)
  if len(sys.argv)>1 and name not in sys.argv:continue
  digits=[];step=1.38;orig=np.array([-86,-40,-60] if H else [-82,-6,-80])
  X,Y,Z=[a.astype('f') for a in np.ogrid[orig[0]:100:step,orig[1]:(39 if H else 168):step,orig[2]:218:step]]
  field=hand() if H else foot()
  p,idx,_,_=marching_cubes(gaussian_filter(field,.72),0,allow_degenerate=False)
  p=p*step+orig
  w,l=(hands if H else feet)[i][:2]
  scale=np.array([w if i<3 else -w,(l+w)/2,l])*.001
  def local(a):
   b=(a-[0,0,0 if H else -15])*scale
   if H:return b[:,[0,2,1]]*[1,1,-1]
   b[:,1]-=.11*scale[1]*1000;return b
  col,moves=paint()
  pos=local(p)
  if i>=3:idx=idx[:,::-1]
  meta=dict(dedos=['Indicador','Médio','Anelar','Mínimo','Polegar'] if H else ['Hálux','Segundo','Terceiro','Quarto','Mínimo'],eixos=[local(row[:,:3]).tolist() for row in digits],lado='E' if i<3 else 'D')
  pack(name,pos,idx,col,[local(p+m)-pos for m in moves],meta)
  print(name,len(p),len(idx),flush=True)
