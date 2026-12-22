"""Captura frontal. Este é o único módulo que abre a referência."""
import cv2 as cv,numpy as np,json
from pathlib import Path
img=cv.imread('../assets/ana-integral.webp')
assert img.shape==(1792,1024,3)
B,G,R=cv.split(img.astype(float))
skin=(R>145)&(R-B>45)&(G>88)
a=img[:300,356:666]
b,g,r=cv.split(a.astype(float))
l=cv.cvtColor(a,cv.COLOR_BGR2GRAY).astype(float)
dog=cv.GaussianBlur(l,(0,0),2.2)-cv.GaussianBlur(l,(0,0),.75)
ink=(dog>8)|(l<105)
def polygon(mask,x,y,w,h):
 m=mask[y:y+h,x:x+w].astype('uint8')
 c=max(cv.findContours(m,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0],key=cv.contourArea)
 return (cv.approxPolyDP(c,.85,True)[:,0,:]+[x,y]).tolist()
d={'eyes':[],'jaw':[],'legs':[],'arms':[]}
for x in [86,175]:
 green=(g>r+7)&(g>b+15)
 yy,xx=np.where(green[154:176,x:x+53])
 assert len(xx)>30
 iris=[x+(int(xx.min())+int(xx.max()))/2,float(np.median(yy)+154),(int(xx.max())-int(xx.min()))/2+1]
 # Cílios e esclera limitados à vizinhança das íris para excluir a franja.
 mask=(green|((r-b<38)&(b>133))|(l<85))
 mask=cv.morphologyEx(mask.astype('uint8'),cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
 eye=polygon(mask,x,154,52,20)
 d['eyes'].append(dict(iris=iris,eye=eye))
d['mouth']=polygon((r-g>76)&(b<142),130,229,53,20)
d['line']=polygon((l<130)&ink,130,234,53,7)
for y in range(180,281,3):
 xs=np.where(skin[y,356:666])[0]
 chunks=[p for p in np.split(xs,np.where(np.diff(xs)>2)[0]+1) if len(p)>3]
 if not chunks:continue
 p=min(chunks,key=lambda p:abs(p.mean()-156))
 if p[0]<156<p[-1] and abs((p[0]+p[-1])/2-156)<6 and p[-1]-p[0]>min(65,(280-y)*1.6):d['jaw'].append([y,int(p[0]-1),int(p[-1]+1)])
for key,rows in [('legs',range(946,1601,10)),('arms',range(581,871,10))]:
 for y in rows:
  xs=np.where(skin[y,220:512])[0]+220
  chunks=[p for p in np.split(xs,np.where(np.diff(xs)>2)[0]+1) if len(p)>25]
  p=max(chunks,key=len) if key=="legs" else chunks[0]
  if key=="legs" and 1235<y<1295:continue
  d[key].append([y,int(p[0]-1),int(p[-1]+1)])
Path('medidas.json').write_text(json.dumps(d,indent=1))
for key in ['legs','arms','jaw']:
 for y,left,right in d[key]:
  for x in [left,right]:
   cv.circle(img,(x+(356 if key=='jaw' else 0),y),2,(40,40,245),-1)
for x,y,w,h in [(396,15,232,272),(166,865,150,186),(281,1590,113,192),(708,865,150,186),(630,1590,113,192)]:
 cv.rectangle(img,(x,y),(x+w,y+h),(166,94,13),2)
cv.imwrite('mapa.jpg',img)
print(d['eyes'],d['line'],d['jaw'][-12:])
