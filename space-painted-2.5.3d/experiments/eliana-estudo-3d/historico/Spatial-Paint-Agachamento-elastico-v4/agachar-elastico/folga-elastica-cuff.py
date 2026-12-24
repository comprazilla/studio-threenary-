"""Local elastic ease of the anterior cuff at high flexion.
2.5mm peak, continuous with pose, paired shell displacement.
This guards tiny contact at deep flexion without moving the body or globally
enlarging garment. Exact triangle contacts remain the acceptance criterion."""
import sys
from pathlib import Path
s=Path(sys.argv[1]).read_text();needle='if(p&&st.raise&&E>430&&E<650';assert s.count(needle)==1
s=s.replace(needle,'''if(h.name==="shorts"&&st.crouch){let nn=h.rest.length/6,k=(m/3%nn)*3,x0=h.rest[k]/zt,E0=Un-h.rest[k+1]/zt,z0=h.rest[k+2]/zt,elasticEase=Yt((E0-908)/20)*Yt((z0-88)/14)*Yt((Math.abs(x0)-35)/15)*Yt((135-Math.abs(x0))/20);De.y+=.0025*elasticEase*st.crouch**3}
if(p&&st.raise&&E>430&&E<650''')
Path(sys.argv[2]).write_text(s)
