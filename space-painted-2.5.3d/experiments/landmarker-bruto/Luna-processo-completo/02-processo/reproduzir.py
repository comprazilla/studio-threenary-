"""Reproduz a operação sobre o viewer original; não refaz a captura da Luna."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil, subprocess, sys, re, zipfile, struct

here=Path(__file__).resolve().parent
base=here.parent
out=(Path(sys.argv[1]) if len(sys.argv)>1 else base/'reproduzido').resolve()
out.mkdir(parents=True,exist_ok=True)
def run(w,script,*args):
    subprocess.run([sys.executable,str(here/script),*map(str,args)],cwd=w,check=True)
def no_raster(p):
    assert not re.search(r'data:image/|<img\b|<image\b',p.read_text(encoding='utf8')),p.name
with TemporaryDirectory(prefix='luna-') as d:
    w=Path(d)
    run(w,'preparar.py',base/'01-insumos/viewer.html')
    for f in ['metapos.json','three-aliases.json','mapa-marcos-luna.json']:
        shutil.copy2(here/f,w/f)
    run(w,'transferir.py')
    cursor=out/'01-rosto-da-pintura.html'
    shutil.copy2(w/'Luna-rosto-original-3D.html',cursor)
    plan=[
      ('pintar.py','02-transicoes.html'),
      ('repintar.py','03-repintura-intermediaria.html'),
      ('pintura-procedural.py','04-sem-PNG.html'),
      ('animar.py','05-olhos-e-boca.html'),
      ('separar.py','06-manequim-e-roupa.html')]
    for i,(script,f) in enumerate(plan):
        target=out/f
        run(w,script,cursor,target)
        if i>=2: no_raster(target)
        cursor=target
    if shutil.which('node'):
        for p in sorted(out.glob('0[1-6]-*.html')):
            j=w/'syntax.js'
            j.write_text(re.findall(r'<script[^>]*>(.*?)</script>',p.read_text(encoding='utf8'),re.S)[0],encoding='utf8')
            subprocess.run(['node','--check',str(j)],check=True)
    packed=base/'03-entrega'/'Luna-roupa-original.zip'
    with zipfile.ZipFile(packed) as z:
        data=z.read('Luna-roupa-original.ply')
    head,raw=data.split(b'end_header\n',1)
    points=int(re.search(rb'element vertex (\d+)',head)[1])
    assert len(raw)==points*16
    counts=[0,0,0,0]
    for record in struct.iter_unpack('<fffBBBB',raw):
        counts[record[-1]]+=1
    assert counts==[0,181321,502889,127700]
    assert cursor.read_bytes()==(base/'03-entrega'/'Luna-manequim-e-roupa.html').read_bytes(), 'O HTML final não é idêntico à entrega'
print('Seis etapas reconstruídas. HTML final idêntico à entrega; backup com',points,'gotas em três peças.')
