from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1420,1760),'#151b23');d=ImageDraw.Draw(im)
d.text((20,18),'KUWAHARA   /   CALIBRAÇÃO DA PELE DO ROSTO',font=ImageFont.truetype(B,28),fill='white')
for x,label in [(20,'ANTERIOR'),(730,'CORRIGIDO')]:d.text((x,62),label,font=ImageFont.truetype(B,23),fill='#a7dce2')
for y,name,cr,label,ht in [(105,'front',(380,85,1020,645),'Frente',515),(655,'34',(435,85,1010,645),'Três quartos',505),(1195,'profile',(400,0,980,645),'Perfil',500)]:
 d.text((20,y),label,font=ImageFont.truetype(F,20),fill='#e3ebf1')
 for k,mode in enumerate(['old','new']):
  a=Image.open(H/f'{mode}-{name}.png').convert('RGB').crop(cr);a.thumbnail((680,ht));im.paste(a,(20+k*710+(680-a.width)//2,y+30))
im.save(H/'Aventureira-Kuwahara-rosto-comparacao.jpg',quality=94)
