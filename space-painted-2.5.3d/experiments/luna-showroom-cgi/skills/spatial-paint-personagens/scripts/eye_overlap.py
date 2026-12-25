#!/usr/bin/env python3
"""Compare already aligned binary target and actual visible aperture masks."""
import argparse,json,numpy as np
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('target');p.add_argument('render');p.add_argument('--threshold',type=int,default=127);a=p.parse_args()
def read(x):return np.asarray(Image.open(x).convert('L'))>a.threshold
x,y=read(a.target),read(a.render)
assert x.shape==y.shape,'Align projections first; resizing can conceal wrong geometry.'
i=np.count_nonzero(x&y);u=np.count_nonzero(x|y)
assert x.any(),'target has no aperture'
print(json.dumps({'iou':i/max(1,u),'coverage':i/x.sum(),'excess':np.count_nonzero(y&~x)/max(1,y.sum()),'target_pixels':int(x.sum()),'render_pixels':int(y.sum()),'scope':'Visible binary aperture only, not identity.'},indent=2))
