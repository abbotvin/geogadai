# A brook in the park: mask of the water, trees, chart. Always starts from base/.
import json,math,numpy as np,cv2,shapely
from shapely.geometry import Polygon,LineString,Point,box
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';B=S+'base/';J=json.load(open(B+'wtn.json'));L=json.load(open(B+'plan.json'))
river=shapely.from_wkt(L['river']);pond=Polygon(L['pond']);path=[LineString(p) for p in L['path']]
def smooth(P,n=3):
    for _ in range(n):
        q=[P[0]]
        for a,b in zip(P,P[1:]): q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        P=q+[P[-1]]
    return P
A=LineString(smooth([(-118,858),(-112,800),(-86,745),(-124,690),(-112,640),(-132,590),(-92,545),(-108,498),(-60,468),(-36,432)]))
C=LineString(smooth([(28,132),(18,92),(66,58),(34,14),(-28,2),(-52,-40),(-104,-52)]))
hw=lambda t: 8.6+.9*math.sin(t*.07)+.5*math.sin(t*.19+1)
def body(l): return shapely.union_all([l.interpolate(t).buffer(hw(t)) for t in np.arange(0,l.length,1.5)])
pool=Polygon(smooth([(-96,-78),(-70,-52),(-88,-26),(-128,-24),(-150,-50),(-132,-80),(-96,-78)],2)).buffer(0)
isle=Point(40,300).buffer(17,quad_segs=12)
brook=shapely.union_all([body(A),body(C),pool]);water=shapely.union_all([brook,pond.buffer(-3)]).buffer(2).buffer(-2);water=water.difference(isle).simplify(.15)
# what is in the way
lots=[l for l in J['lot'] if water.buffer(5).intersects(box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2))]
print('len',round(A.length),round(C.length),'lots',lots,'sights',[(s['k'],round(Point(s['x'],s['z']).distance(water))) for s in J['sight'] if Point(s['x'],s['z']).distance(water)<90])
J['lot']=[l for l in J['lot'] if l not in lots]
WB=water.buffer(3);shapely.prepare(WB);R=J['H']['raw'];off=np.concatenate([[0],np.cumsum(R['n'])])
for cx,cz,s,n in J['H']['cells']:
    for i in range(s,s+n):
        P=[(R['X'][2*k]/10+cx*256,-(R['X'][2*k+1]/10+cz*256)) for k in range(off[i],off[i+1])]
        if WB.intersects(Polygon(P).buffer(0)): print('HOUSE in the way',P[0])
for w,c,P in J['ln']:
    if LineString(P).buffer(w/2).intersects(water): print('ROAD',P[0],P[-1])
# trees off the water, a row of them along it
W2=water.buffer(3);shapely.prepare(W2);cells={};cut=0
for cx,cz,q,n in J['ti']:
    for t in J['t'][q:q+n]:
        X=cx*256+t[0];Z=-(cz*256+t[1])
        if W2.contains(Point(X,Z)): cut+=1
        else: cells.setdefault((cx,cz),[]).append(t)
import random;r=random.Random(12);busy=shapely.union_all([box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2).buffer(5) for l in J['lot']]+[p.buffer(5) for p in path]+[river.buffer(6),Point(52,690).buffer(100),Point(205,560).buffer(34),Point(-250,740).buffer(20)]);add=0
for l in(A,C):
    for t in np.arange(24,l.length-8,11):
        for s in(-1,1):
            if r.random()<.45: continue
            a=l.interpolate(t);b=l.interpolate(t+1);d=r.uniform(12,19)*s;X=a.x-(b.y-a.y)*d;Z=a.y+(b.x-a.x)*d;p=Point(X,Z)
            if busy.contains(p) or water.distance(p)<4: continue
            c=(math.floor(X/256),math.floor(-Z/256));cells.setdefault(c,[]).append([round(X-c[0]*256,1),round(-Z-c[1]*256,1),r.choice([0,3,0,1]),round(r.uniform(6,11),1),r.randrange(64)]);add+=1
for dx,dz,h,k in [(-11,6,9,0),(-10,-8,8,3),(10,8,8.5,0),(12,-5,9.5,1),(1,13,7,3),(3,-13,8,0)]:
    X=40+dx;Z=300+dz;c=(math.floor(X/256),math.floor(-Z/256));cells.setdefault(c,[]).append([round(X-c[0]*256,1),round(-Z-c[1]*256,1),k,h,7+int(h*3)%50])
ti=[];tt=[]
for c in sorted(cells): ti.append([c[0],c[1],len(tt),len(cells[c])]);tt+=cells[c]
J['ti']=ti;J['t']=tt;J['pl']=[p for p in J['pl'] if not W2.contains(Point(p[0],p[1]))];print('trees -',cut,'+',add)
E=[]
for q in J['edge']:
    run=[]
    for p in q:
        if W2.contains(Point(p[0],p[1])):
            if len(run)>1: E.append(run)
            run=[]
        else: run.append(p)
    if len(run)>1: E.append(run)
print('edges',len(J['edge']),len(E));J['edge']=E
# footbridges where the paths cross, and the low bridge at the mouth
br=[]
def bridge(l,t,why): a=l.interpolate(t);b=l.interpolate(t+1);br.append([round(a.x,1),round(a.y,1),round(math.atan2(b.y-a.y,b.x-a.x),3),round(hw(t),1),why])
for l in(A,C):
    for p in path+[LineString(pond.buffer(3).exterior.coords)]:
        X=l.intersection(p)
        for g in getattr(X,'geoms',[X]):
            if not g.is_empty:
                t=l.project(Point(g.centroid))
                if all(math.hypot(q[0]-g.centroid.x,q[1]-g.centroid.y)>25 for q in br): bridge(l,t,0)
t0=next(t for t in np.arange(0,120,1.) if river.distance(A.interpolate(t))>9);bridge(A,t0,1);print('bridges',br)
J['brook']=dict(c=[[[round(l.interpolate(t).x,1),round(l.interpolate(t).y,1)] for t in np.arange(0,l.length,8)] for l in(A,C)],b=br,m=[br[-1][0],br[-1][1]],p=[-110,-50])
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
# mask of the water: metres from the bank, 9 at the edge
N=2048;SH=12288;im=np.array(Image.open(B+'wtn_sea.webp').convert('RGB'));v=im[...,0].astype(np.float64)*256+im[...,1];D=(v/65535)**2*1600
px=lambda x:(x+SH/2)/SH*N-.5
i0,i1,j0,j1=int(px(-220)),int(px(230)),int(px(-140)),int(px(900));xx,zz=np.meshgrid((np.arange(i0,i1)+.5)/N*SH-SH/2,(np.arange(j0,j1)+.5)/N*SH-SH/2)
all_=water.union(river);P=shapely.points(xx,zz);sd=np.where(shapely.contains(all_,P),1,-1)*shapely.distance(P,all_.boundary);sub=D[j0:j1,i0:i1]
old=sub.copy();near=shapely.distance(P,water)<14;sub=np.where(near,np.maximum(sub,np.clip(9+sd,0,1600)),sub);D[j0:j1,i0:i1]=sub
v=np.round(np.sqrt(D/1600)*65535).astype(np.uint16);out=np.dstack([v>>8,v&255,im[...,2]]).astype(np.uint8);keep=(D==(lambda a:a)(D));m=np.zeros((N,N),bool);m[j0:j1,i0:i1]=near;im2=im.copy();im2[m]=out[m];Image.fromarray(im2).save(S+'g/m/wtn_sea.webp',lossless=True,quality=90,method=5)
print('width left in the middle, least:',round(min(float(D[int(round(px(q[1]))),int(round(px(q[0])))]) for l in J['brook']['c'] for q in l)-9,1))
for f,k,q in(('wtn_map',.3,90),('wtn_mapl',.15,88)):
    a=np.array(Image.open(B+f+'.webp').convert('RGB'));T=lambda c:np.round(((np.array(c)+[4800,3500])*k)*16).astype(np.int32)
    for g in getattr(water,'geoms',[water]):
        cv2.fillPoly(a,[T(g.exterior.coords)]+[T(h.coords) for h in g.interiors],(98,182,204),cv2.LINE_AA,4)
    for b in br: d=np.array([-math.sin(b[2]),math.cos(b[2])])*11;cv2.line(a,tuple(int(z) for z in T(np.array(b[:2])-d)),tuple(int(z) for z in T(np.array(b[:2])+d)),(176,120,76),max(1,int(4*k)),cv2.LINE_AA,4)
    Image.fromarray(a).save(S+'g/m/'+f+'.webp','WEBP',quality=q,method=5)
