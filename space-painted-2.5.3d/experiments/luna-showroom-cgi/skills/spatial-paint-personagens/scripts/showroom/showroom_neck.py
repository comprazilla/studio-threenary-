"""Reconstruct a neck from measured front/profile sections, keeping jaw and neck
distinct. Smooth curvature of the projected profile before repainting the neck."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix

def sm(a):a=np.clip(a,0,1);return a*a*(3-2*a)
def reshape_neck(v,f):
    v=v.copy()
    # Side reference: under the jaw, the top of neck has real forward volume.
    # The captured neck is too far back at y400-422, causing an apparent hook
    # when a lower correction is applied. Recover the entire transition.
    yy=np.array([389,395,400,405,410,415,420,425,430,440,450,460,470,480,490,500,512,525])
    front=np.array([8,10,13.5,17.5,22,25.5,28,29,29,27,24.5,23,25,28,36,46,57,67])
    # Above y425 the neck and lower jaw intersect a scanline as distinct
    # surfaces. Select only the NECK section with this separating contour.
    cut=np.array([13,15,16,19,22,25,32,49,52,52,52,52,52,55,64,76,92,110])
    rear=np.array([-52,-52,-53,-54,-54,-56,-57,-58,-60,-64,-70,-75,-80,-86,-90,-94,-98,-102])
    e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0)
    a,b=v[e[:,0]],v[e[:,1]];rows=np.arange(389.,526.,1.5);cf=[];cb=[]
    ctab=PchipInterpolator(yy,cut)
    for r in rows:
        m=(a[:,1]-r)*(b[:,1]-r)<0;u=a[m]+((r-a[m,1])/(b[m,1]-a[m,1]))[:,None]*(b[m]-a[m])
        q=u[(abs(u[:,0])<70)&(u[:,2]<ctab(min(r,525)))]
        if len(q):cf.append(np.max(q[:,2]));cb.append(np.min(q[:,2]))
        else:cf.append(np.interp(r,yy,front));cb.append(np.interp(r,yy,rear))
    cf=gaussian_filter1d(cf,2.0);cb=gaussian_filter1d(cb,1.6)
    x,y,z=v.T.copy();curr=np.interp(y,rows,cf);curBack=np.interp(y,rows,cb)
    target=PchipInterpolator(yy,front)(np.clip(y,389,525))
    thresh=ctab(np.clip(y,389,525))
    # Shift front-facing part with an exact sagittal section fit; keep rear
    # contour nearly unchanged and leave the chin/lips entirely outside it.
    t=sm((z-curBack)/np.maximum(curr-curBack,10))
    m=sm((y-389)/11)*sm((526-y)/29)*sm((thresh+1-z)/5)*np.exp(-(x/72)**6)
    v[:,2]+=(target-curr)*t*m
    # slight natural nape and sternocleidomastoid broadening; no added ridge.
    x,y,z=v.T.copy()
    # Tangential local smoothing of actual surface; do not smooth the face.
    e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);i,j=e.T
    w=1/np.maximum(.6,np.linalg.norm(v[i]-v[j],axis=1));A=coo_matrix((np.r_[w,w],(np.r_[i,j],np.r_[j,i])),shape=(len(v),len(v))).tocsr();den=np.maximum(np.asarray(A.sum(1)).ravel(),1e-8)
    m=sm((y-397)/14)*sm((503-y)/24)*np.exp(-(x/65)**4)*sm((ctab(np.clip(y,389,525))+2-z)/7)
    for _ in range(28):v+=.40*m[:,None]*(A@v/den[:,None]-v)
    return v

def repaint_neck(v,n,albedo):
    """No baked dark triangular throat shadow. Use actual cheek & shoulder
    albedo, same palette over neck and nape, lighting computed after rig."""
    x,y,z=v.T
    cheek=(y>335)&(y<370)&(abs(x)>21)&(abs(x)<60)&(n[:,2]>.54)
    shoulder=(y>477)&(y<525)&(abs(x)>75)&(abs(x)<112)&(n[:,2]>.4)
    ca=np.median(albedo[cheek],axis=0) if cheek.any() else np.array([249,202,180])
    cb=np.median(albedo[shoulder],axis=0) if shoulder.any() else ca
    # keep warmth but don't reproduce shadow as a burnt patch.
    base=.67*ca+.33*cb
    if base[0]<242:base+=np.array([242-base[0],.65*(242-base[0]),.5*(242-base[0])])
    base=np.clip(base,0,255)
    # broad transitions above jaw, behind head, chest; exclude lips and ears
    q=sm((y-389)/25)*sm((534-y)/55)*np.exp(-(x/100)**4)*(1-sm((z-39)/27))
    q=np.maximum(q,.98*sm((y-409)/15)*sm((496-y)/20)*np.exp(-(x/80)**4)*(1-sm((z-47)/21)))
    target=np.broadcast_to(base,albedo.shape).copy()
    target+=np.exp(-((y-477)/28)**2)[:,None]*np.array([0,.6,1.1])
    albedo=albedo*(1-q[:,None]) + target*q[:,None]
    return albedo,base.tolist()
