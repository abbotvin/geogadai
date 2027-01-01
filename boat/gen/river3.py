# The Azure-Western river along the Lighthouse street and the Shipyard river along the Shipyard street, which goes twice through pipes under the ground and ends
# as a brook in the Garden streets. Starts from base5/ (the town after river2.py).
import json,math,random,numpy as np,shapely
from shapely.geometry import Polygon,box,LineString,Point
from shapely.ops import unary_union
from shapely.affinity import translate
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';J=json.load(open(S+'base5/wtn.json'));R=J['H']['raw'];off=np.concatenate([[0],np.cumsum(R['n'])])
AX0,AX1,AZ0,AZ1=748,762,-1140,7                 # the Azure-Western river, north to south
VX0,VX1,VZ0,VZ1=573,1500,389.5,401.5            # the Shipyard river, east to west
def smooth(P,n=3):
    for _ in range(n):
        q=[P[0]]
        for a,b in zip(P,P[1:]): q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        P=q+[P[-1]]
    return P
RL=LineString([(-452,384),(-468,384)]+smooth([(-468,384),(-494,384),(-506,402),(-500,424),(-524,436),(-546,436)])[1:]+[(-574,436)]+smooth([(-574,436),(-600,436),(-622,428),(-646,438),(-672,437)])[1:])
hw=lambda t:5.3+.35*math.sin(t*.11)+.3*math.sin(t*.27+1)
rill=unary_union([RL.interpolate(t).buffer(hw(t) if not(-584<RL.interpolate(t).x<-536) else 5) for t in np.arange(0,RL.length,1.2)]).difference(box(-452,300,-400,500)).simplify(.1)
azur=box(AX0,AZ0,AX1,AZ1);verf=box(VX0,VZ0,VX1,VZ1);wat=unary_union([azur,verf,rill])
# houses on the east bank of the new river step back a little
H=[]
for cx,cz,s,m in J['H']['cells']:
    for i in range(s,s+m): H.append((i,cx,cz,Polygon([(cx*256+R['X'][2*k]/10,-(cz*256+R['X'][2*k+1]/10)) for k in range(off[i],off[i+1])]).buffer(0)))
zone=box(AX0,AZ0,AX1+4.5,AZ1)
for n,(i,cx,cz,P) in enumerate(H):
    if P.intersects(zone):
        d=math.ceil((AX1+4.6-P.bounds[0])*10)/10;Q=translate(P,d,0);hit=[j for j,_,_,o in H if j!=i and o.intersects(Q) and not o.intersects(P)]
        for k in range(off[i],off[i+1]): R['X'][2*k]=int(round(R['X'][2*k]+d*10))
        H[n]=(i,cx,cz,Q);print('house',i,'moved',d,'hits',hit)
for i,_,_,P in H:
    if P.intersects(wat.buffer(1)): print('IN WATER house',i,P.bounds)
L=[];wb=unary_union([box(AX0,AZ0,AX1+4,AZ1),box(VX0-3,VZ0,VX1+6,VZ1+3),rill.buffer(5)]);B=lambda l:box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2)
for l in J['lot']:
    if B(l).intersects(wb):
        for dx,dz in [(d,0) for d in range(1,34)]+[(0,d) for d in range(1,14)]+[(0,d) for d in range(14,34)] if l[0]>700 and l[1]<7 else [(0,d) for d in range(1,40)]:
            q=[l[0]+dx,l[1]+dz,*l[2:]];b=B(q).buffer(1)
            if not b.intersects(wb) and not any(b.intersects(P) for *_,P in H) and not any(o is not l and b.intersects(B(o)) for o in J['lot']) and not any(b.intersects(LineString(p).buffer(w/2+1)) for w,_,p in J['ln']): print('lot',l[:4],'->',q[:2]);L.append(q);break
        else: print('lot out',l)
    else: L.append(l)
J['lot']=L
off_=unary_union([box(AX0-3.4,AZ0-8,AX1+4,AZ1+2),box(VX0-5,VZ0-4.6,VX1+9,VZ1+4),rill.buffer(2.2),box(-466,374,-446,394)]);shapely.prepare(off_);bad=lambda x,z:off_.contains(Point(x,z))
new=[];r=random.Random(5);cell=lambda x,z:(math.floor(x/256),math.floor(-z/256))
ZB=[[-1040,7.4],[-880,7.4],[-700,7.4],[-520,7.4],[-340,7.4],[-160,10.7]];VB=[[740,7.4],[920,7.4],[1100,10.7],[1280,7.4],[1460,7.4]]
for x in np.arange(590,1490,13.):   # trees on the south bank of the Shipyard river
    if all(abs(x-a)>w+7 for a,w in VB) and not 1040<x<1096:
        p=Point(x,VZ1+6.2)
        if not any(P.distance(p)<4 for *_,P in H) and not any(B(l).distance(p)<2.5 for l in J['lot']): new.append((x,VZ1+6.2,r.choice((0,0,3)),5.4+r.random()*1.8,r.randrange(64)))
for t in np.arange(14,RL.length-20,8.5):   # birches and bushes over the brook
    for s in(-1,1):
        a=RL.interpolate(t);b=RL.interpolate(t+1);d=s*r.uniform(8.5,13);x=a.x-(b.y-a.y)*d;z=a.y+(b.x-a.x)*d;p=Point(x,z)
        if r.random()<.3 or abs(x+560)<13 or rill.distance(p)<2.4 or any(P.distance(p)<4 for *_,P in H if abs(P.bounds[0]-x)<90) or any(LineString(q).distance(p)<w/2+2 for w,_,q in J['ln']): continue
        new.append((x,z,r.choice((1,1,0,3)),r.uniform(5,9.5),r.randrange(64)))
def refit(ik,k,f,add=()):
    M={};cut=0
    for cx,cz,q,m in J[ik]:
        for t in J[k][q:q+m]:
            if f(cx*256+t[0],-(cz*256+t[1])): cut+=1
            else: M.setdefault((cx,cz),[]).append(t)
    for x,z,*e in add: c=cell(x,z);M.setdefault(c,[]).append([round(x-c[0]*256,1),round(-z-c[1]*256,1),e[0],round(e[1],1),e[2]])
    I=[];T=[]
    for c in sorted(M): I.append([c[0],c[1],len(T),len(M[c])]);T+=M[c]
    J[ik]=I;J[k]=T;print(k,'-',cut,'+',len(add))
refit('ti','t',bad,new);refit('ci','c',bad);n0=len(J['pl']);J['pl']=[p for p in J['pl'] if not bad(p[0],p[1])];print('pl -',n0-len(J['pl']))
# stone edges: gaps at the mouths and the crossing, new edges along the banks; the normal looks at the water
E=[]
def cut(l,x0,x1,z): # a straight edge on the line z
    a,b=l[0][0],l[-1][0];s=1 if b>a else -1
    for p,q in((a,x0 if s>0 else x1),(x1 if s>0 else x0,b)): m=math.ceil(abs(q-p)/12);E.append([[round(p+(q-p)*i/m,2),z,*l[0][2:]] for i in range(m+1)])
WD=rill.buffer(1.5);shapely.prepare(WD)
for l in J['edge']:
    a,b=l[0],l[-1]
    if a[1]==b[1]==AZ1 and min(a[0],b[0])<AX0<max(a[0],b[0]): cut(l,AX0,AX1,AZ1);print('canal edge cut')
    elif a[1]==b[1]==AZ0 and min(a[0],b[0])<AX0<max(a[0],b[0]): cut(l,AX0,AX1,AZ0);print('north edge cut')
    elif a[0]==b[0] and a[0] in(J['river']['x0'],J['river']['x1']) and min(a[1],b[1])<VZ0<max(a[1],b[1]):
        for p,q in((a[1],VZ0 if b[1]>a[1] else VZ1),(VZ1 if b[1]>a[1] else VZ0,b[1])): m=math.ceil(abs(q-p)/12);E.append([[a[0],round(p+(q-p)*i/m,2),*a[2:]] for i in range(m+1)])
        print('port river edge cut')
    else:
        run=[]
        for p in l:
            if WD.contains(Point(p[0],p[1])):
                if len(run)>1: E.append(run)
                run=[]
            else: run.append(p)
        if len(run)>1: E.append(run)
def line(x0,z0,x1,z1,nx,nz): m=math.ceil(math.hypot(x1-x0,z1-z0)/12);E.append([[round(x0+(x1-x0)*i/m,2),round(z0+(z1-z0)*i/m,2),nx,nz] for i in range(m+1)])
line(AX0,AZ0,AX0,AZ1,1,0);line(AX1,AZ0,AX1,AZ1,-1,0);RV=J['river']
for a,b in((VX0,RV['x0']),(RV['x1'],VX1)): line(a,VZ0,b,VZ0,0,1);line(a,VZ1,b,VZ1,0,-1)
J['edge']=E
# x0,x1,z0,z1 as if the river went from north to south; h: it goes from west to east, and then the place is x = z', z = -x'
J['azur']=dict(x0=AX0,x1=AX1,z0=AZ0,z1=AZ1,br=ZB,fb=[-1128,-610,-430,-4],slim=1)
J['verf']=dict(h=1,x0=-VZ1,x1=-VZ0,z0=VX0,z1=VX1,br=VB,fb=[660,830,1190,1370],slim=1,gap=[[1068,10.2]])
J['river']['gap']=[[(VZ0+VZ1)/2,8.2]]
J['rill']=dict(h=1,x0=-441,x1=-431,z0=-574,z1=-546,br=[[-560,8.7]],fb=[],slim=1,low=1)
J['rl']=[[round(RL.interpolate(t).x,1),round(RL.interpolate(t).y,1)] for t in np.arange(0,RL.length,6)]
# pipes: both ends of each, the place before the mouth and the way out (yaw)
J['tube']=[dict(a=[2060,340,1,0],b=[VX1,395.5,-1,0],n=['Восточный рейд','Верфяная речка']),dict(a=[VX0,395.5,1,0],b=[-452,384,-1,0],n=['Верфяная речка','Кленовый ручей'],w=dict(b=dict(r=4.1,t='КЛЕНОВЫЙ РУЧЕЙ')))]
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False);json.dump(dict(rill=[list(map(list,rill.exterior.coords))]),open(S+'cg/rill.json','w'))
# mask of the water
SH=12288;M=2048;im=np.array(Image.open(S+'base5/wtn_sea.webp').convert('RGB'));v=im[...,0].astype(float)*256+im[...,1];D=(v/65535)**2*1600;px=lambda x:(x+SH/2)/SH*M-.5
def cutin(x0,z0,x1,z1,f,g=1.35):
    i0,i1,j0,j1=int(px(x0)),int(px(x1)),int(px(z0)),int(px(z1));xx,zz=np.meshgrid((np.arange(i0,i1)+.5)/M*SH-SH/2,(np.arange(j0,j1)+.5)/M*SH-SH/2);sd=f(xx,zz);old=D[j0:j1,i0:i1].copy();D[j0:j1,i0:i1]=np.maximum(old,np.where(sd>-6,np.clip(9+sd*g,0,1600),0))
bx=lambda a,b,c,d:lambda x,z:np.minimum(np.minimum(x-a,c-x),np.minimum(z-b,d-z))
cutin(720,-1190,790,40,bx(AX0,AZ0-30,AX1,AZ1+20));cutin(540,370,1540,425,bx(VX0-5,VZ0,VX1+5,VZ1));cutin(2040,320,2080,360,bx(2054.8,334.6,2090,345.4))
W3=rill.union(box(-454,380,-446.8,388)).union(box(-690,430,-672,444));cutin(-700,360,-430,470,lambda x,z:np.where(shapely.contains_xy(W3,x,z),1,-1)*shapely.distance(shapely.points(x,z),W3.boundary),1.6)
V=np.round(np.sqrt(D/1600)*65535).astype(np.uint16);o=np.dstack([V>>8,V&255,im[...,2]]).astype(np.uint8);ch=np.any(o!=im,axis=2);im2=im.copy();im2[ch]=o[ch];Image.fromarray(im2).save(S+'g/m/wtn_sea.webp',lossless=True,quality=90,method=5);print('texels',ch.sum())
at=lambda x,z:(lambda u,w:(lambda i,j,f,g:(np.sqrt(D[j,i])*(1-f)*(1-g)+np.sqrt(D[j,i+1])*f*(1-g)+np.sqrt(D[j+1,i])*(1-f)*g+np.sqrt(D[j+1,i+1])*f*g)**2)(int(u),int(w),u%1,w%1))(px(x),px(z))
print('azur middle',round(min(at(755,z) for z in np.arange(-1170,20,3)),1),'verf',round(min(at(x,395.5) for x in np.arange(580,1494,3)),1),'rill',[round(at(*RL.interpolate(t).coords[0]),1) for t in np.arange(4,RL.length+1,10)],'len',round(RL.length))
