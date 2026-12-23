import cv2,numpy as np
from PIL import Image
from pathlib import Path
h=Path(__file__).resolve().parent
for n,rect in [('frente',(220,270,620,1450)),('perfil',(370,270,330,1450))]:
 im=np.array(Image.open(h/(n+'.png')).convert('RGB'));H,W=im.shape[:2]
 bg=np.median(im[:,30:180],axis=1)
 dif=np.linalg.norm(im.astype(float)-bg[:,None,:],axis=2)
 mask=np.full((H,W),cv2.GC_BGD,np.uint8)
 x,y,w,hh=rect;roi=np.zeros((H,W),bool);roi[y:y+hh,x:x+w]=True
 mask[roi]=cv2.GC_PR_BGD
 mask[roi&(dif>35)]=cv2.GC_PR_FGD
 mask[roi&(dif>85)]=cv2.GC_FGD
 # force actual border background, grabcut from color and connectedness.
 cv2.grabCut(im,mask,None,np.zeros((1,65),np.float64),np.zeros((1,65),np.float64),4,cv2.GC_INIT_WITH_MASK)
 b=(mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD)
 k,lab,stat,_=cv2.connectedComponentsWithStats(b.astype(np.uint8));idx=np.argmax(stat[1:,cv2.CC_STAT_AREA])+1;b=lab==idx
 # fill tiny holes with closing without bridging fingers.
 b=cv2.morphologyEx(b.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))>0
 Image.fromarray(b.astype(np.uint8)*255).save(h/(n+'-mask.png'))
 print(n,'bounds',np.argwhere(b).min(0),np.argwhere(b).max(0))
 for yy in [301,325,350,375,400,420,440,460,480,500,515,535,550,575,600,650,700,750,800,850,900,950,1000,1050,1100,1150,1200,1300,1400,1500,1600,1660,1690]:
  v=b[yy];e=np.flatnonzero(np.diff(np.r_[False,v,False].astype(int)));print(yy,list(zip(e[::2],e[1::2])))
