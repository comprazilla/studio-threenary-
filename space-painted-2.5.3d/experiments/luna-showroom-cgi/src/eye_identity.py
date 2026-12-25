from pathlib import Path
from PIL import Image
import json,numpy as np,base64,gzip
p=Path('results/asset.json');d=json.loads(p.read_text());F=np.array(Image.open(next(Path('front').glob('*'))).convert('RGB'))
pack=lambda x:base64.b64encode(gzip.compress(np.ascontiguousarray(x).tobytes(),5)).decode()
d['eyePigment']={}
for sg,x0,y0,w,h in [(-1,495,291,73,54),(1,594,294,74,54)]:
 d['eyePigment'][str(sg)]={'x0':x0,'y0':y0,'w':w,'h':h,'c':pack(F[y0:y0+h,x0:x0+w])}
p.write_text(json.dumps(d,separators=(',',':')))
