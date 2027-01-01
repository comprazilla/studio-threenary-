"""Atlas • estudos faciais. Execute a partir de qualquer diretório."""
from pathlib import Path
import argparse, json, shutil, sys, subprocess, re, hashlib, tempfile, time
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
import decisao
ROOT=Path(__file__).resolve().parent

def salvar(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

def exigir(cond,msg):
    if not cond: raise ValueError(msg)

def nova(nome):
    return dict(decisao=decisao.ficha(),nome=nome,amostras={},origem='',inferido=[],frente=dict(iris=[],olho=[],canto=None,narina=[],boca=[],centro=[],inferior=[],orelha=[]),
        cores=dict.fromkeys('pele luz sombra boca iris esclera'.split(),''),
        profundidade=dict(aneis=[],perfil=[],largura=[],expoentes=[],sulco=[],labios=[],pinceladas=[],nuca=[],mandibula=[],pescoco=[],
          orelha=dict(linhas=[],borda=[],centro=[],dobras=[]),
          acabamento={k:[] for k in 'mascara orbita narina boca queixo suavizar'.split()}),
        rig=[],sombra=[],pintura=[],barba=False)

def guias(img,p):
    im=Image.open(img).convert('RGB')
    im.save(p/'referencia.png')
    gray=im.convert('L')
    a,b=[np.asarray(gray.filter(ImageFilter.GaussianBlur(i)),float) for i in (1,3)]
    Image.fromarray(np.uint8(255-np.clip(abs(a-b)*8,0,255))).save(p/'DoG.png')
    draw=ImageDraw.Draw(im,'RGBA')
    step=max(25,round(max(im.size)/18/25)*25)
    for x in range(0,im.width,step):
        for y in range(0,im.height,step):
            draw.line((x,y,x+step,y),fill=(0,120,180,85))
            draw.line((x,y,x,y+step),fill=(0,120,180,85))
            draw.text((x+2,y+2),f'{x},{y}',fill='white',stroke_width=1,stroke_fill='black')
    im.save(p/'grade.png')

def validar(p,d):
    def vetor(a,n,k):
        exigir(len(a)==n and np.isfinite(np.array(a,float)).all(),f'{k} precisa de {n} números')
    def tabela(a,n,k,minimo=2):
        exigir(len(a)>=minimo,f'faltam pontos em {k}')
        for v in a: vetor(v,n,k)
    exigir(re.fullmatch('[A-Za-z][A-Za-z0-9_-]{0,59}',d['nome']),'Use um identificador sem espaços ou acentos')
    exigir(d['origem'].strip() and d['inferido'],'Documente a referência e o que foi inferido')
    if decisao.decidir(d)[0]=='contornos':return decisao.conferir(p,d)
    z=d['profundidade'];a=z['aneis'];f=d['frente'];e=z['orelha']
    for k,n in [('aneis',5),('perfil',2),('largura',2)]:
        tabela(z[k],n,k)
        exigir(np.all(np.diff(np.array(z[k])[:,0])>0),k+' exige Y crescente')
    exigir(a[0][1]==0 and all(0<r[1]<195 for r in a[1:]),'Confira o topo e a escala facial')
    exigir(min(r[1] for r in z['largura'])>0,'Largura nasal inválida')
    tabela(z['pinceladas'],5,'pinceladas',1)
    exigir(all(min(row[2:4])>0 for row in z['pinceladas']),'Pincel sem raio')
    tabela(z['pescoco'],5,'pescoco',3)
    exigir(z['pescoco'][-1][0]==780,'Normalize até a base cervical em y=780')
    for k,n in dict(expoentes=3,sulco=9,nuca=3,mandibula=5).items():vetor(z[k],n,k)
    tabela(z['labios'][2],4,'labios')
    for k,n in dict(mascara=2,orbita=8,narina=7,boca=5,queixo=5,suavizar=7).items():vetor(z['acabamento'][k],n,k)
    tabela(e['borda'],4,'borda',5);tabela(e['dobras'],2,'dobras')
    vetor(e['centro'],3,'centro da orelha')
    lo,hi=e['linhas']
    exigir(0<lo<hi<len(a)-1,'Linhas da orelha fora do crânio')
    exigir(e['borda'][0][0]==0 and e['borda'][-1][0]==36 and e['borda'][0][1:]==e['borda'][-1][1:] and np.all(np.diff(np.array(e['borda'])[:,0])>0),'Feche a orelha de 0 a 36')
    vetor(d['rig'],5,'rig');vetor(d['sombra'],4,'sombra')
    vetor(f['iris'],3,'iris')
    for k in ['olho','boca','narina','orelha']:tabela(f[k],2,k,3)
    if not (p/'pigmento.js').exists():
        for k in ['centro','inferior']:tabela(f[k],2,k)
        exigir(0<f['canto']<len(f['olho'])-1,'Índice do canto externo inválido')
        for k in nova('A')['cores']:
            exigir(re.fullmatch('#[a-fA-F0-9]{6}',d['cores'][k]),'Falta cor '+k)
    exigir(not d['barba'] or (p/'barba.js').is_file(),'Crie barba.js específico ou use barba=false')

def executar(p,d,controle,identidade=None):
    nome=d['nome']
    pasta=p/'versoes'
    pasta.mkdir(exist_ok=True)
    out=Path(tempfile.mkdtemp(prefix=time.strftime('%Y%m%d-%H%M%S-'),dir=pasta))
    print('Versão:',out,flush=True)
    for f in (ROOT/'motor').iterdir():
        if f.is_file(): (out/f.name).write_text(f.read_text().replace('@NOME@',nome))
    rota,motivo=decisao.decidir(d)
    salvar(out/'escolha.json',dict(rota=rota,motivo=motivo,evidencias=d['decisao']['evidencias']))
    autor=['barba.js']
    if rota=='contornos':
        fonte=p/'escultura.py' if d.get('construcao')=='contornos-secionais' else out/'contornos.py'
        shutil.copyfile(fonte,out/'forma.py')
        autor+=['ajustes.py','tinta.js']
    else:autor+=['pigmento.js']
    for arq in autor:
        if (p/arq).is_file():shutil.copyfile(p/arq,out/arq)
    salvar(out/'DNA.json',d)
    if not d['barba']:shutil.copyfile(ROOT/'motor/barba.js',out/'barba.js')
    def run(*args):
        subprocess.run(args,cwd=out,check=True)
    run(sys.executable,'forma.py')
    if d.get('ajuste'):
        exigir(rota=='contornos','Ajuste requer contornos')
        from ajustar import executar_ajuste
        (out/'forma.json').rename(out/'bruta.json')
        executar_ajuste(out,identidade)
    mesh=json.loads((out/'forma.json').read_text())
    v=np.array(mesh['v'])
    if controle:
        other=json.loads(controle.read_text())
        from scipy.spatial import cKDTree
        def norm(v):
            return (v-v.mean(0))/np.ptp(v[:,1])
        w=norm(np.array(other['v']))
        dist=cKDTree(w).query(norm(v))[0]
        print('Distância média normalizada ao controle',float(dist.mean()))
        exigir(np.max(dist)>1e-5 or np.max(cKDTree(norm(v)).query(w)[0])>1e-5,'Mesma geometria do controle. Confira a origem.')
    if not any((parent/'node_modules'/'esbuild').exists() for parent in out.parents):
        (out/'node_modules').symlink_to((ROOT/'node_modules').resolve(),target_is_directory=True)
    run('node','build.mjs')
    run(sys.executable,'test.py')
    run(sys.executable,'verificar.py')
    imgs=['Frente','Tres','Perfil','SemBarba','FrontalArgila','Argila','Nuca','Malha','Giro','Reaberto']
    board=Image.new('RGB',(850,5*485),'#f7f5f0')
    for i,n in enumerate(imgs):
        im=Image.open(out/(n+'.png')).convert('RGB')
        exigir(np.asarray(im).std()>6,'Captura suspeita '+n)
        x=(i%2)*850;y=(i//2)*485
        board.paste(im.resize((425,450),Image.Resampling.LANCZOS),(x//2,y))
        ImageDraw.Draw(board).text((x//2+15,y+454),n,'#302934',font_size=18)
    board.crop((0,0,850,2425)).save(out/'Inspecao.jpg',quality=93)
    salvar(out/'relatorio.json',dict(nome=nome,topologia=rota,vertices=len(v),triangulos=len(mesh['f']),controle=str(controle) if controle else None,tecnica='passou',arte='pendente',inferido=d['inferido'],sha256={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in out.iterdir() if f.is_file()}))
    print('Abra',out/'Inspecao.jpg','e compare com a referência. Revisão visual pendente.')

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('acao',choices=['ajustar','orientar','iniciar','assistir','validar','gerar','rodar'])
    ap.add_argument('pasta',type=Path)
    ap.add_argument('--imagem',type=Path)
    ap.add_argument('--controle',type=Path,help='forma.json de outra identidade, só para comparação')
    ap.add_argument('--identidade',type=Path,help='DNA.json de outra identidade de contornos, só para auditoria')
    args=ap.parse_args();p=args.pasta.resolve()
    if args.acao=='iniciar':
        p.mkdir(parents=True,exist_ok=False)
        modelo=nova(p.name)
        modelo.update(frente={},profundidade={})
        salvar(p/'DNA.json',modelo)
        if args.imagem:guias(args.imagem,p)
        print('Preencha',p/'DNA.json');return
    d=json.loads((p/'DNA.json').read_text())
    rota,motivo=decisao.decidir(d)
    if args.acao=='ajustar':
        exigir(rota=='contornos','Ajuste ocular requer contornos explícitos')
        from ajustar import executar_ajuste
        executar_ajuste(p,args.identidade)
        return
    print(rota,motivo)
    if args.acao=='orientar':
        m=nova(d['nome'])
        if rota=='contornos':m.update(decisao.molde())
        for k in ('decisao','origem','inferido'):m[k]=d[k]
        salvar(p/'molde.json',m)
        print('Use molde.json para preencher DNA.json. Consulte', 'CONTORNOS.md' if rota=='contornos' else 'CADERNO.md')
        return
    esperado='contorno' if rota=='contornos' else 'olho'
    exigir(esperado in d.get('frente',{}),'Execute orientar e preencha o molde de '+rota+' em DNA.json')
    if rota=='contornos' and args.acao=='assistir':
        raise ValueError('A rota de contornos usa pontos explícitos. Execute orientar e preencha os campos.')
    if rota=='aneis' and args.acao in ('assistir','rodar'):
        from assistente import propor
        stats=propor(d,p)
        print(stats)
        if args.acao=='assistir':
            salvar(p/'proposta.json',d)
            return
    validar(p,d)
    if args.acao in ('gerar','rodar'):executar(p,d,args.controle,args.identidade)
    else:print('Ficha validada')
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,IndexError,TypeError,OSError,subprocess.CalledProcessError) as e:
        sys.exit(f'Interrompido • {e}')
