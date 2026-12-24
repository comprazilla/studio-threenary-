"""Squat improvement preserving the approved neutral/raise/walk states.
Knees solved by IK with projected pole vector; shoes stay planted;
hips descend/back, lumbar tilt + counterbalanced arms, head stabilization,
joint-centered quaternion blending of knees instead of volume-losing LBS."""
import sys,re
from pathlib import Path
src=Path(sys.argv[1]);dst=Path(sys.argv[2]);s=src.read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a));s=s.replace(a,b)
# Increase squat depth, with hips back to counterbalance forward knees.
replace('(-128*st.crouch)','(-285*st.crouch)') if '(-128*st.crouch)' in s else replace('-128*st.crouch)*zt,-42*st.crouch*zt','-285*st.crouch)*zt,-155*st.crouch*zt')
# Arm forward and flex elbows during squat, otherwise same original swing.
replace('r=st.walk?Math.sin(st.walk)*.29*i:0,a=e.clone()', 'r=(st.walk?Math.sin(st.walk)*.29*i:0)-1.02*st.crouch,a=e.clone()')
replace('r+(st.walk?.2*Math.abs(Math.sin(st.walk)):0)).add(a)', 'r+(st.walk?.2*Math.abs(Math.sin(st.walk)):0)-.52*st.crouch).add(a)')
# Project preferred knee direction onto plane normal to actual hip-to-ankle
# line; gentle outward tracking with feet left at their rest position.
replace('d=me(0,p.z,-p.y).normalize(),E=r.clone()', 'd=st.crouch?me(i*.09*st.crouch,0,1):me(0,p.z,-p.y);d.addScaledVector(p,-d.dot(p)).normalize();let E=r.clone()')
# Preserve existing shoulder rig for arm raise and walk; include squat balance.
replace('(p||_)&&(st.raise||st.walk)){let R=', '(p||_)&&(st.raise||st.walk||st.crouch)){let R=')
replace('F=e?Math.sin(e)*.29*S:0;','F=(e?Math.sin(e)*.29*S:0)-1.02*st.crouch;')
# Fix trunk-arm composition. Prior trunk tilt was keyed to each vertex height;
# arms below waist didn't follow shoulders. Blend with actual arm ownership.
old='if(t){let R=Yt((962-E)/200),A=e?.045*Math.sin(e)*R:0,P=(.28*st.crouch+(e?.035:0))*R;'
new='if(t){let R=Yt((962-E)/200);if(st.crouch&&(p||_))R=Math.max(R,_?st.crouch:Gs[m/3]/255*st.crouch);if(st.crouch&&(h.feature||p&&E<428)){let neck=h.feature?1:Yt((428-E)/52);De.sub(l).applyAxisAngle(yl,-.41*st.crouch*neck).add(l)}let A=e?.045*Math.sin(e)*R:0,P=(.54*st.crouch+(e?.035:0))*R;'
replace(old,new)
# Add common joint pivot for the knee and quaternion interpolation.
replace('var _l=!1;function os()','var _l=!1,squatKneeQuat=new Ce(),squatKneeOffset=me();function os()')
replace('a=.52*st.head,o=Eh,l=$e(0,395,2),c=Math.min(1,st.open+st.surprise*.7);for(let h of Ti)',
'''a=.52*st.head,o=Eh,l=$e(0,395,2),c=Math.min(1,st.open+st.surprise*.7);
let kneeBlend={};if(st.crouch)for(let side of [-1,1]){let K=$e(side*63,1217,11);kneeBlend[side]={pivot:K,posed:K.clone().applyMatrix4(r[side][0]),q0:new Ce().setFromRotationMatrix(r[side][0]),q1:new Ce().setFromRotationMatrix(r[side][1])}}
for(let h of Ti)''')
replace('Mi.lerp(Qn,M),Qn.copy(Be).applyMatrix4(r[S][2]),Mi.lerp(Qn,v)',
'''Mi.lerp(Qn,M);if(st.crouch&&p&&M>0&&M<1&&kneeBlend[S]){let kb=kneeBlend[S];squatKneeQuat.copy(kb.q0).slerp(kb.q1,M);Mi.copy(squatKneeOffset.copy(Be).sub(kb.pivot).applyQuaternion(squatKneeQuat).add(kb.posed))}Qn.copy(Be).applyMatrix4(r[S][2]),Mi.lerp(Qn,v)''')
# Add a continuous squat cycle control, while retaining manual slider.
replace('<button id="walk">Andar</button>','<button id="walk">Andar</button><button id="squatCycle">Agachar</button>')
replace('var Oh=0;de("walk").onclick=','var squatStart=0,squatPlaying=!1;de("squatCycle").onclick=()=>{as=!1;bi=!1;st.walk=0;squatPlaying=!squatPlaying;squatStart=performance.now();de("squatCycle").textContent=squatPlaying?"Parar agachar":"Agachar";if(!squatPlaying){st.crouch=0;de("crouch").value=0;qs();os();Ke()}};var Oh=0;de("walk").onclick=')
replace('de("reset").onclick=()=>{as=!1,bi=!1;','de("reset").onclick=()=>{as=!1,bi=!1;squatPlaying=!1;de("squatCycle").textContent="Agachar";')
replace('de(i).oninput=t=>{as=!1,st[i]=+t.target.value/100,qs(),os(),Ke()}', 'de(i).oninput=t=>{as=!1;if(i==="crouch"){squatPlaying=!1;de("squatCycle").textContent="Agachar"}st[i]=+t.target.value/100,qs(),os(),Ke()}')
replace('de("walk").onclick=()=>{bi=!bi,','de("walk").onclick=()=>{squatPlaying=!1;st.crouch=0;de("crouch").value=0;de("squatCycle").textContent="Agachar";bi=!bi,')
replace('(bi||as)&&Ke()}de("status")','''(bi||as)&&Ke();if(squatPlaying){let phase=((i-squatStart)/4200)%1,v=phase<.38?Yt(phase/.38):phase<.55?1:phase<.93?1-Yt((phase-.55)/.38):0;st.crouch=v;de("crouch").value=Math.round(v*100);os();Ke()}}de("status")''')
# Expose pose joint metrics to tests (read only).
replace('stats:()=>Le.meshes.map','squatInfo:()=>({crouch:st.crouch,hipDropPx:285*st.crouch,hipBackPx:155*st.crouch,torsoPitchRad:.54*st.crouch,footTargets:[-54,54].map(x=>$e(x,1588,-16).toArray())}),stats:()=>Le.meshes.map')
dst.write_text(s)
print(dst, dst.stat().st_size)
