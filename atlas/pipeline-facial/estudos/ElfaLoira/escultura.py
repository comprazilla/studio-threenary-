"""Escultura facial de ElfaLoira (rota contornos-secionais) a partir da prancha 8K careca."""
import numpy as np, triangle, json, trimesh
from scipy.interpolate import PchipInterpolator as curve
from scipy.sparse import csr_matrix
from refinar import loop

V=[]; F=[]; M=[]; ids={}
def index(p):
 p=tuple(np.round(p,5))
 if p not in ids: ids[p]=len(V);V.append(p)
 return ids[p]
def face(t,m=0):
 F.append([index(p) for p in t]);M.append(m)
def strip(a,b,m=0,loop_flag=False):
 for i in range(0 if loop_flag else 1,len(a)):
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

dna=json.load(open('DNA.json')); D=dna['frente']; Z=dna['profundidade']
border=[(x,y,z) for (x,y),z in zip(D['contorno'],Z['tangente'])]
w=curve(*np.array(D['contorno']).T[::-1])
tan=curve([p[1] for p in border],Z['tangente'])
front=curve(*np.array(Z['face']).T)
back=curve(*np.array(Z['posterior']).T)

def pt(x,y):
 r=min(1,x/max(1,w(y)))
 s=(1-r**2)**(.46-.10*np.exp(-((y-407)/88)**2))
 lift=sum(h*np.exp(-((x-u)/a)**2-((y-v)/b)**2) for u,v,a,b,h in Z['pinceladas_X_Y_raioX_raioY_Z'])
 return (x,y,float(tan(y)+s*(front(y)-tan(y))+lift*min(1,s*2)))

def draw(line): return [pt(*p) for p in line]

def oval(x,y,h):
 a,b,z=pt(x,y)
 return (a,b,z+h+10.5*np.exp(-((x-79)/35)**2-((y-409)/29)**2))

eye=D['palpebraSuperior']+D['palpebraInferior'][-2:0:-1]
loops=[]
for width,height,raiseZ in [(1,1,0),(1.065,1.12,3.4),(1.15,1.34,1.8),(1.29,1.64,0)]:
 row=[]
 for x,y in eye:
  row.append(oval(80.5+(x-80.5)*width,409+(y-409+.26*(x-80.5))*height-.26*(x-80.5),raiseZ))
 loops.append(row)

lines=[loops[-1]+[loops[-1][0]]]
lines+=[draw(D[k]) for k in ['nariz','labio','centro','inferior']]
lines+=[draw(a) for a in [
 [(0,487),(10,486),(19,486),(27,485)],
 [(0,499),(9,497),(16,495),(22,493)],
 [(30,375),(62,363),(94,358),(118,358),(142,371)],
 [(32,442),(58,450),(88,452),(116,444),(136,422)],
 [(126,464),(104,496),(78,524),(54,550),(34,576)]
]]
ys=[106,124,148,176,206,240,274,310,344,368,392,412,432,450,466,476,482,487,493,499,506,515,524,535,550,564,580,594]
pts=[]
for y in [102,122,148,178,210,244,278,312,340]:
 pts+=draw([(float(w(y)*r),y) for r in [.2,.4,.59,.76,.88,.965] if w(y)*r>10])
for y,xs in [
 (358,[18,146]),(380,[12,24,144]),(404,[16,142]),(424,[14,26,138]),
 (444,[12,44,116,134]),(464,[10,34,64,96,120]),(484,[36,64,92,114]),
 (502,[12,34,62,88,108]),(516,[14,34,58,82,98]),(532,[12,24,62,84]),
 (546,[12,26,46,68]),(562,[16,34,56]),(578,[16,36]),(592,[16])
]:
 pts+=draw([(x,y) for x in xs])

patch(border+draw([(0,y) for y in ys[::-1]]),lines,pts,[0,1],0,[80,409])
for a,b in zip(loops,loops[1:]): strip(a,b,0,True)
patch(loops[0],[],[oval(x,y,0) for x,y in [(55,418),(65,407),(74,399),(81,416),(90,400),(98,412),(106,402),(109,406)]],[0,1],1)

ear=[
 (150,374,-8),(150,379,5),(149,388,13),(146,400,18),(143,414,20),
 (140,430,20),(136,446,19),(132,460,16),(129,472,10),(127,480,0),
 (127,483,-12),(130,477,-26),(135,463,-38),(140,443,-45),(145,420,-47),
 (148,400,-41),(149,384,-26),(150,376,-16)
]
corte=14
root=[border[corte],(96,512,24),(78,518,-14),(64,514,-52),(40,508,-82),(0,502,-102)]
pts=[]
for y in [104,124,148,176,208,242,276,310,344,376,408,440,472,494]:
 for a in [14,28,42,56,69,81]:
  t=np.deg2rad(a); q=min(y,502); z=tan(q)+(back(q)-tan(q))*np.cos(t)
  if y>=364 and z>-62: continue
  if y>=486 and z<-72: continue
  x=w(q)*np.sin(t)
  if y>440: x*=1-.12*(y-440)/62
  pts.append((float(x),y,float(z)))
pts+=[(104,492,-46),(108,496,-16),(112,500,16),(102,504,40)]
patch(border[:corte]+root+[(0,y,z) for y,z in Z['posterior'][-2:0:-1]],[ear+[ear[0]]],pts,[2,1],2,[-12,428])

section=[(0,1),(.03,12),(.09,17),(.15,15),(.21,6),(.34,-3),(.52,-6),(.65,2),(.77,11),(.87,13),(.955,8),(1,0),(.948,-10),(.81,-15),(.63,-19),(.41,-22),(.19,-18),(.055,-10)]
prev=ear
for x,top,bot,z,r in Z['secoesOrelha_X_topo_base_Z_relevo']:
 row=[(x,top+t*(bot-top),z+height*r) for t,height in section]
 strip(prev[:12],row[:12],3); strip(prev[11:]+prev[:1],row[11:]+row[:1],5); prev=row
tip=tuple(Z['pontaOrelha'])
for i in range(len(prev)): face([prev[i-1],prev[i],tip],3 if 1<=i<=11 else 5)

jaw=border[corte+1:]
under=[(88,538,68),(70,561,96),(50,581,124),(29,595,146),(14,600,156),(0,602,160)]
throat=[(82,536,48),(64,556,56),(46,573,63),(27,583,66),(12,587,68),(0,588,69)]
for a,b in [(jaw,under),(under,throat)]:
 face([root[0],a[0],b[0]],4); strip(a,b,4)
prev=throat[::-1]+root
for j,(y,rx,rz,z) in enumerate(Z['pescoco']):
 row=[]
 for i,p in enumerate(prev):
  a=i*np.pi/(len(prev)-1); q=np.array([rx*np.sin(a),y,z+rz*np.cos(a)])
  if j==0: q=.54*q+.46*np.array(p)+[0,12,0]
  row.append(tuple(q))
 strip(prev,row,4); prev=row
base_y,_,_,base_z=Z['pescoco'][-1]
for i in range(1,len(prev)): face([prev[i-1],prev[i],(0,base_y,base_z)],4)

for t,m in zip(F.copy(),M.copy()): face([(-V[i][0],*V[i][1:]) for i in t],m)
v=np.array(V,float)
for _ in range(2): v,F,M=loop(v,F,M,base_y-1)
uv=v.copy()

edges=np.vstack([np.array(F)[:,[i,(i+1)%3]] for i in range(3)])
A=csr_matrix((np.ones(len(edges)),edges.T),shape=(len(v),len(v))); A=A+A.T
x,y,z=v.T
weight=.45*np.clip((abs(x)-46)/36,0,1)*np.clip((y-460)/38,0,1)*np.clip((z-40)/60,0,1)
for _ in range(6): v+=(A@v/A.sum(1).A-v)*weight[:,None]

r=np.sqrt((x/177)**2+((z-18)/214)**2+((y-278)/186)**2)
k=np.clip((228-y)/88,0,1)*(1/r-1); x+=x*k; y+=(y-278)*k; z+=(z-18)*k

t=np.clip(y,92,502); dz=z-tan(t)
den=np.where(dz>0,front(t)-tan(t),tan(t)-back(t))
u=np.clip(dz/np.maximum(1,den),-1,1)
power=.46-.10*np.exp(-((t-407)/88)**2)
target=w(t)*np.sqrt(np.maximum(0,1-abs(u)**np.where(u>0,1/power,2)))
blend=np.clip((y-145)/65,0,1)*np.clip((498-y)/95,0,1)*np.clip((.74-abs(u))/.26,0,1)
blend*=np.clip((abs(x)-96)/24,0,1)
blend[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
blend*=np.clip((np.hypot((y-428)/65,(z+14)/46)-1)/.48,0,1)
x+=np.sign(x)*(target-abs(x))*blend

scalp=np.clip((85-z)/75,0,1)*np.clip((500-y)/45,0,1)
scalp[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
mean=A.sum(1).A
for _ in range(16):
 v+=.46*(A@v/mean-v)*scalp[:,None]
 v-=.42*(A@v/mean-v)*scalp[:,None]

def fade(a):
 a=np.clip(a,0,1); return a*a*(3-2*a)

# Smooth submandibular / jaw-neck transition to remove any diagonal pinch
jaw_neck=fade((y-490)/30)*fade((622-y)/36)*fade((118-z)/45)*fade((abs(x)-28)/26)
jaw_neck[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
for _ in range(16):
 v+=.44*(A@v/mean-v)*jaw_neck[:,None]
 v-=.36*(A@v/mean-v)*jaw_neck[:,None]

t=np.clip(y,136,502)
rho=np.hypot(x/w(t),(z-tan(t))/np.maximum(1,tan(t)-back(t)))
ramp=fade((y-136)/78)*fade((498-y)/48)*fade((tan(t)-z)/62)
ramp*=fade((np.hypot((y-428)/66,(z+14)/47)-1)/.46)
ramp[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
gain=ramp*(1/np.maximum(.5,rho)-1)
x+=x*gain; z+=(z-tan(t))*gain

ids_eye=np.unique(np.array(F)[np.array(M)==1]); eye_v=v[ids_eye]; eye_v=eye_v[eye_v[:,0]>0]
guide=np.array(D['palpebraSuperior']+D['palpebraInferior'])
wt=fade((z-95)/42)*fade((74-abs(abs(x)-80.5))/28)*fade((52-abs(y-409))/24)
for axis,q in enumerate([abs(x),y]):
 a=eye_v[:,axis]; b=guide[:,axis]
 delta=(b.min()+(q-a.min())*np.ptp(b)/np.ptp(a)-q)*wt
 v[:,axis]+=delta*(np.sign(x) if axis==0 else 1)

uv[:,:2]=v[:,:2]
v[:,1]=384-y
mesh=trimesh.Trimesh(v,F,process=False); mesh.fix_normals()
print(mesh.is_volume,mesh.euler_number,len(v),len(F),mesh.area_faces.min())
assert mesh.is_volume and mesh.euler_number==2
v[:,1]=384-v[:,1]
json.dump(dict(v=v.round(5).tolist(),uv=uv.round(5).tolist(),f=mesh.faces.tolist(),m=M),open('forma.json','w'))
