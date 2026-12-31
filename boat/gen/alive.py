exec(open('/tmp/claude-0/s/474825245842/scratchpad/site0.py').read())
from PIL import Image
# landings: a pontoon off the bank, a gangway to it; the boat lies outside
ST=[]
def start(k,name,x,z,dx,dz,l=36,out=13):
    # walk out of the land; a on the bank
    t=-120
    while sd(x+dx*t,z+dz*t)<9: t+=.5
    bx,bz=x+dx*t,z+dz*t;u=0
    ok=lambda u:min(sd(bx+dx*(u+o)+dz*s,bz+dz*(u+o)+dx*s) for o in(-1.5,1.5,9) for s in np.arange(-l/2,l/2+1,3))-9
    while ok(u)<(3 if l<20 else 4.5) or u<out: u+=.5
    cx,cz=bx+dx*u,bz+dz*u;g=u+9
    P=[[round(cx,1),round(cz,1),3 if dx else l,l if dx else 3],[round(bx+dx*(u-9)/2-dx*1.5,1),round(bz+dz*(u-9)/2-dz*1.5,1),round(u+9-3+3,1) if dx else 2.4,2.4 if dx else round(u+9-3+3,1)]]
    far=min(sd(cx+dx*o,cz+dz*o)-9 for o in(10,16,24));yaw=math.atan2(-dz,dx) # along the pontoon
    ST.append(dict(k=k,n=name,x=round(cx+dx*1.5,2),z=round(cz+dz*1.5,2),nx=dx,nz=dz,y=round(yaw,4),b=[round(bx-dx*6,1),round(bz-dz*6,1)],s=1 if l<20 else 0));print(k,'bank',round(bx),round(bz),'out',u,'open water',round(far),P);return P
PP=[]
for a in [('south','Южный пляж',-640,1150,0,1),('north','Северный пляж',70,-1150,0,-1),('town','Таунхаусы',-2300,100,-1,0),('air','Аэропорт',1620,-1990,0,1),('wood','Остров Лесной',-3040,1580,1,0),('sand','Песчаная коса',2940,2060,0,-1),('lake','Озеро в парке',150,235,-1,0,14,6)]: PP+=start(*a)
def erase(x,z,w,d,m=3): a=px(x-w/2-m,z-d/2-m);b=px(x+w/2+m,z+d/2+m);cv2.rectangle(free,a,b,0,-1)
for s in ST: erase(s['b'][0]-s['nx']*20,s['b'][1]-s['nz']*20,14 if s['nz'] else 44,44 if s['nz'] else 14)
def near(w,d,x,z,far=260,m=4):
    kw,kd=int((w+2*m)*K),int((d+2*m)*K);e=cv2.erode(free,np.ones((kd,kw),np.uint8));ys,xs=np.nonzero(e);q=(xs/K+X0-x)**2+(ys/K+Z0-z)**2
    if not len(q) or q.min()>far**2: print('  no place',w,d,x,z,None if not len(q) else q.min()**.5);return None
    i=q.argmin();r=(round(float(xs[i]/K+X0),1),round(float(ys[i]/K+Z0),1));erase(*r,w,d,1);return r
C={'mall':[],'hotel':[],'shop':[],'ad':[]};box=[]
def put(kind,w,d,x,z,*e,far=260):
    r=near(w,d,x,z,far)
    if r: C[kind].append([*r,w,d,*e]);box.append((*r,w/2+4,d/2+4));print(kind,r,'asked',x,z,'bank',round(9-float(sd(*r))),e)
put('mall',86,50,385,920,'ТЦ ГАВАНЬ',0,-1);put('mall',92,46,-1690,-1040,'ТЦ МЕРИДИАН',0,-1)
put('hotel',80,24,1880,-1990,'ОТЕЛЬ ПОЛЁТ',0,1,40);put('hotel',84,24,-820,1130,'ОТЕЛЬ ДЮНЫ',0,1,46);put('hotel',24,60,-3075,1650,'ОТЕЛЬ СОСНЫ',1,0,26);put('hotel',84,24,-330,-1110,'ОТЕЛЬ БРИЗ',0,-1,58)
for x,z,s,n in((-640,1120,1,5),(70,-1110,-1,5),(1620,-1985,1,5),(-3070,1540,1,3),(175,235,1,2),(-1240,-1130,-1,4)):
    for i in range(n): put('shop',17,16,x+(i-(n-1)/2)*20,z,s,far=150)
# boards at the water: x z width nx nz
for x,z,nx,nz in((700,1062,0,-1),(980,1062,0,-1),(1240,1062,0,-1),(-500,1140,0,1),(280,-1125,0,-1),(-900,-1190,0,-1),(1450,-1975,0,1),(330,850,0,-1),(-420,850,0,-1),(-2290,620,-1,0),(-2290,-420,-1,0)):
    r=near(12 if nz else 3,3 if nz else 12,x,z,90,1) if z!=1062 else (x,z)
    if r: C['ad'].append([*r,nx,nz]);box.append((*r,9,9));print('ad',r)
print({k:len(v) for k,v in C.items()})
J['pont']+=PP;J['start']=ST;J['liv']=C
ti=[];tt=[];cut=0
for (cx,cz,q,n) in J['ti']:
    a=len(tt)
    for k in range(q,q+n):
        t=J['t'][k];x=cx*256+t[0];z=-(cz*256+t[1])
        if any(abs(x-b[0])<b[2] and abs(z-b[1])<b[3] for b in box): cut+=1
        else: tt.append(t)
    if len(tt)>a: ti.append([cx,cz,a,len(tt)-a])
J['ti']=ti;J['t']=tt;J['pl']=[p for p in J['pl'] if not any(abs(p[0]-b[0])<b[2] and abs(p[1]-b[1])<b[3] for b in box)];print('trees cut',cut)
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
for f,k,q in(('wtn_map',.3,90),('wtn_mapl',.15,88)):
    m=np.array(Image.open(S+'base2/'+f+'.webp').convert('RGB'));c=lambda x,z:(int(round((x+4800)*k)),int(round((z+3500)*k)));Rr=lambda x,z,w,d,col:cv2.rectangle(m,c(x-w/2,z-d/2),c(x+w/2,z+d/2),col,-1)
    for x,z,w,d,*_ in C['mall']: Rr(x,z,w,d,(150,120,190))
    for x,z,w,d,*_ in C['hotel']: Rr(x,z,w,d,(90,150,190))
    for x,z,w,d,*_ in C['shop']: Rr(x,z,w,d,(214,120,90))
    for p in PP: Rr(*p[:2],max(p[2],4),max(p[3],4),(168,142,112))
    Image.fromarray(m).save(S+'g/m/'+f+'.webp','WEBP',quality=q,method=5)
