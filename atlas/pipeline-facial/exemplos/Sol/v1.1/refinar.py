import numpy as np
from collections import defaultdict
from scipy.interpolate import PchipInterpolator
def loop(p,f,m,limite=738):
 edges=defaultdict(list); nb=[set() for v in p]
 for a,b,c in f:
  for i,j,k in [(a,b,c),(b,c,a),(c,a,b)]:
   edges[tuple(sorted((i,j)))].append(k); nb[i].add(j);nb[j].add(i)
 new=[];id={}
 for i,adj in enumerate(nb):
  n=len(adj);w=.625-(.375+.25*np.cos(2*np.pi/n))**2
  if p[i,1]>limite:w=0
  new.append(p[i]*(1-w)+w*p[list(adj)].mean(0))
 for e,(k,l) in edges.items():
  i,j=e;id[e]=len(new)
  new.append(.375*(p[i]+p[j])+.125*(p[k]+p[l]) if min(p[i,1],p[j,1])<limite else .5*(p[i]+p[j]))
 out=[]
 for a,b,c in f:
  d,e,h=[id[tuple(sorted(t))] for t in [(a,b),(b,c),(c,a)]]
  out.extend([[a,d,h],[b,e,d],[c,h,e],[d,e,h]])
 return np.array(new),out,np.repeat(m,4).tolist()
def smooth(t):
 u=np.clip(t,0,1);return u*u*(3-2*u)
