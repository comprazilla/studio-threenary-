#!/usr/bin/env python3
"""Conservative Eliana geometry-only patch; preserve all original triangle/weight/paint data."""
import argparse, base64, gzip, json
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

def get(s, fmt): return np.frombuffer(gzip.decompress(base64.b64decode(s)), fmt)
def put(v): return base64.b64encode(gzip.compress(np.asarray(v, '<f4').tobytes(), mtime=0)).decode()
def S(a,b,u):
    t=np.clip((u-a)/(b-a),0,1)
    return t*t*(3-2*t)
def G(u,m,r): return np.exp(-((u-m)/r)**2)

def patch(d):
    mesh=next(m for m in d['meshes'] if m['name']=='skin'); scale=d['scale']
    raw=get(mesh['p'],'<f4').reshape(-1,3)
    old=raw.astype('f8')/scale; old[:,1]=d['floor']-old[:,1]
    x,y,z=old.T; ax=abs(x)
    # Skull/crown unchanged; diffuse only across mesh adjacency, not across
    # the opposite side of the ear, through the mouth, or through the eyelid.
    band=S(222,242,y)*(1-S(391,422,y))
    carve_zone=(S(-64,-12,z)*S(30,70,ax)*(1-S(89,96,ax))*.73 + S(22,68,z)*.77)
    eye=S(17,23,ax)*(1-S(71,79,ax))*S(249,257,y)*(1-S(294,302,y))*S(54,70,z)
    brow=S(18,30,ax)*(1-S(67,74,ax))*S(230,235,y)*(1-S(247,250,y))*S(45,80,z)
    mouth=S(65,83,z)*(1-S(26,33,ax))*S(334,340,y)*(1-S(351,358,y))
    nose=(1-S(11,19,ax))*S(122,130,z)*S(300,307,y)*(1-S(324,328,y))
    mand=S(344,355,y)*(1-S(382,399,y))*S(31,73,z)*S(19,35,ax)
    nape=S(322,341,y)*(1-S(403,426,y))*(1-S(-17,3,z))*(1-S(50,63,ax))
    ear=S(81,92,ax)*S(256,266,y)*(1-S(319,329,y))*(1-S(16,25,z))*S(-38,-27,z)
    strength=np.maximum.reduce([np.minimum(1,carve_zone)*band*(1-.99*eye)*(1-.84*brow)*(1-.83*nose)*(1-.77*mouth),.92*mand,nape*.93,ear*.78])
    ids=np.flatnonzero((y>210)&(y<434)); remap=np.full(len(x),-1,np.int32);remap[ids]=np.arange(len(ids))
    tris=remap[get(mesh['i'],'<u4').reshape(-1,3)];tri=tris[(tris>=0).all(1)]
    E=np.concatenate((tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]));E=np.unique(np.sort(E,axis=1),axis=0);a,b=E.T
    P=old[ids];edge=np.linalg.norm(P[a]-P[b],axis=1); weights=1/np.maximum(edge,.55)
    W=coo_matrix((np.tile(weights,2),(np.r_[a,b],np.r_[b,a])),shape=(len(ids),len(ids))).tocsr()
    A=diags(1/np.maximum(np.asarray(W.sum(1)).ravel(),1e-12))@W
    cur=P.copy()
    for j in range(54):
        L=A@cur-cur
        cur+=.56*L
    delta=np.zeros_like(old);delta[ids]=(cur-P)*strength[ids,None]
    # Stop local diffusion from shifting the registered eyes, nostrils and lip width.
    align=S(55,77,z)
    delta[:,0]*=1-.85*align
    delta[:,1]*=1-.91*align
    # Concha and tapering lobe, aligned to reference ear center just behind X=970 in profile.
    outward=S(80,96,ax)*S(256,270,y)*(1-S(317,327,y))
    front_wall=S(-25,-15,z)*(1-S(3,14,z))
    bowl=outward*front_wall*G(y,291.5,10.7)*G(z,-7,9.1)
    lobe=outward*G(y,309,12.4)*G(z,-5,18)
    helix=outward*G(z,-19,3.8)*G(y,285.5,17)*(1-S(296,309,y))
    delta[:,0]+=np.sign(x)*(-2.7*bowl-3.15*lobe+.63*helix)
    delta[:,1]-=.95*lobe
    # Tip tightening without moving its apex or the calibrated facial landmarks.
    ala=S(97,115,z)*G(ax,12.5,6.0)*G(y,316.0,6.3)*(1-.68*nose)
    delta[:,2]-=1.18*ala
    limit=np.linalg.norm(delta,axis=1)
    delta*=np.minimum(1,4.8/np.maximum(limit,1e-9))[:,None]
    active=np.flatnonzero(np.linalg.norm(delta,axis=1)>.003)
    result=raw.copy();result[active]+=(delta[active]*[scale,-scale,scale]).astype('f4')
    mesh['p']=put(result)
    # The old viewer generates lips, brows and eyelid margins from this depth
    # chart. Advect only its relief; retain its XY and every pigment sample.
    chart=d['faceGrid'];depth=get(chart['z'],'<f4').reshape((chart['h'],chart['w'])).copy()
    iy,ix=np.indices(depth.shape); px=chart['x0']+ix*chart['dx']; py=chart['y0']+iy*chart['dy']
    sel=(z>43)&(y>224)&(y<380)&(ax<86)
    D,J=cKDTree(old[sel,:2]).query(np.column_stack((px.ravel(),py.ravel())),k=7)
    ww=np.exp(-(D/1.55)**2)/(D+.25)
    dr=(ww*delta[sel,2][J]).sum(1)/np.maximum(ww.sum(1),1e-9)
    dr*=1-S(3.0,5.0,D[:,0]); depth+=dr.reshape(depth.shape).astype('f4')
    chart['z']=put(depth)
    return {'verticesAlterados':len(active),'maxMm':round(float(np.linalg.norm(delta[active],axis=1).max()*scale*1000),3),'faixaYRef':list(map(float,[y[active].min(),y[active].max()]))}

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('entrada',type=Path);ap.add_argument('saida',type=Path);a=ap.parse_args()
    if a.entrada.resolve()==a.saida.resolve(): ap.error('use outro caminho para preservar a entrada')
    d=json.loads(a.entrada.read_bytes()); print(json.dumps(patch(d),ensure_ascii=False))
    a.saida.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')))
