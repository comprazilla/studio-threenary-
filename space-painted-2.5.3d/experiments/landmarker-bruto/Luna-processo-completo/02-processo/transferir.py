import numpy as np
import json, re, base64, io
from PIL import Image,ImageFilter
from pathlib import Path
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import distance_transform_edt
src=Image.open('embed-1.png').convert('RGB')
BASE=np.array(json.load(open('metapos.json'))).reshape(-1,3)
xy=BASE[:,:2]*[76,-76]+[508,240]
pins={}
def pts(idx, arr):
 assert len(idx)==len(arr)
 pins.update(dict(zip(idx,arr)))
# Read from the actual original painting, before the head guides are overlaid.
pts([33,246,161,160,159,158,157,173,133],
 [(463.9,222.6),(465.7,221.25),(468.4,219.47),(471.7,217.18),(476.6,216.75),(481.6,217.5),(486.0,220.8),(489.7,225.3),(492.2,228.75)])
pts([7,163,144,145,153,154,155],
 [(465.8,225.7),(468.6,228.0),(472.6,230.1),(477.8,231.1),(483.2,231.0),(487.7,230.05),(490.6,229.4)])
pts([263,466,388,387,386,385,384,398,362],
 [(552.6,222.0),(551.0,221.1),(548.8,219.05),(545.4,217.1),(540.3,216.8),(535.3,217.8),(531.1,220.28),(527.2,224.48),(524.7,228.35)])
pts([249,390,373,374,380,381,382],
 [(550.8,225.6),(548.0,228.1),(544.2,230.0),(539.1,230.8),(534.5,230.7),(530,229.9),(526.6,228.95)])
pts([46,53,52,65,55,276,283,282,295,285],
 [(459.0,208.3),(463.5,204.8),(470.1,202.7),(481.1,203.8),(497.0,209.2),
  (558.2,208.7),(553.3,205.1),(546.0,203.1),(535.6,204),(521.7,209.6)])
pts([129,358,4,1,2,60,97,98,290,326,327],
 [(496.7,254),(522,253.6),(508,251.2),(508.2,254.6),(508.6,259.8),(501.4,257.7),(502.5,259.25),(499.3,258.3),
  (515.7,258.15),(514.4,259.3),(518.0,258.55)])
pts([61,185,40,39,37,0,267,269,270,409,291],
 [(490.3,273.1),(493.4,272.9),(497.4,272.1),(501.4,270.25),(505.8,270.0),(508.8,270.65),
  (512.1,269.9),(516.4,270.25),(520.3,271.5),(524.3,272.25),(528.1,272.5)])
pts([78,191,80,81,82,13,312,311,310,415,308],
 [(491.7,273.55),(495.0,273.85),(498.1,274.1),(501.9,274.65),(505.7,275.0),(509,275.35),
  (512.3,275.15),(516.0,274.8),(519.5,274.1),(523.05,273.45),(526.35,273.0)])
pts([146,91,181,84,17,314,405,321,375],
 [(493.7,275.5),(496.7,276.9),(499.8,279.2),(504.1,281.4),(509.0,282.4),(513.6,281.4),(518.1,279.4),(521.65,277.3),(525.05,274.95)])
# Keep the source profile and joins. Adjust the frontal cheeks, jaw and chin with the source's outline.
outline=[10,109,67,103,54,21,162,127,234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454,356,389,251,284,332,297,338]
ov=xy[outline].copy()
for j in list(range(8,18))+list(range(19,30)):
 ov[j,0]+=(1 if j<18 else -1)*np.interp(j,[8,10,13,17,19,23,25,29],[.7,1.45,.7,.20,.2,.7,1.35,.65])
ov[18]=[508.0,300.4]
pts(outline,ov)
# Small deterministic deformation with neckline and temples pinned in their original seam.
inds=np.array(list(pins))
target=np.array(list(pins.values()))
fit=RBFInterpolator(xy[inds],target-xy[inds],kernel='thin_plate_spline',smoothing=1.55)
MOVE=fit(xy)
for i,pp in pins.items():MOVE[i]=np.array(pp)-xy[i]
# Lips form the real lower aperture; constrain its two rims to be separated in the same visible area.
U=[78,191,80,81,82,13,312,311,310,415,308];L=[78,95,88,178,87,14,317,402,318,324,308]
for u,l in zip(U[1:-1],L[1:-1]):
 MOVE[l,0]=xy[u,0]+MOVE[u,0]-xy[l,0]
 gap=.28+.36*np.sin(np.pi*U.index(u)/(len(U)-1))
 MOVE[l,1]=xy[u,1]+MOVE[u,1]+gap-xy[l,1]
# Use a deliberately generous facial paint window, but never sample hair/background at its edge.
arr=np.asarray(src).astype(float)
roi=arr[151:316,422:594].copy()
yy,xx=np.mgrid[151:316,422:594]
from PIL import ImageDraw
poly=Image.new('1',(1024,1536),0)
ImageDraw.Draw(poly).polygon([
 (507,159),(533,155),(555,168),(572,186),(573,213),(568,235),
 (558,261),(543,283),(528,296),(508,303),(489,298),(469,287),
 (454,267),(445,242),(442,214),(446,189),(463,165),(483,154)
],fill=1)
mask=np.asarray(poly)[151:316,422:594]
skin=(roi[:,:,0]>145)&(roi[:,:,1]>80)&(roi[:,:,0]-roi[:,:,2]>10)&(roi[:,:,0]>roi[:,:,1]*1.045)&mask
# Preserve true eyelashes, brow hairs, whites and iris highlights inside the painting.
eye1=(xx>=455)&(xx<=494)&(yy>=211)&(yy<=236)
eye2=(xx>=523)&(xx<=558)&(yy>=211)&(yy<=236)
brows=(yy>=197)&(yy<=213)&((xx>=455)&(xx<=499)|(xx>=519)&(xx<=561))
mouth=(xx>=484)&(xx<=532)&(yy>=267)&(yy<=284)
parts=eye1|eye2|brows|mouth
dist=distance_transform_edt(mask)
valid=(skin&(dist>2.1))|(parts&mask)
def expand(ok):
 ii=distance_transform_edt(~ok,return_distances=False,return_indices=True)
 out=arr.copy()
 out[151:316,422:594]=roi[ii[0],ii[1]]
 outer=Image.fromarray(out.astype(np.uint8))
 return outer.transform((1024,1024),Image.Transform.AFFINE,(152/1024,0,432,0,-152/1024,316),Image.Resampling.BICUBIC)
P=expand(valid)

# Side paint uses only clean skin pixels; do not duplicate an iris or lip on the temples.
E=expand(skin&~parts&(dist>3.1)).filter(ImageFilter.GaussianBlur(38))
# Feather toward the same skin pigment used on the cranial shell. Never feather eye or lip detail.
dst=np.zeros(arr.shape[:2],dtype=np.float32)
w=np.clip((dist-4.2)/14,0,1);w=w*w*(3-2*w)
w[parts&mask]=np.maximum(w[parts&mask],.92)
dst[151:316,422:594]=w
A=Image.fromarray(np.rint(255*dst).astype(np.uint8)).transform((1024,1024),Image.Transform.AFFINE,(152/1024,0,432,0,-152/1024,316),Image.Resampling.BICUBIC)
P=Image.composite(P,E,A)
P.save('pigmentos-original.png',optimize=True)
E.save('pigmentos-lateral.png',optimize=True)
original=Path('before.html').read_text()
original=original.replace('window.__faceMeta=Array.from(n.attributes.position.array),','__rostoLuna(n),')
# Injection is deliberately limited to the head construction; body/garment/camera bytes unchanged.
needle='let r=Hc(n),a=Vc(n,new Kn),o=Wc(n,a,r.material.uniforms.paint.value,Ga);'
assert original.count(needle)==1
original=original.replace(needle,'let r=Hc(n),a=Vc(n,new Kn),pintura=await __pigmentosLuna();pintura.__base=r.material.uniforms.paint.value.image;let o=Wc(n,a,pintura,Ga);__olhosLuna(r.group,pintura);',1)
original=original.replace('r.material.uniforms.paint.value.dispose(),r.material.dispose(),','r.material.uniforms.paint.value.dispose(),r.material.dispose(),',1)
original=original.replace('let R=p?.0037:.008','let R=p?.00372:.0074',1)
lighting='r.push(u.x*(.9+.1*W),u.y*(.76+.24*W),u.z*(.78+.22*W)),a.push(R*51)'
assert original.count(lighting)==1
original=original.replace('p?u.set(o[$],o[$+1],o[$+2]):u.set(255,218,193),s.push(h.x,h.y,h.z)','s.push(h.x,h.y,h.z)',1)
original=original.replace(lighting,'(()=>{const B=e.__base,m=e.__lateral.data;let w=0;if(p){let px=Math.max(0,Math.min(B.width-1,Math.floor((h.x+1)*B.width/2))),py=Math.max(0,Math.min(B.width-1,Math.floor((h.y+1)*B.width/2))),j=4*(py*B.width+px);w=ne.smoothstep(h.z,.10,.34)*(1-ne.smoothstep(Math.abs(h.x),.57,.80));u.set(B.data[j]*(1-w)+o[$]*w,B.data[j+1]*(1-w)+o[$+1]*w,B.data[j+2]*(1-w)+o[$+2]*w)}else {let k=(p=>Math.max(0,Math.min(c-1,Math.floor((p+1)*c*.5)))),j=4*(k(h.y)*c+k(h.x));w=.43*ne.smoothstep(h.y,.54,.78)*ne.smoothstep(h.z,-.50,.18);u.set(255+(m[j]-255)*w,218+(m[j+1]-218)*w,193+(m[j+2]-193)*w)}r.push(u.x*(.9+.1*W+w*.080*(1-W)),u.y*(.76+.24*W+w*.202*(1-W)),u.z*(.78+.22*W+w*.192*(1-W)))})(),a.push(R*51)',1)
raw=base64.b64encode(Path('pigmentos-original.png').read_bytes()).decode()
mv=np.round(MOVE/[76,-76],7).ravel().tolist()
fun='''function __rostoLuna(geo){
  const q=geo.attributes.position,m=__offsetLuna;
  for(let i=0;i<q.count;i++)q.setXYZ(i,q.getX(i)+m[2*i],q.getY(i)+m[2*i+1],q.getZ(i));
  q.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();
}
async function __pigmentosLuna(){
  const i=new Image(),j=new Image();i.src=__urlRosto;j.src=__urlFundo;await Promise.all([i.decode(),j.decode()]);
  const c=new OffscreenCanvas(i.width,i.height).getContext('2d');
  c.drawImage(i,0,0);const a=new pn(c.getImageData(0,0,i.width,i.height).data,i.width,i.height,T1);
  a.magFilter=mnL;a.minFilter=mnL;a.needsUpdate=true;const g=new OffscreenCanvas(j.width,j.height).getContext('2d');g.drawImage(j,0,0);a.__lateral=g.getImageData(0,0,j.width,j.height);return a;
}
function __olhosLuna(group, tex){
  group.traverse(o=>{
    if(!o.isMesh)return;
    o.material=new Ae({uniforms:{source:{value:tex}},side:un,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:'varying vec2 vP; void main(){vP=.5+.5*position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D source; varying vec2 vP;void main(){gl_FragColor=texture2D(source,vP);}'});
  });
}
'''
# Resolve minified Three constants using the original face painter function rather than guessing.
bundle=Path('script-0.js').read_text()
part=bundle[bundle.index('function Hc')-550:bundle.index('function Hc')+250] if 'function Hc' in bundle else ''
constants=json.loads(Path('three-aliases.json').read_text())
for k,v in constants.items():fun=re.sub(r'\b'+k+r'\b',v,fun)
fun+='const __urlFundo="data:image/png;base64,'+base64.b64encode(Path('pigmentos-lateral.png').read_bytes()).decode()+'";'
fun+='const __offsetLuna='+json.dumps(mv,separators=(',',':'))+';const __urlRosto="data:image/png;base64,'+raw+'";'
assert original.count('async function b2(){')==1
original=original.replace('async function b2(){',fun+'async function b2(){',1)
original=original.replace('<title>Luna · Loomis 3D</title>','<title>Luna · Rosto da pintura original</title>').replace('<h1>Construção de Loomis</h1>','<h1>Rosto da pintura original</h1>')
Path('Luna-rosto-original-3D.html').write_text(original)
Path('mapa-marcos-luna.json').write_text(json.dumps({str(i):list(p) for i,p in pins.items()},ensure_ascii=False,indent=2))
