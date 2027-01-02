import numpy as np,json
from pathlib import Path
for name in ['Caio','Rui']:
 p=Path(name)
 D=json.loads((p/'forma.json').read_text())
 f=np.array(D['f']);v=np.array(D['v'])
 t=v[f[np.array(D['m'])==0]]
 def section(y):
  a=t.reshape(-1,3);b=np.roll(t,1,axis=1).reshape(-1,3)
  r=(a[:,1]<y)!=(b[:,1]<y)
  a,b=a[r],b[r];return a+(b-a)*((y-a[:,1])/(b[:,1]-a[:,1]))[:,None]
 def width(y):return np.ptp(section(y)[:,0])
 def depth(y):return section(y)[:,2].max()
 j=json.loads((p/'ajuste.json').read_text())
 tip=max(range(412,451),key=depth)
 print(name,len(f),[round(float(x),2) for x in [width(360),width(515),width(560),depth(tip),tip,depth(tip)-depth(360),j['frente'][-1][0]]])
 print('Altura cranio',v[:,1].min())
