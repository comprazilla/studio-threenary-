from pathlib import Path
import json,numpy as np
from scipy import ndimage as ndi
P=Path('sora/sora-retorno/eye-measure.json');d=json.load(open(P))
for k,t in d.items():
 x=np.array(t['x'],float);top=np.array(t['top']);lo=np.array(t['bottom']);lt=np.array(t['lashTop'])
 # smooth JPEG quantization without introducing a generic ellipse. Boundary endpoints retained.
 top2=ndi.gaussian_filter1d(top,1.7);lo2=ndi.gaussian_filter1d(lo,1.65)
 top2[[0,-1]]=top[[0,-1]];lo2[[0,-1]]=lo[[0,-1]]
 # continuous upper lash band extending outward only as ink, not ocular aperture
 xx=np.arange(139,222) if k=='left' else np.arange(291,374)
 v=t['wing'];wx=np.array(v['x']);wu=np.array(v['top']);wl=np.array(v['bottom'])
 u=np.interp(xx,x,lt);b=np.interp(xx,x,top2)
 outside=(xx<x[0])|(xx>x[-1])
 # only outer-side region has wing; inner line converges naturally
 outer=(xx<x[0]) if k=='left' else (xx>x[-1])
 u[outer]=np.interp(xx[outer],wx,wu);b[outer]=np.interp(xx[outer],wx,wl)
 # inner tip: converge to the traced inner corner on dark eyeliner, retain 2 px.
 inner=outside&~outer
 if k=='left':
  u[inner]=np.interp(xx[inner],[219,221],[380,384]);b[inner]=np.interp(xx[inner],[219,221],[384,384])
 else:
  u[inner]=np.interp(xx[inner],[291,294],[384,380]);b[inner]=np.interp(xx[inner],[291,294],[384,384])
 # smooth continuous curve: deliberately retain endpoint and lower outline separate.
 u=ndi.gaussian_filter1d(u,2.2);b=ndi.gaussian_filter1d(b,1.7)
 # upper contour within actual aperture may never overlap beyond measured edge
 core=(xx>=x[0])&(xx<=x[-1])
 b[core]=np.minimum(b[core],np.interp(xx[core],x,top2)+.5)
 # outer black wing terminates into one point, avoids squared hard cut and jagged dark fins
 if k=='left':
  u[0]=378.5;b[0]=378.5;u[1]=375.9;b[1]=380.0
  u[-1]=384;b[-1]=384
 else:
  u[-1]=378.5;b[-1]=378.5;u[-2]=376.2;b[-2]=380
  u[0]=384;b[0]=384
 b=np.maximum(b,u)
 t.update(top=top2.tolist(),bottom=lo2.tolist(),liner={'x':xx.tolist(),'top':u.tolist(),'bottom':b.tolist()})
P.write_text(json.dumps(d,indent=2))
