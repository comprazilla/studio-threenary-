import json,numpy as np,gzip,base64
from pathlib import Path
from scipy.spatial import cKDTree
D=Path(__file__).parent;d=json.load(open(D/'Sora-compact-data.json'));m=d['meshes'][0];S=d['scale'];F=d['floor']
q=np.frombuffer(gzip.decompress(base64.b64decode(m['p'])),np.uint16).reshape(3,-1);q=np.cumsum(q.astype(np.uint64),axis=1)%65536;p=(q*np.array(m['pq']['step'])[:,None]+np.array(m['pq']['lo'])[:,None]).T/S;p[:,1]=F-p[:,1]
q=p[(p[:,2]>35)&(p[:,1]>210)&(p[:,1]<292)&(abs(p[:,0])<34)];xs=np.arange(-30,30.01,.6);ys=np.arange(210,292.01,.6);X,Y=np.meshgrid(xs,ys);target=np.c_[X.ravel(),Y.ravel()];dd,ix=cKDTree(q[:,:2]).query(target,k=8);w=1/(dd+.1)**2;z=(q[ix,2]*w).sum(1)/w.sum(1);d['lipSurface']={'x0':float(xs[0]),'y0':float(ys[0]),'dx':.6,'dy':.6,'w':len(xs),'h':len(ys),'z':base64.b64encode(gzip.compress(z.astype(np.float32).tobytes(),9,mtime=0)).decode()};(D/'Sora-compact-data.json').write_text(json.dumps(d,separators=(',',':')))
