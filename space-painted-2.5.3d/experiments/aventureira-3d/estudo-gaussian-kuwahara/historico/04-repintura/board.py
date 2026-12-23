from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parent
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
def board(file,items,cols,w,h):
 rows=(len(items)+cols-1)//cols;out=Image.new('RGB',(cols*w,rows*(h+34)),'#202c39');d=ImageDraw.Draw(out)
 for i,(p,label,box) in enumerate(items):
  im=Image.open(p).convert('RGB').crop(box);im.thumbnail((w-6,h-6),Image.Resampling.LANCZOS);x=i%cols*w;y=i//cols*(h+34);out.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2));d.text((x+w/2,y+h+5),label,font=font,anchor='mt',fill='white')
 out.save(H/file,quality=94)
face=(475,20,925,565)
board('Aventureira-repintura-rosto.jpg',[(H.parent/'gaussian-aventureira/frente.png','Referência',(430,294,635,516)),(H/'face.png','Repintura',face),(H/'face34.png','¾',(455,20,950,565)),(H/'perfil.png','Perfil',(440,20,940,565)),(H/'blink.png','Piscar',face),(H/'gaze.png','Olhar',face),(H/'surprise.png','Surpresa',face),(H/'wire.png','Wireframe',face)],4,280,325)
body=(520,15,880,650)
board('Aventureira-repintura-corpo.jpg',[(H/n+'.png' if False else H/(n+'.png'),label,body) for n,label in [('body','Frente'),('body34','¾'),('bodyback','Costas'),('clay','Argila')]],4,270,500)
board('Aventureira-repintura-extremos.jpg',[(H/'hand.png','Mão',(485,0,920,555)),(H/'feet.png','Pés',(310,230,1070,590))],2,460,370)
