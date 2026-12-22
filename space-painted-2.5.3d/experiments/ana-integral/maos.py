"""Mãos da Ana. Eixo X da folha, alturas em Y, dorso voltado a Z positivo.
Os marcos de cada lado da falange são medidos no desenho, em vez de
deduzir a abertura dos dedos de uma escala global.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator as curva

# y, bordo ulnar, bordo radial, altura do dorso, altura palmar, torção
PALMA = [
 (861,246,296,26,-14,0),(870,245,294,26,-14,0),
 (881,238,294,25,-13,2),(894,231,299,24,-12,3),
 (912,222,303,23,-12,4),(924,214,305,22,-12,5),
 (940,204,298,20,-10,6),(950,211,282,16,-7,5),
 (958,224,274,11,-4,4),(966,245,261,7,0,2),(968,249,252,4,2,0)]
# y, bordos, centro em profundidade, altura dorsal e palmar locais
RAIOS = [
 [(919,222,230,2,4,5),(931,212,232,1,8,8),(944,201,225,0,9,9),
  (954,193,214,-1,8.5,8),(968,184,200,-4,7,8),(976,178,193,-7,6,7),
  (984,173,186,-11,5,6),(987,173,182,-13,3,4),(988.4,175,178,-14,1,1)],
 [(925,237,246,3,6,6),(941,220,248,3,11,10),(953,215,236,3,9,10),
  (969,208,226,2,8,9),(979,203,222,1,8.8,9),(987,200,217,0,8,8),
  (1002,192,209,-4,7.5,8),(1013,187,202,-8,6.7,7),(1019,186,197,-11,5,5),
  (1022,188,194,-13,3,3),(1023.4,190,192,-14,.8,.8)],
 [(935,253,261,5,7,7),(948,236,264,5,12,11),(959,232,254,5,10,11),
  (972,228,247,5,8.7,10),(984,223,242,5,9.7,10),(995,220,237,4,8,9),
  (1013,215,231,1,7.6,8),(1024,211,226,-2,7,8),(1036,207,220,-7,6,7),
  (1041,206,216,-9,5,5),(1043,207,213,-10,3,3),(1044,209,211,-11,1,1)],
 [(933,267,280,7,6,8),(947,255,282,7,12,11),(958,253,277,7,10,10),
  (974,253,271,8,8.7,10),(991,249,267,8,9,10),(1001,249,264,7,8,9),
  (1018,246,261,5,7.5,8),(1031,243,256,2,7,8),(1039,242,253,-1,5.6,6),
  (1043,243,249,-3,3,3),(1044,245,247,-4,1,1)],
 [(901,281,295,6,8,8),(916,273,303,5,14,14),(931,275,306,2,14,15),
  (944,284,305,-2,11,12),(954,287,305,-6,10,10),(964,290,306,-9,9,10),
  (974,291,307,-12,9,10),(983,294,310,-17,8,9),(989,299,311,-20,6,7),
  (992,304,311,-22,4,4),(993,307,310,-23,1,1)]]
# Prega interfalângica proximal, distal e implantação da unha.
MARCOS = [(955,971,976),(978,999,1008),(987,1015,1028),(994,1019,1029),(931,964,975)]


def bell(q):
    return np.exp(-q*q)


def sat(q):
    return np.clip(q,0,1)


def pele(luz, calor=0):
    return [241+luz+4*calor,188+luz-12*calor,147+luz-10*calor]


def gerar(brush):
    for ray,data in enumerate([PALMA]+RAIOS,-1):
        palma=ray<0
        thumb=ray==4
        tab=np.array(data)
        # Passos menores nas viradas laterais e na ponta.
        samples=180 if palma else 56 if thumb else 45
        Y=np.linspace(tab[0,0],tab[-1,0],int((tab[-1,0]-tab[0,0])/.51)+1)
        interp=curva(tab[:,0],tab[:,1:],axis=0)(Y).T[:,:,None]
        y=Y[:,None]
        t=np.linspace(-1,1,samples)
        u=t*(1.45-.45*t*t)
        left,right=interp[:2]
        x=left+(right-left)*(.5+.5*u)
        if palma:
            z0=(interp[2]+interp[3])*.5+u*interp[4]
            ext=(interp[2]-interp[3])*.5
        else:
            z0=interp[2]+(.8 if not thumb else -3.4)*u
        for dorsal in [True,False]:
            # Ombro da unha e almofada da polpa têm seções distintas.
            profile=curva([-1,-.94,-.68,-.30,.14,.56,.90,1],
                [0,.43,.84,.97,1,.91,.56,0] if dorsal else
                [0,-.35,-.71,-.95,-1,-.86,-.42,0])(u)
            edge=sat((abs(u)-.65)/.35)
            warm=0
            light=2-14*edge-3*u if dorsal else -9-13*edge+3*u
            if palma:
                z=z0+profile*ext
                if dorsal:
                    for i,(base,kx,ky) in enumerate([(256,214,932),(262,233,941),(269,253,948),(277,271,946)]):
                        dx=x-(base+(kx-base)*(y-871)/(ky-871))
                        line=bell(dx/3.7)*bell((y-922)/27)
                        knuckle=bell((x-kx)/7.1)*bell((y-ky)/8.6)
                        z=z+1.15*line+2.2*knuckle
                        light=light+6*line+11*knuckle-20*bell((dx+5.5)/1.4)*bell((y-ky+10)/12)
                        light=light-18*bell((x-kx-5)/1.7)*bell((y-ky)/6)
                    crease=bell((y-871-7*u)/1.4)*bell((u-.81)/.17)
                    light=light-38*crease-11*bell((x-289)/3)*bell((y-934)/10)
                else:
                    thenar=bell((x-283+.1*(y-901))/17)*bell((y-907)/27)
                    z=z-5*thenar+3*bell((x-253)/19)*bell((y-918)/16)
                    life=bell((x-267-.018*(y-901)**2)/1.12)*bell((y-902)/24)
                    mind=bell((y-926-.25*(x-243)+.004*(x-249)**2)/1.24)*bell((x-252)/25)
                    heart=bell((y-936-.24*(x-240)+.008*(x-238)**2)/1.15)*bell((x-238)/22)
                    light=light+7*thenar-36*life-34*mind-30*heart
                warm=bell((y-940)/20)*.65
                rgb=pele(light,warm)
            else:
                j1,j2,base=MARCOS[ray]
                tip=tab[-1,0]
                height=interp[3 if dorsal else 4]
                bend=bell((y-j1)/5)+.68*bell((y-j2)/4)
                z=z0+height*profile
                d1=y-j1+1.1*u*u-.8*u
                d2=y-j2+.8*u*u+.3*u
                folds=(bell(d1/.78)+.34*bell((d1+2.45)/.56)+bell(d2/.66))*bell(u/.57)
                z=z+(.32 if dorsal else 1.05)*folds
                light=light-(28 if dorsal else 43)*folds+6*bend*bell(u/.62)-11*bell((y-tip)/6)
                warm=.67*bend+.66*bell((y-tip)/10)
                rgb=pele(light,warm)
                if dorsal:
                    # Inclinação radial do polegar e leitos não concêntricos.
                    lateral=(u-(.4 if thumb else -.18+.045*ray))/(.49 if thumb else .53)
                    v=(y-base)/(tip-base)
                    boundary=np.maximum.reduce(np.broadcast_arrays(
                       lateral*lateral+.16*(v-.49)**2-1,
                       5*(.18*lateral*lateral-v),
                       7*(v+.12*lateral*lateral-.87)))
                    border=bell(boundary/.25)
                    fill=sat(.5-3.5*boundary)
                    glint=bell((lateral+.49)/.16)*bell((v-.47)/.24)
                    ivory=sat((v-.69)*12)
                    z=z+.65*fill-.34*border
                    rgb=[c*(1-fill)+fill*(n+glint*23+ivory*12)-border*42
                        for c,n in zip(rgb,[246,202,174])]
            for mirror in (False,True):
                brush(1024-x if mirror else x,y,z,rgb,.63)
