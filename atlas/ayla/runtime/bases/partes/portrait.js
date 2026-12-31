// Projected pigments in millimetres. Origin at bridge. The caller owns the skin layer.
export function paint(ctx,p) {
 const c=ctx, i=p.i, f=i<3, q=p.cobre, s=p.smile||0, n=p.nose, w=p.nw
 let seed=102+i*104
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const grad=(g,cols)=>{cols.forEach((v,j)=>g.addColorStop(j/(cols.length-1),v));return g}
 const lin=(x,y,X,Y,...cols)=>grad(c.createLinearGradient(x,y,X,Y),cols)
 const path=(d,col,t=0)=>{let q=new Path2D('M'+d);if(t){c.strokeStyle=col;c.lineWidth=t;c.stroke(q)}else {c.fillStyle=col;c.fill(q)}return q}
 function oval(x,y,a,h,col,rot=0){
  c.beginPath();c.ellipse(x,y,a,h,rot,0,Math.PI*2);c.fillStyle=col;c.fill()
 }
 function wash(x,y,a,h,col,rot=0){
  c.save();c.translate(x,y);c.rotate(rot);c.scale(a,h)
  oval(0,0,1,1,grad(c.createRadialGradient(0,0,0,0,0,1),[col,col.slice(0,7)+'00']));c.restore()
 }
 const upper=['#472016','#231429','#25141b','#24151a','#764634','#1e1016'][i]
 const iris=['#ae4b10','#7649ae','#438b71','#187795','#558282','#a56a24'][i]
 const fire=['#ffbe3f','#fac4ff','#c1ffa7','#85eafd','#d6fbe1','#ffcf75'][i]
 const ink=['#441d1d','#2c1829','#28121d','#341c19','#653229','#221119'][i]
 const lips=['#bd4831','#ac485e','#a64e53','#ad6145','#bc6750','#904440'][i]
 c.save();c.lineJoin='round';c.lineCap='round'
 if(i===3||i===5){
  // Cool stubble fading under cheek and chin
  wash(0,p.mouth+24,65,30,i===3?'#231b28b0':'#170f22be')
  wash(0,p.mouth+34,44,23,'#140f1bbc')
  for(let j=0;j<710;j++){
   const x=100*(r()-.5),a=Math.abs(x),y=p.mouth+13+31*r()-.009*a*a
   if(y>p.mouth+39-.008*a*a)continue
   path(x+' '+y+'l'+(x/26+r()-.4)+' '+(r()*3+1),'#1c14283a',.24+r()*.54)
  }
 }
 for(let side of [-1,1]){
  const b=q?(side>0?q.br:q.bl):p.blink||0
  c.save();c.scale(side,1)
  let x=p.eye,h=p.eh*(1+.18*(q?.wow||0)),a=p.ew,t=p.tilt,ang=Math.atan(-t/a)
  wash(x+4,22,29,17,f?'#d7413a50':'#c4443532',-.3)
  wash(x+8,18-s*2,17,6,'#ffcf8845',-.32)
  path(''+(x-6)+' 19l14 -6 13 -1 -17 5 -5 4','#ffddb02a')
  wash(x+1,-6,30,20,'#59203359',-.13)
  wash(x,7,23,7,'#a537324c',-.14)
  if(i===0||i===4||i===2){
   for(let j=0;j<(i===0?71:26);j++){
    let z=4+r()*48,y=16+(r()+r()-1)*10+Math.sin(z/14)*3
    oval(z,y,.33+r()*.94,.28+r()*.66,i===2?'#30101777':'#87332064',r())
   }
  }
  if(i===1&&side===1||i===5&&side===-1)oval(x+7,15,1.1,.95,'#311919ba')
  if(i===3||i===5){
   wash(41,p.mouth+4,19,38,'#170f2272',.52)
   for(let j=0;j<190;j++){
    let u=27+r()*27,v=p.mouth-10+(46-u)*.9+r()*22
    path(u+' '+v+'l'+(r()+.4)+' '+(r()*2+1),'#140d184a',.35+r()*.5)
   }
  }
  // Brow, orbital planes and lashes in local coordinates
  c.save();c.translate(x,0);c.rotate(ang);c.scale(a/18,1)
  const rise=[7,3,10,1,4,5][i],yy=[-19,-20,-17,-16,-20,-17][i]+b*1.4-s*1.8+(side===1?-1:0)
  c.save();c.translate(0,yy-(q?5*q.wow+side*4*q.skew:0));c.scale(1,[.95,.82,1.08,1.55,1.18,1.5][i])
  wash(0,1,30,9,'#4a191747')
  path('-21 2 Q-17 -4 6 '+(-rise)+' Q13 '+(-rise-.4)+' 23 '+(3-rise*.46)+' L12 '+(5-rise)+' Q8 '+(4-rise)+' -9 4 L-19 6Z',lin(-21,0,22,0,upper+'80',upper,upper,upper+'a2'))
  for(let k=0;k<26;k++){
   let q=-21+r()*37,y=3-(q+21)/32*rise+r()*3-1.5
   path(q+' '+y+'l'+(2.2+(q+21)*.08)+' '+(-4+(q+21)*.16),k%4?upper+'99':'#eca16f55',.3+r()*.52)
  }
  if(i===3&&side===1){path('8 -6l-3 15 2 -1 3 -15',p.skin+'c0')}
  c.restore()
  const open=1-b,up=-h*open*1.4+4*b,bot=h*(1.22-.2*s)*open+4*b
  const top='-18 1 C-9 '+(up+1)+' '+(4+(i===1?5:1))+' '+(up-1)+' 18 0'
  const lower=' C10 '+bot+' -5 '+(bot+1)+' -18 1'
  path('-16 -3 Q-3 '+(up-10)+' 17 -5',ink+'71',f?.83:1.15)
  path('-10 -5 Q-4 '+(up-6)+' 8 '+(up*.77-3),'#ffddaa78',1.15)
  if(open>.02){
   c.save()
   c.clip(path(top+lower,lin(0,-h,0,h,'#8c6a6c','#f6e6d7','#fff7e5')))
   let cx=-1.3+side*(p.gaze||0)*5,cy=-.6,rad=[8.25,8.5,8.3,6.7,7,7.45][i]*18/a
   c.translate(cx,cy);c.rotate(-ang);c.scale(rad,rad*a/18)
   oval(0,0,1.07,1.07,'#221821')
   oval(0,0,.94,.94,lin(0,-1,0,.98,'#14101b',iris,fire))
   for(let k=0;k<42;k++){
    let u=k*.15,co=Math.cos(u),si=Math.sin(u)
    path(co*.51+' '+si*.51+'L'+co*(.61+r()*.32)+' '+si*(.61+r()*.32),k%3?'#25142061':fire+'a0',.037)
   }
   oval(0,-.05,.49,.58,'#130f1a')
   oval(0,-.74,1.04,.57,'#1a10294d')
   oval(-side*.32,-.38,.225,.21,'#fffcf1')
   oval(side*.51,.35,.1,.09,'#fffde7')
   c.restore()
   path('18 0'+lower,ink+'9d',.69)
   path('-12 '+(h*.72*open+1)+'q8 3 16 1','#ffdda57a',1)
   path('4 '+(h*open+3)+'q8 -1 13 -6',ink+'6f',.76)
  }
  const thick=f?3.25:1.95
  path(top+'l'+(f?6:3)+' '+(f?-3:-1.5)+' Q19 -2 16 -4 C6 '+(up-thick)+' -7 '+(up-thick)+' -18 1',upper)
  path(top, '#1f0e17', f?1.24:.95)
  if(f)for(let k=0;k<5;k++){
   let xx=9+k*1.9,y=up*(18-xx)*.074
   path(xx+' '+y+'q3 -1 5 -4 q-1 4 -6 5',upper)
  }
  c.restore()
  // Alar wings, nostrils and philtrum
  c.save();c.translate(0,n);c.scale(w/15,1)
  wash(9,-2,9,5,'#93362676')
  wash(6,-14,6,16,'#84312443',-.18)
  path([0,1,4].includes(i)?'4 1 Q6 -2 10 -1 Q8 0 7 1 L4 2':'3 1 Q7 -4 11 -2 Q10 0 7 1 L3 2',ink+'dc')
  path('12 -10 Q18 -4 11 0 Q16 -4 12 -10','#58221975')
  path('0 3l6 -3 6 -1 -9 5 -3 .4','#75271d52')
  path('9 -5l3 -2 1 2 -2 1','#ffd69c6e')
  c.restore()
  c.restore()
 }
 wash(0,n-6,16,11,'#d04a2a56')
 wash(0,n-9,7,4,'#ffeacb73')
 path('-4 '+(n-9)+'l3 -1 5 1 -5 1','#fff1d2a6')
 path('-2 4l1 14 2 4 -1 -16','#ffdfa833')
 wash(0,(n+p.mouth)/2,3,8,'#853b343a')
 // Tapered lip silhouette and cupid's bow
 c.save();c.translate(0,p.mouth);c.scale(p.mw*(1+.09*s-.32*(q?.round||0))/24,[.96,.93,1.24,.79,.74,1.04][i])
 const y=-5*s+[-.6,-1.1,.18,1,.32,.78][i]
 wash(0,11,16,5,'#65202a66')
 const seam='-24 '+y+(f?' Q-15 1 -7 -1 Q-2 -1 0 .5 Q3 -1 7 -1 Q15 1 24 ':' L-7 -.6 L.5 .25 L6 -.5 L24 ')+y
 path(seam+'Q13 -2 7 -5 Q4 -7 0 -4 Q-5 -7 -8 -5 Q-16 -2 -24 '+y,lin(-23,0,23,0,ink,lips,ink))
 path(seam+'Q14 4 10 7 Q0 12 -10 7 Q-15 4 -24 '+y,lin(0,0,0,9,lips,['#f58867','#ed888b','#d0726d','#c47752','#de8868','#a35d4a'][i],lips))
 path(seam,ink,f?1.35:1.12)
 if(q&&q.jaw>.01){
  const h=12*q.jaw,w=16-q.round*5
  path('-'+w+' 0 Q0 '+(-h*.48)+' '+w+' 0 Q0 '+h+' -'+w+' 0',ink)
 }
 if(!q&&s>.05)path('-17 -1 Q0 '+(s*1)+' 17 -1 Q0 '+(s*10)+' -17 -1',ink)
 if(!q&&s>.29)path('-15 -.6 Q0 .35 15 -.6 Q0 '+(s*6)+' -15 -.6','#fff2da')
 path('-10 '+(4+(q?.jaw||0)*4)+'l4 -.7 8 .7 -7 .8',f?'#fff0cdb4':'#fff0cd53')
 for(let k of [-1,1])oval(23*k,y,1.8,1,ink+'be')
 c.restore()
 c.restore()
}
