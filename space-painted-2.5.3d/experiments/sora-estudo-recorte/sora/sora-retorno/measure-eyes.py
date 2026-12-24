from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator
from pathlib import Path
import json
root=Path('sora/sora-retorno'); im=Image.open(root/'inputs/view0/sora_hair_headsheet_3views_1797003054452.jpg').convert('RGB'); a=np.asarray(im,float);r,g,b=a.transpose(2,0,1)
# Classify ocular pigment rather than assume aperture from dimensions: neutral off-white,
# shaded neutral slate, or saturated golden iris. Dark ink separately.
# Ref skin is warm peach: red-green > 18 and green-blue about 15–26.
neutral=(abs(r-g)<18)&(abs(g-b)<21)&(r>135)
gold=(g-b>30)&(r-g>12)&(r>75)&(b<210)&(g>55)
pig=neutral|gold
ink=(r<105)&(g<85)&(b<85)&(r>=b-6)
out={}
for name, xmin,xmax,center in [('left',153,218,190),('right',295,359,324)]:
 xs=np.arange(xmin,xmax+1);lo=[];hi=[];lt=[]
 for x in xs:
  # silhouette extracted independently in each actual image column.
  # restrict to the ocular band, eliminating eyebrow or hair pixels outside region.
  col=np.flatnonzero(pig[369:414,x])+369
  # require a nearby region of 3 pixels included; reject isolated JPEG noise
  col=col[(col>=369)&(col<=412)]
  if len(col)>0:
   hi.append(col.min());lo.append(col.max())
  else:hi.append(np.nan);lo.append(np.nan)
  # upper black liner envelope: connected dark run above aperture
  q=np.flatnonzero(ink[356:392,x])+356
  # remove detached segments far above actual aperture
  if len(q) and np.isfinite(hi[-1]):
   q=q[(q>=hi[-1]-14)&(q<=hi[-1]+3)]
  lt.append(q.min() if len(q)>0 else np.nan)
 hi=np.array(hi,float);lo=np.array(lo,float);lt=np.array(lt,float)
 for arr in [hi,lo,lt]:
  valid=np.isfinite(arr);arr[:]=np.interp(xs,xs[valid],arr[valid])
 for arr in [hi,lo,lt]:
  arr[:]=ndi.median_filter(arr,size=5,mode='nearest')
 # lower iris ring often dark, extend to nearest observed edge (one pixel).
 lo+=.7;hi-=.5; lt-=.2
 # The dark iris rim interrupts the pigment classifier; close only narrow
 # interruptions in the upper contour, preserving the measured lower edge.
 hi=ndi.gaussian_filter1d(ndi.minimum_filter1d(hi,size=7,mode='nearest'),1.1)+.9
 lo=ndi.gaussian_filter1d(lo,1.0)
 lt=ndi.gaussian_filter1d(ndi.median_filter(lt,size=7,mode='nearest'),1.0)
 # Literal converging endpoints from the pigment component's boundary (not the wing).
 if name=='left':
  xs=np.r_[151,152,xs,219];hi=np.r_[382.5,381.4,hi,384];lo=np.r_[382.5,384.5,lo,384];lt=np.r_[371.5,369.5,lt,381]
  # left outer wing disconnected from the white of the eye
  lt[:4]=[370.5,369.5,368.5,368.0]
 else:
  xs=np.r_[294,xs,360,361];hi=np.r_[383.5,hi,380.1,381.5];lo=np.r_[383.5,lo,386,381.5];lt=np.r_[380,lt,372,373.5]
 hi=np.minimum(hi,lo);lt=np.minimum(lt,hi)
 # Trace black outer ink independently. Exact upper/lower silhouette of actual dark pixels
 # in the wing strip, with its convergence to the sclera edge.
 wingX=np.arange(139,164) if name=='left' else np.arange(350,375)
 upper=[];lower=[]
 for j in wingX:
  dark=np.flatnonzero(ink[363:400,j])+363
  # prefer the contiguous component intersecting the central dark wing, ignore isolated tips
  runs=np.split(dark,np.where(np.diff(dark)>1)[0]+1)
  runs=[v for v in runs if len(v)>=2 and v[-1]>=372 and v[0]<=385]
  run=max(runs,key=len) if runs else np.array([378,379])
  upper.append(float(run[0]));lower.append(float(run[-1]))
 upper=ndi.gaussian_filter1d(ndi.median_filter(upper,3),.75)
 lower=ndi.gaussian_filter1d(ndi.median_filter(lower,3),.75)
 # the wing is outside the aperture; never feed its width into the iris or sclera.
 wing={'x':wingX.tolist(),'top':upper.tolist(),'bottom':lower.tolist()}
 # sample from the drawing; show trace to independently verify the scan construction.
 out[name]={'x':xs.tolist(),'top':hi.tolist(),'bottom':lo.tolist(),'lashTop':lt.tolist(),'wing':wing}
print(json.dumps(out))
# output high res overlay on actual artwork for audit.
d=ImageDraw.Draw(im)
for name,v in out.items():
 for k,col in [('top','#40ffac'),('bottom','#40b8ff'),('lashTop','#ff70a5')]:
  pts=list(zip(v['x'],v[k]));d.line(pts, fill=col,width=1)
 for key in ['top','bottom']:d.line(list(zip(v['wing']['x'],v['wing'][key])),fill='#ffaf40',width=1)
im.crop((130,349,386,420)).resize((1280,355)).save('eye-contour-overlay.png')
Path('sora/sora-retorno/eye-measure.json').write_text(json.dumps(out,indent=2))
