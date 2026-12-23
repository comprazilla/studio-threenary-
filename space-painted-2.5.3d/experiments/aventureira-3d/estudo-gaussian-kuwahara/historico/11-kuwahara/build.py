from pathlib import Path
import re,json,gzip,base64
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-rbf-sem-contornos'
source=(P/'Aventureira-RBF-volume-real.html').read_text();m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',source)
orig=gzip.decompress(base64.b64decode(m.group(1))).decode()
bench="""
window.measurePaint=async(opts={})=>{
 await window.bodyHDProof({hd:true,style:'paint',v:opts.v||'body',zoom:opts.zoom||1,yaw:opts.yaw||0});
 const gl=v0.getContext();for(let i=0;i<4;i++){v0.render(aQ,xQ);gl.finish();}
 const times=[];for(let i=0;i<8;i++){const t=performance.now();v0.render(aQ,xQ);gl.finish();times.push(performance.now()-t);}
 times.sort((a,b)=>a-b);
 return {medianMs:(times[3]+times[4])/2,times,bodySamples:VX*VY*VZ,bodyBytes:bodyRGBA.byteLength,faceBytes:hdRgba.byteLength,blankVolume,renderer:gl.getParameter(gl.RENDERER)};
};
"""
def pack(s,js):
 k=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s)
 return s[:k.start(1)]+base64.b64encode(gzip.compress(js.encode(),6)).decode()+s[k.end(1):]
def injectBench(j):return j.replace('/*! Bundled license information:',bench+'\n/*! Bundled license information:',1)
(H/'RBF-benchmark.html').write_text(pack(source,injectBench(orig)))
face=json.loads((H/'face.json').read_text());w,h=face['width'],face['height']
s=re.sub(r'(<script type="text/plain" id="rbfHD">)[^<]+',lambda m:m.group(1)+face['data'],source,count=1)
s=re.sub(r'(<script type="application/json" id="bodyHDField">)[^<]+',lambda m:m.group(1)+(H/'field.json').read_text(),s,count=1)
j=orig
start=j.index('const hdRgba=new Uint8Array(');end=j.index('hdTex.colorSpace=',start)
j=j[:start]+f'''const hdRgba=new Uint8Array({w*h*4});
for(let y=0;y<{h};y++){{let r=0,g=0,b=0;for(let x=0;x<{w};x++){{const i=y*{w}+x;r=(r+hdData[i*3])&255;g=(g+hdData[i*3+1])&255;b=(b+hdData[i*3+2])&255;hdRgba.set([r,g,b,255],i*4)}}}}
const hdTex=new Tg(hdRgba,{w},{h});'''+j[end:]
# Kuwahara already filters the pigment offline. Use one hardware trilinear fetch
# per body fragment; keep the complete fully opaque 3D texture and no fallback masks.
start=j.index('vec3 volumePaint(vec3 p){');end=j.index('\n}',start)+2
j=j[:start]+'''vec3 volumePaint(vec3 p){
 vec3 k=clamp((p-bodyLow)/bodyStep,vec3(0.),bodyN-1.);
 return texture(bodyPigment,(k+.5)/bodyN).rgb;
}'''+j[end:]
j=injectBench(j)
s=pack(s,j).replace('RBF volume real','Óleo · Kuwahara 3D').replace('RBF HD · captura refinada','Óleo · Kuwahara').replace('Aventureira-captura-RBF','Aventureira-Kuwahara')
(H/'Aventureira-Kuwahara-leve.html').write_text(s)
print('RBF HTML',len(source.encode()),'Kuwahara HTML',len(s.encode()))
