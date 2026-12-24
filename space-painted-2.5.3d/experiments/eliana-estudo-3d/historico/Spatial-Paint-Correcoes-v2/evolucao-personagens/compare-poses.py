import sys,json,pathlib,subprocess,time
root=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]);exe=sys.argv[3]
report={}
labels=['neutral','raise25','raise50','raise75','raise100','crouch25','crouch50','crouch75','crouch100','walk1','walk2','walk3']
if len(sys.argv)>4: labels=sys.argv[4].split(',')
for label in labels:
 paths=[root/f'{label}-{n}.bin' for n in ('skin','top','shorts')]
 for i in range(100):
  if all(p.is_file() for p in paths):break
  time.sleep(.5)
 if not all(p.is_file() for p in paths): print('not exported:',label);continue
 report[label]={n:json.loads(subprocess.check_output([exe,str(paths[0]),str(p)])) for n,p in zip(('top','shorts'),paths[1:])}
 print(label,{k:v['triangle_pairs'] for k,v in report[label].items()},flush=True)
 out.write_text(json.dumps(report,indent=2))
