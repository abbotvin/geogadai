# The East river: narrower than the Port river, along the Navigators' street, from the Central canal to the northern strait. Runs after river.py.
# It also clears the trees from the new paths of the islands near the town.
import json,math,numpy as np
from shapely.geometry import Polygon,box,LineString,Point
from shapely.ops import unary_union
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';J=json.load(open(S+'g/d/wtn.json'));R=J['H']['raw']
Xw,Xe,Zn,Zs=1648,1658,-1060,7;XC=(Xw+Xe)/2;ZB=[[-880,7.4],[-700,7.4],[-520,7.4],[-340,7.4],[-160,10.7]];ZF=[-1034,-4]
W=unary_union([LineString(p).buffer(w+1.1) for w,p in ((1.9,[(-3009,1580),(-3050,1580),(-3100,1580),(-3160,1590),(-3220,1608),(-3258,1628)]),(1.7,[(-3052,1580),(-3050,1610),(-3050,1650),(-3050,1676)]),(1.9,[(-3030,1558),(-3066,1557),(-3104,1558)]),(1.6,[(-3040,1580),(-3038,1570),(-3038,1558)]),(1.6,[(-3112,1582),(-3150,1540),(-3174,1470),(-3180,1400),(-3204,1374),(-3230,1374),(-3230,1390)]),(1.5,[(2940,2027),(2940,2050),(2934,2080),(2940,2112)]))])
bad=lambda x,z:Xw-3.4<x<Xe+3.2 and Zn-12<z<Zs+2 or (x<-2900 or x>2700) and W.contains(Point(x,z))
def refit(ik,k,f):
    M={};cut=0
    for cx,cz,q,m in J[ik]:
        for t in J[k][q:q+m]:
            if f(cx*256+t[0],-(cz*256+t[1])): cut+=1
            else: M.setdefault((cx,cz),[]).append(t)
    I=[];T=[]
    for c in sorted(M): I.append([c[0],c[1],len(T),len(M[c])]);T+=M[c]
    J[ik]=I;J[k]=T;print(k,'-',cut)
refit('ti','t',bad);refit('ci','c',bad);n0=len(J['pl']);J['pl']=[p for p in J['pl'] if not bad(p[0],p[1])];print('pl -',n0-len(J['pl']))
E=[]
for l in J['edge']:
    if l[0][1]==Zs and l[-1][1]==Zs and min(l[0][0],l[-1][0])<Xw<max(l[0][0],l[-1][0]):
        a,b=l[0][0],l[-1][0];s=1 if b>a else -1
        for p,q in((a,Xw if s>0 else Xe),(Xe if s>0 else Xw,b)): m=math.ceil(abs(q-p)/12);E.append([[round(p+(q-p)*i/m,2),Zs,*l[0][2:]] for i in range(m+1)])
        print('canal edge cut')
    else: E.append(l)
for x,nx,z0 in((Xw,1,Zn),(Xe,-1,Zn+6)): m=math.ceil((Zs-z0)/12);E.append([[x,round(z0+(Zs-z0)*i/m,2),nx,0] for i in range(m+1)])
J['edge']=E;J['east']=dict(x0=Xw,x1=Xe,z0=Zn,z1=Zs,e0=Zn+6,py=-1048,br=ZB,fb=ZF,slim=1)
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
off=np.concatenate([[0],np.cumsum(R['n'])]);wat=box(Xw-2,Zn,Xe+1.1,Zs);hs=[(f'{z}{s:+}',box(Xe+1.4,z+s*(w+4.2)-2,Xe+5.4,z+s*(w+4.2)+2)) for z,w in ZB for s in(1,-1)];hit=set()
for cx,cz,s,m in J['H']['cells']:
    for i in range(s,s+m):
        P=Polygon([(cx*256+R['X'][2*k]/10,-(cz*256+R['X'][2*k+1]/10)) for k in range(off[i],off[i+1])]).buffer(0)
        if P.intersects(wat): print('IN WATER house',i,P.bounds)
        hit|={n for n,b in hs if b.intersects(P)}
for l in J['lot']:
    if box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2).intersects(wat): print('overlap lot',l)
print('no room for a keeper at',sorted(hit))
SH=12288;M=2048;im=np.array(Image.open(S+'g/m/wtn_sea.webp').convert('RGB'));v=im[...,0].astype(float)*256+im[...,1];D=(v/65535)**2*1600;px=lambda x:(x+SH/2)/SH*M-.5
i0,i1,j0,j1=int(px(1630)),int(px(1676)),int(px(-1100)),int(px(30));xx,zz=np.meshgrid((np.arange(i0,i1)+.5)/M*SH-SH/2,(np.arange(j0,j1)+.5)/M*SH-SH/2)
sd=np.minimum(np.minimum(xx-Xw,Xe-xx),np.minimum(zz+1092,26-zz));old=D[j0:j1,i0:i1].copy();D[j0:j1,i0:i1]=np.maximum(old,np.where(sd>-6,np.clip(9+sd*1.25,0,1600),0))
V=np.round(np.sqrt(D/1600)*65535).astype(np.uint16);o=np.dstack([V>>8,V&255,im[...,2]]).astype(np.uint8);im[j0:j1,i0:i1]=o[j0:j1,i0:i1];Image.fromarray(im).save(S+'g/m/wtn_sea.webp',lossless=True,quality=90,method=5)
at=lambda x,z:(lambda u,w:(lambda i,j,f,g:(np.sqrt(D[j,i])*(1-f)*(1-g)+np.sqrt(D[j,i+1])*f*(1-g)+np.sqrt(D[j+1,i])*(1-f)*g+np.sqrt(D[j+1,i+1])*f*g)**2)(int(u),int(w),u%1,w%1))(px(x),px(z))
print('middle',round(min(at(XC,z) for z in np.arange(-1085,20,3)),1),'across',[(x,round(at(x,-300),1)) for x in(1646,1647,1648,1649,1651,1653,1655,1657,1658,1659,1660)],'mouths',[round(at(1653,z),1) for z in(-1110,-1095,-1080,-1065,-1050,-10,0,7,15,25,35)])
