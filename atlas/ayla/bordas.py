"""Conferência de contorno em coordenadas da câmera frontal de Ayla."""
from pathlib import Path
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
import json,numpy as np
ref=json.loads(Path('referencia.json').read_text())
def projetar(pt):
 dx,dy=np.array(pt)-ref['centro']
 px=820/500
 return np.array([338-15*px,410-(1774-194-1550)*px])+np.array([dx,dy+dx*.073])*103/223*1.07*px
im=np.asarray(Image.open('auditoria/rosto.png').convert('L'),dtype=float)
edges=np.abs(gaussian_filter(im,.95)-gaussian_filter(im,3.2))
out=Image.fromarray(np.uint8(np.clip(255-edges*5,0,255))).convert('RGB')
pen=ImageDraw.Draw(out)
def dot(pt,color):
 x,y=projetar(pt);pen.ellipse((x-2,y-2,x+2,y+2),fill=color)
for o in ref['olhos']:
 for pt in o['contorno']:dot(pt,'#ac1434')
 dot(o['iris'],'#008675')
for key in ['nariz','boca','queixo']:dot(ref[key],'#0a4da1')
out.crop((118,190,518,560)).save('Bordas.png')
