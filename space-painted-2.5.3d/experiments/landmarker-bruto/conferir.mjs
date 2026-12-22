import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const data=JSON.parse(await readFile('dados.json','utf8'))
for(const subject of Object.values(data.subjects))for(const v of Object.values(subject)){
 const bytes=await readFile('../../src/assets/images/'+v.image)
 v.url='data:image/'+(v.image.endsWith('jpg')?'jpeg':'webp')+';base64,'+bytes.toString('base64')
}
const script=await build({stdin:{contents:"import * as T from 'three';window.T=T",resolveDir:process.cwd()},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1800,height:1220}})
 await page.setContent('<style>body{margin:0;background:#131d25}canvas{display:block}</style><canvas width="1800" height="1220"></canvas>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 await page.evaluate(async({subjects,triangles})=>{
  const ctx=document.querySelector('canvas').getContext('2d')
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(660,660)
  renderer.setClearColor(0x23313c)
  const text=(s,x,y,size,color='#fff')=>{ctx.fillStyle=color;ctx.font='600 '+size+'px sans-serif';ctx.fillText(s,x,y)}
  text('Face Landmarker   /   XYZ brutos',29,46,30)
  text('478 pontos   ·   852 triângulos   ·   câmera ortográfica   ·   sem ajuste de traços',650,44,21,'#a4c4ce')
  const labels=['Frente + malha','Frente','Giro de 40°','Giro de 90°','Perfil de entrada']
  labels.forEach((label,i)=>text(label,31+350*i,98,21,'#7adbd3'))
  let row=0
  for(const [name,{front,side}] of Object.entries(subjects)){
    const y=115+365*row++
    if(!front.points.length)throw Error(name)
    for(const v of [front,side]){
      const image=new Image()
      image.src=v.url
      await image.decode()
      const [l,t]=v.crop||[0,0]
      const x=v===front?30:1430
      ctx.drawImage(image,l,t,v.width,v.height,x,y,330,330)
      const point=([a,b])=>[x+330*a,y+330*b]
      ctx.beginPath()
      for(const [a,b,c] of v.points.length?triangles:[]){
        ctx.moveTo(...point(v.points[a]));ctx.lineTo(...point(v.points[b]));ctx.lineTo(...point(v.points[c]));ctx.closePath()
      }
      ctx.strokeStyle='#006b80b5';ctx.lineWidth=.68;ctx.stroke()
      ctx.fillStyle='#eb355e'
      for(const p of v.points.slice(468)){ctx.beginPath();ctx.arc(...point(p),1.9,0,7);ctx.fill()}
      const title=v===front?name:v.points.length?'478 pontos':'Sem detecção'
      ctx.fillStyle='#162330e0';ctx.fillRect(x,y,Math.max(85,title.length*12+15),32)
      text(title,x+9,y+23,18)
    }
    const points=front.points.slice(0,468).map(([x,y,z])=>new T.Vector3(x,-y*front.height/front.width,-z))
    const box=new T.Box3().setFromPoints(points)
    const center=box.getCenter(new T.Vector3())
    const radius=Math.max(...box.getSize(new T.Vector3()).toArray())*.64
    const geo=new T.BufferGeometry().setFromPoints(points.map(p=>p.sub(center)))
    geo.setIndex(triangles.flat())
    geo.computeVertexNormals()
    const scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xffffff,0xc4b3ae,1.35))
    const sun=new T.DirectionalLight(0xfff7e9,2.35)
    sun.position.set(-2,3,2);scene.add(sun)
    const fill=new T.DirectionalLight(0xa3daff,1.1)
    fill.position.set(3,0,-2);scene.add(fill)
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xe2d7ca,roughness:.9,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
    const wire=new T.LineSegments(new T.WireframeGeometry(geo),new T.LineBasicMaterial({color:0x0e3848,transparent:true,opacity:.75}))
    scene.add(mesh,wire)
    const cam=new T.OrthographicCamera(-radius,radius,radius,-radius,.001,20)
    cam.position.z=3
    for(const [i,deg] of [0,40,90].entries()){
      mesh.rotation.y=wire.rotation.y=-deg*Math.PI/180
      wire.visible=deg===40
      renderer.render(scene,cam)
      ctx.drawImage(renderer.domElement,380+i*350,y,330,330)
    }
  }
  renderer.dispose()
 },data)
 await page.screenshot({path:'prancha.png'})
 await page.setViewportSize({width:1320,height:2060})
 await page.evaluate(async({subjects,triangles})=>{
   const canvas=document.querySelector('canvas')
   canvas.width=1320
   canvas.height=2060
   const ctx=canvas.getContext('2d')
   const counts=new Map()
   for(const [a,b,c] of triangles){
     for(const [i,j] of [[a,b],[b,c],[c,a]]){
       const edge=[Math.min(i,j),Math.max(i,j)].join(',')
       counts.set(edge,(counts.get(edge)||0)+1)
     }
   }
   const borders=[...counts].filter(([,n])=>n===1).map(([key])=>key.split(',').map(Number))
   ctx.font='600 23px sans-serif'
   ctx.fillStyle='#fff'
   ctx.fillText('Referência',28,38)
   ctx.fillStyle='#7adbd3'
   ctx.fillText('Bordas da malha',670,38)
   ctx.fillStyle='#ff7998'
   ctx.fillText('Centros das íris',915,38)
   const views=Object.entries(subjects).map(([name,v])=>[name,v.front])
   if(subjects.Luna.side.points.length)views.push(['Luna · perfil',subjects.Luna.side])
   for(const [row,[name,v]] of views.entries()){
     const img=new Image()
     img.src=v.url
     await img.decode()
     const [l,t]=v.crop||[0,0]
     const y=60+row*500
     const left=(row===3?.34:.50)-.19
     const top=v.points[468][1]-.071
     const scale=620/.38
     for(const x of [28,670]){
       ctx.save()
       ctx.beginPath()
       ctx.rect(x,y,620,480)
       ctx.clip()
       ctx.drawImage(img,l+left*v.width,t+top*v.height,.38*v.width,480/scale*v.height,x,y,620,480)
       if(x===670){
         const point=i=>[x+(v.points[i][0]-left)*scale,y+(v.points[i][1]-top)*scale]
         ctx.beginPath()
         for(const [i,j] of borders){ctx.moveTo(...point(i));ctx.lineTo(...point(j))}
         ctx.strokeStyle='#052237';ctx.lineWidth=4;ctx.stroke()
         ctx.strokeStyle='#44fff3';ctx.lineWidth=2;ctx.stroke()
         for(const i of [468,473]){
           ctx.beginPath();ctx.arc(...point(i),5,0,7);ctx.fillStyle='#ff2859';ctx.fill()
         }
       }else{
         ctx.fillStyle='#131d25';ctx.fillRect(x,y,ctx.measureText(name).width+20,34)
         ctx.fillStyle='white';ctx.fillText(name,x+10,y+25)
       }
       ctx.restore()
     }
   }
 },data)
 await page.screenshot({path:'bordas.png'})
}finally{await browser.close()}
