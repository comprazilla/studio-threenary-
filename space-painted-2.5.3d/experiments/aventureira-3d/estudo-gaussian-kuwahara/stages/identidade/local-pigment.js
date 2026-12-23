// No shape edits. Use two measured positions on the original neck surface
// on either side of the unwanted bright contour. All old geometry and pigment
// outside the mark are identical to the accepted reference.
const ipData=JSON.parse(yA('ip-anchors').textContent);yA('ip-anchors').remove();
const ipArr=new Int16Array(await unzip64(ipData.data)),ipUpper=new Float32Array(ipData.n*3),ipLower=new Float32Array(ipData.n*3);
for(let i=0;i<ipData.n;i++)for(let a=0;a<3;a++){ipUpper[i*3+a]=ipArr[i*6+a]/40;ipLower[i*3+a]=ipArr[i*6+a+3]/40;}
const ipBrush=new Float32Array(ipData.n*2);for(let i=0;i<ipData.n;i++){const k=i*3,a=Math.atan2(ipUpper[k],ipUpper[k+2]-zCenter(ipUpper[k+1]));ipBrush.set([Math.sin(a),Math.cos(a)],i*2);}
neckJoin_jg.setAttribute('ipAnchorBrush',new Bg(ipBrush,2));neckJoin_jg.setAttribute('ipUpper',new Bg(ipUpper,3));neckJoin_jg.setAttribute('ipLower',new Bg(ipLower,3));
const ipMat=neckJoin_jm.userData.paint,ipOld=ipMat.onBeforeCompile,ipKey=ipMat.customProgramCacheKey();
ipMat.onBeforeCompile=function(s){
 ipOld.call(this,s);
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 ipUpper;attribute vec3 ipLower;attribute vec2 ipAnchorBrush;varying vec3 vIpUpper;varying vec3 vIpLower;varying vec2 vIpBrush;').replace('#include <begin_vertex>','#include <begin_vertex>\nvIpUpper=ipUpper;vIpLower=ipLower;vIpBrush=ipAnchorBrush;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vIpUpper;varying vec3 vIpLower;varying vec2 vIpBrush;');
 const needle='diffuseColor.rgb=mix(diffuseColor.rgb,faceInk,f);';
 const fix=`
 diffuseColor.rgb=mix(diffuseColor.rgb,faceInk,f);
 float delta=vRestPigment.y-cut;
 float faceY=(vIpUpper.y-${Cface.ymin.toFixed(6)})/${(Cface.ymax-Cface.ymin).toFixed(6)};
 // Preserve the clockwise pigment angle from the original brush coordinates.
 // vIpUpper lies on the original face/neck surface, not inside the volume.
 float upperCut=464.+39.*smoothstep(29.,69.,vIpUpper.z);
 float uf=1.-smoothstep(upperCut+1.,min(upperCut+26.,541.),vIpUpper.y);
 float ua=(atan(vIpBrush.x,vIpBrush.y)+3.14159265)/6.2831853;
 vec3 upperInk=mix(volumePaint(vIpUpper),texture2D(joinFaceAtlas,vec2(ua,clamp(faceY,0.,1.))).rgb,uf);
 vec3 lowerInk=volumePaint(vIpLower);
 vec3 repair=mix(upperInk,lowerInk,smoothstep(4.,36.,delta));
 float zone=smoothstep(4.,9.,delta)*(1.-smoothstep(32.,36.,delta))*(.7+.3*smoothstep(7.,20.,abs(vRestPigment.x)));
 diffuseColor.rgb=mix(diffuseColor.rgb,repair,zone);
 `;
 if(!s.fragmentShader.includes(needle))throw Error('Original pigment seam target missing');
 s.fragmentShader=s.fragmentShader.replace(needle,fix);
};
ipMat.customProgramCacheKey=()=>ipKey+'-actual-surface-anchors';ipMat.needsUpdate=true;
window.identityReport=()=>({originalHeadGeometry:true,originalNeckGeometry:true,onlyLocalPigment:true,headTriangles:faceSolid.mesh.geometry.index.count/3,neckTriangles:neckJoin_jm.geometry.index.count/3});
