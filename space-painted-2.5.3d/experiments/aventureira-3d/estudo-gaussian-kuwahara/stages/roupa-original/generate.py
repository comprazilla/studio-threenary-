import numpy as np, json, gzip,base64
from scipy.interpolate import PchipInterpolator
from pathlib import Path
H=Path(__file__).parent
Y=[548,565,585,610,650,700,750,800,850,900,950,985,1010,1030,1050]
rx=PchipInterpolator(Y,[63,102,116,119,107,101,94,91,104,120,128,125,123,112,78])
zb=PchipInterpolator(Y,[-65,-75,-78,-76,-73,-67,-63,-62,-63,-72,-83,-82,-77,-68,-58])
zf=PchipInterpolator(Y,[25,30,44,61,82,91,78,66,67,77,81,77,69,56,49])
A=[];TAU=2*np.pi
def surf(y,t,off):
 y0=np.clip(y,548,1050);r=rx(y0);back=zb(y0);front=zf(y0)
 x=(r+off)*np.sin(t);z=(back+front)*.5+((front-back)*.5+off)*np.cos(t)
 z+=max(np.cos(t),0)*np.exp(-((y-680)/65)**2)*7*np.exp(-((abs(x)-42)/28)**2)
 return [x,1699-y,z]
def fold(y,t,scale=1):
 return scale*(1.8*np.sin(t*8+.018*y)+.9*np.sin(t*17-.038*y)+1.4*np.sin(.091*y+t*4))
def add(name,layer,p,ii,col,group='bodyTorso',fabric=True):
 v=np.asarray(p,np.float32);tri=np.asarray(ii,np.uint32).reshape(-1,3)
 normals=np.zeros_like(v);e=np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]])
 for j in range(3):np.add.at(normals,tri[:,j],e)
 normals/=np.maximum(1e-7,np.linalg.norm(normals,axis=1)[:,None]);cx=v[:,0]
 # Handle orientation of lofts with outward-facing normal; global lighting enters from high/front-left.
 if np.mean(normals[:,0]*cx+normals[:,2]*v[:,2])<0 and layer not in ['belt','pouch']: normals*=-1
 shade=.78+.23*np.maximum(0,normals@np.array([-.34,.45,.826]))+.065*np.maximum(0,normals@np.array([.5,.5,-.7]))
 grain=1+.023*np.sin(v[:,0]*1.8+v[:,1]*.15)*np.sin(v[:,1]*1.6+v[:,2]*.3)+.013*np.sin(v[:,2]*1.16) if fabric else 1.
 if np.ndim(col)==1: col=np.repeat(np.array(col)[None,:],len(v),axis=0)
 c=np.clip(np.asarray(col)*shade[:,None]*(grain[:,None] if np.ndim(grain) else grain),0,255).astype(np.uint8)
 data=gzip.compress(np.rint(v*10).astype('<i2').tobytes()+c.tobytes()+tri.astype('<u2').tobytes(),6)
 A.append(dict(name=name,layer=layer,group=group,vertices=len(v),triangles=len(tri),fabric=fabric,data=base64.b64encode(data).decode()))
def grid(name,layer,f,col,nu=40,nv=45,group='bodyTorso',closed=False,fabric=True):
 p=[];c=[];ii=[]
 for j in range(nv+1):
  for i in range(nu+1):
   u=i/nu;v=j/nv;p.append(f(u,v));c.append(col(u,v) if callable(col) else col)
 for j in range(nv):
  for i in range(nu):
   a=j*(nu+1)+i;b=a+nu+1;ii.extend([[a,b,a+1],[b,b+1,a+1]])
 add(name,layer,p,ii,c,group,fabric)
cream=np.array([201,188,157]);teal=np.array([58,130,126]);dark=np.array([56,63,76]);short=np.array([43,47,55]);leather=np.array([71,54,46]);gold=np.array([190,155,81])
def edge(col,u,v):
 return col*(.84 if v<.035 or v>.965 else 1.)
def top(t,inner=False):
 a=abs((t+np.pi)%TAU-np.pi)
 return np.interp(a,[0,.30,.58,.92,1.45,1.74,2.15,2.48,np.pi],[650 if inner else 678,615,555,554,656,672,570,555,574])
def bodice(u,v,off,tone,inner=False):
 t=u*TAU;y=top(t,inner)+(848-top(t,inner))*v
 return surf(y,t,off+fold(y,t,.65)+np.sin(v*12+t)*1.5)
grid('camisa interna V sem mangas','under',lambda u,v:bodice(u,v,11,cream,True),lambda u,v:edge(cream,u,v),96,75)
grid('colete verde trespasse','teal',lambda u,v:bodice(u,v,16,teal),lambda u,v:edge(teal,u,v),96,75)
# Beige crossing cloth from right shoulder (viewer-right) to opposite waist. The band is offset above teal garment, not a texture overlay.
def wrap(u,v,off=21):
 y=554+270*v;center=1.02-1.66*v;wid=.21+.38*np.sin(np.pi*v*.88)
 t=center+(u-.5)*2*wid
 return surf(y,t,off+2.1*np.sin(np.pi*u)+fold(y,t,.8)+2*np.sin(v*19+u*3))
grid('faixa creme cruzada','wrap',wrap,lambda u,v:cream*(.83 if u<.035 or u>.965 else 1),38,80)
for i in (0,1):
 grid('debrum diagonal '+str(i),'wrap',lambda u,v,i=i:wrap(i+(u-.5)*.025,v,23),cream*.85,4,70)
# Long teal hem from under belt and wraps, rest clearances follow hip radii.
grid('barra tunica verde','teal',lambda u,v:surf(817+72*v+4*np.sin(TAU*u),TAU*u,20+fold(817+72*v,TAU*u,1.2)),lambda u,v:edge(teal,u,v),96,30)
# shorts shell that envelops the hidden body; thigh radii measured from original vertices.
def leg(u,v,s):
 y=1000+146*v;t=TAU*u;cx=s*(69+7*v);r=58+6*v;z=2+67*np.cos(t)
 return [cx+(r+9)*np.sin(t),1699-y,z+9*np.cos(t)]
grid('cintura dos shorts','shorts',lambda u,v:surf(849+189*v,TAU*u,13+fold(849+189*v,TAU*u,.4)),short,96,45)
for s in [-1,1]:
 grid('shorts '+str(s),'shorts',lambda u,v,s=s:leg(u,v,s),lambda u,v:short*(.84 if v>.963 else 1),60,44,group='thigh'+str(s))
# Skirt, a cream inner cloth hanging between dark panel edges.
def skirt(y,t,offset=0):
 a=(y-875)/250;radius=rx(np.clip(y,875,1010))+19+15*a;back=-84-9*a;front=89+4*a
 # vertically draping cloth folds are actual radial displacement.
 rfold=(1.6+5.0*a)*np.sin(9*t+.8*a)+2*a*np.sin(17*t)+15*max(0,np.cos(t))**12*np.exp(-((y-931)/72)**2)
 w=np.clip((y-875)/70,0,1);p=np.array(surf(y,t,26+offset+rfold));q=np.array([(radius+offset+rfold)*np.sin(t),1699-y,(front+back)*.5+((front-back)*.5+offset+rfold)*np.cos(t)]);return p*(1-w)+q*w
grid('saia interna creme','innerSkirt',lambda u,v:skirt(880+202*v,TAU*u,5),lambda u,v:edge(cream*.82,u,v),96,45)
# overlapping front panels, asymmetrical hems (right panel descends further)
def panel(u,v,t0,t1,y0,y1):
 t=t0+(t1-t0)*u;lo=y0+(y1-y0)*u+5*np.sin(np.pi*u);y=874+(lo-874)*v; t-=.28*v*u**5 if t1<0 else .075*v*(1-u)**5
 return skirt(y,t,13+2*np.sin(np.pi*u)*v)
for i,(t0,t1,y0,y1) in enumerate([(-3.23,-.11,1065,1084),(.01,3.08,1117,1065)]):
 f=lambda u,v,t0=t0,t1=t1,y0=y0,y1=y1:panel(u,v,t0,t1,y0,y1)
 grid('painel escuro '+str(i),'panels',f,lambda u,v:dark*(.72 if u<.025 or u>.975 or v>.975 else 1),72,65)
 # hem binding as a physical second layer
 grid('vivo da barra '+str(i),'panels',lambda u,v,f=f:np.array(f(u,.965+.035*v))+np.array([np.sin(t0+(t1-t0)*u)*1.4,0,np.cos(t0+(t1-t0)*u)*1.4]),dark*1.15,72,7)
# belts/sash
grid('faixa cintura escura','sash',lambda u,v:surf(793+51*v+6*np.sin(TAU*u),TAU*u,32+2*np.sin(v*8)),[44,51,59],100,25)
def belt(u,v,lower=False):
 t=TAU*u;y=(830 if not lower else 858)+(24 if not lower else 15)*v+(5 if not lower else 17)*np.sin(t-.35)
 return surf(y,t,42 if not lower else 45)
grid('cinto couro largo','belt',belt,lambda u,v:edge(leather,u,v),120,14,fabric=False)
grid('cinto couro inferior inclinado','belt',lambda u,v:belt(u,v,True),lambda u,v:edge(leather*.9,u,v),120,12,fabric=False)
# build tubes along curves with closed cross section; radii distinguish physical hardware and braid.
def tube(name,layer,path,r1,r2,col,group='bodyTorso',fac=8):
 P=np.asarray(path);out=[];ii=[]
 for j,p in enumerate(P):
  d=P[min(len(P)-1,j+1)]-P[max(0,j-1)];d=d/max(1e-6,np.linalg.norm(d))
  ref=np.array([0.,0.,1.])
  if abs(d@ref)>.94:ref=np.array([0.,1.,0.])
  a=np.cross(d,ref);a/=np.linalg.norm(a);b=np.cross(d,a)
  for i in range(fac):t=TAU*i/fac;out.append(p+r1*np.cos(t)*a+r2*np.sin(t)*b)
 for j in range(len(P)-1):
  for i in range(fac):a=j*fac+i;b=a+fac;an=j*fac+(i+1)%fac;bn=an+fac;ii.extend([[a,b,an],[an,b,bn]])
 add(name,layer,out,ii,col,group,False)
for s in [-1,1]:
 for i in range(32):
  path=[]
  t0=i/32*TAU
  for j in range(9):
   v=j/8;t=t0+s*.095*(v-.5);y=834+19*v+5*np.sin(t-.35);path.append(surf(y,t,45+1.8*np.sin(np.pi*v)))
  tube('tranca %d %d'%(s,i),'belt',path,2.8,1.5,leather*(1.17 if (i+(s+1)//2)%2 else 1.05))
# Gold rounded rectangular buckle at viewer-left; points trace actual surface.
t0=-.50;y0=833;path=[]
for t in np.linspace(0,TAU,45):
 a=np.sign(np.cos(t))*abs(np.cos(t))**.32;b=np.sign(np.sin(t))*abs(np.sin(t))**.32;path.append(surf(y0+14*b,t0+.18*a,51))
tube('fivela metal latão','belt',path,3.5,3.5,gold)
tube('pino fivela','belt',[surf(834,t,51) for t in np.linspace(-.65,-.33,14)],2,2,gold)
# belt tail lays over front panel, following skirt contour; leather braid marks.
def tail(u,v):
 t=.34+(u-.5)*.145+.03*np.sin(v*4);return skirt(851+128*v,t,23)
grid('ponta suspensa couro','belt',tail,leather,12,45,fabric=False)
for i in range(14):
 tube('tranca da ponta '+str(i),'belt',[np.asarray(tail(u,i/15+.06*u))+[0,0,1.7] for u in np.linspace(0,1,10)],2.2,1.1,leather*1.17)
grid('ponteira latão','belt',lambda u,v:np.array(tail(.1+.8*u,.89+.11*v))+[0,0,2.1],gold,10,14,fabric=False)
# rounded leather pouch at front-right hip with flap and clasp, modeled as real volume.
cp=np.array([112.,1699-937,83.]);angle=-.12
def pouch(u,v):
 t=TAU*u;phi=np.pi*v;sp=np.sin(phi);cx=np.sign(np.cos(t))*abs(np.cos(t))**.39;cz=np.sign(np.sin(t))*abs(np.sin(t))**.49
 q=np.array([34*cx*sp**.42,46*np.sign(np.cos(phi))*abs(np.cos(phi))**.52,25*cz*sp**.5])
 q[0],q[1]=q[0]*np.cos(angle)-q[1]*np.sin(angle),q[0]*np.sin(angle)+q[1]*np.cos(angle)
 return cp+q
grid('bolsa couro volume','pouch',pouch,leather*.95,56,36,fabric=False)
def flap(u,v):
 x=(u-.5)*62;y=33-34*v-8*(1-(2*u-1)**2);z=25+2*np.sin(np.pi*u)+2*np.sin(np.pi*v)
 return cp+[x,y,z]
grid('aba bolsa','pouch',flap,lambda u,v:edge(leather*1.12,u,v),30,26,fabric=False)
tube('costura aba','pouch',[flap(u,.94)+[0,0,1.] for u in np.linspace(.03,.97,30)],.8,.8,leather*1.45)
grid('botão bolsa','pouch',lambda u,v:cp+[4.8*np.cos(TAU*u)*np.sin(np.pi*v),8+4.8*np.sin(TAU*u)*np.sin(np.pi*v),29+2.4*np.cos(np.pi*v)],gold*.75,24,12,fabric=False)
# wrist-wraps on oblique captured arm rings; vary diagonally as cloth is wound.
for s in [-1,1]:
 def wrist(u,v,s=s):
  t=TAU*u;y=891+61*v+3*np.sin(t+v*7)
  cx=s*(234+26*v);cz=5+9*v;r=29-11*v;rz=24-7*v
  return [cx+(r+5)*np.sin(t),1699-y,cz+(rz+5)*np.cos(t)]
 grid('faixa pulso '+str(s),'wrists',wrist,lambda u,v:cream*(.82 if (v*5.6)%1<.10 else 1.0),60,55,group='arm'+str(s))
 
(H/'garments.json').write_text(json.dumps(A,separators=(',',':')))
print(len(A),'meshes',sum(a['vertices'] for a in A),'vertices',sum(a['triangles'] for a in A),'tris', (H/'garments.json').stat().st_size)
