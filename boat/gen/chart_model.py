# the standing things of the chart as numbers for WebGL: d/chart.json
import sys,math,json,base64,numpy as np
S='/tmp/claude-0/s/474825245842/scratchpad/'
import os;os.environ['FLAT']='1'
G={'__name__':'x'};exec(open(S+'cg/p.py').read(),G)
OUT=[];U=.2
def c565(c): r,g,b=(int(max(0,min(255,v))) for v in c);v=(r>>3)<<11|(g>>2)<<5|b>>3;return v-65536 if v>32767 else v
def q(v): return int(max(-32767,min(32767,round(v/U))))
def dump(IT,X=0,Z=0,gy=None):
    a=[];gy=gy or (lambda x,z:0);X_=lambda v:q(v-X);Z_=lambda v:q(v-Z);N={}
    for z,f,b,p in IT:
        N[f]=N.get(f,0)+1
        if f=='ext':
            P,h,wc,rc,y0,rf,fl,ridge,rh=p;n=len(P);A=sum(P[i][0]*P[(i+1)%n][1]-P[(i+1)%n][0]*P[i][1] for i in range(n));P=P[::-1] if A<0 else P;g=gy(sum(v[0] for v in P)/n,sum(v[1] for v in P)/n);r=ridge is not None and n==4 and rh>0
            a+=[1,n,fl,q(y0+g) if y0 else q(max(0,g-3)) if g else 0,q(h+g),c565(wc),c565(rc),1 if r else 0]
            if r: a+=[X_(ridge[0][0]),Z_(ridge[0][1]),X_(ridge[1][0]),Z_(ridge[1][1]),q(rh)]
            for v in P: a+=[X_(v[0]),Z_(v[1])]
        elif f=='tree': a+=[2,X_(p[0]),Z_(p[1]),q(p[2]),p[3]%4,q(gy(p[0],p[1]))]
        elif f in('palm','shade'): a+=[3 if f=='palm' else 4,X_(p[0]),Z_(p[1]),int(abs(p[2])*100)%628,q(gy(p[0],p[1]))]
        elif f=='car': a+=[5,X_(p[0]),Z_(p[1]),int(p[2]*1000),c565(p[3])]
        elif f=='boat': a+=[6,X_(p[0]),Z_(p[1]),int(p[2]*1000),q(p[3]),c565(p[4])]
        elif f=='hull3': H0,y,c,dc=p;a+=[1,len(H0),0,0,q(y),c565(c),c565(dc),0];A=sum(H0[i][0]*H0[(i+1)%len(H0)][1]-H0[(i+1)%len(H0)][0]*H0[i][1] for i in range(len(H0)));H0=H0[::-1] if A<0 else H0;[a.extend((X_(v[0]),Z_(v[1]))) for v in H0]
        elif f=='cone': x,z_,r,y0,y1,c,n=p;g=gy(x,z_);a+=[7,X_(x),Z_(z_),q(r),q(y0+g),q(y1+g),c565(c),n]
        elif f=='dome': x,z_,r,y,c=p;a+=[8,X_(x),Z_(z_),q(r),q(y+gy(x,z_)),c565(c)]
        elif f=='line':
            P,c,w=p;g=gy(P[0][0],P[0][1]);a+=[9,len(P),q(w*.5),c565(c)]
            for v in P: a+=[X_(v[0]),Z_(v[1]),q(v[2]+g)]
        elif f=='hump':
            e=p[0];n=17;a+=[10,n,q(e['w']+1.4),q(2),c565((236,228,212)),1]
            for i in range(n): t=-1+2*i/(n-1);a+=[X_(e['x']),Z_(e['z']+t*e['L']),q(e['h']*math.cos(t*math.pi/2)**2+.6)]
        elif f=='sailq': x,z_,y,y1,w=p;a+=[11,X_(x),Z_(z_),q(y),q(y1),q(w)]
        elif f=='stad': a+=[12,X_(p[0]),Z_(p[1])]
        elif f=='dots': pass
        elif f=='plane': a+=[13,X_(p[0]),Z_(p[1]),int((p[4] if len(p)>4 else 0)*1000),q(p[2]*10)]
    return a,N
main,N=dump(G['IT']);B=G['J']['br'];n=40;main+=[10,n,q(9),q(3),c565((250,250,246)),1]
for i in range(n): z=B['z1']+(B['z0']-B['z1'])*i/(n-1);main+=[q(B['x']),q(z),q(B['h']*min(1,max(0,(z-B['z1'])/120),max(0,(B['z0']-z)/120))+.6)]
for z in np.arange(B['z1']+150,B['z0']-100,70):
    P=[(B['x']-6,z-2),(B['x']+6,z-2),(B['x']+6,z+2),(B['x']-6,z+2)];main+=[1,4,0,0,q(B['h']-2),c565((190,188,182)),c565((190,188,182)),0]+[v for p in P for v in(q(p[0]),q(p[1]))]
for z in(-1420,-1660):
    for e in(-10,10): main+=[1,4,0,0,q(104),c565((240,240,236)),c565((224,90,60)),0]+[v for p in((e-2,-3),(e+2,-3),(e+2,3),(e-2,3)) for v in(q(B['x']+p[0]),q(z+p[1]))]
    for e in(-10,10):
        for s in range(1,7):
            for t in(-1,1): main+=[9,2,q(.35),c565((236,238,240)),q(B['x']+e),q(z),q(102-s*3),q(B['x']+e*.9),q(z+t*s*19),q(18)]
print(N,len(main));parts=[(0,0,0,None,main)]
G['FLAT']='x'
for n in range(18):
    d=G['one'](n);HW=d['HW'];M=49;s=np.linspace(-HW,HW,M);xx,zz=np.meshgrid(s,s);o_=np.linspace(-.5,.5,7)*(s[1]-s[0]) if n==12 else [0];h=np.mean([np.maximum(d['H'](xx+u,zz+v),0) for u in o_ for v in o_],axis=0);h[np.hypot(xx,zz)>HW*.97]=0
    a,N=dump(d['IT'],d['X'],d['Z'],G['GY']);print(n,N,round(float(h.max())),len(a));parts.append((d['X'],d['Z'],HW,np.round(h/U).astype(np.int16),a))
o=[len(parts)]
for X,Z,HW,h,a in parts:
    L=len(a);o+=[round(X/5),round(Z/5),round(HW*4) if HW else 0,L&32767,L>>15];o+=list(h.ravel()) if h is not None else [];o+=a
A=np.array(o,dtype=np.int16);json.dump(base64.b64encode(A.tobytes()).decode(),open(S+'g/d/chart.json','w'));print(len(o)*2,'bytes')
