"""Trajetórias faciais guiadas pelo recorte frontal desta execução."""
import numpy as np,cv2 as cv
from scipy.interpolate import PchipInterpolator as curve
from scipy.ndimage import gaussian_filter1d as smooth
def cap(t):return np.clip(t,0,1)
def g(t):return np.exp(-t*t)
def gerar(d,brush):
 # A franja esconde o crânio. Proporções estimadas pela distância interocular.
 span=(d['eyes'][1]['iris'][0]-d['eyes'][0]['iris'][0])/84
 jaw=np.array([[y,156-w*span,156+w*span] for y,w in [(24,1),(27,22),(43,56),(67,75),(98,84),(117,85),(145,80),(166,76)]]+d['jaw']+[[281,155,157]])
 Y=np.arange(24,281,.42)
 left,right=curve(jaw[:,0],jaw[:,1:],axis=0)(Y).T
 # Linha central, canto do olho, têmpora, occipital. Unidade da folha.
 guides=np.array([[24,0,0,0,0],[32,35,24,0,-36],[64,70,53,-3,-85],[101,84,68,-5,-99],
 [128,88,70,-6,-101],[149,86,69,-8,-98],[165,82,65,-9,-94],[186,86,71,-7,-86],
 [210,86,68,-2,-68],[226,83,66,4,-50],[234,85,65,10,-39],[238,83,64,13,-34],[244,85,64,17,-26],
 [252,79,63,26,-8],[266,78,67,48,30],[277,75,72,64,58],[281,72,72,72,72]])
 F,C,T,B=curve(guides[:,0],guides[:,1:],axis=0)(Y).T
 u=np.linspace(0,8,493)
 path=curve(np.arange(9),[0,.31,.65,.925,1,.91,.65,.33,0])(u)
 base=curve(np.arange(9),np.stack([F,.84*F+.16*C,C,.49*C+.51*T,T,.48*T+.52*B,.2*T+.8*B,.05*T+.95*B,B]),axis=0)(u).T
 for side,edge,e in zip([-1,1],[left,right],d['eyes']):
  w=abs(edge-156)
  w+=(smooth(w,7)-w)*cap((Y-32)/20)*cap((280-Y)/10)
  a=w[:,None]*path
  x=156+side*a
  y=Y[:,None]
  front=cap((3.8-u)/.9)
  def spot(dx,dy,s,h):return g((a-dx)/s)*g((y-dy)/h)*front
  z=base+spot(0,209,9,10)*13+spot(0,194,8,20)*7+spot(9,214,5,5)*2-spot(41,164,23,16)*4.8+spot(42,191,18,15)*2+spot(0,234,17,3)*2+spot(0,243,14,4)*2
  light=6*side*cap(u/2)*front-16*cap(u/4)+7*spot(20,190,30,33)-14*spot(42,154,20,12)-8*spot(0,251,11,5)-14*spot(0,280,35,9)
  c=[v+light for v in [243,187,145]]
  def wash(col,t):
   for k,v in enumerate(col):c[k]+=t*(v-c[k])
  wash([250,130,102],.19*spot(50,184,20,10))
  p=np.int32(e['eye']);xx=np.arange(p[:,0].min(),p[:,0].max()+1)
  band=np.zeros((300,310),np.uint8);cv.fillConvexPoly(band,cv.convexHull(p),1)
  for key,j in [('top',0),('bot',-1)]:
   e[key]=smooth(np.array([np.where(band[:,i])[0][j] for i in xx],float),2.9).round(3).tolist()
  # A implantação da sobrancelha segue o olho, com interpolação sob a franja.
  q=a-abs(e['iris'][0]-156)
  brow=136-.12*q+.011*q*q
  wash([158,77,44],.57*spot(30,148,13,5))
  wash([76,36,19],front*cap((30-abs(q))/5)*cap(3.8-.07*q-abs(y-brow)))
  wash([251,214,182],spot(60,180,1.4,1.1))
  if side<0:
   ramp=cap((y-181)/24)*cap((218-y)/10)
   wash([171,84,53],.81*front*cap((a-2)*.95)*cap(12*ramp-a))
   wash([133,63,37],.72*spot(2,204,1,12))
  else:
   wash([104,47,23],spot(6,213,2.4,1.15))
   wash([255,232,193],spot(1,202,1.15,9))
  line=np.array(d['line'])
  mid=np.median(line[:,1])
  dy=y-mid
  h=np.where(dy<0,5.2+1.6*g((a-6)/4),8.5)
  wash([220,103,80],.77*front*cap((h*cap(1-(a/23)**2)-abs(dy)+1.7)/3.3)*cap((23-a)/3))
  wash([255,220,177],.88*spot(5,244,3,1))
  wash([89,36,23],.95*front*cap((24-a)/3)*g((dy-1.15*g(a/3)+.5*g((a-6)/4))/1.1))
  wash([94,36,21],.96*spot(22,237,1.65,1.55))
  brush(x+356,y,z,c,.51)
  # Hélix, conque et puce d'oreille.
  sy=np.arange(150,213,.39)[:,None]
  t=np.linspace(0,1,90)
  f=curve([150,156,177,193,205,213],[1,10,19,14,9,.5])(sy)
  ex=curve([150,174,198,213],[88,78,74,82])(sy)+f*(.9*g((t-.67)/.43)-.24*g((t-.32)/.15))
  ez=3-28*t+3*g((t-.16)/.09)-6*g((t-.43)/.2)
  lum=-79*g((t-.32)/.13)*g((sy-180)/18)-41*g((t-.67)/.05)+11*g((t-.8)/.07)
  brush(512+side*ex,sy,ez,[v+lum for v in [239,177,128]],.53)
