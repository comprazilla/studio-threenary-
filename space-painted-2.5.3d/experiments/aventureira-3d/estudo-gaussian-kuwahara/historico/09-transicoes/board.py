from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent;P=H.parent/'gaussian-captura-rbf-integral'
f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';b='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1380,1430),'#151b23');d=ImageDraw.Draw(im)
d.text((22,16),'PINTURA RBF  /  TRANSIÇÕES CONTÍNUAS',font=ImageFont.truetype(b,28),fill='white')
for x,label in [(22,'Versão anterior'),(700,'Interpolação contínua')]:
 d.text((x,62),label,font=ImageFont.truetype(f,22),fill='#ace0df')
for y,n,crop,w,h in [(100,'zoom',(509,0,891,645),660,605),(735,'feet',(365,80,1040,530),660,360),(1115,'face',(515,300,885,645),660,285)]:
 for k,folder in enumerate([P,H]):
  a=Image.open(folder/f'{n}-hd.png').convert('RGB').crop(crop);a.thumbnail((w,h));im.paste(a,(15+k*690+(660-a.width)//2,y))
im.save(H/'Aventureira-RBF-transicoes.jpg',quality=94)
