#!/usr/bin/env python3
"""Filtro Kuwahara em pigmento 3D por peça, não pós-processamento.
NPZ de entrada: vertices float Nx3, faces Mx3, rgb Nx3 em sRGB 0..255.
NPZ de saída mantém as demais chaves e geometria idênticas e grava rgb filtrado.
Separar materiais/ilhas no input; calibrar paleta antes. Não usar esta operação
em cílios, íris, dentes, detalhes contrastantes sem máscara/strength adequado.
"""
import argparse
import numpy as np
from scipy.spatial import cKDTree
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def normals(p,f):
 n=np.zeros(p.shape,float)
 fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for k in range(3):np.add.at(n,f[:,k],fn)
 return n/np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
def oil(p,f,c,k=36,strength=.5,batch=8192,normal_min=.60,protect=None):
 # Batch to keep memory bounded for dense surfaces. No cross-material mixing.
 p=np.asarray(p,float);f=np.asarray(f,int);c=np.asarray(c,float)
 if len(p)<3 or p.shape!=(len(p),3) or c.shape!=p.shape or f.ndim!=2 or f.shape[1]!=3:raise ValueError('Dimensões esperadas Nx3/Mx3/Nx3')
 if not np.isfinite(p).all() or not np.isfinite(c).all() or len(f)==0 or f.min()<0 or f.max()>=len(p):raise ValueError('Input inválido ou vazio')
 if not 0<=strength<=1 or not 0<=normal_min<.95 or k<4 or batch<1:raise ValueError('Parâmetros fora do intervalo')
 tree=cKDTree(p);n=normals(p,f);guide=np.zeros_like(n);guide[:,1]=1;guide[np.abs(n[:,1])>.88]=[1,0,0]
 t=np.cross(n,guide);t/=np.maximum(1.e-8,np.linalg.norm(t,axis=1,keepdims=True));b=np.cross(n,t)
 out=np.zeros_like(c)
 k=min(k,len(p))
 for start in range(0,len(p),batch):
  end=min(len(p),start+batch);sl=slice(start,end)
  dist,ii=tree.query(p[sl],k=k,workers=-1)
  d=p[ii]-p[sl,None,:];u=(d*t[sl,None,:]).sum(2);v=(d*b[sl,None,:]).sum(2)
  same=np.maximum(0,np.sum(n[ii]*n[sl,None,:],2));rad=np.maximum(dist[:,[-1]],1e-8)
  weight=np.exp(-2*(dist/rad)**2)*smooth((same-normal_min)/(1-normal_min))
  mus=[];vars=[]
  for su,sv in [(1,1),(-1,1),(-1,-1),(1,-1)]:
   a=np.maximum(1e-8,dist[:,[-1]]*.33);w=weight*smooth(.5+su*u/a)*smooth(.5+sv*v/a);w[:,0]+=.28
   z=w.sum(1,keepdims=True);mu=(c[ii]*w[:,:,None]).sum(1)/np.maximum(z,1e-8)
   var=((c[ii]-mu[:,None,:])**2*w[:,:,None]).sum((1,2))/np.maximum(z[:,0],1e-8)
   mus.append(mu);vars.append(var)
  mus=np.stack(mus,1);var=np.stack(vars,1);score=(var+36)**-1.8;cc=(mus*score[:,:,None]).sum(1)/score.sum(1,keepdims=True)
  fac=strength if protect is None else strength*(1-np.clip(np.asarray(protect)[sl,None],0,1))
  out[sl]=c[sl]*(1-fac)+cc*fac
 return np.rint(np.clip(out,0,255)).astype(np.uint8)
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('input');ap.add_argument('output');ap.add_argument('--neighbors',type=int,default=36);ap.add_argument('--strength',type=float,default=.5);ap.add_argument('--batch',type=int,default=8192);ap.add_argument('--normal-min',type=float,default=.60);args=ap.parse_args()
 d=dict(np.load(args.input,allow_pickle=False));old=d['rgb']
 d['rgb']=oil(d['vertices'],d['faces'],old,args.neighbors,args.strength,args.batch,args.normal_min,d.get('protect'))
 np.savez_compressed(args.output,**d)
 print(f'Pigmentos: {len(old)}; mudança média absoluta RGB: {np.mean(np.abs(d["rgb"].astype(float)-old)):.3f}; geometria não modificada.')
if __name__=='__main__':main()
