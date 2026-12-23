from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1440,1860),'#151b23');d=ImageDraw.Draw(im)
d.text((20,15),'KUWAHARA  /  CORREÇÃO DO PIGMENTO CINZA',font=ImageFont.truetype(B,28),fill='white')
for x,label in [(20,'ANTES'),(735,'CORRIGIDO')]:d.text((x,64),label,font=ImageFont.truetype(B,23),fill='#a7dce2')
rows=[('arm-out',(535,155,820,625),105,460,'Braço lateral externo'),('arm-back',(590,153,1160,645),620,455,'Braços · lado interno e posterior'),('foot-out',(430,110,1000,495),1130,350,'Pé · lado externo'),('foot-inner',(55,145,900,500),1510,285,'Pés · lado interno')]
for n,cr,y,h,label in rows:
 d.text((20,y),label,font=ImageFont.truetype(F,20),fill='#dfe7eb')
 for k,mode in enumerate(['old','new']):
  a=Image.open(H/f'{mode}-{n}.png').convert('RGB').crop(cr);a.thumbnail((690,h));im.paste(a,(20+k*715+(690-a.width)//2,y+31))
im.save(H/'Aventureira-Kuwahara-correcao-de-pele.jpg',quality=94)
