"""Converte marcas de uma vista frontal em parâmetros iniciais. Nunca lê outro rosto."""
import numpy as np
from PIL import Image

def propor(d,p):
    f=d['frente']
    z=d['profundidade']
    def put(obj,k,value):
        if obj.get(k) in (None,[],''):obj[k]=value
    a=np.array(z['aneis'],float)
    e=np.array(f['olho'],float)
    n=np.array(f['narina'],float)
    b=np.array(f['centro'],float)
    if any(r.ndim!=2 or len(r)<3 for r in (a,e,n,b)):
        raise ValueError('Preencha aneis, olho, narina e centro da boca')
    j=int(np.argmax(e[:,0]));put(f,'canto',j)
    xi,yi,r=f['iris']
    if not (0<j<len(e)-1 and e[0,0]<xi<e[j,0]):raise ValueError('Olho deve partir do canto interno, passar pelo superior e voltar pelo inferior')
    def corte(q):
        return float(np.interp(xi,*q[q[:,0].argsort()].T))
    sup,inf=corte(e[:j+1]),corte(e[j:])
    if inf<=sup:raise ValueError('Confira as pálpebras na vertical da íris')
    dx,dy=e[j]-e[0]
    eye=[float((e[0,0]+e[j,0])/2),float((sup+inf)/2),float(dx/2),float((inf-sup)/2),float(-dy/dx)]
    put(z,'expoentes',[1.3,.8,2.5])
    pen=z['acabamento']
    put(pen,'orbita',eye+[float(.45*dx/2),float(.075*dx),float(-.04*dx)])
    cot=float(np.polyfit(n[:,1],n[:,0],1)[0]) if np.ptp(n[:,1]) else 0.
    nx,ny=map(float,n.mean(axis=0))
    put(pen,'narina',[nx,-cot,ny,max(2.,float(np.ptp(n[:,0])*.17)),ny,max(2.,float(np.ptp(n[:,1])*.42)),7])
    put(z,'sulco',[float(n[:,1].min()-4),float(n[:,1].max()+4),9,nx,-cot,ny,pen['narina'][3]*1.4,ny,pen['narina'][5]])
    width=float(b[:,0].max());y=float(b[0,1])
    put(pen,'boca',[y,float((b[-1,1]-y)/width**2),2.6,width,4])
    put(z,'labios',[float(np.min(f['boca'],axis=0)[1]-12),width,[[6,f['boca'][0][1],0,5],[5,f['inferior'][0][1],0,5],[-4,y,0,3]]])
    chin=float(a[-1,0]);tip=float(a[:,2].max())
    put(pen,'mascara',[tip*.28,tip*.17])
    put(pen,'queixo',[0,width,chin-12,12,0])
    put(pen,'suavizar',[chin-84,55,tip*.66,70,chin+85,64,10])
    put(d,'rig',[chin-108,chin-126,.62,740,.21/(chin-float(a[0,0]))])
    put(d,'sombra',[.46,chin-135,.65,chin+80])
    ear=z['orelha']
    if ear['borda'] and not ear['dobras']:
        ear['dobras']=[[1,-15],[1,0],[.86,9],[.7,1],[.55,-8],[.39,2],[.2,-7]]
    if d.get('amostras'):
        im=Image.open(p/'referencia.png').convert('RGB')
        for key,(x,y) in d['amostras'].items():
            if not (1<=x<im.width-1 and 1<=y<im.height-1):raise ValueError('Amostra fora da imagem')
            cor=np.median(np.array(im.crop((x-1,y-1,x+2,y+2))).reshape(-1,3),axis=0)
            put(d['cores'],key,'#%02x%02x%02x'%tuple(map(int,cor)))
    return dict(abertura_na_iris=inf-sup,desnivel=float(-dy),largura=float(dx),diametro_iris=r*2,largura_boca=2*width)
