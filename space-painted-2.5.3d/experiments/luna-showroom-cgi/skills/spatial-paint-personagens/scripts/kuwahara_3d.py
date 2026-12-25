#!/usr/bin/env python3
"""Tangent-sector variance-weighted pigment filtering of ONE mesh/material.
Input npz v[N,3], f[F,3], c[N,3]; --radius in same units as v. Output same arrays.
No geometry modification; do not combine separate materials or erase identity."""
import argparse,numpy as np
from scipy.spatial import cKDTree
def oil(v,f,c,radius,k=28,strength=.65):
    n=np.zeros_like(v,float);a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for j in range(3):np.add.at(n,f[:,j],a)
    n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-10)
    tree=cKDTree(v);out=c.copy().astype(float);k=min(k,len(v))
    for i in range(0,len(v),2048):
        j=min(len(v),i+2048);d,ix=tree.query(v[i:j],k=k);q=v[ix]-v[i:j,None];nn=n[i:j]
        t=np.cross(nn,[0,1,0]);bad=np.linalg.norm(t,axis=1)<.2;t[bad]=np.cross(nn[bad],[1,0,0]);t/=np.maximum(np.linalg.norm(t,axis=1)[:,None],1e-10);t2=np.cross(nn,t)
        a=np.arctan2(np.sum(q*t2[:,None],2),np.sum(q*t[:,None],2));w=np.exp(-(d/radius)**2)*np.clip((np.sum(n[ix]*nn[:,None],2)-.55)/.4,0,1)
        num=np.zeros((j-i,3));den=np.zeros(j-i);cc=c[ix].astype(float)
        for sector in range(4):
            ww=w*np.clip((np.cos(a-(sector+.5)*np.pi/2)+.18)/1.18,0,1)**2;ww[:,0]=.7;sw=ww.sum(1);mu=(cc*ww[:,:,None]).sum(1)/sw[:,None]
            var=((cc-mu[:,None])**2*ww[:,:,None]).sum((1,2))/sw;wt=1/(1+var/90)**2
            num+=mu*wt[:,None];den+=wt
        out[i:j]=(1-strength)*c[i:j]+strength*num/den[:,None]
    return np.uint8(np.clip(np.rint(out),0,255))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('output');p.add_argument('--radius',type=float,required=True);p.add_argument('--strength',type=float,default=.65);a=p.parse_args();d=np.load(a.input);v,f,c=d['v'],d['f'],d['c'];assert len(v)>3 and a.radius>0
 np.savez_compressed(a.output,v=v,f=f,c=oil(v,f,c,a.radius,strength=a.strength))
