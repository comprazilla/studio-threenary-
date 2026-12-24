#!/usr/bin/env python3
"""Compare a abertura ocular realmente visível (com profundidade) a uma máscara alvo projetada na mesma câmera.
Entradas: PNG RGB da máscara de referência e do render, ambas mesma resolução,
pixels da abertura brancos ou verdes (especificar mode); fundo preto.
Máscaras não devem ser redimensionadas ou alinhadas depois do render para melhorar a nota.
"""
import argparse,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
def mask(path,mode):
 a=np.asarray(Image.open(path).convert('RGB'),dtype=np.int16)
 if mode=='green':return (a[...,1]>125)&(a[...,0]<80)&(a[...,2]<80)
 return np.min(a,axis=2)>127
def metrics(target,seen):
 inter=np.count_nonzero(target&seen);union=np.count_nonzero(target|seen)
 n=np.count_nonzero(target);s=np.count_nonzero(seen)
 if not n:raise ValueError('Alvo sem abertura; verificar projeção e ROI.')
 return {'target_pixels':int(n),'visible_pixels':int(s),'intersection_pixels':int(inter),'iou':inter/union if union else 0,'coverage':inter/n,'excess_over_target':(s-inter)/n}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('target');p.add_argument('render');p.add_argument('--target-mode',choices=['white','green'],default='white');p.add_argument('--render-mode',choices=['white','green'],default='green');p.add_argument('--split-x',type=int,help='Somente frontal: coluna no espaço do render entre os olhos. Sem split, mede um olho ou a união.');p.add_argument('--output');args=p.parse_args()
 a=mask(args.target,args.target_mode);b=mask(args.render,args.render_mode)
 if a.shape!=b.shape:raise ValueError('Mesma dimensão obrigatória, sem resize.')
 result={'both_or_roi':metrics(a,b),'interpretation':'IoU de abertura, NÃO fidelidade da identidade nem de outras vistas.'}
 if args.split_x is not None:
  x=args.split_x
  if not 0<x<a.shape[1]:raise ValueError('split-x inválido.')
  result.update(left=metrics(a[:,:x],b[:,:x]),right=metrics(a[:,x:],b[:,x:]))
 s=json.dumps(result,indent=2,ensure_ascii=False);print(s)
 if args.output:Path(args.output).write_text(s+'\n')
if __name__=='__main__':main()
