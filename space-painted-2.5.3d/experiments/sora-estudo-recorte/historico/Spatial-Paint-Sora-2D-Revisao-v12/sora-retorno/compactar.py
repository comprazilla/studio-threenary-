import json,numpy as np,gzip,base64,sys
from pathlib import Path
P=Path(__file__).parent
d=json.load(open(P/'Sora-rig-data.json'))
def dec(x,t):return np.frombuffer(gzip.decompress(base64.b64decode(x)),dtype=t).copy()
def enc(x):return base64.b64encode(gzip.compress(x.tobytes(),9,mtime=0)).decode()
errors={}
for m in d['meshes']:
    p=dec(m['p'],np.float32).reshape(-1,3);lo=p.min(0);hi=p.max(0);st=np.maximum((hi-lo)/65535,1e-10);q=np.rint((p-lo)/st).astype(np.uint16)
    recon=lo+q.astype(np.float32)*st;err=np.max(np.linalg.norm(recon-p,axis=1));errors[m['name']]=float(err*1000)
    seq=q.T.copy();seq[:,1:]=(seq[:,1:]-seq[:,:-1]).astype(np.uint16);m['p']=enc(seq);m['pq']={'lo':lo.tolist(),'step':st.tolist(),'n':len(p)}
    i=dec(m['i'],np.uint32);assert i.max()<65536
    a=i.astype(np.uint16);a[1:]=(a[1:]-a[:-1]).astype(np.uint16);m['i']=enc(a);m['i16']=True
for name,v in d['clothBind'].items():
    x=dec(v['ids'],np.uint32);assert x.max()<65536;v['ids']=enc(x.astype(np.uint16));v['i16']=True
(P/'Sora-compact-data.json').write_text(json.dumps(d,separators=(',',':')))
print('max position error mm',errors)
