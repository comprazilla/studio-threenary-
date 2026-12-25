"""Luna's own measured hand volumes. New skin geometry, no old hand reused.
Source pixel space x=frontX-580, y down, z=profileX-560. Uses actual reference
contour as measurement, separate inferred anatomical depths, thenar pads,
dorsal tendons, phalangeal axes and real nail plates; skin remains one manifold.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import (gaussian_filter, distance_transform_edt,
                           binary_closing, binary_fill_holes, label, map_coordinates)
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
import fast_simplification as fs
from PIL import Image

CUT=953.
def sm(t):
    t=np.clip(t,0,1); return t*t*(3-2*t)
def g(x,w): return np.exp(-(x/w)**2)
def clip_local(v,f,cut,sg,keep_body=True):
    # clip at y plane, restricted to the isolated hand/forearm connected
    # component. Torso and legs untouched.
    out=list(v.copy());edge={};tris=[]
    if keep_body:inside=~((sg*v[:,0]>220)&(v[:,1]>cut)&(v[:,1]<1180))
    else:inside=v[:,1]>cut
    def cross(a,b):
        k=tuple(sorted((int(a),int(b))))
        if k not in edge:
            a0,b0=v[a],v[b]
            assert min(a0[1],b0[1])<=cut<=max(a0[1],b0[1]),(a0,b0,cut)
            p=a0+(cut-a0[1])/(b0[1]-a0[1])*(b0-a0);p[1]=cut;edge[k]=len(out);out.append(p)
        return edge[k]
    for t in f:
        yes=inside[t]
        if yes.all():tris.append(t);continue
        if not yes.any():continue
        q=[]
        for a,b in zip(t,np.roll(t,-1)):
            if inside[a]:q.append(int(a))
            if inside[a]!=inside[b]:q.append(cross(a,b))
        for j in range(1,len(q)-1):tris.append([q[0],q[j],q[j+1]])
    a=np.asarray(out);f=np.asarray(tris,np.int64);used=np.unique(f);m=np.full(len(a),-1);m[used]=np.arange(len(used))
    return a[used],m[f]
def boundary(v,f):
    ed=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1);e,n=np.unique(ed,axis=0,return_counts=True);return e[n==1]
def order(v,ids,center):
    a=np.arctan2(v[ids,2]-center[1],v[ids,0]-center[0]);k=np.argsort(a);return ids[k],a[k]
def orient(v,f):
    vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()/6
    return f[:,[0,2,1]] if vol<0 else f
def consistent(v,f):
    from collections import defaultdict,deque
    edges=defaultdict(list)
    for i,t in enumerate(f):
        for a,b in zip(t,np.roll(t,-1)):edges[min(a,b),max(a,b)].append((i,a<b))
    adj=[[] for _ in f]
    for a in edges.values():
        if len(a)==2:
            (i,d),(j,e)=a;adj[i].append((j,d==e));adj[j].append((i,d==e))
    signs=np.full(len(f),-1,np.int8)
    for i in range(len(f)):
        if signs[i]>=0:continue
        signs[i]=0;queue=deque([i])
        while queue:
            a=queue.popleft()
            for b,s in adj[a]:
                if signs[b]<0:signs[b]=signs[a]^s;queue.append(b)
                else:assert signs[b]==signs[a]^s
    f=f.copy();f[signs==1]=f[signs==1][:,[0,2,1]]
    return orient(v,f)
def shape_front(front,sg):
    # work in canonical left-hand coords; measure each side's own silhouette.
    xs=np.arange(130,343);ys=np.arange(940,1172)
    X,Y=np.meshgrid(xs,ys,indexing='ij');U=580+sg*(580-X)
    q=front[Y,U].astype(np.float32)
    skin=((q[:,:,0]-q[:,:,2])>15)&((q[:,:,0]-q[:,:,1])>6)&(q[:,:,0]>110)
    # Hide wrist jewellery from measurement. Build continuous skin below it.
    ya=np.array([940,950,960,970,980,990,1000,1005,1015])
    la=np.array([252,259,252,248,237,224,204,197,186])
    ra=np.array([322,319,317,309,300,294,286,286,286])
    for yy in ys[ys<1013]:
        l=PchipInterpolator(ya,la)(yy);r=PchipInterpolator(ya,ra)(yy)
        if sg>0:
            # front-view right hand aligned with mirrored landmarks, reference watches differ.
            l+=1.5;r+=.5
        skin[:,yy-ys[0]]=(xs>=l)&(xs<=r)
    skin=binary_closing(skin,iterations=1);skin=binary_fill_holes(skin)
    lab,n=label(skin);count=np.bincount(lab.ravel());count[0]=0;skin=lab==np.argmax(count)
    # Metric signed contour, lightly faired at pixel resolution rather than
    # blurring gaps between fingers with a large kernel.
    sd=distance_transform_edt(skin)-distance_transform_edt(~skin)
    return gaussian_filter(sd.astype('f4'),1.15),xs[0],ys[0]

def axes_info(X,Y,paths):
    """Closest planar path segment, normalized total arclength, local Z, distance."""
    shape=X.shape;best=np.full(shape,1e10);idx=np.zeros(shape,dtype='i2')
    prog=np.zeros(shape);dep=np.zeros(shape);width=np.zeros(shape);depth=np.zeros(shape)
    # width based on reference-measured diameter. Z radii from visible side.
    rad_xy=[[13.1,11.6,9.2,8.0],[10.7,10.0,8.3,7.6],[11.,10.1,8.5,7.0],[10.5,9.7,8.1,6.9],[9.2,8.7,7.1,6.2]]
    rad_z=[[12.1,10.2,7.8,6.9],[9.0,8.5,7.7,6.3],[9.0,8.5,7.6,6.2],[8.8,8.,7.2,6.0],[8.0,7.7,6.4,5.3]]
    for k,pp in enumerate(paths):
        r=np.array(pp,float);dl=np.linalg.norm(np.diff(r[:,:2],axis=0),axis=1)
        length=np.r_[0,np.cumsum(dl)]
        for j,(a,b) in enumerate(zip(r[:-1],r[1:])):
            d=b-a;t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/(dl[j]**2),0,1)
            dist=np.hypot(X-a[0]-t*d[0],Y-a[1]-t*d[1])
            ss=dist/(rad_xy[k][j]*(1-t)+rad_xy[k][j+1]*t)
            # Distance based on local normal radius, not broader neighbouring digits.
            good=ss<best;best[good]=ss[good];idx[good]=k
            prog[good]=((length[j]+t*dl[j])/length[-1])[good]
            dep[good]=(a[2]+t*d[2])[good]
            width[good]=(rad_xy[k][j]*(1-t)+rad_xy[k][j+1]*t)[good]
            depth[good]=(rad_z[k][j]*(1-t)+rad_z[k][j+1]*t)[good]
    return idx,prog,dep,width,depth,best

def line_dist(X,Y,points):
    d=np.full(X.shape,1e8)
    p=np.array(points,float)
    for u,v in zip(p[:-1],p[1:]):
        a,b=v-u;t=np.clip(((X-u[0])*a+(Y-u[1])*b)/(a*a+b*b),0,1)
        d=np.minimum(d,np.hypot(X-u[0]-a*t,Y-u[1]-b*t))
    return d

def local_mesh(front,sg,center,rx,rz,source_paths):
    st=1.15
    lo=np.array([sg*(580-338),CUT-12,-278.]) if sg<0 else np.array([sg*(580-130),CUT-12,-278.])
    # use canonical left image x grid; convert to world at end.
    xs=np.arange(137,338,st);ys=np.arange(CUT-12,1169,st);zs=np.arange(-275,-108,st)
    X,Y=np.meshgrid(xs,ys,indexing='ij')
    sd0,x0,y0=shape_front(front,sg)
    ds=map_coordinates(sd0,[X-x0,Y-y0],order=1,mode='nearest')
    # Source depth is inferred from profile; use preserved anatomical joints.
    pp=np.asarray(source_paths,float).copy()
    pp[:,:,0]=580-sg*(pp[:,:,0]-580);pp[:,:,2]-=560
    # Correction to previous center trajectories from actual measured runs.
    # Preserve natural reference finger lengths; tips at skin extremities.
    pp[1,1,0]-=3.;pp[2,1,0]-=2.;pp[3,1,0]-=1.
    idx,t,czd,rxy,rzmax,dist=axes_info(X,Y,pp)
    palmCenter=np.interp(Y,[950,975,1003,1030,1054,1076],[-157,-166,-173,-181,-186,-192])
    palmCenter+=.08*(X-245)
    # Thin palm slab with subtle transverse arch; thenar/hypothenar are shaped
    # in actual upper/lower skin depth independently, not painted over.
    palmRx=np.interp(Y,[950,978,1000,1018,1040,1057,1076],[36,30,36,39,38,35,22])
    palmZ=np.interp(Y,[950,978,1000,1018,1040,1057,1076],[28,20,17,15,14,12,9])
    thumbpad=5.9*g(X-222,17)*g(Y-1020,23)
    pinkypad=3.5*g(X-264,13)*g(Y-1041,24)
    hollow=-2.0*g(X-238,13)*g(Y-1047,19)
    # Let thumb transition at its own abducted root; all digits smoothly merge
    # only around proximal webbing. Distal regions do not blend to other digits.
    inf=sm((t-.015)/.28)*sm((1.9-dist)/.7)
    inf=np.maximum(inf,np.where(idx==0,sm((221-X)/25),sm((Y-1053)/35)))
    inf=np.clip(inf,0,1)
    zc=palmCenter*(1-inf)+czd*inf
    rx2=palmRx*(1-inf)+rxy*inf
    half=palmZ*(1-inf)+rzmax*inf
    # Smooth anatomical depth transitions at the proximal finger fans. The
    # measured silhouette still separately gates every finger, so this does
    # not close distal web gaps. Removes abrupt nearest-axis Voronoi facets.
    proximal=(1-sm((Y-1071)/20))*sm((Y-1010)/28)
    zc=zc*(1-proximal)+gaussian_filter(zc,3.0)*proximal
    rx2=rx2*(1-proximal)+gaussian_filter(rx2,2.8)*proximal
    half=half*(1-proximal)+gaussian_filter(half,2.8)*proximal
    # Small knuckle pads and flexion folds are true relief, softened at webs.
    jnt=(g(t-.39,.065)+g(t-.72,.05))*.85*inf
    distal=g(t-.91,.11)*.8*inf
    q0=np.clip(ds/np.maximum(rx2,2.5),0,1)
    thick=np.sqrt(np.maximum(0,q0*(2-q0)))
    volar=(half+(thumbpad+pinkypad+hollow)*(1-inf)+distal)*thick
    dorsal=(half*.91+(1.1*jnt+.3*distal))*thick
    # engraved faint creases follow palmar skin. Only a shallow physical groove
    # and broad anatomical pads; no photo or synthetic dark line.
    dlife=line_dist(X,Y,[(207,1021),(201,1038),(204,1049),(213,1056),(229,1050),(244,1039)])
    dhead=line_dist(X,Y,[(201,1057),(221,1055),(242,1058),(263,1062)])
    crease=(.47*g(dlife,2.3)*g(Y-1038,28)+.32*g(dhead,2.4)*g(X-232,34))*(1-inf*.6)
    flex=.31*(g(t-.39,.035)+g(t-.72,.033))*inf
    volar=np.maximum(0,volar-crease-flex)
    # Preserve forearm center and exact cuff radius at stitch. The photographed
    # chain gives the depth, silhouette only dictates crosssection shape.
    shape=np.minimum(ds[:,:,None],np.minimum((zc+volar)[:,:,None]-zs[None,None,:],
                         zs[None,None,:]-(zc-dorsal)[:,:,None])).astype('f4')
    worldX=sg*(580-X)
    Cx,Cz=center
    # Smooth cuff centre slope approximates actual forearm's tangent and radius.
    c1x=Cx+sg*.62*(Y-(CUT+5));c1z=Cz-.24*(Y-(CUT+5))
    cuff=((worldX-c1x)**2/(rx+.10)**2)[:,:,None]+((zs[None,None,:]-c1z[:,:,None])/(rz+.10))**2
    cuff=(1-cuff)*min(rx,rz)*.65
    blend=sm((Y-(CUT+9))/36)
    shape=(1-blend[:,:,None])*cuff+blend[:,:,None]*shape
    # suppress side artifact at lower bound (closed surface).
    shape[:,0,:]=-10;shape[:,-1,:]=-10;shape[0,:,:]=-10;shape[-1,:,:]=-10;shape[:,:,0]=-10;shape[:,:,-1]=-10
    shape=gaussian_filter(shape,1.08)
    vv,ff,_,_=marching_cubes(shape,0,spacing=(st,st,st),allow_degenerate=False)
    vv+=np.array([xs[0],ys[0],zs[0]])
    vv[:,0]=sg*(580-vv[:,0])
    vv,ff=fs.simplify(vv.astype(float),ff.astype('i4'),target_count=15000,agg=4)
    vv,ff=clip_local(vv,ff,CUT+8,sg,False)
    landmarks=np.array(source_paths,float)
    landmarks[:,:,0]=580+sg*(580-pp[:,:,0])
    # retain original side-measured Z and y; planar refinements small.
    return vv,ff,landmarks

def replace_hands(v,f,metadata,front_path=None):
    if isinstance(metadata,dict):metadata=metadata['hand_landmarks']
    if front_path is None:front_path=next(Path('front').glob('*.jpg'))
    front=np.asarray(Image.open(front_path).convert("RGB")) if isinstance(front_path,(str,Path)) else np.asarray(front_path)
    v=v.astype(float);f=f.astype('i8');new=[];seams=[]
    for sg,wrist,paths in metadata:
        v,f=clip_local(v,f,CUT,sg,True)
        ids=np.unique(boundary(v,f));ids=ids[sg*v[ids,0]>220]
        assert len(ids)>12,('wrist loop',len(ids))
        cx,cz=v[ids][:,[0,2]].mean(0)
        rx=np.percentile(v[ids,0],99)-np.percentile(v[ids,0],1);rz=np.percentile(v[ids,2],99)-np.percentile(v[ids,2],1)
        vv,ff,hh=local_mesh(front,sg,(cx,cz),rx/2,rz/2,paths)
        bid=np.unique(boundary(vv,ff));assert len(bid)>12,('new wrist loop',len(bid))
        a,aa=order(v,ids,(cx,cz));b,bb=order(vv,bid,(cx,cz))
        off=len(v);join=[];i=j=0;na=len(a);nb=len(b)
        while i<na or j<nb:
            A=a[i%na];B=b[j%nb]+off
            an=aa[(i+1)%na]+(2*np.pi if i+1>=na else 0) if i<na else 100
            bn=bb[(j+1)%nb]+(2*np.pi if j+1>=nb else 0) if j<nb else 100
            if an<bn:join.append([A,a[(i+1)%na],B]);i+=1
            else:join.append([A,b[(j+1)%nb]+off,B]);j+=1
        v=np.r_[v,vv];f=np.r_[f,ff+off,np.asarray(join)]
        # Report exact same contract used by GPU rig.
        new.append([int(sg),wrist,hh.tolist()]);seams.append({'side':int(sg),'old_loop':len(ids),'new_loop':len(bid),'new_vertices':len(vv),'new_triangles':len(ff)})
    f=consistent(v,f)
    # Fair seam locally across old and reconstructed forearm, preserve fingers.
    E=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);a,b=E.T
    W=1/np.maximum(.7,np.linalg.norm(v[a]-v[b],axis=1))
    Q=coo_matrix((np.r_[W,W],(np.r_[a,b],np.r_[b,a])),shape=(len(v),len(v))).tocsr();den=np.maximum(np.asarray(Q.sum(1)).ravel(),1e-7)
    w=.83*g(v[:,1]-(CUT+4),14)*sm((np.abs(v[:,0])-232)/22)*sm((983-v[:,1])/14)
    before=v.copy()
    for _ in range(18):v+=.38*w[:,None]*((Q@v)/den[:,None]-v)
    d=v-before;v=before+d*np.minimum(1,5.5/np.maximum(np.linalg.norm(d,axis=1),1e-8))[:,None]
    # Local Taubin fairing of the real reconstructed hand: removes voxel/mesh
    # faceting while preserving anatomy and reference silhouette. No other body.
    hand=sm((v[:,1]-CUT-10)/16)*sm((np.abs(v[:,0])-235)/24)*(v[:,1]<1171)
    hold=v.copy()
    for _ in range(12):
        v+=.41*hand[:,None]*((Q@v)/den[:,None]-v)
        v-=.39*hand[:,None]*((Q@v)/den[:,None]-v)
    d=v-hold;v=hold+d*np.minimum(1,2.8/np.maximum(np.linalg.norm(d,axis=1),1e-8))[:,None]
    ed=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1)
    c=np.unique(ed,axis=0,return_counts=True)[1]
    assert (c==2).all(),(int((c==1).sum()),int((c>2).sum()))
    print('Showroom hands:',seams,'manifold boundary=0 nonmanifold=0',flush=True)
    return v.astype('f4'),f.astype('u4'),new

def hand_regions(v,hand_data,region):
    """Non-ambiguous digit ownership at reconstructed finger surfaces. Input
    region from original Gaussian deposits; output only changes new hand cells."""
    region=region.copy()
    for sg,wrist,paths in hand_data:
        ids=np.flatnonzero((sg*v[:,0]>235)&(v[:,1]>CUT+12)&(v[:,1]<1170))
        p=v[ids];X=580-sg*p[:,0];Y=p[:,1]
        pp=np.array(paths,float);pp[:,:,0]=580-sg*(pp[:,:,0]-580);pp[:,:,2]-=560
        k,t,_,_,_,di=axes_info(X,Y,pp)
        inf=sm((t+.015)/.18)*sm((1.8-di)/.52)
        inf=np.maximum(inf,np.where(k==0,sm((219-X)/18),sm((Y-1059)/20)))
        region[ids]='hand'+str(sg)
        for i in range(5):
            q=ids[(k==i)&(inf>.37)]
            region[q]='finger'+str(sg)+'_'+str(i)
    return region

def ray_depth(p,f,query):
    # actual triangle ray intersection, dorsal (negative z) skin surface.
    vv=p[f]
    out=np.full(len(query),np.nan)
    # narrow local set, bounding box test per sample. Avoid nearest point artifacts.
    x,y=vv[:,:,0],vv[:,:,1]
    lo=vv[:,:,:2].min(1);hi=vv[:,:,:2].max(1)
    det=(y[:,1]-y[:,2])*(x[:,0]-x[:,2])+(x[:,2]-x[:,1])*(y[:,0]-y[:,2])
    valid=np.abs(det)>1e-7
    for k,(u,w) in enumerate(query):
        jj=np.flatnonzero(valid&(lo[:,0]<=u)&(hi[:,0]>=u)&(lo[:,1]<=w)&(hi[:,1]>=w))
        if not len(jj):continue
        a=((y[jj,1]-y[jj,2])*(u-x[jj,2])+(x[jj,2]-x[jj,1])*(w-y[jj,2]))/det[jj]
        b=((y[jj,2]-y[jj,0])*(u-x[jj,2])+(x[jj,0]-x[jj,2])*(w-y[jj,2]))/det[jj]
        c=1-a-b;ok=(a>=-1e-6)&(b>=-1e-6)&(c>=-1e-6)
        if ok.any():
            q=a*vv[jj,0,2]+b*vv[jj,1,2]+c*vv[jj,2,2];out[k]=q[ok].min()
    return out

def add_hand_nails(sv,f,hand_data,WI,WW,add,pack):
    """Ten individually closed curved nail plates, dome/cuticle edges as
    physical volume. Attach to actual final body rig, never float."""
    tree=cKDTree(sv);reports=[]
    for sg,wrist,paths in hand_data:
        for j,pts in enumerate(paths):
            pts=np.asarray(pts,float)-[580,0,560]
            # center 7-9px inside distal endpoint, aligned to measured joint axis.
            d=pts[-1,:2]-pts[-2,:2];d/=np.linalg.norm(d);b=np.array([-d[1],d[0]])
            # nail shape rounded cuticle, semi-square fingertip, physical thin beveled edge.
            c=pts[-1,:2]-d*(8.9 if j<4 else 7.6)
            re=np.array([5.8,5.05,5.15,4.8,4.0])[j];le=np.array([7.9,7.2,7.1,6.9,6.2])[j]
            n=36;rows=11;angles=np.linspace(0,2*np.pi,n,endpoint=False)
            rings=np.linspace(.085,1,rows)
            q=np.array([c+d*le*r*np.sin(t)+b*re*(1+.055*np.sin(t))*r*np.cos(t) for r in rings for t in angles])
            # query only nearby triangles for speed.
            b0=q.min(0)-3;b1=q.max(0)+3
            F=f[((sv[f][:,:,:2].max(1)>=b0-12).all(1))&((sv[f][:,:,:2].min(1)<=b1+12).all(1))]
            z=ray_depth(sv,F,q)
            # The original frontal sheet is not perfectly mirrored. Locate the
            # plate's own distal surface within 7 px of the anatomical target,
            # using actual ray intersections at its perimeter. Then close shape.
            tries=0
            if np.isnan(z).any():
                ca=c.copy();best=None
                a0=np.linspace(0,2*np.pi,28,endpoint=False)
                for a1 in (0,-2,2,-4,4,-6,6):
                    for b1 in (0,-2,2,-4,4,-6,6):
                        cen=ca+d*a1+b*b1
                        ring=cen+np.sin(a0)[:,None]*d*le*.91+np.cos(a0)[:,None]*b*re*.91
                        hits=ray_depth(sv,F,np.r_[ring,[cen]])
                        misses=np.isnan(hits).sum()
                        if np.isnan(hits[-1]):continue
                        sc=misses*10+.12*(a1*a1+b1*b1)
                        if best is None or sc<best[0]:best=(sc,cen)
                if best is not None:c=best[1]
                re*=.97;le*=.97
                q=np.array([c+d*le*r*np.sin(t)+b*re*r*np.cos(t) for r in rings for t in angles]);z=ray_depth(sv,F,q)
            while np.isnan(z).any() and tries<8:
                re*=.91;le*=.94
                q=np.array([c+d*le*r*np.sin(t)+b*re*r*np.cos(t) for r in rings for t in angles]);z=ray_depth(sv,F,q);tries+=1
            if np.isnan(z).any():raise RuntimeError(('nail ray miss',sg,j,np.isnan(z).sum()))
            rho=np.repeat(rings,n)
            elev=.26+1.02*np.sqrt(np.maximum(0,1-rho*rho))
            top=np.c_[q,z-elev];bottom=np.c_[q,z+.48*np.ones(len(z))]
            z0=ray_depth(sv,F,c[None])[0]
            V=np.r_[top,[[c[0],c[1],z0-1.4]],bottom,[[c[0],c[1],z0+.5]]]
            n0=len(top)+1;faces=[]
            for k in range(n):
                l=(k+1)%n
                faces+=[[len(top),k,l]]
                for t in range(rows-1):
                    a=t*n+k;bb=t*n+l;cc=(t+1)*n+k;dd=(t+1)*n+l
                    faces += [[a,bb,cc],[bb,dd,cc]]
            upper=np.array(faces,'u4');lower=upper[:,[0,2,1]]+n0
            outer=(rows-1)*n;side=[]
            for k in range(n):
                a=outer+k;bb=outer+(k+1)%n
                side += [[a,n0+a,bb],[bb,n0+a,n0+bb]]
            faces=np.r_[upper,lower,np.asarray(side,'u4')];faces=orient(V,faces)
            # Soft natural pink nail pigment, tip free edge subtle ivory.
            tproj=((V[:,:2]-c)@d)/le;rr=np.clip((tproj+.02),0,1)
            color=np.tile([234.,179.,171.],(len(V),1))
            edge=sm((rr-.63)/.28)
            color+=edge[:,None]*np.array([13.,17.,17.])
            a=add('nail-hand'+str(sg)+'-'+str(j),V,faces,color,'skin')
            near=tree.query(V,k=1)[1];a['si']=pack(WI[near]);a['sw']=pack(WW[near])
            reports.append([sg,j,len(V),len(faces),tries])
    print('Ten closed nails, actual triangle-ray fitted:',reports,flush=True)
    return reports
