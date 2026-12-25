from pathlib import Path
import json,gzip,base64,numpy as np
p=Path('results/asset.json');d=json.loads(p.read_text());A=np.load('capture/splats.npy')[::6]
pack=lambda a:base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),5)).decode()
unpack=lambda a,t:np.frombuffer(gzip.decompress(base64.b64decode(a)),t)
# Delivery-only precision-preserving quantization. Original asset JSON retained.
# 18,000 units/m => <=0.048mm worst Euclidean displacement (much smaller
# than the 1–2mm reconstruction samples); normal encoding is signed 16-bit.
maxPos=0.;maxNormal=0.;converted=0
for q in d['meshes']:
 pos=unpack(q['p'],np.float32)
 if np.max(np.abs(pos))*18000<32760:
  p16=np.rint(pos*18000).astype('i2');de=p16.astype('f4')/18000;maxPos=max(maxPos,float(np.linalg.norm((de-pos).reshape(-1,3),axis=1).max()))
  q['p16']=pack(p16);del q['p'];converted+=1
 for n in ['n','nAnime']:
  if n in q:
   v=unpack(q[n],np.float32);v16=np.rint(np.clip(v,-1,1)*32767).astype('i2');maxNormal=max(maxNormal,float(abs(v16.astype('f4')/32767-v).max()));q[n+'16']=pack(v16);del q[n]
d['meta']['deliveryCompression']={'posScale':18000,'maxPositionErrorMM':maxPos*1000,'maxNormalComponentError':maxNormal,'convertedMeshes':converted}
d['capturePreview']={'p':pack(A[:,:3].astype('f4')),'c':pack(np.uint8(np.clip(A[:,10:13]*255,0,255))),'count':len(A)}
s=Path('template.html').read_text().replace('__DATA__',json.dumps(d,separators=(',',':'))).replace('__JS__',Path('viewer.js').read_text())
Path('Luna-CGI-Identidade.html').write_text(s);Path('results/delivery-compression.json').write_text(json.dumps(d['meta']['deliveryCompression'],indent=2));print(len(s),d['meta']['deliveryCompression'])
