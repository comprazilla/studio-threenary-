"""Trajetórias longitudinais e planos de luz para a folha frontal."""
import numpy as np
from scipy.interpolate import PchipInterpolator as path
from scipy.ndimage import gaussian_filter1d
def sat(x):return np.clip(x,0,1)
def g(x):return np.exp(-x*x)
def ramp(x):return sat(x)**2*(3-2*sat(x))
def columns(table,y):
 a=np.asarray(table)
 return path(a[:,0],a[:,1:],axis=0)(y).T[:,:,None]
def pigment(base,light):return [v+light for v in base]
def tint(c,color,f):
 for i,v in enumerate(color):c[i]+=f*(v-c[i])
def skin(lum):return [241+lum,187+1.09*lum,146+lum]
def denim(a,y,front,shade,side):
 belt=715-.00155*a*a
 pocket=773-.0012*(a-65)**2
 fly=abs(a-13)
 fold=17*g((y-824+.30*a)/6)*front+25*g((y-888+.45*a)/5)*front
 shade=shade-12*g((y-belt-33)/6)-fold+7*g((y-832+.30*a)/7)
 shade=shade-16*g((a-156)/16)+8*g((a-88)/55)
 c=pigment([177,197,213],shade)
 seam=g((y-belt-30)/1.6)+g((y-belt-4)/1.7)+front*(g((y-pocket)/1.75)*sat((a-65)/12)+g(fly/1.5)*sat((846-y)/21))
 seam+=g((a-73-.17*(y-belt))/2)*sat((38-y+belt)/5)
 seam+=(1-front)*g((y-834+.3*abs(a-91))/2.3)*sat((51-abs(a-91))/5)
 tint(c,[53,67,79],.91*sat(seam))
 tint(c,[239,231,210],.73*g((y-belt-27)/1.6))
 tint(c,[86,84,75],sat(8-np.hypot(a,y-730))*front)
 tint(c,[222,205,177],sat(6.5-np.hypot(a,y-729))*front)
 return c

def gerar(d,brush,topcoat,shorts):
 # y, largura, esterno, clavícula/peito, linha axilar, escápula e coluna
 torso=[[200,32,16,12,-14,-50,-56],[235,40,31,28,-9,-47,-54],[270,39,42,39,-4,-37,-45],
 [300,40,41,36,-3,-40,-46],[319,67,39,33,-5,-43,-51],[334,125,44,36,-10,-47,-58],
 [342,148,45,37,-12,-48,-62],[362,166,49,45,-14,-61,-71],[389,161,55,51,-12,-65,-77],
 [420,129,65,69,-5,-63,-79],[459,124,83,102,-2,-62,-78],[493,129,97,117,2,-54,-74],
 [519,126,95,109,0,-52,-71],[549,111,81,81,-3,-50,-62],[583,99,70,65,1,-47,-51],
 [626,91,70,60,3,-35,-40],[672,106,75,63,0,-51,-55],[708,123,78,66,-5,-62,-66],
 [758,149,79,68,-12,-82,-84],[805,168,73,66,-17,-109,-97],[843,176,67,64,-18,-112,-97],
 [875,159,61,58,-17,-97,-89],[896,81,44,42,-12,-69,-66],[905,8,14,12,-9,-28,-32]]
 Y=np.arange(200,905,.93)
 w,f,p,l,k,b=columns(torso,Y)
 y=Y[:,None]
 u=np.linspace(0,8,435)
 a=w*path(range(9),[0,.27,.59,.88,1,.89,.58,.27,0])(u)
 front=ramp((4.5-u)/1.1)
 z=path(range(9),np.stack([f,.62*f+.38*p,p,.55*p+.45*l,l,.45*l+.55*k,k,.8*k+.2*b,b])[:,:,0],axis=0)(u).T
 flank=g((u-4)/.9)
 pec=g((a-64)/45)*g((y-492)/43)
 z+=front*(7*pec-3*g(a/10)*g((y-488)/44)-3*g(a/4)*g((y-675)/8))
 z+=(1-front)*(5*g(a/14)*g((y-817)/55)+4*g(a/8)*g((y-500)/100))
 for s in [-1,1]:
  light=4*s*ramp(a/58)-23*flank-9*(1-front)
  clav=y-346+.08*a-5*g(a/12)
  light+=front*(-26*g(clav/2.1)*g((a-50)/55)+9*g((clav-6)/5)-18*g((a-16+.44*(y-334))/3)*g((y-321)/27))
  light-=49*sat((301-.67*a-y)/4)*front+13*g((y-292)/48)
  light-=27*g((y-581+.0009*a*a)/9)
  light+=front*(-17*g((a-70-.21*(y-631))/8)*g((y-672)/24)-64*g(a/3)*g((y-673)/9)+12*g((a-5)/4)*g((y-674)/9))
  light-=14*g((y-708+.0015*a*a)/9)
  c=skin(light)
  if s>0:tint(c,[98,51,39],sat(2.2-np.hypot(a-95,y-679))*front)
  # Alças viram sobre as clavículas e acompanham o decote.
  cut=front*(427-.0022*a*a)+(1-front)*(416-.0016*a*a)
  cut+=.061*np.maximum(0,a-96)**2
  bottom=574+.00065*a*a
  strap=abs(a-(91+.12*(y-338)))-9
  gap=np.minimum(cut-y,strap)
  blouse=(gap<0)&(y<bottom)&(y>328)
  shade=-11*(1-front)-31*flank-40*ramp((y-509+8*g(a/30))/17)*g((y-535)/22)
  shade+=5*pec-18*g((y-556+.13*a)/3)*g((a-63)/46)+8*g((y-548+.13*a)/4)
  top=pigment([244,242,241],shade)
  tint(top,[109,92,87],.65*sat(g((gap+2)/1.5)+g((gap+6)/1.3)+g((y-bottom+3)/1.5)))
  belt=715-.00155*a*a
  jeans=y>belt
  blue=denim(a,y,front,-24*flank-8*(1-front)-23*g(a/17)*ramp((y-816)/56),s)
  # As peças ficam sobre uma base de prova contínua de malha grafite.
  covered=(y>cut+4)&(y<bottom-6)|(y>belt+4)
  fill=pigment([69,76,90],light*.65)
  for j in range(3):c[j]=np.where(covered,fill[j],c[j])
  brush(512+s*a,y,z,c,1.22)
  for mask,ink,put in [(blouse,top,topcoat),(jeans,blue,shorts)]:
   drop=2.2+1.4*g((y-bottom+4)/4) if put is topcoat else 2.8+g((y-belt-28)/3)
   put((512+s*(a+drop*(a/w)**2))[mask],np.broadcast_to(y,a.shape)[mask],
       (z+drop*(z+7)/72)[mask],[v[mask] for v in ink],1.22)
 # Braços e pernas. As bordas visíveis da captura guiam deltoide, joelho e panturrilha.
 for leg in [False,True]:
  if leg:
   outline=[[765,369,477],[798,349,500],[842,335,513],[879,328,514],[898,326,509],[923,326,501]]+d['legs']+[[1603,326,380]]
   depths=[[765,37,-9,-69],[823,54,-13,-95],[880,63,-12,-104],[938,69,-9,-91],[1020,72,-7,-79],[1110,65,1,-53],[1180,62,6,-32],[1217,59,7,-34],[1260,48,2,-44],[1320,39,-10,-64],[1390,26,-15,-70],[1440,24,-17,-62],[1540,20,-11,-45],[1603,24,-5,-35]]
  else:
   outline=[[337,391,400],[343,364,412],[357,345,422],[384,333,418],[415,327,405],[456,328,391],[498,323,384],[537,318,378],[566,315,374]]+d['arms']+[[874,245,294]]
   depths=[[337,-3,-7,-14],[350,12,-6,-34],[378,34,-7,-51],[407,38,-9,-57],[453,27,-12,-53],[487,31,-8,-50],[550,26,-11,-49],[610,18,-12,-43],[651,29,-6,-40],[697,42,4,-34],[750,33,6,-24],[809,29,7,-18],[874,26,6,-14]]
  Y=np.arange(outline[0][0],outline[-1][0],.93)
  y=Y[:,None]
  L,R=columns(outline,Y)
  L,R=[gaussian_filter1d(v,3,axis=0) for v in [L,R]]
  f,l,b=columns(depths,Y)
  # Courbes en travers des plans intérieur, avant, extérieur et arrière.
  u=np.linspace(0,8,465 if leg else 261)
  q=path(range(9),[0,.125,.54,.89,1,.86,.47,.095,0])(u)
  x=R+(L-R)*q
  a=512-x
  front=ramp(u/.95)*ramp((4-u)/.95)
  z=path(range(9),np.stack([l,.67*f+.33*l,f,.64*f+.36*l,l,.7*b+.3*l,b,.6*b+.4*l,l])[:,:,0],axis=0)(u).T
  side=g((u-4)/.75)+g(u/.8)+g((u-8)/.8)
  light=5*g((q-.7)/.25)*front-18*side-9*(1-front)
  light=light+0*y
  if leg:
   knee=g((y-1220)/56)
   z+=front*(6*g((q-.47)/.26)*knee+3*g((q-.45)/.12)*g((y-1340)/109))
   light+=front*(-23*g((q-.2+.003*(y-1212))/.067)*knee-19*g((q-.81)/.06)*knee+12*g((q-.58)/.17)*knee)
   light-=17*g((y-1242+20*q)/8)*(1-front)
   light-=18*g((q-.04)/.19)*g((y-979)/166)+17*g((y-922+.18*a)/16)
   c=skin(light)
   hem=935-.20*a-.00032*a*a+2*np.sin(.27*a)+1.2*np.sin(.8*a)
   blue=denim(a,y,front,light-19*g((y-867+.23*a)/5),q)
   tint(blue,[237,234,222],ramp((y-hem+17)/10)*(.88+.12*np.sin(1.7*a)))
   mask=y<hem
   c=[np.where(y<hem-5,v,o) for v,o in zip(pigment([68,74,88],light*.7),c)]
   ex=(q-.5)*6.4*ramp((y-805)/65)
   dz=(z+10)*.046
   for sign in [-1,1]:
    shorts((512+sign*(a+ex))[mask],np.broadcast_to(y,a.shape)[mask],(z+dz)[mask],[v[mask] for v in blue],1.15)
  else:
   z+=front*(3*g((q-.58)/.27)*g((y-505)/40)-3*g((q-.5)/.3)*g((y-610)/15))
   light-=25*g((q-.2)/.13)*g((y-470)/80)+23*g((q-.54+.006*(y-619))/.05)*g((y-619)/18)
   light-=22*g((y-634+.75*(a-190))/13)*g((q-.17)/.23)
   c=skin(light)
  for s in [-1,1]:brush(512+s*a,y,z,c,1.15)
