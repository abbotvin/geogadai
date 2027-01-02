# The Parusny quarter: ordinary houses on a small peninsula north of the town, joined to the main street by a dam and a bridge. Starts from base7/ (the town before it).
import json,math,random,io,struct,sys,os,numpy as np,shapely,cv2
from shapely.geometry import Polygon,box,LineString,Point
from shapely.ops import unary_union as UU
from scipy import ndimage as nd
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';G=S+'g/';BS=S+'base7/';J=json.load(open(BS+'wtn.json'));R=random.Random(77)
what=sys.argv[1:] or ['data','sea','tiles']
def polys(g): return [] if g.is_empty else [g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) for q in polys(q)]
def chaikin(p,n=3):
    for _ in range(n):
        q=[]
        for i in range(len(p)): a,b=p[i],p[(i+1)%len(p)];q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        p=q
    return p
# --- land: smooth outline in the west, north and east, a straight quay in the south, the dam to the bridge
QZ=-1482;BX=380;BZ=-1320
body=Polygon(chaikin([(-430,QZ+34),(480,QZ+34),(566,-1510),(586,-1640),(560,-1800),(578,-1900),(440,-1972),(260,-1950),(60,-1968),(-160,-1944),(-340,-1968),(-500,-1920),(-522,-1760),(-498,-1620),(-530,-1520)])).intersection(box(-900,-2300,900,QZ))
dam=Polygon([(326,QZ-4),(346,QZ+30),(350,-1352),(354,-1348),(406,-1348),(410,-1352),(414,QZ+30),(434,QZ-4)]);cape=Polygon([(330,-1136),(350,-1160),(350,-1288),(354,-1292),(406,-1292),(410,-1288),(410,-1160),(424,-1136)])
land=UU([body,dam]).buffer(0);new=UU([land,cape.union(box(345,-1142,416,-1130))]);sand=box(-470,-2100,520,-1915)
J['rb'].append(dict(x=BX,z=BZ,L=112,h=11,w=5.2))
# --- streets
XS=[160,-60,-280];ROAD=[([(BX,-1046),(BX,-1888)],5.2,4)]+[([(-450,z),(520,z)],5.2,4) for z in(-1512,-1700,-1888)]+[([(x,-1512),(x,-1888)],5.2,4) for x in XS]+[([(x,-1512),(x,-1888)],3.6,5) for x in(-450,-365,520)]
rs=UU([LineString(p).buffer(h,cap_style='square',join_style='mitre') for p,h,c in ROAD]);rw=UU([LineString(p).buffer(h+(2.6 if h>4 else 1.8),cap_style='square',join_style='mitre') for p,h,c in ROAD])
# --- houses
PAL=J['H']['pal'];pi={tuple(c):i for i,c in enumerate(PAL)}
def col(c):
    c=tuple(int(v) for v in c)
    if c not in pi: pi[c]=len(PAL);PAL.append(list(c))
    return pi[c]
B=[];FOOT=[];SLAB=[];COT=[]
def house(P,h,L,wc,rc=(168,166,160),RL=12,rs_=0,rh=0,code=0,ridge=None):
    P=[tuple(p) for p in P];n=len(P);code=code if isinstance(code,list) else [code]*n
    if sum(P[i][0]*P[(i+1)%n][1]-P[(i+1)%n][0]*P[i][1] for i in range(n))>0: P=P[::-1];code=[code[(n-2-i)%n] for i in range(n)]
    B.append(dict(P=P,h=h,L=L,RL=RL,rs=rs_,wc=col(wc),rc=col(rc),rh=rh,code=code,ridge=ridge));FOOT.append(Polygon(P))
rect=lambda x,z,w,d:[(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)]
ROOF=(150,148,144);N=[0]
def slab(x,z,l,fl,ns,side,c,ac,L=19,d=12): # side: where the doors are: +1 south or east, -1 north or west
    h=round(fl*3.0+.9,1);N[0]+=1;w,dd=(d,l) if ns else (l,d);e=int(h)+1;house(rect(x,z,w,dd),h,L,c,ROOF,code=[e,0,e,0] if ns else [0,e,0,e]);SLAB.append([x,z,l,d,h,fl,int(ns),side,list(ac),N[0]])
def tower(x,z,fl,c,ac,side=1,w=23,d=19):
    h=round(fl*3.0+1.4,1);N[0]+=1;house(rect(x,z,w,d),h,19,c,ROOF);SLAB.append([x,z,w,d,h,fl,0,side,list(ac),N[0]])
CR=(232,226,212);WH=(240,240,236);BL=(198,214,226);YL=(240,222,172);MN=(200,222,206);PK=(236,208,194);KH=(214,200,172)
# south east: five storeys round a green yard
slab(270,-1678,122,5,0,1,WH,(64,120,170));slab(228,-1534,74,5,0,-1,CR,(64,120,170));slab(318,-1534,74,5,0,-1,CR,(64,120,170));slab(184,-1606,88,5,1,1,BL,(232,232,228));slab(356,-1606,88,5,1,-1,BL,(232,232,228))
# south middle: nine storeys and a row of shops
slab(50,-1677,130,9,0,1,WH,(222,120,62),d=13);slab(-35,-1596,86,9,1,1,CR,(222,120,62),d=13);slab(135,-1596,86,9,1,-1,CR,(222,120,62),d=13)
# south west: brick houses and the kindergarten
slab(-170,-1678,108,5,0,1,(226,214,196),(150,82,58),2);slab(-218,-1534,70,5,0,-1,(226,214,196),(150,82,58),2);slab(-122,-1534,70,5,0,-1,(226,214,196),(150,82,58),2)
# north east: three high ones and a long one
for z,f in((-1732,14),(-1794,16),(-1856,14)): tower(197,z,f,WH,(70,150,140))
slab(355,-1794,122,9,1,-1,MN,(246,246,242),d=13);slab(284,-1868,92,9,0,1,MN,(246,246,242),d=13)
# north west: yellow five storeys
slab(-170,-1720,122,5,0,-1,YL,(170,104,60));slab(-256,-1796,92,5,1,1,YL,(170,104,60));slab(-84,-1796,92,5,1,-1,YL,(170,104,60));slab(-170,-1870,122,5,0,1,YL,(170,104,60))
# east: clinic and three towers
house(rect(450,-1536,62,17),13.2,6,(222,232,232),ROOF);tower(424,-1606,12,PK,(150,70,60));tower(480,-1632,12,PK,(150,70,60));tower(424,-1664,12,PK,(150,70,60))
# school: a long house with two wings, kindergarten
SCH=[(50,-1722,84,15,12.6),(15,-1744,15,29,9.4),(85,-1744,15,29,9.4)];KG=[(-170,-1620,46,15,7.4),(-195,-1606,15,15,7.4)]
for i,(x,z,w,d,h) in enumerate(SCH): house(rect(x,z,w,d),h,2 if i<1 else 2,(232,206,178),ROOF)
for x,z,w,d,h in KG: house(rect(x,z,w,d),h,5,(246,226,150),ROOF)
# small houses with gardens in the west
WL=[(236,214,178),(214,226,220),(246,240,226),(226,190,160),(196,210,222),(240,226,180),(206,214,190),(228,206,206)];RF=[((176,104,82),18),((92,96,106),16),((126,72,60),18),((84,104,92),16),((112,112,116),16)]
for r in range(10):
    z=-1866+r*36+(0 if r<5 else 6)
    if abs(z+1700)<22: continue
    for x0,x1,f in((-443,-409,-1),(-407,-371,1),(-359,-324,-1),(-322,-287,1)):
        if R.random()<.06: continue
        w,d=R.uniform(9.5,12),R.uniform(8,10.5);cx=(x0+8+w/2 if f<0 else x1-8-w/2)+R.uniform(-1,1);cz=z+R.uniform(-3,3);rc,RL=R.choice(RF);e=R.choice([3.4,3.8,6.2]);rh=R.uniform(2.8,3.8);rdg=R.choice('xz');wl=R.choice(WL)
        house(rect(cx,cz,w,d),e+rh,R.choice([5,23,5]),wl,rc,RL,1,rh,0,rdg);COT.append([x0,round(z-17.4,1),x1,round(z+17.4,1),f,round(cx,1),round(cz,1),round(w,1),round(d,1),R.randrange(1000)])
fp=UU(FOOT);FB=fp.buffer(1.5);shapely.prepare(FB)
# --- ground: drives by the doors, parking places, paths, playgrounds
DRV=[];WAY=[];LOT=[];CARS=[];PLAY=[];COURT=[];DOOR=[]
for x,z,l,d,h,fl,ns,s,ac,no in SLAB:
    o=d/2+6.4
    if l<30: # a tower: one door
        DRV.append(LineString([(x-l/2-3,z+s*o),(x+l/2+3,z+s*o)]).buffer(2.6));DOOR.append([x,z+s*d/2,0,s]);continue
    a,b=((x+s*o,z-l/2),(x+s*o,z+l/2)) if ns else ((x-l/2,z+s*o),(x+l/2,z+s*o));DRV.append(LineString([a,b]).buffer(2.7,cap_style='square'))
    n=max(2,round(l/21))
    for i in range(n): t=(i+.5)/n*l-l/2;DOOR.append([x+s*d/2,z+t,s,0] if ns else [x+t,z+s*d/2,0,s])
    t=-l/2+4                                     # cars stand with the nose to the lawn
    while t<l/2-3:
        if R.random()<.55: cx,cz=(x+s*(o+5.2),z+t) if ns else (x+t,z+s*(o+5.2));CARS.append((cx,cz,(0 if R.random()<.5 else math.pi) if ns else (math.pi/2 if R.random()<.5 else -math.pi/2)))
        t+=2.75
    m=s*(o+5.2);LOT.append(box(x+m-2.6,z-l/2+2,x+m+2.6,z+l/2-2) if ns else box(x-l/2+2,z+m-2.6,x+l/2-2,z+m+2.6))
ln=lambda p,w:LineString(p).buffer(w,cap_style='flat',join_style='mitre')
DRV+=[ln(p,2.8) for p in([(203,-1548),(203,-1520)],[(273,-1525),(273,-1546)],[(203,-1665),(337,-1665),(337,-1547),(203,-1547),(203,-1665)],[(273,-1547),(273,-1512)],
 [(-22,-1664),(122,-1664),(122,-1556),(-22,-1556),(-22,-1664)],[(50,-1556),(50,-1512)],[(-60,-1600),(-22,-1600)][:0] or [(-22,-1664),(-54,-1664),(-54,-1690)],
 [(-226,-1665),(-112,-1665)],[(-264,-1547),(-76,-1547)],[(-170,-1547),(-170,-1512)],[(-264,-1547),(-264,-1665),(-226,-1665)],[(-76,-1547),(-76,-1665),(-112,-1665)],
 [(213,-1716),(342,-1716),(342,-1855),(213,-1855)],[(213,-1700),(213,-1870)],[(213,-1716),(213,-1700)],[(-243,-1733),(-97,-1733),(-97,-1857),(-243,-1857),(-243,-1733)],[(-170,-1857),(-170,-1876)][:0] or [(-97,-1857),(-72,-1857),(-60,-1857)],
 [(440,-1582),(440,-1690)],[(380,-1582),(500,-1582)],[(440,-1612),(480,-1612)],[(424,-1644),(440,-1644)])]
drv=UU(DRV).difference(fp);lot=UU(LOT).difference(FB).difference(rw)
for x,z,w,d,k in((270,-1606,44,30,0),(64,-1628,40,22,1),(-170,-1578,40,24,2),(276,-1786,46,34,3),(-170,-1772,42,28,4),(450,-1740,48,30,5),(-214,-1628,18,30,6)): PLAY.append([x,z,w,d,k])
for x,z,w,d,k in((34,-1590,30,17,0),(276,-1830,30,17,0),(-170,-1826,30,17,0)): COURT.append([x,z,w,d,k])
PIT=[50,-1826,86,52]
play=UU([box(x-w/2,z-d/2,x+w/2,z+d/2).buffer(3).buffer(-1) for x,z,w,d,k in PLAY]);court=UU([box(x-w/2,z-d/2,x+w/2,z+d/2) for x,z,w,d,k in COURT])
WAY+=[ln(p,1.3) for p in([(206,-1606),(334,-1606)],[(270,-1662),(270,-1550)],[(-19,-1610),(119,-1610)],[(-170,-1662),(-170,-1550)],[(216,-1786),(340,-1786)],[(-240,-1796),(-100,-1796)],[(-170,-1854),(-170,-1736)],[(395,-1716),(506,-1880)],[(506,-1716),(395,-1880)],[(450,-1712),(450,-1884)])]
way=UU(WAY).difference(drv).difference(fp);plaza=UU([box(-24,-1550,124,-1520),box(-3,-1714,103,-1709),box(-40,-1776,140,-1752),box(414,-1527,486,-1519),Point(450,-1798).buffer(13),box(-470,-1502,535,QZ)]).union(ln([(526,-1500),(540,-1600),(545,-1700),(540,-1800),(545,-1880)],2.2)).intersection(land).difference(fp).difference(rs)
trk=box(PIT[0]-PIT[2]/2,PIT[1]-PIT[3]/2,PIT[0]+PIT[2]/2,PIT[1]+PIT[3]/2).buffer(7.5)
beach=land.difference(land.buffer(-26)).intersection(sand);soft=UU([p for p in(beach,)])
gard=UU([box(a+1,b+1,c-1,d-1) for a,b,c,d,*_ in COT]).difference(FB)
hard=UU([rw,drv,lot,play,court,way,plaza,trk,beach,fp.buffer(1)]);HP=hard.buffer(1.2);shapely.prepare(HP);inl=land.buffer(-6);shapely.prepare(inl)
# --- trees
TREES=[]
def tree(x,z,sp,h,m=HP):
    p=Point(x,z)
    if inl.contains(p) and not m.contains(p): TREES.append((x,z,sp,h,R.randrange(64)));return True
near=rs.buffer(.7).union(FB).union(drv).union(lot);shapely.prepare(near)
for p,h,c in ROAD:
    l=LineString(p);s=9
    while s<l.length:
        a=l.interpolate(s);b=l.interpolate(min(l.length,s+1));dx,dz=b.x-a.x,b.y-a.y
        for t in(-1,1):
            x,z=a.x-dz*(h+1.5)*t,a.y+dx*(h+1.5)*t
            if z<-1488 and R.random()<.8 and not any(abs(x-q[0])+abs(z-q[1])<5 for q in DOOR): tree(x,z,R.choice([0,3,1]) if c==4 else 3,R.uniform(6.5,10) if c==4 else R.uniform(4,6),near)
        s+=15 if c==4 else 27
for _ in range(5200):
    x,z=R.uniform(-520,585),R.uniform(-1975,-1490);p=Point(x,z)
    if gard.contains(p):
        if R.random()<.20: tree(x,z,R.choice([0,3,0]),R.uniform(3.4,6),FB)
        continue
    d=min((abs(x-t[0])+abs(z-t[1]) for t in TREES[-260:]),default=99)
    if d<7 or (R.random()<.55 and -430<x<500): continue
    tree(x,z,R.choice([1,1,0,0,2,3]),R.uniform(6,14))
for k in range(46): tree(R.uniform(398,502),R.uniform(-1880,-1712),R.choice([0,0,1,2]),R.uniform(7,13),HP.union(box(422,-1760,478,-1720)))
for x in range(-440,500,22):
    if not 320<x<440 and abs(x+100)>12 and abs(x-470)>9: tree(x+R.uniform(-1,1),-1493.5,3,R.uniform(5,7),near)
# --- cars by the kerb
nodes=[LineString(p) for p,h,c in ROAD]
for p,h,c in ROAD:
    l=LineString(p);s=9
    while s<l.length-9:
        a=l.interpolate(s);b=l.interpolate(s+1);dx,dz=b.x-a.x,b.y-a.y
        for t in(-1,1):
            x,z=a.x-dz*(h-1.05)*t,a.y+dx*(h-1.05)*t
            if z<-1525+20 and not(-1500<z<-1040) and R.random()<(.42 if c==4 else .2) and sum(q.distance(Point(x,z))<w+7.5 for (_,w,_),q in zip(ROAD,nodes))<2 and not any(abs(q[0]-x)+abs(q[1]-z)<1 for q in()): CARS.append((x,z,math.atan2(-dz*t,dx*t)))
        s+=6.3
dd=UU([ln(p,3.2) for p in([(273,-1547),(273,-1505)],[(50,-1556),(50,-1505)],[(-170,-1547),(-170,-1505)])]);CARS=[c for c in CARS if not fp.buffer(1).contains(Point(c[0],c[1])) and not play.contains(Point(c[0],c[1])) and not dd.contains(Point(c[0],c[1]))]
print('houses',len(B),'trees',len(TREES),'cars',len(CARS),'doors',len(DOOR),'cottages',len(COT),'km2',round(land.area/1e6,3),'bounds',[round(v) for v in land.bounds])
for i,a in enumerate(FOOT):
    for b in FOOT[:i]:
        if a.intersection(b).area>1 and i<len(FOOT)-44 and a.area not in(0,): print('overlap',[round(v) for v in a.bounds],[round(v) for v in b.bounds])
    if a.intersects(rw): print('on road',[round(v) for v in a.bounds])
# --- write
def cellsof(x,z,s=256): return math.floor(x/s),math.floor(-z/s)
if 'data' in what:
    r=J['H']['raw'];n0=len(r['h']);st=[r['st'][k*n0:(k+1)*n0] for k in range(6)];C={};o=k0=f0=0;rec=[]
    for i in range(n0):
        n=r['n'][i];kn=r['kn'][i];q=dict(h=r['h'][i],n=n,X=r['X'][o*2:(o+n)*2],code=r['code'][o:o+n],st=[s[i] for s in st],kn=kn,kN=r['kN'][k0*2:(k0+kn)*2],kT=r['kT'][k0:k0+kn],kf=[]);o+=n;k0+=kn
        if kn:
            for _ in range(n): m=r['kf'][f0]+1;q['kf']+=r['kf'][f0:f0+m];f0+=m
        rec.append(q)
    for cx,cz,s,m in J['H']['cells']: C[(cx,cz)]=rec[s:s+m]
    for b in B:
        P=b['P'];c=cellsof(sum(p[0] for p in P)/len(P),sum(p[1] for p in P)/len(P));q=[(round((x-c[0]*256)*10),round((-z-c[1]*256)*10)) for x,z in P]
        e=dict(h=round(b['h'],2),n=len(P),X=[v for p in q for v in p],code=b['code'],st=[b['L'],b['RL'],b['rs'],b['wc'],b['rc'],round(b['rh']*10)],kn=0,kN=[],kT=[],kf=[])
        if b['ridge']:
            s=0 if b['ridge']=='z' else 1;Q=[q[(s+i)%4] for i in range(4)];w=math.hypot(Q[0][0]-Q[1][0],Q[0][1]-Q[1][1]);e.update(kn=2,kN=[round((Q[0][0]+Q[1][0])/2),round((Q[0][1]+Q[1][1])/2),round((Q[2][0]+Q[3][0])/2),round((Q[2][1]+Q[3][1])/2)],kT=[round(w/2)]*2)
            for i in range(4): f=[[4],[5,4],[5],[4,5]][(i-s)&3];e['kf']+=[len(f)]+f
        C.setdefault(c,[]).append(e)
    cells=[];T=[]
    for c in sorted(C): cells.append([c[0],c[1],len(T),len(C[c])]);T+=C[c]
    J['H']['cells']=cells;J['H']['raw']=dict(h=[q['h'] for q in T],n=[q['n'] for q in T],X=sum((q['X'] for q in T),[]),code=sum((q['code'] for q in T),[]),st=[q['st'][k] for k in range(6) for q in T],kn=[q['kn'] for q in T],kN=sum((q['kN'] for q in T),[]),kT=sum((q['kT'] for q in T),[]),kf=sum((q['kf'] for q in T),[]))
    def refit(ik,k,bad,add):
        M={};cut=0
        for cx,cz,q,m in J[ik]:
            for t in J[k][q:q+m]:
                if bad(cx*256+t[0],-(cz*256+t[1])): cut+=1
                else: M.setdefault((cx,cz),[]).append(t)
        for x,z,*e in add: c=cellsof(x,z);M.setdefault(c,[]).append([round(x-c[0]*256,1),round(-z-c[1]*256,1)]+e)
        I=[];T=[]
        for c in sorted(M): I.append([c[0],c[1],len(T),len(M[c])]);T+=M[c]
        J[ik]=I;J[k]=T;print(k,'-',cut,'+',len(add))
    strip=box(BX-8.6,-1142,BX+8.6,-1050);refit('ti','t',lambda x,z:strip.contains(Point(x,z)),[(x,z,s,round(h,1),u) for x,z,s,h,u in TREES]);refit('ci','c',lambda x,z:abs(x-BX)<14 and -1056<z<-1036,[(x,z,round(a/(2*math.pi)*256)%256) for x,z,a in CARS])
    J['pl']=[p for p in J['pl'] if not strip.buffer(1).contains(Point(p[0],p[1]))]
    for i in range(0,9): a=-420+i*105+R.uniform(-9,9);p=land.boundary.intersection(box(a-.5,-2100,a+.5,-1910));p=p.centroid;J['pl'].append([round(a,1),round(p.y+9,1),R.randrange(360),2])
    J['ln']+=[[h*2,c,[list(q) for q in p]] for p,h,c in ROAD]
    # the shore: stone in the south and round the dam, grass banks with stone in the west and east, sand in the north
    def shore(q,zone):
        out=[[],[]];l=q.exterior;n=int(l.length/7);P=[l.interpolate(i*l.length/n) for i in range(n+1)];ins=1 if l.is_ccw else -1;run=[];kind=None
        def end():
            if len(run)>1: out[kind].append(run[:])
        for i,p in enumerate(P):
            a=l.interpolate((i*l.length/n-1.5)%l.length);b=l.interpolate((i*l.length/n+1.5)%l.length);dx,dz=b.x-a.x,b.y-a.y;k=math.hypot(dx,dz) or 1;v=[round(p.x,1),round(p.y,1),round(dz/k*ins,3),round(-dx/k*ins,3)]
            kd=0 if zone is not None and zone.contains(p) else 1
            if kind is not None and kd!=kind: run.append(v);end();run=[]
            kind=kd;run.append(v)
        end();return out
    a=shore(polys(land)[0],sand);J['beach']+=a[0];J['edge']+=a[1]
    E=[]
    for l in J['edge']:
        if len(l)>1 and all(p[1]==-1140 for p in l) and min(l[0][0],l[-1][0])<351.5:
            xs=sorted(p[0] for p in l);x0=max(xs);m=max(1,math.ceil((x0-424)/12));
            if x0>424: E.append([[round(424+(x0-424)*i/m,2),-1140.0,0,-1] for i in range(m+1)])
        else: E.append(l)
    c=list(cape.exterior.coords);l=LineString([(424,-1140),(410,-1160),(410,-1288),(406,-1292),(354,-1292),(350,-1288),(350,-1160),(330,-1140)]);n=int(l.length/7);run=[]
    for i in range(n+1):
        p=l.interpolate(i*l.length/n);a=l.interpolate(max(0,i*l.length/n-1));b=l.interpolate(min(l.length,i*l.length/n+1));dx,dz=b.x-a.x,b.y-a.y;k=math.hypot(dx,dz) or 1;run.append([round(p.x,1),round(p.y,1),round(-dz/k,3),round(dx/k,3)])
    J['edge']=E+[run]
    PX=-100;J['pont']+=[[PX,QZ+13,36,3],[PX,QZ+.5,2.4,22]];J['start'].append(dict(k='homes',n='Парусный',x=float(PX),z=QZ+14.5,nx=0,nz=1,y=-1.5708,b=[float(PX),QZ-6.],s=0))
    for i in range(4): J['liv']['shop'].append([8.+i*24 if i<2 else 20.+i*24,-1533.,17,16,1])
    J['homes']=dict(slab=SLAB,door=[[round(v,1) for v in d] for d in DOOR],cot=COT,play=PLAY,court=COURT,pit=PIT,school=SCH,kg=KG,quay=[-470,520,QZ])
    import pickle;pickle.dump({k:shapely.to_wkb(v) for k,v in dict(new=new,land=land,cape=cape,rs=rs,rw=rw,drv=UU([drv,lot]),way=way,plaza=plaza,beach=beach,play=play,court=court,trk=trk,pit=box(PIT[0]-PIT[2]/2,PIT[1]-PIT[3]/2,PIT[0]+PIT[2]/2,PIT[1]+PIT[3]/2)).items()},open(S+'cg/homes.pkl','wb'))
    json.dump(J,open(G+'d/wtn.json','w'),separators=(',',':'),ensure_ascii=False);print('json',os.path.getsize(G+'d/wtn.json'),'was',os.path.getsize(BS+'wtn.json'),'colours',len(PAL))
if 'sea' in what:
    SH=12288;M=2048;im=np.array(Image.open(BS+'m/wtn_sea.webp').convert('RGB'));v=im[...,0].astype(float)*256+im[...,1];D=(v/65535)**2*1600;c=(np.arange(M)+.5)/M*SH-SH/2;xx,zz=np.meshgrid(c,c);P=shapely.points(xx,zz);sd=np.full((M,M),1e9)
    for q in polys(new): nr=(np.abs(xx)<2700)&(np.abs(zz+1600)<2200);d=shapely.distance(P[nr],q.boundary);sd[nr]=np.minimum(sd[nr],np.where(shapely.contains(q,P[nr]),-d,d))
    D2=np.minimum(D,np.clip(9+sd,0,1600));V=np.round(np.sqrt(D2/1600)*65535).astype(np.uint16);ch=D2<D-1e-6;o=im.copy();o[...,0][ch]=(V>>8)[ch];o[...,1][ch]=(V&255)[ch]
    b=np.zeros((M,M),np.uint8)
    for q in polys(beach.buffer(30)): cv2.fillPoly(b,[np.round((np.array(q.exterior.coords)+SH/2)/SH*M).astype(np.int32)],255)
    b=cv2.GaussianBlur(b,(0,0),3);o[...,2]=np.maximum(o[...,2],b);Image.fromarray(o).save(G+'m/wtn_sea.webp',lossless=True,quality=90,method=5);print('sea',ch.sum(),os.path.getsize(G+'m/wtn_sea.webp'))
if 'tiles' in what:
    rng=np.random.default_rng(5)
    def noise(n,s): a=rng.standard_normal((n,n)).astype(np.float32);f=np.fft.rfft2(a);ky=np.fft.fftfreq(n)[:,None];kx=np.fft.rfftfreq(n)[None];k=np.hypot(kx,ky);f*=np.exp(-(k*s)**2*8);a=np.fft.irfft2(f,(n,n));return (a/a.std()).astype(np.float32)
    NZ=[noise(1024,s) for s in(1.2,5,22,90)]
    def nz(i,x0,z0,n,m): u=(np.arange(n)*m+x0)/.5;v=(np.arange(n)*m+z0)/.5;return NZ[i][np.ix_(np.floor(v).astype(int)%1024,np.floor(u).astype(int)%1024)]
    walk=land.difference(land.buffer(-3.2)).difference(sand).union(cape.difference(cape.buffer(-3.2)))
    mk=[];kb=[]                                    # white lines of the parking places, zebra crossings
    for x,z,l,d,h,fl,ns,s,ac,no in SLAB:
        if l<30: continue
        o=d/2+11.6;t=-l/2+2.6
        while t<l/2-2: mk.append(box(x+s*o-2.5,z+t-.06,x+s*o+2.5,z+t+.06) if ns else box(x+t-.06,z+s*o-2.5,x+t+.06,z+s*o+2.5));t+=2.75
    for x in[380]+XS:
        for z in(-1512,-1700,-1888):
            for sx in(-1,1):
                for k in range(-4,5): mk.append(box(x+sx*9.2-1.4,z+k*1.1-.28,x+sx*9.2+1.4,z+k*1.1+.28));mk.append(box(x+k*1.1-.28,z+sx*9.2-1.4,x+k*1.1+.28,z+sx*9.2+1.4)) if z+sx*9.2>-1888 and (z+sx*9.2<-1512 or x==380) else None
    fr=lambda q,w:q.boundary.buffer(w,cap_style='square')
    cl=[];pg=[];TINT=[(.34,.085,.05),(.05,.14,.25),(.40,.22,.05),(.07,.20,.12),(.34,.085,.05),(.05,.14,.25),(.40,.22,.05)]
    for x,z,w,d,k in PLAY: a=box(x-w/2,z-d/2,x+w/2,z+d/2);pg.append((a.buffer(2),(.25,.22,.165)));pg.append((box(x-w*.42,z-d*.40,x+w*.05,z+d*.40).buffer(1),TINT[k]));pg.append((Point(x+w*.28,z).buffer(d*.3),TINT[(k+2)%7]))
    for x,z,w,d,k in COURT: a=box(x-w/2,z-d/2,x+w/2,z+d/2);pg.append((a,(.05,.15,.11)));pg.append((a.buffer(-1),(.27,.07,.045)));cl+=[fr(a.buffer(-1),.05),box(x-.05,z-d/2+1,x+.05,z+d/2-1),fr(Point(x,z).buffer(1.8),.05)]+[fr(box(*sorted((x+s*(w/2-1),x+s*(w/2-6.6)))[:1],z-2.4,*sorted((x+s*(w/2-1),x+s*(w/2-6.6)))[1:],z+2.4),.05) for s in(-1,1)]
    x,z,w,d=PIT;f=box(x-w/2,z-d/2,x+w/2,z+d/2);pg+=[(trk,(.25,.062,.04)),(f.buffer(2),(.05,.125,.03))]+[(box(x-w/2+i*w/8,z-d/2,x-w/2+(i+1)*w/8,z+d/2),(.066,.155,.036)) for i in range(0,8,2)];cl+=[fr(f,.08),box(x-.08,z-d/2,x+.08,z+d/2),fr(Point(x,z).buffer(7),.08)]+[fr(box(min(x+s*w/2,x+s*(w/2-12)),z-13,max(x+s*w/2,x+s*(w/2-12)),z+13),.08) for s in(-1,1)]+[fr(f.buffer(q),.05) for q in(3.2,4.6,6)]
    bed=[]
    for a,b,c,dd_,f,cx,cz,w,d,sd in COT:
        q=random.Random(sd);X=(c-9 if f<0 else a+2)
        for i in range(4): bed.append(box(X,b+4+i*2.6,X+7,b+5.5+i*2.6))
        WAY.append(ln([(a if f<0 else c,cz),(cx,cz)],.7));
    LAY=[('beach',beach.buffer(3).intersection(land),(.36,.305,.22)),('gard',gard,(.050,.082,.026)),('walk',walk,(.225,.224,.222)),('plaza',plaza,(.205,.204,.203)),('paths',UU(WAY).difference(rw).difference(fp),(.235,.225,.205)),('rw',rw.intersection(UU([land,cape,box(365,-1160,395,-1030)])),(.2,.2,.2)),('lot',lot,(.062,.063,.066)),('drv',drv,(.055,.056,.060)),('rs',rs.intersection(UU([land,cape,box(365,-1160,395,-1030)])),(.046,.048,.052)),('bed',UU(bed).difference(FB),(.058,.040,.026))]+[('pg',q,c) for q,c in pg]+[('mk',UU(mk),(.42,.42,.41)),('cl',UU(cl),(.48,.48,.47)),('foot',fp,(.19,.185,.175))]
    zone=UU([land.buffer(14),cape.buffer(3),box(371,-1142,389,-1038)]);grass=UU([land.buffer(14),cape]);st=shapely.STRtree([Point(t[0],t[1]) for t in TREES])
    def draw(x0,z0,S_,n,base=None):
        pad=16;m=S_/n;X0=x0-pad*m;Z0=z0-pad*m;k=n+2*pad;bb=box(X0,Z0,X0+k*m,Z0+k*m);T=lambda r:np.round(((np.array(r)-[X0,Z0])/m-.5)*16).astype(np.int32)
        def mask(g):
            a=np.zeros((k,k),np.uint8);g=g.intersection(bb.buffer(4*m))
            for q in polys(g):
                cv2.fillPoly(a,[T(q.exterior.coords)],255,cv2.LINE_AA,4)
                for h in q.interiors: cv2.fillPoly(a,[T(h.coords)],0,cv2.LINE_AA,4)
            return a.astype(np.float32)[...,None]/255
        n0,n1,n2,n3=[nz(i,X0,Z0,k,m)[...,None] for i in range(4)];gr=np.ones((k,k,3),np.float32)*np.array([.056,.080,.030],np.float32);gr=gr*(1+.14*n1+.12*n2)+np.array([.034,.016,.008],np.float32)*np.clip(n3*.6+n2*.5-.35,0,1.4)
        im=gr if base is None else np.pad(base,((pad,pad),(pad,pad),(0,0)),'edge')
        if base is not None: a=mask(grass);im=im*(1-a)+gr*a
        for nm,g,c in LAY:
            if g.is_empty or not g.intersects(bb): continue
            a=mask(g);t={'beach':1+.05*n0+.06*n2,'rs':1+.10*n1+.06*n0+.07*n2,'drv':1+.14*n1+.08*n0+.12*n2,'lot':1+.14*n1+.08*n0+.12*n2,'foot':1+.12*n2,'gard':1+.2*n1+.14*n2,'bed':1+.3*n1}.get(nm,1+.07*n1+.05*n0);im=im*(1-a)+a*np.clip(np.array(c,np.float32)*t,.004,.5)
            if nm in('plaza','walk') and m<1.1: u=(np.arange(k)*m+X0);v=(np.arange(k)*m+Z0);w=3.;L=((np.abs((u/w)%1-.5)>.465)[None,:]|(np.abs((v/w)%1-.5)>.465)[:,None]).astype(np.float32)[...,None];im*=1-a*L*.18
        f=mask(fp)
        if m<9: ao=cv2.GaussianBlur(f[...,0],(0,0),max(.6,3.2/m))[...,None];im*=1-.5*ao*(1-f)
        td=np.zeros((k,k),np.uint8)
        for i in st.query(bb.buffer(8)): t=TREES[i];cv2.circle(td,tuple(int(v) for v in T((t[0],t[1]))),int(max(6,t[3]*.33/m*16)),255,-1,cv2.LINE_AA,4)
        td=cv2.GaussianBlur(td,(0,0),max(.5,.8/m)).astype(np.float32)[...,None]/255;im=im*(1-td*.6)+td*.6*np.array([.022,.036,.013],np.float32);return im[pad:-pad,pad:-pad]
    def srgb(a): a=np.clip(a,0,1);return np.round(255*np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)).astype(np.uint8)
    def lin(a): a=a.astype(np.float32)/255;return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
    def repack(fn,step,n,s):
        d=open(BS+'map/'+fn,'rb').read();L=struct.unpack('<I',d[-4:])[0];I=json.loads(d[-4-L:-4]);im={k:d[o:o+m] for k,o,m in I};c=0
        for i in range(8192//step):
            for j in range(8192//step):
                x,z=i*step-4096,j*step-4096
                if not zone.intersects(box(x,z,x+step,z+step)): continue
                k=f'{fn[3]}_{i}_{j}';old=lin(np.array(Image.open(io.BytesIO(im[k])).convert('RGB')))*s if k in im else None;o=io.BytesIO();Image.fromarray(srgb(draw(x,z,step,n,old)/s)).save(o,'WEBP',quality=84,method=4);im[k]=o.getvalue();c+=1
        out=b'';I=[]
        for k in sorted(im,key=lambda k:[int(v) for v in k.split('_')[1:]]): I.append([k,len(out),len(im[k])]);out+=im[k]
        q=json.dumps(I,separators=(',',':')).encode();open(G+'map/'+fn,'wb').write(out+q+struct.pack('<I',len(q)));print(fn,c,'tiles of',len(I),len(out));return [i[0] for i in I]
    q=repack('wtnq.webp',512,1024,.36);kk=repack('wtnk.webp',2048,1024,.36);json.dump(dict(q=q,k=kk),open(G+'d/wtnt.json','w'),separators=(',',':'))
    for f in('wtn_sm','wtn_ss'):
        a=Image.open(BS+'m/'+f+'.webp').convert('RGB');n=a.size[0];m=16384/n;i0,i1,j0,j1=[int((v+8192)/m) for v in(-640,720,-2100,-1030)];k=max(i1-i0,j1-j0);b=lin(np.array(a))*.5;b[j0:j0+k,i0:i0+k]=draw(i0*m-8192,j0*m-8192,k*m,k,b[j0:j0+k,i0:i0+k]);Image.fromarray(srgb(b/.5)).save(G+'m/'+f+'.webp',quality=88);print(f,a.size)
    a=draw(-600,-2000,1250,2500);Image.fromarray(srgb(a[:1900]/.4)).save(S+'hm.png')
