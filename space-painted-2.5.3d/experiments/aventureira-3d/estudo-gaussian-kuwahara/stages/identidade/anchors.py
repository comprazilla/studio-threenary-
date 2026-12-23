"""Measure pigment anchors on the SAME original neck surface, at two sides
of its bright contour, and interpolate around the actual cross-section."""
import json,base64,gzip,re,numpy as np,vtk
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray,vtk_to_numpy
from pathlib import Path
H=Path(__file__).resolve().parent;P=H.parent.parent
s=(P/'gaussian-kuwahara-rosto-corrigido/Aventureira-Kuwahara-rosto-corrigido.html').read_text()
j=json.loads(re.search(r'<script[^>]*id="neckJoinData"[^>]*>([^<]+)',s)[1]);b=gzip.decompress(base64.b64decode(j['data']));n=j['vertices']
v=np.frombuffer(b,'<f4',n*3).reshape(-1,3).copy();v[:,1]=1699-v[:,1];i=np.frombuffer(b,'<u4',j['triangles']*3,offset=n*12).reshape(-1,3).copy()
t=np.clip((v[:,2]-29)/40,0,1);d=v[:,1]-(464+39*t*t*(3-2*t))
# Sample exact triangle edge intersections, not off-surface volume coordinates.
edges=np.unique(np.sort(np.vstack((i[:,[0,1]],i[:,[1,2]],i[:,[2,0]])),axis=1),axis=0)
angle=lambda p:np.mod(np.arctan2(p[:,0],p[:,2]+4),2*np.pi)
a=angle(v)
def surface_ring(level):
 e=edges[(d[edges[:,0]]-level)*(d[edges[:,1]]-level)<0]
 ta=(level-d[e[:,0]])/(d[e[:,1]]-d[e[:,0]])
 p=v[e[:,0]]*(1-ta[:,None])+v[e[:,1]]*ta[:,None]
 q=angle(p);k=np.argsort(q);q=q[k];p=p[k]
 q=np.r_[q[-1]-2*np.pi,q,q[0]+2*np.pi];p=np.vstack((p[-1],p,p[0]))
 return np.column_stack([np.interp(a,q,p[:,c]) for c in range(3)]).astype('<f4')
up=surface_ring(4.0);dn=surface_ring(36.)
# Packed as quantized reference coordinates, 0.025 px precision.
both=np.rint(np.column_stack((up,dn))*40).astype('<i2')
(H/'anchors.json').write_text(json.dumps({'n':n,'data':base64.b64encode(gzip.compress(both.tobytes(),9)).decode()},separators=(',',':')))
print(n,'measured upper and lower samples')
