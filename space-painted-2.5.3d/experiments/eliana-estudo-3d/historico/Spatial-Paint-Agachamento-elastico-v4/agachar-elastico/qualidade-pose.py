"""Geometric pose diagnostic: illustrative COM estimate assuming uniform density;
doesn't claim biomechanics force or human exercise evaluation."""
import json,sys,numpy as np
from pathlib import Path
p=Path(sys.argv[1])
def tri(f):return np.fromfile(f,dtype='<f4',offset=4).reshape(-1,3,3).astype(float)
def center(t):
 # tetrahedron centroid for oriented closed mesh; mm.
 vol=np.einsum('ij,ij->i',t[:,0],np.cross(t[:,1],t[:,2]))/6
 c=np.sum(vol[:,None]*t.sum(1)/4,axis=0)/vol.sum()
 return c,vol.sum()
r={}
for f in sorted(p.glob('*-skin.bin')):
 k=f.name[:-9];t=tri(f);c,v=center(t)
 out={'uniform_volume_center_mm':c.tolist(),'signed_volume_mm3':float(v)}
 shoes=p/(k+'-shoes.bin')
 if shoes.is_file():
  s=tri(shoes).reshape(-1,3);y=s[:,1].min();support=s[s[:,1]<y+4];out.update({'sole_min_y_mm':float(y),'support_z_range_mm':[float(support[:,2].min()),float(support[:,2].max())],'support_x_range_mm':[float(support[:,0].min()),float(support[:,0].max())],'center_z_within_support_range':bool(support[:,2].min()<=c[2]<=support[:,2].max())})
 r[k]=out
print(json.dumps(r,indent=2))
