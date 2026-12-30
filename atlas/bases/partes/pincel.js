import * as T from 'three'
export function pigment(i){
 const pal=[
 ['310f19','651617','aa2911','df4711','ff7e19','ffbd49','fff3b2'],
 ['100d20','22152f','3c2051','643375','99509f','cc8fe1','fbe1fd'],
 ['1b101c','351623','58211f','81332b','b75a37','eb995c','ffdc9e'],
 ['060e1a','0b1626','122536','1e3a51','366382','7da7bc','d9f4fc'],
 ['392021','713519','ac5c24','de933d','ffcb68','ffeda1','ffffdd'],
 ['0c0b16','17111e','2c1e28','473141','79505a','b97a62','eeb392']
 ][i].map(v=>'#'+v)
 let a=127+i,r=()=>((a=a*16807%2147483647)/2147483647)
 let c=document.createElement('canvas');c.width=1024;c.height=1024
 let g=c.getContext('2d')
 for(let tile=0;tile<16;tile++){
 g.save();g.translate((tile%4)*256,(tile>>2)*256);g.beginPath();g.rect(0,0,256,256);g.clip()
 g.fillStyle=pal[1];g.fillRect(0,0,256,256)
 function mark(k,op,...xy){g.globalAlpha=op;g.fillStyle=pal[k];g.beginPath();for(let j=0;j<xy.length;j+=2)g.lineTo(xy[j],xy[j+1]);g.closePath();g.fill()}
 let m=73+r()*85,peak=48+r()*79,sg=r()<.5?-1:1
 mark(2,1,8,-10,245,0,223,141,237,113,210,266,40,263,16,175,29,196)
 mark(3,.85,39,2,m+40,17,234,59,182,185,177,155,99,227,117,189,54,241,78,106,45,140)
 for(let j=0;j<38;j++){
 let x=r()*256,y=r()*245-35,w=1+r()**2*26,h=19+r()*137,d=(127-x)*.25+sg*16
 mark(x<35||x>226?0:r()<.53?1:4,.13+.38*r(),x,y,x+w,y+h*.33,x+d,y+h,x+d*.6,y+h*.56,x-w*.3,y+h*.7)
 }
 function stroke(x,y,w,h,k,op){
 mark(k,op,x-w,y+h*.58,x-w*.58,y-h*.43,x-w*.46,y-h*.16,x+sg*4,y-h,x+w*.46,y-h*.3,x+w,y-h*.72,x+w*.7,y+h*.3,x+w*.48,y+h*.14,x+w*.28,y+h,x-w*.26,y+h*.22)
 }
 if(tile!==15){
 stroke(m,peak,58,51,4,.56)
 for(let j=0;j<9;j++){
 let x=m+(r()-.5)*118,y=peak+(x-m)*sg*.21+r()*14
 stroke(x,y,3+19*r(),7+29*r(),r()<.45?5:4,.4+r()*.42)
 }
 if(tile%3!==1)stroke(m-5,peak,11,13,6,.86)
 for(let j=0;j<24;j++){
 let x=r()*220+15,y=r()*242
 mark(r()<.38?5:0,.23+.33*r(),x,y,x+2+r()*3,y+6,x+sg*7,y+14+r()*42)
 }
 }
 mark(0,.63,0,0,16,0,22,42,14,30,8,186,18,150,9,256,0,256)
 mark(0,.57,256,0,238,0,249,107,237,194,241,178,231,256,256,256)
 g.restore()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
