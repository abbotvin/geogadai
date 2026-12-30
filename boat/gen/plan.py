# Plan of the island: land, streets, houses, trees, port. x east, z south, metres.
import math,random
import numpy as np
from shapely.geometry import Polygon,box,LineString,Point,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
from shapely.prepared import prep
R=random.Random(7)
def chaikin(p,n=3):
    for _ in range(n):
        q=[]
        for i in range(len(p)):
            a,b=p[i],p[(i+1)%len(p)];q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        p=q
    return p
def polys(g): return [] if g.is_empty else [g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) for q in polys(q)]
# --- land
nat=Polygon(chaikin([(350,-1130),(-60,-1230),(-500,-1160),(-900,-1290),(-1400,-1220),(-1850,-1120),(-2200,-820),(-2330,-350),(-2290,150),(-2350,560),(-2130,930),(-1700,1160),(-1200,1130),(-760,1250),(-300,1130),(80,1190),(420,1130),(700,600),(700,-600)]))
town=Polygon([(200,-1140),(1500,-1140),(1960,-900),(2060,-700),(2060,1080),(1960,1180),(1560,1180),(1560,620),(500,620),(500,1040),(1330,1040),(1370,1060),(1370,1100),(1330,1120),(430,1120),(200,1040)])
land=unary_union([nat,town]).buffer(0)
basin=box(500,620,1560,1040);land=land.difference(basin)
CAN=[z for z in range(-760,900,150)]   # middle lines of the canals
W=32
for i,z in enumerate(CAN): land=land.difference(LineString([(-2700,z),(-690,z)]).buffer(W,cap_style='flat')).difference(Point(-690,z).buffer(W))
islets={'mayak':Polygon(chaikin([(-1290,-2590),(-1180,-2690),(-1060,-2640),(-1040,-2540),(-1120,-2460),(-1250,-2480)])),
 'cay':Polygon(chaikin([(2700,2120),(2850,2010),(3060,2030),(3180,2140),(3120,2260),(2920,2290),(2760,2240)])),
 'les':Polygon(chaikin([(-3560,1560),(-3420,1340),(-3150,1310),(-2990,1480),(-3020,1720),(-3220,1840),(-3450,1780)]))}
land=unary_union([land]+list(islets.values()))
main=max(polys(land),key=lambda p:p.area)
# where the shore is sand: north west, south west, islets
beach_zone=unary_union([box(-2300,-1400,340,-980),box(-2300,1010,210,1400),islets['cay'].buffer(80),islets['les'].buffer(80)])
# --- streets: (points, half width, class)
ROAD=[]
def road(p,h,c): ROAD.append((p,h,c))
XS=[560,740,920,1100,1280,1460,1640,1820,1990];ZS=[-1040,-880,-700,-520,-340,-160,20,200,380,560]
for x in XS:
    if x<1600: z0,z1=-1040,560
    elif x==1990: z0,z1=-700,200
    else: z0,z1=(-1040 if x<1700 else -900),200
    road([(x,z0),(x,z1)],8.5 if x==1100 else 5.2,2 if x==1100 else 4)
for z in ZS:
    x1=1990 if -700<=z<=200 else 1820 if z==-880 else 1640 if z==-1040 else 1460
    road([(430 if z in(-160,560) else 560,z),(x1,z)],8.5 if z==-160 else 5.2,2 if z==-160 else 4)
road([(1640,200),(1640,1080)],6,4)                         # to the container yard
road([(1640,1080),(1980,1080),(1980,300),(1990,200)],5,4)
road([(430,-1040),(430,1000)],7,3)
road([(430,-1040),(560,-1040)],5.2,4);road([(430,-1040),(100,-1080),(-300,-1060),(-560,-1010),(-560,-900)],5.2,4)
road([(430,1000),(100,1050),(-300,1010),(-560,1040),(-560,900)],5.2,4)
road([(430,1000),(480,1080),(1300,1080)],4.2,4)            # the mole
TR=-560
road([(TR,-900),(TR,900)],6.5,3)
road([(TR,-160),(-300,-160),(-100,-130),(120,-190),(430,-160)],6.5,3)
FN=[z+75 for z in CAN[:-1]]+[CAN[0]-85,CAN[-1]+85]  # fingers between the canals
main_in=main.buffer(-26)
for z in FN:
    l=LineString([(-2400,z),(TR,z)]).intersection(main_in);l=max(getattr(l,'geoms',[l]),key=lambda q:q.length);x0=l.bounds[0]
    road([(TR,z),(x0+10,z)],3.4,5)
NR=[(TR,-1010),(-900,-1065),(-1350,-1050),(-1750,-960)];SR=[(TR,1040),(-900,1072),(-1300,1048),(-1700,1050)]
road(NR,3.6,5);road(SR,3.6,5)
for x in(-430,-300): road([(x,-900),(x,900)],3.6,5)
for z in(-900,-640,-400,100,340,620,900): road([(TR,z),(-300,z)],3.6,5)
rs=unary_union([LineString(p).buffer(h,cap_style='square',join_style='mitre') for p,h,c in ROAD])
rw=unary_union([LineString(p).buffer(h+(2.6 if h>4 else 1.8),cap_style='square',join_style='mitre') for p,h,c in ROAD]) # with pavements
# --- houses: {ring (ccw with y north), h, L, RL, rs, wc, rc, rh, code[], ridge}
B=[];PAL=[];pi={}
def col(c):
    c=tuple(int(max(0,min(255,v))) for v in c)
    if c not in pi: pi[c]=len(PAL);PAL.append(c)
    return pi[c]
FOOT=[]
def house(P,h,L,wc,rc=(168,166,160),RL=12,rs=0,rh=0,code=254,ridge=None,foot=True):
    P=[tuple(p) for p in P]
    if sum(P[i][0]*P[(i+1)%len(P)][1]-P[(i+1)%len(P)][0]*P[i][1] for i in range(len(P)))>0: P=P[::-1];code=[code[(len(P)-2-i)%len(P)] for i in range(len(P))] if isinstance(code,list) else code
    # z grows south: clockwise in x,z numbers here means counter clockwise with y north
    n=len(P);B.append(dict(P=P,h=h,L=L,RL=RL,rs=rs,wc=col(wc),rc=col(rc),rh=rh,code=code if isinstance(code,list) else [code]*n,ridge=ridge))
    if foot: FOOT.append(Polygon(P))
def rect(x,z,w,d,a=0):
    c,s=math.cos(a),math.sin(a);return [(x+u*c-v*s,z+u*s+v*c) for u,v in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))]
def ngon(x,z,r,n,a=0,k=1): return [(x+r*math.cos(a+i*2*math.pi/n),z+r*k*math.sin(a+i*2*math.pi/n)) for i in range(n)]
def cham(x,z,w,d,c): 
    w/=2;d/=2;return [(x+u,z+v) for u,v in((-w+c,-d),(w-c,-d),(w,-d+c),(w,d-c),(w-c,d),(-w+c,d),(-w,d-c),(-w,-d+c))]
GLASS=[(112,140,166),(150,176,200),(110,150,156),(176,196,210),(84,104,124),(190,200,206),(130,176,176),(196,178,140),(214,222,228),(150,190,214)]
STONE=[(186,178,164),(196,190,178),(174,166,154),(190,176,156),(204,200,192),(166,158,150),(182,160,140),(198,186,168)]
HERO=[] # towers with a shape of their own, built in the game
def tower(x,z,w,d,h):
    k=R.random();g=R.choice(GLASS);s=R.choice(STONE);st=R.random();L=3 if st<.42 else 20 if st<.68 else R.choice([19,21,6,6,2]) if h<150 else R.choice([3,20,6]);c=g if L in(3,20) else s
    if h>90 or R.random()<.5: # podium with shops
        ph=R.choice([9,12.5,16]);house(rect(x,z,w+R.uniform(4,10),d+R.uniform(4,10)),ph,R.choice([3,6,5]),R.choice(STONE),RL=12)
    if k<.34 or h<60: house(rect(x,z,w,d),h,L,c,foot=False)
    elif k<.50: house(cham(x,z,w,d,min(w,d)*.2),h,L,c,foot=False)
    elif k<.64: house(ngon(x,z,min(w,d)*.52,20),h,L,c,foot=False)
    elif k<.82: # steps
        n=R.choice([3,4]);
        for i in range(n): f=1-i*.17;house(rect(x,z,w*f,d*f),h*(.5+.5*i/(n-1)),L,c,foot=False)
    elif k<.92: # two slabs of different height side by side
        house(rect(x-w*.24,z,w*.5,d),h,L,c,foot=False);house(rect(x+w*.25,z,w*.48,d*.8),h*.82,L,c,foot=False)
    else: # corner cut
        house([(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d*.1),(x+w*.1,z+d/2),(x-w/2,z+d/2)],h,L,c,foot=False)
hero_sites={(1010,470):'twist',(1190,290):'needle',(830,290):'sail',(1370,110):'round',(1010,-250):'taper'}
PLAZA=[];PARK=[];LOT=[]
def hz(x,z): # how high the city grows
    e=math.exp(-(((x-1090)/430)**2+((z-120)/430)**2));return 34+e*250
for i in range(len(XS)-1):
    for j in range(len(ZS)-1):
        x0,x1,z0,z1=XS[i],XS[i+1],ZS[j],ZS[j+1];cx,cz=(x0+x1)/2,(z0+z1)/2
        if cx>1500 and cz>200: continue
        if cx>1900 and(cz<-700): continue
        if cx>1650 and cz<-880: continue
        W0,D0=x1-x0-26,z1-z0-26;key=(int(cx),int(cz))
        blk=box(x0+11,z0+11,x1-11,z1-11)
        if (i,j) in((1,3),(5,5),(6,1),(3,7)): PARK.append(blk);continue
        if key in hero_sites: HERO.append((cx,cz,hero_sites[key]));PLAZA.append(blk);house(rect(cx,cz,84,76),13,3,(120,140,156));continue
        PLAZA.append(blk);H=hz(cx,cz)
        if H>125 and R.random()<.45: w=R.uniform(44,58);d=R.uniform(40,54);tower(cx+R.uniform(-14,14),cz+R.uniform(-12,12),w,d,H*R.uniform(.95,1.45))
        elif H>70:
            v=R.random()<.5
            for s in(-1,1):
                w=R.uniform(34,48);d=R.uniform(32,46);h=max(38,H*R.uniform(.55,1.25))
                tower(cx+(s*W0*.25 if v else R.uniform(-22,22)),cz+(R.uniform(-22,22) if v else s*D0*.25),w,d,h)
            if R.random()<.6:
                s=R.choice([-1,1]);t=R.choice([-1,1]);
        else: # four middle houses round a yard
            for s in(-1,1):
                for t in(-1,1):
                    w=R.uniform(44,62);d=R.uniform(40,58);h=R.uniform(17,H*1.35);L=R.choice([19,21,19,5,2,1,6,20]);house(rect(cx+s*W0*.26,cz+t*D0*.26,w,d),h,L,R.choice(STONE) if L!=20 else R.choice(GLASS))
# apartment houses between the park and the streets of the west side, hotels on the north shore
for z in(-760,-520,-250,220,480,750):
    for x in(-232,): 
        L=R.choice([19,21,5]);house(rect(x,z,30,R.uniform(70,110)),R.uniform(18,32),L,R.choice(STONE))
for x in(330,): 
    for z in(-900,-700,-480,-20,190,420,650,860): house(rect(x+18,z,R.uniform(40,52),R.uniform(60,90)),R.uniform(24,52),R.choice([19,21,6,20,5]),R.choice(STONE))
for x in(-140,20,180): house(rect(x,-1000+abs(x-20)*.05,86,24),R.uniform(26,48),R.choice([21,19]),(214,206,192))
for z in range(-1000,560,86):
    if abs(z+160)<50: continue
    house(rect(496,z,R.uniform(52,66),R.uniform(52,68)),R.uniform(26,64),R.choice([19,21,6,20,3,2,1]),R.choice(STONE))
# --- town houses in rows
WALLS=[(236,150,84),(214,84,66),(244,200,96),(244,236,214),(128,180,172),(248,246,240),(246,220,140),(140,176,214),(234,132,120),(176,206,160),(248,244,236),(196,76,70),(92,132,170),(240,180,160),(246,242,230),(206,214,222),(112,150,130),(250,214,190)]
ROOFS=[((196,120,92),18),((176,104,82),18),((92,96,106),16),((112,112,116),16),((78,84,94),16),((150,146,140),16)]
def row(x0,x1,z,dep,face): # houses from x0 to x1, street side at z, garden side at z+face*dep
    x=x0
    while x1-x>12:
        n=R.randint(4,7);w=R.uniform(6.6,8.4);n=min(n,int((x1-x)/w))
        if n<2: break
        style=R.random();fl=R.choice([2,3,3]);hs=[]
        for i in range(n): hs.append(fl*3.1+.5+R.uniform(-.35,.35)+(3.1 if style<.4 and R.random()<.18 else 0))
        rf=R.choice(ROOFS);same=R.choice(WALLS) if style>.75 else None
        for i in range(n):
            a,b=x+i*w,x+(i+1)*w;L=R.choice([5,5,23,5,1,0,5,5,7]) if same is None else R.choice([5,5,1]);wc=same or R.choice(WALLS)
            if L in(1,7): wc=(200,190,182) if R.random()<.6 else (226,214,204)
            e=hs[i];dz=R.choice([0,0,.6,-.5]);zs=z+face*dz;ze=zs+face*dep
            # neighbours hide the party wall up to their own eaves
            P=[(a,zs),(b,zs),(b,ze),(a,ze)];cl=0 if i==0 else max(2,min(250,int(hs[i-1])));cr=0 if i==n-1 else max(2,min(250,int(hs[i+1])));code=[0,cr,0,cl]
            k=R.random()
            if style<.40: rs,rh=1,R.uniform(3.4,4.6);ridge='z'          # gable to the street
            elif style<.78: rs,rh=1,R.uniform(2.8,3.6);ridge='x'        # ridge along the row
            elif style<.9: rs,rh=3,2.7;ridge=None
            else: rs,rh=0,0;ridge=None
            house(P,e+rh,L,wc,rf[0] if rs else (176,172,166),rf[1] if rs else 12,rs,rh,code,ridge)
        x+=n*w+R.uniform(4.5,9)
def villas(p,sides):
    l=LineString(p);s=22
    while s<l.length-20:
        a=l.interpolate(s);b=l.interpolate(s+1);dx,dz=b.x-a.x,b.y-a.y
        for t in sides:
            w,d=R.uniform(13,19),R.uniform(10,13);o=11+d/2+R.uniform(0,4);x,z=a.x-dz*o*t,a.y+dx*o*t;an=math.atan2(dz,dx);q=rect(x,z,w,d,an)
            if not main.buffer(-46).contains(Polygon(q)) or Polygon(q).buffer(3).intersects(unary_union(FOOT[-60:]+[rw])): continue
            if R.random()<.45: house(q,R.uniform(7.2,10.2),R.choice([5,21,5]),(238,234,224),(190,186,178),12)
            else: house(q,R.uniform(8.4,10.4),R.choice([5,23,0,5]),R.choice(WALLS),*R.choice(ROOFS),1,2.9,0,'x')
            if R.random()<.7:
                po=o+d/2+7;px,pz=a.x-dz*po*t,a.y+dx*po*t;POOL.append(Polygon(rect(px,pz,9,4.2,an)))
        s+=R.uniform(27,36)
POOL=[]
TREES=[];PALM=[];BOATS=[];GARD=[]
def tree(x,z,sp=None,h=None):
    sp=R.choice([0,0,1,0,3]) if sp is None else sp;h=h or R.uniform(6,12);TREES.append((x,z,sp,h,R.random()))
for k,z in enumerate(FN):
    l=LineString([(-2400,z),(TR,z)]).intersection(main_in);l=max(getattr(l,'geoms',[l]),key=lambda q:q.length);x0=l.bounds[0]+4
    f1=z-(9.5);f2=z+9.5
    row(x0,TR-16,f1,11.5,-1);row(x0+R.uniform(0,5),TR-16,f2,11.5,1)
CAPE=[]
for z in FN:
    l=LineString([(-2400,z),(TR,z)]).intersection(main.buffer(-9));l=max(getattr(l,'geoms',[l]),key=lambda q:q.length);CAPE.append((l.bounds[0],z))
for x,z in CAPE:
    for _ in range(9): PALM.append((x+R.uniform(1,15),z+R.uniform(-24,24),R.uniform(0,360)))
    for _ in range(5): tree(x+R.uniform(4,16),z+R.uniform(-24,24),R.choice([0,3,1]),R.uniform(5,9))
for x,x2 in((-552+6,-437),(-422,-308)):
    for z,z2 in zip((-900,-640,-400,-160,100,340,620),(-640,-400,-160,100,340,620,900)):
        for s,zz in((1,z+8),(-1,z2-8)): row(x+6,x2-5,zz,11,s)
        mid=(z+z2)/2
        for q in range(9): tree(R.uniform(x+10,x2-10),mid+R.uniform(-(z2-z)/2+28,(z2-z)/2-28))
villas(NR,(-1,1));villas(SR,(-1,1))
foots=unary_union(FOOT).buffer(0)
FP=prep(foots.buffer(1.5));RP=prep(rw)
# villas on the wooded islet and the keeper's house
for a in range(7): 
    p=ngon(-3260,1570,140,7)[a];house(rect(p[0],p[1],14,10,a),8.5,5,R.choice(WALLS),(196,120,92),18,1,2.8,0,'x')
house(rect(-1200,-2560,12,8),6.8,5,(236,232,224),(176,90,70),18,1,2.4,0,'x')
foots=unary_union(FOOT).buffer(0);FP=prep(foots.buffer(1.2))
LP=prep(main.buffer(-4));
def free(x,z,m=1.6): p=Point(x,z);return not FP.contains(p) and not RP.contains(p)
TREES=[t for t in TREES if free(t[0],t[1])]
# gardens behind the houses, one tree here and there, hedges; boats at the private piers
PIER=[]
for z in CAN:
    x=-2200
    while x<-720:
        for s in(-1,1):
            q=z+s*(W+2)
            if not LP.contains(Point(x,z+s*(W+9))): continue
            if R.random()<.55: PIER.append((x,z+s*(W-1.5),2.2,7,0));BOATS.append((x+R.choice([-3.2,3.2]),z+s*(W-5.5),R.choice([0,90,180,270]) if 0 else (0 if s>0 else 180),R.random()<.25))
            for _ in range(2):
                tx,tz=x+R.uniform(-9,9),z+s*(W+R.uniform(5,11))
                if free(tx,tz) and R.random()<.62: tree(tx,tz,R.choice([0,0,1,3,0]),R.uniform(4.5,8.5))
        x+=R.uniform(17,26)
# street trees
def along(p,h,step,off,sp,hh,skip=0):
    l=LineString(p);s=step*.6
    while s<l.length:
        a=l.interpolate(s);b=l.interpolate(min(l.length,s+1));dx,dz=b.x-a.x,b.y-a.y;q=math.hypot(dx,dz) or 1
        for t in(-1,1):
            x,z=a.x-dz/q*(h+off)*t,a.y+dx/q*(h+off)*t
            if R.random()<.86 and not FP.contains(Point(x,z)) and not rsP.contains(Point(x,z)): TREES.append((x,z,sp,R.uniform(*hh),R.random()))
        s+=step
rsP=prep(rs.buffer(.6))
for p,h,c in ROAD:
    if h>8: along(p,h,13,1.6,0,(8,12))
    elif h>6: along(p,h,15,1.7,0,(7,11))
    elif c==4 and p[0][0]>450 and p[0][1]<600 and p[-1][1]<600: along(p,h,19,1.6,1,(6,10))
    elif c==5 and p[0][0]==TR: along(p,h,24,1.4,0,(4.5,7))
# the big park
park=Polygon(chaikin([(-205,-880),(290,-900),(290,890),(-205,890)],1)).difference(rw.buffer(3)).difference(foots.buffer(6));PARK.append(park)
pond=Polygon(chaikin([(-90,140),(60,90),(170,190),(150,380),(20,470),(-110,390),(-60,260)]))
PATH=[LineString(chaikin([(-190,-840),(0,-700),(250,-620),(120,-420),(-150,-340),(40,-230),(250,-260),(270,-500),(200,-820)],3)+[]),
 LineString([(40,-880),(20,-600),(60,-400),(30,-200)]),LineString([(40,-140),(60,0),(20,60)]),LineString(list(pond.buffer(16).exterior.coords)),LineString([(-190,60),(-60,60),(100,40),(280,60)]),LineString([(30,490),(60,640),(20,860)]),LineString([(-190,640),(60,640),(280,600)])]
paths=unary_union([p.buffer(2.4) for p in PATH]).intersection(park.buffer(4))
pk=prep(park.difference(pond.buffer(4)).difference(paths.buffer(2)));minx,minz,maxx,maxz=park.bounds
clump=[(R.uniform(minx,maxx),R.uniform(minz,maxz),R.uniform(25,70)) for _ in range(46)]
for x,z,r in clump:
    for _ in range(int(r*r/95)):
        a=R.random()*6.28;q=r*math.sqrt(R.random());X,Z=x+q*math.cos(a),z+q*math.sin(a)
        if pk.contains(Point(X,Z)): TREES.append((X,Z,R.choice([0,0,0,1,2,0]),R.uniform(8,16),R.random()))
for g in PARK[:-1]:
    b=g.bounds
    for _ in range(70):
        X,Z=R.uniform(b[0]+5,b[2]-5),R.uniform(b[1]+5,b[3]-5)
        if abs(X-(b[0]+b[2])/2)>9 and abs(Z-(b[1]+b[3])/2)>9: TREES.append((X,Z,R.choice([0,0,1]),R.uniform(7,13),R.random()))
g=prep(islets['les'].buffer(-22).difference(foots.buffer(5)))
for _ in range(2600):
    X,Z=R.uniform(-3560,-2990),R.uniform(1310,1840)
    if g.contains(Point(X,Z)): TREES.append((X,Z,R.choice([0,2,0,3,1]),R.uniform(7,14),R.random()))
green=unary_union([box(-1950,-1300,-570,-880),box(-1950,1000,-570,1260),box(-560,-1200,420,-1000),box(-560,1040,420,1200)]).intersection(main.buffer(-48)).difference(rw.buffer(2)).difference(foots.buffer(4)).difference(unary_union(POOL).buffer(3));gp=prep(green);b=green.bounds
for _ in range(5200):
    X,Z=R.uniform(b[0],b[2]),R.uniform(b[1],b[3])
    if gp.contains(Point(X,Z)) and R.random()<.45: TREES.append((X,Z,R.choice([0,0,3,1,0]),R.uniform(5.5,12),R.random()))
# beaches: sunshades, palms
mb=main.buffer(-24);ring=mb.exterior;SHADE=[]
for s in range(0,int(ring.length),9):
    p=ring.interpolate(s)
    if beach_zone.contains(p) and p.y*(1 if p.y>0 else -1)>1000 and free(p.x,p.y):
        if R.random()<.75: SHADE.append((p.x+R.uniform(-3,3),p.y+R.uniform(-5,5),R.uniform(0,360)))
ring=main.buffer(-42).exterior
for s in range(0,int(ring.length),14):
    p=ring.interpolate(s)
    if beach_zone.contains(p) and free(p.x,p.y): PALM.append((p.x+R.uniform(-3,3),p.y+R.uniform(-4,4),R.uniform(0,360)))
for d,n in((14,12),(30,14),(46,10)):
    ring=islets['cay'].buffer(-d).exterior
    for k in range(n):
        p=ring.interpolate(R.random()*ring.length);(SHADE if d==14 else PALM).append((p.x,p.y,R.uniform(0,360)))
# palms along the harbour front
for x in range(520,1500,16): PALM.append((x,600,R.uniform(0,360)))
for x in range(520,1300,22): PALM.append((x,1098,R.uniform(0,360)))
# --- port
CX=(1660,1970);YARD=[];COL=[(178,44,30),(28,72,128),(206,206,200),(34,104,72),(222,120,30),(126,30,34),(70,82,92),(212,170,40),(20,120,150)]
for bx in(1700,1770,1840,1910):
    for bz in range(250,1040,96):
        if bx==1700 and bz<300: continue
        for lane in range(6):
            for k in range(6):
                n=R.choice([0,1,2,3,4,4,5]) if (bx+bz)%3 else R.choice([1,2,3])
                x=bx-23+lane*2.75+ (0);z=bz+k*13.2-33
                for lv in range(n): YARD.append((round(x,2),round(z,2),lv,R.randrange(len(COL))))
house(rect(1735,232-0,60,22),9,11,(150,160,170),RL=12);
CRANE=[(1586,700,-1),(1586,800,-1),(1586,900,-1),(2036,420,1),(2036,560,1),(2036,860,1)]
SHIPS=[dict(x=1534,z=800,a=0,L=210,B=30,k='cont',c=(24,52,92)),dict(x=2084,z=560,a=0,L=290,B=40,k='cont',c=(120,26,24)),dict(x=2084,z=-330,a=180,L=300,B=36,k='cruise',c=(236,238,240)),dict(x=1130,z=1150,a=90,L=88,B=15,k='bulk',c=(30,84,70))]
# yacht harbour
PONT=[]
for k,x in enumerate(range(570,1010,74)):
    ln=112;PONT.append((x,620+ln/2,3,ln))
    for s in(-1,1):
        for q in range(9):
            z=640+q*11.4
            if R.random()<.8: BOATS.append((x+s*(1.5+6.6),z,90 if s<0 else 270,R.random()<.45))
HOME=(1120,712);PONT.append((1080,620+48,4,96));PONT.append((1100,712-10,36,3))
for z in range(1000,1036,40): pass
# parked cars and street lanes
CARS=[]
for p,h,c in ROAD:
    if h>6.9 or(p[0][0]==1640 and p[0][1]>=200): continue
    l=LineString(p);s=9
    while s<l.length-9:
        a=l.interpolate(s);b=l.interpolate(s+1);dx,dz=b.x-a.x,b.y-a.y
        for t in(-1,1):
            x,z=a.x-dz*(h-1.05)*t,a.y+dx*(h-1.05)*t
            if R.random()<.5 and c!=5 or c==5 and R.random()<.42: CARS.append((x,z,math.atan2(-dz*t,dx*t)))
        s+=6.3
cross=[];
nodes=[LineString(p) for p,h,c in ROAD]
def nearx(x,z,p0): # keep crossings clear
    k=0
    for (p,h,c),l in zip(ROAD,nodes):
        if l.distance(Point(x,z))<h+7.5: k+=1
    return k>1
CARS=[c for c in CARS if not nearx(c[0],c[1],None)]
# the canals wind a little: everything west of the main street is bent together
def wz(x):
    t=np.maximum(0,-(np.asarray(x,float)+700));e=np.clip(t/250,0,1);return e*(26*(1-np.cos(t/1650*2*np.pi))+9*np.sin(t/1650*6*np.pi))
import shapely
def bend(g): return shapely.transform(shapely.segmentize(g,25),lambda a:np.column_stack([a[:,0],a[:,1]+wz(a[:,0])]))
W1=lambda x,z:(x,z+float(wz(x)));an=lambda x:math.atan(float(wz(x+1)-wz(x-1))/2)
ISL=unary_union(list(islets.values()));land=unary_union([bend(land.difference(ISL)),ISL]);main=max(polys(land),key=lambda p:p.area)
isb=unary_union([islets['cay'].buffer(80),islets['les'].buffer(80)]);beach_zone=unary_union([bend(beach_zone.difference(isb)),isb]);rs=bend(rs);rw=bend(rw);PARK=[bend(g) for g in PARK];POOL=[bend(g) for g in POOL]
ROAD=[([tuple(q) for q in bend(LineString(p)).coords] if min(q[0] for q in p)<-700 else p,h,c) for p,h,c in ROAD]
for b in B:
    if -2500<b['P'][0][0]<-700 and abs(b['P'][0][1])<1300: b['P']=[W1(*p) for p in b['P']]
FOOT=[Polygon(b['P']) for b in B if len(b['P'])<9 or b['h']<20]
isw=lambda x,z:-2500<x<-700 and abs(z)<1300
TREES=[(*W1(t[0],t[1]),*t[2:]) if isw(t[0],t[1]) else t for t in TREES];PALM=[(*W1(t[0],t[1]),t[2]) if isw(t[0],t[1]) else t for t in PALM];SHADE=[(*W1(t[0],t[1]),t[2]) if isw(t[0],t[1]) else t for t in SHADE]
CARS=[(*W1(t[0],t[1]),t[2]-an(t[0])) if isw(t[0],t[1]) else t for t in CARS];PIER=[(*W1(t[0],t[1]),*t[2:4],an(t[0])) if isw(t[0],t[1]) else t for t in PIER];BOATS=[(*W1(t[0],t[1]),t[2]+math.degrees(an(t[0])),t[3]) if isw(t[0],t[1]) else t for t in BOATS]
print('дома',len(B),'деревья',len(TREES),'пальмы',len(PALM),'машины',len(CARS),'лодки',len(BOATS),'контейнеры',len(YARD),'краски',len(PAL),'площадь км2',round(land.area/1e6,2))
# --- the airport island north of the city, the bridge to it, sights
BR=dict(x=1280,z0=-1085,z1=-2000,h=17)
air=Polygon(chaikin([(700,-2555),(3330,-2555),(3400,-2500),(3400,-2060),(3300,-1985),(1050,-1960),(720,-2030),(640,-2200),(640,-2490)],2));islets['air']=air
islets['statue']=Point(1250,1335).buffer(21);land=unary_union([land,air,islets['statue']])
def line(p,w): return LineString(p).buffer(w/2,cap_style='flat',join_style='round')
RWZ=-2440;R0,R1=830,3220
AROAD=[((1280,-2000),(1280,-2042),(1300,-2050),(2560,-2050)),((2560,-2050),(2560,-2020),(1330,-2020),(1300,-2050))]
APRON=unary_union([box(1240,-2285,2680,-2135),box(2720,-2285,3120,-2170)])
AIRP=[('concrete',APRON,(.30,.295,.28)),('rwy',unary_union([box(R0-60,RWZ-30,R1+60,RWZ+30)]),(.13,.13,.132)),('taxi',unary_union([line([(850,-2320),(3190,-2320)],22)]+[line([(x,-2320),(x,RWZ)],22) for x in(860,1500,3180)]+[line([(x,-2320),(x+110,RWZ)],24) for x in(2050,2500)]+[line([(x,-2320),(x,-2280)],22) for x in(1400,1800,2200,2600,2900)]),(.155,.155,.157)),
 ('aroad',unary_union([line(p,12) for p in AROAD]+[box(1380,-2036,2480,-2004)]),(.05,.052,.056))]
mk=[box(R0+x,RWZ-22,R0+x+34,RWZ-22) for x in()]
for e,s in((R0,1),(R1,-1)):
    for k in range(-6,6): mk.append(box(*sorted((e+s*8,e+s*40)),0,0) if 0 else box(min(e+s*8,e+s*40),RWZ+k*3.6+.9,max(e+s*8,e+s*40),RWZ+k*3.6+2.7))
    for t in(-1,1): mk.append(box(min(e+s*300,e+s*348),RWZ+t*10-3,max(e+s*300,e+s*348),RWZ+t*10+3))
mk+=[box(x,RWZ-.5,x+30,RWZ+.5) for x in range(R0+70,R1-90,52)]+[box(R0,RWZ+t*22-.5,R1,RWZ+t*22+.5) for t in(-1,1)]
mk+=[box(x,-2034+q*14,x+.18,-2029+q*14) for x in np.arange(1385,2478,2.7) for q in(0,1)]
YL=[line([(850,-2320),(3190,-2320)],.5)]+[line([(x,-2320),(x,RWZ+22)],.5) for x in(860,1500,3180)]+[line([(x,-2320),(x+95,RWZ+22)],.5) for x in(2050,2500)]+[line([(1250,-2262),(2670,-2262)],.5)]
GATE=[1330+k*92 for k in range(14)]
YL+=[line([(x,-2262),(x,-2165)],.45) for x in GATE]
AIRP+=[('marks',unary_union(mk),(.62,.62,.60)),('yl',unary_union(YL),(.55,.40,.04))]
SIGHT=[dict(k='wheel',x=900,z=1101),dict(k='tv',x=30,z=-560),dict(k='stadium',x=52,z=690),dict(k='opera',x=1728,z=-952),dict(k='statue',x=1250,z=1335),dict(k='dome',x=215,z=-20),dict(k='church',x=205,z=560),dict(k='clock',x=1010,z=-1098),
 dict(k='tower',x=1210,z=-2110),dict(k='terminal',x=1930,z=-2098),dict(k='hangar',x=2790,z=-2130),dict(k='hangar',x=2900,z=-2130),dict(k='hangar',x=3010,z=-2130),dict(k='arch',x=430,z=-1085)]
RAD=dict(wheel=30,tv=34,stadium=112,opera=70,dome=40,church=34,clock=16,arch=14)
KEEP=[(s['x'],s['z'],RAD[s['k']]) for s in SIGHT if s['k'] in RAD]+[(1280,-1095,26)]
ok=lambda t:all((t[0]-x)**2+(t[1]-z)**2>r*r for x,z,r in KEEP)
TREES=[t for t in TREES if ok(t)];PALM=[t for t in PALM if ok(t)];B=[b for b in B if ok(b['P'][0]) or b['P'][0][0]>440 and b['h']>12]
for s in SIGHT:
    if s['k'] in('stadium','tv','dome','church'): PLAZA.append(Point(s['x'],s['z']).buffer(RAD[s['k']]-3).intersection(main))
LMP=unary_union([Point(s['x'],s['z']).buffer(RAD[s['k']]-3) for s in SIGHT if s['k'] in('stadium','tv','dome','church')])
for x in np.arange(1385,2478,2.7):
    for q in(0,1):
        if R.random()<.62: CARS.append((float(x)+1.35,-2031.5+q*14,math.pi/2))
for x in range(1320,2560,17): PALM.append((x,-2060,R.uniform(0,360)))
for _ in range(340):
    x,z=R.uniform(660,1230),R.uniform(-2230,-1980)
    if air.buffer(-25).contains(Point(x,z)): TREES.append((x,z,R.choice([0,0,3,1]),R.uniform(5,10),R.random()))
ROAD_L=[([(1280,-1040),(1280,-2042)],6,3),([(1280,-2042),(1300,-2050),(2560,-2050)],6,3)]
print('аэропорт готов',len(TREES),len(B))
for x in range(470,1490,19):
    if ok((x,-1122)): PALM.append((x,-1122,R.uniform(0,360)))
    if ok((x,-1064)): TREES.append((x+R.uniform(-3,3),-1066+R.uniform(-3,3),R.choice([0,0,1]),R.uniform(6,11),R.random()))
# --- the river: from the end of the second canal from the south through the park into the harbour
RIVP=chaikin([(-690,740),(-600,742),(-470,768),(-330,786),(-190,842),(-60,882),(90,878),(210,836),(310,800),(430,800),(560,800)],0) if 0 else [(-690,740),(-600,742),(-470,768),(-330,786),(-190,842),(-60,878),(90,876),(210,836),(310,804),(430,800),(560,800)]
def smooth(p,n=3):
    for _ in range(n):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        p=q+[p[-1]]
    return p
RIVL=LineString(smooth(RIVP));river=unary_union([RIVL.buffer(27),Point(-60,884).buffer(46)]).buffer(12).buffer(-12)
river=unary_union([river,box(470,772,560,828)])
land=land.difference(river);main=main.difference(river);PARK=[g.difference(river.buffer(5)) for g in PARK];PLAZA=[g.difference(river.buffer(7)) for g in PLAZA];LMP=LMP.difference(river.buffer(7))
RB=[dict(x=-560,z=745,L=68,h=6,w=6.5),dict(x=-430,z=775,L=100,h=6.5,w=3.6),dict(x=-300,z=796,L=92,h=6.5,w=3.6),dict(x=430,z=800,L=105,h=6.8,w=7)]
rb=unary_union([box(q['x']-q['w']-7,q['z']-q['L'],q['x']+q['w']+7,q['z']+q['L']) for q in RB]);no=unary_union([river.buffer(11),rb]);shapely.prepare(no)
fun=box(-215,925,330,1000).difference(rw.buffer(4))   # the fair south of the river
mill=(-205,905);pag=(150,790)
no2=unary_union([no,fun,Point(*mill).buffer(16),Point(-250,740).buffer(20)]);shapely.prepare(no2)
B=[b for b in B if not Polygon(b['P']).buffer(0).intersects(no2)]
TREES=[t for t in TREES if not no2.contains(Point(t[0],t[1]))];PALM=[t for t in PALM if not no2.contains(Point(t[0],t[1]))];CARS=[t for t in CARS if not no.contains(Point(t[0],t[1]))]
POOL=[g for g in POOL if not g.intersects(no)];FOOT=[f for f in FOOT if not f.intersects(no2)]
paths=paths.difference(river.buffer(6)).union(river.buffer(12).difference(river.buffer(8)).intersection(box(-660,560,420,1000)))
LMP=LMP.union(fun)
for t in np.arange(30,RIVL.length-120,13):
    for s in(-1,1):
        a=RIVL.interpolate(t);b=RIVL.interpolate(t+1);x,z=a.x-(b.y-a.y)*s*44,a.y+(b.x-a.x)*s*44;p=Point(x,z)
        if main.contains(p) and river.distance(p)>13 and not rb.contains(p) and not fun.contains(p) and not unary_union(FOOT[-1:]).contains(p) and not rw.contains(p) and p.distance(Point(*mill))>20 and R.random()<.8: TREES.append((x+R.uniform(-2,2),z+R.uniform(-2,2),R.choice([0,3,0,1]),R.uniform(7,12),R.random()))
SIGHT+=[dict(k='market',x=-60,z=915),dict(k='fair',x=60,z=962),dict(k='mill',x=mill[0],z=mill[1]),dict(k='pagoda',x=-250,z=740),dict(k='foot',x=160,z=855),dict(k='sub',x=640,z=1020),dict(k='wreck',x=2560,z=1880),dict(k='fountain',x=700,z=900),dict(k='fort',x=-3230,z=1420)]
print('река готова',len(TREES),len(B),river.area,len(polys(land)))
