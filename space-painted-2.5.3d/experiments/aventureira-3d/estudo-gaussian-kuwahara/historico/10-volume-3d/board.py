from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent
F='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
a=Image.new('RGB',(1440,1230),'#151b23');d=ImageDraw.Draw(a)
d.text((22,18),'PIGMENTO VOLUMÉTRICO OPACO  /  SEM MÁSCARA DE COBERTURA',font=ImageFont.truetype(B,25),fill='white')
def label(x,y,t):d.text((x,y),t,font=ImageFont.truetype(F,21),fill='#a7dce2')
for x,mode,txt in [(18,'before','Pescoço · anterior'),(724,'after','Pescoço · volume contínuo')]:
 label(x,64,txt);img=Image.open(H/f'{mode}-neckprofile.png').convert('RGB').crop((375,145,1020,645));img.thumbnail((700,500));a.paste(img,(x,100))
for x,n,cr,txt in [(20,'back',(550,0,850,645),'Costas · sem roupa'),(375,'shirtfront',(430,0,970,645),'Braços · frente e zoom'),(985,'34',(550,75,850,305),'¾ · ombro e braço')]:
 label(x,625,txt);img=Image.open(H/f'after-{n}.png').convert('RGB').crop(cr);img.thumbnail((600 if n=='shirtfront' else 340,575));a.paste(img,(x,655))
a.save(H/'Aventureira-volume-real-prova.jpg',quality=94)
