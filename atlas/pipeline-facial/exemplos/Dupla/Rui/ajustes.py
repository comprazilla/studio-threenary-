import numpy as np
from scipy.sparse import coo_matrix
from refinar import smooth
def ajustar(v,F,M,*args):
 e=np.concatenate([np.asarray(F)[:,[i,(i+1)%3]] for i in range(3)])
 A=coo_matrix((np.ones(len(e)),e.T),shape=(len(v),len(v))).tocsr()
 A=A+A.T;A=A.multiply(1/A.sum(1)).tocsr()
 x,y,z=v.T
 w=np.maximum.reduce([smooth((337-y)/32),smooth((y-381)/23)*smooth((abs(x)-26)/31),smooth((y-514)/20),smooth((125-z)/42)])
 w*=1-smooth((abs(x)-132)/25)*smooth((y-320)/30)
 for i in range(8):
  delta=A@v-v
  v+=.59*w[:,None]*(delta-.45*(A@delta))
