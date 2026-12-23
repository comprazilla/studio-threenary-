from pathlib import Path
import re
H=Path(__file__).resolve().parent;src=(H.parent/'Aventureira-teste-pintura.html').read_text()
src=re.sub(r'(<script type="application/json" id="paintData">).*?(</script>)',lambda m:m[1]+(H/'bound.json').read_text()+m[2],src,count=1,flags=re.S)
def edit(a,b):
 global src
 assert src.count(a)==1,(a[:100],src.count(a));src=src.replace(a,b,1)
edit('<button id="clayPaint">Argila da pintura</button>','<button id="clayPaint">Argila animada</button><button id="wirePaint">Wireframe animado</button>')
edit('function E0(Q){Bt&&hC(!1),D4=Q,a4(mo,Q,nC==="mannequin"),GB.needsUpdate=!0,mQ()}','function E0(Q){D4=Q;if(Bt){meshFaceUpdate(Q);return}a4(mo,Q,nC==="mannequin");GB.needsUpdate=!0;mQ()}')
edit('function rC(){Bt&&hC(!1),n4(qo,nC==="mannequin"),nQ.needsUpdate=!0,mQ()}','function rC(){if(Bt){meshExtUpdate();return}n4(qo,nC==="mannequin");nQ.needsUpdate=!0;mQ()}')
edit('function lB(Q){Bt&&Q!==0&&hC(!1),bo=Q;','function lB(Q){bo=Q;')
edit('g.updateBones()}yA("time").value','g.updateBones()}if(Bt)meshExtUpdate();yA("time").value')
# Insert after the original initialization but before the license footer. Original initial O0 is not in mesh mode.
marker='/*! Bundled license information:'
edit(marker,(H/'anim.js').read_text()+'\n'+marker)
(H/'Aventureira-malha-facial-animada.html').write_text(src)
print('bytes',len(src.encode()))
