import {olhar} from './identidade.js'
export function pintar(g,p){
 const q=p.cobre||{},j=q.joy||0,m=q.jaw||0,k=q.skew||0
 const ink=(c,t)=>{g.fillStyle='#'+c;g.fill(new Path2D('M'+t))}
 ink('e1aa8885','-72 -60L-5 -86 -51 -20 -48 12 -65 30Z')
 ink('ffebd795','-38 -22L-2 -79 49 -32 24 -29 6 -14 -20 -12Z')
 ink('bd825960','-74 -5L-45 35 -17 83 -50 69Z')
 ink('ffefd9a0','8 15L59 8 48 46 25 72 14 60Z')
 ink('ae715d8c','-58 53L-24 83 0 101 -25 93Z')
 ink('fff1d17a','-17 83L14 79 22 86 4 98 -9 94Z')
 for(const s of [-1,1]){
  g.save();g.scale(s,1)
  ink('994f32a1','10 -12L22 -21 60 -22 68 -11 48 3 22 10Z')
  ink('60271785','12 -11L27 -18 54 -18 24 0 13 10Z')
  ink('b5694970','16 7L47 9 61 1 41 18 26 16Z')
  ink('ffebcfa1','22 14L38 18 57 13 42 22Z')
  ink('fff3d9af','53 49L73 15 62 45 46 68Z')
  olhar(g,p,s,q,(s<0?q.bl:q.br)||0)
  g.restore()
 }
 ink('9e5b419f','-13 -9L-6 3 -9 32 -15 40 -17 32 -13 11 -23 -2Z')
 ink('fff0d3c4','-4 6L3 3 0 27 4 39 -10 42Z')
 ink('ba8362','-15 42L-6 44 4 40 12 44 0 51 -8 49Z')
 ink('532719','-13 44L-6 45 -4 48ZM1 46Q6 40 10 46L6 45Z')
 ink('fff1d4','-9 40L-5 38 0 39 -3 41Z')
 let seed=57
 for(let i=0;i<101;i++){
  seed=seed*16807%2147483647
  let x=seed%117-58,y=17+(seed%19)-Math.abs(x)*.15
  g.fillStyle='#a35c3540';g.beginPath();g.arc(x,y,.1+seed%6*.11,0,7);g.fill()
 }
 g.save();g.translate(1,p.mouth);g.scale(1+.12*j-.35*(q.round||0),1)
 const l=1-6*j+3*k,r=-1-6*j-3*k,h=10*m
 ink('965339',`-22 ${l}L-17 0 -6 -7 -2 -5 3 -7 17 -1 22 ${r} 6 1 -3 2Z`)
 ink('40211d',`-23 ${l}Q-2 -1 22 ${r}Q2 ${2+1.8*h} -23 ${l}`)
 ink('cc896b',`-18 ${l+1}Q0 ${4+h*1.85} 19 ${r+1}L7 ${6+h} -6 ${8+h}Z`)
 ink('f5c8a8',`-9 ${4+h}l11 -2 4 1 -7 2Z`)
 ink('985e486e',`-11 ${10+h}l16 -2 8 2 -14 2Z`)
 g.restore()
}
