# The chart in relief: land from the plan, houses with roofs, walls and shadows; tiles 900 m, .8 px a metre
import pickle,json,math,random,sys,os,numpy as np,cv2,shapely
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union as UU
from scipy.ndimage import distance_transform_edt as edt
from multiprocessing import Pool
cv2.setNumThreads(1)
S='/tmp/claude-0/s/474825245842/scratchpad/';J=json.load(open(S+'g/d/wtn.json'));gp=pickle.load(open(S+'cg/geo.pkl','rb'))
wk=lambda v:shapely.from_wkb(v) if isinstance(v,bytes) else {a:shapely.from_wkb(b) for a,b in v.items()} if isinstance(v,dict) else [(a,shapely.from_wkb(b)) for a,b in v]
g={k:wk(v) for k,v in gp.items()}
X0,Z0,WX,WZ=-4800,-3500,9700,6800;D=.8;Q=2;K=D*Q;TS=900
KX,KZ=-.20,-.62;FLAT=bool(os.environ.get('FLAT'));SX,SZ=(.58,-.38) if FLAT else (.62,.36)
F=lambda h:h*1.12 if h<45 else 50.4+(h-45)*.46
def smooth(P,n=3):
    for _ in range(n):
        q=[P[0]]
        for a,b in zip(P,P[1:]): q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        P=q+[P[-1]]
    return P
brook=UU([LineString(c).buffer(8.8) for c in J['brook']['c']]);pool=Polygon(smooth([(-96,-78),(-70,-52),(-88,-26),(-128,-24),(-150,-50),(-132,-80),(-96,-78)],2)).buffer(0)
inner=UU([brook,pool,g['pond'].buffer(-3)]).buffer(2).buffer(-2).difference(Point(40,300).buffer(17));CN=J['canal'];cbox=box(CN['x0'],CN['z0'],2100,CN['z1']);RV=J['river'];RE=J['east'];RA=J['azur'];RW=J['verf'];RL=UU([Polygon(q) for q in json.load(open(S+'cg/rill.json'))['rill']]).buffer(0);rbox=UU([box(RV['x0'],RV['z0']-1,RV['x1'],RV['z1']+1),box(RE['x0'],RE['z0']-16,RE['x1'],RE['z1']+1),box(RA['x0'],RA['z0']-16,RA['x1'],RA['z1']+1),box(RW['z0'],-RW['x1'],RW['z1'],-RW['x0']),RL]);land=g['land'].difference(inner).difference(cbox).difference(rbox);g['rs']=g['rs'].difference(box(566,-7,2070,57));g['rw']=g['rw'].difference(box(568,-1,2070,51))
HM={k:shapely.from_wkb(v) for k,v in pickle.load(open(S+'cg/homes.pkl','rb')).items()};land=UU([land,HM['new']])
main,isl=g['main'],g['isl'];port=UU([box(1500,585,2100,1200),box(480,1030,1500,1150),box(1600,200,2100,600)]).intersection(main)
beach=UU([main.difference(main.buffer(-46)).intersection(g['beach_zone']),isl['cay'],isl['les'].difference(isl['les'].buffer(-20))]);west=UU([main.intersection(box(-4000,-3000,440,3000)),isl['les']])
PCOL={'concrete':(216,214,208),'rwy':(104,110,118),'taxi':(146,152,156),'aroad':(250,250,248),'marks':(250,250,250)}
LAY=[(land,(234,228,214)),(west,(188,211,154)),(port,(212,211,207)),(beach,(245,228,180)),(g['plaza'],(226,219,204)),(g['park'],(146,190,116)),(isl['les'].buffer(-20),(120,170,104)),(isl['mayak'],(172,164,150)),(g['lmp'],(232,223,200)),(g['paths'],(240,229,202)),(g['rw'].buffer(1.2),(214,208,196)),(g['rs'],(255,254,250)),(isl['air'],(190,208,158))]+[(q,PCOL.get(n,(230,200,90))) for n,q in g['air']]
LAY+=[(box(CN['x0']-9,CN['z0']-6,2058,CN['z0']),(236,228,212)),(box(CN['x0']-9,CN['z1'],2058,CN['z1']+6),(236,228,212)),(box(CN['x0']-9,1,CN['x0'],49),(236,228,212)),(box(*CN['sq']),(240,226,196))]+[(box(x-(8.5 if x==1100 else 5.2),a,x+(8.5 if x==1100 else 5.2),b),(255,254,250)) for x in(740,920,1100,1280,1460,1640,1820,1990) for a,b in((-8,1),(49,58))]
LAY+=[(box(RV['x0']-7,49,RV['x0'],571),(236,228,212)),(box(RV['x1'],49,RV['x1']+7,571),(236,228,212))]+[(box(RV['x0']-8,z-5.2,RV['x1']+15.5,z+5.2),(255,254,250)) for z,_ in RV['br']]+[(box(RV['x0']-1,z-2.6,RV['x1']+1,z+2.6),(214,178,128)) for z in RV['fb']]
LAY+=[(box(RE['x0']-2.7,-1050,RE['x0'],1),(236,228,212)),(box(RE['x1'],-1046,RE['x1']+2.5,1),(236,228,212))]+[(box(RE['x0']-6,z-w+2.2,RE['x1']+6,z+w-2.2),(255,254,250)) for z,w in RE['br']]+[(box(RE['x0']-1,z-2.6,RE['x1']+1,z+2.6),(214,178,128)) for z in RE['fb']]
def dash(a,b,st=30,l=17,w=2.2):
    L=LineString([a,b]);return UU([LineString([L.interpolate(t),L.interpolate(min(t+l,L.length))]).buffer(w,cap_style=2) for t in np.arange(8,L.length-6,st)])
LAY+=[(dash((2055,340),(1505,395.5)),(120,186,206)),(dash((568,395.5),(-448,384)),(120,186,206)),(RL.buffer(2.6).difference(RL),(206,200,176)),(box(RA['x0'],RA['z0']-8,RA['x1'],RA['z1']),(118,206,246)),(box(RA['x0']-3.4,-1138,RA['x0'],1),(236,228,212)),(box(RA['x1'],-1138,RA['x1']+3.2,1),(236,228,212))]+[(box(RA['x0']-6,z-w+2.2,RA['x1']+6,z+w-2.2),(255,254,250)) for z,w in RA['br']]+[(box(RA['x0']-1,z-2.6,RA['x1']+1,z+2.6),(214,178,128)) for z in RA['fb']]
LAY+=[(q.difference(box(RV['x0'],380,RV['x1'],410)),c) for q,c in [(box(RW['z0']-6,-RW['x1']-4,RW['z1']+6,-RW['x1']),(236,228,212)),(box(RW['z0']-6,-RW['x0'],RW['z1']+6,-RW['x0']+5),(236,228,212))]]+[(box(x-w+2.2,-RW['x1']-6,x+w-2.2,-RW['x0']+6),(255,254,250)) for x,w in RW['br']]+[(box(x-2.6,-RW['x1']-1,x+2.6,-RW['x0']+1),(214,178,128)) for x in RW['fb']]+[(box(-568,428,-552,444),(255,254,250))]
LAY+=[(box(x-5,z-9,x+5,z+9),(150,146,138)) for x,z in((2055,340),(1505,395.5),(568,395.5),(-448,384))]
_c=Point(1068,395.5);LAY+=[(_c.buffer(15.6).difference(_c.buffer(11.6)),(250,250,250)),(_c.buffer(14.6).difference(_c.buffer(12.6)),(196,160,116))]
LAY=[(q.intersection(land) if n<9 else q,c) for n,(q,c) in enumerate(LAY)]
_z=box(360,-1160,400,-1040);LAY+=[(HM['land'],(190,212,158)),(HM['cape'],(190,212,158)),(HM['beach'],(245,228,180)),(HM['plaza'],(230,224,212)),(HM['way'],(240,229,202)),(HM['drv'],(222,220,214)),(HM['rw'].intersection(HM['new'].union(_z)),(214,208,196)),(HM['rs'].intersection(HM['new'].union(_z)),(255,254,250)),(HM['play'],(244,214,150)),(HM['court'],(206,112,84)),(HM['trk'],(206,112,84)),(HM['pit'],(128,190,104))]
rnd=random.Random(5)
rect=lambda x,z,w,d,a=0:[(x+u*math.cos(a)-v*math.sin(a),z+u*math.sin(a)+v*math.cos(a)) for u,v in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))]
ngon=lambda x,z,r,n=20,k=1,a=0:[(x+r*math.cos(a+i*TAU/n),z+r*k*math.sin(a+i*TAU/n)) for i in range(n)]
TAU=math.tau;IT=[] # (key, kind, bounds, args)
def add(z,f,x0,x1,z0,z1,*a): IT.append((z,f,(x0,x1,z0,z1),a))
def ext(P,h,wc,rc,y0=0,rf='flat',fl=1,ridge=None,rh=0,key=None):
    xs=[p[0] for p in P];zs=[p[1] for p in P];add(key if key is not None else max(zs)*.5+min(zs)*.5+min(8,(max(zs)-min(zs))/4)+y0*.02,'ext',min(xs)-100,max(xs)+170,min(zs)-190,max(zs)+80,P,h,wc,rc,y0,rf,fl,ridge,rh)
# --- houses of the plan
R=J['H']['raw'];off=np.concatenate([[0],np.cumsum(R['n'])]);n=len(R['h']);st=np.array(R['st']).reshape(6,n);pal=J['H']['pal'];kn=np.concatenate([[0],np.cumsum(R['kn'])])
for cx,cz,s,m in J['H']['cells']:
    for i in range(s,s+m):
        P=[(cx*256+R['X'][2*k]/10,-(cz*256+R['X'][2*k+1]/10)) for k in range(off[i],off[i+1])];L,RL,rs,wc,rc,rh=st[:,i];w=pal[wc];r=pal[rc];rd=None
        if L in(3,20): w=[w[0]*.75+20,w[1]*.8+34,w[2]*.8+50]
        if R['kn'][i]: a=kn[i]*2;e=R['kN'][a:a+4];rd=[(cx*256+e[0]/10,-(cz*256+e[1]/10)),(cx*256+e[2]/10,-(cz*256+e[3]/10))]
        ext(P,R['h'][i],w,r,ridge=rd,rh=rh/10,fl=2 if L in(3,20) else 1)
WALL=[(186,196,206),(224,214,196),(150,176,200),(232,226,214),(206,170,140),(196,206,210),(214,196,176)]
for x,z,w,d,h,s_,c in J['lot']: ext(rect(x,z,w,d),h,(122,156,186) if h>50 and s_ in(0,1,3,4,6) else WALL[c%7],(196,194,188) if c%3 else (206,148,116),fl=2 if h>50 else 1)
LV=J['liv']
for i,(x,z,w,d,*_) in enumerate(LV['mall']): ext(rect(x,z,w,d),15,(232,230,236),(200,186,214));add(z+d,'dome',x-60,x+60,z-60,z+40,x,z+d*.1,15,15,(150,205,228))
for x,z,w,d,nm,nx,nz,h in LV['hotel']: ext(rect(x,z,w,d),h,(240,232,216),(120,170,200))
for i,(x,z,w,d,*_) in enumerate(LV['shop']): ext(rect(x,z,w,d),6,(244,238,226),[(226,112,84),(66,150,170),(236,176,70)][i%3])
for x_,z_,w_,d_,h_ in((466,905,30,92,61),(594,-1090,84,24,52),(822,-1090,90,24,74)): ext(rect(x_,z_,w_+6,d_+6),6,(206,200,188),(226,220,206));ext(rect(x_,z_,w_,d_),h_,(244,236,220),(176,182,190),y0=6);ext(rect(x_,z_,w_*.5,d_*.5),h_+8,(120,160,200),(226,186,90),y0=h_,key=z_+30,fl=0)
SC=[(236,228,212),(218,194,164),(210,218,220),(230,210,180),(200,124,96)];AW=[(214,70,60),(40,120,160),(236,176,60),(70,140,90),(200,90,150),(60,70,90)]
SH=[];x_=516.0
while x_<1450:
    if not 1052<x_<1117: SH.append((x_,585.0,15+(len(SH)*7%3)*1.1))
    x_+=19.5
SH+=[(x_,-1088.0,17) for x_ in(470,492,514,672,694,716,738,905,927,949,1060,1082)]
for i,(x_,z_,w_) in enumerate(SH): ext(rect(x_,z_,w_,13),9 if i%5==2 else 5.4,SC[i%5],(196,192,184),fl=0);e=8.2 if z_>0 else -8.2;ext(rect(x_,z_+e,w_-1,3.4),3.3,AW[i%6],AW[i%6],y0=2.9,fl=0,key=z_+9)
ext(rect(467,695,40,88),34,(150,60,70),(226,186,90));ext(rect(1175,-1092,70,30),26,(150,60,70),(226,186,90))
for x,z,k in J['hero']:
    if k=='sail':
        for i in range(9): t=i/9;a=31*math.sqrt(1-t**2.3);ext(rect(x,z,a*2,25*(1-.4*t)),13+249*(i+1)/9,(112,156,190),(210,226,236),y0=13+249*i/9,key=z+20+i*.01,fl=2)
    if k=='taper':
        y=13
        for i,(h,f) in enumerate([(90,1),(160,.8),(214,.62),(250,.44),(268,.26)]): ext(rect(x,z,48*f,48*f),h,(214,200,174),(190,184,172),y0=y,key=z+20+i*.01);y=h
        add(z+21,'line',x-90,x+20,z-90,z+20,[(x,z,268),(x,z,330)],(200,196,186),1.6)
    if k=='twist':
        for i in range(12): ext(rect(x,z,42*(1-.1*i/12),42*(1-.1*i/12),i*.146),13+283*(i+1)/12,(116,150,176),(206,216,222),y0=13+283*i/12,key=z+20+i*.01,fl=2)
    if k=='round': ext(ngon(x,z,23,24),236,(108,146,170),(214,220,222),fl=2,key=z+20);ext(ngon(x,z,14,18),262,(130,166,186),(230,232,232),y0=236,key=z+20.1)
# --- trees, umbrellas, cars, boats
for cx,cz,s,m in J['ti']:
    for t in J['t'][s:s+m]: x=cx*256+t[0];z=-(cz*256+t[1]);add(z,'tree',x-14,x+14,z-14,z+14,x,z,t[3],t[2])
for x,z,a,k in J['pl']: add(z,'palm' if k==3 else 'shade',x-10,x+10,z-12,z+10,x,z,a)
CC=[(240,240,238),(60,64,70),(170,174,178),(196,60,50),(60,104,170),(236,190,80),(120,130,140)]
for cx,cz,s,m in J['ci']:
    for c in J['c'][s:s+m]: x=cx*256+c[0];z=-(cz*256+c[1]);add(-1e6,'car',x-5,x+5,z-5,z+5,x,z,c[2]/256*TAU,CC[rnd.randrange(7)])
BC=[(28,60,110),(196,60,50),(246,246,244),(40,120,140),(230,150,60)]
for x,z,a,k in J['boats']: add(z,'boat',x-9,x+9,z-9,z+9,x,z,math.radians(a),12 if k else 8.5,BC[rnd.randrange(5)])
for p in J['pier']: add(-5e5,'plank',p[0]-30,p[0]+30,p[1]-60,p[1]+60,rect(p[0],p[1],p[2]+1,p[3],p[4]))
for p in J['pont']: add(-5e5,'plank',p[0]-p[2]/2-9,p[0]+p[2]/2+9,p[1]-p[3]/2-9,p[1]+p[3]/2+9,rect(p[0],p[1],max(p[2],2.6),max(p[3],2.6)))
YC=[(196,64,44),(52,98,160),(226,148,44),(70,140,96),(220,220,216),(150,52,60),(56,150,164),(236,190,70),(118,124,134)]
for x,z,l,c in J['yard']: ext(rect(x,z,2.5,12.2),(l+1)*2.6,YC[c],[v*.9+24 for v in YC[c]],y0=l*2.6,fl=0,key=z+l*.05)
for x,z,s_ in J['crane']:
    for e in(-9,9):
        add(z+20,'line',x-60,x+60,z-60,z+40,[(x-s_*14,z+e,0),(x-s_*14,z+e,44)],(226,96,50),2.2);add(z+20,'line',x-60,x+60,z-60,z+40,[(x+s_*14,z+e,0),(x+s_*14,z+e,44)],(206,80,40),2.2)
    add(z+21,'line',x-80,x+80,z-60,z+40,[(x-s_*20,z,44),(x+s_*52,z,44)],(236,110,60),4);add(z+21,'line',x-80,x+80,z-80,z+40,[(x-s_*18,z,44),(x-s_*4,z,66),(x+s_*46,z,44)],(200,80,40),1.2)
def hull(x,z,L,B,a=0): return [(x+u*math.cos(a)-v*math.sin(a),z+u*math.sin(a)+v*math.cos(a)) for u,v in((0,-L/2),(B*.36,-L*.40),(B/2,-L*.28),(B/2,L*.47),(B*.4,L/2),(-B*.4,L/2),(-B/2,L*.47),(-B/2,-L*.28),(-B*.36,-L*.40))]
for s in J['ships']:
    x,z,a,L,B=s['x'],s['z'],math.radians(s['a']),s['L'],s['B'];c=[v*.75+40 for v in s['c']];big=s['k']!='cruise';p=lambda u,v:(x+u*math.cos(a)-v*math.sin(a),z+u*math.sin(a)+v*math.cos(a))
    ext(hull(x,z,L,B,a),14,c,(176,96,72) if big else (244,244,240),fl=0,key=z-L)
    if s['k']=='cont':
        for i in range(-int(L*.30/14),int(L*.36/14)):
            for j in range(-3,4):
                l=rnd.randint(1,4);q=p(j*B/8,i*14);ext(rect(*q,B/8.4,12.4,a),14+l*2.6,YC[rnd.randrange(9)],[v*.9+24 for v in YC[rnd.randrange(9)]],y0=14,fl=0,key=z+i*14+l*.01)
        ext(rect(*p(0,L*.42),B*.8,16,a),40,(244,244,240),(226,226,222),y0=14,key=z+L*.42)
    elif big: ext(rect(*p(0,L*.36),B*.8,12,a),24,(244,244,240),(226,226,222),y0=8)
    else:
        for i,(w,l) in enumerate([(.92,.80),(.84,.70),(.74,.6),(.6,.44)]): ext(rect(*p(0,4),B*w,L*l,a),24+i*8,(236,242,246),(250,250,248) if i<3 else (110,186,206),y0=14+i*8,key=z+i)
# --- sights
def cyl(x,z,r,h,wc,rc,y0=0,k=1,key=None,fl=0): ext(ngon(x,z,r,22,k),h,wc,rc,y0=y0,fl=fl,key=key)
def ln(P,c,w,key): xs=[p[0] for p in P];zs=[p[1] for p in P];add(key,'line',min(xs)-90,max(xs)+20,min(zs)-100,max(zs)+20,P,c,w)
def dm(x,z,r,y,c,key=None): add(key or z+r*.5,'dome',x-r-40,x+r+40,z-r-60,z+r+30,x,z,r,y,c)
def cone(x,z,r,y0,y1,c,n=16,key=None): add(key or z+.2,'cone',x-r-60,x+r+30,z-r-70,z+r+20,x,z,r,y0,y1,c,n)
def vring(x,z,r,y,c,w,key,n=44): ln([(x+r*math.cos(i*TAU/n),z,y+r*math.sin(i*TAU/n)) for i in range(n+1)],c,w,key)
W=(246,246,242)
for s in J['sight']:
    x,z,k=s['x'],s['z'],s['k'];q=z+30
    if k=='wheel':
        for e in(-1,1): ln([(x+e*16,z,0),(x,z,40)],(230,232,236),2,q)
        vring(x,z,35,40,(236,240,244),2.6,q+1)
        for i in range(12): a=i*TAU/12;ln([(x,z,40),(x+35*math.cos(a),z,40+35*math.sin(a))],(214,220,228),.7,q+.5);dm(x+35*math.cos(a),z,2.4,40+35*math.sin(a)-2,[(230,80,70),(70,140,210),(240,190,60)][i%3],q+2)
    elif k=='tv': cyl(x,z,24,7,(214,206,192),(236,230,216));cyl(x,z,5,150,(222,222,220),W,7,key=q);cyl(x,z,15,122,(96,140,170),(236,236,232),110,key=q+.1);ln([(x,z,150),(x,z,215)],(224,80,60),1.8,q+.2)
    elif k=='stadium': add(z+20,'stad',x-110,x+130,z-100,z+100,x,z)
    elif k=='opera':
        ext(rect(x,z,96,64),7,(224,216,200),(240,234,222))
        for i in range(4): cone(x-30+i*20,z+4,15,7,44-i*5,(250,250,248),3,q+i)
    elif k=='statue': cyl(x,z,15,8,(206,200,188),(226,220,208));cyl(x,z,5,18,(196,190,178),W,8,key=q);ln([(x,z,18),(x,z,46)],(92,168,156),4,q+1);ln([(x,z,40),(x+7,z,54)],(92,168,156),2,q+1);dm(x+7,z,2,53,(250,210,90),q+2)
    elif k=='dome': cyl(x,z,36,6,(228,226,214),W);dm(x,z,33,6,(150,212,196),q)
    elif k=='church': ext(rect(x,z,22,46),20,(232,218,192),(176,92,74),ridge=[(x,z-23),(x,z+23)],rh=9);ext(rect(x,z+22,11,11),40,(238,226,204),(200,110,90),key=q);cone(x,z+22,7,40,58,(96,130,140),4,q+1)
    elif k=='clock': ext(rect(x,z,13,13),52,(206,150,116),(230,214,190),key=q);cone(x,z,9,52,68,(70,120,110),4,q+1);dm(x,z+6.5,3.4,42,W,q+2)
    elif k=='tower': cyl(x,z,5,40,(226,226,222),W,key=q);cyl(x,z,10,50,(90,136,166),W,40,key=q+1)
    elif k=='terminal': ext(rect(x,z,1060,42),16,(120,168,196),(236,238,238),fl=2)
    elif k=='hangar': ext(rect(x,z,86,60),22,(196,200,204),(150,164,176),ridge=[(x,z-30),(x,z+30)],rh=8)
    elif k=='arch':
        for e in(-11,11): ext(rect(x+e,z,10,14),24,(236,226,204),W,key=q)
        ext(rect(x,z,34,14),34,(236,226,204),(246,240,226),y0=24,key=q+1)
    elif k=='market':
        for i in range(14): cone(x-50+(i%7)*17,z-6-(i//7)*16-30,6,2,7,[(230,90,70),(70,150,170),(240,190,70),(110,170,90)][i%4],4)
    elif k=='fair':
        for i in range(12): cone(x-120+(i%6)*44,z-12+(i//6)*26,9,4,13,[(230,80,90),(250,200,70),(90,160,210)][i%3],8)
        ln([(x-90+i*5,z+6*math.sin(i*.5),10+9*math.sin(i*.55)+i*.12) for i in range(38)],(220,60,110),1.8,q)
        cyl(x+120,z,5,56,(240,240,240),(230,80,70),key=q)
    elif k=='mill':
        cyl(x,z,7,16,(238,230,212),W);cone(x,z,8,16,24,(150,90,60),12,q)
        for i in range(4): a=.5+i*TAU/4;ln([(x,z+7,17),(x+14*math.cos(a),z+7,17+14*math.sin(a))],(120,84,60),1.8,q+1)
    elif k=='pagoda':
        for i in range(4): r=11-i*1.8;ext(rect(x,z,r*1.3,r*1.3),6+i*7,(238,220,196),W,y0=i*7,key=q+i);cone(x,z,r*1.25,5+i*7,9+i*7,(190,50,44),4,q+i+.5)
    elif k=='sub': add(z,'hull3',x-50,x+50,z-50,z+50,hull(x,z,74,9,1.571),3,(56,66,76),(76,88,98));ext(rect(x-4,z,10,4),9,(50,60,70),(80,92,102),y0=3)
    elif k=='wreck': add(z,'hull3',x-60,x+60,z-60,z+60,hull(x,z,84,14,.9),5,(120,74,50),(150,100,70));ln([(x,z,5),(x+8,z,26)],(110,76,56),1.6,q)
    elif k=='fountain': cyl(x,z,12,1.4,(226,220,206),(120,200,222));dm(x,z,3,1,(236,250,255),q)
    elif k=='fort':
        for e,f,w,d in((0,-26,60,6),(-27,0,6,52),(27,0,6,52),(0,26,60,6)): ext(rect(x+e,z+f,w,d),10,(204,186,150),(224,208,174))
        for e in(-28,28):
            for f in(-28,28): cyl(x+e,z+f,6,16,(196,178,142),(226,210,178))
    elif k=='twins':
        for e in(-34,34): ext(rect(x,z+e,36,36),180,(110,152,184),(140,190,130),fl=2,key=z+e+20)
        ext(rect(x,z,16,40),128,(150,190,214),(150,196,140),y0=118,key=z+30)
    elif k=='ring': ext(rect(x,z,124,16),8,(228,224,214),W);vring(x,z+2,52,60,(236,240,242),9,q);vring(x,z+2,48,60,(150,196,220),3,q+1)
    elif k=='sphere': cyl(x,z,40,8,(200,204,210),(224,226,228));dm(x,z,44,4,(74,104,190),q);add(q+1,'dots',x-60,x+60,z-90,z+40,x,z,44)
    elif k=='pyramid': cone(x,z,54,2,62,(160,206,226),4,q)
    elif k=='trees':
        for i,(e,f) in enumerate(((0,0),(-22,8),(22,6),(-10,-20),(14,-20),(-26,-12),(28,-12))): h=24+(i*7)%16;ln([(x+e,z+f,0),(x+e,z+f,h)],(150,90,150),2.2,z+f+20);cyl(x+e,z+f,8,h+2,(126,178,110),(150,206,126),h,key=z+f+20.5)
    elif k=='aero': ext(rect(x,z,104,54),16,(190,206,216),(150,176,194),ridge=[(x-52,z),(x+52,z)],rh=9);add(q+40,'plane',x-40,x+40,z,z+90,x+20,z+52,.6,30)
    elif k=='amph':
        for i in range(5): ext([(x+r*math.cos(a),z+r*math.sin(a)) for r,a in[(38-i*5,.3+j*2.54/14) for j in range(15)]+[(33-i*5,2.84-j*2.54/14) for j in range(15)]],10-i*2,(214,204,182),(236,228,208),key=z+i*.1,fl=0)
        cyl(x,z-2,10,1.5,(200,180,150),(222,200,164))
    elif k=='castle':
        ext(rect(x,z,44,30),13,(222,192,136),(236,210,158),key=z)
        for i,(e,f,h) in enumerate(((-22,-14,24),(22,-14,24),(0,0,38),(-22,14,22),(22,14,22))): cyl(x+e,z+f,6,h,(222,190,132),(236,210,158),key=z+f+16);cone(x+e,z+f,7.5,h,h+12,(206,168,110),12,z+f+16.5)
    elif k=='observ': ext(rect(x,z,50,16),8,(238,238,234),W);cyl(x,z,12,12,W,W,8,key=q);dm(x,z,12,12,(236,240,244),q+1)
    elif k=='aqua':
        for e,f,w,d in((-36,8,34,22),(8,12,40,18),(40,-6,24,24)): add(-4e5,'flat',x+e-30,x+e+30,z+f-20,z+f+20,rect(x+e,z+f,w,d),(110,206,226))
        for i,c in enumerate(((236,90,80),(250,200,70),(80,170,220),(120,200,110))): ln([(x-14+i*9+5*math.sin(t*.9+i),z-20+t*3.2,24-t*2.4) for t in range(10)],c,2.6,z+20+i)
        ext(rect(x,z-22,40,7),23,(236,236,232),(220,120,90),y0=18,key=z-10)
    elif k=='letters':
        for i in range(9): ext(rect(x-104+i*26,z,17,5),20,(226,70,60),(250,120,104),y0=2,key=z)
    elif k=='gate':
        for e in(-74,74): cyl(x+e,z,9,5,(210,206,196),W);ln([(x+e,z,5),(x+e*.93,z,70)],W,5,q)
        ln([(x+74*math.cos(a),z,62+30*math.sin(a)) for a in np.linspace(0,math.pi,22)],(250,250,248),4,q+1)
    elif k=='bunga':
        add(-5e5,'plank',x-140,x+140,z-20,z+20,rect(x,z,250,4));add(-5e5,'plank',x-20,x+20,1200,z+10,rect(x,1274,4,112))
        for i in range(12): e=-116+(i//2)*46;f=-13 if i%2 else 13;ext(rect(x+e,z+f,11,11),6,(222,196,150),(180,140,90),y0=1.5);cone(x+e,z+f,10,6,13,(186,146,92),4)
    elif k=='rock':
        for e,r,h in((-43,20,34),(43,22,40)): ext(ngon(x+e,z,r,9,.8,.3),h,(164,146,118),(190,174,144),fl=0,key=z)
        ext(rect(x,z,96,20,.02),50,(170,152,124),(196,180,150),y0=32,key=z+2,fl=0)
    elif k=='rig':
        for e in(-24,24):
            for f in(-24,24): ln([(x+e,z+f,0),(x+e,z+f,22)],(230,170,50),4,z+f)
        ext(rect(x,z,64,64),28,(226,160,50),(206,198,180),y0=20,key=z+30,fl=0);ext(rect(x-14,z+14,22,20),42,W,(226,226,222),y0=28,key=z+31);[ln([(x+14+e,z-10,28),(x+14,z-10,78)],(210,70,50),1.4,z+31) for e in(-8,8)];ln([(x-30,z+30,28),(x-52,z+44,44)],(220,110,50),1.6,z+33)
    elif k=='whale': ln([(x,z,0),(x,z,12)],(70,98,120),4,z+2);[ln([(x,z,12),(x+e*8,z,17),(x+e*13,z,14)],(70,98,120),3.4,z+2) for e in(-1,1)]
    elif k=='tall':
        add(z,'hull3',x-50,x+50,z-50,z+50,hull(x,z,66,11,1.571),6,(110,70,46),(196,156,110))
        for e,h in((-18,40),(0,48),(18,38)):
            ln([(x+e,z,6),(x+e,z,h)],(96,66,46),1.2,z+3)
            for y in(12,24): add(z+4,'sailq',x-60,x+60,z-60,z+20,x+e,z,y,y+10,(h-y)*.26)
def light(x,z,h): cyl(x,z,9,4,(206,200,188),W);[cyl(x,z,4.2-i*.4,4+(i+1)*h/5,(226,70,56) if i%2 else W,W,4+i*h/5,key=z+10+i) for i in range(5)];dm(x,z,3.4,4+h,(255,226,120),z+20)
light(1352,1080,30);light(-1170,-2570,34)
TB=[(-2700,-1900),(-2350,-2080),(-2000,-1900),(-1700,-2120),(-3050,-2100),(-3300,-1850)]

for q in J['rb']: add(q['z']-q['L']*.2,'hump',q['x']-40,q['x']+60,q['z']-q['L']-30,q['z']+q['L']+40,q)
for i in range(13):
    for j in range(12):
        if (i+j)%2: add(-6e5,'flat',CN['sq'][0]+i*12,CN['sq'][0]+12+i*12,49+j*11.6,61+j*11.6,rect(CN['sq'][0]+6+i*12,54.8+j*11.6,12,11.6),(222,206,172))
cyl(1186,122,15,1.2,(236,230,218),(120,200,222));dm(1186,122,4,1,(236,250,255),160)
for s_ in(-1,1):
    for k in range(5): add(-4e5,'flat',1100,1290,40,200,rect(1190+s_*60,65+k*27,6,15),(120,176,96));add(z:=60+k*8,'shade',1100,1290,30,120,1190+s_*(32+k*7),57+(k%2)*6,1)
for z in(3.6,46.4): ext(rect(2050,z,5,5),26,(224,214,196),(240,236,226),key=z);cone(2050,z,3.4,26,33,(80,150,156),4,z+.5)
ln([(2050,3.6,22),(2050,46.4,22)],(24,64,100),4,48)
