from pathlib import Path
import gzip,json,base64,re
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-kuwahara-captura'
s=(P/'Aventureira-Kuwahara-leve.html').read_text()
m=re.search(r'<script type="text/plain" id="modulePack">([^<]+)</script>',s);j=gzip.decompress(base64.b64decode(m.group(1))).decode()
inspect="""
window.inspectSkin=async({part='arm',side=1,yaw=0,zoom=1}={})=>{
 await window.bodyHDProof({hd:true,style:'paint',v:'body',yaw:0});
 const center=part==='arm'?new U(side*.242,1.09,.007):new U(side*.105,.061,.024);
 const extent=(part==='arm'?.52:.24)/zoom,A=7;
 xQ.fov=2*Math.atan(extent*.5/A)*180/Math.PI;Uo.target.copy(center);xQ.position.set(center.x+Math.sin(yaw)*A,center.y,center.z+Math.cos(yaw)*A);xQ.updateProjectionMatrix();Uo.update();mQ();
 for(;P0||tQ;){await new Promise(r=>setTimeout(r,35));if(!P0&&tQ)await It()}
 return {image:v0.domElement.toDataURL('image/png').split(',')[1],blankVolume,bodySamples:VX*VY*VZ};
};
"""
j=j.replace('/*! Bundled license information:',inspect+'\n/*! Bundled license information:',1)
s=s[:m.start(1)]+base64.b64encode(gzip.compress(j.encode(),6)).decode()+s[m.end(1):]
(H/'Kuwahara-anterior-teste.html').write_text(s)
if (H/'field.json').exists():
 s=re.sub(r'(<script type="application/json" id="bodyHDField">)[^<]+',lambda m:m.group(1)+(H/'field.json').read_text(),s,count=1)
 (H/'Aventureira-Kuwahara-pele-corrigida.html').write_text(s)
 print('HTML',len(s.encode()))
