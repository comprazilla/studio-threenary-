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
d,h,l=np.array(Z['dorso']).T
nose=curve(d,h);span=curve(d,l)
ox,oy,sk,gx,gy,rx,ry,gainOlho=Z['olho']
cx,cy,cz,fundo=Z['centroOrelha']
corte=Z['corte']
def mark(x,y):
 t=min(1,x/max(1,w(y)))
 # Wide frontal planes, deflecting sharply at the temples
 q=(1-t**Z['potencias'][0])**Z['potencias'][1]
 height=tan(y)+(front(y)-tan(y))*q
 for a,b,u,v,dz in Z['arcos']+Z['asas']+Z['labios']:
  height+=dz*np.exp(-((x-a)/u)**2-((y-b)/v)**2)*min(1,q*2)
 if d[0]<=y<=d[-1]:
  height+=nose(y)*np.exp(-(x/span(y))**Z['potencias'][2])
 return (x,y,float(height))
def draw(points):return [mark(x,y) for x,y in points]
def ocular(x,y,h):
 a,b,z=mark(x,y)
 return (a,b,z+float(gainOlho*np.exp(-((x-gx)/rx)**2-((y-gy)/ry)**2))+h)
limb=D['palpebraSuperior']+D['palpebraInferior'][-2:0:-1]
rings=[]
for sx,sy,h in Z['dobrasOlho']:
 rings.append([ocular(ox+sx*(x-ox),oy+(y-oy+sk*(x-ox))*sy-sk*(x-ox),h) for x,y in limb])
strokes=[rings[-1]+rings[-1][:1]]+[draw(D[n]) for n in ['nariz','labio','centro','inferior']]
for path in Z['tracos']:
 strokes.append(draw(path))
axis=draw([(0,y) for y in Z['eixo']])
pts=[]
for yt in Z['testa']:
 y=yt
 pts+=draw([(float(w(y)*u),y) for u in [.18,.38,.57,.74,.87,.96] if w(y)*u>10])
for y,xx in Z['amostras']:
 pts+=draw([(x,y) for x in xx])
patch(border+axis[::-1],strokes,pts,[0,1],0,Z['furos'][0])
for a,b in zip(rings,rings[1:]):strip(a,b,0,True)
patch(rings[0],[],[ocular(x,y,0) for x,y in Z['esclera']],[0,1],1)
ear=list(map(tuple,Z['orelha']));helix=list(map(tuple,Z['helice']))
root=[border[corte]]+list(map(tuple,Z['raiz']))
pts=[]
for y in Z['posteriorY']:
 for a in [12,25,38,52,66,79]:
  t=np.deg2rad(a);z=tan(y)+(back(y)-tan(y))*np.cos(t)
  if y>Z['excluir'][0] and z>Z['excluir'][1]:continue
  pts.append((float(w(y)*np.sin(t)),y,float(z)))
pts+=Z['temporal']
patch(border[:corte]+root+[(0,y,z) for y,z in Z['posterior'][-2:0:-1]],[ear+ear[:1]],pts,[2,1],2,Z['furos'][1])
# Rolled rim, hollow, antihelix and floor. The base shares the temple perimeter.
outer=list(map(tuple,Z['borda']))
strip(ear,helix,5,True);strip(helix,outer,3,True)
prev=outer
for scale,dz in Z['dobrasOrelha']:
 row=[(cx+(x-cx)*scale,cy+(y-cy)*scale,cz+(z-cz)*scale+dz) for x,y,z in outer]
 strip(prev,row,3,True);prev=row
for i in range(len(prev)):face([prev[i-1],prev[i],(cx,cy,fundo)],3)
jaw=border[corte+1:]
underside=list(map(tuple,Z['submento']))
throat=list(map(tuple,Z['garganta']))
for a,b in [(jaw,underside),(underside,throat)]:
 face([root[0],a[0],b[0]],4);strip(a,b,4)
prev=throat[::-1]+root
for j,(y,rx,rz,z) in enumerate(Z['pescoco']):
 row=[]
 for i,p in enumerate(prev):
  a=i*np.pi/(len(prev)-1);q=np.array([rx*np.sin(a),y,z+rz*np.cos(a)])
  if j==0:q=.58*q+.42*np.array(p)+[0,25,0]
  row.append(tuple(q))
 strip(prev,row,4);prev=row
for i in range(1,len(prev)):face([prev[i-1],prev[i],(0,Z['pescoco'][-1][0],Z['pescoco'][-1][3])],4)
for t,m in zip(F.copy(),M.copy()):face([(-V[i][0],*V[i][1:]) for i in t],m)
v=np.array(V,float)
for _ in range(2):v,F,M=loop(v,F,M)
x,y,z=v.T
from ajustes import ajustar
ajustar(v,F,M,w,tan,back)
uv=v.copy()
v[:,1]=410-y
mesh=trimesh.Trimesh(v,F,process=False);mesh.fix_normals()
print(mesh.is_volume,mesh.euler_number,len(v),len(F),mesh.area_faces.min())
assert mesh.is_volume and mesh.euler_number==2
v[:,1]=410-v[:,1]
json.dump(dict(v=v.round(5).tolist(),uv=uv.round(5).tolist(),f=mesh.faces.tolist(),m=M),open('bruta.json','w'))
