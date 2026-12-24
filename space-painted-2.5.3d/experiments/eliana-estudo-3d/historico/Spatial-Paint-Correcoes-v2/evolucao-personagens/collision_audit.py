"""Neutral mesh surface collision. Also accepts separately exported deformed poses.
No proof of continuous clearance; no claim of containment detection."""
import argparse,base64,gzip,json,struct,subprocess,tempfile
from pathlib import Path
import numpy as np
def dump(path,t):
 t=np.asarray(t,dtype='<f4'); path.write_bytes(struct.pack('<I',len(t))+t.tobytes())
def mesh(m,d):
 p=np.frombuffer(gzip.decompress(base64.b64decode(m['p'])),'<f4').reshape(-1,3).copy()/d['scale']
 p[:,1]=d['floor']-p[:,1]
 f=np.frombuffer(gzip.decompress(base64.b64decode(m['i'])),'<u4').reshape(-1,3)
 return p[f]
def run(exe,a,b):
 with tempfile.TemporaryDirectory() as root:
  p,q=Path(root)/'a.bin',Path(root)/'b.bin';dump(p,a);dump(q,b)
  return json.loads(subprocess.check_output([str(exe),str(p),str(q)]))
def fixtures(exe):
 # Coplanar containment: no vertex or boundary crossing of inner triangle on
 # outer triangle's edges. Non-coplanar intersection through triangle interiors.
 a=[[[0,0,0],[10,0,0],[0,10,0]]]
 b=[[[1,1,0],[2,1,0],[1,2,0]]]
 c=[[[1,1,-1],[1,3,1],[3,1,1]]]
 z=[[[1,1,2],[2,1,2],[1,2,2]]]
 disjoint=[[[8,8,0],[9,8,0],[8,9,0]]]
 # Extremes clear, intermediate crosses.
 lo=np.array(b)-[0,0,1];hi=np.array(b)+[0,0,1]
 results={k:run(exe,x,y)['triangle_pairs'] for k,x,y in [('coplanar_containment',a,b),('interior_cross',a,c),('clear_parallel',a,z),('coplanar_disjoint',a,disjoint),('motion_start',a,lo),('motion_mid',a,b),('motion_end',a,hi)]}
 expected={'coplanar_containment':1,'interior_cross':1,'clear_parallel':0,'coplanar_disjoint':0,'motion_start':0,'motion_mid':1,'motion_end':0}
 assert results==expected,results
 return results
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--data');p.add_argument('--out',required=True);args=p.parse_args()
 root=Path(__file__).resolve().parent
 with tempfile.TemporaryDirectory() as tmp:
  exe=Path(tmp)/'collision'
  subprocess.run(['g++','-O3','-std=c++17',str(root/'collision.cpp'),'-o',str(exe)],check=True)
  report={'fixtures':fixtures(exe),'coverage':'Neutral surface triangles only; degenerate faces, volume containment, physical animation and continuous-motion collision need separate checks.'}
  if args.data:
   d=json.loads(Path(args.data).read_text());m={x['name']:x for x in d['meshes']};skin=mesh(m['skin'],d)
   report['neutral']={k:run(exe,skin,mesh(m[k],d)) for k in ('top','shorts')}
  Path(args.out).write_text(json.dumps(report,indent=2))
