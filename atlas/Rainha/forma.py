import numpy as np, json, trimesh

from refinar import loop
D=json.load(open('DNA.json'))['profundidade']
V=[];F=[];M=[]
def link(a,b,c,d,m=0):
 F.extend([[a,b,c],[a,c,d]]);M.extend([m,m])
def pt(p):
 V.append(p);return len(V)-1
rows=[];N=68
A=D['aneis']
ang,faceExp,noseExp=D['expoentes']
start,level,power=D['nuca']
turn,tilt,jaw,length,drop=D['mandibula']
begin,endY,depth,cx0,slope,origin,radius,cy0,ry0=D['sulco']
lip,width,passes=D['labios']
def sample(key,y):
 return np.interp(y,*np.array(D[key]).T)

def arc(i):
 a=abs((i+34)%68-34)
 return (np.pi/2)*(1-(1-a/20)**ang) if a<=20 else np.pi/2+(a-20)*np.pi/28
for y,w,z,t,b in D['aneis'][1:]:
 row=[]
 for i in range(N):
  a=arc(i);u=np.sin(a);x=w*u; co=np.cos(a)
  if co>0:
   base=sample('perfil',y) if D['perfil'][0][0]<=y<=D['perfil'][-1][0] else z
   height=t+(base-t)*co**faceExp
   span=sample('largura',y)
   height+=(z-base)*np.exp(-(x/span)**noseExp)
   for cx,cy,rx,ry,h in D['pinceladas']:
    height+=h*np.exp(-((x-cx)/rx)**2-((y-cy)/ry)**2)*min(1,co*3)
   if begin<y<endY:height-=depth*np.exp(-((x-cx0+slope*(y-origin))/radius)**2-((y-cy0)/ry0)**2)
   if y>lip:height+=min(1,co*3)*sum(h*np.exp(-((y-c-m*x)/r)**2) for h,c,m,r in passes)*np.exp(-(x/width)**4)
  else:height=t+(t-b)*co
  if y>=start and co<0:height+=min(0,level-b)*(-co)**power
  yy=y-max(0,y-turn)*(tilt*(1-co)/2)
  if y>jaw:yy+=(y-jaw)/length*u*drop
  row.append(pt([x if i<=34 else -x,yy,height]))
 rows.append(row)
# continuous underjaw rolls into the cervical rings
for y,w,z,b,offset in D['pescoco']:
 row=[]
 for i in range(N):
  a=arc(i);c=np.cos(a)
  row.append(pt([w*np.sin(a)*(1 if i<=34 else -1),y-(1-c)*offset,(z+b)/2+(z-b)*c/2]))
 rows.append(row)
top=pt([0,A[0][0],A[0][2]]);end=pt([0,D['pescoco'][-1][0],-20])
ear=D['orelha']
lo,hi=ear['linhas']
count=12+2*(hi-lo)
ox,oy,oz=ear['centro']
for i in range(N):
 j=(i+1)%N
 F.extend([[top,rows[0][i],rows[0][j]],[end,rows[-1][i],rows[-1][j]]]);M.extend([2,4])
 for k,(a,b) in enumerate(zip(rows,rows[1:])):
  h=min(i,67-i)
  if lo<=k<hi and 16<=h<22:continue
  link(a[i],a[j],b[j],b[i],4 if k>=len(A)-2 else (0 if h<19 else 2))
for side in [1,-1]:
 def at(k,i):return rows[k][side*i%N]
 rim=[at(lo,i) for i in range(16,22)]+[at(k,22) for k in range(lo,hi)]+[at(hi,i) for i in range(22,16,-1)]+[at(k,16) for k in range(hi,lo,-1)]
 # Top, outer tip, helix, lobe, tragus
 knots=ear['borda']
 profile=np.array([[np.interp(i*36/count,*np.array(knots)[:,[0,j]].T) for j in (1,2,3)] for i in range(count)])
 for layer,(scale,dz) in enumerate(ear['dobras']):
  pts=(profile-[ox,oy,oz])*scale+[ox,oy,oz+dz]
  ring=[pt([side*x,y,z]) for x,y,z in pts]
  for i in range(count):link(rim[i-1],rim[i],ring[i],ring[i-1],5 if layer==0 else 3)
  rim=ring
 c=pt([side*ox,oy,oz+dz])
 for i in range(count):F.append([c,rim[i-1],rim[i]]);M.append(3)
v=np.array(V);ids,F=np.unique(F,return_inverse=True);F=F.reshape(-1,3);v=v[ids]
for _ in range(2):v,F,M=loop(v,F,M,9999)
x,y,z=v.T
P=D['acabamento']
near,fall=P['mascara']
u=abs(x);fr=np.clip((z-near)/fall,0,1)
ex,ey,rx,ry,skew,bulge,lid,crease=P['orbita']
r=np.hypot((u-ex)/rx,(y-ey+skew*(u-ex))/ry)
z+=fr*(bulge*np.exp(-r*r*.85)+lid*np.exp(-((r-1.14)/.29)**2)+crease*np.exp(-((r-1.65)/.28)**2))
cx,m,origin,rx,cy,ry,h=P['narina']
z-=fr*h*np.exp(-((u-cx+m*(y-origin))/rx)**2-((y-cy)/ry)**2)
cy,m,ry,rx,h=P['boca']
z-=fr*h*np.exp(-((y-cy-m*u*u)/ry)**2-(u/rx)**6)
cx,rx,cy,ry,h=P['queixo']
x+=np.sign(x)*fr*h*np.exp(-((u-cx)/rx)**2-((y-cy)/ry)**2)
# Recuo da orbita com apoio externo, asa arredondada e transição mandibular
blend=np.exp(-((u-104)/62)**6-((y-531+.16*(u-104))/34)**4)*fr
z+=blend*(222-.26*(u-104)+.002*(u-104)**2-z)
z-=fr*4*np.exp(-((u-42)/5)**2-((y-649)/15)**2)
x*=1+.02*np.clip((y-755)/65,0,1)*np.clip((z-175)/56,0,1)
from scipy.sparse import csr_matrix
a,b,c=np.array(F).T;ii=np.r_[a,b,c];jj=np.r_[b,c,a];A=csr_matrix((np.ones(len(ii)),(ii,jj)),shape=(len(v),len(v)));A=A+A.T
y0,dy,z0,dz,y1,dy1,steps=P['suavizar']
wt=(np.clip((y-y0)/dy,0,1)*np.clip((z0-z)/dz,0,1)*np.clip((y1-y)/dy1,0,1))[:,None]
for _ in range(steps):v+=wt*.63*(A@v/A.sum(axis=1).A-v)
for _ in range(22):v+=np.clip((y-585)/80,0,1)[:,None]*np.clip((244-z)/70,0,1)[:,None]*.68*(A@v/A.sum(axis=1).A-v)
# Distribuir a curvatura na base da orelha sem achatar a hélice.
wt=np.exp(-((np.abs(x)-202)/36)**4-((y-574)/99)**6-((z-21)/119)**4)[:,None]
for _ in range(46):v+=.64*wt*(A@v/A.sum(axis=1).A-v)
mesh=trimesh.Trimesh(v,F,process=False);mesh.fix_normals()
print(mesh.is_volume,mesh.euler_number,len(v),len(F),mesh.area_faces.min())
assert mesh.is_volume and mesh.euler_number==2
json.dump(dict(v=v.round(2).tolist(),f=mesh.faces[:,::-1].tolist(),m=M),open('forma.json','w'))
