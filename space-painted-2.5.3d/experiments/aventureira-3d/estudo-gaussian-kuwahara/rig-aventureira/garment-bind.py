"""Bind cloth layers to the actual body skin points in rest XYZ.
Indices refer to original body vertices; no new garment or body shape."""
import json,base64,gzip,re,numpy as np
from pathlib import Path
from scipy.spatial import cKDTree
p=Path(__file__).resolve().parent;s=(p/'base.html').read_text()
j=json.loads(re.search(r'<script[^>]*id="newPaint"[^>]*>([^<]+)',s)[1]);a=next(x for x in j['body'] if x['name']=='body')
v=np.frombuffer(gzip.decompress(base64.b64decode(a['data'])),'<f4',a['vertices']*3).reshape(-1,3)
assert len(v)<65536
tree=cKDTree(v)
g=json.loads(re.search(r'<script[^>]*id="aventureiraGarments"[^>]*>([^<]+)',s)[1])
res=[]
for o in g:
 if o['layer'] not in ['shorts','panels','innerSkirt']:continue
 n=o['vertices'];b=gzip.decompress(base64.b64decode(o['data']));q=np.frombuffer(b,'<i2',n*3).reshape(-1,3).astype(float)*.1
 d,ids=tree.query(q,k=3)
 res.append({'name':o['name'],'n':n,'data':base64.b64encode(gzip.compress(ids.astype('<u2').tobytes(),9)).decode()})
 print(o['name'],n,'median distance',np.median(d[:,0]))
(p/'garment-bind.json').write_text(json.dumps(res,separators=(',',':')))
