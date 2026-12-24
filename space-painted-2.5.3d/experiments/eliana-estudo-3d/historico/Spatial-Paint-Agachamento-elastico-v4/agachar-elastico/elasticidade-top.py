"""Elastic garment contact and strain guard on existing Eliana rig; no new skin or geometry.
Usage: python elasticidade.py INPUT.html OUTPUT.html
"""
import sys,json,gzip,base64,re,numpy as np
from pathlib import Path
from scipy.spatial import cKDTree
H=Path(__file__).resolve().parent
def dec(s,t):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6,mtime=0)).decode()
source=Path(sys.argv[1]).read_text();match=re.search(r'(<script[^>]*id="asset"[^>]*>)([^<]+)',source);assert match
d=json.loads(match[2]);m={a['name']:a for a in d['meshes']};sp=dec(m['skin']['p'],'<f4').reshape(-1,3);aw=dec(d['armWeights'],'u1');sy=d['floor']-sp[:,1]/d['scale']
payload={}
for k,region in [('top',(460,910))]:
 cp=dec(m[k]['p'],'<f4').reshape(-1,3);nn=len(cp)//2;center=(cp[:nn]+cp[nn:])/2
 sel=np.flatnonzero((sy>=region[0])&(sy<=region[1])&(aw<70));dist,ids=cKDTree(sp[sel]).query(center,k=3)
 # Candidate anchors are actual skin vertices; the nearest changes with pose.
 payload[k]={'ids':enc(sel[ids].astype('<u4')),'count':3}
d['elasticGarment']=payload
out=json.dumps(d,separators=(',',':'));source=source[:match.start(2)]+out+source[match.end(2):]
runtime=(H/'elastic-runtime-top.js').read_text()
needle='var _l=!1'
assert source.count(needle)==1
source=source.replace(needle,runtime+'\n'+needle)
needle='deformGarmentLayers();applyShortPoseCorrective();_l=i'
assert source.count(needle)==1
source=source.replace(needle,'deformGarmentLayers();applyShortPoseCorrective();elasticGarmentPose();_l=i')
Path(sys.argv[2]).write_text(source)
print('HTML',len(source),'native garment contact anchors; existing positions, indices, paint and weights unchanged')
