from pathlib import Path
import json,numpy as np
from scipy.ndimage import gaussian_filter1d,median_filter
from scipy.interpolate import PchipInterpolator,UnivariateSpline
p=Path('sora/sora-retorno/eye-measure.json')
d=json.load(open(p))
for name,t in d.items():
 v=t['liner'];x=np.asarray(v['x'],float);top=np.asarray(v['top']);bot=np.asarray(v['bottom'])
 raw=top.copy()
 # Fit a regularized spline to the measured main ink envelope. Small isolated
 # lash tips removed from the band and represented as separate pointed strokes.
 top=gaussian_filter1d(median_filter(top,5),2.5)
 ax=np.asarray(t['x']);a=np.asarray(t['top'])
 # Ensure that liner's lower edge meets the aperture continuously; corner is
 # a dark tapered triangle outside the white, not a discontinuous black block.
 inside=(x>=ax[0])&(x<=ax[-1]);bot[inside]=np.interp(x[inside],ax,a)
 if name=='left':
  outer=x<ax[0];bot[outer]=PchipInterpolator([139,145,151],[378.5,381.8,a[0]])(x[outer])
  top[0]=bot[0];top[1]=(top[1]+top[0])*.5
  inner=x>ax[-1];bot[inner]=np.interp(x[inner],[219,221],[a[-1],384]);top[-1]=bot[-1]
 else:
  outer=x>ax[-1];bot[outer]=PchipInterpolator([361,367,373],[a[-1],382.0,378.5])(x[outer])
  top[-1]=bot[-1];top[-2]=(top[-2]+top[-1])*.5
  inner=x<ax[0];bot[inner]=np.interp(x[inner],[291,294],[384,a[0]]);top[0]=bot[0]
 # upper line cannot have sudden sharp teeth, bottom stays on actual opening.
 top=np.minimum(bot,np.maximum(top,bot-11.5))
 v.update(top=top.tolist(),bottom=bot.tolist())
p.write_text(json.dumps(d,indent=2))
