"""Pinceladas em milímetros de folha. Origem horizontal no eixo da cabeça."""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline

def suave(t):
    u = np.clip(t, 0, 1)
    return u*u*(3-2*u)

def luz(t):
    return np.exp(-t*t)

def cor(s, y, valor, cume=0):
    """Estrias por trajetória. Os reflexos se interrompem entre grupos de fios."""
    fase = s + .068*np.sin(4*s+.014*y)
    sulco = np.cos(6.28*fase)
    fibra = np.sin(s*27)+.68*np.cos(s*9.7)+.5*np.sin(s*53)
    linha = suave((sulco-.68)*3.4)
    cobre = luz((y-85-3*fibra-4*sulco)/10)*suave((y-36)/38)
    brilho = (cobre+.52*luz((y-383-15*np.cos(s))/25)+.36*luz((y-542-16*sulco)/37))
    brilho *= (1-linha)*(.51+.26*fibra)*(1+.3*cume)
    tom = valor*(1-.32*linha+.065*fibra+.10*cume-.06*sulco)
    return [14+67*tom+49*brilho*valor,7+31*tom+38*brilho*valor,6+15*tom+27*brilho*valor]

def gerar(brush):
    # Raízes na têmpora, virada acima da orelha, osso parietal,
    # occipital e queda livre. Cada guia tem sua própria profundidade.
    # y   implantação x,z      lateral x,z    posterior x,z   nuca z
    tabela=np.array([
       [16,  1,   2,   4,    0,   2,   -2,   -3],
       [20, 18,  29,  29,    2,  22,  -26,  -32],
       [36, 45,  53,  60,    0,  44,  -55,  -71],
       [60, 62,  68,  84,    2,  64,  -69,  -94],
       [88, 70,  73,  99,    4,  73,  -81, -111],
       [123,74,  68, 106,    4,  81,  -85, -121],
       [157,74,  63, 111,   -7,  85,  -85, -123],
       [189,82,  31, 115,  -14,  83,  -90, -122],
       [215,85,  10, 119,  -20,  86,  -90, -121],
       [267,79,   3, 132,  -23,  99,  -94, -123],
       [326,65, -28, 153,  -42, 111, -109, -131],
       [400,71, -89, 175,  -79, 125, -126, -139],
       [485,63,-109, 189,  -96, 144, -133, -149],
       [580,60,-124, 195, -114, 143, -152, -156],
       [654,56,-136, 174, -123, 132, -142, -147],
       [732,54,-139, 149, -118, 107, -140, -132],
       [792,54,-117, 148, -109, 105, -123, -121]])
    trilha=PchipInterpolator(tabela[:,0],tabela[:,1:],axis=0)
    for lado in [-1,1]:
        y=np.arange(16,791,1.09)[:,None]
        a,b,c,d,e,f,g=trilha(y[:,0]).T
        eixo=np.arange(5)
        u=np.linspace(0,4,239)
        x=CubicSpline(eixo,np.stack([np.zeros_like(a),e*.54,e,c,a]))(u).T
        z=CubicSpline(eixo,np.stack([g,.83*g+.17*f,f,d,b]))(u).T
        q=u*3.1+.18*np.sin(.014*y+u*2.1+lado)
        relevo=-np.cos(6.28*q)*suave((y-16)/32)
        x+=1.9*relevo*suave(u/3)
        z-=2.5*relevo+4*suave((y-220)/72)*np.sin(u*4.8+lado*.43)
        # Laço entre a ponta e a borda externa de cada mecha.
        cauda=suave((y-560)/159)
        x+=cauda*(5*np.sin(q*2.3)+9*np.sin(1.9*u+lado))
        limite=717+33*np.cos(4*u+lado)+32*relevo-38*suave((u-2)/1.5)
        keep=(y<limite)&((u<=3.09)|(y<447-61*(u-3)))
        v=(.67-.32*suave((y-171)/110)+.11*np.cos(3*u))*np.ones_like(x)
        colors=cor(q,y,v)
        brush(512+lado*x[keep],np.broadcast_to(y,x.shape)[keep],z[keep],[col[keep] for col in colors],1.45)

    # Franja em leque, com risca à direita e curvatura variável entre os cílios.
    # A ponta de cada fita é desenhada individualmente.
    pontas=[(-84,189),(-78,158),(-71,154),(-66,150),(-61,153),(-54,150),
            (-46,151),(-36,153),(-29,149),(-19,151),(-10,155),(3,156),
            (16,155),(25,154),(32,151),(45,150),(50,153),(59,152),
            (66,150),(73,154),(79,176)]
    for i,(fim,h) in enumerate(pontas):
        base=fim-11+5*np.sin(i*1.7) if abs(fim)<62 else fim-2*np.sign(fim)
        a=base/90
        guias=np.array([
           [7,17,  4,3],
           [6+base*.27,23+6*a*a,44-7*a*a,7],
           [5+base*.64,41+9*a*a,75-14*a*a,9],
           [base*.91,75+4*a*a,99-25*a*a,9],
           [base,108,101-38*a*a,8],
           [base+.35*(fim-base),h-19,101-42*a*a,5],
           [fim,h,98-49*a*a,.12]])
        t=np.linspace(0,6,337)[:,None]
        x,y,z,w=CubicSpline(np.arange(7),guias)(t[:,0]).T[:,:,None]
        v=np.linspace(-1,1,24)
        w=np.maximum(.03,w)
        z=z-5*suave((y-127)/40)*abs(a)+2.4*(1-v*v)-3*v*a+1.6*np.cos(i*1.7)
        x=x+w*v
        q=i+.48*v+.020*np.sin(.09*y+i)
        c=cor(q,y,.84-.32*suave((y-100)/50),1-v*v)
        edge=1-.45*suave((abs(v)-.76)/.21)
        brush(512+x,y,z,[s*edge for s in c],.91)

    def mecha(keys,lado,largura=1,valor=.77,pitch=1.02,fechar=True):
        # x,y,z, meia largura, inclinação em profundidade
        keys=np.asarray(keys,float)
        dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(keys[:,:3],axis=0),axis=1))]
        t=np.linspace(0,dist[-1],int(dist[-1]/(.88*pitch))+1)[:,None]
        x,y,z,w,d=PchipInterpolator(dist,keys)(t[:,0]).T[:,:,None]
        v=np.linspace(-1,1,max(4,int(2.2*max(keys[:,3])*largura/pitch)+2))
        w=w*largura
        q=v*(1.25+.04*largura)+.08*np.cos(.027*y)+.42*lado
        cume=(1-v*v)*(.77+.23*np.cos(5*v))
        colors=cor(q,y,valor*(1-.55*suave((abs(v)-.80)/.2)),cume)
        for face in ([1,-1] if fechar else [1]):
            volume=face*.43*cume+v*d
            brush(512+lado*(x+v*w),y,z+w*volume,[c*(.66 if face<0 else 1) for c in colors],pitch)

    for lado in [-1,1]:
        # Mechas longas, uma parte à frente do ombro, outra junto à escápula.
        mecha([[16,23,27,3,0],[73,60,53,12,-.44],[91,124,54,14,-.55],
               [88,184,44,13,-.72],[87,250,55,14,-.66],[94,310,72,17,-.47],
               [103,357,88,18,-.5],[118,403,110,18,-.55],[133,453,127,16,-.64],
               [143,505,119,14,-.65],[141+lado*2,550,99,10,-.5],
               [130+lado*7,583,92,5,-.09],[112+lado*11,605+9*lado,86,.1,0]],lado,pitch=1.0)
        mecha([[81,92,54,4,0],[79,196,53,6,-.33],[83,302,75,6,-.48],
               [95,380,100,5,-.45],[112,425,123,4,-.36],[115,471,142,2,0],
               [109+lado*5,501+13*lado,138,.05,0]],lado,valor=.59,pitch=.87)
        mecha([[95,126,34,4,-.67],[101,218,43,6,-.83],[110,336,62,8,-.52],
               [138,421,97,7,-.67],[156,492,93,6,-.55],[161,535,82,3,-.42],
               [149+lado*4,574,74,.1,0]],lado,pitch=.93)
        for j in range(3):
            mecha([[98,115,-13,4,-.38],[102+j*3,203,-39,10,-.74],[129+j*5,299,-63,14,-.5],
                   [155+j*9,382,-94,17,-.37],[182+j*13,462,-112,17,-.46],
                   [202+j*14,555,-117,14,-.91],[213+j*13,643,-114,11,-.55],
                   [206+j*13,691,-112,8,-.41],[175+j*18+lado*6,753-j*12+lado*7,-102,.11,0]],
                  lado,valor=.51-.04*j,pitch=1.31)
        # Fios soltos fora da massa principal.
        for j in range(2):
            mecha([[118,217,1,.35,0],[143,311,-32,.85,0],[194-j*16,412,-53,2.4,-.28],
                   [247-j*12,496,-62,4.6,-.24],[283-j*24,582,-56,3.7,-.26],
                   [289-j*21,625,-51,2.2,-.3],[273-j*6,670,-54,1.5,0],
                   [239+j*13,700+j*26,-67,.08,0]],lado,valor=.58,pitch=1.18)
