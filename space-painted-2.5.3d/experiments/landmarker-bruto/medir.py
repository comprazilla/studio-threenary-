"""Inspeção isolada do Face Landmarker. Não usa ajustes da captura."""
from pathlib import Path
import json,os
import mediapipe as mp
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.vision.face_landmarker import FaceLandmarksConnections as C
import numpy as np
from PIL import Image

out=Path(__file__).resolve().parent
root=out.parents[1]
images=root/'src/assets/images'
model=os.getenv('SPATIAL_FACE_MODEL',str(root.parent/'teste com landmaker/face_landmarker.task'))
refs={
 'Sora':('sora_datasheet_3views_1797003051879.jpg',(172,13,360,201),(590,13,778,201)),
 'Luna':('luna cabeça frontal careca.webp',None,('luna cabeça lateral careca.webp',None)),
 'Ana':('ana frontal',(306,0,718,412),('anal lateral.webp',(310,0,722,412)))
}
edges=C.FACE_LANDMARKS_TESSELATION
faces=[]
for i in range(0,len(edges),3):
    a,b,c=edges[i:i+3]
    assert a.end==b.start and b.end==c.start and c.end==a.start
    faces.append([a.start,b.start,c.start])
assert len(faces)==852 and len(set(sum(faces,[])))==468
data=dict(version=mp.__version__,triangles=faces,subjects={})
opt=vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=model),min_face_detection_confidence=.3)
with vision.FaceLandmarker.create_from_options(opt) as detector:
    for name,(source,crop,side) in refs.items():
        result=data['subjects'][name]={}
        for key,(filename,rect) in [('front',(source,crop)),('side',side if isinstance(side[0],str) else (source,side))]:
            im=Image.open(images/filename).convert('RGB')
            if rect:im=im.crop(rect)
            w,h=im.size
            sample=np.ascontiguousarray(im)
            res=detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=sample))
            pts=[[p.x,p.y,p.z] for p in res.face_landmarks[0]] if res.face_landmarks else []
            result[key]=dict(image=filename,crop=rect,width=w,height=h,points=pts)
            print(name,key,len(pts))
            if key!='front' or not pts:continue
            assert len(pts)==478
            xyz=np.array(pts)*[w,-h,-w]+[-w/2,h/2,0]
            with (out/(name+'.obj')).open('w') as f:
                f.write('# Face Landmarker · relative pixel scale, Y up +Z front\n')
                for x,y,z in xyz:f.write(f'v {x:.8f} {y:.8f} {z:.8f}\n')
                for a,b,c in faces:f.write(f'f {a+1} {b+1} {c+1}\n')
                f.write('p '+' '.join(map(str,range(469,479)))+'\n')
            d={}
            for a,b,c in faces:
                for e in [(a,b),(b,c),(c,a)]:
                    k=tuple(sorted(e));d[k]=d.get(k,0)+1
            border={v for e,n in d.items() if n==1 for v in e}
            loops=[]
            while border:
                connected={border.pop()}
                for _ in range(len(d)):
                    new={v for e,n in d.items() if n==1 and connected.intersection(e) for v in e}-connected
                    if not new:break
                    connected.update(new)
                border-=connected
                loops.append(len(connected))
            print('bordas',loops,'extensão XYZ',np.ptp(xyz[:468],axis=0).round(1))
(out/'dados.json').write_text(json.dumps(data,separators=(',',':')))
