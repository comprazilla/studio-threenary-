from pathlib import Path
import sys
base=Path('reducao-eliana/Eliana-otimizada-v5.html').read_text()
d=Path('eliana-princesa')
args=sys.argv[1:]
out=Path(args[0]) if args else d/'Eliana-teste.html'
mods=[Path(x) for x in args[1:]]
code=(d/'core.js').read_text()+'\n'+(d/'crown.js').read_text()+'\n'+'\n'.join(p.read_text() for p in mods)
calls='buildElianaCrown();'
for f in ('buildElianaHair','buildElianaDress'):
 if 'function '+f+'(' in code:calls+=f+'();'
base=base.replace('<div class="group" id="layers">','<div class="group"><button id="outfitCasual" aria-pressed="true">Casual</button><button id="outfitPrincess" aria-pressed="false">Princesa</button><button id="outfitHair" aria-pressed="true">Cabelo</button><button id="outfitCrown" aria-pressed="true" style="display:none">Coroa</button></div><div class="group" id="layers">',1)
# All pose and visibility hooks preserve the existing skin and outfit pipeline.
base=base.replace('function osCPU(featuresOnly=false)',code+'\nfunction osCPU(featuresOnly=false)',1)
base=base.replace('elasticGarmentPose();_l=i}', 'elasticGarmentPose();poseElianaAccessories();_l=i}',1)
base=base.replace('function Ke(){mostrarCamada();','function Ke(){mostrarCamada();showElianaAccessories();',1)
base=base.replace('for(const a of Ti){let n=metricCountMesh(a,true)', 'for(const a of [...Ti,...elianaAccessories]){let n=metricCountMesh(a,true)',1)
base=base.replace('let key=metricNames[a.name]||"Detalhes faciais"','let key=a.accessory?a.name:(metricNames[a.name]||"Detalhes faciais")',1)
base=base.replace('for(const a of Ti)if(a.m.visible){let n=metricCountMesh','for(const a of [...Ti,...elianaAccessories])if(a.m.visible){let n=metricCountMesh',1)
base=base.replace('Ys(i==="vestida"||i==="corpo"?"body":"clothes",Xs)', 'Ys(i==="vestida"||i==="corpo"||(i==="roupa"&&elianaWardrobe==="princess")?"body":"clothes",Xs)',1)
base=base.replace('initMetrics();',calls+'initElianaWardrobe();poseElianaAccessories();initMetrics();',1)
import re
base=re.sub(r'metricFileBytes=Number\("\d+"\)', 'metricFileBytes=Number("0000000000")',base)
base=base.replace('metricFileBytes=Number("0000000000")',f'metricFileBytes=Number("{len(base.encode()):010}")')
out.write_text(base)
print(out,len(base.encode()))
