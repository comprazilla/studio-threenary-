"""Collision-safe common angular fold about hip axis in squat.
Monotonic angular mapping of the front/back sectors avoids the crossing
of neighboring layers caused by separate linear blend skinning. Same map
is applied to upper-thigh skin and shorts. Preserve original limb chains
outside this region and smoothly blend to their transforms at boundaries."""
import sys
from pathlib import Path
s=Path(sys.argv[1]).read_text()
needle='let kneeBlend={};if(st.crouch)for(let side of [-1,1])'
assert s.count(needle)==1
s=s.replace(needle,'''let hipFoldAngle=0;if(st.crouch){let v=me(0,1,0).transformDirection(r[1][0]);hipFoldAngle=Math.atan2(v.z,v.y)}let kneeBlend={};if(st.crouch)for(let side of [-1,1])''')
needle='if(p&&st.raise&&E>430&&E<650'
assert s.count(needle)==1
s=s.replace(needle,'''if(st.crouch&&((h.name==="shorts")||(p&&Gs[m/3]<70&&E>640&&E<1160))){let hipY=(Un-931)*zt,hipZ=-2*zt,dy=Be.y-hipY,dz=Be.z-hipZ,rho=Math.hypot(dy,dz),phi=Math.atan2(dz,dy),pelvisAngle=.54*st.crouch,tFold=Math.abs(phi)/Math.PI,tElastic=tFold-.32*Math.sin(2*Math.PI*tFold)/(2*Math.PI),angle=pelvisAngle+(hipFoldAngle-pelvisAngle)*tElastic,ph=phi+angle;
 let blend=Yt((E-640)/130)*Yt((1160-E)/240);
 Qn.set(Be.x+n.x,hipY+n.y+rho*Math.cos(ph),hipZ+n.z+rho*Math.sin(ph));
 // Smoothly preserve the down-leg lateral knee tracking near the end.
 Qn.x=De.x;De.lerp(Qn,blend)
}if(p&&st.raise&&E>430&&E<650''')
# abduction to clear arm/axilla not altering rest
s=s.replace('s=st.raise*1.48*i,r=(st.walk?','s=(st.raise*1.48+.12*st.crouch)*i,r=(st.walk?')
s=s.replace('P=st.raise*1.48*S,F=(e?','P=(st.raise*1.48+.12*st.crouch)*S,F=(e?')
Path(sys.argv[2]).write_text(s)
