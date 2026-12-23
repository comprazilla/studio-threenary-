#!/usr/bin/env python3
"""Rebuild the published character from its exact accepted Kuwahara checkpoint.
Only this experiment is written; no Studio UI files are touched."""
from pathlib import Path
import argparse,base64,gzip,hashlib,json,re
H=Path(__file__).resolve().parent
MODULE=re.compile(r'<script type="text/plain" id="modulePack">([^<]+)</script>')
def read(name):return (H/name).read_text()
def unpack(s):return gzip.decompress(base64.b64decode(MODULE.search(s)[1])).decode()
def pack(s,j):
 m=MODULE.search(s)
 return s[:m.start(1)]+base64.b64encode(gzip.compress(j.encode(),9,mtime=0)).decode()+s[m.end(1):]
def insert(s,id,value,after_newline=False):
 tag='<script type="application/json" id="'+id+'">'+value+'</script>'
 mark='<script type="text/plain" id="modulePack">'
 assert mark in s and 'id="'+id+'"' not in s
 return s.replace(mark,tag+('\n' if after_newline else '')+mark,1)
def normalized_digest(s):
 m=MODULE.search(s)
 # Compression timestamps/levels do not change the module's content.
 data=s[:m.start(1)]+hashlib.sha256(gzip.decompress(base64.b64decode(m[1]))).hexdigest()+s[m.end(1):]
 return hashlib.sha256(data.encode()).hexdigest()
def build():
 # 1. Restore the original identity without broad jaw changes.
 s=gzip.decompress((H/'inputs/Aventureira-Kuwahara-rosto-corrigido.html.gz').read_bytes()).decode()
 s=insert(s,'aventureiraGarments',read('stages/roupa-original/garments.json'),True)
 s=insert(s,'ip-anchors',read('stages/identidade/anchors.json'))
 j=unpack(s)+'\n'+read('stages/roupa-original/garments.js')+'\n\n'+read('stages/cabelo/hair-runtime.js')+read('stages/identidade/prova-runtime.js')+read('stages/identidade/local-pigment.js')
 # 2. Integral body pigment, with the facial geometry and pigment left intact.
 j+='\n'+read('body-paint/skin-runtime.js')+'\n'+read('body-paint/proof-runtime.js')
 # 3. Shoulder correction, rig + CMU data, clothing attachments, debug bones.
 s=insert(s,'rigMotionData',read('rig-aventureira/walk-cycle.json'))
 s=insert(s,'rigGarmentBind',read('rig-aventureira/garment-bind.json'))
 for file in ['shoulder-runtime.js','rig-runtime.js','garment-skin.js','rig-bones.js']:
  j+='\n'+read('rig-aventureira/'+file)
 # 4. Actual current repo skirt and shorts, with reversible skin coverage.
 m=re.search(r'(<script[^>]*id="aventureiraGarments"[^>]*>)([^<]+)(</script>)',s)
 old=json.loads(m[2]);keep=[o for o in old if o['layer'] not in ['panels','innerSkirt']]
 new=json.loads(read('git-roupa-study/git-lower-garments.json'))
 s=s[:m.start(2)]+json.dumps(keep+new,separators=(',',':'))+s[m.end(2):]
 j+='\n'+read('git-roupa-study/git-drape-runtime.js')
 return pack(s,j)
def main():
 a=argparse.ArgumentParser();a.add_argument('--output',type=Path,default=H/'build/Aventureira-roupa-git.html');a.add_argument('--verify',action='store_true');args=a.parse_args()
 s=build();args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(s)
 got=normalized_digest(s);print('Rebuilt:',args.output,'bytes:',len(s.encode()),'normalized SHA256:',got)
 if args.verify:
  want=normalized_digest(read('Aventureira-roupa-git.html'))
  assert got==want, f'Content differs: rebuilt={got} published={want}'
  print('PASS: rebuilt module and all embedded data match the published character.')
if __name__=='__main__':main()
