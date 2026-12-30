# The chart of the island for the map screen: m/wtn_map.webp, x -4800..4900, z -3500..3300
exec(open('make.py').read().split("if 'data' in what:")[0].replace("what=sys.argv[1:] or ['data','sea','map']",""))
import cv2
from scipy.ndimage import distance_transform_edt as edt
X0,Z0,K=-4800,-3500,.30;W,H=int(9700*K),int(6800*K);SS=2
def lay(g,grow=0):
    m=np.zeros((H*SS,W*SS),np.uint8)
    for p in polys(g):
        f=lambda c:np.round((np.array(c.coords)[:,:2]-[X0,Z0])*K*SS*16).astype(np.int32)
        cv2.fillPoly(m,[f(p.exterior)]+[f(i) for i in p.interiors],255,cv2.LINE_AA,4)
    return cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
L=lay(land);d=edt(L[...,0]<.5)/K
t=lambda a,b:np.clip((d-a)/(b-a),0,1)[...,None]
C=lambda *c:np.array(c,np.float32)
im=C(126,196,206)*(1-t(0,70))+C(86,166,188)*t(0,70);im=im*(1-t(70,340))+C(44,118,150)*t(70,340);im=im*(1-t(340,1500))+C(26,84,118)*t(340,1500)
def put(g,c,a=1.):
    global im
    m=lay(g)*a;im=im*(1-m)+C(*c)*m
port=unary_union([box(1500,585,2100,1200),box(480,1030,1500,1150),box(1600,200,2100,600)]).intersection(main)
beach=unary_union([main.difference(main.buffer(-46)).intersection(beach_zone),islets['cay'],islets['les'].difference(islets['les'].buffer(-20))])
west=unary_union([main.intersection(box(-4000,-3000,440,3000)),islets['les']])
put(land,(232,226,212));put(west,(196,214,164));put(port,(214,212,208));put(beach,(244,228,180));put(unary_union(PARK),(150,192,122));put(islets['les'].buffer(-20),(120,170,104));put(islets['mayak'],(178,170,158))
put(unary_union([pond]),(96,172,192));put(unary_union(POOL),(110,190,210))
put(unary_union([p.buffer(3) for p in PATH]),(236,226,200));put(rw.buffer(1),(250,248,242));put(rs,(255,255,255))
put(islets['air'],(196,212,166))
for n,g,c in AIRP: put(g,{'concrete':(222,220,214),'rwy':(120,126,132),'taxi':(150,156,160),'aroad':(255,255,255),'marks':(250,250,250)}.get(n,(230,200,90)))
put(LineString([(1280,-1040),(1280,-2042)]).buffer(11),(150,156,160));put(LineString([(1280,-1040),(1280,-2042)]).buffer(8),(255,255,255));put(box(1400,-2125,2460,-2080),(112,140,168));put(LMP,(236,228,206))
T=[Point(t[0],t[1]).buffer(5) for t in TREES[::2]];put(unary_union(T),(112,164,96),.8)
lo=[];hi=[];to=[]
for b in B: (to if b['h']>90 else hi if b['h']>28 else lo).append(Polygon(b['P']).buffer(0))
import shapely.affinity as A
put(A.translate(unary_union(hi+to),7,7),(120,116,120),.35)
put(unary_union(lo),(214,146,112));put(unary_union(hi),(186,178,172));put(unary_union(to),(112,140,168))
for h in HERO:
    x,z=(h['x'],h['z']) if isinstance(h,dict) else h[:2];put(Point(x,z).buffer(32),(70,104,140))
rot=lambda x,z,w,l,a:A.translate(A.rotate(box(-w/2,-l/2,w/2,l/2),a,origin=(0,0)),x,z)
put(unary_union([rot(p[0],p[1],p[2]+2,p[3],-math.degrees(p[4]) if len(p)>4 else 0) for p in PIER]+[box(p[0]-p[2]/2-1,p[1]-p[3]/2,p[0]+p[2]/2+1,p[1]+p[3]/2) for p in PONT]),(236,214,176))
for s in SHIPS: put(rot(s['x'],s['z'],s['B'],s['L'],s['a']),tuple(int(60+c*.7) for c in s['c']))
yy,xx=np.mgrid[0:H,0:W];e=np.clip(np.minimum(np.minimum(xx,W-1-xx),np.minimum(yy,H-1-yy))/170,0,1)[...,None];e=e*e*(3-2*e);im=im*e+C(26,84,118)*(1-e)
cv2.imwrite('../g/m/wtn_map.webp',np.clip(im[...,::-1],0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88]);cv2.imwrite('../mapv.jpg',cv2.resize(np.clip(im[...,::-1],0,255).astype(np.uint8),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
print(im.shape,os.path.getsize('../g/m/wtn_map.webp'),'башни',[(round(h['x']),round(h['z'])) if isinstance(h,dict) else h[:2] for h in HERO])
