
window.compareIdentity=async({yaw=.65,style='paint',hair=false,disableJoin=false,zoom=1.55}={})=>{
 const c=yA('hairCheck');c.checked=hair;c.dispatchEvent(new Event('change'));
 await window.hairProof({yaw,style,zoom});
 if(disableJoin)neckJoin_jm.visible=false;
 v0.render(aQ,xQ);
 return {image:v0.domElement.toDataURL('image/png').split(',')[1]};
};

