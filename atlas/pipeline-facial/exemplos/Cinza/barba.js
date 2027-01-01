import * as T from 'three'
// Mechas afiladas em seções triangulares, com raízes na superfície de repouso.
export function barba(D){
 const xyz=[],cols=[],faces=[]
 let seed=831
 const rnd=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
 for(let f of D.f){
 let tri=f.map(i=>D.v[i])
 let [x,y,z]=tri[0],a=Math.abs(x)
 if(a>151||y<400||y>581||z<0)continue
 let side=a>89&&z<156&&y<561&&y>396+(z-55)*.66+9*Math.sin(z*.13)
 let chin=z>127&&y>517+.57*a+6*Math.sin(a*.17)&&a<103
 if(!side&&!chin)continue
 let area=new T.Triangle(...tri.map(v=>new T.Vector3(...v))).getArea()
 for(let i=0;i<Math.floor(area/21+rnd());i++){
 let r=rnd(),q=(1-r)*rnd()
 let [x,y,z]=tri[0].map((v,j)=>v*r+tri[1][j]*q+tri[2][j]*(1-q-r))
 let s=Math.sign(x),a=Math.abs(x),b=rnd(),width=(rnd()<.29?7:2.4)*(.38+rnd()),L=(side?73-.22*(y-400):109-.62*a+8*Math.cos(.22*x))*(.52+rnd()*.62)
 let dx=side?s*(.75+rnd()*.25-.008*(y-413)):x*.002+(rnd()-.5)*.25
 let dz=side?.16+(rnd()-.5)*.36:.24+(rnd()-.5)*.29
 let start=xyz.length/3
 let root=new T.Color(side?0x252932:0x393539),tip=new T.Color(side?0x707580:0x9fa5b2).multiplyScalar(.46+b*.77)
 for(let k=0;k<=4;k++){
 let t=k/4,w=width*[.5,1,.76,.39,.015][k],l=L*t
 let X=x+dx*l+s*(side?-6:3)*Math.sin(t*4),Y=464-y-l,Z=z+dz*l+Math.sin(t*3)*7
 for(let j=0;j<3;j++){
 let ang=2.0944*j+.3+s*.42
 xyz.push(X+w*Math.cos(ang),Y,Z+w*Math.sin(ang))
 let color=root.clone().lerp(tip,Math.min(1,t*1.45)).multiplyScalar([1.22,.7,.9][j])
 cols.push(color.r,color.g,color.b)
 if(k){let u=start+3*k+j,v=start+3*k+(j+1)%3;faces.push(u-3,v-3,u,v-3,v,u)}
 }
 }
 }
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(faces);g.computeVertexNormals()
 let o=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));o.name='Barba';return o
}
