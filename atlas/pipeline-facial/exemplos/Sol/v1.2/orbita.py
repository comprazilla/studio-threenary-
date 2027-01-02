"""Amostre a pele ao redor da órbita, exceto a linha de contato da pálpebra."""
import json
import numpy as np
d=json.load(open('forma.json')); f=np.array(d['f']); v=np.array(d['v'])
c,y,z,r,h,l,k=d['globo']
arestas=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1)
e,nc=np.unique(arestas,axis=0,return_counts=True)
b=np.unique(e[nc==1])
f=f[(np.abs(v[f,0]).min(1)>10)&(v[f,2].min(1)>85)&(abs(v[f,1].mean(1)-y)<54)&~np.isin(f,b).any(1)]
amostras=np.array([[i,j,8-i-j] for i in range(9) for j in range(9-i)])/8
for a in np.linspace(0,1,9):
 q=v+a*(np.array(d['morfes']['blink_L'])+np.array(d['morfes']['blink_R']))
 p=np.einsum('ijk,mj->imk',q[f],amostras)
 x,Y,Z=p.transpose(2,0,1)
 x=abs(x)
 t=1-((x-c)/r)**2-((Y-y)/h)**2
 gap=np.where(t>0,z+k*(x-c)+l*np.sqrt(t.clip(0))-Z,-np.inf)
 print(f'Piscada {a:.3f} • folga mínima amostrada {-gap.max():.3f}')
 assert gap.max()<0,'Globo atravessando a pele fora da borda'
