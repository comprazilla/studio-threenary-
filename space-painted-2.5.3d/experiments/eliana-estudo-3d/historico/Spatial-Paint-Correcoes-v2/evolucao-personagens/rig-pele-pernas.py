import sys,json,gzip,base64,numpy as np
from scipy.spatial import cKDTree
from pathlib import Path
def dec(s,t,sh):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).reshape(sh).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
d=json.load(open(sys.argv[1]));sk=next(m for m in d['meshes'] if m['name']=='skin');cl=next(m for m in d['meshes'] if m['name']=='shorts')
sp=dec(sk['p'],np.float32,(-1,3));cp=dec(cl['p'],np.float32,(-1,3));x=sp[:,0]/d['scale'];y=d['floor']-sp[:,1]/d['scale'];w=dec(d['shortsRigWeights'],np.float32,(-1,2)); aw=dec(d['armWeights'],np.uint8,(-1,));hp=np.zeros((len(sp),2),np.float32)
sel=(y>808)&(y<1015)&(aw<70);ix=np.flatnonzero(sel);ds,ids=cKDTree(cp).query(sp[ix],k=8,workers=-1);q=1/(ds**2+(2.5*d['scale'])**2)**1.5;q/=q.sum(1)[:,None]
inter=(w[ids]*q[:,:,None]).sum(1)
full=sm((y[ix]-940)/35);lr=sm((x[ix]+4)/8)
target=np.stack([1-lr,lr],1);inter=inter*(1-full[:,None])+full[:,None]*target
gate=sm((y[ix]-808)/18)
hp[ix]=inter*gate[:,None]
# For actual thighs below garment region, anatomical side fixed.
sel=(y>=975)&(aw<70);hp[sel,0]=(x[sel]<0);hp[sel,1]=(x[sel]>=0)
d['skinLegWeights']=enc(hp)
d['meta']['skinLegRig']='matched pelvis/thigh field on skin and independent shorts; shared upper-thigh movement'
Path(sys.argv[2]).write_text(json.dumps(d,separators=(',',':')))
