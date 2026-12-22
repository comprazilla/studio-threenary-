import * as T from 'three'

// Both lids run from the outer to the inner canthus.
const lids = [
  [[33,246,161,160,159,158,157,173,133],[33,7,163,144,145,153,154,155,133]],
  [[263,466,388,387,386,385,384,398,362],[263,249,390,373,374,380,381,382,362]]
]

function cornea(position, upper, lower) {
  const point = id => new T.Vector3().fromBufferAttribute(position,id)
  const mid = point(upper[4]).lerp(point(lower[4]),.5)
  const width = Math.abs(point(upper[0]).x-point(upper[8]).x)
  const vertices=[], coords=[], faces=[]
  const steps=6
  let previous
  for(let i=0;i<=8;i++){
    const a=point(upper[i]), b=point(lower[i])
    const column=[]
    for(let j=0;j<=steps;j++){
      const t=j/steps
      if((i===0 || i===8) && j>0) column.push(column[0])
      else {
        const p=a.clone().lerp(b,t)
        p.z+=.42*Math.abs(a.y-b.y)*t*(1-t)
        column.push(vertices.length)
        vertices.push(p)
        coords.push((p.x-mid.x)/width,(p.y-mid.y)/width,t)
      }
      if(i && j){
        if(i>1) faces.push(previous[j-1],previous[j],column[j-1])
        if(i<8) faces.push(column[j-1],previous[j],column[j])
      }
    }
    previous=column
  }
  const geo=new T.BufferGeometry().setFromPoints(vertices)
  geo.setAttribute('eyeCoord',new T.Float32BufferAttribute(coords,3))
  geo.setIndex(faces)
  return geo
}

const vertexShader=`
attribute vec3 eyeCoord;
varying vec3 vEye;
void main(){
  vEye=eyeCoord;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec3 vEye;
float spot(vec2 p,float r){
  float w=max(fwidth(p.x)+fwidth(p.y),.004)*.5;
  return 1.-smoothstep(r-w,r+w,length(p));
}
void main(){
  vec2 p=(vEye.xy-vec2(0.,.009))/vec2(.221,.25);
  float d=length(p);
  float a=atan(p.y,p.x);
  vec3 sclera=mix(vec3(.39,.33,.43),vec3(1.,.95,.89),smoothstep(.01,.45,vEye.z));
  sclera=mix(sclera,vec3(.66,.38,.34),smoothstep(.31,.52,abs(vEye.x)));
  vec3 ink=vec3(.006,.009,.022);
  float grain=.065*sin(a*36.+d*5.)+.042*cos(a*59.);
  vec3 jade=mix(vec3(.008,.065,.095),vec3(.055,.69,.49),
    smoothstep(-.22,.85,-p.y+grain));
  jade+=vec3(.23,.21,.05)*smoothstep(.34,.77,-p.y+grain);
  jade=mix(jade,ink,smoothstep(.75,.97,d));
  jade=mix(jade,ink,.66*(1.-smoothstep(.03,.46,vEye.z)));
  jade=mix(jade,ink,spot(p*vec2(1.13,1.),.45));
  vec3 rgb=mix(sclera,jade,spot(p,1.));
  rgb=mix(rgb,vec3(1.),spot(p-vec2(-.36,.32),.164));
  rgb+=vec3(.68,.84,.94)*spot(p-vec2(.44,-.41),.087);
  rgb+=vec3(.67,.78,.89)*spot(p-vec2(-.11,.43),.052);
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
}`

export function eyes(geo){
  const group=new T.Group()
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide})
  for(const [upper,lower] of lids){
    group.add(new T.Mesh(cornea(geo.attributes.position,upper,lower),material))
  }
  return group
}
