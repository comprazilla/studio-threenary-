from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1380,1360),'#151b23');d=ImageDraw.Draw(im)
d.text((20,18),'MESMA CAPTURA  /  RBF x KUWAHARA',font=ImageFont.truetype(B,30),fill='white')
for x,label,info in [(20,'RBF HD','57,9 MiB de texturas de pintura'),(710,'KUWAHARA LEVE','19,3 MiB de texturas de pintura')]:
 d.text((x,65),label,font=ImageFont.truetype(B,23),fill='#a7dce2');d.text((x,98),info,font=ImageFont.truetype(F,19),fill='#e8eff1')
for y,name,cr,maxh in [(136,'face',(365,90,1035,645),570),(726,'arms',(451,0,950,643),605)]:
 for k,mode in enumerate(['rbf','oil']):
  a=Image.open(H/f'{mode}-{name}.png').convert('RGB').crop(cr);a.thumbnail((660,maxh));im.paste(a,(20+k*690+(660-a.width)//2,y))
im.save(H/'Aventureira-Kuwahara-comparativo.jpg',quality=94)
