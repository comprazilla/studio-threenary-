"""Gera GLBs com o mesmo código do visor, sem servidor e sem rede."""
import argparse,json,os,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('entradas',nargs='+',type=Path)
 ap.add_argument('-o','--saida',type=Path,default=Path('modelos'))
 ap.add_argument('--pose',type=Path,help='pose para a captura PNG, GLB sempre em repouso')
 args=ap.parse_args()
 args.saida.mkdir(exist_ok=True,parents=True)
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  p=b.new_page(offline=True,viewport={'width':1140,'height':880},accept_downloads=True)
  p.on('pageerror',lambda e:print(str(e)[:450]))
  p.set_content((ROOT/'Corpo.html').read_text(),timeout=90000)
  schema=p.evaluate('atlas.fields.flatMap(g=>g.slice(1))')
  for file in args.entradas:
   dna=json.loads(file.read_text())
   if dna.get('versao',1)!=1 or dna.get('sexo') not in ('F','M'):raise ValueError('Forneça sexo F ou M e versão 1')
   unk=set(dna)-{'versao','sexo','origem','estudo','modulos','campo','aj_rosto','aj_tronco','aj_bracos','aj_pernas','definicao','roupa','kit','cabelo'}-{r[0] for r in schema}
   if unk:raise ValueError(f'Campos desconhecidos: {unk}')
   for row in schema:
    key=row[0];lo,hi=row[2:4] or [-100,100]
    if key in dna and not lo<=dna[key]<=hi:raise ValueError(f'{key} fora do intervalo {lo}..{hi}')
   pose=json.loads(args.pose.read_text()) if args.pose else {}
   p.evaluate('a=>atlas.apply(...a)',[dna,pose])
   dest=args.saida/file.stem
   dest.with_suffix('.json').write_text(json.dumps(p.evaluate('atlas.getDNA()'),indent=2))
   p.screenshot(path=str(dest.with_suffix('.png')),clip={'x':0,'y':58,'width':800,'height':762})
   with p.expect_download(timeout=60000) as event:p.evaluate('atlas.saveGLB()')
   event.value.save_as(dest.with_suffix('.glb'))
   print(dest,flush=True)
  b.close()
if __name__=='__main__':main()
