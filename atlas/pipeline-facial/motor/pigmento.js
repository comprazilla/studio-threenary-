// Primeira passagem de cor. Os contornos são os da nova referência.
export function pintar({c,R,col,brush,dot,glaze,line,poly,dna}){
 c.save();c.translate(198,0)
 for(let s of [-1,1]){
  c.save();c.scale(s,1)
  for(let [x,y,w,h,volume] of dna.profundidade.pinceladas){
   glaze(x,y,w*1.5,h*1.5,volume>0?col.luz:col.sombra,Math.min(.55,Math.abs(volume)/55))
  }
  let [a,b]=R.olho[0], [u,v]=R.olho[R.canto], h=R.iris[2]
  brush(col.sombra,[[a-h,b],[a,b-h*2],[u,v-h*2],[u+h,v],[u,v+h],[a+h,b+h]],.24,-.4,65)
  let [nx,ny]=R.narina[0];glaze(nx,ny,2*h,2*h,col.sombra,.26)
  for(let [cor,pontos,alpha,inclinacao,n] of dna.pintura)
   brush(cor,pontos,alpha,inclinacao,n)
  c.save();c.translate(97,0);brush(col.sombra,R.orelha,.26,-1,80);c.restore()
  let [x,y,r]=R.iris
  glaze(x,y,3*r,2*r,col.sombra,.58)
  poly(col.esclera,R.olho);c.save();c.clip()
  dot(x,y,r,col.iris);dot(x,y,.52*r,col.sombra)
  dot(x-s*.32*r,y-.3*r,.12*r,col.luz)
  c.restore()
  line(R.olho.slice(0,R.canto+1),col.sombra,r*.18)
  line(R.olho.slice(R.canto).concat([R.olho[0]]),col.sombra,r*.08,.7)
  poly(col.sombra,R.narina,.85)
  brush(col.boca,[...R.boca,...R.inferior.slice().reverse()],.9,.4)
  line(R.centro,col.sombra,2)
  c.restore()
 }
 c.restore()
}
