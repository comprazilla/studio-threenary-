const {sin,cos,asin,acos,sqrt,atan2,abs,PI,max,min}=Math, TAU=PI*2
const clamp=(x,l=0,h=1)=>min(h,max(l,x))
function ease(l,r,t){let x=clamp((t-l)/(r-l));return x*x*(3-2*x)}
const bump=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t))
export const expressions={
 'Neutra':{},'Sorriso':{joy:.86,jaw:.44},'Surpresa':{wow:1,jaw:.97,round:1},'Firme':{angry:1,gaze:.58,skew:.2},'Triste':{sad:1,gaze:.38},'Piscar E':{br:1,joy:.48,skew:-.78},'Piscar D':{bl:1,joy:.57,skew:.9},'Bico':{round:1,jaw:.13},'Franzir nariz':{nose:1,angry:.56,skew:.19},'Olhos fechados':{bl:1,br:1},'Fala':{wow:.18}
}
export const actions=['Cena','Repouso','Respirar','Caminhar','Acenar','Erguer braços','Agachar','Pose em A']
const channels=['joy','wow','angry','sad','bl','br','look','gaze','jaw','skew','round','nose']
export const blank=()=>Object.fromEntries(channels.map(k=>[k,0]))
function talk(e,t){
 let open=.5+.5*sin(16*t+.73*sin(6.1*t))
 e.jaw=.1+.86*open;e.round=.24+.24*sin(8*t);e.skew=.21*sin(5*t)
}
export function recipe(t,s){
 const e=Object.assign(blank(),expressions[s.expr]),scene=s.act==='Cena',walking=s.act==='Caminhar',still=s.act==='Pose em A',hold=s.act==='Repouso'
 const u=t%8,p=t*TAU/1.26
 let wave=s.act==='Acenar'?bump(t%4.6,.15,1,3.34,4.4):0,turn=0,nod=0,tilt=0
 if(s.expr==='Fala')talk(e,t)
 if(scene){
  let hear=bump(u,.61,.98,2.32,3),spot=bump(u,1.3,1.79,3.07,3.96)
  wave=bump(u,3.15,4.05,5.74,6.83)
  turn=.52*spot-.15*bump(u,3.2,3.93,5.8,6.7)
  nod=.11*hear-.1*bump(u,2.62,3.32,3.54,4.05)+.043*sin(u*6)*wave
  tilt=.11*hear-.14*wave
  if(s.expr==='Neutra'){
   e.look=.85*bump(u,.41,.55,1.2,1.9)-.72*bump(u,2.27,2.48,3.04,3.73)+.35*wave
   e.skew=.74*hear;e.wow=.76*hear;e.joy=.89*bump(u,2.71,3.5,6.1,7.45)
   e.jaw=.36*hear+.38*e.joy;e.round=.76*hear
   if(u>4&&u<5.36){
    let v=bump(u,4,4.25,5.13,5.36),f={};talk(f,u)
    e.jaw+=(f.jaw-e.jaw)*v;e.round+=v*f.round
   }
   e.bl=bump(u,5.46,5.57,5.72,5.94)
  }
 }
 if(!still&&!hold){
 let b=scene?max(bump(u,1.02,1.13,1.16,1.3),bump(u,2.56,2.63,2.68,2.81),bump(u,6.73,6.83,6.89,7.04)):bump(t%3.63,2.65,2.73,2.79,2.97)
 e.bl=max(e.bl,b);e.br=max(e.br,b)
 }
 e.look=clamp(e.look+s.look,-1,1)
 let breath=still||hold?0:sin(t*TAU/3.85)
 let squat=s.act==='Agachar'?.5-.5*cos(t*TAU/3.6):0,arms=s.act==='Erguer braços'?.5-.5*cos(t*TAU/4.4):0
 return {e,squat,arms,grip:s.grip||0,wave,turn:turn+s.turn,nod,tilt,breath,p,walking,still,t}
}
// Cobre II · movimento.js. Relógio em segundos, independente da velocidade do corpo.
export const cenaCobre=t=>recipe(t,{act:'Cena',expr:'Neutra',turn:0,look:0})
export function interpretar(p,e){
 Object.assign(p,{cobre:e,blink:0,smile:e.joy,gaze:e.look})
}
// Coordenadas locais em mm com y descendente, relativas ao centro dos olhos.
export function relevo(mesh,coords,mouth,unit=1){
 const g=mesh.geometry,a=g.attributes.position,rest=a.array.slice(),rows=[]
 for(let i=0;i<a.count;i++){
  const [x,y,z]=coords(i),u=Math.abs(x),f=ease(25,62,z)
  if(!f||y< -25||y>mouth+52)continue
  const lip=y-mouth,eye=Math.exp(-((u-33)**2/177+y*y/47))
  rows.push([i,unit*f*ease(-12,19,lip),unit*f*Math.exp(-(lip*lip/112+u*u/284)),unit*f*Math.exp(-((u-27)**2/261+(lip+18)**2/781)),unit*f*eye,x<0,unit*f*Math.exp(-((lip+24)**2/212+u*u/271))])
 }
 return e=>{
  for(const [i,j,l,c,b,left,n] of rows){
   let k=3*i
   a.array[k+1]=rest[k+1]-j*9*e.jaw+c*3.5*e.joy+n*4*e.nose
   a.array[k+2]=rest[k+2]-j*3.6*e.jaw+l*4.6*e.round-b*1.7*(left?e.bl:e.br)
  }
  a.needsUpdate=true
 }
}
