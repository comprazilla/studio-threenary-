import numpy as np, triangle, json, trimesh
V=[]; F=[]; M=[]; ids={}
def index(p):
 p=tuple(np.round(p,5))
 if p not in ids: ids[p]=len(V);V.append(p)
 return ids[p]
def face(t,m=0):
 F.append([index(p) for p in t]);M.append(m)
def strip(a,b,m=0,loop=False):
 for i in range(0 if loop else 1,len(a)):
  face([a[i-1],b[i-1],a[i]],m);face([b[i-1],b[i],a[i]],m)
def patch(border,paths,points,plane,mat=0,hole=None):
 v=[];s=[]
 def put(p):
  if p not in v:v.append(p)
  return v.index(p)
 for line in [border+[border[0]]]+paths:
  ii=list(map(put,line));s.extend(zip(ii,ii[1:]))
 for p in points:put(p)
 q=np.array(v)[:,plane]
 data=dict(vertices=q,segments=s)
 if hole:data['holes']=[hole]
 out=triangle.triangulate(data,'pQ')
 assert len(out['vertices'])==len(q)
 for t in out['triangles']:face([v[i] for i in t],mat)
from scipy.interpolate import PchipInterpolator as curve
from refinar import loop
dna=json.load(open('DNA.json')); D=dna['frente'];Z=dna['profundidade']
border=[(x,y,z) for (x,y),z in zip(D['contorno'],Z['tangente'])]
w=curve(*np.array(D['contorno']).T[::-1]);tan=curve([p[1] for p in border],Z['tangente'])
front=curve(*np.array(Z['face']).T);back=curve(*np.array(Z['posterior']).T)
from refinar import smooth
base=curve([375,410,448,482,509,520],[218,198,193,193,196,204])
def mark(x,y):
 q=np.sqrt(max(0,1-(x/w(y))**2.32))
 z=tan(y)+(front(y)-tan(y))*q
 if 375<y<520:
  span=np.interp(y,[375,420,460,485,509,520],[23,16,15,19,11,10])
  z-=(front(y)-base(y))*q*(1-np.exp(-(x/span)**2.2))
 for a,b,r,s,h in Z['relevo']:
  z+=h*np.exp(-((x-a)/r)**2-((y-b)/s)**2)*min(q*3,1)
 return (x,y,float(z))
def eye(x,y,h):
 a,b,z=mark(x,y)
 z+=14*np.exp(-((x-80)/38)**2-((y-411)/22)**2)
 return a,b,z+h
def draw(line):return [mark(*p) for p in line]
rim=D['sup']+D['inf'][-2:0:-1]
rings=[]
for u,v,h in [(1,1,0),(1.06,1.23,3),(1.13,1.55,.7),(1.21,1.97,2)]:
 rings.append([eye(80+(x-80)*u,412+(y-412+.23*(x-80))*v-.23*(x-80),h) for x,y in rim])
paths=[rings[-1]+rings[-1][:1]]+[draw(D[k]) for k in ['nariz','boca','centro','baixo']]
for line in [[(0,484),(10,485),(17,491),(27,495)],[(0,505),(9,502),(14,497),(21,496),(26,499)],[(27,389),(53,370),(91,357),(126,365),(146,375)],[(42,447),(71,458),(113,444),(138,425)],[(37,479),(42,503),(52,527),(54,542),(32,565)]]:
 paths.append(draw(line))
axis=draw([(0,y) for y in [110,123,144,170,192,212,241,266,292,316,338,351,366,375,390,402,411,425,438,451,464,477,484,493,500,505,510,519,526,529,533,537,541,545,555,561,572,581,598,607]])
pts=[]
for y in [112,129,151,173,201,235,270,309,337,350]:
 pts+=draw([(float(w(y)*u),y) for u in [.15,.33,.5,.67,.8,.91,.97]])
for y,l in [(364,[14,40,70,105,140]),(383,[10,33,133,150]),(400,[12,24,144]),(421,[18,23,139]),(440,[8,19,30,121,137]),(455,[6,16,26,55,94,127]),(472,[7,24,48,75,104,127]),(486,[6,13,33,57,94,120]),(497,[7,12,30,67,101]),(510,[12,24,35,54,85,112]),(519,[6,14,29,61,94]),(534,[10,21,64,84]),(545,[8,17,29,46,73,96]),(554,[11,35,62,86]),(569,[13,25,46,68]),(581,[11,29,50]),(597,[13,26]),(605,[10])]:pts+=draw([(x,y) for x in l])
patch(border+axis[::-1],paths,pts,[0,1],0,[78,413])
for a,b in zip(rings,rings[1:]):strip(a,b,0,True)
patch(rings[0],[],[eye(x,y,0) for x,y in [(52,420),(64,413),(75,406),(75,417),(86,407),(89,421),(101,406),(111,405)]],[0,1],1)
ear=[(x,y,z-25) for x,y,z in Z['raiz']]
root=[border[16],(96,530,12),(91,526,-24),(80,524,-80),(51,525,-112),(0,526,-126)]
pts=[]
for y in [109,126,149,181,216,255,291,332,365,391,423,459,492,510]:
 for a in np.deg2rad([10,21,33,47,59,71,81]):
  z=tan(y)+(back(y)-tan(y))*np.cos(a)
  if y>380 and z>-69:continue
  pts.append((float(w(y)*np.sin(a)),y,float(z)))
pts+=[(146,381,-42),(140,399,-63),(119,481,-57),(114,503,-19),(117,495,19)]
patch(border[:16]+root+[(0,y,z) for y,z in Z['posterior'][-2:0:-1]],[ear+ear[:1]],pts,[2,1],2,[-20,435])
prev=ear
for x,a,b,z,r in Z['secoes']:
 row=[(x,a+(b-a)*v,z+r*h) for v,h in [(0,.38),(.09,1),(.23,.38),(.64,.1),(.87,.79),(1,.35),(.91,-.34),(.6,-.64),(.29,-.58),(.08,-.33)]]
 for i in range(10):
  m=3 if i<5 else 5;j=(i+1)%10
  face([prev[i],prev[j],row[i]],m);face([row[i],prev[j],row[j]],m)
 prev=row
for i in range(10):face([prev[i-1],prev[i],(332,309,-192)],3)
jaw=border[17:]
under=[(86,554,49),(69,571,70),(47,585,95),(30,598,115),(16,609,126),(0,613,137)]
throat=[(82,543,38),(69,555,49),(54,566,59),(36,578,67),(18,587,72),(0,592,75)]
for a,b in [(jaw,under),(under,throat)]:
 face([root[0],a[0],b[0]],4);strip(a,b,4)
prev=throat[::-1]+root
for y,rx,rz,z in [(616,85,100,-23),(665,78,95,-31),(716,79,92,-35),(743,88,103,-36)]:
 row=[]
 for i,p in enumerate(prev):
  a=np.pi*i/(len(prev)-1);q=np.array([rx*np.sin(a),y,z+rz*np.cos(a)])
  if y==616:q=.56*q+.44*np.array(p)
  row.append(tuple(q))
 strip(prev,row,4);prev=row
for i in range(1,len(prev)):face([prev[i-1],prev[i],(0,743,-36)],4)
for t,m in zip(F.copy(),M.copy()):face([(-V[i][0],*V[i][1:]) for i in t],m)
v=np.array(V,float)
for _ in range(2):v,F,M=loop(v,F,M)
x,y,z=v.T
r=np.sqrt((x/185)**2+((z+23)/215)**2+((y-306)/219)**2)
k=smooth((245-y)/105)*(1/r-1)
x+=x*k;z+=(z+23)*k;y+=(y-306)*k
wt=smooth((z-75)/40)*smooth((69-abs(abs(x)-80))/25)*smooth((62-abs(y-412))/30)
x+=np.sign(x)*wt*(abs(x)-80)*.043
y+=wt*(y-412+.23*(abs(x)-80))*.066
uv=v.copy()
# Suavizar ondulações sem apagar as bordas da pálpebra, do nariz e dos lábios
from scipy.sparse import coo_matrix
edges=np.concatenate([np.asarray(F)[:,[i,(i+1)%3]] for i in range(3)])
A=coo_matrix((np.ones(len(edges)),edges.T),shape=(len(v),len(v))).tocsr()
A=A+A.T
A=A.multiply(1/A.sum(1)).tocsr()
ax=abs(x)
mask=np.maximum.reduce([smooth((383-y)/37),smooth((y-429)/18)*smooth((ax-25)/28),smooth((y-574)/15),smooth((130-z)/45)])
mask*=1-smooth((ax-134)/23)*smooth((y-357)/30)
mask*=.3+.7*smooth((z+150)/85)
mask*=smooth((739-y)/30)
for i in range(10):
 delta=A@v-v
 v+=.68*mask[:,None]*(delta-.38*(A@delta))
x*=1+.38*smooth((y-670)/82)
z+=9*smooth((y-665)/76)
# Concha e anti-hélice
ax=abs(x)
earmask=smooth((ax-154)/19)*smooth((245-ax)/44)*smooth((z+65)/40)
z+=earmask*(10*np.exp(-((y-427+.51*(ax-177))/6)**2)-10*np.exp(-((y-443)/13)**2-((ax-176)/15)**2))
v[:,1]=384-y
mesh=trimesh.Trimesh(v,F,process=False);mesh.fix_normals()
print(mesh.is_volume,mesh.euler_number,len(v),len(F),mesh.area_faces.min())
assert mesh.is_volume and mesh.euler_number==2
v[:,1]=384-v[:,1]
json.dump(dict(v=v.round(5).tolist(),uv=uv.round(5).tolist(),f=mesh.faces.tolist(),m=M),open('forma.json','w'))
