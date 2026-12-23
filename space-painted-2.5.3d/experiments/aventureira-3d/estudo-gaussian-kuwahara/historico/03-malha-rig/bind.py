from pathlib import Path
import numpy as np, json, gzip, base64
from scipy.spatial import cKDTree
import vtk
from vtk.util.numpy_support import numpy_to_vtk,vtk_to_numpy,numpy_to_vtkIdTypeArray
H=Path(__file__).resolve().parent; F=H.parent/'gaussian-funcional';S=H.parent/'gaussian-pintura'
m=json.loads((F/'funcional-meta.json').read_text());dt=np.dtype([('p','<i2',(3,)),('c','u1',(3,)),('role','u1'),('n','i1',(3,)),('sigma','u1'),('m','<i2',(3,))])
a=np.frombuffer(gzip.decompress(base64.b64decode((F/'funcional.b64').read_text())),dt);f=a[:m['faceCount']];ext=a[m['faceCount']:];fp=f['p'].astype(float)/16
mouth=np.array(m['marks']['mouthLine'])
def decode(o):
 b=gzip.decompress(base64.b64decode(o['data']));n=o['vertices'];v=np.frombuffer(b,'<f4',count=n*3).reshape(-1,3).copy();c=np.frombuffer(b,'uint8',count=n*3,offset=n*12).reshape(-1,3).copy();i=np.frombuffer(b,'<u4',offset=n*15).reshape(-1,3).copy();return v,c,i
def decimate(v,c,i,target):
 points=vtk.vtkPoints();points.SetData(numpy_to_vtk(v,deep=True));ca=vtk.vtkCellArray();ca.SetData(numpy_to_vtkIdTypeArray(np.arange(0,3*(len(i)+1),3,dtype=np.int64),deep=True),numpy_to_vtkIdTypeArray(i.ravel().astype('int64'),deep=True))
 poly=vtk.vtkPolyData();poly.SetPoints(points);poly.SetPolys(ca)
 color=numpy_to_vtk(c.astype('float32')/255,deep=True);color.SetName('Paint');poly.GetPointData().SetScalars(color)
 dec=vtk.vtkQuadricDecimation();dec.SetInputData(poly);dec.SetTargetReduction(1-target/len(i));dec.AttributeErrorMetricOn();dec.ScalarsAttributeOn();dec.SetScalarsWeight(.35);dec.Update()
 o=dec.GetOutput();w=vtk_to_numpy(o.GetPoints().GetData()).copy();j=vtk_to_numpy(o.GetPolys().GetConnectivityArray()).reshape(-1,3).astype('uint32')
 co=o.GetPointData().GetScalars()
 if co is not None and co.GetNumberOfComponents()==3:colors=np.clip(np.round(vtk_to_numpy(co)*255),0,255).astype('uint8')
 else:colors=c[cKDTree(v).query(w)[1]]
 return w,colors,j
out=[];total=0
for row in json.loads((S/'solids.json').read_text()):
 name=row['name'];v,c,i=decode(row);target=36000 if name=='face' else 1800 if name.startswith('ear') else 7500
 v,c,i=decimate(v,c,i,min(target,len(i)))
 p=v.astype(float).copy();p[:,1]=1699-p[:,1]
 if name=='face':
  tree=cKDTree(fp);d,j=tree.query(p,k=5)
  # Bind each lip to its own side of the measured seam so the opening can separate.
  x=p[:,0];y=p[:,1];z=p[:,2];line=np.interp(x,mouth[:,0],mouth[:,1]);mr=(np.abs(x)<22.1)&(np.abs(y-line)<6.6)&(z>63)
  for r,cond in [(7,mr&(y<=line)),(8,mr&(y>line))]:
   ids=np.where(f['role']==r)[0];ds,ks=cKDTree(fp[ids]).query(p[cond],k=5);d[cond]=ds;j[cond]=ids[ks]
  # Keep semantically independent eye and brow bindings where they are actually the closest deposit.
  # Other face vertices blend neighboring skin samples.
  role=f['role'][j[:,0]]
  w=np.exp(-(d-d[:,0,None])**2/1.8)
  special=(role!=1)
  w[special]*=(f['role'][j[special]]==role[special,None])
  # Enforce a consistent local influence field.
  w/=w.sum(1)[:,None]
  # Split mouth triangles straddling the measured seam when the jaw opens.
  tx=p[i,0];ty=p[i,1];tz=p[i,2];tl=np.interp(tx,mouth[:,0],mouth[:,1]);delta=ty-tl
  seam=((delta.min(1)<.12)&(delta.max(1)>-.12)&(np.abs(tx.mean(1))<21.2)&(tz.mean(1)>65)&(np.abs(delta.mean(1))<3.8))
  cut=np.where(seam)[0].astype('<u4')
  print('mouth seam triangles',len(cut),flush=True)
 elif name.startswith('ear'):
  j=np.zeros((len(v),5),dtype=np.uint32);w=np.zeros((len(v),5));w[:,0]=1;cut=np.zeros(0,dtype='<u4');role=np.full(len(v),12,'uint8')
 else:
  side=name[-1];hand=name.startswith('mao');ids=[]
  for nm,dd in m['parts'].items():
   if nm.startswith('mao' if hand else 'pe') and nm.endswith('.'+side):ids.extend(range(dd['start'],dd['start']+dd['count']))
  ids=np.array(ids);ep=ext['p'][ids].astype(float)/16;sign=-1 if side=='D' else 1
  if hand:ep[:,0]-=sign*2;ep[:,2]+=32
  else:ep[:,0]+=sign*.4
  d,k=cKDTree(ep).query(p,k=5);j=ids[k];w=np.exp(-(d-d[:,0,None])**2/2.0);w/=w.sum(1)[:,None];cut=np.zeros(0,dtype='<u4');role=np.zeros(len(v),'uint8')
 # Keep coordinates, paint, true triangles and skinning bindings separate. 
 coords=v.astype('<f4').tobytes()+c.tobytes()+i.astype('<u4').tobytes()
 ww=np.round(w*255).astype('uint8')
 bind=j.astype('<u4').tobytes()+ww.tobytes()+role.tobytes()+cut.tobytes()
 out.append({'name':name,'vertices':len(v),'triangles':len(i),'data':base64.b64encode(gzip.compress(coords)).decode(),'bind':base64.b64encode(gzip.compress(bind)).decode(),'cuts':len(cut)})
 print(name,len(v),len(i),flush=True);total+=len(i)
(H/'bound.json').write_text(json.dumps(out,separators=(',',':')));print('total triangles',total,flush=True)
