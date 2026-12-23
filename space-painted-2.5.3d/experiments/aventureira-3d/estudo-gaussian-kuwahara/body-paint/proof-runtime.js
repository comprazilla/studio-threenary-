window.uniformProof=async({yaw=0,part='body',style='paint',layers='all',side=1,zoom=1}={})=>{
 const hair=yA('hairCheck');hair.checked=layers==='all';hair.dispatchEvent(new Event('change'));
 for(const name of Object.keys(wardrobeLayers))window.setWardrobeLayer(name,layers==='all'||(layers==='base'&&['under','shorts'].includes(name)));
 await window.bodyHDProof({hd:true,style,v:'body',yaw});
 if(part!=='body'){
 const target={face:[0,1.50,.012,.34],arm:[side*.243,1.07,.007,.54],hand:[side*.325,.78,.012,.25],feet:[0,.075,.024,.35],torso:[0,1.08,-.008,.60],legs:[0,.48,.015,.86],shoulder:[side*.10,1.27,.005,.38]}[part],A=7;
 const center=new U(target[0],target[1],target[2]);xQ.fov=2*Math.atan((target[3]/zoom)*.5/A)*180/Math.PI;Uo.target.copy(center);xQ.position.set(center.x+Math.sin(yaw)*A,center.y,center.z+Math.cos(yaw)*A);xQ.updateProjectionMatrix();Uo.update();mQ();
 }
 for(;P0||tQ;){await new Promise(r=>setTimeout(r,25));if(!P0&&tQ)await It()}
 return {image:v0.domElement.toDataURL('image/png').split(',')[1]};
};
