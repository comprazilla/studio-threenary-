"""Local athletic mannequin refinement, in source-pixel coordinates.
No full-head rescaling; curves fit the existing measured identity.
Clothing is generated AFTER this, not used as anatomical surface."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix

def sm(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def g(x,w):return np.exp(-(x/w)**2)
def refine(v,f,p,G):
    v=v.copy();x,y,z=v.T.copy();sg=np.where(x<0,-1.,1.);ax=abs(x)
    _,nearest=cKDTree(p).query(v,k=1,workers=2);reg=G[nearest]
    arm=np.char.startswith(reg,'arm');hand=np.char.startswith(reg,'hand');finger=np.char.startswith(reg,'finger')
    # Upper arm and forearm: radial contour varies around elbow and muscle bellies.
    # Work in the local frontal and sagittal axes, leave arm lengths/joints intact.
    Y=np.array([475,490,515,550,600,650,700,750,800,850,900,950,975,990])
    cx=np.array([119,128,140,149,155,161,172,201,217,238,263,286,302,312])
    cz=np.array([-50,-51,-54,-60,-71,-82,-94,-109,-120,-131,-145,-157,-160,-166])
    cx=np.interp(y,Y,cx)*sg;cz=np.interp(y,Y,cz)
    fw=PchipInterpolator([475,530,600,665,718,751,781,815,850,900,950,977,1003],[1,.98,1.02,1.015,.97,.89,.965,1.035,1.015,.96,.91,.88,1],extrapolate=False)(y)
    fd=PchipInterpolator([475,530,600,665,718,751,781,815,850,900,950,977,1003],[1,.98,1.055,1.01,.93,.86,1.00,1.10,1.055,.96,.86,.82,1],extrapolate=False)(y)
    a=arm*sm((y-493)/55)*sm((1005-y)/20)
    v[:,0]+=(x-cx)*(np.nan_to_num(fw,nan=1)-1)*a
    v[:,2]+=(z-cz)*(np.nan_to_num(fd,nan=1)-1)*a
    # Actual softer muscle separation and elbow landmarks instead of a tube:
    elbow=g(y-748,20)*arm;upper=g(y-620,66)*arm
    v[:,2]+=2.4*upper*sm((z-cz)/22)-1.7*elbow*sm((z-cz)/14)
    # Palm and wrist: shallow thenar/hypothenar, thinner central palm; preserve digit lengths.
    palmCz=np.interp(y,[975,1000,1030,1054,1071],[-165,-174,-181,-186,-191])
    palmCx=sg*np.interp(y,[975,1000,1030,1054,1071],[312,331,346,347,346])
    a=hand*sm((y-975)/20)*sm((1090-y)/32)
    v[:,2]-=(z-palmCz)*.37*a
    v[:,0]-=(x-palmCx)*.10*a
    rel=(x-palmCx)*sg
    palmar=sm((z-palmCz)/13)*a
    v[:,2]+=palmar*(2.8*g(rel-19,12)*g(y-1025,20)+2.1*g(rel+17,10)*g(y-1043,22)-1.7*g(rel,10)*g(y-1044,17))
    # preserve separation and improve taper; local axis in each digit from observed seeds.
    for name in np.unique(reg[finger]):
        ids=np.flatnonzero(reg==name);q=p[G==name]
        if len(ids)==0:continue
        _,_,U=np.linalg.svd(q-q.mean(0),full_matrices=False)
        q0=q.mean(0);d=v[ids]-q0;along=d@U[0];rad=d-along[:,None]*U[0]
        strength=sm((abs(along)-5)/13)*.05+.075
        v[ids]-=rad*strength[:,None]
    # underlying athletic thorax and pelvis, remove garment-created flat planes.
    torso=(~arm)&(~hand)&(~finger)&(y>483)&(y<1112)
    # breast shape is two modest anatomical convexities, with a soft sternum.
    chest=torso*sm((y-502)/44)*sm((705-y)/40)*sm((z-4)/60)
    lobe=g(ax-63,44)*g(y-612,69)
    stern=g(x,19)*g(y-605,64)
    v[:,2]+=chest*(13*lobe-21.0*stern)
    # remove cloth hem and waistband imprints with smooth radius adjustment,
    # keeping hips/thighs continuous and preserving the measured waist.
    hip=torso*g(y-899,86)*sm((ax-75)/82)
    v[:,0]-=sg*hip*5.4
    v[:,2]-=torso*g(y-850,38)*sm((z-28)/58)*3.1
    v[:,2]+=torso*g(y-967,80)*sm((-z-10)/65)*(-3.8)
    # Remove the abrupt cross-section where the captured shorts end and the two
    # thighs begin. Smooth the facing depth across 80 source pixels, never the
    # horizontal silhouette or leg gap, using one side of the real surface.
    for side in [-1,1]:
        ids=np.flatnonzero((y>965)&(y<1080)&(ax<198)&(side*z>35)&~arm&~hand&~finger)
        pool=np.flatnonzero((y>935)&(y<1120)&(ax<208)&(side*z>35)&~arm&~hand&~finger)
        if not len(ids):continue
        Qp=np.c_[x[pool]/12,y[pool]/32]
        dd,ix=cKDTree(Qp).query(np.c_[x[ids]/12,y[ids]/32],k=72,workers=2)
        ww=np.exp(-.75*dd**2)
        # local side-oriented linear fit preserves underlying slope instead of flattening.
        xx=(x[pool[ix]]-x[ids,None])/12;yy=(y[pool[ix]]-y[ids,None])/32
        A=np.stack([np.ones_like(xx),xx,yy],axis=2)
        rhs=np.einsum('nki,nk,nk->ni',A,ww,v[pool[ix],2])
        L=np.einsum('nki,nk,nkj->nij',A,ww,A)+np.eye(3)[None]*.03
        fit=np.linalg.solve(L,rhs[:,:,None])[:,0,0]
        weight=.88*g(y[ids]-1019,62)*sm((200-ax[ids])/22)*sm((abs(z[ids])-35)/24)
        v[ids,2]+=(fit-v[ids,2])*weight
    # Explicitly replace the short-induced transverse kink by a smooth
    # interpolation of surface depth on each side. No cloth boundary assigned.
    for side in [-1,1]:
        for ymid in [1001,1050]:
            ids=np.flatnonzero((abs(y-ymid)<27)&(ax<194)&(side*z>31)&~arm&~hand&~finger)
            low=np.flatnonzero((abs(y-(ymid-34))<9)&(ax<209)&(side*z>31)&~arm&~hand&~finger)
            hi=np.flatnonzero((abs(y-(ymid+34))<9)&(ax<209)&(side*z>31)&~arm&~hand&~finger)
            if len(low)<10 or len(hi)<10 or len(ids)<10:continue
            dl,il=cKDTree(x[low,None]).query(x[ids,None],k=12);dh,ih=cKDTree(x[hi,None]).query(x[ids,None],k=12)
            wl=np.exp(-(dl/7.5)**2);wh=np.exp(-(dh/7.5)**2)
            vl=(wl*v[low[il],2]).sum(1)/np.maximum(wl.sum(1),1e-8);vh=(wh*v[hi[ih],2]).sum(1)/np.maximum(wh.sum(1),1e-8)
            t=np.clip((y[ids]-ymid+34)/68,0,1);q=vl*(1-t)+vh*t
            w=.89*g(y[ids]-ymid,21)*sm((197-ax[ids])/18)*sm((abs(z[ids])-31)/22)*sm((ax[ids]-15)/32)
            w*=sm((wl.sum(1)-.5)/2)*sm((wh.sum(1)-.5)/2)
            v[ids,2]+=(q-v[ids,2])*w
    # ankle cross section: smoothly regress radial contour across the local stitched joint.
    for side in [-1,1]:
        ids=np.flatnonzero((side*x>0)&(y>1801)&(y<1865)&(z<15))
        pool=np.flatnonzero((side*x>0)&(y>1780)&(y<1880)&(z<20))
        cx=side*150.6;cz=-41.5
        ang=np.arctan2(z-cz,x-cx);rad=np.hypot(x-cx,z-cz)
        def feat(I):return np.c_[np.cos(ang[I])*5,np.sin(ang[I])*5,(y[I]-1827)/15]
        dd,ii=cKDTree(feat(pool)).query(feat(ids),k=50,workers=2)
        ww=np.exp(-dd**2*.85);mu=(ww*rad[pool[ii]]).sum(1)/np.maximum(ww.sum(1),1e-8)
        weight=.80*g(y[ids]-1832,24)*sm((15-z[ids])/12)
        r=rad[ids]+(mu-rad[ids])*weight
        v[ids,0]=cx+r*np.cos(ang[ids]);v[ids,2]=cz+r*np.sin(ang[ids])
    # depress the front edge of the throat smoothly along the actual profile.


    # knees, groin and pelvis are one manifold; fair hard joins without flattening
    # nose, eyes, digits or other already accepted identity features.
    E=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);i,j=E.T;w=1/np.maximum(.8,np.linalg.norm(v[i]-v[j],axis=1))
    Q=coo_matrix((np.r_[w,w],(np.r_[i,j],np.r_[j,i])),shape=(len(v),len(v))).tocsr();den=np.maximum(np.asarray(Q.sum(1)).ravel(),1e-7)
    mask=np.maximum.reduce([.78*g(y-468,29)*g(x,65),.55*arm*g(y-750,37),.44*arm*g(y-970,31),.56*hand*g(y-1030,35),.76*torso*g(y-1048,49)*g(x,83),.48*torso*g(y-855,33),.36*torso*g(y-700,25),.85*g(y-1835,26)])
    old=v.copy()
    for _ in range(22):v+=.38*mask[:,None]*(Q@v/den[:,None]-v)
    dis=v-old;mag=np.linalg.norm(dis,axis=1);v=old+dis*np.minimum(1,5.5/np.maximum(mag,1e-7))[:,None]
    return v
