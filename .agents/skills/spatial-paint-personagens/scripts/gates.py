#!/usr/bin/env python3
"""Manifesto de auditoria. Valida o contrato de evidências, não a arte por si."""
import argparse, json, hashlib, sys
from pathlib import Path
CONFIG=Path(__file__).resolve().parent.parent/'references'/'gates.json'
GATES={g['id']:g for g in json.loads(CONFIG.read_text())}
REGIONS={'ref','capture','face','eyes','body','hands','feet','paint','hair','clothes','rig','performance'}
ALWAYS={'REF','REGRESS','VIEW','AUDIT','REPRO','LEARN'}
KINDS={'visual':{'visual'},'automatic':{'automatic'},'mixed':{'visual','automatic'},'independent':{'independent'}}
def required(mode,regions):
 if mode=='full':return set(GATES)
 if mode=='patch':return ALWAYS|{i for i,g in GATES.items() if set(g['regions'])&regions}
 if mode=='study':return {'REF','REGRESS','VIEW','AUDIT','REPRO','LEARN'}|{i for i,g in GATES.items() if set(g['regions'])&regions}
 raise ValueError('Modo inválido')
def init(args):
 p=Path(args.manifest)
 if p.exists():raise ValueError('Manifesto existente; preserve evidência e edite ou gere nova versão.')
 regs=set(filter(None,args.regions.split(',')))
 if regs-REGIONS:raise ValueError('Regiões desconhecidas: '+','.join(sorted(regs-REGIONS)))
 if args.mode!='full' and not regs:raise ValueError('Informe regiões para patch/study.')
 if args.mode=='full':regs=REGIONS
 req=required(args.mode,regs)
 obj={'schema':2,'character':'','version':'','mode':args.mode,'regions':sorted(regs),
      'intent':'','reference':'','baseline':'','method':'','entrypoint':'','backend':'','artifact_path':'','artifact_sha256':'','known_limitations':[], 'regressions':[],
      'gates':{i:{'state':'pending' if i in req else 'not_applicable','criterion':g['criterion'],'finding':'','evidence':[]} for i,g in GATES.items()}}
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
 print(f'{len(req)} gates aplicáveis; todos pendentes. Evidências: {{"path":"arquivo relativo ao manifesto","kind":"visual/automatic/independent","finding":"observação específica","sha256":"hash da evidência","artifact_sha256":"hash da saída auditada"}}')
def evidence(root,e,artifact_hash):
 if not isinstance(e,dict) or e.get('kind') not in {'visual','automatic','independent'}:return 'tipo de evidência inválido'
 if not str(e.get('finding','')).strip():return 'evidência sem observação concreta'
 value=e.get('path')
 if not isinstance(value,str) or not value.strip():return 'evidência sem arquivo'
 p=(root/value).resolve()
 if not p.is_relative_to(root) or not p.is_file() or p.stat().st_size==0:return f'arquivo inexistente/vazio ou fora do pacote: {value}'
 if not e.get('sha256'):return f'hash obrigatório da evidência ausente: {value}'
 real=hashlib.sha256(p.read_bytes()).hexdigest()
 if real!=e['sha256']:return f'hash incompatível: {value}'
 if not artifact_hash or e.get('artifact_sha256')!=artifact_hash:return f'evidência pertence a outra versão da saída: {value}'
 return None
def check(args):
 p=Path(args.manifest).resolve();root=p.parent;m=json.loads(p.read_text())
 errs=[];checked=0;mode=m.get('mode');regs=set(m.get('regions',[]))
 if mode not in {'full','patch','study'}:raise ValueError('Modo inválido')
 if regs-REGIONS or (mode!='full' and not regs):raise ValueError('Regiões inválidas/ausentes.')
 for k in ['character','version','intent','reference','baseline','method','entrypoint','backend']:
  if not isinstance(m.get(k),str) or not m[k].strip():errs.append('Campo obrigatório: '+k)
 req=required(mode,regs)
 artifact_hash=m.get('artifact_sha256');artifact_path=m.get('artifact_path')
 if not artifact_path or not artifact_hash:errs.append('Saída auditada sem caminho/hash; execute fingerprint.')
 else:
  artifact=(root/artifact_path).resolve()
  if not artifact.is_relative_to(root) or not artifact.is_file() or not artifact.stat().st_size:errs.append('Saída auditada inexistente/vazia ou fora do pacote')
  elif hashlib.sha256(artifact.read_bytes()).hexdigest()!=artifact_hash:errs.append('Saída auditada mudou: gere novas evidências e fingerprint')
 gates=m.get('gates',{})
 for i,g in GATES.items():
  row=gates.get(i)
  if not isinstance(row,dict):
   if i in req:errs.append(i+': falta gate')
   continue
  st=row.get('state')
  if i not in req and st=='not_applicable':continue
  if st!='pass':
   if i in req or st=='fail':errs.append(i+': '+str(st)+' — '+g['criterion'])
   continue
  if not str(row.get('finding','')).strip():errs.append(i+': sem conclusão específica')
  ev=row.get('evidence',[])
  if not isinstance(ev,list):errs.append(i+': evidência não é lista');continue
  have=set()
  for e in ev:
   problem=evidence(root,e,artifact_hash)
   if problem:errs.append(i+': '+problem)
   else:have.add(e['kind'])
  missing=KINDS[g['evidence_kind']]-have
  if missing:errs.append(i+': evidência obrigatória faltando ('+', '.join(sorted(missing))+')')
  elif i in req:checked+=1
 for r in m.get('regressions',[]):
  if not isinstance(r,dict) or r.get('resolved') is not True:errs.append('Regressão não resolvida: '+str(r))
 print(f'{checked}/{len(req)} gates aplicáveis com evidências, escopo {mode}.')
 if errs:
  for x in errs: print('BLOQUEIO:',x)
  print('Não promover como final. Resultados de estudo podem ser entregues identificados, sem esconder bloqueios.')
  return 1
 print('Contrato de evidências consistente. Não é prova automática de qualidade visual: inspeção e auditoria permanecem obrigatórias.')
 if mode=='study':print('Escopo estudo: não certifica personagem completo.')
 if mode=='patch':print('Escopo patch: não certifica regiões não solicitadas.')
 return 0
def main():
 ap=argparse.ArgumentParser(description=__doc__);sub=ap.add_subparsers(dest='cmd',required=True)
 a=sub.add_parser('init');a.add_argument('manifest');a.add_argument('--mode',choices=['full','patch','study'],required=True);a.add_argument('--regions',default='')
 b=sub.add_parser('check');b.add_argument('manifest')
 c=sub.add_parser('fingerprint',help='Hash de arquivos de saída/evidência; não marca pass.');c.add_argument('files',nargs='+')
 args=ap.parse_args()
 try:
  if args.cmd=='init':init(args);return 0
  if args.cmd=='fingerprint':
   for path in args.files: print(hashlib.sha256(Path(path).read_bytes()).hexdigest(),path)
   return 0
  return check(args)
 except (OSError,ValueError,TypeError,json.JSONDecodeError) as e:print('Erro:',e,file=sys.stderr);return 2
if __name__=='__main__':sys.exit(main())
