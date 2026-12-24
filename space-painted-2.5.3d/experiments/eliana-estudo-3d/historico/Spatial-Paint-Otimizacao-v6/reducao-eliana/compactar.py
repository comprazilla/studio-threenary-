"""Packed 16-bit position/weights/indices; bounded quantization, exact indices.
Maintains geometry parameters and color/rig data. Writes a standalone HTML.
"""
import sys,json,gzip,base64,re,numpy as np
from pathlib import Path
def dec(s,t):return np.frombuffer(gzip.decompress(base64.b64decode(s)),t).copy()
def enc(a):return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),9,mtime=0)).decode()
def delta16(a):
 a=np.asarray(a,dtype=np.uint16)
 return np.diff(a.astype(np.int32),prepend=0).astype('<u2')
def quantize(a):
 lo=a.min(0).astype(float);hi=a.max(0).astype(float);step=np.maximum((hi-lo)/65535,1e-10)
 q=np.rint((a-lo)/step).clip(0,65535).astype('<u2')
 return q,lo,step
d=json.load(open(sys.argv[1]));report={}
for m in d['meshes']:
 p=dec(m['p'],'<f4').reshape(-1,3);q,lo,step=quantize(p);rec=(lo+q*step).astype(np.float32);err=np.linalg.norm(rec-p,axis=1).max()
 # deinterleaved modulo delta per coordinate for efficient lossless gzip
 buf=np.concatenate([delta16(q[:,i]) for i in range(3)])
 m['p']=enc(buf);m['pq']={'lo':lo.tolist(),'step':step.tolist(),'vertices':len(p)}
 fi=dec(m['i'],'<u4');assert int(fi.max())<65536
 m['i']=enc(delta16(fi));m['i16']=True
 report[m['name']]={'spaceQuantizationMaxMM':float(err*1000),'positionBytesPacked':len(m['p']),'indexBytesPacked':len(m['i'])}
def weight(s):return enc(np.rint(dec(s,'<f4')*65535).clip(0,65535).astype('<u2'))
d['packed16']=True
for key in ['skinLegWeights','shortsRigWeights']:d[key]=weight(d[key])
for v in d['clothSkinBind'].values():
 ids=dec(v['ids'],'<u4');assert ids.max()<65536;v['ids']=enc(ids.astype('<u2'));v['weights']=weight(v['weights'])
for v in d['elasticGarment'].values():
 ids=dec(v['ids'],'<u4');assert ids.max()<65536;v['ids']=enc(ids.astype('<u2'))
z=dec(d['faceGrid']['z'],'<f4');assert np.isfinite(z).all()
q,lo,step=quantize(z);d['faceGrid']['z']=enc(delta16(q));d['faceGrid']['zq']={'lo':float(lo),'step':float(step)}
report['faceGridMaxErrorReferencePx']=float(np.max(np.abs(lo+q*step-z)))
d['meta']['packing']='16-bit physical-coordinate quantization per mesh (bounded maximum error), modulo delta indices exact, 16-bit skin weights, exact pigment bytes'
src=Path(sys.argv[2]).read_text();m=re.search(r'<script id="asset" type="text/plain">(.*?)</script>',src,re.S);s=src[:m.start(1)]+json.dumps(d,separators=(',',':'))+src[m.end(1):]
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a));s=s.replace(a,b)
# Decoders produce exactly the typed arrays expected by the existing CPU/GPU code.
needle='var Ue=new Da(';assert s.count(needle)==1
decoder='''function undelta16(a){let v=0;for(let i=0;i<a.length;i++){v=(v+a[i])&65535;a[i]=v}return a}
async function packedPosition(m){if(!m.pq)return ti(m.p,Float32Array);let a=await ti(m.p,Uint16Array),n=m.pq.vertices,out=new Float32Array(n*3);for(let k=0;k<3;k++){let q=0;for(let j=0;j<n;j++){q=(q+a[k*n+j])&65535;out[j*3+k]=m.pq.lo[k]+q*m.pq.step[k]}}return out}
async function packedIndex(m){if(!m.i16)return ti(m.i,Uint32Array);return Uint32Array.from(undelta16(await ti(m.i,Uint16Array)))}
async function packedIds(v){return ti(v,Le.packed16?Uint16Array:Uint32Array)}
async function packedWeights(v,k=0){if(!Le.packed16)return ti(v,Float32Array);let out=Float32Array.from(await ti(v,Uint16Array),a=>a/65535);if(k)for(let i=0;i<out.length;i+=k){let sum=0;for(let j=0;j<k;j++)sum+=out[i+j];if(sum>0)for(let j=0;j<k;j++)out[i+j]/=sum}return out}
async function packedFaceDepth(v){if(!v.zq)return ti(v.z,Float32Array);let a=undelta16(await ti(v.z,Uint16Array));return Float32Array.from(a,q=>v.zq.lo+q*v.zq.step)}
'''
s=s.replace(needle,decoder+needle)
rep('ti(i.p,Float32Array),ti(i.c,Uint8Array),ti(i.i,Uint32Array)','packedPosition(i),ti(i.c,Uint8Array),packedIndex(i)')
rep('Oa=await ti(Se.z,Float32Array)','Oa=await packedFaceDepth(Se)')
# one static clothing binding, one elastic binding
assert s.count('await ti(spec.ids,Uint32Array)')==2
s=s.replace('await ti(spec.ids,Uint32Array)','await packedIds(spec.ids)')
rep('weights=await ti(spec.weights,Float32Array)','weights=await packedWeights(spec.weights,spec.k)')
rep('await ti(Le.skinLegWeights,Float32Array)','await packedWeights(Le.skinLegWeights)')
rep('await ti(Le.shortsRigWeights,Float32Array)','await packedWeights(Le.shortsRigWeights)')
s=re.sub(r'Number\("\d{10}"\)',f'Number("{len(s.encode()):010d}")',s,count=1);Path(sys.argv[3]).write_text(s)
report['bytes']=len(s.encode());Path(sys.argv[3]+'.packing.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
