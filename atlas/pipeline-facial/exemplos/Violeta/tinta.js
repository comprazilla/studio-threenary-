import dna from './DNA.json'
import * as T from 'three'
export function tinta(){
 const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=3072
 const c=canvas.getContext('2d');c.scale(3,3);let seed=77
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const R=dna.frente,base=dna.cores.pele
 c.fillStyle=base;c.fillRect(0,0,1024,1024)
 function poly(col,p,a=1){c.beginPath();for(let [x,y] of p)c.lineTo(x,y);c.closePath();c.globalAlpha=a;c.fillStyle=col;c.fill();c.globalAlpha=1}
 function dot(x,y,r,col,a=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.globalAlpha=a;c.fill();c.globalAlpha=1}
 function brush(col,p,a=.5,slope=.5,n=40){
  poly(col,p,a);c.save();c.clip()
  let xx=p.map(q=>q[0]),yy=p.map(q=>q[1])
  for(let i=0;i<n;i++){
   let x=Math.min(...xx)+rand()*(Math.max(...xx)-Math.min(...xx)),y=Math.min(...yy)+rand()*(Math.max(...yy)-Math.min(...yy)),d=3+rand()*26,h=rand()*2
   poly(rand()<.55?'#fff1e0':'#834256',[[x,y],[x+d*.25,y+d*slope*.25-h],[x+d,y+d*slope],[x+d*.5,y+d*slope*.5+h*.3]],.022+rand()*.042)
  }c.restore()
 }
 function glaze(x,y,w,h,col,a){
  c.save();c.translate(x,y);c.scale(w,h)
  let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00')
  c.globalAlpha=a;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function path(points){
  c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length-1;i++){let [x,y]=points[i],p=points[i+1];c.quadraticCurveTo(x,y,(x+p[0])/2,(y+p[1])/2)}c.lineTo(...points.at(-1))
 }
 function wash(points,col,amount=1){path(points);c.fillStyle=col;c.globalAlpha=amount;c.fill();c.globalAlpha=1}
 function line(points,col,w,a=1){path(points);c.lineWidth=w;c.strokeStyle=col;c.globalAlpha=a;c.stroke();c.globalAlpha=1}
 const col=dna.cores
 const light='#f8e4de', dark='#773d47', rose='#aa666d'
 c.save();c.translate(220,0)
 glaze(0,303,196,247,light,.46)
 glaze(0,392,138,73,dark,.48)
 glaze(0,586,155,116,rose,.28)
 brush('#f1e0d9',[[-135,172],[0,204],[123,163],[65,323],[0,386],[-63,324]],.19,-1,420)
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 brush(s<0?'#b7c2ec':'#997585',[[121,92],[211,165],[196,408],[162,352],[168,206]],.19,-2,230)
 brush('#997580',[[183,395],[157,488],[107,575],[23,679],[0,701],[85,653],[168,553]],.27,-1.5,220)
 brush('#ad6e71',[[171,433],[143,510],[122,563],[59,626],[95,531]],.24,-1.7,120)
 brush(light,[[51,466],[82,477],[161,426],[127,500],[58,559],[28,576]],.25,-1.2,240)
 glaze(55,485,72,47,'#bb6766',.26)
 glaze(90,411,109,72,'#682e39',.68)
 brush('#a36668',[[8,434],[37,382],[121,338],[167,351],[160,409],[107,450],[45,440],[31,460]],.49,-.53,180)
 brush('#773d46',[[22,443],[45,401],[112,377],[158,393],[120,428],[51,445],[32,460]],.46,-.31)
 brush('#60303a',[[50,434],[81,400],[120,382],[159,390],[123,387],[87,400]],.67)
 brush('#8b5058',[[51,441],[155,401],[137,439],[103,462],[77,471],[52,452]],.52)
 brush('#632e35',[[54,440],[156,402],[140,432],[118,447],[88,451],[65,446],[100,445],[129,430]],.76)
 line(R.palpebraInferior,'#40242b',4,.83)
 line([[59,444],[99,450],[120,443]],light,1.6,.52)
 brush('#ffebe4',[[41,451],[79,475],[115,457],[80,483],[58,474]],.36)
 poly('#412029',[[52,444],[67,425],[81,412],[174,392],[149,413],[76,429]])
 poly('#1d141b',[[54,442],[78,415],[174,393],[148,409],[101,420],[76,426]])
 line(R.palpebraSuperior,col.cilios,4)
 dot(58,441,2.3,'#eab3ae')
 brush(col.sobrancelha,R.sobrancelha,.94,-.5,120)
 for(let i=0;i<64;i++){
 let x=33+rand()*124,y=R.sobrancelha.findIndex(([u])=>u>=x),[a,b]=R.sobrancelha[y-1],[u,v]=R.sobrancelha[y],h=b+(x-a)*(v-b)/(u-a)+rand()*11
 poly(i%4?'#32191d':'#b2877f',[[x,h+4],[x+4,h],[x+9,h-6+(x-56)*.085]],.57)
 }
 glaze(20,502,22,82,'#a35960',.3)
 brush(rose,[[10,433],[29,456],[17,530],[26,554],[11,542]],.31,-2.1,65)
 brush('#96555a',[[11,443],[15,474],[10,538],[9,514]],.42)
 brush(light,[[0,433],[10,428],[7,521],[12,557],[0,565]],.28,3)
 brush('#ab6565',[[0,564],[11,560],[24,554],[28,560],[6,592],[0,595]],.53)
 brush('#7f4248',[[0,565],[19,557],[29,560],[8,578],[0,578]],.6)
 poly('#562b30',[[7,574],[12,564],[21,562],[18,567]])
 line([[21,538],[28,558],[26,562]],'#88444a',1.3,.63)
 brush('#fff1ee',[[0,530],[4,528],[6,556],[0,563]],.56)
 for(let i=0;i<115;i++)dot(6+rand()*88,461+rand()*53,rand()*1.28,'#793d45',rand()*.24)
 glaze(0,612,57,22,'#aa515b',.23)
 brush(col.boca,[...R.labio,...R.centro.slice().reverse()],1,.42,48)
 brush('#b86c77',[...R.centro,...R.inferior.slice().reverse()],.71,-.7,80)
 line(R.centro,'#562431',2.3)
 line([[7,616],[16,615],[23,616]],light,1.1,.62)
 dot(44,613,1.8,'#68333b')
 brush('#955959',[[0,628],[31,623],[44,642],[0,646]],.18)
 brush(light,[[0,646],[27,650],[12,681],[0,688]],.33)
 c.save();c.translate(0,430)
 poly('#cfbfc0',[[42,397],[165,395],[165,457],[42,457]])
 let [x,y,r]=R.iris
 dot(x,y,r,'#392533')
 dot(x,y,r-2,col.iris)
 glaze(x,y+12,20,21,'#e2bfd5',.67)
 for(let i=0;i<95;i++){let a=i*.182;line([[x+8*Math.cos(a),y+8*Math.sin(a)],[x+16*Math.cos(a),y+16*Math.sin(a)]],i%3?'#341535':'#fff7fd',rand(),.39)}
 dot(x,y-3,8,'#221927')
 brush('#482739',[[45,395],[169,393],[166,403],[91,429],[50,444]],.53)
 dot(x-7*s,427,2.3,'#f3f2ff');dot(x+6*s,431,.9,'#fff9ee')
 c.restore();c.restore()
 }
 c.restore()
 c.save();c.translate(340,0)
 glaze(201,435,47,85,'#8a4549',.7)
 brush('#77403e',[[177,429],[227,377],[224,455],[193,486],[211,451],[216,406],[187,440]],.54,1.3,110)
 brush('#703632',[[179,433],[195,452],[187,471],[198,484],[173,471]],.68)
 brush('#ecc4b4',[[182,420],[227,367],[231,377],[203,396]],.69)
 c.restore()
 for(let s of [-1,1]){
 let g=c.createLinearGradient(220+s*151,0,220+s*192,0)
 g.addColorStop(0,base+'00');g.addColorStop(1,base)
 c.fillStyle=g;c.fillRect(220,0,s*215,710)
 }
 let shade=c.createLinearGradient(0,571,0,751)
 shade.addColorStop(0,base);shade.addColorStop(.61,'#b18b89');shade.addColorStop(1,'#af8988')
 c.fillStyle=shade;c.fillRect(680,520,292,300)
 glaze(905,689,51,77,'#7a4146',.32)
 glaze(674,194,51,88,"#a36867",.64)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,uv:(x,y,z,m)=>[(m<=1?220+x:m===3?349+Math.abs(x)-.6*z:m===2?760-.7*z:m===5?470+Math.abs(x):810+.67*z)/1024,1-(y+(m===1?430:m===5?-230:0))/1024]}
}
