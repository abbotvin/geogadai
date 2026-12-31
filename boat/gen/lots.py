exec(open('/tmp/claude-0/s/474825245842/scratchpad/occ.py').read())
import random;R0=random.Random(31)
# landmarks on land: name x z radius(half sizes)
for a in [(x,585,20,15) for x in range(516,1452,20)]+[(x,-1088,18,20) for x in(470,492,514,672,694,716,738,905,927,949,1060,1082)]+[(467,695,64,100),(1175,-1092,84,52),(466,905,50,104),(594,-1090,96,46),(822,-1090,102,46),(1280,-1100,40,120)]: cv2.rectangle(free,px(a[0]-a[2]/2,a[1]-a[3]/2),px(a[0]+a[2]/2,a[1]+a[3]/2),0,-1)
cv2.rectangle(free,px(-292,1100),px(210,1160),0,-1);cv2.rectangle(free,px(1105,205),px(1275,375),0,-1);free[(green&(np.arange(W)[None]/K+X0>560))]=0
SI=dict(twins=(1532,420,34,62),ring=(1395,-1111,64,13),sphere=(1912,-800,46,46),pyramid=(1190,290,0,0),trees=(262,735,42,40),aero=(715,-2215,56,38),amph=(120,-330,46,40),castle=(2940,2150,45,34),observ=(-3285,1640,34,30),aqua=(-430,1092,62,26),letters=(-235,-1168,130,8))
ok=cv2.erode(free,np.ones((3,3),np.uint8))
def area(x,z,w,d): a,b=px(x-w,z-d);c,e=px(x+w,z+d);return a,b,c,e
for k,(x,z,w,d) in SI.items():
    a,b,c,e=area(x,z,w+1,d+1);f=free[b:e,a:c].mean();n=sum(abs(t[0]-x)<w and abs(t[1]-z)<d for t in trees);print(k,'free %.2f'%f,'trees',n);cv2.rectangle(free,(a-3,b-3),(c+3,e+3),0,-1)
Lot=[]
def fit(zone,sizes,m,n,hf,styles,gap=0):
    x0,x1,z0,z1=zone;c=0
    for t in range(n*60):
        if c>=n: break
        w,d=R0.choice(sizes);x=R0.uniform(x0+w/2,x1-w/2);z=R0.uniform(z0+d/2,z1-d/2);x=round(x);z=round(z)
        a,b,p,q=area(x,z,w/2+m,d/2+m)
        if free[b:q,a:p].min()==0: continue
        a,b,p,q=area(x,z,w/2+gap,d/2+gap);free[max(0,b):q,max(0,a):p]=0
        Lot.append([x,z,w,d,round(hf(x,z)),R0.choice(styles),R0.randrange(100)]);c+=1
    return c
core=lambda x,z:R0.uniform(.55,1.25)*(60+190*math.exp(-(((x-1090)/400)**2+((z-120)/400)**2)))
print('harbour',fit((1478,1592,212,340),[(34,34),(30,40),(40,30)],4,3,lambda x,z:R0.uniform(110,190),[0,2,3,6]),fit((1478,1592,495,560),[(34,30)],4,1,lambda x,z:120,[2]))
print('core',fit((560,1460,-340,560),[(34,34),(30,36),(28,28),(38,30),(24,34)],4.5,70,core,[0,0,1,2,3,3,4,6],2))
print('core small',fit((560,1460,-340,560),[(18,22),(22,18),(16,16)],3.5,45,lambda x,z:R0.uniform(16,48),[0,5,5],1))
print('east',fit((1995,2052,-690,195),[(24,46),(22,36),(26,40)],4,14,lambda x,z:R0.uniform(48,130),[0,3,5,2,6],5))
print('ne',fit((1800,2000,-1000,-700),[(28,36),(36,28)],5,5,lambda x,z:R0.uniform(50,110),[0,3,5],5))
print('north quay',fit((445,1500,-1132,-1078),[(26,16),(34,18),(22,16)],4,12,lambda x,z:R0.uniform(9,24),[7,5],8))
print('west',fit((-552,-305,-890,900),[(20,46),(24,30),(46,18),(30,22)],6,44,lambda x,z:R0.uniform(14,34),[5,5,0,3],8))
print('park edge',fit((-292,-150,-1030,900),[(26,44),(22,34),(34,24)],6,14,lambda x,z:R0.uniform(24,58),[0,5,3,2],14))
print('park east',fit((265,425,-1030,700),[(26,30),(22,34)],6,14,lambda x,z:R0.uniform(24,66),[0,5,3,6],10))
print('north beach',fit((-1500,400,-1190,-1085),[(44,20),(34,20),(54,18)],7,16,lambda x,z:R0.uniform(24,62),[5,5,3,0],16))
print('south beach',fit((-1400,420,1052,1150),[(44,20),(34,18),(54,18)],6,16,lambda x,z:R0.uniform(20,52),[5,5,3],16))
print(len(Lot))
SEA=dict(gate=(1480,1500),bunga=(-180,1330),rock=(-2760,-700),rig=(3050,650),whale=(380,1330),tall=(560,1210))
NEW=[dict(k=k,x=v[0],z=v[1]) for k,v in list(SI.items())+list(SEA.items())]
ks={n['k'] for n in NEW};J['sight']=[s for s in J['sight'] if s['k'] not in ks]+NEW;J['lot']=Lot
box=[(x,z,w/2+4,d/2+4) for x,z,w,d,*_ in Lot]+[(x,z,max(w,42),max(d,42)) if k=='pyramid' else (x,z,w,d) for k,(x,z,w,d) in SI.items()]
ti=[];tt=[];cut=0
for (cx,cz,q,n) in J['ti']:
    a=len(tt)
    for k in range(q,q+n):
        t=J['t'][k];X=cx*256+t[0];Z=-(cz*256+t[1])
        if any(abs(X-x)<w and abs(Z-z)<d for x,z,w,d in box): cut+=1
        else: tt.append(t)
    if len(tt)>a: ti.append([cx,cz,a,len(tt)-a])
J['ti']=ti;J['t']=tt;pl=[p for p in J['pl'] if not any(abs(p[0]-x)<w and abs(p[1]-z)<d for x,z,w,d in box)];print('trees cut',cut,len(J['pl'])-len(pl));J['pl']=pl
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
# the same on the chart
from PIL import Image
for f,k,q in(('wtn_map',.3,90),('wtn_mapl',.15,88)):
    m=np.array(Image.open(S+('pub/m/wtn_map.webp' if k==.3 else 'map0l.webp')).convert('RGB'));c=lambda x,z:(int(round((x+4800)*k)),int(round((z+3500)*k)))
    R=lambda x,z,w,d,col: cv2.rectangle(m,c(x-w/2,z-d/2),c(x+w/2,z+d/2),col,-1)
    for i,(x,z,w,d,h,st,n) in enumerate(Lot): R(x,z,w,d,(112,140,170) if st in(0,1,3,4,6) and h>50 else (216,150,114) if n%3==0 else (186,180,172))
    for n,(x,z,w,d,col) in dict(t1=(1532,386,36,36,(70,110,150)),t2=(1532,454,36,36,(70,110,150)),r=(1395,-1111,122,12,(240,240,240)),a=(715,-2215,110,70,(222,220,212)),c=(2940,2150,56,40,(206,176,120)),o=(-3285,1640,54,16,(232,232,230)),aq=(-430,1092,122,48,(120,196,214)),l=(-235,-1168,250,10,(230,90,70)),b1=(-180,1330,250,30,(176,140,100)),b2=(-180,1274,6,118,(176,140,100)),p=(1190,290,84,84,(222,220,212)),p2=(1190,290,50,50,(130,176,196)),rg=(3050,650,64,64,(200,160,70)),sh=(560,1210,66,12,(120,80,54)),r1=(-2803,-700,40,34,(150,136,112)),r2=(-2717,-700,46,38,(150,136,112)),r3=(-2760,-700,70,16,(130,142,96))).items(): R(x,z,w,d,col)
    for x,z,r,col in((1912,-800,44,(60,120,190)),(262,735,38,(110,170,100)),(120,-330,40,(222,212,190)),(1406,1500,13,(236,236,236)),(1554,1500,13,(236,236,236)),(380,1330,8,(90,110,120))): cv2.circle(m,c(x,z),max(2,int(r*k)),col,-1,cv2.LINE_AA)
    Image.fromarray(m).save(S+'g/m/'+f+'.webp','WEBP',quality=q,method=5)
v=np.zeros((H,W,3),np.uint8);v[...]=(120,80,20);v[land]=(150,190,150);v[beige]=(200,215,220);v[sand]=(150,220,240);v[occ>0]=(60,60,60)
for x,z,w,d,h,s,c in Lot: a,b,p,q=area(x,z,w/2,d/2);cv2.rectangle(v,(a,b),(p,q),(40,60,240),-1)
for k,(x,z,w,d) in SI.items(): a,b,p,q=area(x,z,w,d);cv2.rectangle(v,(a,b),(p,q),(240,60,200),2)
cv2.imwrite(S+'occ.png',v[px(0,-1300)[1]:px(0,1300)[1],px(-1500,0)[0]:px(2150,0)[0]])
