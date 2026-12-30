# Picture of the ground, tile by tile: what a satellite would see of the plan.
exec(open('make.py').read().split("if 'data' in what:")[0].replace("what=sys.argv[1:] or ['data','sea','map']",""))
rng=np.random.default_rng(5)
def noise(n,s): # tileable
    a=rng.standard_normal((n,n)).astype(np.float32);f=np.fft.rfft2(a);ky=np.fft.fftfreq(n)[:,None];kx=np.fft.rfftfreq(n)[None];k=np.hypot(kx,ky);f*=np.exp(-(k*s)**2*8);a=np.fft.irfft2(f,(n,n));return (a/a.std()).astype(np.float32)
NZ=[noise(1024,s) for s in(1.2,5,22,90)]
def nz(i,x0,z0,n,m): # metres a pixel m, pattern keeps its place in the world
    u=(np.arange(n)*m+x0)/.5;v=(np.arange(n)*m+z0)/.5;return NZ[i][np.ix_(np.floor(v).astype(int)%1024,np.floor(u).astype(int)%1024)]
port=unary_union([box(1500,585,2100,1200),box(480,1030,1500,1150),box(1600,200,2100,600)]).intersection(main)
city=unary_union([box(440,-1300,2200,1200)]).intersection(main).difference(port)
beach=unary_union([main.difference(main.buffer(-46)).intersection(beach_zone),islets['cay'],islets['les'].difference(islets['les'].buffer(-20))])
rock=islets['mayak'];plaza=unary_union(PLAZA);foot=unary_union(FOOT);parks=unary_union(PARK)
walk=main.difference(main.buffer(-7)).difference(beach_zone.buffer(-20)).difference(port)   # stone edge of the quays
drive=[]
stree=shapely.STRtree([Point(t[0],t[1]) for t in TREES])
LAY=[('city',city,(.150,.150,.151)),('port',port,(.118,.119,.122)),('park',parks,(.048,.07,.026)),('beach',beach,(.36,.305,.22)),('rock',rock,(.17,.155,.13)),
 ('walk',walk,(.225,.224,.222)),('plaza',plaza,(.205,.204,.203)),('paths',paths.union(pond.buffer(4)),(.26,.225,.17)),('pond',unary_union([pond]+POOL),(.012,.026,.048)),('pooledge',unary_union([p.buffer(1.1).difference(p) for p in POOL]),(.3,.29,.27)),('rw',rw,(.2,.2,.2)),('rs',rs,(.046,.048,.052)),('riv',river,(.03,.05,.05)),('foot',foot,(.19,.185,.175))]
LAY+=[('lm',LMP,(.23,.225,.215))]+AIRP
for n,g,c in LAY: shapely.prepare(g)
def draw(x0,z0,S,n):
    pad=16;m=S/n;X0=x0-pad*m;Z0=z0-pad*m;k=n+2*pad;bb=box(X0,Z0,X0+k*m,Z0+k*m);T=lambda r:np.round(((np.array(r)-[X0,Z0])/m-.5)*16).astype(np.int32)
    def mask(g):
        a=np.zeros((k,k),np.uint8);g=g.intersection(bb.buffer(4*m))
        for q in polys(g):
            cv2.fillPoly(a,[T(q.exterior.coords)],255,cv2.LINE_AA,4)
            for h in q.interiors: cv2.fillPoly(a,[T(h.coords)],0,cv2.LINE_AA,4)
        return a.astype(np.float32)[...,None]/255
    n0,n1,n2,n3=[nz(i,X0,Z0,k,m)[...,None] for i in range(4)]
    im=np.ones((k,k,3),np.float32)*np.array([.052,.072,.028],np.float32);im=im*(1+.13*n1+.10*n2)+np.array([.03,.012,.006],np.float32)*np.clip(n3*.6+n2*.4-.5,0,1.4)
    for nm,g,c in LAY:
        if not g.intersects(bb): continue
        a=mask(g);c=np.array(c,np.float32)
        t={'city':1+.10*n2+.06*n1,'port':1+.16*n2+.08*n1+.05*n0,'park':1+.16*n1+.14*n2,'beach':1+.05*n0+.06*n2,'rock':1+.35*n1+.2*n0,'rs':1+.10*n1+.06*n0+.07*n2,'foot':1+.12*n2}.get(nm,1+.07*n1+.05*n0);im=im*(1-a)+a*np.clip(c*t,.004,.5)
        if nm=='plaza' and m<1.1: # slabs in big fields and planted beds
            u=(np.arange(k)*m+X0);v=(np.arange(k)*m+Z0);ln=((np.abs((u/9)%1-.5)>.475)[None,:]|(np.abs((v/9)%1-.5)>.475)[:,None]).astype(np.float32)[...,None];im*=1-a*ln*.28
        if nm=='port' and m<1.1:
            for bx in(1700,1770,1840,1910):
                for o in(-26.5,-8.5+0,):
                    for z1,z2 in((240,1030),):
                        L=np.zeros((k,k),np.uint8);cv2.line(L,tuple(T((bx+o,z1))),tuple(T((bx+o,z2))),255,1,cv2.LINE_AA,4);im+=(L[...,None]/255.)*np.array([.2,.16,.02],np.float32)*.7*a
    f=mask(foot);
    if m<9: ao=cv2.GaussianBlur(f[...,0],(0,0),max(.6,3.2/m))[...,None];im*=1-.5*ao*(1-f)
    td=np.zeros((k,k),np.uint8);tg=np.zeros((k,k),np.uint8)
    for i in stree.query(bb.buffer(8)):
        t=TREES[i];q=tuple(int(v) for v in T((t[0],t[1])));cv2.circle(td,q,int(max(6,t[3]*.33/m*16)),255,-1,cv2.LINE_AA,4)
    td=cv2.GaussianBlur(td,(0,0),max(.5,.8/m)).astype(np.float32)[...,None]/255;im=im*(1-td*.62)+td*.62*np.array([.022,.036,.013],np.float32)
    return im[pad:-pad,pad:-pad]
def srgb(a): a=np.clip(a,0,1);return np.round(255*np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)).astype(np.uint8)
def tile(a):
    k,x,z,S,n,s=a;o=io.BytesIO();Image.fromarray(srgb(draw(x,z,S,n)/s)).save(o,'WEBP',quality=82,method=4);return k,o.getvalue()
def packf(fn,jobs):
    out=b'';I=[]
    with ProcessPoolExecutor(4) as X:
        for k,b in X.map(tile,jobs): I.append([k,len(out),len(b)]);out+=b
    q=json.dumps(I,separators=(',',':')).encode();open(fn,'wb').write(out+q+struct.pack('<I',len(q)));print(fn[-12:],len(I),len(out));return [i[0] for i in I]
if __name__=='__main__':
    wide=land.buffer(12);shapely.prepare(wide)
    q=packf(G+'map/wtnq.webp',[(f'q_{i}_{j}',i*512-4096,j*512-4096,512,1024,.36) for i in range(16) for j in range(16) if wide.intersects(box(i*512-4096,j*512-4096,i*512-3584,j*512-3584))])
    kk=packf(G+'map/wtnk.webp',[(f'k_{i}_{j}',i*2048-4096,j*2048-4096,2048,1024,.36) for i in range(4) for j in range(4) if wide.intersects(box(i*2048-4096,j*2048-4096,i*2048-2048,j*2048-2048))])
    json.dump(dict(q=q,k=kk),open(G+'d/wtnt.json','w'),separators=(',',':'))
    a=draw(-8192,-8192,16384,2048);Image.fromarray(srgb(a/.5)).save(G+'m/wtn_sm.webp',quality=88);Image.fromarray(np.full((64,64,3),(18,34,52),np.uint8)).save(G+'m/wtn_far.webp')
    # picture for the owner
    v=draw(-2900,-1950,5600,2800)[:2000];sea=np.array(Image.open(G+'m/wtn_sea.webp')).astype(np.float32);n=2800;c=((np.arange(n)+.5)*2-2900+SH/2)/SH*N-.5;r=((np.arange(2000)+.5)*2-1950+SH/2)/SH*N-.5
    s16=sea[...,0]*256+sea[...,1];d=nd.map_coordinates(s16,np.meshgrid(r,c,indexing='ij'),order=1)/65535;d=d*d*1600;t=np.clip((d-9)/260,0,1)[...,None]**.6;w=np.array([.05,.22,.27])*(1-t)+np.array([.008,.05,.10])*t;v=np.where(d[...,None]>9,w,v*2.2);Image.fromarray(srgb(v)).save('../plan.png')
