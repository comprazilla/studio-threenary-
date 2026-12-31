"""Ficha, regressão de identidade, estrutura e evidências. Python 3.10+."""
import argparse,hashlib,json,struct,math,sys
from pathlib import Path
def read(p):return json.loads(p.read_text(encoding='utf8'))
def save(p,data):p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def require(c,msg):
 if not c:raise ValueError(msg)
def signature(ref):
 x,y=ref['centro'];h=ref['queixo'][1]-y
 require(h>0 and len(ref['olhos'])==2,'Centro, queixo ou olhos inválidos')
 pts=[ref['nariz'],ref['boca'],ref['queixo']]
 for eye in ref['olhos']:
  require(len(eye['contorno'])==4 and len(eye['sobrancelha'])>=3,'Contorno ou sobrancelha incompletos')
  pts.extend([eye['iris'],*eye['contorno'],*eye['sobrancelha']])
 vals=[ref['larguraBoca']/h]+[v for a,b in pts for v in ((a-x)/h,(b-y)/h)]
 require(all(map(math.isfinite,vals)),'Pontos não finitos')
 return vals
def rig(path):
 b=path.read_bytes()
 magic,v,total,n,tag=struct.unpack_from('<4sIII4s',b)
 require(magic==b'glTF' and v==2 and total==len(b) and tag==b'JSON','GLB inválido')
 g=json.loads(b[20:20+n])
 req={'Root','Hips','Waist','Spine','Chest','UpperChest','Neck','Head','Jaw'}
 for side in ['L_','R_']:
  req.update(side+k for k in 'Clavicle Shoulder UpperArm Forearm Twist Hand Thigh Shin Foot Ball'.split())
  req.update(side+k+str(i) for k in 'Thumb Index Middle Ring Pinky'.split() for i in range(1,4))
  req.update(side+'Toe%d_%d'%(i,j) for i in range(1,6) for j in (1,2))
 skins=[{g['nodes'][i]['name'] for i in s['joints']} for s in g['skins']]
 require(any(req<=s for s in skins),'Rig Atlas incompleto')
 require(any('skin' in node and req<=skins[node['skin']] and 'mesh' in node for node in g['nodes']),'Sem malha ligada ao rig')
 clips={c['name'] for c in g.get('animations',[]) if c.get('channels')}
 require({'Caminhar','Acenar'}<=clips,'Faltam clipes Atlas')
 return dict(ossos_exigidos=len(req),clipes=sorted(clips),malhas=len(g['meshes']))
areas=['identidade','olhos','pele','cabelo','anatomia','maos','pes','rig','expressoes','traje','comparacao']
def formas(path):
 # Malhas locais do exportador Atlas, sem compressão. Ignora a cabeça incluída na base.
 b=path.read_bytes()
 n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);out={}
 for node in g['nodes']:
  name=node.get('name','')
  label='corpo' if name.startswith('Atlas ·') else 'rosto' if name=='Rosto' else None
  if not label or 'mesh' not in node:continue
  index=g['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']
  acc=g['accessors'][index];view=g['bufferViews'][acc['bufferView']]
  require(acc['componentType']==5126 and acc['type']=='VEC3','Esperado POSITION float32')
  offset=28+n+view.get('byteOffset',0)+acc.get('byteOffset',0)
  pts=[struct.unpack_from('<fff',b,offset+i*view.get('byteStride',12)) for i in range(acc['count'])]
  if label=='corpo':pts=[q for q in pts if q[1]<1400]
  require(pts and all(math.isfinite(v) for q in pts for v in q),'Posições inválidas')
  out[label]=pts
 return out
def comparar_atlas(atual,anterior):
 x,y=formas(atual),formas(anterior)
 require('corpo' in x and 'corpo' in y,'Adaptar nomes das malhas para a comparação Atlas')
 obs={}
 for k in ('rosto','corpo'):
  if k not in x or k not in y or len(x[k])!=len(y[k]):
   obs[k]='Sem correspondência direta. Conferir visualmente.'
   continue
  rms=math.sqrt(sum(math.dist(a,b)**2 for a,b in zip(x[k],y[k]))/len(x[k]))
  require(rms>0.001,k+' repetido em outra identidade. Conferir referência e perfil.')
  obs[k]=dict(deslocamento_rms_mm=round(rms,4),vertices=len(x[k]),alerta='Conferir proximidade com a referência' if rms < (3 if k=='corpo' else 1) else '')
 return obs
def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('acao',choices=['iniciar','conferir','fechar']);ap.add_argument('pasta',type=Path)
 ap.add_argument('--nome');ap.add_argument('--comparar',type=Path,action='append',default=[])
 a=ap.parse_args();d=a.pasta.resolve();f=d/'ficha.json'
 if a.acao=='iniciar':
  require(a.nome and Path(a.nome).name==a.nome,'Informe --nome sem pastas')
  d.mkdir(parents=True,exist_ok=True);require(not f.exists(),'Ficha já existe. Preserve a versão anterior.')
  save(f,dict(nome=a.nome,referencia='',estilo='',diferencas=[],escopo='',preservar=[],anterior_glb='',inferido=[],limites=[],html=a.nome+'.html',glb=a.nome+'.glb',pontos='referencia.json',auditoria='auditoria'))
  return
 c=read(f);out=d/c['auditoria'];out.mkdir(parents=True,exist_ok=True)
 require(all(c[k] for k in ['nome','referencia','estilo','escopo','diferencas','preservar']),'Complete a ficha artística')
 html,glb,ref=[d/c[k] for k in ['html','glb','pontos']]
 sig=signature(read(ref))
 report=rig(glb)
 ev=read(out/'capturas.json')
 require(ev['html']==sha(html),'O HTML mudou. Recapture.')
 expected='frente tres-quartos costas rosto traje mao botas perfil sem-cabelo base pes argila malha aceno passo olhar sorriso piscada retorno'.split()
 for n in expected:require(ev['frames'].get(n)==sha(out/(n+'.png')),'Evidência ausente ou alterada em '+n)
 if c.get('anterior_glb'):
  anterior=d/c['anterior_glb']
  report['comparacao_3d']=comparar_atlas(glb,anterior)
 audit=out/'revisao.json'
 sources={k:sha(v) for k,v in [('ficha',f),('html',html),('glb',glb),('pontos',ref),('capturas',out/'capturas.json')]}
 if c.get('anterior_glb'):sources['anterior']=sha(anterior)
 for i,other in enumerate(a.comparar):sources['comparacao'+str(i)]=sha(other)
 previous=read(audit) if audit.exists() else {}
 if previous.get('versao')!=sources:
  if previous:
   backup=out/('revisao-'+sha(audit)[:12]+'.json');save(backup,previous)
  save(audit,dict(versao=sources,itens={k:dict(estado='pendente',quadro='',observacao='') for k in areas}))
 review=read(audit)['itens']
 pending=[k for k in areas if not (review[k]['estado']=='conferido' and review[k]['quadro'] in expected and len(review[k]['observacao'].strip())>10)]
 comparisons={}
 for other in a.comparar:
  r=signature(read(other))
  require(len(sig)==len(r),'Use a mesma quantidade de pontos nas duas referências')
  comparisons[other.name]=round(math.dist(sig,r)/math.sqrt(len(sig)),6)
  require(comparisons[other.name]>0,'Outra identidade com os mesmos pontos normalizados. Rever origem.')
 report.update(versao=sources,quadros=len(expected),distancia_normalizada=comparisons,revisao_pendente=pending,limites=c['limites'])
 save(out/'relatorio.json',report);print(json.dumps(report,ensure_ascii=False,indent=2))
 if a.acao=='fechar':require(not pending,'Revisão visual pendente. Ver revisao.json.')
if __name__=='__main__':
 try:main()
 except (ValueError,OSError,KeyError,TypeError,IndexError,struct.error) as ex:sys.exit('Rever — '+str(ex))
