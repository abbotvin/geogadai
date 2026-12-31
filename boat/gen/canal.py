# The canal among the skyscrapers instead of Dolphin street: water, bridges, quays, a square with a view. Starts from base3/.
import json,math,numpy as np
from shapely.geometry import Polygon,box,Point
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';J=json.load(open(S+'base3/wtn.json'));R=J['H']['raw']
Xw,Xe,Zn,Zs=582,2060,7,43;ZC=25
BR=[740,1100,1460,1820]
# houses out: the square, and what stood before the three towers
gone={5492,5493,5494,5495};n=len(R['h']);off=np.concatenate([[0],np.cumsum(R['n'])]);kn=np.concatenate([[0],np.cumsum(R['kn'])]);sh={5582:4,5584:4,5616:7,5618:5,5410:3}
for i,d in sh.items():
    for k in range(off[i],off[i+1]): R['X'][2*k+1]=int(round(R['X'][2*k+1]-d*10))
keep=[i for i in range(n) if i not in gone];st=np.array(R['st']).reshape(6,n)
cc=[(k,b//k) for k,b in(('X',2),('code',1)) for b in(0,)] if 0 else None
N={'h':[R['h'][i] for i in keep],'n':[R['n'][i] for i in keep],'kn':[R['kn'][i] for i in keep],'st':st[:,keep].reshape(-1).tolist(),'X':[],'code':[],'kN':[],'kT':[],'kf':[]}
tot=sum(R['kn']);wN,wT,wf=len(R['kN'])//tot,len(R['kT'])//tot,len(R['kf'])//tot;print('per ridge',tot,wN,wT,wf)
for i in keep:
    N['X']+=R['X'][2*off[i]:2*off[i+1]];N['code']+=R['code'][off[i]:off[i+1]]
    N['kN']+=R['kN'][wN*kn[i]:wN*kn[i+1]];N['kT']+=R['kT'][wT*kn[i]:wT*kn[i+1]];N['kf']+=R['kf'][wf*kn[i]:wf*kn[i+1]]
assert set(N)==set(R);cells=[];q=0
for cx,cz,s,m in J['H']['cells']:
    c=sum(1 for i in range(s,s+m) if i not in gone)
    if c: cells.append([cx,cz,q,c]);q+=c
J['H']['cells']=cells;J['H']['raw']=N;print('houses',n,len(keep))
# lots
out=[(1138,58),(1179,58),(1193,149),(1232,156),(1061,298),(1053,349),(1050,-117),(1145,-36),(2025,16)];L=[]
for l in J['lot']:
    x,z,w,d=l[:4]
    if any(abs(x-a)<1.6 and abs(z-b)<1.6 for a,b in out): out=[o for o in out if not(abs(x-o[0])<1.6 and abs(z-o[1])<1.6)];print('lot out',l);continue
    if x>550 and x<2100:
        if z<ZC and z+d/2>1 and z+d/2<60: e=z-d/2;l=[x,round((e+1)/2,1),w,round(1-e,1),*l[4:]];print('trim',x,z,d,'->',l[:4])
        elif z>=ZC and z-d/2<49 and z-d/2>-20: l=[x,round(49+d/2,1),w,d,*l[4:]];print('shift',x,z,'->',l[:4])
    L.append(l)
print('not found',out);J['lot']=L
# streets
ln=[];XS=[740,920,1100,1280,1460,1640,1820,1990]
for w,c,P in J['ln']:
    if len(P)==2 and P[0][1]==20 and P[1][1]==20: print('street out',P);continue
    if len(P)==2 and P[0][0]==P[1][0] and P[0][0] in XS and min(P[0][1],P[1][1])<0 and max(P[0][1],P[1][1])>60 and P[0][0] not in BR:
        a,b=sorted((P[0][1],P[1][1]));x=P[0][0];ln+= [[w,c,[[x,a],[x,1]]],[w,c,[[x,49],[x,b]]]];print('split',x);continue
    ln.append([w,c,P])
J['ln']=ln
for x in BR: w=next(l[0] for l in ln if l[2][0][0]==x)/2;J['rb'].append(dict(x=x,z=ZC,L=62,h=9.2,w=round(w,1)))
wat=box(Xw-2,Zn-2,Xe+30,Zs+2)
# trees, cars, palms off the water, off the ends of streets, off the square; new rows on the quays
sq=box(1112,44,1268,192)
def bad(x,z): return Xw-8<x<Xe+8 and Zn-4<z<Zs+4 or sq.contains(Point(x,z)) or any(abs(x-b)<13 and abs(z-ZC)<62 for b in BR)
import random;r=random.Random(9);cell=lambda x,z:(math.floor(x/256),math.floor(-z/256))
def refit(ik,k,f,add=()):
    M={};cut=0
    for cx,cz,q,m in J[ik]:
        for t in J[k][q:q+m]:
            if f(cx*256+t[0],-(cz*256+t[1])): cut+=1
            else: M.setdefault((cx,cz),[]).append(t)
    for x,z,*e in add: c=cell(x,z);M.setdefault(c,[]).append([round(x-c[0]*256,1),round(-z-c[1]*256,1),*e])
    I=[];T=[]
    for c in sorted(M): I.append([c[0],c[1],len(T),len(M[c])]);T+=M[c]
    J[ik]=I;J[k]=T;print(k,'-',cut,'+',len(add))
fr=lambda x,z:not any(abs(x-b)<14 for b in BR) and not any(abs(x-b)<7 for b in XS)
new=[]
for x in np.arange(Xw+8,Xe-20,13.):
    if fr(x,0): new.append((x,Zn-3.6,3,5.5+r.random()*1.5,r.randrange(64)))
    if fr(x,0) and not 1110<x<1270: new.append((x,Zs+3.6,3,5.5+r.random()*1.5,r.randrange(64)))
for z in range(60,186,14): new+=[(1118,z,0,6.5+r.random()*1.5,r.randrange(64)),(1262,z,0,6.5+r.random()*1.5,r.randrange(64))]
refit('ti','t',bad,new);refit('ci','c',bad);J['pl']=[p for p in J['pl'] if not bad(p[0],p[1])]
for x in range(1132,1252,12): J['pl'].append([x,188,0 if 0 else round(r.random()*6,2),2]) if 0 else None
# edge of stone, clockwise with the normal towards the water
for a,b,nx,nz in(((Xw,Zn),(Xe,Zn),0,1),((Xw,Zs),(Xe,Zs),0,-1),((Xw,Zn),(Xw,Zs),1,0)):
    m=math.ceil(math.dist(a,b)/12);J['edge'].append([[round(a[0]+(b[0]-a[0])*i/m,2),round(a[1]+(b[1]-a[1])*i/m,2),nx,nz] for i in range(m+1)])
# landing at the square: pontoon along the quay, gangway
J['pont']+=[[1190,Zs-4.5,30,3],[1204,Zs-1.5,2.4,6]]
J['start'].append(dict(k='canal',n='Центральный канал',x=1190.0,z=Zs-6.0,nx=0,nz=-1,y=round(math.atan2(-1,0),4),b=[1204.0,Zs+6.0],s=1))
J['canal']=dict(x0=Xw,x1=Xe,z0=Zn,z1=Zs,sq=[1112,49,1268,192],br=BR)
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
# overlaps after the moves
B=[];raw=N;of=np.concatenate([[0],np.cumsum(raw['n'])])
for cx,cz,s,m in cells:
    for i in range(s,s+m):
        P=Polygon([(cx*256+raw['X'][2*k]/10,-(cz*256+raw['X'][2*k+1]/10)) for k in range(of[i],of[i+1])]).buffer(0)
        if P.intersects(wat): print('IN WATER house',i,P.bounds)
        B.append((P,raw['h'][i]))
for l in J['lot']:
    q=box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2)
    if q.intersects(wat): print('IN WATER lot',l)
    if -40<l[1]<110 and l[0]>550:
        for P,h in B:
            if P.intersection(q).area>1: print('overlap',l[:4],[round(v) for v in P.bounds])
# mask
SH=12288;M=2048;im=np.array(Image.open(S+'base3/wtn_sea.webp').convert('RGB'));v=im[...,0].astype(float)*256+im[...,1];D=(v/65535)**2*1600;px=lambda x:(x+SH/2)/SH*M-.5
i0,i1,j0,j1=int(px(540)),int(px(2160)),int(px(-40)),int(px(90));xx,zz=np.meshgrid((np.arange(i0,i1)+.5)/M*SH-SH/2,(np.arange(j0,j1)+.5)/M*SH-SH/2)
sd=np.minimum(np.minimum(xx-Xw,2200-xx),np.minimum(zz-Zn,Zs-zz));old=D[j0:j1,i0:i1];sub=np.where(xx<Xe+24,np.maximum(old,np.clip(9+sd,0,1600)),old);D[j0:j1,i0:i1]=sub
V=np.round(np.sqrt(D/1600)*65535).astype(np.uint16);o=np.dstack([V>>8,V&255,im[...,2]]).astype(np.uint8);im2=im.copy();im2[j0:j1,i0:i1]=o[j0:j1,i0:i1];Image.fromarray(im2).save(S+'g/m/wtn_sea.webp',lossless=True,quality=90,method=5)
at=lambda x,z:(lambda u,w:(lambda i,j,f,g:(np.sqrt(D[j,i])*(1-f)*(1-g)+np.sqrt(D[j,i+1])*f*(1-g)+np.sqrt(D[j+1,i])*(1-f)*g+np.sqrt(D[j+1,i+1])*f*g)**2)(int(u),int(w),u%1,w%1))(px(x),px(z))
print('middle',round(min(at(x,25) for x in np.arange(620,2300,7)),1),'edges',[round(at(1500,z),1) for z in(3,5,7,9,41,43,45)],'mouth',[round(at(x,25),1) for x in(2040,2060,2080,2110,2150)])
