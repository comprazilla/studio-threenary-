#!/usr/bin/env python3
"""Refines Eliana's existing hand topology *in place within each geometry buffer*.
No new mesh, no atlas, no influence on face, torso, clothes, shoes or rig.
Usage: python corrigir-maos.py INPUT.json OUTPUT.json
The coordinates below are calibrated to the original Eliana sheet in source pixels.
"""
import argparse, base64, gzip, json
from pathlib import Path
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags

def dec(s,d): return np.frombuffer(gzip.decompress(base64.b64decode(s)),d).copy()
def enc(a): return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6)).decode()
def sm(x):
    x=np.clip(x,0,1); return x*x*(3-2*x)
def gauss(v,w):return np.exp(-(v/w)**2)

# Match the established neutral digit paths. All edits are smooth radial
# deformations: the base remains connected and the nails share the same map.
DIGITS=[
('index',[(190,949,26),(189,977,29.3),(181,998,31.5),(167.5,1015,34)]),
('middle',[(191,949,10),(190,984,11.2),(180,1009,13.0),(165,1028,15.5)]),
('ring',[(191,948,-5),(191,980,-5.5),(182,1001,-4),(169,1019,-1)]),
('little',[(191,944,-20),(193,970,-21.8),(187,987,-21),(176,1003,-19)]),
('thumb',[(180,927,25),(169,944,35.8),(163,966,41),(165,986,46)])
]
def closest_segment(q, pts, orient):
    pts=np.array(pts,float);d=np.diff(pts,axis=0);L=np.linalg.norm(d,axis=1)
    tang=d/L[:,None];a=np.r_[0,np.cumsum(L)]
    rel=q[:,None,:]-pts[None,:-1,:]
    t=np.einsum('nki,ki->nk',rel,tang)
    t=np.clip(t,0,L[None,:])
    c=pts[None,:-1,:]+t[:,:,None]*tang
    dist=np.linalg.norm(q[:,None,:]-c,axis=2)
    k=dist.argmin(1);i=np.arange(len(q));u=t[i,k]/L[k]
    # Interpolate the local frames over a joint transition to prevent a seam
    # where adjacent phalanges would have independent closest-segment frames.
    direction=tang[k].copy()
    for j in [1,2]:
        joint=t[i,k]+a[k]-a[j]
        near=abs(joint)<5.0
        w=sm((joint[near]+5)/10)
        direction[near]=tang[j-1]*(1-w[:,None])+tang[j]*w[:,None]
    direction/=np.linalg.norm(direction,axis=1)[:,None]
    dorsal=np.asarray(orient,float)[None,:]-direction*np.sum(direction*orient,axis=1)[:,None]
    dorsal/=np.linalg.norm(dorsal,axis=1)[:,None]
    lateral=np.cross(direction,dorsal)
    ell=t[i,k]+a[k]
    return dist[i,k],c[i,k],ell,direction,dorsal,lateral,a

def shape(q0, nails=False):
    sign=np.sign(q0[:,0]);q=q0.copy();q[:,0]=abs(q[:,0]);r=q.copy();x,y,z=q.T
    # Wrist radial envelope: interpolated anatomical cross sections before and
    # beyond the old zipper, replacing only residual angular/longitudinal waviness.
    # y=882/909 lie in an observed continuous skin region before thumb roots.
    ky=np.array([855,866,879,893,909,922,934,946],float)
    cx=CubicSpline(ky,[182.3,183.6,185.7,188.1,189.3,189.0,189.1,190.2],bc_type='natural')
    cz=CubicSpline(ky,[-8,-6.8,-4.5,-2.0,1.0,4.1,5.1,5.6],bc_type='natural')
    rx=CubicSpline(ky,[19.7,19.0,18.7,19.3,20.0,19.0,17.1,15.0],bc_type='natural')
    rz=CubicSpline(ky,[22.9,22.7,22.5,24.5,25.0,26.4,28.0,28.1],bc_type='natural')
    active=(y>865)&(y<936)
    if not nails and np.any(active):
        yy=y[active];cxx=cx(yy);czz=cz(yy);dx=x[active]-cxx;dz=z[active]-czz
        norm=np.hypot(dx,dz);theta=np.arctan2(dz,dx)
        exponent=2+0.20*sm((yy-912)/15)
        target=(np.abs(np.cos(theta)/rx(yy))**exponent+np.abs(np.sin(theta)/rz(yy))**exponent)**(-1/exponent)
        # Full analytic surface across old seam (901-916), soft hand transitions
        # start and end with zero first derivative.
        w=sm((yy-865)/23)*sm((936-yy)/15)
        R=norm+(target-norm)*w
        r[active,0]=cxx+np.cos(theta)*R
        r[active,2]=czz+np.sin(theta)*R
    # Anatomical dorsal palm, tendons/metacarpals; modest thenar/hypothenar
    # and central hollow on palm. These are true geometry, no color outlines.
    if not nails:
        dorsal=sm((x-191)/12);palm=sm((186-x)/10)
        mask=sm((y-919)/13)*sm((971-y)/10)
        relief=np.zeros(len(q))
        for name,pts in DIGITS[:4]:
            root=np.asarray(pts[0]);phase=sm((y-929)/17)
            c_z=4+(root[2]-4)*phase
            tendon=gauss(z-c_z,3.2)*gauss(y-945,13)*.22
            knuckle=gauss(z-root[2],5.2)*gauss(y-(root[1]+5),8.0)*.57
            relief+=tendon+knuckle
        relief*=dorsal*mask
        # Palm pads: softer bulge under the metacarpal heads, distinct thenar
        # and hypothenar mounds and a central concavity.
        pad=(.8*gauss(y-949,11)*gauss(z+12,11)+
             .65*gauss(y-938,10)*gauss(z-15,10)-
             .8*gauss(y-942,11)*gauss(z-1,10))
        # shallow natural palm flexion crease across palm, no bisecting ridge
        crease=-.36*gauss(y-(948+.19*z),1.9)*gauss(z,17)
        r[:,0]+=relief-palm*mask*(pad+crease)
    # Classify active digit region by centre-line proximity. Inner radial
    # weights keep the thumb web and MCP attachment untouched.
    # Stable mirrored operation, independent of winding and mesh density.
    cand=[closest_segment(q,pts,[.62,0,.78] if name=='thumb' else [1.,0,0]) for name,pts in DIGITS]
    dist=np.stack([k[0] for k in cand],axis=1);chosen=dist.argmin(1)
    for j,(name,pts) in enumerate(DIGITS):
        sel=(chosen==j)&(y>936)
        if not np.any(sel):continue
        _,cen,ell,axis,normal,lat,ends=cand[j]
        ell=ell[sel];cen=cen[sel];axis=axis[sel];normal=normal[sel];lat=lat[sel]
        delta=q[sel]-cen
        dd=np.sum(delta*normal,axis=1);ll=np.sum(delta*lat,axis=1)
        # A three-dimensional section is broad at articulations, slimmer
        # between them and has a softly flattened nail-bed dorsum.
        proximal=sm((ell-10)/12) if name!='thumb' else sm((ell-9)/11)
        # Internal PIP and DIP broadening should be conspicuous in clay at high zoom,
        # but remain within the interdigital gap.
        pip=gauss(ell-ends[1],5.5)
        dip=gauss(ell-ends[2],4.7)
        mid1=gauss(ell-(ends[0]+ends[1])*.5,6.5)
        mid2=gauss(ell-(ends[1]+ends[2])*.5,5.2)
        late=gauss(ell-(ends[2]+(ends[3]-ends[2])*.72),5.8)
        actualtip=sm((ell-ends[2])/(ends[3]-ends[2]))
        dorsal=sm((dd+1)/5);volar=sm((-dd+1)/5)
        # Subtle but definite joint profile: bony dorsal knuckle, palmar pads,
        # slightly narrower shafts, then a flatter last phalanx & pad.
        nscale=1+.085*pip+.06*dip-.052*mid1-.052*mid2
        lscale=1+.046*pip+.04*dip-.045*mid1-.042*mid2
        displ_n=dd*(nscale-1)+dorsal*(.37*pip+.25*dip)-volar*(.4*late+.22*mid2)
        displ_l=ll*(lscale-1)
        # Flatten distal dorsal keratin bed; keep fingertip pulp rounded.
        displ_n-=dorsal*.37*actualtip*late
        # Flexor creases on the inner side, cut very shallowly into real mesh
        # at articulated joints (width > voxel resolution).
        groove=.27*gauss(ell-ends[1]+.6,1.65)+.20*gauss(ell-ends[2]+.5,1.55)
        displ_n+=volar*groove
        # Deep palm roots don't acquire knuckle bands; nails follow the same map.
        w=proximal*sm((12-dist[sel,j])/4)
        dd3=normal*(displ_n*w)[:,None]+lat*(displ_l*w)[:,None]
        r[sel]+=dd3
    r[:,0]*=sign
    return r

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('input');ap.add_argument('output');a=ap.parse_args()
    D=json.loads(Path(a.input).read_text());S,F=D['scale'],D['floor'];W=dec(D['armWeights'],np.uint8)
    for name in ['skin','nails']:
        m=next(x for x in D['meshes'] if x['name']==name)
        pw=dec(m['p'],np.float32).reshape(-1,3)
        xy=pw.astype(np.float64)/S;xy[:,1]=F-xy[:,1]
        select=(abs(xy[:,0])>145)&(xy[:,1]>865)&(xy[:,1]<1046)
        if name=='skin':
            assert len(W)==len(pw);select&=(W>200)
        local=xy[select]
        result=shape(local,name=='nails')
        pos=result.copy();pos[:,1]=F-pos[:,1];pos*=S
        out=pw.copy();out[select]=pos.astype(np.float32)
        # Preserve exact bytes outside our correction, and all rig/mesh indices.
        assert np.array_equal(out[~select],pw[~select])
        delta=np.linalg.norm((out[select]-pw[select])/S,axis=1)
        print(name,'vertices',len(pw),'changed',np.sum(delta>1e-3),'max displacement px',delta.max(),'rms',np.sqrt(np.mean(delta**2)))
        # validate oriented triangle geometry unchanged in unaffected areas and no
        # newly inverted or collapsed triangles in refined region.
        fi=dec(m['i'],np.uint32).reshape(-1,3);touch=np.any(select[fi],axis=1);ft=fi[touch]
        pa,pb=pw[ft],out[ft]
        na=np.cross(pa[:,1]-pa[:,0],pa[:,2]-pa[:,0]);nb=np.cross(pb[:,1]-pb[:,0],pb[:,2]-pb[:,0])
        den=np.linalg.norm(na,axis=1)*np.linalg.norm(nb,axis=1)
        valid=den>1e-16;dot=np.sum(na[valid]*nb[valid],axis=1)/den[valid]
        print(name,'affected faces',len(ft),'orientation <=0',sum(dot<=0),'min cosine',dot.min())
        m['p']=enc(out)
    D['meta']['handAnatomyRefine']='Local wrist envelope smoothing, metacarpal tendon and anatomical pad relief, differentiated phalangeal cross sections, smooth joint and distal nail-bed deformations. Original topology/weights/paint retained.'
    Path(a.output).write_text(json.dumps(D,separators=(',',':')))
if __name__=='__main__':main()
