#!/usr/bin/env python3
"""Lower only the existing face feature parametric sampling resolution; no change to morph formulas or skin asset."""
import argparse,re,json
from pathlib import Path
# Multiplicities are from the existing explicit symmetry/upper-lower loops.
GRIDS={
 'globe':(88,48,64,40,2),
 'lid':(88,16,56,10,4),
 'lash':(88,7,56,4,4),
 'lashTip':(12,3,8,2,6),
 'brow':(85,12,56,6,2),
 'crease':(68,4,34,2,2),
 'mouth':(85,20,56,12,1),
 'lip':(85,12,62,8,2),
 'teeth':(60,10,30,4,1),
 'tongue':(60,10,30,4,1),
 'nostril':(28,12,18,6,2),
}
def optimize(html):
    stats={}
    for name,(w,h,W,H,n) in GRIDS.items():
        pat=rf'((?:\bpn|\bRh)\("{name}"(?:\+[A-Za-z_$][\w$]*)*,){w},{h},'
        html,c=re.subn(pat,lambda m:m.group(1)+f'{W},{H},',html)
        if c!=1:raise RuntimeError(f'{name}: expected one exact constructor, got {c}; aborting')
        stats[name]=(w*h*2*n,W*H*2*n)
    return html,stats
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('input',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    if a.input.resolve()==a.output.resolve():p.error('preserve input')
    html,stats=optimize(a.input.read_text())
    a.output.write_text(html)
    old,new=map(sum,zip(*stats.values()))
    print(json.dumps({'grids':stats,'before':old,'after':new,'reduction':1-new/old},indent=2))
