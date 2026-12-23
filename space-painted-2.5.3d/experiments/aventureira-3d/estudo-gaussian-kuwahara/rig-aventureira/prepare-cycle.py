"""Retarget input from public CMU 08_03. Extract a repeating walk cycle from
frame 6 to 38 at 30fps, excluding the initial T-pose and removing capture drift."""
import json, numpy as np
from pathlib import Path
p=Path(__file__).resolve().parent;raw=json.load(open(p/'walk-raw.json'))
frames=raw[5:38];out=[]
def vec(f,n,key='h'):
 a=f[n][key];return np.array([a[0],a[2],-a[1]],float)
def unit(v):return v/max(1e-9,np.linalg.norm(v))
def orient(line):return np.arctan2(-line[2],line[0]),np.arctan2(line[1],line[0])
for f in frames:
 hip=(vec(f,'lThigh')+vec(f,'rThigh'))/2;shoulder=(vec(f,'lShldr')+vec(f,'rShldr'))/2
 hy,hr=orient(vec(f,'lThigh')-vec(f,'rThigh'));cy,cr=orient(vec(f,'lShldr')-vec(f,'rShldr'))
 spine=shoulder-hip
 row=[hip[0],hip[1],hy,hr,cy,cr,np.arctan2(spine[2],spine[1]),np.arctan2(-spine[0],spine[1])]
 for side in ['r','l']:
  foot=vec(f,side+'Foot');hipSide=vec(f,side+'Thigh');fv=unit(vec(f,side+'Foot','t')-foot)
  a=unit(vec(f,side+'ForeArm')-vec(f,side+'Shldr'));b=unit(vec(f,side+'Hand')-vec(f,side+'ForeArm'))
  # actual captured ankle horizontal and vertical coordinates, foot pitch, and
  # upper/forearm directional tracks.
  row += [foot[0]-hipSide[0],foot[1],foot[2]-hip[2],np.arctan2(-fv[1],max(.05,fv[2])),*a,*b]
 out.append(row)
a=np.asarray(out);t=np.linspace(0,1,len(a))[:,None];a-=t*(a[-1]-a[0])[None,:]
# remove DC from root sway/vertical and angles; keep natural average forward lean.
a[:,0:6]-=a[:-1,0:6].mean(0);a[:,6]-=a[:-1,6].mean()-.065;a[:,7]-=a[:-1,7].mean()
# Convert ankle vertical track to lift above the measured stance baseline.
for c in [8,18]:
 a[:,c+1]-=np.percentile(a[:-1,c+1],18)
 a[:,c+3]-=.28
a[-1]=a[0]
j={'source':'CMU Graphics Lab 08_03 via gbionics/cmu-fbx','sourceFile':'08_03.fbx','fps':30,'frames':[6,38],'duration':32/30,'data':np.round(a,5).tolist()}
(p/'walk-cycle.json').write_text(json.dumps(j,separators=(',',':')))
print('frames',len(a),'duration',j['duration'],'sway/vertical',a[:,:2].min(0),a[:,:2].max(0),'lift spans',np.max(a[:,9]),np.max(a[:,19]))
