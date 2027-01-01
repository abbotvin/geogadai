import json,math,base64,struct,collections
s=open('/tmp/claude-0/s/474825245842/scratchpad/edge.out').read()
d=json.JSONDecoder().raw_decode(s)[0]
if isinstance(d,str): d=json.loads(d)
ok=lambda e:380<(e[0]+e[3])/2<2080 and -1260<(e[2]+e[5])/2<607
def merge(L,cosm=.995):
    # chain segments that share an end and direction
    seen=set();S=[]
    for e in L:
        a,b=tuple(e[:3]),tuple(e[3:]);k=tuple(sorted((tuple(round(v*2) for v in a),tuple(round(v*2) for v in b))))
        if k in seen: continue
        seen.add(k);S.append([a,b])
    ends=collections.defaultdict(list);K=lambda p:tuple(round(v) for v in p)
    for i,(a,b) in enumerate(S):
        ends[K(a)].append(i);ends[K(b)].append(i)
    used=[0]*len(S);out=[]
    def dr(a,b):
        l=math.dist(a,b) or 1;return [(b[i]-a[i])/l for i in range(3)]
    for i,(a,b) in enumerate(S):
        if used[i]: continue
        used[i]=1;D=dr(a,b)
        for flip in (0,1):
            while 1:
                p=b if not flip else a;hit=0
                kk=K(p)
                for dx in(-1,0,1):
                  for dy in(-1,0,1):
                    for dz in(-1,0,1):
                      for j in ends.get((kk[0]+dx,kk[1]+dy,kk[2]+dz),()):
                        if used[j] or hit: continue
                        c,e=S[j]
                        if math.dist(c,p)>1.3: c,e=e,c
                        if math.dist(c,p)>1.3: continue
                        q=dr(c,e);s=1 if not flip else -1
                        if sum(x*y for x,y in zip(q,D))*s>cosm: used[j]=1;hit=e
                if not hit: break
                if flip: a=hit
                else: b=hit
        out.append((a,b))
    return out
T=merge([e for e in d['T'] if ok(e)]);V=merge([e for e in d['V'] if ok(e)],.98)
T=[s for s in T if math.dist(*s)>5];V=[s for s in V if math.dist(*s)>7]
print(len(T),len(V),sum(math.dist(*s) for s in T),sum(math.dist(*s) for s in V))
# clusters
A=[(0,s) for s in T]+[(1,s) for s in V];P=list(range(len(A)))
def f(i):
    while P[i]!=i: P[i]=P[P[i]];i=P[i]
    return i
G=collections.defaultdict(list)
for i,(k,(a,b)) in enumerate(A):
    n=max(1,int(math.hypot(a[0]-b[0],a[2]-b[2])/3))
    for t in range(n+1):
        x=a[0]+(b[0]-a[0])*t/n;z=a[2]+(b[2]-a[2])*t/n;G[(int(x//4),int(z//4))].append(i)
for (x,z),L in list(G.items()):
    for dx,dz in((0,0),(1,0),(0,1),(1,1),(1,-1)):
        M=G.get((x+dx,z+dz))
        if M:
            for i in L+M: P[f(i)]=f(L[0])
C=collections.defaultdict(list)
for i in range(len(A)): C[f(i)].append(i)
print('clusters',len(C),sorted((len(v) for v in C.values()))[-12:])
B=sorted(C.values(),key=lambda v:-max(max(A[i][1][0][1],A[i][1][1][1]) for i in v))
top=[max(max(A[i][1][0][1],A[i][1][1][1]) for i in v) for v in B];print(sum(t>30 for t in top),top[:5],sum(sum(math.dist(*A[i][1]) for i in v) for v,t in zip(B,top) if t>30))
buf=b'';n=0
for id,(v,t) in enumerate(zip(B,top)):
    if t<30: continue
    for i in v:
        k,(a,b)=A[i];buf+=struct.pack('<8h',*[round(q*10) for q in (*a,*b)],k,min(id,32000));n+=1
print(n,len(buf))
open('/tmp/claude-0/s/474825245842/scratchpad/g/sea/edges.js','w').write("// Edges of the tall houses of the middle of the town, measured from the model: ends in tenths of a metre, 1 for an upright one, number of the house (the tallest first).\nexport const EDGES = '"+base64.b64encode(buf).decode()+"';\n")
json.dump([[ [list(A[i][1][0]),list(A[i][1][1]),A[i][0]] for i in v] for v,t in zip(B,top) if t>=30],open('/tmp/claude-0/s/474825245842/scratchpad/edge_b.json','w'))
