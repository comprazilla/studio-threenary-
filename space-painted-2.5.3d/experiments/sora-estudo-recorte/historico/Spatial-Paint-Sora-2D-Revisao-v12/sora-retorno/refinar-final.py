import ast,pathlib,numpy as np,json,gzip,base64
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix,diags
D=pathlib.Path(__file__).parent
a=ast.parse((D/'corrigir.py').read_text());wanted={'dec','enc','unpack','pack','sm','normal','adj','smoothgeom','headmap','clipmesh','edges','loops','shell','shorts_paint'}
exec(compile(ast.Module(body=[x for x in a.body if isinstance(x,ast.FunctionDef) and x.name in wanted],type_ignores=[]),'corrigir.py','exec'))
d=json.load(open(D/'Sora-revisada-v4.json'));S=d['scale'];FLOOR=d['floor'];P,F,C=unpack(d['meshes'][0])
# Genuine independent shorts: curving leg openings and crotch notch prevent a skirt-like straight hem.
x,y,z=P.T
hem=650-6*np.exp(-((abs(x)-13)/10)**2)*sm(abs(x)/7)+1.5*np.sin(abs(x)*.04)
field=np.minimum.reduce([y-521,hem-y,107-abs(x)])
def paint(p,n,bd):
 col=shorts_paint(p,n,bd);x,y,z=p.T;ax=abs(x);fr=sm((z-5)/25);bk=1-fr
 hem=650-6*np.exp(-((ax-13)/10)**2)*sm(ax/7)+1.5*np.sin(ax*.04)
 # Distinct cuffs that curve around each thigh rather than a single horizontal stripe.
 cuff=sm((y-hem+10)/3)*sm((hem+1-y)/2)
 col=col*(1-cuff[:,None]*.55)+[73,94,111]*cuff[:,None]*.55
 line=np.exp(-((y-hem+10)/1.45)**2);col=col*(1-line[:,None]*.70)+[29,49,66]*line[:,None]*.70
 # Stylized folds from fly/crotch travel outward in curved diagonals.
 fold1=np.exp(-((y-(620-.34*ax))/3.0)**2)*sm((ax-8)/13)*sm((81-ax)/14)*fr
 fold2=np.exp(-((y-(599+.34*ax))/2.8)**2)*sm((ax-14)/17)*sm((84-ax)/12)*fr
 col-=np.maximum(fold1,fold2)[:,None]*[9,13,16]
 # Belt loops, paired visible relief-like strokes at waistband in native coordinates.
 belt=np.maximum.reduce([np.exp(-((ax-i)/2.3)**2) for i in [24,68]])*sm((y-523)/2)*sm((545-y)/3)
 col=col*(1-belt[:,None]*.65)+[67,88,102]*belt[:,None]*.65
 return col
short=shell('shorts',P,F,field,[48,72,91],paint)
# Reconstruct Sora's own navy-violet hair flow from the old captured pigment distribution,
# but draw groove and highlight in smooth three-dimensional pigment at correct scale.
orig=json.load(open(D/'spatial-data-lite.json'));m=next(m for m in orig['meshes'] if m['kind']=='hair')
h,f,c=unpack(m);h,W=smoothgeom(h,f,np.ones(len(h)),14);h=headmap(h);n=normal(h,f);x,y,z=h.T
# Keep old hairstyle's specific strand partition as a spatial guide; no direct JPEG pixels.
raw=c-np.array([73.,72.,114.]);r=raw.copy()
for _ in range(5):r=.38*r+.62*(W@r)
lum=r@np.array([.30,.50,.20]);groove=sm((-lum-2)/25);stripe=sm((lum-5)/29)
a0=np.arctan2(x,z-3);ridge=.5+.5*np.cos(a0*13+.006*(y-150)**2/10+1.35*np.sin((y-100)/41))
shade=.20+.26*ridge+.19*np.maximum(0,n@np.array([-.30,-.54,.78]))
base=np.array([48.,47.,80]);hi=np.array([98.,96.,146]);co=base+shade[:,None]*(hi-base)
# darker valleys between mechas plus distinct coherent lavender reflection.
co=co*(1-groove[:,None]*.66)+np.array([27,26,50])*groove[:,None]*.66
co=co*(1-stripe[:,None]*.72)+np.array([156,144,199])*stripe[:,None]*.72
h-=n*groove[:,None]*1.32
# The hair must stay outside the real head. Push only nearby hair surface, never change face.
mask=(P[:,1]<310);H=P[mask];HN=normal(P,F)[mask];dd,ii=cKDTree(H).query(h,k=4);ww=1/(dd+.2)**2;ww/=ww.sum(1,keepdims=True);q=(H[ii]*ww[:,:,None]).sum(1);nn=(HN[ii]*ww[:,:,None]).sum(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
sg=((h-q)*nn).sum(1);push=np.maximum(0,1.6-sg)*sm((9-dd[:,0])/4);h+=nn*np.minimum(4.2,push)[:,None]
# Fair open cut boundaries more strongly while preserving the asymmetrical fringe silhouette.
bd=edges(f);b=np.unique(bd);weight=np.zeros(len(h));weight[b]=1
for _ in range(23):h+=.26*weight[:,None]*(W@h-h)
# Smooth color relative to sculpted strand shape; crisp spatial deposit, not image outlines.
co=.85*co+.15*(W@co)
hair=pack('hair-profile-rebuild','hair',h,f,co)
d['meshes']=[short if m['name']=='shorts' else hair if m['kind']=='hair' else m for m in d['meshes']]
(D/'Sora-revisada-final.json').write_text(json.dumps(d,separators=(',',':')))
