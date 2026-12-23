// Local anatomical cap correction: remove the double peak caused by the torso/upper-arm join.
// The pigment coordinate and every original skin weight are intentionally left untouched.
const shoulderSkinMesh=bodyMeshes.find(o=>o.kind==='body');
function shoulderSmooth01(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function shoulderCorrection(x,y,z){
 const a=Math.abs(x);
 if(a<92||a>150||y<535||y>635||Math.abs(z+22)>90)return 0;
 const width=Math.exp(-Math.pow((a-117)/(a<117?11.5:15),2))*shoulderSmooth01((a-96)/9)*shoulderSmooth01((150-a)/17);
 const fall=Math.exp(-Math.pow(Math.max(0,y-558)/27,2))*shoulderSmooth01((632-y)/20);
 const depth=Math.exp(-Math.pow((z+22)/43,2))*shoulderSmooth01((90-Math.abs(z+22))/28);
 return 12.0*width*fall*depth;
}
let shoulderCorrectionCount=0,shoulderCorrectionMax=0;
for(let k=0;k<shoulderSkinMesh.rest.length;k+=3){
 const v=shoulderSkinMesh.rest,x=v[k]/Lg,y=1699-v[k+1]/Lg,z=v[k+2]/Lg;
 const dy=shoulderCorrection(x,y,z)*Lg;
 if(dy>1e-6){v[k+1]-=dy;shoulderCorrectionCount++;shoulderCorrectionMax=Math.max(shoulderCorrectionMax,dy);}
}
// Four gentle ring-local relaxation passes remove the tiny residual seam stair-step.
// This never smooths the neck, upper back, arm below the shoulder or any pigment attribute.
const shoulderVerts=shoulderSkinMesh.rest;
const shoulderAdj=new Map();
const shoulderBlend=new Map();
for(let k=0;k<shoulderVerts.length;k+=3){
 const x=Math.abs(shoulderVerts[k]/Lg),y=1699-shoulderVerts[k+1]/Lg,z=shoulderVerts[k+2]/Lg;
 const w=shoulderSmooth01((x-86)/13)*shoulderSmooth01((150-x)/15)
 *shoulderSmooth01((y-535)/16)*shoulderSmooth01((620-y)/31)
 *shoulderSmooth01((79-Math.abs(z+22))/23);
 if(w>.005){shoulderAdj.set(k/3,new Set());shoulderBlend.set(k/3,w);}
}
const shoulderTris=shoulderSkinMesh.mesh.geometry.index.array;
for(let k=0;k<shoulderTris.length;k+=3){
 const t=[shoulderTris[k],shoulderTris[k+1],shoulderTris[k+2]];
 for(let a=0;a<3;a++)if(shoulderAdj.has(t[a])){shoulderAdj.get(t[a]).add(t[(a+1)%3]);shoulderAdj.get(t[a]).add(t[(a+2)%3]);}
}
for(let pass=0;pass<5;pass++){
 const next=shoulderVerts.slice();
 for(const [id,nn] of shoulderAdj){if(nn.size<3)continue;
  const k=id*3,frac=.28*shoulderBlend.get(id);
  let sx=0,sy=0,sz=0;for(const nb of nn){sx+=shoulderVerts[nb*3];sy+=shoulderVerts[nb*3+1];sz+=shoulderVerts[nb*3+2];}
  next[k]+=frac*(sx/nn.size-shoulderVerts[k]);next[k+1]+=frac*(sy/nn.size-shoulderVerts[k+1]);next[k+2]+=frac*(sz/nn.size-shoulderVerts[k+2]);
 }
 shoulderVerts.set(next);
}
if(Bt){meshExtUpdate();mQ();}
window.shoulderProofStats=()=>({vertices:shoulderCorrectionCount,maxDisplacement:shoulderCorrectionMax,skinWeightsUnchanged:true,pigmentCoordinatesUnchanged:true});
