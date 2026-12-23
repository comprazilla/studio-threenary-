from pathlib import Path
import json,gzip,base64,numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,gaussian_filter1d,map_coordinates
from PIL import Image
import vtk
from vtk.util.numpy_support import numpy_to_vtk,vtk_to_numpy
H=Path(__file__).resolve().parent; C=H.parent/'gaussian-camadas';M=json.loads((C/'meta.json').read_text());U=M['unit']
dt=np.dtype([('p','<i2',(3,)),('s','<u2',(3,)),('q','<i2',(4,)),('rgb','u1',(3,)),('alpha','u1')])
raw=np.frombuffer(gzip.decompress(base64.b64decode((C/'camadas.b64').read_text())),dt)
parts={};k=0
for name,n in list(M['sourceCounts'].items())+[(n,c) for n,c in M['segments'].items() if n!='source']:
 a=raw[k:k+n];k+=n;p=a['p'].astype(float)/10000/U;p[:,1]=1699-p[:,1];rgb=a['rgb'].copy()
 if name.startswith('arm'):
  valid=p[:,1]<=949;p=p[valid];rgb=rgb[valid]
  w=np.clip((p[:,1]-915)/34,0,1);w=w*w*(3-2*w);side=-1 if name.endswith('-1') else 1;cx=side*(249+(p[:,1]-915)*10/34);p[:,0]=cx+(p[:,0]-cx)*(1-.26*w);p[:,2]=.014/U+(p[:,2]-.014/U)*(1-.12*w)
 if name.startswith('leg'):
  valid=(p[:,1]>=1138)&(p[:,1]<=1599);p=p[valid];rgb=rgb[valid]
 parts[name]=(p,rgb)
skinNames=['neck','bodyTorso','arm-1','arm1','thigh-1','thigh1','leg-1','leg1'];shirtNames=['shirtTorso','sleeve-1','sleeve1'];shortNames=['shortsWaist','shorts-1','shorts1']
def atlas(p,dy=3,na=100):
 ys=np.linspace(p[:,1].min(),p[:,1].max(),max(4,int(np.ptp(p[:,1])/dy)+1));cx=[];cz=[]
 for y in ys:
  q=p[abs(p[:,1]-y)<max(dy*1.5,3)]
  if len(q)<3:q=p[np.argsort(abs(p[:,1]-y))[:15]]
  cx.append((q[:,0].min()+q[:,0].max())*.5);cz.append((q[:,2].min()+q[:,2].max())*.5)
 cx=gaussian_filter1d(cx,1.1);cz=gaussian_filter1d(cz,1.1)
 ax=p[:,0]-np.interp(p[:,1],ys,cx);az=p[:,2]-np.interp(p[:,1],ys,cz)
 angle=np.arctan2(ax,az);r=np.hypot(ax,az);W=max(np.median(r),6)
 uv=np.stack([angle*W,p[:,1]],1);uv=np.concatenate([uv+[-2*np.pi*W,0],uv,uv+[2*np.pi*W,0]])
 r=np.tile(r,3);theta=np.linspace(-np.pi,np.pi,na,endpoint=False)
 Y,T=np.meshgrid(ys,theta,indexing='ij');q=np.stack([T.ravel()*W,Y.ravel()],1)
 d,i=cKDTree(uv).query(q,k=8);weights=np.exp(-((d-d[:,0,None])/max(1.4,dy*.7))**2)
 R=((r[i]*weights).sum(1)/weights.sum(1)).reshape(Y.shape)
 R=gaussian_filter1d(gaussian_filter1d(R,.9,axis=0),.85,axis=1,mode='wrap')
 return ys,cx,cz,theta,R
def field_group(p,sp,low,high,field):
 ys,cx,cz,theta,R=atlas(p,dy=3.1,na=100)
 lo=np.maximum(0,np.floor((p.min(0)-low)/sp).astype(int)-4);hi=np.minimum(field.shape,np.ceil((p.max(0)-low)/sp).astype(int)+5)
 xx=low[0]+np.arange(lo[0],hi[0])*sp;yy=low[1]+np.arange(lo[1],hi[1])*sp;zz=low[2]+np.arange(lo[2],hi[2])*sp
 X,Y,Z=np.meshgrid(xx,yy,zz,indexing='ij');AX=X-np.interp(Y,ys,cx);AZ=Z-np.interp(Y,ys,cz)
 t=(np.arctan2(AX,AZ)+np.pi)/(2*np.pi)*len(theta);yi=(Y-ys[0])/(ys[-1]-ys[0])*(len(ys)-1)
 RR=map_coordinates(np.pad(R,((0,0),(0,1)),mode='wrap'),[np.clip(yi,0,len(ys)-1),np.clip(t,0,len(theta))],order=1,mode='nearest')
 val=np.minimum(RR-np.hypot(AX,AZ),np.minimum(Y-ys[0]+2,ys[-1]+2-Y))
 sl=tuple(slice(lo[i],hi[i]) for i in range(3));old=field[sl];field[sl]=np.maximum(old,val)
def extract(names,sp=2.5):
 p=np.concatenate([parts[n][0] for n in names]);low=p.min(0)-5*sp;high=p.max(0)+5*sp;shape=tuple(np.ceil((high-low)/sp).astype(int)+1)
 field=np.full(shape,-12,np.float32)
 for n in names:field_group(parts[n][0],sp,low,high,field)
 field=gaussian_filter(field,.95)
 im=vtk.vtkImageData();im.SetDimensions(*shape);im.SetSpacing(sp,sp,sp);im.SetOrigin(*low);im.GetPointData().SetScalars(numpy_to_vtk(np.ravel(field,order='F'),deep=True))
 cf=vtk.vtkFlyingEdges3D();cf.SetInputData(im);cf.SetValue(0,0);cf.Update()
 sm=vtk.vtkWindowedSincPolyDataFilter();sm.SetInputConnection(cf.GetOutputPort());sm.SetNumberOfIterations(14);sm.SetPassBand(.15);sm.NormalizeCoordinatesOn();sm.Update()
 dec=vtk.vtkQuadricDecimation();dec.SetInputConnection(sm.GetOutputPort());dec.SetTargetReduction(.7);dec.Update()
 poly=dec.GetOutput();v=vtk_to_numpy(poly.GetPoints().GetData()).copy();i=vtk_to_numpy(poly.GetPolys().GetConnectivityArray()).reshape(-1,3).astype('uint32');return v,i
def skinpaint(v):
 # Deposit body pigment anew in 3D. The same warm skin base is used from neck to ankles.
 x,y,z=v.T;col=np.tile([218.,159.,131.],(len(v),1))
 # controlled directional gradients, not averaged splat opacity
 f=1+.075*np.tanh(z/32)-.030*np.tanh(x/85);f-=.13*np.exp(-((y-512)/24)**2)*np.exp(-(x/47)**2)*(.7+.3*np.tanh(z/30))
 col*=f[:,None]
 # delicate warmth at elbows and knees
 warmth=np.exp(-((y-795)/22)**2)*np.clip((abs(x)-140)/30,0,1)+.68*np.exp(-((y-1310)/30)**2)
 col+=warmth[:,None]*[4,-4,-3]
 # transfer reference pigment only at visibly exposed skin, not across the old clothing.
 front=np.asarray(Image.open(H.parent/'gaussian-aventureira/frente.png').convert('RGB'),dtype=float)
 ref=np.stack([map_coordinates(front[:,:,ch],[y,x+531],order=1,mode='nearest') for ch in range(3)],1)
 skin=(ref[:,0]>ref[:,1]*1.09)&(ref[:,1]>ref[:,2]*1.04)
 def smooth(a,b,t):
  k=np.clip((t-a)/(b-a),0,1);return k*k*(3-2*k)
 exposed=np.maximum(1-smooth(540,558,y),(abs(x)>140)*smooth(690,719,y)*(1-smooth(880,918,y)))
 exposed=np.maximum(exposed,smooth(1175,1200,y)*(1-smooth(1550,1590,y)))
 mix=np.clip((z+8)/45,0,1)*skin*exposed*.82
 col=col*(1-mix[:,None])+ref*mix[:,None]
 return np.clip(col,0,255)
def clothpaint(name,v):
 x,y,z=v.T
 if name.startswith('shirt') or name.startswith('sleeve'):
  col=np.tile([42.,105.,116.],(len(v),1));f=1+.09*np.tanh(z/45)-.025*np.tanh(x/90)
  edge=(y>849)&name.startswith('shirt') | ((y>682)&name.startswith('sleeve'))
 else:
  col=np.tile([43.,55.,71.],(len(v),1));f=1+.085*np.tanh(z/45)-.018*np.tanh(x/90)
  edge=(y<861)&name.startswith('shortsWaist') | ((y>1114)&(not name.startswith('shortsWaist')))
 col*=f[:,None];col[edge]*=.77
 return np.clip(col,0,255)
def loft(n):
 p,c=parts[n]; ys,cx,cz,theta,R=atlas(p,3,100);Y,T=np.meshgrid(ys,theta,indexing='ij');v=np.stack([cx[:,None]+np.sin(T)*R,Y,cz[:,None]+np.cos(T)*R],-1).reshape(-1,3)
 N=len(theta);I=[]
 for a in range(len(ys)-1):
  x=np.arange(N);aa=a*N+x;bb=a*N+(x+1)%N;cc=(a+1)*N+x;dd=(a+1)*N+(x+1)%N
  I.extend(np.stack([aa,cc,bb],-1));I.extend(np.stack([bb,cc,dd],-1))
 i=np.array(I,np.uint32)
 # open collar and hems by the actual deposit coverage
 dd=cKDTree(p).query(v[i].mean(1))[0];i=i[dd<5.5]
 return v,i
def pack(name,v,i,c,groups,gids):
 v[:,1]=1699-v[:,1];i=i[:,::-1].copy();b=v.astype('<f4').tobytes()+np.rint(c).astype('uint8').tobytes()+i.astype('<u4').tobytes()+gids.astype('uint8').tobytes()
 return {'name':name,'vertices':len(v),'triangles':len(i),'groups':groups,'data':base64.b64encode(gzip.compress(b,6)).decode()}
res=[];v,i=extract(skinNames);p=np.concatenate([parts[n][0] for n in skinNames]);labels=np.concatenate([np.full(len(parts[n][0]),j,dtype='uint8') for j,n in enumerate(skinNames)]);gid=labels[cKDTree(p).query(v)[1]]
res.append(pack('body',v,i,skinpaint(v),skinNames,gid))
for group,nm in [(shirtNames,'shirt'),(shortNames,'shorts')]:
 v,i=extract(group,sp=2.5)
 pts=np.concatenate([parts[n][0] for n in group]);labels=np.concatenate([np.full(len(parts[n][0]),j,dtype='uint8') for j,n in enumerate(group)]);tree=cKDTree(pts)
 ds,ix=tree.query(v[i].mean(1));i=i[ds<10.2] # preserve measured collar, cuffs and hems
 # relax the open collar/hem boundary into a continuous curve, rather than leaving stair steps
 from vtk.util.numpy_support import numpy_to_vtkIdTypeArray
 points=vtk.vtkPoints();points.SetData(numpy_to_vtk(v,deep=True));cells=vtk.vtkCellArray();cells.SetData(numpy_to_vtkIdTypeArray(np.arange(0,len(i)*3+1,3,dtype='int64'),deep=True),numpy_to_vtkIdTypeArray(i.ravel().astype('int64'),deep=True))
 poly=vtk.vtkPolyData();poly.SetPoints(points);poly.SetPolys(cells)
 relax=vtk.vtkSmoothPolyDataFilter();relax.SetInputData(poly);relax.SetNumberOfIterations(16);relax.SetRelaxationFactor(.15);relax.BoundarySmoothingOn();relax.FeatureEdgeSmoothingOff();relax.Update();v=vtk_to_numpy(relax.GetOutput().GetPoints().GetData()).copy()
 ds,ix=tree.query(v);gid=labels[ix]
 colors=np.zeros((len(v),3),float)
 for j,n in enumerate(group):colors[gid==j]=clothpaint(n,v[gid==j])
 res.append(pack(nm,v,i,colors,group,gid))
for o in res:print(o['name'],o['vertices'],o['triangles'],flush=True)
(H/'body.json').write_text(json.dumps(res,separators=(',',':')))
# Continuous collar stroke along measured upper shirt opening, covers the irregular
# iso-surface intersection without filling the actual neck opening.
p,_=parts['shirtTorso'];ys,cx,cz,theta,R=atlas(p,2.5,120)
a=np.arctan2(p[:,0]-np.interp(p[:,1],ys,cx),p[:,2]-np.interp(p[:,1],ys,cz))
starts=[]
for t in theta:
 d=abs(np.angle(np.exp(1j*(a-t))));q=p[d<.06]
 starts.append(q[:,1].min() if len(q) else p[np.argmin(d),1])
starts=gaussian_filter1d(starts,3,mode='wrap')
N=len(theta);rows=14;v=[];colors=[];I=[]
for j in range(rows):
 y=starts+1+23*j/(rows-1);q=(y-ys[0])/(ys[-1]-ys[0])*(len(ys)-1)
 r=map_coordinates(R,[np.clip(q,0,len(ys)-1),np.arange(N)],order=1,mode='nearest')+1.8
 x=np.interp(y,ys,cx)+np.sin(theta)*r;z=np.interp(y,ys,cz)+np.cos(theta)*r
 vv=np.stack([x,y,z],1);v.extend(vv)
 cc=clothpaint('shirtTorso',vv);cc*=.80+.20*min(1,j/3);colors.extend(cc)
for j in range(rows-1):
 x=np.arange(N);aa=j*N+x;bb=j*N+(x+1)%N;cc=(j+1)*N+x;dd=(j+1)*N+(x+1)%N;I.extend(np.stack([aa,cc,bb],-1));I.extend(np.stack([bb,cc,dd],-1))
v=np.array(v);i=np.array(I,np.uint32);res.append(pack('shirtCollar',v,i,np.array(colors),['shirtTorso'],np.zeros(len(v),'uint8')))
(H/'body.json').write_text(json.dumps(res,separators=(',',':')))
# Remove the irregular upper edge of the old shirt surface where the new
# measured continuous collar stroke replaces it; keep sleeve geometry intact.
shirt=next(o for o in res if o['name']=='shirt');n=shirt['vertices'];t=shirt['triangles'];buf=gzip.decompress(base64.b64decode(shirt['data']))
v=np.frombuffer(buf,'<f4',n*3).reshape(-1,3).copy();c=np.frombuffer(buf,'uint8',n*3,offset=n*12).reshape(-1,3).copy();i=np.frombuffer(buf,'<u4',t*3,offset=n*15).reshape(-1,3).copy();gids=np.frombuffer(buf,'uint8',n,offset=n*15+t*12).copy()
p2=v.copy();p2[:,1]=1699-p2[:,1];q=p2[i].mean(1);angle=np.arctan2(q[:,0]-np.interp(q[:,1],ys,cx),q[:,2]-np.interp(q[:,1],ys,cz))
start=np.interp(angle,np.r_[theta,theta[0]+2*np.pi],np.r_[starts,starts[0]])
kill=(np.sum(gids[i]==0,axis=1)>=2)&(q[:,1]<start+17)&(abs(q[:,0])<116)
i=i[~kill];b=v.astype('<f4').tobytes()+c.tobytes()+i.astype('<u4').tobytes()+gids.tobytes();shirt['triangles']=len(i);shirt['data']=base64.b64encode(gzip.compress(b,6)).decode()
(H/'body.json').write_text(json.dumps(res,separators=(',',':')))
