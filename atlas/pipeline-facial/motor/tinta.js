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
   poly(rand()<.55?'#fff1e0':'#834256',[[x,y],[x+d*.25,y+d*slope*.25-h],[x+d,y+d*slope],[x+d*.5,y+d*slope*.5+h*.3]],.045+rand()*.12)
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
 pintar({c,R,col,rand,brush,dot,glaze,line,wash,poly,base,dna})
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,uv:(x,y,z,m)=>[(m===0?198+x:m===3||m===5?295+Math.abs(x):770-z*.79)/1024,1-y/1024]}
}
import {pintar} from './pigmento.js'
