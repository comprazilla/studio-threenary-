"""Acabamento 3D, sem amostrar/projetar a foto. Uso: script INPUT OUTPUT."""
import base64,gzip,json,sys
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix

def field(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def g(v,c,d): return np.exp(-((v-c)/d)**2)
def unpack(mesh,key,typ):
    return np.frombuffer(gzip.decompress(base64.b64decode(mesh[key])),typ).copy()
def pack(a):
    return base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(),6,mtime=0)).decode()
def normal(p,f):
    # Source mesh index winding is outward in world Y-up.
    cross=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
    n=np.zeros_like(p)
    for k in range(3): np.add.at(n,f[:,k],cross)
    if np.sum(n[:,2]*p[:,2])<0: n=-n
    return n/np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12)
def update_skin(c,p,n):
    x,y,z=p.T; a=abs(x)
    # Strict protection: do not repaint the head/neck, hands/palms and wrist,
    # nor the technical modest support underneath the clothes.
    hand=field(.112,.129,a)*field(.625,.660,y)*(1-field(.881,.903,y))
    headneck=field(1.258,1.278,y)*(1-field(.060,.096,a))
    support=(np.ptp(c,axis=1)<46)
    use=(1-headneck)*(1-field(1.326,1.351,y))*(1-hand)*(~support)
    back=field(.10,.68,-n[:,2]); side=field(.24,.92,abs(n[:,0]))
    front=field(.24,.83,n[:,2])
    # Readable but low-contrast shoulder blades, thoracic gutter and a
    # soft falloff around rear elbows, knees and Achilles.
    scap= g(a,.079,.038)*g(y,1.264,.112)
    spine=g(a,.009,.020)*g(y,1.199,.153)
    flank=g(a,.138,.035)*g(y,1.062,.141)
    tricep=g(a,.152,.052)*g(y,1.108,.110)
    elbow=g(a,.172,.048)*g(y,.997,.032)
    pop=g(y,.504,.041)*g(a,.066,.066)
    calf=g(y,.375,.108)*g(a,.071,.075)
    achilles=g(y,.168,.033)
    value=back*(11.2*scap-9.4*spine-6.9*flank+8.9*tricep-8.1*elbow-7.4*pop+9.5*calf-6.2*achilles)
    value+=side*(3.4*calf-3.3*elbow)+front*(1.7*calf+1.6*g(y,.590,.20))
    warm=back*(2.1*scap+2.8*elbow+2.0*pop-1.3*calf)
    # Fine deposits below the broad tonal structure, independent of zoom.
    grain=.70*np.sin(x*1021+y*617+z*431)*np.sin(y*399-z*171)+.35*np.sin(y*1705+z*452)
    grain*=.36+.64*back
    rgb=c+use[:,None]*(value[:,None]*[.78,1.,.98]+warm[:,None]*[.64,-.23,-.56]+grain[:,None])
    return np.rint(rgb).clip(0,255).astype('u1')
def shoe(p,f,c):
    x,y,z=p.T
    # The two separate sneakers keep every vertex id and every triangle.
    # A shallow bevel rolls the rectangular vertical heel and bottom rim;
    # sole contact and the real laces/collar remain in the old coordinates.
    cx=np.sign(x)*(.0716-.0014*field(-.03,.15,z))
    rear=1-field(-.074,-.022,z)
    edge=field(.031,.048,abs(x-cx))
    low=1-field(.020,.061,y)
    topheel=field(.024,.055,y)*(1-field(.077,.105,y))*rear
    q=p.copy()
    q[:,0]-=(x-cx)*(.13*rear*(.53*low+.47*topheel)+.061*edge*low)
    q[:,2]+=.0044*rear*(.65*edge+.35*(1-field(.008,.026,y)))*(1-field(.053,.100,y))
    q[:,1]+=field(.001,.009,y)*(1-field(.013,.026,y))*(.0016*rear+.0006*edge)
    zedge=field(.110,.164,z)*(1-field(.008,.023,y))
    q[:,2]-=.0019*zedge
    edges=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0)
    r=np.r_[edges[:,0],edges[:,1]];col=np.r_[edges[:,1],edges[:,0]]
    A=coo_matrix((np.ones(len(r)),(r,col)),shape=(len(p),len(p))).tocsr()
    den=np.maximum(1,np.asarray(A.sum(axis=1)).ravel())
    active=field(.0035,.009,y)*(1-field(.052,.099,y))*(.31+.32*rear)
    for _ in range(5):
        delta=(A@q)/den[:,None]-q
        q+=active[:,None]*np.clip(delta,-.0025,.0025)
    q[y<=.0035,1]=y[y<=.0035]
    q[y>=.099]=p[y>=.099]
    n=normal(q,f)
    x,y,z=q.T
    # Off-white leather, raised cream foxing and a red collar from the
    # original color tags. The pigment seams respond to surface direction.
    soleLine=.025+.008*field(.122,.169,z)+.0026*(1-field(-.074,-.025,z))
    ring=y-soleLine
    sole=1-field(-.004,.004,ring)
    outsole=1-field(.006,.011,y)
    upper=1-sole
    toe=field(.098,.160,z)
    lateral=field(.43,.88,abs(n[:,0])); rearPlane=field(.22,.90,-n[:,2])
    raised=2.2*g(ring,.0064,.0026)-10.1*g(ring,-.002,.0023)
    fineHorizontal=1.0*np.sin(y*3150)*(1-outsole)*sole*lateral
    heelSeam=8.7*g(z,-.052+.12*(y-.042),.0025)*rearPlane*upper*(1-field(.077,.109,y))
    toeSeam=6.0*g(z,.100+.03*(1-lateral),.0026)*upper*lateral
    panel=4.2*toe*upper+3.1*field(.18,.8,n[:,1])*upper-5.2*rearPlane-2.9*lateral
    base=c.copy()
    pale=np.ptp(c,axis=1)<45
    white=c*.45+np.array([238,234,228])*.55
    rubber=white*.38+np.array([229,224,215])*.62
    white=white*(1-sole[:,None])+rubber*sole[:,None]
    detail=raised+fineHorizontal+panel-heelSeam-toeSeam-5.8*outsole
    base[pale]=white[pale]+detail[pale,None]*[.92,1,1.04]
    # Retain the recognizable red counter and give it very subtle volume.
    base[~pale]+=((-5.3*rearPlane+3.4*field(.20,.85,n[:,1]))[~pale,None])*[1,.45,.49]
    return q.astype('<f4'),np.rint(base).clip(0,255).astype('u1')

def main(src,dst):
    if Path(src).resolve()==Path(dst).resolve(): raise SystemExit('Use arquivos separados: entrada e saída.')
    doc=json.loads(Path(src).read_bytes()); result={}
    for m in doc['meshes']:
        kind=m['name']
        if kind not in ('skin','shoes'): continue
        p=unpack(m,'p','<f4').reshape(-1,3)
        f=unpack(m,'i','<u4').reshape(-1,3)
        c=unpack(m,'c','u1').reshape(-1,3)
        if kind=='skin': new=update_skin(c.astype(float),p,normal(p,f))
        else:
            q,new=shoe(p,f,c.astype(float))
            m['p']=pack(q)
            result['shoe_vertices_moved']=int(np.count_nonzero(np.any(p!=q,axis=1)))
            result['shoe_max_mm']=float(np.linalg.norm(q-p,axis=1).max()*1000)
            assert np.array_equal(q[p[:,1]<=.0035,1],p[p[:,1]<=.0035,1])
        m['c']=pack(new)
        result[kind+'_paint_vertices']=int(np.count_nonzero(np.any(new!=c,axis=1)))
    Path(dst).write_text(json.dumps(doc,separators=(',',':')),encoding='utf-8')
    print(json.dumps(result,ensure_ascii=False))

if __name__=='__main__':
    if len(sys.argv)!=3: raise SystemExit('Uso: corrigir-pintura-sapatos.py ENTRADA.json SAIDA.json')
    main(*sys.argv[1:])
