from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1500,1415),'#151b23');d=ImageDraw.Draw(im);f=ImageFont.truetype(bold,28);g=ImageFont.truetype(font,22)
d.text((28,20),'CORPO  /  PIGMENTOS PRESOS À SUPERFÍCIE 3D',font=f,fill='white')
for x,t in [(30,'ANTERIOR'),(765,'CAMPO RBF')]:d.text((x,63),t,font=g,fill='#a2d8de')
for row,(n,cr,height) in enumerate([('front',(540,28,860,616),580),('hand',(320,0,925,505),390),('feet',(350,65,1050,520),320)]):
 y=[100,700,1090][row]
 for col,mode in enumerate(['old','hd']):
  x=20+735*col
  a=Image.open(P/f'{n}-{mode}.png').convert('RGB').crop(cr);a.thumbnail((700,height));im.paste(a,(x+(700-a.width)//2,y))
im.save(P/'Aventureira-corpo-RBF-comparacao.jpg',quality=94)
