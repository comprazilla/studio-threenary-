"""Geração completa e determinística a partir de uma única vista."""
from pathlib import Path
import os,subprocess,json,base64,gzip,sys
import numpy as np
os.chdir(Path(__file__).resolve().parent)
subprocess.run([sys.executable,'capturar.py'],check=True,stdout=subprocess.DEVNULL)
import cabeca,corpo,maos,pes,cabelo
d=json.loads(Path('medidas.json').read_text())
groups={}
def group(name):
 def brush(x,y,z,c,pitch):
  values=np.broadcast_arrays(x,y,z,*c,pitch)
  p=np.stack([v.reshape(-1) for v in values],axis=1)
  # Suavizar a união de cor entre os segmentos articulados.
  if name in ('corpo','maos','pes'):
   x0,y0,z0=p[:,:3].T
   wrist=(np.abs(x0-512)>188)&(np.abs(y0-867)<28)
   ankle=np.abs(y0-1598)<28
   for region,h,mid in [(wrist,867,6),(ankle,1598,-6)]:
    if region.any():
     t=np.clip((28-np.abs(y0[region]-h))/18,0,1)[:,None]
     p[region,3:6]=(1-t)*p[region,3:6]+t*(np.array([233,179,139])+np.clip((z0[region,None]-mid)*.4,-11,10))
  if not np.all(np.isfinite(p)) or not np.all((p[:,6]>0)&(p[:,6]<4)):raise ValueError(name)
  groups.setdefault(name,[]).append(p.astype('f'))
 return brush
cabeca.gerar(d,group('face'))
corpo.gerar(d,group('corpo'),group('top'),group('jeans'))
maos.gerar(group('maos'))
pes.gerar(group('pes'))
cabelo.gerar(group('cabelo'))
raw=[]
d['camadas']={}
for key,arrays in groups.items():
 p=np.concatenate(arrays)
 n=len(p)
 d['camadas'][key]=n
 print(key,n,flush=True)
 out=np.empty((n,10),np.uint8)
 out[:,:4]=np.rint(p[:,:2]*32).astype("<u2").view("u1")
 out[:,4:6]=np.rint(p[:,2:3]*32).astype("<i2").view("u1")
 out[:,6:9]=np.clip(p[:,3:6],0,255)
 out[:,9]=np.rint(p[:,6]*64)
 raw.append(out.T.tobytes())
Path('dados.json').write_text(json.dumps(d,separators=(',',':')))
Path('pontos.b64').write_bytes(base64.b64encode(gzip.compress(b''.join(raw),compresslevel=4,mtime=0)))
subprocess.run(['node','montar.mjs'],check=True)
