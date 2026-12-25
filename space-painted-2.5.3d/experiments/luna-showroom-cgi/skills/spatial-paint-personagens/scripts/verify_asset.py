#!/usr/bin/env python3
"""Structural gate for Spatial Paint JSON; never substitutes for visual audit."""
import argparse,hashlib,json,gzip,base64
from pathlib import Path
import numpy as np
def get(part,key,dtype):
 return np.frombuffer(gzip.decompress(base64.b64decode(part[key])),dtype)
def topo(part):
 p=get(part,'p',np.float32).reshape(-1,3);f=get(part,'i',np.uint32).reshape(-1,3)
 e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1);counts=np.unique(e,axis=0,return_counts=True)[1]
 return {'vertices':len(p),'triangles':len(f),'boundary_edges':int((counts==1).sum()),'nonmanifold_edges':int((counts>2).sum()),'finite':bool(np.isfinite(p).all()),'invalid_indices':int((f>=len(p)).sum())}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('asset');ap.add_argument('--showroom',action='store_true');ap.add_argument('--capture');ap.add_argument('--out');args=ap.parse_args()
 d=json.load(open(args.asset));p=next(q for q in d['meshes'] if q['name']=='skin-body');t=topo(p);names=d['meta'].get('bones',[]);rig=d['meta'].get('toeRig',{})
 n=len(names) or 45
 wt=get(p,'sw',np.float32).reshape(-1,4);ix=get(p,'si',np.uint16).reshape(-1,4)
 out={'asset_sha256':hashlib.sha256(Path(args.asset).read_bytes()).hexdigest(),'skin':t,'bones':n,'weights_max_sum_error':float(abs(wt.sum(1)-1).max()),'invalid_bone_indices':int((ix>=n).sum()),'anime_pigment':('cAnime' in p),'toe_bone_influence':{},'nails':[]}
 if args.capture:out['capture_sha256']=hashlib.sha256(Path(args.capture).read_bytes()).hexdigest()
 errs=[]
 if t['boundary_edges'] or t['nonmanifold_edges'] or t['invalid_indices'] or not t['finite']:errs.append('malha base não é contínua/válida')
 if out['weights_max_sum_error']>1e-5 or out['invalid_bone_indices']:errs.append('pesos de rig inválidos')
 for q in d['meshes']:
  if q['name'].startswith(('toe-nail','nail-hand')):
   info=topo(q);info['name']=q['name'];out['nails'].append(info)
   if args.showroom and (info['boundary_edges'] or info['nonmanifold_edges'] or info['invalid_indices']):errs.append('unha não fechada '+q['name'])
 if args.showroom:
  if not out['anime_pigment']:errs.append('pigmento anime ausente')
  if len(out['nails'])!=20:errs.append('faltam 20 unhas de mãos e pés')
  for s in ['-1','1']:
   if len(rig.get(s,[]))!=5:errs.append('faltam joints dos cinco dedos '+s)
   for k in range(5):
    for j in range(2):
     b=f'toe{s}_{k}_{j}'
     if b not in names:errs.append('osso ausente '+b);continue
     count=int(((ix==names.index(b))&(wt>.05)).any(1).sum())
     out['toe_bone_influence'][b]=count
     if count<5:errs.append('osso sem influência '+b)
 out['errors']=errs;out['status']='PASS_ESTRUTURAL' if not errs else 'FAIL';out['limite']='Ainda requer auditoria artística, pose e colisões verificadas no visor.'
 text=json.dumps(out,indent=2,ensure_ascii=False)
 if args.out:Path(args.out).write_text(text)
 print(text)
 raise SystemExit(bool(errs))
if __name__=='__main__':main()
