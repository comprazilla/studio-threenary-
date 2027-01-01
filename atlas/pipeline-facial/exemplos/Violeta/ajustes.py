def ajustar(v,F,M,w,tan,back):
 import numpy as np
 from refinar import smooth
 x,y,z=v.T
 # Fit the vault, then restore the image-space dimensions of the eyelids
 r=np.sqrt((x/201)**2+((z+19)/239)**2+((y-268)/212)**2)
 k=smooth((234-y)/126)*(1/r-1);x+=x*k;y+=(y-268)*k;z+=(z+19)*k
 t=np.clip(y,110,516);u=np.hypot(x/w(t),(z-tan(t))/(tan(t)-back(t)))
 gain=smooth((y-144)/70)*smooth((521-y)/62)*smooth((tan(t)-z)/78)*(1/np.maximum(.5,u)-1)
 gain*=smooth((abs(z)-75)/45)
 gain[np.unique(np.array(F)[np.isin(M,[3,5])])]=0
 x+=x*gain;z+=(z-tan(t))*gain
 wt=smooth((z-68)/40)*smooth((85-abs(abs(x)-104))/31)*smooth((76-abs(y-426))/51)
 x+=np.sign(x)*wt*(abs(x)-104)*.047
 y+=wt*(y-426+.306*(abs(x)-104))*.061
 x+=np.sign(x)*4.15*smooth((abs(x)-50)/55)*np.exp(-((y-585)/36)**2)*smooth((z+24)/60)
 y-=wt*.039*(abs(x)-97)
 x+=np.sign(x)*wt*(abs(x)-104)*.034
 z-=15*smooth((y-634)/64)*smooth((z-120)/68)
