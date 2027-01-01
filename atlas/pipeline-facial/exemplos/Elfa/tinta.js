import dna from './DNA.json'
import * as T from 'three'
export function tinta(){
 const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=2304
 const c=canvas.getContext('2d');c.scale(3,3);let seed=77
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const R=dna.frente,base=dna.cores.pele
 c.fillStyle=base;c.fillRect(0,0,1024,768)
 function poly(col,p,a=1){c.beginPath();for(let [x,y] of p)c.lineTo(x,y);c.closePath();c.globalAlpha=a;c.fillStyle=col;c.fill();c.globalAlpha=1}
 function dot(x,y,r,col,a=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.globalAlpha=a;c.fill();c.globalAlpha=1}
 function brush(col,p,a=.5,slope=.5,n=40){
  if(p.length>=3 && Math.max(...p.map(q=>q[0]))>150)a*=.42
  poly(col,p,a);c.save();c.clip()
  let xx=p.map(q=>q[0]),yy=p.map(q=>q[1])
  for(let i=0;i<n;i++){
   let x=Math.min(...xx)+rand()*(Math.max(...xx)-Math.min(...xx)),y=Math.min(...yy)+rand()*(Math.max(...yy)-Math.min(...yy)),d=3+rand()*26,h=rand()*2
   poly(rand()<.55?'#ffe1ad':'#8d341f',[[x,y],[x+d*.25,y+d*slope*.25-h],[x+d,y+d*slope],[x+d*.5,y+d*slope*.5+h*.3]],.022+rand()*.042)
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
 c.save();c.translate(200,0)
 glaze(27,275,174,176,'#fff0db',.83)
 glaze(1,473,123,128,'#fff0dc',.9)
 glaze(1,585,54,30,'#ffefdf',.87)
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 glaze(119,449,53,37,'#ff9d93',.4)
 glaze(78,446,44,30,'#ffe4cb',.75)
 brush('#ef9987',[[144,416],[142,459],[112,488],[75,492]],.09,-.6,40)
 glaze(91,390,74,57,'#c76a55',.68)
 glaze(91,380,62,28,'#ab5341',.7)
 glaze(57,404,21,27,'#cd694f',.73)
 glaze(100,420,45,14,'#cf7352',.72)
 glaze(109,425,28,14,'#ed927b',.78)
 glaze(89,371,44,10,'#ffe4ca',.79)
 line([[44,404],[59,377],[81,368],[100,366],[124,373]],'#995949',1.6,.82)
 line([[47,402],[69,372],[95,369],[117,374]],'#fff0e1',2,.88)
 line(R.palpebraInferior,'#6e353c',2,.8)
 line([[47,417],[79,423],[102,424],[118,416]],'#ffddca',1.4)
 for(let j=0;j<8;j++){
 let x=93+j*3.7,y=422-(x-93)**2*.016
 line([[x,y],[x+3,y+5],[x+6,y+6]],'#67363a',.9,.77)
 }
 wash([[42,415],[47,396],[61,381],[78,371],[99,367],[116,369],[134,383],[144,383],[136,390],[128,391],...R.palpebraSuperior.slice().reverse()],col.cilios)
 line(R.palpebraSuperior,'#190f21',2.9)
 line([[58,387],[83,373],[112,373],[134,385]],'#252042',3,.93)
 for(let j=0;j<11;j++){
 let x=87+j*3.9,y=371+.005*(x-86)**2
 wash([[x-4,y+4],[x+4,y],[x+9,y-5-rand()*4],[x+5,y+3]],'#20152a',.96)
 }
 dot(45,414,1.6,'#fff5e4')
 glaze(72,349,58,14,'#dac1bb',.73)
 wash(R.sobrancelha,col.sobrancelha,.84)
 c.save();path(R.sobrancelha);c.clip()
 for(let j=0;j<155;j++){
 let x=36+rand()*110,y=359-(x-36)*.13+rand()*6
 line([[x,y],[x+7,y-14],[x+28,y-21]],j%2?'#a693ac':'#f8f6ff',.8,.53)
 }c.restore()
 glaze(16,474,12,29,'#ea9881',.36)
 c.restore()
 }
 glaze(-1,491,26,15,'#dc775d',.69)
 glaze(1,480,18,14,'#ffc3a3',.88)
 glaze(1,464,9,33,'#fff3df',.79)
 glaze(2,474,4,4,'#ffffff',1)
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 glaze(11,490,6,3,'#a24b3b',.87)
 wash([[6,494],[10,487],[16,490],[14,491],[10,491]],'#873928',.86)
 c.restore()
 }
 const mirror=p=>[...p.slice(1).reverse().map(([x,y])=>[-x,y]),...p]
 glaze(0,532,45,16,'#ff9d85',.66)
 wash([...mirror(R.labio),...mirror(R.centro).reverse()],col.boca,.84)
 wash([...mirror(R.centro),...mirror(R.inferior).reverse()],'#ffbba6',.76)
 line(mirror(R.centro),'#923c30',1.5,.91)
 for(let s of [-1,1])glaze(s*35,531,6,3,'#8c3828',.85)
 glaze(0,543,19,6,'#ffdbca',.84)
 glaze(1,553,23,5,'#d48069',.39)
 line([[-10,538],[-4,539],[6,538]],'#fff7ec',1.2)
 c.restore()
 for(let s of [-1,1]){
 c.save();c.translate(200,300);c.scale(s,1);c.fillStyle='#fffafa';c.fillRect(30,352,115,95)
 let [x,y,r]=R.iris
 glaze(117,385,27,25,'#696583',.68)
 glaze(45,408,19,19,'#f1ab9b',.82)
 dot(x,y,r+1,'#101832');dot(x,y,r-1,col.iris)
 glaze(x,412,27,24,'#29aeff',1)
 for(let i=0;i<190;i++){
 let angle=rand()*6.283,rad=10+rand()*8,pt=(d,t)=>[x+d*Math.sin(angle+t),y+d*Math.cos(angle+t)]
 poly(i%2?'#0c347b':'#66dfff',[pt(rad,0),pt(23,.02),pt(22,.072)],.12+rand()*.26)
 }
 glaze(x,417,23,12,col.reflexo,.95)
 dot(x,y-2,9,'#041637');dot(x,y-1,6,'#081e55')
 glaze(x,378,56,29,'#02091e',.96)
 dot(x+s*9,y-8,3.9,'#fafbff');dot(x-s*2,y+2,1.7,'#438fea');dot(x-s*12,y+9,1.15,'#d3fbff')
 c.restore()
 }
 // Cavité de l'oreille et crête de l'hélix
 c.save();c.translate(286,0)
 glaze(193,407,53,69,'#c9604c',.84)
 wash([[150,431],[166,395],[188,375],[236,351],[317,318],[419,280],[284,342],[227,400],[196,429],[156,449]],'#ce6652',.51)
 line([[176,394],[200,367],[274,338],[407,285]],'#a74736',3,.6)
 line([[168,374],[217,346],[324,309],[407,284]],'#fff3df',5,.64)
 glaze(183,403,29,36,'#a34236',.84)
 wash([[156,452],[177,430],[202,430],[230,392],[211,365],[248,348],[226,387],[272,349],[211,431],[181,448]],'#ffcfb7',.85)
 line([[150,467],[185,452],[240,410],[334,340]],'#fff2dc',4,.66)
 c.restore()
 glaze(895,553,102,75,'#b9634b',.66)
 glaze(938,590,61,44,'#ad513c',.76)
 glaze(498,159,64,57,"#e39782",.29)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,uv:(x,y,z,m)=>[(m<=1?200+x:m===2?741-z:m===3?286+Math.abs(x):m===5?286+Math.abs(x):848+.68*z)/1024,1-(y+(m===1?300:m===5?-250:0))/768]}
}
