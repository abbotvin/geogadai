import json,struct,io,sys,time,os
exec(open('plan.py').read())
import cv2,shapely
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
G='/tmp/claude-0/s/474825245842/scratchpad/g/';SH=12288;N=2048
what=sys.argv[1:] or ['data','sea','map']
def cells(L,x,z,s=256):
    d={}
    for q in L: d.setdefault((math.floor(x(q)/s),math.floor(-z(q)/s)),[]).append(q)
    out=[];r=[]
    for k in sorted(d): out.append([k[0],k[1],len(r),len(d[k])]);r+=d[k]
    return out,r
def shore(inv=0):
    out=[];bz=beach_zone.buffer(8);shapely.prepare(bz)
    for q in polys(land):
        l=q.exterior;n=int(l.length/7);P=[l.interpolate(i*l.length/n) for i in range(n+1)];run=[]
        ins=1 if l.is_ccw else -1
        for i,p in enumerate(P):
            a=l.interpolate((i*l.length/n-6)%l.length);b=l.interpolate((i*l.length/n+6)%l.length);dx,dz=b.x-a.x,b.y-a.y;k=math.hypot(dx,dz) or 1
            nx,nz=dz/k*ins,-dx/k*ins
            if bz.contains(p)!=bool(inv) and not(inv and p.x>440 and p.y>-1200 and p.y<1200): run.append([round(p.x,1),round(p.y,1),round(nx,3),round(nz,3)])
            else:
                if len(run)>1: out.append(run)
                run=[]
        if len(run)>1: out.append(run)
    return out
if 'data' in what:
    for b in B:
        if len(set(b['code']))>1 and b.get('rv'): pass
    cb,bl=cells(B,lambda b:sum(p[0] for p in b['P'])/len(b['P']),lambda b:sum(p[1] for p in b['P'])/len(b['P']))
    h=[];n=[];X=[];code=[];st=[[] for _ in range(6)];kn=[];kN=[];kT=[];kf=[]
    for c in cb:
        for b in bl[c[2]:c[2]+c[3]]:
            P=b['P'];h.append(round(b['h'],2));n.append(len(P));code+=b['code']
            q=[(round((x-c[0]*256)*10),round((-z-c[1]*256)*10)) for x,z in P]
            for v in q: X+=v
            for k,v in enumerate((b['L'],b['RL'],b['rs'],b['wc'],b['rc'],round(b['rh']*10))): st[k].append(v)
            if b['ridge']:
                s=0 if b['ridge']=='z' else 1;Q=[q[(s+i)%4] for i in range(4)];kn.append(2);w=math.hypot(Q[0][0]-Q[1][0],Q[0][1]-Q[1][1])
                kN+=[round((Q[0][0]+Q[1][0])/2),round((Q[0][1]+Q[1][1])/2),round((Q[2][0]+Q[3][0])/2),round((Q[2][1]+Q[3][1])/2)];kT+=[round(w/2)]*2
                for i in range(4): f=[[4],[5,4],[5],[4,5]][(i-s)&3];kf+=[len(f)]+f
            else: kn.append(0)
    ct,tl=cells(TREES,lambda t:t[0],lambda t:t[1]);cc,cl=cells(CARS,lambda t:t[0],lambda t:t[1])
    r1=lambda v:round(v,1)
    J=dict(H=dict(city='wtn',cs=256,hx=4096,hz=4096,z=2,pal=PAL,cells=cb,raw=dict(h=h,n=n,X=X,code=code,st=sum(st,[]),kn=kn,kN=kN,kT=kT,kf=kf)),
      ti=ct,t=[[r1(t[0]-c[0]*256),r1(-t[1]-c[1]*256),t[2],r1(t[3]),round(t[4]*63)] for c in ct for t in tl[c[2]:c[2]+c[3]]],
      ci=cc,c=[[r1(t[0]-c[0]*256),r1(-t[1]-c[1]*256),round(t[2]/(2*math.pi)*256)%256] for c in cc for t in cl[c[2]:c[2]+c[3]]],
      ln=[[h*2,c,[[r1(x),r1(z)] for x,z in p]] for p,h,c in ROAD+ROAD_L],
      pl=[[r1(x),r1(z),round(a),2] for x,z,a in SHADE]+[[r1(x),r1(z),round(a),3] for x,z,a in PALM],
      boats=[[r1(x),r1(z),round(a,1),int(s)] for x,z,a,s in BOATS],pier=[[r1(v) for v in p[:4]]+[round(p[4],3)] for p in PIER],pont=PONT,yard=YARD,crane=CRANE,ships=SHIPS,hero=HERO,home=HOME,br=BR,rb=RB,sight=SIGHT,gate=GATE,rwy=[R0,R1,RWZ],
      beach=shore(),edge=shore(1),
      land=sorted({f'{int((x+4096)//2048)}_{int((z+4096)//2048)}' for q in polys(land) for x,z in [(x,z) for x in range(-4096,4096,64) for z in range(-4096,4096,64) if q.buffer(60).contains(Point(x,z))]}))
    # heights of ordinary streets: chaikin beach outline is refined in the game
    json.dump(J,open(G+'d/wtn.json','w'),separators=(',',':'));print('json',os.path.getsize(G+'d/wtn.json'))
if 'sea' in what or 'map' in what:
    c=(np.arange(N)+.5)/N*SH-SH/2;xx,zz=np.meshgrid(c,c);big=np.zeros((N*2,N*2),np.uint8);pt=lambda r:np.round((np.array(r)+SH/2)/SH*N*2*16-8).astype(np.int32)
    for q in polys(land): cv2.fillPoly(big,[pt(q.exterior.coords)],1,shift=4)
    m=big[::2,::2]|0;m=(cv2.resize(big.astype(np.float32),(N,N),interpolation=cv2.INTER_AREA)>.5)
    e=SH/N;sd=(nd.distance_transform_edt(~m)-nd.distance_transform_edt(m))*e
    nr=np.abs(sd)<60;bd=land.boundary;P=shapely.points(xx[nr],zz[nr]);shapely.prepare(land);d=shapely.distance(P,bd);ins=shapely.contains(land,P);sd[nr]=np.where(ins,-d,d)
    D=np.clip(9+sd,0,1600);v=np.round(np.sqrt(D/1600)*65535).astype(np.uint16)
    b=np.zeros((N,N),np.uint8)
    for q in polys(beach_zone): cv2.fillPoly(b,[np.round((np.array(q.exterior.coords)+SH/2)/SH*N).astype(np.int32)],255)
    # canals and the harbour have quays even inside the sandy zone
    b=cv2.GaussianBlur(b,(0,0),4)
    im=np.dstack([v>>8,v&255,b]).astype(np.uint8);Image.fromarray(im).save(G+'m/wtn_sea.webp',lossless=True,quality=90,method=5);print('sea',os.path.getsize(G+'m/wtn_sea.webp'))
