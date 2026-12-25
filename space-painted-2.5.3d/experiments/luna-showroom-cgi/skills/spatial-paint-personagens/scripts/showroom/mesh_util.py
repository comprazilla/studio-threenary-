import numpy as np
def clip(v,f,y,keep_above):
    out=list(v.copy()); edge={}; tris=[]
    def crossing(a,b):
        k=tuple(sorted((int(a),int(b))))
        if k not in edge:
            p=v[a]+(y-v[a,1])/(v[b,1]-v[a,1])*(v[b]-v[a]);p[1]=y;edge[k]=len(out);out.append(p)
        return edge[k]
    inside=v[:,1]<y if keep_above else v[:,1]>y
    for t in f:
        ok=inside[t]
        if ok.all():tris.append(list(t));continue
        if not ok.any():continue
        p=[]
        for a,b in zip(t,np.roll(t,-1)):
            if inside[a]:p.append(int(a))
            if inside[a]!=inside[b]:p.append(crossing(a,b))
        for j in range(1,len(p)-1):tris.append([p[0],p[j],p[j+1]])
    a=np.asarray(out);f=np.asarray(tris,np.int64);used=np.unique(f);m=np.full(len(a),-1);m[used]=np.arange(len(used));return a[used],m[f]
def loops(v,f):
    edges=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1);e,n=np.unique(edges,axis=0,return_counts=True);b=e[n==1];return b
def order(v,ids,center): 
    a=np.arctan2(v[ids,2]-center[1],v[ids,0]-center[0]);k=np.argsort(a);return ids[k],a[k]
def orient(v,f):
    vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()/6
    if vol<0:f=f[:,[0,2,1]]
    return f
def consistent(v,f):
    # orient all neighboring faces coherently, preserving topology
    from collections import defaultdict,deque
    edges=defaultdict(list)
    for i,t in enumerate(f):
        for a,b in zip(t,np.roll(t,-1)):edges[min(a,b),max(a,b)].append((i,a<b))
    adj=[[]for _ in f]
    for a in edges.values():
        if len(a)==2:
            (i,d),(j,e)=a;adj[i].append((j,d==e));adj[j].append((i,d==e))
    signs=np.full(len(f),-1,np.int8)
    for i in range(len(f)):
        if signs[i]>=0:continue
        signs[i]=0;queue=deque([i])
        while queue:
            a=queue.popleft()
            for b,s in adj[a]:
                if signs[b]<0:signs[b]=signs[a]^s;queue.append(b)
    f=f.copy();f[signs==1]=f[signs==1][:,[0,2,1]];return orient(v,f)
