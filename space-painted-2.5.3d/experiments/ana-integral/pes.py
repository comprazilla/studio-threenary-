"""Pinceladas do tendão de Aquiles às polpas digitais. Unidade da folha frontal."""
import numpy as np
from scipy.interpolate import PchipInterpolator

def bell(x):
    return np.exp(-x*x)

def s(t):
    u=np.clip(t,0,1)
    return u*u*(3-2*u)

def trajetorias(guia,passo):
    # A maior das três distâncias limita a separação longitudinal das pinceladas.
    a=np.array(guia,float)
    delta=np.diff(a,axis=0)
    ds=np.maximum.reduce([np.hypot(delta[:,i],delta[:,i+1]) for i in [2,4,6]])
    ds=np.maximum(ds,abs(delta[:,0])+abs(delta[:,1]))
    k=np.r_[0,np.cumsum(ds)]
    pos=np.linspace(0,k[-1],int(k[-1]/passo)+2)
    return PchipInterpolator(k,a)(pos).T[:,:,None]

# Centro e meia largura na frente. Perfil em YZ na borda, dorso e planta.
# A parte posterior sai do Aquiles, vira sobre o calcâneo e segue pelo arco.
PE=[
 (353,26.4,1590,-6,1590,24,1590,-35),
 (352.5,26.4,1602,-6,1602,24,1602,-35),
 (352,27.8,1617,-6,1617,25,1618,-36),
 (351.4,31,1629,-6,1631,28,1631,-39),
 (351.5,32.2,1637,-6,1639,31,1640,-41),
 (351,30.4,1649,-5,1651,37,1651,-43),
 (350,28.6,1662,-5,1661,44,1666,-48),
 (350,29.8,1677,-6,1673,54,1680,-55),
 (349,32.1,1693,-6,1685,66,1696,-60),
 (348,33,1709,-5,1694,76,1714,-62),
 (348,33.5,1724,-3,1702,88,1734,-59),
 (347,33,1739,4,1709,98,1748,-53),
 (346,32.7,1747,16,1714,106,1758,-40),
 (345,33.4,1749,32,1718,113,1762,-23),
 (343,34.8,1749,48,1721,119,1763,-5),
 (341,36,1749,66,1724,125,1761,13),
 (340,38,1749,86,1726,131,1759,36),
 (339,40,1748,103,1728,135,1758,58),
 (338,43,1747,118,1729,139,1761,84),
 (337,45.8,1747,131,1731,144,1766,108),
 (336,46.8,1748,141,1734,150,1769,130),
 (335,46,1748,148,1738,155,1769,145),
 (334,44,1749,155,1745,159,1764,156),
 (334,41,1751,161,1750,162,1752,161),
]

# X da raiz e ponta, meia largura, avanço além do antepé, Z da raiz,
# altura do dorso e da polpa. O trecho embutido já ocupa parte do dedo.
# Limite local do antepé em cada raio, do hálux ao mínimo.
FRENTE=(166,162,157,152,145)
DEDOS=[
 (368,359,14.6,27,139,1730,1769),
 (346,335,9.9,28,141,1733,1769),
 (328,317,8.5,24,136,1733,1768),
 (312,302,7.6,20,130,1734,1767),
 (300,291,5.7,16,121,1738,1763),
]

def gerar(brush):
    def paint(x,y,z,t,pitch,nail=0,edge=0,glint=0):
        # Sombra de contato quente e cor ungueal com borda livre clara.
        rgb=[]
        for base,shadow,polish,shine in zip((241,188,147),(147,76,51),(253,193,161),(255,226,199)):
            col=base+(shadow-base)*np.clip(t,-.12,.94)
            col+=nail*(polish-col)*.8
            col+=edge*(shadow-col)*.92
            col+=glint*(shine-col)*.84
            rgb.append(col)
        # Reamostrar cada pincelada pela distância percorrida no espaço.
        # Evita excesso de depósitos nas regiões estreitas e junto às unhas.
        data=np.stack(np.broadcast_arrays(x,y,z,*rgb),axis=-1)
        output=[]
        for row in data:
            ds=np.linalg.norm(np.diff(row[:,:3],axis=0),axis=1)
            d=np.r_[0,np.cumsum(ds)]
            t=np.linspace(0,d[-1],int(d[-1]/pitch)+2)
            output.append(np.stack([np.interp(t,d,ch) for ch in row.T],axis=1))
        x,y,z,r,g,b=np.concatenate(output).T
        for xx in [x,1024-x]:
            brush(xx,y,z,[r,g,b],pitch)
    pitch=.93
    cx,w,by,bz,dy,dz,py,pz=trajetorias(PE,.95)
    # As bordas dos dois perfis se encontram na lateral e na face medial.
    for dorso in [True,False]:
        cy,cz=(dy,dz) if dorso else (py,pz)
        dist=np.hypot(cy-by,cz-bz)
        # Espaçamento por extensão do percurso, inclusive no contorno da sola.
        steps=int(2*np.max(w+dist)/pitch)+1
        u=np.linspace(-1,1,steps)
        U=PchipInterpolator([-1,-.86,-.63,-.31,0,.31,.63,.86,1],[-1,-.959,-.767,-.4,0,.4,.767,.959,1])(u)
        if dorso:
            h=PchipInterpolator([-1,-.84,-.58,-.24,.09,.45,.77,1],[0,.37,.68,.90,1,.91,.56,0])(u)
        else:
            h=PchipInterpolator([-1,-.81,-.51,0,.54,.82,1],[0,.55,.9,1,.86,.48,0])(u)
        x=cx+w*U
        y=by+(cy-by)*h
        z=bz+(cz-bz)*h
        # A cabeça do primeiro metatarso avança em relação à do quinto.
        z+=s((bz-60)/100)*(10*U-4*U**2)
        y-=s((bz-45)/90)*2*U
        mala=bell((y-1639+4*U)/11)*bell((abs(U)-.96)/.13)
        x+=1.3*mala*U
        arch=bell((z-56)/48)*s((y-1680)/70)*s((U+.16)/.88)
        x-=8.4*arch
        if not dorso:
            y-=24*arch*bell((U-.51)/.48)
        tendons=bell((z-91)/49)*s((y-1622)/60)*h*(bell((U-.42)/.11)+.63*bell((U+.13)/.11))
        if dorso:
            y-=1.8*tendons
            z+=1.4*tendons
        # Traços nas saliências do tornozelo e tendões, luz no peito do pé.
        shade=.10+.19*abs(u)**3-.1*h+.05*U-.07*mala
        shade+=.59*bell((y-1650-5*U)/12)*bell((abs(u)-.79)/.052)
        if dorso:
            shade-=.07*tendons
            shade+=.19*bell((y-1734)/7)*bell((U-.39)/.087)
        else:
            shade+=.17*h+.22*arch
        shade+=.14*s((y-1740)/16)
        paint(x,y,z,shade,pitch)

    for i,(base,tip,r,avanco,start,top,ground) in enumerate(DEDOS):
        # Flexão da articulação proximal, sulco distal e polpa independente.
        end=FRENTE[i]+avanco
        knots=[]
        for q,width,up,low in [
            (0,.79,.26,.54),(.19,1.04,.15,.78),(.39,1,.12,.87),(.53,.96,.19,.86),
            (.66,.983,.26,.92),(.78,.977,.33,.985),(.87,.89,.41,1),
            (.945,.72,.49,.961),(.985,.42,.59,.85),(1,.025,.70,.725)]:
            yy=top+(ground-top)*up
            floor=top+(ground-top)*low
            z=start+(end-start)*q
            mid=base+(tip-base)*s((q-.05)/.86)
            knots.append((mid,r*width,yy*.47+floor*.53,z,yy,z,floor,z))
        mid,w,by,bz,dy,dz,py,pz=trajetorias(knots,.63)
        u=np.linspace(-1,1,98 if i==0 else 63)
        v=PchipInterpolator([-1,-.8,-.45,0,.45,.8,1],[-1,-.94,-.58,0,.58,.94,1])(u)
        h=PchipInterpolator([-1,-.83,-.54,0,.54,.83,1],[0,.53,.865,1,.865,.53,0])(u)
        q=(bz-start)/(end-start)
        x=mid+w*v
        for upper in [True,False]:
            y=by+((dy if upper else py)-by)*h
            shade=.09+.48*abs(u)**3+.04*bell((q-.12)/.18)+.17*s((q-.87)/.13)
            if upper:
                crease=.50+.028*v+.035*v*v
                shade+=.28*bell((q-crease)/.021)*bell((u-.2)/.6)
                # As unhas acompanham a curvatura de cada falange.
                f=((q-.804)/.13)**4+(v/(.61 if i==0 else .64))**4
                nail=s((1.45-f)/.65)
                edge=.89*bell((f-1.06)/.65)
                shine=nail*(.81*bell((q-.908)/.026)+.5*bell((q-.767)/.021)*bell((v+.24)/.24))
                y-=.53*nail
                paint(x,y,bz,shade,.625,nail,edge,shine)
            else:
                shade+=.32*h+.16*bell((q-.58)/.05)
                paint(x,y,bz,shade,.625)
