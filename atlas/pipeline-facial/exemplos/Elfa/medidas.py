import numpy as np,json
d=json.load(open('forma.json'))
v=np.array(d['v']);f=np.array(d['f']);m=np.array(d['m'])
def region(mat):
 a=v[np.unique(f[m==mat])]
 return a[a[:,0]>0]
eye=region(1);face=region(0)
for name,target,val in [('Largura com orelhas',838,np.ptp(v[:,0])),('Largura do crânio',368,face[:,0].max()*2),('Largura do olho',86,np.ptp(eye[:,0])),('Altura do olho',44,np.ptp(eye[:,1])),('Coroa ao queixo',523,np.ptp(v[np.unique(f[m==0]),1]))]:
 print(f'{name} · guia {target} · malha {val:.1f}')
