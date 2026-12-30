// Fine gouache passes in local coordinates on the facial field
export const sheet=document.createElement('canvas')
sheet.width=1024;sheet.height=896
const g=sheet.getContext('2d')
const path=(c,s,a=1)=>{g.globalAlpha=a;g.fillStyle=c;g.fill(new Path2D(s));g.globalAlpha=1}
function dot(c,x,y,w,h=w){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
export function face(e,t){
 g.resetTransform();g.clearRect(0,0,1024,896);g.scale(5,5);g.translate(102.4,-106)
 const grin=e==1?1:e==7?.5+.5*Math.sin(t*1.8):0,shock=e==6?1:e==7?Math.max(0,Math.sin(t*1.8+3.14)):0
 for(let s of [1,-1]){
 g.save();g.scale(s,1)
 const blink=e==2||e==3&&s==1||e==4&&s==-1?1:e==7?Math.pow(Math.max(0,Math.cos(2.5*t)),60):0
 path('#bf6950','M54 180L67 160L58 201L38 224L52 199L36 203Z',.22)
 path('#f98169','M15 195L36 182L63 182L50 196L44 196L42 202Z',.27)
 path('#c87958','M18 192L40 186L56 186L29 191L33 189Z',.72)
 path('#b45e49','M11 169L15 152L28 148L52 150L62 158L38 156L19 162Z',.32)
 path('#c98764','M23 154L43 148L57 153L41 152L27 157Z',.58)
 path('#8d432c','M17 170Q29 151 54 161Q30 154 17 170',.74)
 for(let i=0;i<34;i++){
 let x=7+Math.abs(Math.sin(34.46*i+s)*50),y=191+Math.sin(i*16.145)*6+(i%4)*2
 dot(i%4?'#a7563e99':'#803924ae',x,y,.4+(i%6)*.135,.5+i%4*.19)}
 g.save();g.translate(0,-shock*6+grin*1.4);g.translate(36,148);g.rotate(e==5?.23:0);g.translate(-36,-148)
 path('#301710','M11 159L14 152L19 148Q38 143 47 143L61 151L47 148L25 153L17 154Z')
 path('#512416','M17 150L34 146L46 145L31 149L27 148L24 151Z')
 path('#34190f','M12 158L10 151L16 155L15 149L21 154Z')
 g.restore()
 let opening=1.13*(1-blink)*(1+shock*.18)
 g.save();g.translate(0,179);g.scale(1,Math.max(.002,opening));g.translate(0,-179)
 let eye='M17 179Q26 161 42 165L55 168Q48 184 35 184Q24 184 17 179Z'
 g.save();g.clip(new Path2D(eye))
 path('#fff5e9',eye)
 let x=35.8;g.translate(x,0);g.scale(.925,1);g.translate(-x,0)
 dot('#321008',x,173,10.3,10.9)
 let gradient=g.createLinearGradient(0,165,0,183)
 gradient.addColorStop(0,'#1e0c05');gradient.addColorStop(.45,'#76391b');gradient.addColorStop(1,'#c57532')
 dot(gradient,x,173,8.9,9.8)
 for(let i=0;i<14;i++){let a=i*.2;dot('#ffb54d66',x+7*Math.cos(a),173+7*Math.sin(a),.42,1.15)}
 dot('#170908',x,171,5.4,6.4)
 path('#431634','M16 177L16 159L55 161L54 175Q35 162 16 177',.32)
 dot('#fffaf1',x-s*4,169,2.35);dot('#ffe8ff',x+s*4,177,.97)
 g.restore()
 path('#8c3830','M19 181Q42 190 53 171Q45 190 19 181',.84)
 path('#d08864','M23 184Q38 189 47 182L39 187Z')
 g.restore()
 
 g.save();g.translate(0,180);g.scale(1,Math.max(.01,opening));g.translate(0,-180)
 path('#2c101b','M16 180 Q27 158 44 163 L54 165 L60 162 L55 168 L58 170 L50 170 Q32 159 17 181Z')
 path('#32101e','M39 164L49 161L47 165L55 162L53 167Z')
 g.restore()
 if(opening<.96)path('#2e121f','M16 180Q37 179 53 174L59 171L55 176L58 177Q36 182 16 181Z',1-Math.min(1,opening))
 path('#a4533a','M4 181L7 186L8 200L13 209L9 207L5 199Z',.41)
 path('#ae4a33','M0 214L12 211L10 215L0 218Z',.75)
 path('#6f3024','M4 215Q8 212 12 213L9 215Z')
 path('#ecab80','M10 209L13 209L12 211L9 211Z')

 g.restore()
 }
 path('#ffe2bd','M-6 207L-2 204L4 206L0 208Z')
 path('#d6936b','M-4 201L-3 183L0 193L-1 201Z',.76)
 // A single curved seam shared by both lips, including the smile.
 const width=23+grin*4-shock*9, lift=1.6+grin*7-shock*2
 const seam=u=>233.4-lift*u*u+.68*Math.exp(-u*u*40)
 const gap=u=>shock*4.2*(1-u*u)**1.8
 const top=u=>seam(u)-gap(u)
 const bottom=u=>seam(u)+gap(u)
 function strip(fill,a,b){
  g.beginPath()
  for(let i=0;i<=80;i++){const u=i/40-1;g.lineTo(u*width,a(u))}
  for(let i=80;i>=0;i--){const u=i/40-1;g.lineTo(u*width,b(u))}
  g.closePath();g.fillStyle=fill;g.fill()
 }
 const tones=(a,b,c)=>{const m=g.createLinearGradient(-width,0,width,0)
 ;[a,b,c,b,a].forEach((v,i)=>m.addColorStop(i/4,v));return m}
 strip(tones('#884133','#ab4937','#b85440'),u=>top(u)-(1-u*u)**2*(5.6+2.3*Math.exp(-((Math.abs(u)-.29)**2)/.027)-grin),top)
 strip(tones('#903f32','#c35c45','#d87557'),bottom,u=>bottom(u)+(1-u*u)**2*(7.6-grin*1.6))
 strip(shock>.01?'#722f2a':'#602020',u=>top(u)-.84*(1-u*u),u=>bottom(u)+.75*(1-u*u))
 g.save();g.translate(0,bottom(0)+2.5-grin*.5)
 path('#f8a57c','M-8 0Q-3 1 3 0L0 1Q-4 1.7 -8 0',.75)
 g.restore()
}
