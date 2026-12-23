from pathlib import Path
import numpy as np, gzip,base64,json
from scipy.spatial import cKDTree
H=Path(__file__).resolve().parent; P=H.parent
m=json.loads((P/'gaussian-camadas/meta.json').read_text());U=m['unit']
dt=np.dtype([('p','<i2',(3,)),('s','<u2',(3,)),('q','<i2',(4,)),('rgb','u1',(3,)),('alpha','u1')])
raw=np.frombuffer(gzip.decompress(base64.b64decode((P/'gaussian-camadas/camadas.b64').read_text())),dt)
# Direct 3D capture pigment deposits, not image projection.
cap={};k=0
for n,c in m['sourceCounts'].items():
 d=raw[k:k+c];k+=c
 p=d['p'].astype(np.float32)/10000/U;p[:,1]=1699-p[:,1];rgb=d['rgb'].astype(float);r,g,b=rgb.T
 sk=(r>g+14)&(g>b+7)&(r>95)&(r<254)&(r-g<100)
 y=p[:,1];x=abs(p[:,0])
 if n.startswith('arm'):sk&=((y>570)&(y<895))|((y>960)&(y<1090))
 elif n.startswith('leg'):sk&=y>1146
 elif n=='neck':sk&=(y<566)&(y>488)
 elif n.startswith('ear'):pass
 else:continue
 cap[n]=(p[sk],rgb[sk])
cp=np.concatenate([x[0] for x in cap.values()]);cc=np.concatenate([x[1] for x in cap.values()]);ct=cKDTree(cp)
# Additional precisely located extremity deposits from the character's independent anatomical paint.
em=json.loads((P/'gaussian-funcional/funcional-meta.json').read_text())
edt=np.dtype([('p','<i2',(3,)),('c','u1',(3,)),('role','u1'),('n','i1',(3,)),('sigma','u1'),('m','<i2',(3,))])
er=np.frombuffer(gzip.decompress(base64.b64decode((P/'gaussian-funcional/funcional.b64').read_text())),edt)[em['faceCount']:]
ep=er['p'].astype(float)/16;ec=er['c'].astype(float);et=cKDTree(ep)
isnail=np.zeros(len(ep),bool)
for key,v in em['parts'].items():
 if '.unha.' in key:isnail[v['start']:v['start']+v['count']]=True
nt=cKDTree(ep[isnail]);nc=ec[isnail]

# Existing geometry is only used to locate paint deposits. Nothing is re-meshed.
g=json.loads((P/'gaussian-tintas-git/geometry.json').read_text())
geom={x['name']:x for x in g}
def decode(o,k,dtype):return np.frombuffer(base64.b64decode(o[k]),dtype).reshape(-1,3)
body_o=json.loads((P/'gaussian-repintura/body.json').read_text())[0];b=gzip.decompress(base64.b64decode(body_o['data']));n=body_o['vertices']
p=decode(geom['new:body'],'pos','<f4');nrm=decode(geom['new:body'],'norm','<f4');rgb=np.frombuffer(b,'uint8',n*3,offset=n*12).reshape(-1,3).astype(float)
# body normals exported from geometry has winding inconsistent in parts; orient based on depth and near exterior center section.
# existing skin base receives gentle physically plausible relief where original reference was hidden.
skin_pos=[p];skin_rgb=[rgb];skin_nrm=[nrm];parts=[np.zeros(len(p),np.int16)]
for ni,nm in enumerate(['ear-1','ear1','maoD','maoE','peD','peE'],1):
 o=geom[nm];v=decode(o,'pos','<f4');n=decode(o,'norm','<f4');c=decode(o,'col','uint8').astype(float)
 skin_pos.append(v);skin_rgb.append(c);skin_nrm.append(n);parts.append(np.full(len(v),ni,np.int16))
p=np.concatenate(skin_pos);rgb=np.concatenate(skin_rgb);norm=np.concatenate(skin_nrm);part=np.concatenate(parts)
# A second source is the hand/foot/ear spatial paint, including nails. Preserve detail.
tree=cKDTree(p)
step=2.4;low=np.floor((p.min(0)-6)/step)*step;hi=np.ceil((p.max(0)+6)/step)*step
nx,ny,nz=np.round((hi-low)/step).astype(int)+1
# lay Z slices in two-dimensional atlas. Full sparse 3D field; only shell band gets pigment.
cols=int(np.ceil(np.sqrt(nz*ny/nx)));rows=int(np.ceil(nz/cols));W=nx*cols;HH=ny*rows
print('grid',nx,ny,nz,'atlas',W,HH,'anchors',len(cp),flush=True)
out=np.zeros((HH,W,3),np.uint8)
X,Y=np.meshgrid(low[0]+np.arange(nx)*step,low[1]+np.arange(ny)*step,indexing='xy');flat=np.stack([X.ravel(),Y.ravel(),X.ravel()*0],1)
count=0;strong=0
for zi in range(nz):
 q=flat.copy();q[:,2]=low[2]+zi*step
 dd,j=tree.query(q,k=1,workers=6);ok=dd<8.7;z=q[ok];nearest=j[ok];d,jj=tree.query(z,k=10,workers=6)
 # Avoid crossing hand/foot boundaries. Existing surface deposits are RBF interpolated.
 w=np.exp(-((d-d[:,:1])/2.6)**2)*(part[jj]==part[nearest,None])
 w/=np.maximum(w.sum(1,keepdims=True),1e-8)
 bas=(rgb[jj]*w[:,:,None]).sum(1);nn=(norm[jj]*w[:,:,None]).sum(1);pa=part[nearest]
 # At exposed surfaces preserve actual capture's pigments. Separate provenance by region.
 d,idx=ct.query(z,k=12,workers=6)
 cw=np.exp(-((d-d[:,:1])/2.65)**2)
 # edge-aware in colour; don't smear distinct nail, shadow and skin boundaries.
 ca=cc[idx];cw*=np.exp(-np.sum((ca-ca[:,:1])**2,axis=2)/(36**2*3));cw/=np.maximum(cw.sum(1,keepdims=True),1e-8)
 original=(ca*cw[:,:,None]).sum(1)
 confidence=np.clip((38-d[:,0])/30,0,1)
 confidence=confidence*confidence*(3-2*confidence)
 y=z[:,1];x=abs(z[:,0])
 # source was clothed; no sleeve, wrap or skirt pigment in hidden skin.
 def s(a,b,t):u=np.clip((t-a)/(b-a),0,1);return u*u*(3-2*u)
 gate=np.maximum(1-s(535,577,y), (x>102)*s(578,615,y)*(1-s(875,910,y)))
 gate=np.maximum(gate,s(1100,1185,y))
 # Smoothly extrapolate observed thigh pigment across the short gap above the original hem.
 thigh=(y>1110)&(y<1210)&(x<150)
 confidence[thigh]=np.maximum(confidence[thigh],np.clip((90-d[thigh,0])/68,0,1))
 # Forearm wrist wrap is absent on this layer. Broaden the transition, never transfer the fabric.
 wrist=(y>850)&(y<961)&(x>170)
 gate[wrist]=np.maximum(gate[wrist],.70*(1-s(912,970,y[wrist])))
 confidence[wrist]=np.maximum(confidence[wrist],np.clip((64-d[wrist,0])/45,0,1))

 # hands/feet: preserve procedural nails and anatomy where the captured pose cannot be matched exactly.
 ext=pa>=3
 conf=confidence*gate*.97
 conf[pa==1]=confidence[pa==1];conf[pa==2]=confidence[pa==2]
 conf[ext]=0
 # brighter nail region stays exact from prior pigment
 pale=(bas[:,0]-bas[:,1]<34)&(bas[:,1]-bas[:,2]<30)&(bas[:,0]>205)
 conf[ext&pale]*=.2
 # unify hidden body to observed skin family; lighting from surface normal adds relief to old flat patches.
 # use capture-calibrated low-frequency pigment rather than a new skin tone.
 f=np.clip(nn[:,2],-1,1)
 fallback=bas.copy()
 fallback[pa==0]+=np.clip(f[pa==0]*7,-6,7)[:,None]
 col=fallback*(1-conf[:,None])+original*conf[:,None]
 # The original shorts conceal the top of the thigh. Extend only the observed skin row
 # upwards with a broad, smooth RBF rather than projecting the hem shadow or letting the
 # nearest-neighbour confidence create isolated patches at the new shorts boundary.
 topthigh=(pa==0)&(y>1095)&(y<1212)&(x<160)
 if topthigh.any():
  tq=z[topthigh].copy();tq[:,1]=1200;tq[:,0]=np.sign(tq[:,0])*(84+(np.abs(tq[:,0])-84)*.91);tq[:,2]*=.88
  td,ti=ct.query(tq,k=32,workers=4);tw=np.exp(-((td-td[:,:1])/8.3)**2);tw/=np.maximum(tw.sum(1,keepdims=True),1e-8)
  tone=(cc[ti]*tw[:,:,None]).sum(1)
  topfade=(1-s(1178,1212,y[topthigh]))*s(1095,1120,y[topthigh])
  col[topthigh]=col[topthigh]*(1-topfade[:,None])+tone*topfade[:,None]

 if ext.any():
  ez=z[ext];dd,ii=et.query(ez,k=8,workers=4)
  ww=np.exp(-((dd-dd[:,:1])/1.85)**2);ww/=np.maximum(ww.sum(1,keepdims=True),1e-9)
  fine=(ec[ii]*ww[:,:,None]).sum(1);cc0=bas[ext]
  # use actual matching spatial samples for anatomy, not incompatible hand pose from the capture.
  econf=np.clip((9-dd[:,0])/6,0,1)*.90
  extcol=cc0*(1-econf[:,None])+fine*econf[:,None]
  # Preserve original nail deposits separately even if their area is below two grid cells.
  dn,jn=nt.query(ez,k=3,workers=4);nw=np.exp(-((dn-dn[:,:1])/1.4)**2);nw/=np.maximum(nw.sum(1,keepdims=True),1e-9)
  nail=(nc[jn]*nw[:,:,None]).sum(1)
  na=np.clip((3.2-dn[:,0])/2.1,0,1)*np.clip((dd[:,0]+1.4-dn[:,0])/1.4,0,1)
  extcol=extcol*(1-na[:,None])+nail*na[:,None]
  # modest native relief: normal-dependent light continuous with the captured skin.
  nn0=nn[ext];light=np.clip(nn0[:,0]*-.30+nn0[:,1]*.20+nn0[:,2]*.65,-1,1)
  extcol+=(1-na[:,None])*light[:,None]*13
  # match the actual shin pigment near the ankle and the forearm at the wrist.
  epa=pa[ext];ey=ez[:,1];blend=np.where(epa>=5,1-s(1592,1645,ey),1-s(935,995,ey))*confidence[ext]*.78
  extcol=extcol*(1-blend[:,None])+original[ext]*blend[:,None]
  col[ext]=extcol

 col=np.clip(col,0,255)
 tile=np.zeros((ny*nx,3),np.uint8);tile[ok]=np.round(col).astype(np.uint8)
 xx=(zi%cols)*nx;yy=(zi//cols)*ny;out[yy:yy+ny,xx:xx+nx]=tile.reshape(ny,nx,3)
 count+=len(z);strong+=np.count_nonzero(conf>.65)
 if zi%10==0:print(zi,'/',nz, 'shell',count,flush=True)
# differential coding within rows, compressed; decoded into GPU texture with linear per-slice interpolation.
diff=out.copy();diff[:,1:]-=diff[:,:-1].copy()
data=base64.b64encode(gzip.compress(diff.tobytes(),6)).decode()
info=dict(low=low.tolist(),step=step,n=[int(nx),int(ny),int(nz)],cols=cols,rows=rows,width=int(W),height=int(HH),data=data,count=int(count),strong=int(strong),source=len(cp))
(H/'field.json').write_text(json.dumps(info,separators=(',',':')))
print('shell samples',count,'strong source',strong,'encoded',len(data),flush=True)
