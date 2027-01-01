"""Detecta só marcos 2D. O operador escolhe uma imagem recortada por vista."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np

def detector(modelo):
    if modelo:
        import mediapipe as mp
        opts=mp.tasks.vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=modelo),num_faces=2)
        net=mp.tasks.vision.FaceLandmarker.create_from_options(opts)
        def run(im):
            faces=net.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.array(im))).face_landmarks
            if len(faces)!=1:raise ValueError('Recorte uma única face frontal, com luz neutra.')
            return np.array([(p.x*im.width,p.y*im.height) for p in faces[0]])
    else:
        from gnm.prediction.models import catalog
        from gnm.prediction.predictors import landmarks
        from gnm.prediction.predictors.detectors import iterative_detector
        from gnm.shape import gnm_numpy
        net=landmarks.LandmarkModel.from_remote(version=gnm_numpy.GNMMajorVersion.V4,
            variant=gnm_numpy.GNMVariant.HEAD,preset=catalog.LandmarkModelPreset.VIT_LARGE)
        localizar=iterative_detector.IterativeDetector(model=net)
        def run(im):
            rgb=np.array(im)
            boxes=localizar.predict_from_image(rgb)
            if len(boxes)!=1:raise ValueError('Recorte uma única face.')
            pred=net.predict_from_image(rgb,roi=net.roi_from_box(boxes[0]))
            return np.asarray(pred.image_coordinates[0])[:,:2]
    return run

def alinhar(p,q,ancoras):
    # Sem reflexão. Medir as demais regiões sem deformar o desenho.
    a,b=p[ancoras],q[ancoras]
    x,y=a-a.mean(0),b-b.mean(0)
    u,s,v=np.linalg.svd(x.T@y)
    if np.linalg.det(u@v)<0 or s.sum()<1e-9:raise ValueError('Confira lados e âncoras')
    return (p-a.mean(0))@(u@v)*(s.sum()/(x*x).sum())+b.mean(0)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('imagem');ap.add_argument('saida',type=Path)
    src=ap.add_mutually_exclusive_group(required=True)
    src.add_argument('--mediapipe');src.add_argument('--gnm',action='store_true')
    ap.add_argument('--referencia');ap.add_argument('--ancoras',type=int,nargs='+')
    args=ap.parse_args()
    im=Image.open(args.imagem).convert('RGB')
    run=detector(args.mediapipe)
    p=run(im)
    out=dict(detector='GNM' if args.gnm else 'MediaPipe',imagem=args.imagem,tamanho=im.size,xy=p.tolist())
    if args.mediapipe:
        out['iris_px']=float(np.linalg.norm(p[468]-p[473]))
        out['abertura_px']=[float(np.linalg.norm(p[i]-p[j])) for i,j in [(159,145),(386,374)]]
    if args.referencia:
        im=Image.open(args.referencia).convert('RGB')
        q=run(im)
        ids=args.ancoras or ([10,152,234,454] if args.mediapipe else [])
        if len(ids)<3:ap.error('Indique ao menos três índices de âncora do detector.')
        p=alinhar(p,q,ids)
        out.update(referencia=args.referencia,ancoras=ids,desvio_xy_px=(p-q).tolist())
        draw=ImageDraw.Draw(im)
        for a,b in zip(p,q):draw.line([tuple(a),tuple(b)],fill='#dc642c',width=1)
    draw=ImageDraw.Draw(im)
    for x,y in p:draw.ellipse((x-1,y-1,x+1,y+1),fill='#0078bc')
    args.saida.with_suffix('.json').write_text(json.dumps(out,indent=1))
    im.save(args.saida.with_suffix('.png'))
    print(len(p),'pontos',out.get('iris_px'),out.get('abertura_px'))
