from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
im=Image.new('RGB',(1400,1128),'#151b23');d=ImageDraw.Draw(im)
f=ImageFont.truetype(bold,26);g=ImageFont.truetype(font,20)
d.text((20,16),'MESMA CAPTURA   /   REFINAMENTO RBF EM 3D',font=f,fill='white')
for x,t in [(20,'Antes · 884.736 amostras'),(710,'RBF HD · 3.538.944 amostras')]:d.text((x,61),t,font=g,fill='#a7ddeb')
for row,(n,cr) in enumerate([('zoom',(355,105,1045,630)),('34',(435,115,1002,590))]):
 for col,mode in enumerate(['old','hd']):
  x=20+690*col;y=95+row*520
  a=Image.open(P/f'{n}-{mode}.png').convert('RGB').crop(cr);a.thumbnail((670,490));im.paste(a,(x+(670-a.width)//2,y))
d.text((20,1097),'Sem alterar geometria, olhos, roupa ou cor de origem. O efeito é de refinamento, não nova captura.',font=g,fill='#c3cbd3')
im.save(P/'Aventureira-prova-RBF-HD.jpg',quality=94)
