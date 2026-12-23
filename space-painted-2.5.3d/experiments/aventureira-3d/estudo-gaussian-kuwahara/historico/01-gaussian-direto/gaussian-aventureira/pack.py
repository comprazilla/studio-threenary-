import numpy as np,gzip,base64,json
from pathlib import Path
H=Path(__file__).resolve().parent
a=np.load(H/'splats.npy')
# explicit 3DGS PLY with logs, SH DC, quaternion, alpha logit (no mesh)
# file size ~12MB; viewer uses compact binary seed, not this PLY.
v=np.zeros((len(a),17),'<f4');v[:,:3]=a[:,:3];v[:,6:9]=(a[:,10:13]-.5)/.28209479177387814
v[:,9]=np.log(a[:,13]/(1-a[:,13]));v[:,10:13]=np.log(a[:,3:6]);v[:,13]=a[:,9];v[:,14:17]=a[:,6:9]
header='ply\nformat binary_little_endian 1.0\ncomment Independent direct Gaussian initialization from front and profile\nelement vertex '+str(len(v))+'\n'+''.join('property float '+k+'\n' for k in ['x','y','z','nx','ny','nz','f_dc_0','f_dc_1','f_dc_2','opacity','scale_0','scale_1','scale_2','rot_0','rot_1','rot_2','rot_3'])+'end_header\n'
(H/'Aventureira-gaussian-direto.ply').write_bytes(header.encode()+v.tobytes())
# custom compact exact 24-byte record: position int16 at 0.1mm, scale uint16 at 0.01mm, quat int16, rgba u8.
dt=np.dtype([('p','<i2',(3,)),('s','<u2',(3,)),('q','<i2',(4,)),('rgb','u1',(3,)),('alpha','u1')])
b=np.zeros(len(a),dt);b['p']=np.round(a[:,:3]*10000).astype('int16');b['s']=np.clip(np.round(a[:,3:6]*100000),1,65535).astype('uint16');b['q']=np.clip(np.round(a[:,6:10]*32767),-32767,32767).astype('int16');b['rgb']=np.round(a[:,10:13]*255).astype('uint8');b['alpha']=np.round(a[:,13]*255).astype('uint8')
(H/'splats.b64').write_text(base64.b64encode(gzip.compress(b.tobytes(),compresslevel=6)).decode())
print('packed',len(b),b.dtype.itemsize)
