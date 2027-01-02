"""Ajuste pós-refino em coordenadas de prancha. Nunca lê geometria de outra identidade."""
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

def curvas(d):
    r=d['frente']
    return [np.asarray(r.get(a,r.get(b)),float) for a,b in [('sup','palpebraSuperior'),('inf','palpebraInferior')]]

def assinatura(d):
    r=d['frente']
    c=np.array(r['contorno'])
    h=np.ptp(c[:,1])
    a,b=curvas(d)
    return dict(cranio=2*np.max(c[:,0])/h,olho=np.ptp(a[:,0])/h,
                distancia=2*r['iris'][0]/h,nariz=2*np.max(np.array(r['nariz'])[:,0])/h,
                boca=2*np.max(np.array(r['centro'])[:,0])/h,
                queixo=(c[-1,1]-r['centro'][0][1])/h)

def distancias(p,linha):
    a=linha[:-1];b=np.diff(linha,axis=0)
    dif=p[:,None,:]-a
    u=np.clip((dif*b).sum(2)/np.maximum((b*b).sum(1),1e-9),0,1)
    return np.min(np.linalg.norm(dif-u[:,:,None]*b,axis=2),axis=1)

def ajustar(d,mesh):
    cfg=d['ajuste']
    if not cfg.get("fonte") or not cfg.get("cortes"):raise ValueError("Documente a fonte e os cortes do perfil")
    for chave,tamanho in [("globo",7),("cortes",2)]:
        numeros=np.asarray(cfg[chave],float)
        if numeros.shape[-1]!=tamanho or not np.isfinite(numeros).all():raise ValueError("Confira "+chave)
    for nome,valores in cfg.get("expressoes",{}).items():
        if nome in ("blink_L","blink_R","Olhar","Altura") or len(valores)!=7 or min(valores[2:4])<=0 or not np.isfinite(valores).all():raise ValueError("Revise a máscara "+nome)
    cx,cy,cz,rx,ry,rz,inclinacao=cfg['globo']
    if min(rx,ry,rz)<=0 or cx<=rx:raise ValueError('Revise o raio dos globos')
    v=np.array(mesh['v'],float)
    f=np.array(mesh['f']);m=np.array(mesh['m'])
    borda=np.intersect1d(f[m==1],f[m==0])
    if len(borda)<12:raise ValueError('Falta a ilha ocular m=1')
    sup,inf=curvas(d)
    alvo=np.vstack([sup,inf[::-1],sup[:1]])
    X,Y,Z=v.T
    lado=np.sign(X)
    def frente(q):
        return np.column_stack([abs(q[borda,0]),q[borda,1]])
    def medir(q):
        p=frente(q)
        return [float(distancias(p,alvo).mean()),*np.ptp(p,axis=0).tolist()]
    def queda(t):
        u=np.clip(t,0,1)
        return 1-u*u*(3-2*u)
    def peso_borda(q):
        return cKDTree(q[borda,:2]).query(q[:,:2])[0]
    distancia=peso_borda(v)
    influencia=queda(distancia/(rx*.55))*queda((cz-Z)/rz)
    centro=(alvo.min(0)+alvo.max(0))/2
    melhor=v.copy()
    historico=[medir(v)]
    # Busca separada de escala, deslocamento e inclinação. Perfil Z permanece fixo.
    for passo in [1,.5,.25,.125]:
        for _ in range(5):
            mudou=False
            for dx,dy in [(1,0),(0,1),((abs(X)-centro[0])/rx,0),(0,(Y-centro[1])/ry),(0,(abs(X)-centro[0])/rx)]:
                for sinal in [-1,1]:
                    q=melhor.copy()
                    q[:,0]+=sinal*passo*dx*influencia*lado
                    q[:,1]+=sinal*passo*dy*influencia
                    teste=medir(q)
                    if teste[0]<historico[-1][0]-1e-6:
                        melhor=q;historico.append(teste);mudou=True
            if not mudou:break
    v=melhor
    f=f[m!=1];m=m[m!=1]
    # Cortes da silhueta por interseção das arestas, sem depender de um vértice exato.
    cortes=np.array(cfg['cortes'],float)
    pares=f[:,[0,1,2]].ravel(),f[:,[1,2,0]].ravel()
    def perfil(q):
        a,b=q[pares[0]],q[pares[1]]
        vals=[]
        for y,z in cortes:
            sel=(a[:,1]<y)!=(b[:,1]<y)
            p=a[sel];e=b[sel]-p
            vals.append(np.max(p[:,2]+(y-p[:,1])*e[:,2]/e[:,1])-z)
        return np.array(vals)
    # Ajustar a curva inteira em vez de puxar a ponta por um único vértice.
    from scipy.interpolate import PchipInterpolator
    originais=cortes
    cortes=np.array(cfg['curvaNasal'],float)
    x,y,z=v.T
    nivel=cortes[:,0]
    faixa=(y>=nivel[0])&(y<=nivel[-1])&(z>190)&(abs(x)<48)
    # Espalhar a luz da ponta pelas faces laterais do lóbulo nasal.
    pico=nivel[np.argmax(cortes[:,1])]
    u=x[faixa]/16
    z[faixa]+=10*u**2*np.exp(-u**2-((y[faixa]-pico)/17)**2)
    for _ in range(3):
        corr=PchipInterpolator(nivel,perfil(v))
        z[faixa]-=.84*corr(y[faixa])*np.exp(-(x[faixa]/22)**4)*np.sin(np.pi*(y[faixa]-nivel[0])/np.ptp(nivel))**.45
    cortes=originais
    erro=perfil(v);antes=erro.copy()
    for _ in range(3):
        for i,(y,z) in enumerate(cortes):
            q=v.copy()
            q[:,2]-=.85*erro[i]*np.exp(-(q[:,0]/(.4*rx))**2-((q[:,1]-y)/(.26*ry))**2)*queda((z-q[:,2])/rz)
            novo=perfil(q)
            if np.linalg.norm(novo)<np.linalg.norm(erro) and np.all(abs(novo)<=abs(erro)+.02):
                v=q;erro=novo
    x=abs(v[:,0]);y=v[:,1];z=v[:,2]
    dist=peso_borda(v)
    ativo=(dist<rx*.85)&(z>cz-rz*1.2)
    def superficie(y):
        t=1-((x-cx)/rx)**2-((y-cy)/ry)**2
        return cz+inclinacao*(x-cx)+rz*np.sqrt(np.maximum(t,0)),t
    g,t=superficie(y)
    if min(t[borda])<.025:raise ValueError('Globo não cobre toda a abertura')
    alpha=queda(dist/(rx*.33))*ativo
    z+=(g-z-.65)*alpha
    def proteger(yy,zz):
        base,t=superficie(yy)
        # Estenda a tangente na borda do elipsoide para que triângulos
        # entre vértices internos e externos não cortem a esclera.
        base=np.where(t<.19,cz+inclinacao*(x-cx)+rz*(t+.19)/(2*np.sqrt(.19)),base)
        livre=ativo&(t>-.65)
        zz[livre]=np.maximum(zz[livre],(base+np.minimum(3.2,dist*.78-.45))[livre])
    proteger(y,z)
    # Convergência da borda em uma linha comum. A influência decai até a sobrancelha.
    def trecho(a):
        a=a[a[:,0].argsort()]
        return np.interp(x,a[:,0],a[:,1])
    xmin,xmax=x[borda].min(),x[borda].max()
    u=np.clip((x-xmin)/(xmax-xmin),0,1)
    linha=(1-u)*y[borda[x[borda].argmin()]]+u*y[borda[x[borda].argmax()]]+.64*ry*u*(1-u)
    fechado=v.copy()
    isolante=queda(np.maximum(alvo[:,1].min()-y,y-alvo[:,1].max())/(ry*.49))
    fechado[:,1]+=(linha-y)*np.exp(-(dist/(ry*(.19+2.4*u*(1-u))))**1.35)*ativo*.993*isolante
    fechado[:,2]+=alpha*(superficie(fechado[:,1])[0]-g)
    proteger(fechado[:,1],fechado[:,2])
    # A interpolação linear da piscada corta o arco do globo.
    # Redistribua a folga pelo percurso da pálpebra.
    folga=np.zeros(len(x))
    for a in np.linspace(0,1,13):
        base,t=superficie((1-a)*y+a*fechado[:,1])
        margem=np.where(dist<.05,-.38,.99)
        folga=np.maximum(folga,np.where(ativo&(t>0),base+margem-((1-a)*z+a*fechado[:,2]),0))
    z+=folga
    fechado[:,2]+=folga
    usados,idx=np.unique(f,return_inverse=True)
    def lista(q):return q[usados].round(5).tolist()
    formas={}
    for sinal,n in [(1,'L'),(-1,'R')]:
        formas['blink_'+n]=lista((fechado-v)*(lado==sinal)[:,None])
    for nome,(a,b,r,s,dx,dy,dz) in cfg.get('expressoes',{}).items():
        peso=np.exp(-((x-a)/r)**2-((y-b)/s)**2)*queda((cz-z)/rz)
        formas[nome]=lista(peso[:,None]*np.column_stack([lado*dx,np.full(len(x),dy),np.full(len(x),dz)]))
    result=dict(v=lista(v),uv=lista(v),m=m.tolist(),f=idx.reshape(-1,3).tolist(),morfes=formas,globo=cfg['globo'])
    report=dict(frente=historico,meta=np.ptp(alvo,axis=0).tolist(),cortes=cortes.tolist(),perfilInicial=antes.tolist(),perfilFinal=perfil(v).tolist(),origem=cfg['fonte'],revisao='pendente')
    if np.any(abs(perfil(v))>abs(antes)+.1):raise ValueError('Perda de perfil. Reveja o globo.')
    return result,report

def executar_ajuste(p,controle=None):
    p=Path(p)
    d=json.loads((p/'DNA.json').read_text())
    out,r=ajustar(d,json.loads((p/'bruta.json').read_text()))
    r['assinatura']=assinatura(d)
    if controle:
        outro=assinatura(json.loads(Path(controle).read_text()))
        r['diferencas']={k:float(a-outro[k]) for k,a in r['assinatura'].items()}
        r['alerta']=[k for k,a in r['diferencas'].items() if abs(a)<.003]
    (p/'forma.json').write_text(json.dumps(out))
    (p/'ajuste.json').write_text(json.dumps(r,indent=2,ensure_ascii=False))
    print('Borda [erro médio, largura, altura]',r['frente'][0],r['frente'][-1])
if __name__=='__main__':executar_ajuste('.')

def erro_borda(d,mesh):
    """Distância dos pontos da abertura à polilinha manual. Aceita ilhas fechadas e abertas."""
    v=np.array(mesh['v']);f=np.array(mesh['f']);m=np.array(mesh['m'])
    if np.any(m==1):
        ids=np.intersect1d(f[m==1],f[m==0])
    else:
        e=np.sort(np.vstack([f[:,[i,(i+1)%3]] for i in range(3)]),axis=1)
        edges,n=np.unique(e,axis=0,return_counts=True)
        ids=np.unique(edges[n==1])
    if not len(ids):raise ValueError('Sem borda ocular para medir')
    a,b=curvas(d)
    return float(distancias(np.abs(v[ids,:2]),np.vstack((a,b[::-1],a[:1]))).mean())
