# moves the recorded edges together with the houses that stepped back from the new rivers
import json,re,base64,struct,math
A=json.load(open('base5/wtn.json'));B=json.load(open('g/d/wtn.json'));p='g/sea/edges.js';s=open(p).read();m=re.search(r"EDGES = '([^']+)'",s);raw=base64.b64decode(m[1]);E=[list(struct.unpack_from('<8h',raw,i)) for i in range(0,len(raw)-15,16)];print(len(raw)%16,len(E),E[:2])
def houses(J):
    R=J['H']['raw'];o=0;H=[]
    off=[0]
    for n in R['n']: off.append(off[-1]+n)
    for cx,cz,a,k in J['H']['cells']:
        for i in range(a,a+k):
            P=[(cx*256+R['X'][2*q]/10,-(cz*256+R['X'][2*q+1]/10)) for q in range(off[i],off[i+1])];H.append((min(q[0] for q in P),max(q[0] for q in P),min(q[1] for q in P),max(q[1] for q in P),R['h'][i]))
    return H
ha,hb=houses(A),houses(B);print(len(ha),len(hb));mv=[]
if len(ha)==len(hb):
    for a,b in zip(ha,hb):
        d=(b[0]-a[0],b[2]-a[2])
        if max(map(abs,d))>.05: mv.append((a,d))
la,lb=A['lot'],B['lot'];kb={tuple(q[2:]) for q in lb}
rest=[q for q in lb if q not in la]
for q in la:
    if q in lb: continue
    c=[r for r in rest if r[2:]==q[2:]]; c=min(c,key=lambda r:math.dist(r[:2],q[:2]),default=None); bb=(q[0]-q[2]/2,q[0]+q[2]/2,q[1]-q[3]/2,q[1]+q[3]/2,q[4]); mv.append((bb,(c[0]-q[0],c[1]-q[1]) if c and math.dist(c[:2],q[:2])<60 else None)); print('lot',q,'->',c)
out=[];n=g=0
for e in E:
    x,z=(e[0]+e[3])/20,(e[2]+e[5])/20;hit=next((d for (x0,x1,z0,z1,h),d in mv if x0-.6<x<x1+.6 and z0-.6<z<z1+.6),0)
    if hit is None: g+=1;continue
    if hit:
        n+=1
        for i,v in((0,hit[0]),(3,hit[0]),(2,hit[1]),(5,hit[1])): e[i]+=round(v*10)
    out.append(e)
print('moves',[(tuple(round(v) for v in a),d and tuple(round(v,1) for v in d)) for a,d in mv],'edges moved',n,'gone',g)
import sys
if '-w' in sys.argv: open(p,'w').write(s.replace(m[1],base64.b64encode(b''.join(struct.pack('<8h',*e) for e in out)).decode()))
cnt=[(q[:5],sum(1 for e in E if abs((e[0]+e[3])/20-q[0])<q[2]/2+2 and abs((e[2]+e[5])/20-q[1])<q[3]/2+2)) for q in la if q[4]>70]
print(len(cnt),sum(1 for c in cnt if c[1]),cnt[:6],[c for c in cnt if 380<c[0][1]<430])
