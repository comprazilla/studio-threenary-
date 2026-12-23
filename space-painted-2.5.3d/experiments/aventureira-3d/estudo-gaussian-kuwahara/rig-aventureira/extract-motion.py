import bpy,json,math
from pathlib import Path
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=str(p/'walk.fbx'))
arm=next(a for a in bpy.data.objects if a.type=='ARMATURE');scene=bpy.context.scene;names=['hip','abdomen','chest','neck','head','lCollar','rCollar','lShldr','rShldr','lForeArm','rForeArm','lHand','rHand','lThigh','rThigh','lShin','rShin','lFoot','rFoot']
frames=[]
for f in range(1,90):
 scene.frame_set(f);bpy.context.view_layer.update();obj={}
 for n in names:
  q=arm.pose.bones[n];h=arm.matrix_world@q.head;t=arm.matrix_world@q.tail;obj[n]={'h':list(h),'t':list(t)}
 frames.append(obj)
(p/'walk-raw.json').write_text(json.dumps(frames,separators=(',',':')))
for f in [0,15,30,45,60,75,88]:
 print(f,{n: [round(x,3) for x in frames[f][n]['h']] for n in ['hip','lThigh','rThigh','lFoot','rFoot','lShldr','rShldr','lHand','rHand']})
