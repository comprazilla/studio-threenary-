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
def pt(x,y):
 # Cross sections of the forehead, orbital shelf and jaw
 r=min(1,x/max(1,w(y)));s=(1-r**2)**(.45-.12*np.exp(-((y-405)/85)**2))
 lift=sum(h*np.exp(-((x-u)/a)**2-((y-v)/b)**2) for u,v,a,b,h in Z['pinceladas_X_Y_raioX_raioY_Z'])
 return (x,y,float(tan(y)+s*(front(y)-tan(y))+lift*min(1,s*2)))
def draw(line):return [pt(*p) for p in line]
def oval(x,y,h):
 a,b,z=pt(x,y)
 return (a,b,z+h+7*np.exp(-((x-84)/37)**2-((y-399)/30)**2))
eye=D['palpebraSuperior']+D['palpebraInferior'][-2:0:-1]
loops=[]
for width,height,raiseZ in [(1,1,0),(1.069,1.12,3),(1.16,1.34,1.7),(1.32,1.7,0)]:
 row=[]
 for x,y in eye:
  row.append(oval(86+(x-86)*width,400+(y-400+.17*(x-86))*height-.17*(x-86),raiseZ))
 loops.append(row)
lines=[loops[-1]+[loops[-1][0]]]
lines+= [draw(D[k]) for k in ['nariz','labio','centro','inferior']]
lines+= [draw(a) for a in [
 [(0,481),(8,480),(16,482),(24,481)],[(0,495),(8,493),(13,490),(19,491),(23,489)],
 [(23,374),(48,357),(86,349),(122,350),(148,359)],
 [(29,435),(57,444),(92,448),(125,436),(145,415)],
 [(137,453),(113,480),(86,505),(55,527),(47,551),(25,576)]]]
ys=[96,113,138,165,198,234,269,307,334,354,376,398,417,437,453,469,481,488,495,504,514,525,529,534,541,549,555,566,582,596,604]
pts=[]
for y in [100,117,139,166,198,235,271,307,331]:
 pts+=draw([(float(w(y)*r),y) for r in [.2,.4,.59,.76,.88,.966] if w(y)*r>10])
for y,xs in [(354,[21,158]),(373,[11,151,161]),(397,[16,149,158]),(418,[12,23,143]),(439,[11,45,121,141]),(453,[31,70,107]),(469,[7,36,56,93,119,134]),(489,[33,64,90,112]),(502,[14,41,67,99,116]),(516,[11,28,55,87,103]),(528,[9,20,70,91]),(539,[9,17,40,65,82]),(554,[17,32,58]),(564,[15,41]),(582,[14,32]),(595,[16])]:
 pts+=draw([(x,y) for x in xs])
patch(border+draw([(0,y) for y in ys[::-1]]),lines,pts,[0,1],0,[84,398])
for a,b in zip(loops,loops[1:]):strip(a,b,0,True)
patch(loops[0],[],[oval(x,y,0) for x,y in [(53,411),(63,403),(70,392),(80,408),(90,392),(98,405),(109,390),(116,397)]],[0,1],1)
# The ear emerges from a closed perimeter cut into the temporal region.
# Travel along the front of the ear from the helix to the lobe and back.
ear=[(172,357,-7),(171,359,4),(170,365,11),(167,375,16),(164,386,19),(160,400,20),(156,416,21),(151,432,22),(145,448,19),(140,461,13),(137,471,4),(136,475,-9),(138,468,-26),(143,452,-40),(149,430,-49),(155,404,-53),(161,383,-46),(167,364,-31)]
root=[border[15],(93,507,28),(83,486,-10),(82,470,-55),(68,457,-97),(0,448,-128)]
pts=[]
for y in [102,121,146,176,210,246,282,313,341,371,400,429,449]:
 for a in [14,28,42,56,69,81]:
  t=np.deg2rad(a);q=min(y,448);z=tan(q)+(back(q)-tan(q))*np.cos(t)
  if y>=371 and z>-65 or y==449 and z<-94:continue
  x=w(q)*np.sin(t)
  if y>400:x*=1-.15*(y-400)/49
  pts.append((float(x),y,float(z)))
pts+= [(118,468,-48),(122,475,-15),(125,483,21),(111,497,37)]
patch(border[:15]+root+[(0,y,z) for y,z in Z['posterior'][-2:0:-1]],[ear+[ear[0]]],pts,[2,1],2,[-14,398])
section=[(0,1),(.03,12),(.088,17),(.145,15),(.198,6),(.32,-2),(.51,-6),(.64,3),(.76,12),(.86,14),(.955,9),(1,0),(.948,-11),(.81,-16),(.63,-20),(.41,-23),(.19,-19),(.055,-11)]
prev=ear
for x,top,bot,z,r in Z['secoesOrelha_X_topo_base_Z_relevo']:
 row=[(x,top+t*(bot-top),z+height*r) for t,height in section]
 strip(prev[:12],row[:12],3);strip(prev[11:]+prev[:1],row[11:]+row[:1],5);prev=row
for i in range(len(prev)):face([prev[i-1],prev[i],(421,279,-93)],3 if 1<=i<=11 else 5)
jaw=border[16:]
under=[(84,545,86),(66,562,119),(43,580,140),(22,596,149),(10,602,157),(0,604,160)]
throat=[(76,532,50),(61,548,78),(43,562,90),(25,568,100),(13,571,104),(0,572,106)]
for a,b in [(jaw,under),(under,throat)]:
 face([root[0],a[0],b[0]],4);strip(a,b,4)
prev=throat[::-1]+root
for j,(y,rx,rz,z) in enumerate(Z['pescoco']):
 row=[]
 for i,p in enumerate(prev):
  a=i*np.pi/(len(prev)-1);q=np.array([rx*np.sin(a),y,z+rz*np.cos(a)])
  if j==0:q=.53*q+.47*np.array(p)+[0,14,0]
  row.append(tuple(q))
 strip(prev,row,4);prev=row
for i in range(1,len(prev)):face([prev[i-1],prev[i],(0,660,-21)],4)
for t,m in zip(F.copy(),M.copy()):face([(-V[i][0],*V[i][1:]) for i in t],m)
v=np.array(V,float)
for _ in range(2):v,F,M=loop(v,F,M,659)
uv=v.copy()
# Fit polar crown and smooth transition at cheek borders
from scipy.sparse import csr_matrix
edges=np.vstack([np.array(F)[:,[i,(i+1)%3]] for i in range(3)])
A=csr_matrix((np.ones(len(edges)),edges.T),shape=(len(v),len(v)));A=A+A.T
x,y,z=v.T
weight=.48*np.clip((abs(x)-48)/37,0,1)*np.clip((y-445)/40,0,1)*np.clip((z-30)/60,0,1)
for _ in range(6):v+=(A@v/A.sum(1).A-v)*weight[:,None]
r=np.sqrt((x/185)**2+((z+19)/216)**2+((y-285)/199)**2)
k=np.clip((229-y)/86,0,1)*(1/r-1);x+=x*k;y+=(y-285)*k;z+=(z+19)*k
# Reproject temporal sections after subdivision. Leave ear relief and eye sockets alone.
t=np.clip(y,90,505); dz=z-tan(t)
den=np.where(dz>0,front(t)-tan(t),tan(t)-back(np.minimum(t,448)))
u=np.clip(dz/den,-1,1)
power=.45-.12*np.exp(-((t-405)/85)**2)
target=w(t)*np.sqrt(np.maximum(0,1-abs(u)**np.where(u>0,1/power,2)))
blend=np.clip((y-150)/60,0,1)*np.clip((500-y)/105,0,1)*np.clip((.72-abs(u))/.28,0,1)
blend*=np.clip((abs(x)-100)/24,0,1)
blend[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
blend*=np.clip((np.hypot((y-411)/62,(z+9)/47)-1)/.48,0,1)
x+=np.sign(x)*(target-abs(x))*blend
# Smooth the cranium away from the facial landmarks and auricle
scalp=np.clip((75-z)/70,0,1)*np.clip((478-y)/45,0,1)
scalp[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
mean=A.sum(1).A
for _ in range(14):
 v+=.47*(A@v/mean-v)*scalp[:,None]
 v-=.43*(A@v/mean-v)*scalp[:,None]
# Regularize posterior radii against the measured width and estimated depth.
t=np.clip(y,140,448)
rho=np.hypot(x/w(t),(z-tan(t))/(tan(t)-back(t)))
def fade(a):
 a=np.clip(a,0,1);return a*a*(3-2*a)
ramp=fade((y-140)/75)*fade((452-y)/46)*fade((tan(t)-z)/65)
ramp*=fade((np.hypot((y-411)/64,(z+9)/48)-1)/.46)
ramp[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
gain=ramp*(1/np.maximum(.5,rho)-1)
x+=x*gain;z+=(z-tan(t))*gain
mask=np.clip((y-561)/38,0,1)*np.clip((z-134)/26,0,1)
z-=6*mask
y+=mask*6*np.exp(-((z-152)/19)**2)
# Restore the eyelid bounds lost during Loop subdivision, with a smooth orbital falloff.
ids=np.unique(np.array(F)[np.array(M)==1]);eye=v[ids];eye=eye[eye[:,0]>0]
guide=np.array(D['palpebraSuperior']+D['palpebraInferior'])
wt=fade((z-84)/40)*fade((75-abs(abs(x)-86))/30)*fade((49-abs(y-400))/25)
for axis,q in enumerate([abs(x),y]):
 a=eye[:,axis];b=guide[:,axis]
 delta=(b.min()+(q-a.min())*np.ptp(b)/np.ptp(a)-q)*wt
 v[:,axis]+=delta*(np.sign(x) if axis==0 else 1)
uv[:,:2]=v[:,:2]
v[:,1]=350-y
mesh=trimesh.Trimesh(v,F,process=False);mesh.fix_normals()
print(mesh.is_volume,mesh.euler_number,len(v),len(F),mesh.area_faces.min())
assert mesh.is_volume and mesh.euler_number==2
v[:,1]=350-v[:,1]
json.dump(dict(v=v.round(5).tolist(),uv=uv.round(5).tolist(),f=mesh.faces.tolist(),m=M),open('forma.json','w'))
