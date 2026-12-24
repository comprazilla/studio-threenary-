import pathlib,sys,time,subprocess,json
p=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);report={}
keys=sys.argv[3].split(',') if len(sys.argv)>3 else ['neutral','raise25','raise50','raise75','raise100','crouch125','crouch25','crouch375','crouch50','crouch625','crouch75','crouch875','crouch100','walk1','walk2','walk3']
for k in keys:
 f={n:p/(k+'-'+n+'.bin') for n in ['skin','top','shorts']}
 for _ in range(200):
  if all(x.exists() for x in f.values()):break
  time.sleep(.25)
 if not all(x.exists() for x in f.values()):continue
 report[k]={a+'-'+b:json.loads(subprocess.check_output(['/tmp/optim-intersection',str(f[a]),str(f[b])])) for a,b in [('skin','top'),('skin','shorts'),('top','shorts')]}
 out.write_text(json.dumps(report,indent=2)); print(k,{a:v['triangle_pairs'] for a,v in report[k].items()},flush=True)
