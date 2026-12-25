"""Shoes are generated from the completed showroom-foot envelope, no captured silhouette reuse.
Smooth rounded upper and an independent sole; collar is an actual opening."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d

def add_fitted_shoes(v,f,add,normal,grid,inverse,tube):
 for sg in [-1,1]:
  foot=v[(sg*v[:,0]>0)&(v[:,1]>1836)]
  cx=np.median(v[(sg*v[:,0]>0)&(abs(v[:,1]-1825)<5),0])
  # Actual shoe footprint measured from the completed five-toed foot, then
  # softly wrapped by a single smooth toe box rather than separate lobes.
  from scipy.ndimage import maximum_filter1d, minimum_filter1d
  zmin,zmax=float(foot[:,2].min()),float(foot[:,2].max())
  z0,z1=zmin-12,zmax+16.;z=np.linspace(z0,z1,139)
  t=(z-z0)/(z1-z0)
  # Shoe center follows the broad foot, then leans toward hallux at tip.
  anchors=[z0,zmin+9,-58,-22,18,54,85,112,137,z1]
  cu=[2,2,2,2,4,5,3,-4,-17,-24]
  center=cx+sg*PchipInterpolator(anchors,cu)(z)
  # Conservative width and continuous y envelope.
  # The end radius closes gracefully only AFTER the last actual toe.
  width=PchipInterpolator([0,.025,.06,.13,.24,.37,.49,.61,.73,.83,.91,.97,1],
                          [1.2,17,32,40,41,43,47,53,57,54,43,27,1.3])(t)
  # Low athletic shoe with eased instep slope and rounded reinforced toe box.
  top=PchipInterpolator([0,.03,.09,.15,.22,.31,.40,.49,.59,.68,.78,.88,.95,1],
                          [1962,1910,1845,1840,1838,1845,1862,1880,1899,1914,1926,1933,1941,1967])(t)
  bottom=1979.+1.0*np.sin(np.pi*t)
  theta=np.linspace(0,2*np.pi,84,endpoint=False)
  # Make width and height sufficient for every actual foot slice. For
  # ankle above collar, leave skin exposed by design; fit all lower toes.
  needed=width.copy();needed_top=top.copy()
  for i,zt in enumerate(z):
   q=foot[(abs(foot[:,2]-zt)<4.1)&(foot[:,1]>1864)]
   if len(q):
    needed_top[i]=min(top[i],q[:,1].min()-6.5)
    bottom[i]=max(bottom[i],q[:,1].max()+4)
    mid=(needed_top[i]+bottom[i])/2;yr=(bottom[i]-needed_top[i])/2
    allow=np.maximum(.15,(1-np.minimum(.98,np.abs((q[:,1]-mid)/yr))**3)**(1/3))
    needed[i]=max(needed[i],np.max((np.abs(q[:,0]-center[i])+5)/allow)+2.3)
  # Dilate before low-pass smoothing, not shrink the safe envelope.  All
  # small digit-induced width extrema become a single broad toe cap.
  width=gaussian_filter1d(maximum_filter1d(needed,15),5.)+1.5
  top=gaussian_filter1d(minimum_filter1d(needed_top,7),3.2)-.8
  # Smooth end taper after all measured foot points; preserve the toe clearance.
  after=z>zmax+4;before=z<zmin-4
  taper=np.ones(len(z))
  taper[after]=np.sqrt(np.maximum(.001,(z1-z[after])/(z1-zmax-4)))
  taper[before]=np.sqrt(np.maximum(.001,(z[before]-z0)/(zmin-4-z0)))
  width*=taper
  middle=(top+bottom)/2;ry=(bottom-top)/2
  top=middle-ry*taper;bottom=middle+ry*taper
  # Fit audit records exact radial inequality on the non-collar lower foot.
  q=foot[foot[:,1]>1864];zz=q[:,2];cc=np.interp(zz,z,center);ww=np.interp(zz,z,width)
  tu=np.interp(zz,z,top);bo=np.interp(zz,z,bottom);mu=(tu+bo)/2;rad=(bo-tu)/2
  occ=(np.abs((q[:,0]-cc)/ww)**3+np.abs((q[:,1]-mu)/rad)**3)
  if occ.max()>1:
   print('Shoe coverage warning',sg,float(occ.max()),flush=True)
  else:print('Shoe coverage',sg,'max radial occupancy',round(float(occ.max()),4),flush=True)
  X=center[:,None]+width[:,None]*np.sign(np.cos(theta))*abs(np.cos(theta))**(2/3)
  sin=np.sin(theta);Y=(top+bottom)[:,None]/2+(bottom-top)[:,None]/2*np.sign(sin)*abs(sin)**(2/3)
  Z=np.broadcast_to(z[:,None],X.shape);P=np.stack([X,Y,Z],-1).reshape(-1,3);ff=grid(len(z),len(theta))
  # open ankle aperture, an elliptical collar where the leg passes.
  mid=P[ff].mean(1);opening=(((mid[:,0]-cx)/40)**2+((mid[:,2]+41)/48)**2<1.02)&(mid[:,1]<1863)
  ff=ff[~opening]
  # close longitudinal ends with caps, hole in collar remains open.
  n=len(P);P=np.r_[P,P[:84].mean(0)[None],P[-84:].mean(0)[None]]
  ff=np.r_[ff,[[n,(i+1)%84,i]for i in range(84)],[[n+1,n-84+i,n-84+(i+1)%84]for i in range(84)]].astype('u4')
  no=normal(P,ff);vol=np.einsum('ij,ij->i',P[ff[:,0]],np.cross(P[ff[:,1]],P[ff[:,2]])).sum()/6
  if vol<0:ff=ff[:,[0,2,1]];no=-no
  # actual raised seams and toe cap highlight as pigment
  seam=np.exp(-((P[:,2]-82)/1.8)**2)*3;shade=3.3*np.sin(P[:,1]*.045)+2*np.sin(P[:,2]*.072)
  C=np.c_[230+shade+seam,229+shade+seam,226+shade+seam]
  add('shoe'+str(sg),P,ff,inverse(C,no*np.array([1,-1,1]),.6),'shoe')
  # outsole follows the full horizontal footprint, with a beveled raised sidewall,
  # not an isolated flat wafer. Its upper edge overlaps the actual upper.
  left=np.c_[center-width-2,z];right=np.c_[center+width+2,z]
  contour=np.r_[left,right[::-1]]
  centroid=contour.mean(0)
  levels=[(1969.5,.93),(1972.5,1.00),(1979.5,1.025),(1986.5,1.01),(1989.0,.94)]
  Q=np.concatenate([np.c_[centroid[0]+(contour[:,0]-centroid[0])*scale,np.full(len(contour),y),centroid[1]+(contour[:,1]-centroid[1])*scale] for y,scale in levels])
  m=len(contour);ff2=grid(len(levels),m);n=len(Q)
  Q=np.r_[Q,Q[:m].mean(0)[None],Q[-m:].mean(0)[None]]
  ff2=np.r_[ff2,[[n,(i+1)%m,i]for i in range(m)],[[n+1,n-m+i,n-m+(i+1)%m]for i in range(m)]].astype('u4')
  vol=np.einsum('ij,ij->i',Q[ff2[:,0]],np.cross(Q[ff2[:,1]],Q[ff2[:,2]])).sum()/6
  if vol<0:ff2=ff2[:,[0,2,1]]
  color=np.broadcast_to([228,227,225],Q.shape).copy();color[:,0]=np.where(Q[:,1]>1984,216,228)
  add('sole'+str(sg),Q,ff2,color,'shoe')
  # Pad the ACTUAL opening boundary (no separate floating ring).
  edges=np.sort(np.r_[ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]],axis=1);ed,counts=np.unique(edges,axis=0,return_counts=True)
  boundary=ed[counts==1];adj={}
  for a,b in boundary:
   adj.setdefault(a,[]).append(b);adj.setdefault(b,[]).append(a)
  seen=set()
  for start in adj:
   if start in seen:continue
   loop=[];i=start;prev=-1
   while i not in seen:
    seen.add(i);loop.append(i);ns=[j for j in adj[i] if j!=prev and j not in seen]
    if not ns:break
    prev,i=i,ns[0]
   if len(loop)<8:continue
   q=P[loop].copy()
   for _ in range(4):q=.64*q+.18*np.roll(q,1,0)+.18*np.roll(q,-1,0)
   rr=[]
   for i,c in enumerate(q):
    direction=q[(i+1)%len(q)]-q[i-1];direction/=max(np.linalg.norm(direction),1e-8)
    axis=np.cross(direction,[0,1,0]);axis/=max(np.linalg.norm(axis),1e-8);axis2=np.cross(direction,axis)
    th=np.linspace(0,2*np.pi,12,endpoint=False);rr.append(c+2.8*(axis[None]*np.cos(th)[:,None]+axis2[None]*np.sin(th)[:,None]))
   Q=np.concatenate(rr);ff2=grid(len(q)+1,12)%len(Q)
   add('collar'+str(sg)+'-'+str(start),Q,ff2,np.broadcast_to([225,224,222],Q.shape),'shoe')
  # lace geometry follows measured instep rather than floating above a straight plane
  for i,za in enumerate(np.linspace(5,65,6)):
   za1=za+9
   for s in [-1,1]:
    pts=[]
    for u in [0,.5,1]:
     zt=za+(za1-za)*u;ct=np.interp(zt,z,center);wd=np.interp(zt,z,width);tt=np.interp(zt,z,top);bb=np.interp(zt,z,bottom);offset=(1-2*u)*s*.43*wd
     sy=(1-(abs(offset)/wd)**3)**(1/3);yt=(tt+bb)/2-(bb-tt)/2*sy-1.4
     pts.append([ct+offset,yt,zt,1.2,1.3])
    tube('lace'+str(sg)+'-'+str(i)+'-'+str(s),pts,[245,244,239],nc=12)
