exec(open('/tmp/claude-0/s/474825245842/scratchpad/cg/r.py').read())
try: TB=json.load(open(S+'cg/tb.json'))
except Exception: pass
for x,z in TB: cyl(x,z,7,3,(210,206,196),W);ln([(x,z,3),(x,z,72)],(246,248,250),2.6,z+10);[ln([(x,z+2,72),(x+33*math.cos(a),z+2,72+33*math.sin(a))],(250,250,250),1.7,z+11) for a in(.5,.5+TAU/3,.5+2*TAU/3)]
for i,x in enumerate(J['gate']): add(-3000 if 0 else -2150,'plane',x-40,x+40,-2230,-2120,x,-2172,1,34)
add(-2380,'plane',1500,1700,-2480,-2400,1600,-2440,1,36,1.571)
def fb(w,h,x,z,s,seed):  # smooth noise tied to the ground
    r=np.zeros((h,w),np.float32);a=1.
    for o in range(3):
        c=s/2**o;i0,j0=int(x//c)-1,int(z//c)-1;nw,nh=int(w/K/c)+4,int(h/K/c)+4;ii=(np.arange(nw)+i0)[None];jj=(np.arange(nh)+j0)[:,None]
        v=np.sin((ii*127.1+jj*311.7+seed*17+o*31)%6283.1)*43758.5453;v=(v-np.floor(v)).astype(np.float32)
        mx=((np.arange(w)/K+x)/c-i0).astype(np.float32);mz=((np.arange(h)/K+z)/c-j0).astype(np.float32);r+=a*cv2.remap(v,np.tile(mx,(h,1)),np.tile(mz[:,None],(1,w)),cv2.INTER_CUBIC);a*=.5
    return r/1.75-.5
def far():
    k=.15;w,h=int(WX*k),int(WZ*k);m=np.zeros((h,w),np.uint8)
    for p in getattr(land,'geoms',[land]):
        f=lambda c:np.round((np.array(c.coords)-[X0,Z0])*k*16).astype(np.int32);cv2.fillPoly(m,[f(p.exterior)]+[f(i) for i in p.interiors],1,cv2.LINE_8,4)
    d=(edt(m==0)/k).astype(np.float32);return cv2.GaussianBlur(d,(0,0),2.2)
DF=None;GY=None;RELIEF=None;FD=880
def tile(a):
    global DF
    x0,z0,x1,z1,name=a;M0=20;ox,oz=x0-M0,z0-M0;w,h=int(round((x1-x0+2*M0)*K)),int(round((z1-z0+2*M0)*K));vb=box(ox-10,oz-10,ox+w/K+10,oz+h/K+10);T=lambda P:np.round((np.asarray(P,float)[:,:2]-[ox,oz])*K*16).astype(np.int32)
    def mask(gm,dx=0,dz=0):
        m=np.zeros((h,w),np.uint8);gm=gm.intersection(vb)
        for p in (gm.geoms if hasattr(gm,'geoms') else [gm]):
            if p.is_empty or p.geom_type!='Polygon': continue
            f=lambda c:np.round((np.array(c.coords)+[dx-ox,dz-oz])*K*16).astype(np.int32);cv2.fillPoly(m,[f(p.exterior)]+[f(i) for i in p.interiors],255,cv2.LINE_AA,4)
        return m.astype(np.float32)[...,None]/255
    C=lambda c:np.array(c,np.float32)
    if DF is None: DF=far()
    xs=((np.arange(w)+.5)/K+ox-X0)*.15-.5;zs=((np.arange(h)+.5)/K+oz-Z0)*.15-.5;d=cv2.remap(DF,np.tile(xs.astype('f4'),(h,1)),np.tile(zs.astype('f4')[:,None],(1,w)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    L=mask(land);dn=(edt(L[...,0]<.5)/K).astype(np.float32);u=np.clip((dn-14)/6,0,1);d=np.where(dn<20,dn*(1-u)+d*u,d);t=lambda a,b:np.clip((d-a)/(b-a),0,1)[...,None]
    inn=mask(UU([inner,cbox]))[...,0];d=np.where(inn>.4,np.minimum(d,30+d*.1),d);n1=fb(w,h,ox,oz,420,1);n2=fb(w,h,ox,oz,26,2);dd=d*(1+.25*n1);t=lambda a,b:np.clip((dd-a)/(b-a),0,1)[...,None]
    im=C((132,206,208))*(1-t(0,60))+C((84,172,192))*t(0,60);im=im*(1-t(60,320))+C((42,120,154))*t(60,320);im=im*(1-t(320,1400))+C((26,84,118))*t(320,1400)
    # steps of the depth, each with a lit and a dark edge
    for e,q in((60,.10),(170,.09),(340,.08),(620,.06),(1000,.05)): s=np.clip((dd-e)/5,-1,1);l=np.exp(-((dd-e)/2.6)**2)[...,None];sh=(np.exp(-np.clip(dd-e,0,None)/46)*(dd>e))[...,None];im=im*(1-q*sh)+l*255*q*.8*(1)+im*(-l*q*.5)
    gx=np.gradient(n2,axis=1)*K*9;gz=np.gradient(n2,axis=0)*K*9;im+=(np.clip(-(gx+gz)*3.2,-1,1)*3.6)[...,None]
    im=im*(1-cv2.GaussianBlur(mask(land,4.5,5.5),(0,0),4)[...,None]*.34);br=n2>-.12;sf=(np.exp(-((dn-2.2)/1.5)**2)*.62+np.exp(-((dn-9-3*n2)/1.4)**2)*.26*br)[...,None];im=im*(1-sf)+C((246,252,250))*sf
    # the bank: the land stands over the water
    B=mask(land,0,3.4);im=im*(1-B)+C((150,140,122))*B;B=mask(beach.intersection(land),0,3.4);im=im*(1-B)+C((214,190,138))*B
    gn=(fb(w,h,ox,oz,60,3)*.5+fb(w,h,ox,oz,9,4)*.5)[...,None]
    for i,(q,c) in enumerate(LAY):
        if not q.intersects(vb): continue
        m=mask(q)
        if i in(1,5,6,12): col=C(c)*(1+.16*gn)
        elif i==3: col=C(c)*(1+.07*gn)-C((26,24,18))*np.clip(1-_edge(L)/9,0,1)[...,None]
        elif i==10: m0=mask(q,.8,1.2);im=im*(1-m0*.10);col=C(c)
        else: col=C(c)*(1+.03*gn)
        im=im*(1-m)+col*m
    m=mask(g['pool']);r=mask(g['pool'].intersection(vb).buffer(1.3));im=im*(1-r)+C((246,244,236))*r;im=im*(1-m)+C((92,196,222))*m
    # inner shade of the water edge
    im=np.clip(im,0,255).astype(np.uint8).copy()
    for wd,c,P in J['ln']:
        if wd<10 or not LineString(P).intersects(vb): continue
        l=LineString(P);s=0
        while s<l.length: a_,b_=l.interpolate(s),l.interpolate(min(s+5,l.length));cv2.line(im,tuple(int(v) for v in T([(a_.x,a_.y)])[0]),tuple(int(v) for v in T([(b_.x,b_.y)])[0]),(236,196,92) if wd>12.5 else (214,208,196),2 if wd>12.5 else 1,cv2.LINE_AA,4);s+=11
    it=sorted([q for q in IT if q[2][0]<ox+w/K and q[2][1]>ox and q[2][2]<oz+h/K+160 and q[2][3]>oz],key=lambda q:q[0]);up=lambda p,y:(lambda e:(p[0]+KX*e,p[1]+KZ*e))(F(y)+(GY(p[0],p[1]) if GY else 0))
    pl=lambda P,c:cv2.fillPoly(im,[T(P)],tuple(float(max(0,min(255,v))) for v in c),cv2.LINE_AA,4)
    if RELIEF: im=RELIEF(im,w,h,ox,oz)
    # flat things and the shadows of all that stands
    for z,f,b,a_ in it:
        if f=='plank': P=a_[0];pl([(p[0]+1.5,p[1]+3.4) for p in P],(96,112,116) );pl([(p[0],p[1]+1.2) for p in P],(150,118,84));pl(P,(226,198,156))
        elif f=='flat': pl(a_[0],a_[1])
        elif f=='car' and not FLAT: x,z_,r,c=a_;co,si=math.cos(r),-math.sin(r);R_=lambda l,q:[(x+u*co-v*si,z_+u*si+v*co) for u,v in((-l,-q),(l,-q),(l,q),(-l,q))];pl([(p[0]+.6,p[1]+.8) for p in R_(2.6,1.2)],(150,146,138));pl(R_(2.5,1.1),c)
    # bridges
    sm=np.zeros((h,w),np.uint8)
    def shq(P,h0,h1):
        a0,a1=min(h0,140)*.95,min(h1,140)*.95;A=[(p[0]+SX*a0,p[1]+SZ*a0) for p in P];Bq=[(p[0]+SX*a1,p[1]+SZ*a1) for p in P];cv2.fillConvexPoly(sm,cv2.convexHull(T(A+Bq)),255,cv2.LINE_AA,4)
    for z,f,b,a_ in it:
        if f=='ext' and len(a_[0])<30: shq(a_[0],a_[3+0] if 0 else a_[4],a_[1])
        elif f=='tree': x,z_,ht,k=a_;x,z_=up((x,z_),0);r=ht*.30;cv2.fillPoly(sm,[T(ngon(x+ht*(.34 if FLAT else .24),z_+ht*(-.22 if FLAT else .16),r*1.05,10))],255,cv2.LINE_AA,4)
        elif f in('palm','shade'): cv2.circle(sm,tuple(int(v) for v in T([(a_[0]+2,a_[1]+1.4)])[0]),int(2.2*K*16),255,-1,cv2.LINE_AA,4)
        elif f in('boat','hull3'): x,z_=a_[0],a_[1] if f=='boat' else 0;
        elif f=='dome': x,z_,r,y,c=a_;cv2.fillPoly(sm,[T(ngon(x+SX*(y+r*.5),z_+SZ*(y+r*.5),r,18))],255,cv2.LINE_AA,4)
        elif f=='cone': x,z_,r,y0,y1,c,n_=a_;cv2.fillConvexPoly(sm,cv2.convexHull(T([(p[0]+SX*y0,p[1]+SZ*y0) for p in ngon(x,z_,r,n_)]+[(x+SX*y1,z_+SZ*y1)])),255,cv2.LINE_AA,4)
        elif f=='line' and a_[2]>1.5:
            P=[(p[0]+SX*min(p[2],110),p[1]+SZ*min(p[2],110)) for p in a_[0]];cv2.polylines(sm,[T(P)],False,255,max(1,int(a_[2]*K*.8)),cv2.LINE_AA,4)
    br=J['br'];x=br['x'];shq(rect(x,(br['z0']+br['z1'])/2,20,br['z0']-br['z1']-120),br['h'],br['h'])
    
    for q in J['rb']: shq(rect(q['x'],q['z'],(q['w']+2)*2,q['L']*1.1),q['h'],q['h'])
    sm=cv2.GaussianBlur(sm,(0,0),1.6).astype(np.float32)[...,None]/255;im=(im*(1-sm*C((.44,.40,.30)))).astype(np.uint8).copy()
    if FLAT: it=[]
    def ext_(P,H_,wc,rc,y0,rf,fl,ridge,rh):
        n_=len(P);A=sum(P[i][0]*P[(i+1)%n_][1]-P[(i+1)%n_][0]*P[i][1] for i in range(n_));wc=[v*.86+30 for v in wc]
        if A<0: P=P[::-1]
        E=[]
        for i in range(n_):
            p,q=P[i],P[(i+1)%n_];dx,dz=q[0]-p[0],q[1]-p[1];l=math.hypot(dx,dz)
            if l<.05: continue
            nx,nz=dz/l,-dx/l
            if nx*-KX+nz*-KZ<=0: continue
            E.append((p,q,nx,nz,l))
        for p,q,nx,nz,l in sorted(E,key=lambda e:e[0][1]+e[1][1]):
            s=.74+.20*max(0,nz)-.16*max(0,nx)+.10*max(0,-nx);c=[v*s for v in wc];y1=H_
            pl([up(p,y0),up(q,y0),up(q,y1),up(p,y1)],c)
            if y1-y0>5:
                for u_,v_ in((.0,.90),(.30,1.06)) : pl([up(p,y0+(y1-y0)*(0 if v_<1 else .62)),up(q,y0+(y1-y0)*(0 if v_<1 else .62)),up(q,y0+(y1-y0)*(.34 if v_<1 else 1)),up(p,y0+(y1-y0)*(.34 if v_<1 else 1))],[v*v_ for v in c])
            if fl and H_-y0>7:
                st_=3.3 if H_<26 else 6.6 if H_<90 else 9.9;y=y0+st_*.62;dk=[v*(.80 if fl==1 else .84) for v in c]
                while y<y1-1.6:
                    a0,b0=up(p,y),up(q,y);cv2.line(im,tuple(int(v) for v in T([a0])[0]),tuple(int(v) for v in T([b0])[0]),dk,1,cv2.LINE_AA,4);y+=st_
                if fl==2 and l>10:
                    m_=int(l/7)
                    for i in range(1,m_): e=(p[0]+(q[0]-p[0])*i/m_,p[1]+(q[1]-p[1])*i/m_);cv2.line(im,tuple(int(v) for v in T([up(e,y0)])[0]),tuple(int(v) for v in T([up(e,y1)])[0]),[v*1.07 for v in c],1,cv2.LINE_AA,4)
        Rf=[up(p,H_) for p in P]
        if ridge is not None and n_==4 and rh>0:
            m0,m1=ridge;d_=lambda i,m:math.hypot((P[i][0]+P[(i+1)%4][0])/2-m[0],(P[i][1]+P[(i+1)%4][1])/2-m[1]);s=min(range(4),key=lambda i:d_(i,m0));Qr=[P[(s+i)%4] for i in range(4)];t0,t1=up(m0,H_+rh),up(m1,H_+rh)
            for a0,b0,e0,e1 in((Qr[1],Qr[2],t1,t0),(Qr[3],Qr[0],t0,t1)):
                nx_=(a0[0]+b0[0])/2-(m0[0]+m1[0])/2;nz_=(a0[1]+b0[1])/2-(m0[1]+m1[1])/2;l=math.hypot(nx_,nz_) or 1;s_=1.02-.20*nx_/l-.16*nz_/l;pl([up(a0,H_),up(b0,H_),e0,e1],[v*s_+8 for v in rc])
            for a0,b0,e0 in((Qr[0],Qr[1],t0),(Qr[2],Qr[3],t1)):
                if (a0[1]+b0[1])/2>(m0[1]+m1[1])/2+.5: pl([up(a0,H_),up(b0,H_),e0],[v*.92 for v in wc])
            return
        rc=[v*.8+50 for v in rc];pl(Rf,rc);ar=abs(A)/2
        if ar>60 and fl:
            c0=(sum(p[0] for p in Rf)/n_,sum(p[1] for p in Rf)/n_);k=1-2.2/math.sqrt(ar)*1.4;I=[(c0[0]+(p[0]-c0[0])*k,c0[1]+(p[1]-c0[1])*k) for p in Rf];pl(I,[v*.90 for v in rc])
            if ar>260:
                rr=random.Random(int(c0[0]*7+c0[1]*13));w_=math.sqrt(ar)
                if H_>150 and rr.random()<.5: cv2.circle(im,tuple(int(v) for v in T([c0])[0]),int(w_*.24*K*16),(226,120,80),2,cv2.LINE_AA,4)
                else:
                    for i in range(rr.randint(1,3)): e,f_=c0[0]+rr.uniform(-.26,.26)*w_,c0[1]+rr.uniform(-.22,.22)*w_;s=rr.uniform(.07,.13)*w_;pl(rect(e+.9,f_+.9,s*2,s*1.4),[v*.74 for v in rc]);pl(rect(e,f_+.4,s*2,s*1.4),[v*.80 for v in rc]);pl(rect(e-.3,f_-1.1,s*2,s*1.4),[min(255,v*1.08) for v in rc])
        cv2.polylines(im,[T(Rf)],True,[min(255,v*1.1) for v in rc],1,cv2.LINE_AA,4)
    TC=[((70,124,70),(118,172,96)),((58,108,72),(96,152,100)),((92,136,64),(148,186,96)),((84,128,84),(134,178,120))]
    done=0
    for z,f,b,a_ in it:
        if not done and z>-2000 and not FLAT: # the long bridge, before anything south of it
            done=1;zz=np.arange(br['z1'],br['z0'],70)
            hy=lambda q:br['h']*min(1,max(0,(q-br['z1'])/120),max(0,(br['z0']-q)/120))
            for q in zz: pl([up((x-9,q),0),up((x+9,q),0),up((x+9,q),hy(q)),up((x-9,q),hy(q))],(168,166,160))
            N_=60;zs_=np.linspace(br['z1'],br['z0'],N_);pl([up((x+10,q),hy(q)-3) for q in zs_]+[up((x+10,q),hy(q)) for q in zs_[::-1]],(150,150,148));pl([up((x-10,q),hy(q)) for q in zs_]+[up((x+10,q),hy(q)) for q in zs_[::-1]],(250,250,246))
            for q in np.arange(br['z1'],br['z0'],14): cv2.line(im,tuple(int(v) for v in T([up((x,q),hy(q))])[0]),tuple(int(v) for v in T([up((x,q+6),hy(q))])[0]),(236,190,90),2,cv2.LINE_AA,4)
        if f=='ext': ext_(*a_)
        elif f=='tree':
            x_,z_,ht,k=a_;r=max(2.2,ht*.30);dk,lt=TC[k%4];v=((int(x_*3)^int(z_*5))%9-4)*3;q=up((x_,z_),ht*.55)
            cv2.circle(im,tuple(int(e) for e in T([q])[0]),int(r*K*16),tuple(e+v for e in dk),-1,cv2.LINE_AA,4);cv2.circle(im,tuple(int(e) for e in T([(q[0]-r*.24,q[1]-r*.28)])[0]),int(r*.62*K*16),tuple(e+v for e in lt),-1,cv2.LINE_AA,4)
        elif f=='palm':
            q=up((a_[0],a_[1]),6)
            for i in range(6): e=(q[0]+3.6*math.cos(i*TAU/6+a_[2]),q[1]+3.0*math.sin(i*TAU/6+a_[2]));cv2.line(im,tuple(int(v) for v in T([q])[0]),tuple(int(v) for v in T([e])[0]),(66,130,72) if i%2 else (108,168,88),2,cv2.LINE_AA,4)
        elif f=='shade': c=[(236,96,80),(250,250,246),(70,150,190)][int(abs(a_[0]))%3];q=T([up((a_[0],a_[1]),2)])[0];cv2.circle(im,(int(q[0]),int(q[1])),int(2.1*K*16),c,-1,cv2.LINE_AA,4)
        elif f=='boat':
            x_,z_,r,l,c=a_;H0=hull(x_,z_,l,l*.32,r);pl([(p[0]+1,p[1]+1.6) for p in H0],(40,104,124));pl([(p[0],p[1]+.7) for p in H0],c);pl([(p[0],p[1]-.5) for p in H0],(250,250,248));pl([(p[0],p[1]-.9) for p in hull(x_,z_,l*.42,l*.18,r)],(92,132,156))
        elif f=='hull3': H0,y,c,dc=a_;pl([(p[0]+3,p[1]+4) for p in H0],(40,96,116));[pl([up(p,e) for p in H0],c) for e in np.linspace(0,y,8)];pl([up(p,y) for p in H0],dc)
        elif f=='hump':
            q_=a_[0];X_,Zc,L_,h_,w_=q_['x'],q_['z'],q_['L'],q_['h'],q_['w']+2.2;hy_=lambda t:h_*math.cos((t-Zc)/L_*math.pi/2)**2;zs_=np.linspace(Zc-L_,Zc+L_,40)
            pl([(X_+w_+hy_(t)*SX,t+hy_(t)*SZ) for t in zs_]+[(X_-w_,t) for t in zs_[::-1]],(70,110,120)) if 0 else None
            pl([up((X_-w_,t),hy_(t)) for t in zs_]+[(X_-w_,t) for t in zs_[::-1]],(176,168,152));pl([up((X_+w_,t),hy_(t)) for t in zs_]+[up((X_+w_,t),max(0,hy_(t)-2)) for t in zs_[::-1]],(150,144,132));pl([up((X_-w_,t),hy_(t)) for t in zs_]+[up((X_+w_,t),hy_(t)) for t in zs_[::-1]],(236,228,212));pl([up((X_-q_['w'],t),hy_(t)) for t in zs_]+[up((X_+q_['w'],t),hy_(t)) for t in zs_[::-1]],(255,254,250))
            for t in np.arange(Zc-L_+4,Zc+L_-4,11): cv2.line(im,tuple(int(v) for v in T([up((X_,t),hy_(t))])[0]),tuple(int(v) for v in T([up((X_,t+5),hy_(t+5))])[0]),(236,190,90),2,cv2.LINE_AA,4)
        elif f=='line': P,c,wd=a_;cv2.polylines(im,[T([up(p,p[2]) for p in P])],False,c,max(1,int(round(wd*K))),cv2.LINE_AA,4)
        elif f=='dome':
            x_,z_,r,y,c=a_;q=up((x_,z_),y);cv2.circle(im,tuple(int(e) for e in T([(q[0],q[1])])[0]),int(r*K*16),tuple(e*.72 for e in c),-1,cv2.LINE_AA,4)
            for i in range(10): t_=i/9;cv2.circle(im,tuple(int(e) for e in T([(q[0]-r*.30*t_,q[1]-r*.36*t_)])[0]),int(r*(1-t_*.86)*.97*K*16),tuple(min(255,e*(.74+.38*t_)+26*t_*t_) for e in c),-1,cv2.LINE_AA,4)
        elif f=='dots':
            x_,z_,r=a_
            for i in range(26): a0=i*2.4;q=r*.9*math.sqrt((i+.5)/26);e=up((x_,z_),4);cv2.circle(im,tuple(int(v) for v in T([(e[0]+q*math.cos(a0),e[1]+q*math.sin(a0))])[0]),int(1.8*K*16),[(250,120,190),(120,226,250),(250,220,120)][i%3],-1,cv2.LINE_AA,4)
        elif f=='cone':
            x_,z_,r,y0,y1,c,n_=a_;P=ngon(x_,z_,r,n_,1,.785);t_=up((x_,z_),y1);Fs=[]
            for i in range(n_): p,q=P[i],P[(i+1)%n_];Fs.append((p[1]+q[1],p,q))
            for _,p,q in sorted(Fs,key=lambda e:e[0]): mx,mz=(p[0]+q[0])/2-x_,(p[1]+q[1])/2-z_;l=math.hypot(mx,mz) or 1;s=.96-.18*mx/l-.10*mz/l;pl([up(p,y0),up(q,y0),t_],[v*s+8 for v in c])
        elif f=='stad':
            x_,z_=a_;o=lambda r,k_,y:[up(p,y) for p in ngon(x_,z_,r,40,k_)]
            for y in np.linspace(0,24,20): pl(o(86,.78,y),(198,196,194) if int(y/4)%2 else (184,184,186))
            pl(o(86,.78,26),(244,244,242));pl(o(66,.72,26),(150,156,164));pl(o(60,.70,14),(96,140,176));pl(o(50,.66,4),(116,176,96))
            for i in range(-3,4,2): pl([up((x_+i*10-5,z_-26),2),up((x_+i*10+5,z_-26),2),up((x_+i*10+5,z_+24),2),up((x_+i*10-5,z_+24),2)],(130,190,106))
        elif f=='plane':
            x_,z_,sc,L_=a_[:4];r=a_[4] if len(a_)>4 else 0;R_=lambda P,o=0:[(x_+o+(u*math.cos(r)-v*math.sin(r))*sc,z_+o*.8+(u*math.sin(r)+v*math.cos(r))*sc) for u,v in P]
            WG=[[(-1.8,-15),(0,-19),(1.8,-15),(1.8,14),(0,20),(-1.8,14)],[(-1.5,-3),(1.5,-3),(17,8),(17,10),(1.5,5),(-1.5,5),(-17,10),(-17,8)],[(-1,14),(1,14),(6.5,19),(6.5,20.4),(-6.5,20.4),(-6.5,19)]]
            WG=[[(u,-v) for u,v in P] for P in WG];[pl(R_(P,3),(150,150,146)) for P in WG];[pl(R_(P),(246,248,250)) for P in WG[1:]+WG[:1]];pl(R_([(-.7,-20),(.7,-20),(.7,-14),(-.7,-14)]),[(226,80,60),(60,120,190),(240,170,60)][int(x_)%3])
        elif f=='sailq': x_,z_,y,y1,w_=a_;pl([up((x_-w_,z_+1),y),up((x_+w_,z_+1),y),up((x_+w_*.9,z_+1),y1),up((x_-w_*.9,z_+1),y1)],(250,246,234))
    c=int(round(M0*K));im=im[c:h-c,c:w-c]
    im=cv2.resize(im,(im.shape[1]//Q,im.shape[0]//Q),interpolation=cv2.INTER_AREA)
    # the picture ends in open sea of one colour
    yy,xx=np.mgrid[0:im.shape[0],0:im.shape[1]];X=xx/D+x0;Z=yy/D+z0;sm_=lambda q:(lambda v:v*v*(3-2*v))(np.clip(q/FD,0,1));e=(sm_(np.minimum(X-X0,X0+WX-X))*sm_(np.minimum(Z-Z0,Z0+WZ-Z)))[...,None];e=sm_(WX/2-np.hypot(X-X0-WX/2,Z-Z0-WZ/2))[...,None] if RELIEF else e;im=np.clip(im*e+C((26,84,118))*(1-e),0,255).astype(np.uint8)
    cv2.imwrite(name,im[...,::-1]);return name
def _edge(L): return edt(L[...,0]>.5)/K
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='t':
    P=[tuple(float(v) for v in a.split(',')) for a in sys.argv[2:]]
    with Pool(4) as p: print(p.map(tile,[(*q,S+f'cg/t{i}.png') for i,q in enumerate(P)]))
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='full':
    from PIL import Image
    nx,nz=math.ceil(WX/TS),math.ceil(WZ/TS);A=[]
    for j in range(nz):
        for i in range(nx): A.append((X0+i*TS,Z0+j*TS,X0+(i+1)*TS,Z0+(j+1)*TS,S+f'cg/{"f" if FLAT else "b"}{i}_{j}.png'))
    big=np.zeros((nz*720,nx*720,3),np.uint8);big[:]=(26,84,118)
    with Pool(4) as p:
        for f in p.imap_unordered(tile,A,chunksize=1): i,j=map(int,os.path.basename(f)[1:-4].split('_'));big[j*720:j*720+720,i*720:i*720+720]=cv2.imread(f)[...,::-1]
    np.save(S+('cg/flat.npy' if FLAT else 'cg/big.npy'),big);print(big.shape)
def cut(q):
    from PIL import Image
    k,a,b,name=q;im=np.load(S+'cg/flat.npy',mmap_mode='r');T=720*(2 if k=='a' else 1);p=np.array(im[b*T:b*T+T,a*T:a*T+T])
    if k=='a': p=cv2.resize(p,(p.shape[1]//2,p.shape[0]//2),interpolation=cv2.INTER_AREA)
    Image.fromarray(p).save(name,'WEBP',quality=80,method=5);return os.path.getsize(name)
def base(q):
    from PIL import Image
    n,w,h=q;b=np.array(np.load(S+('cg/flat.npy' if 'flat' in n else 'cg/big.npy'),mmap_mode='r')[:5440,:7760]);Image.fromarray(cv2.resize(b,(w,h),interpolation=cv2.INTER_AREA)).save(S+f'g/m/{n}.webp','WEBP',quality=86,method=5);return n,os.path.getsize(S+f'g/m/{n}.webp')
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='cut':
    os.makedirs(S+'g/c',exist_ok=True);DF=far();things=[(x,z) for x,z in TB]+[(s['x'],s['z']) for s in J['sight']]
    jobs=[];tab={}
    for k,t in(('a',1800),('b',900)):
        nx,nz=math.ceil(WX/t),math.ceil(WZ/t);row=[]
        for j in range(nz):
            s=''
            for i in range(nx):
                x0,z0=X0+i*t,Z0+j*t;a=DF[int((z0-Z0)*.15):int((z0-Z0+t)*.15),int((x0-X0)*.15):int((x0-X0+t)*.15)]
                on=(a.size and (a<70).sum()>12) or any(x0-40<x<x0+t+40 and z0-20<z<z0+t+60 for x,z in things);s+='1' if on else '0'
                if on: jobs.append((k,i,j,S+f'g/c/{k}{i}_{j}.webp'))
            row.append(s)
        tab[k]=row
    with Pool(4) as p: r1=p.map_async(cut,jobs,chunksize=1);r2=p.map(base,[('wtn_map',2134,1496),('wtn_mapl',1746,1224),('wtn_flat',2910,2040),('wtn_flatl',2048,1435)]);r=r1.get()
    json.dump(tab,open(S+'cg/tab.json','w'));print(tab,len(jobs),sum(r)/1e6,max(r),r2)

def one(n):
    global DF,GY,RELIEF,FD,land,LAY,IT,X0,Z0,WX,WZ,beach,inner,TC
    name,X,Z,R,kind,col=[('v',-3200,11200,640,'volcano',(148,142,112)),('c',11600,3400,380,'casino',(160,200,126)),('a',9300,-8200,460,'atoll',(168,208,132)),('r',-400,-11200,300,'rocks',(170,176,150)),('l',-11300,-4300,260,'light',(164,200,128)),('f',-9800,6600,420,'village',(160,196,124)),('h',5600,11900,600,'hill',(138,186,108)),('s',13400,-2600,520,'space',(176,190,150)),('q',11200,9400,430,'farm',(150,198,112)),('o',-8800,11400,420,'old',(158,180,118)),('i',3600,-13400,470,'ice',(240,247,252)),('p',1930,-3150,1180,'strip',(168,204,130)),('d',1200,8300,1500,'dunes',(240,212,152)),('t',-8600,-10400,540,'taiga',(104,146,96)),('u',-27000,-9500,380,'dark',(112,122,108)),('y',-16400,1800,350,'dacha',(164,180,104)),('z',-46000,-20500,460,'super',(138,192,108)),('w',-43300,-22900,350,'wise',(134,184,104))][n];LONG=kind in('strip','dunes')
    RA=lambda a:R*(1+.13*np.sin(2*a+n*1.7)+.07*np.sin(3*a+n*2.9));ss=lambda a,b,x:(lambda v:v*v*(3-2*v))(np.clip((x-a)/(b-a),0,1));SL=-1.3
    MID=lambda x:70*np.sin(x*.0021+.6);WID=lambda x:(150+26*np.sin(x*.0057+1)+14*np.sin(x*.013))*(1-.55*(x/1500)**4)
    def inn_(x,z):
        if kind=='strip': u=np.abs(x)-1090;v=np.abs(z)-60;return 90-np.hypot(np.maximum(u,0),np.maximum(v,0))-np.minimum(np.maximum(u,v),0)
        if kind=='dunes': u=np.clip(x,-1500,1500);return WID(u)-np.hypot(x-u,z-MID(u))
        return RA(np.arctan2(z,x))-np.hypot(x,z)
    def dune(x,z):
        p=(x*.94+z*.34)/104+.16*np.sin(z*.023+x*.005)+.1*np.sin(z*.051+1.3+x*.011);k=np.floor(p);t=p-k;q=t/.75;h=np.sin(k*127.1+3.7)*43758.5453;h=h-np.floor(h);return np.where(t<.75,.55*q*q*(3-2*q)+.45*q,((1-np.minimum(t,1))/.25)**1.12)*(.52+.48*h)*(.72+.28*np.sin(z*.031+k*2.1))
    def H(x,z):
        l=np.hypot(x,z);e=inn_(x,z);pen=kind in('farm','old','dacha');c_=np.maximum(np.where((z>0)|(kind=='farm'),25-np.abs(x),-99),(95 if kind=='dacha' else 60)-l) if pen else 0;e=np.minimum(e,(12-c_)*np.where(c_<12,1.7,1)) if pen else e;nn=np.sin(x*.021+n)*np.cos(z*.026-n)*.6+np.sin(x*.053+z*.041)*.4;y=np.where(e<0,-3,SL+2.1*ss(0,26,e));u=np.clip(e/R,0,1)
        if kind=='volcano': c=1-np.clip(l/(R*.92),0,1);y=y+250*c**1.9*(1+.12*nn)+3*ss(20,80,e);y=np.where(l<70,np.minimum(y,172+l*.55),y)
        elif kind=='hill': y=y+(130*ss(.05,.95,u)**1.3*(1+.25*nn)+3)*ss(15,60,e)
        elif kind=='rocks': y=y+3*ss(10,60,e)*(1+nn)
        elif kind=='atoll': y=np.where(l<R*.6,-3,y+1.2*ss(10,60,e))
        elif kind=='ice': y=y+(46*ss(.3,.95,u)*(1+.35*nn)+.9)*ss(8,40,e)
        elif kind=='light': y=y+26*ss(.1,.9,u)*(1+.2*nn)
        elif kind=='strip': y=y+1.2*ss(4,22,e)
        elif kind=='dunes': y=y+.9*ss(6,40,e)+(24*dune(x,z)+3.4*ss(40,130,e)+.5*nn)*ss(14,62,e)
        elif kind=='taiga': y=y+(38*ss(.12,.95,u)*(1+.3*nn)*(1-.55*np.exp(-((x-60)**2+(z-330)**2)/14000))+1.6)*ss(6,46,e)
        elif kind=='dark': y=y+(6*ss(.05,.4,u)*(1+.3*nn)+84*np.exp(-((x+30)**2+(z+130)**2)/11000)*(1+.2*nn)+14*np.exp(-((x+150)**2+(z-40)**2)/7000)+9*np.exp(-((x-60)**2+(z-205)**2)/1500))*ss(6,50,e)
        elif kind=='super': y=y+(6*ss(.04,.32,u)*(1+.25*nn)+92*np.exp(-((x+110)**2+(z+90)**2)/15000)*(1+.10*nn)+24*np.exp(-((x+130)**2+(z-190)**2)/9000))*ss(6,52,e)
        elif kind=='wise': y=y+(5*ss(.05,.4,u)*(1+.25*nn)+58*np.exp(-((x+50)**2+(z+140)**2)/8200)*(1+.1*nn)+20*np.exp(-((x-190)**2+(z+150)**2)/5200))*ss(6,46,e)
        else: y=y+(16*ss(.3,1,u)*(1+.2*nn) if kind=='village' else 1.5*ss(20,60,e))
        return y
    E=lambda y:np.maximum(y,0)*(.62 if kind in('volcano','hill') else 1)
    A=np.linspace(0,TAU,120,endpoint=False);P=lambda q:Polygon([(X+math.cos(a)*(RA(a)-q),Z+math.sin(a)*(RA(a)-q)) for a in A])
    if kind=='strip': P=lambda q:box(X-1090,Z-60,X+1090,Z+60).buffer(90-q)
    if kind=='dunes': P=lambda q:Polygon([(X+u,Z+MID(u)-max(4,WID(u)-q)) for u in np.arange(-1500,1501,20.)]+[(X+u,Z+MID(u)+max(4,WID(u)-q)) for u in np.arange(1500,-1501,-20.)]).union(UU([Point(X+u,Z+MID(u)).buffer(max(4,WID(u)-q),32) for u in(-1500.,1500.)]))
    land=P(0);green=P(30)
    if kind=='atoll': g_=Point(X,Z).buffer(R*.6,64);land=land.difference(g_);green=green.difference(g_.buffer(20));inner=g_
    elif kind in('farm','old','dacha'): g_=Point(X,Z).buffer(86 if kind=='dacha' else 51,64).union(box(X-16,Z-(900 if kind=='farm' else 0),X+16,Z+900));land=land.difference(g_);green=P(12).difference(g_.buffer(6)) if kind=='dacha' else green.difference(g_.buffer(17));inner=g_.intersection(P(-4))
    else: inner=Point(X+9e4,Z).buffer(1)
    beach=land;rn=random.Random(77+n);HW={'strip':1290,'dunes':1700}.get(kind,R*1.55+80);X0,Z0,WX,WZ=X-HW,Z-HW,2*HW,2*HW;FD=R*.36+40;LAY=[(land,(234,228,214)),(green,col)]+[(land,(0,0,0))]*0;IT=[];J['ln']=[]
    LAY=[(land,(214,234,244) if kind=='ice' else (120,118,120) if kind=='dark' else (206,198,178) if kind=='taiga' else (240,224,178)),(green,col)]
    GY=lambda x,z:float((np.maximum(H(np.float64(x-X),np.float64(z-Z)),0) if FLAT else E(H(np.float64(x-X),np.float64(z-Z)))))
    def rel(im,w,h,ox,oz):
        if kind not in('volcano','hill','light','village','ice','dunes','taiga','dark','super'): return im
        xx,zz=np.meshgrid(np.arange(w)/K+ox-X,np.arange(h)/K+oz-Z);y=H(xx,zz);v=E(y);gx,gz=np.gradient(v,1/K,axis=1),np.gradient(v,1/K,axis=0);s=np.clip(1+(-.55*-gx*-1+0)*1.0,0,2);s=np.clip(1.0+.62*gx*1+(-.50 if FLAT else .50)*gz,.45,1.35)
        # light from the north west: slopes that fall to the south east are dark
        c=im.astype(np.float32)
        if kind=='volcano': q=ss(45,120,y)[...,None];c=c*(1-q)+np.array((112,98,92),np.float32)*q;l=np.hypot(xx,zz);q=ss(74,58,l) if 0 else np.clip((62-l)/12,0,1)[...,None];c=c*(1-q)+np.array((250,110,40),np.float32)*q;q=np.clip((26-l)/18,0,1)[...,None];c=c*(1-q)+np.array((255,214,110),np.float32)*q
        c=np.clip(c*s[...,None],0,255).astype(np.uint8);out=im.copy();mx=float(v.max());st=.9
        if FLAT: return c
        for i in range(1,int(mx/st)+1):
            L_=i*st;dx,dz=int(round(KX*L_*K)),int(round(KZ*L_*K));M=np.float32([[1,0,dx],[0,1,dz]]);m=cv2.warpAffine((v>=L_).astype(np.uint8),M,(w,h),flags=cv2.INTER_NEAREST);cc=cv2.warpAffine(c,M,(w,h),flags=cv2.INTER_NEAREST);out[m>0]=cc[m>0]
        return out
    RELIEF=rel
    def some(k,a,b,f):
        for _ in range(k): q=rn.random()*TAU;l=RA(q)*math.sqrt(a*a+(b*b-a*a)*rn.random());f(X+math.cos(q)*l,Z+math.sin(q)*l)
    def tr(x,z):
        if GY(x,z)>1 or kind in('casino','rocks','atoll','space'): s=9+rn.random()*8;add(z,'tree',x-90,x+14,z-90,z+14,x,z,s,rn.randrange(4))
    pm=lambda x,z:add(z,'palm',x-10,x+10,z-12,z+10,x,z,rn.random()*6)
    if kind=='volcano': some(620,.5,.86,tr);some(90,.8,.96,pm)
    fl_=lambda x0,x1,z0,z1,c:add(-4e5,'flat',X+x0,X+x1,Z+z0,Z+z1,[(X+x0,Z+z0),(X+x1,Z+z0),(X+x1,Z+z1),(X+x0,Z+z1)],c)
    if kind=='strip':
        fl_(-1110,1110,-92,-32,(196,192,182));fl_(-1050,1050,-85,-39,(112,116,122));fl_(-1008,1008,10,26,(150,152,156));fl_(-300,330,26,86,(206,204,198));fl_(-420,700,100,109,(140,142,146))
        for c in(-1000,-420,420,1000): fl_(c-8,c+8,-39,10,(150,152,156))
        for x in range(-840,841,56): fl_(x-16,x+16,-63.5,-60.5,(255,255,250))
        for s in(-1,1): [fl_(s*1024-17,s*1024+17,-62-20.6+k*5.5,-62-18+k*5.5,(255,255,250)) for k in range(8)]
        ext(rect(X+16,Z+93,116,21),9,(150,190,206),W,fl=2);ext(rect(X+16,Z+93,60,15),16,(232,98,44),(236,120,70),y0=9,key=Z+94)
        cyl(X-110,Z+97,4,26,W,W);cyl(X-110,Z+97,6.6,34,(90,130,150),W,y0=26,key=Z+98)
        for x,c in((410,(70,120,160)),(466,(186,74,52)),(522,(92,132,96))): ext(rect(X+x,Z+66,48,40),11,(214,218,220),c,ridge=[(X+x,Z+46),(X+x,Z+86)],rh=6)
        for x in(600,616,632): cyl(X+x,Z+78,6.4,8,W,(224,226,228))
        for x in(-196,-142,224): add(Z+52,'plane',X+x-40,X+x+40,Z+10,Z+90,X+x,Z+52,1,34)
        for k in range(5): add(Z+46,'plane',X+36+k*18-10,X+36+k*18+10,Z+36,Z+56,X+36+k*18,Z+46,.26,9)
        for k in range(40):
            x=-440+k*29+rn.random()*9;abs(x-16)>60 and pm(X+x,Z+118)
    if kind=='dunes':
        z=float(MID(90.))+98
        for k in range(26): a=k*2.4;l=9+24*rn.random();pm(X+90+math.cos(a)*l*1.6,Z+z+math.sin(a)*l*.8)
        for u,v,q,c in((-34,-4,7,W),(34,4,6,(206,70,50)),(52,-8,5,(60,120,160))): cone(X+90+u,Z+z+v,q*1.3,0,q*1.3,c,8)
        for k in range(6): x=640+k*4.4;ln([(X+x,Z+float(MID(640.))+80,.2),(X+x,Z+float(MID(640.))+80,3.4)],(110,88,66),1.2,Z+400)
    if kind in('taiga','dark'):
        def fir(x,z):
            g=GY(x,z);u,v=x-X,z-Z
            if g<1 or (math.hypot(u-60,v-330)<62 if kind=='taiga' else math.hypot(u-60,v-205)<26 or math.hypot(u+150,v-40)<34): return
            s=(14+rn.random()*11)*(1 if kind=='taiga' else .9);c=((44,104,66),(36,92,60),(58,118,70),(48,98,58))[rn.randrange(4)] if kind=='taiga' else ((44,62,54),(54,66,58),(60,58,56))[rn.randrange(3)];cone(x,z,s*.21,1,s,c,7)
        some(1050 if kind=='taiga' else 190,0,.94,fir)
    if kind=='taiga':
        for x,z,w_,d_,h_,rh in((54,314,13,9.5,4,4),(86,324,7,6,3,2.6)): ext(rect(X+x,Z+z,w_,d_),h_,(178,126,78),(112,92,74),ridge=[(X+x-w_/2,Z+z),(X+x+w_/2,Z+z)],rh=rh)
        ext(rect(X+60,Z+float(RA(1.44))+2,4,40),1.6,(150,120,88),(196,164,124),fl=0)
    if kind=='dark':
        ext(rect(X+60,Z+205,10,8.6),12,(74,64,58),(46,42,42),ridge=[(X+55,Z+205),(X+65,Z+205)],rh=6,fl=0)
        for k in range(11): a=k/11*TAU;ext(rect(X-150+math.cos(a)*24,Z+40+math.sin(a)*24,3,1.8,a+1.57),8,(96,98,98),(120,122,122),fl=0)
        ext(rect(X-150,Z+40,2.6,.8),9.4,(16,18,20),(16,18,20),y0=1.6,fl=0);ln([(X-30,Z-130,0),(X-28,Z-130,52)],(150,84,70),1.8,Z-129);ext(rect(X-34,Z-14,11,14),4.4,(128,128,122),(110,118,102),fl=0);ext(rect(X+20,Z+float(RA(1.52))+4,3.4,40),1.6,(92,84,76),(116,106,94),fl=0)
        for k in range(70):
            a=rn.random()*TAU
            if abs(math.cos(a)*300-20)<24 and math.sin(a)>0: continue
            m=float(RA(a))-4-22*rn.random();q_=2+rn.random()*(9 if math.sin(a)<-.25 else 3);ext(rect(X+math.cos(a)*m,Z+math.sin(a)*m,q_*1.6,q_*1.3,a),q_,(66,66,70),(88,88,92),fl=0)
    if kind=='super':
        WAY=[[(414,178),(362,161),(310,139),(236,108),(152,62),(92,34)],[(236,108),(226,20),(206,-80),(176,-152)],[(206,-80),(290,-118),(366,-138)],[(92,34),(56,100),(-20,168),(-120,196)],[(92,34),(26,66),(-34,20),(-76,-32),(-102,-76)],[(176,-152),(150,-176),(136,-194)]]
        LAY.append((UU([LineString([(X+a,Z+b) for a,b in w]).buffer(3.4) for w in WAY]),(196,160,116)))
        bad=UU([LineString(w).buffer(13) for w in WAY]+[Point(310,139).buffer(34),Point(14,-14).buffer(78),Point(168,-186).buffer(24),Point(120,205).buffer(36)])
        def umb(x,z):
            if GY(x,z)<1.6 or bad.contains(Point(x-X,z-Z)): return
            q=rn.randrange(10);c=((74,142,82),(98,160,78),(60,134,104),(236,150,184),(244,182,120))[(0,1,2,0,3,1,2,0,4,3)[q]];t=10+5*rn.random();cone(x,z,.9,0,t*.7,(134,108,86),5);cyl(x,z,t*.46,t*.2,c,tuple(min(255,int(v*1.1)) for v in c),y0=t*.68,key=z+.6)
        def leaf(x,z):
            if not bad.contains(Point(x-X,z-Z)): tr(x,z)
        some(620,0,.92,leaf);some(330,0,.92,umb)
        C0,S0=.851,.526
        for j,(d_,m_) in enumerate(((72,1),(87,2),(102,3),(117,4),(132,5),(147,6),(162,6),(178,5),(194,4))):
            for i in range(m_):
                o=(i-(m_-1)/2)*14.4+4*math.sin(j*2.1);u_,v_=X-110+C0*d_-S0*o,Z-90+S0*d_+C0*o;cyl(u_,v_,8,1.6,(236,220,190),(88,208,224) if FLAT=='x' else (250,242,222));FLAT=='x' or cyl(u_,v_,6.4,.3,(90,206,222),(88,208,224),y0=1.7,key=v_+8.6)
        gx,gz=X+168,Z-186;cyl(gx,gz,7.4,8,(150,146,132),(172,166,150));cyl(gx,gz,4.8,9,(172,166,150),(176,170,154),y0=8,key=gz+1);cyl(gx,gz,4.6,1.6,(104,142,82),(112,152,88),y0=17,key=gz+2)
        a=-.34;m=float(RA(a))-16;gx,gz=X+math.cos(a)*m,Z+math.sin(a)*m;c_,s_=math.cos(a+.5),math.sin(a+.5)
        for i in range(14):
            t0,t1=i/14*math.pi,(i+1)/14*math.pi;ln([(gx-c_*math.cos(t)*21,gz-s_*math.cos(t)*21,math.sin(t)**.7*30) for t in(t0,t1)],(208,188,156),7.4-2*math.sin(t0),gz)
        cx_,cz_=X+310,Z+139;ca,sa=math.cos(.42),math.sin(.42);Pq=lambda u,v:(cx_+ca*u-sa*v,cz_+sa*u+ca*v)
        for u,v,w_,d_,h_,c in((-7,13,9.2,5.4,3.2,(216,208,186)),(5,-15,2.6,6.4,2.8,(240,110,30)),(-5,-17.5,2.6,6.4,2.8,(226,224,216)),(14,-12,2.6,2.4,1.6,(178,142,92)),(10,3.6,2.4,1,.8,(190,150,100))): q=Pq(u,v);ext(rect(*q,w_,d_,.42),h_,c,tuple(min(255,int(v*1.1)) for v in c),fl=0)
        for u,v,r_ in((-20,9,2.4),(-15,17,2.6),(-20,-9,2.4),(-14,-17,2.6),(-6,21,2.4)): q=Pq(u,v);cone(*q,r_,0,2.2,(244,120,50),10)
        q=Pq(-1,-7);ln([(*q,0),(*q,15)],(236,120,60),1.2,q[1]);q=Pq(30,9);ext(rect(*q,.6,10.4,.42),5,(32,92,88),(40,110,104),y0=2,fl=0)
        m=float(RA(.42));ext(rect(X+ca*(m+8),Z+sa*(m+8),36,4,.42),1.6,(150,120,88),(196,164,124),fl=0)
        q=(X+ca*560,Z+sa*560);cone(*q,2,0,5,(250,190,40),8)
    if kind in('super','wise'):
        def hut_(x,z,a,s=3.6): q=rect(X+x,Z+z,s*2,s*1.7,a);ext(q,2.6,(188,146,96),(214,178,112),fl=0);cone(X+x,Z+z,s*1.35,2.6,5.4,(206,170,104),8,Z+z+1)
    if kind=='super': hut_(126,-206,1.2)
    if kind=='wise':
        WAY=[[(284,202),(224,158),(160,104),(118,76)],[(108,74),(52,104),(-4,122),(-42,128)],[(104,62),(60,0),(34,-50),(50,-104),(10,-152),(-34,-146)],[(118,62),(150,20),(178,-22)],[(-76,132),(-130,142),(-180,138),(-226,137)],[(150,100),(140,150),(134,196)]]
        LAY.append((UU([LineString([(X+a,Z+b) for a,b in w]).buffer(3) for w in WAY]),(196,160,116)))
        LAY.append((Point(X+110,Z+70).buffer(34),(206,184,136)))
        bad=UU([LineString(w).buffer(9) for w in WAY]+[Point(110,70).buffer(50),Point(-60,130).buffer(17),Point(-50,-140).buffer(13),Point(190,-40).buffer(24),Point(-214,128).buffer(11),Point(134,226).buffer(18)])
        def leaf(x,z):
            if not bad.contains(Point(x-X,z-Z)): tr(x,z)
        some(700,0,.9,leaf);some(90,.84,.97,pm)
        for k in range(14):
            a=k/14*TAU+.12;l=35+5*math.sin(k*2.3);x,z=110+math.cos(a)*l,70+math.sin(a)*l
            if math.hypot(x-84,z-22)<17 or UU([LineString(w) for w in WAY]).distance(Point(x,z))<7.5: continue
            hut_(x,z,a,3.3)
        q=rect(X+84,Z+22,19,11,1.05);m=lambda i,j:((q[i][0]+q[j][0])/2,(q[i][1]+q[j][1])/2);ext(q,3.2,(188,146,96),(196,154,92),ridge=[m(3,0),m(1,2)],rh=6,fl=0)
        for k in range(6): a=-2.5+k*.83;ext(rect(X-60+math.cos(a)*11.5,Z+130+math.sin(a)*11.5,1.2,2.4,a),3,(160,152,140),(180,172,158),fl=0)
        cyl(X-50,Z-140,8.8,2,(170,160,142),(186,176,158));cyl(X-50,Z-140,3.1,3,(176,166,150),(88,200,214),y0=2,key=Z-139)
        gx,gz=X-214,Z+128;cyl(gx,gz,2.6,2.8,(150,146,132),(172,166,150));cyl(gx,gz,1.6,2.6,(172,166,150),(176,170,154),y0=2.8,key=gz+1)
        for i in range(-3,4):
            for j in range(-3,4): ext(rect(X+190+i*5,Z-40+j*4.6,3.6,2.6),.7,(110,84,58),(104,152,70),fl=0)
        m=float(RA(.62));ext(rect(X+math.cos(.62)*(m+8),Z+math.sin(.62)*(m+8),36,4,.62),1.6,(150,120,88),(196,164,124),fl=0)
    if kind=='hill': some(1900,0,.88,tr);some(110,.82,.96,pm)
    if kind=='atoll':
        some(420,.68,.94,pm)
        for k in range(9): a=k*.13+.4;x,z=X+math.cos(a)*R*.56,Z+math.sin(a)*R*.56;ext(rect(x,z,8,8,a),4,(206,176,130),(180,140,90));cone(x,z,8,4,9,(186,146,92),8)
    if kind=='rocks':
        some(120,.2,.9,tr)
        for x,z,w_,h_ in((-90,-30,62,168),(55,-70,48,132),(40,95,54,108),(-60,120,26,48),(135,20,24,38)):
            for k in range(9): f=1-k/9*.72;a=[w_*f*(.84+.3*(math.sin(i*2.7+x)*.5+.5)) for i in range(11)];ext([(X+x+k*w_*.012+a[i]*math.cos(i*TAU/11),Z+z+a[i]*math.sin(i*TAU/11)) for i in range(11)],h_*(k+1)/9,(150+k%2*8,144,130),(120,156,92) if k>6 else (160,154,140),y0=h_*k/9,key=Z+z+k*.1,fl=0)
    if kind=='light': some(170,.2,.84,tr);some(30,.82,.95,pm);cyl(X,Z,8,4,(206,200,188),W);[cyl(X,Z,6-i*.3,4+(i+1)*7,(206,60,48) if i%2 else W,W,4+i*7,key=Z+10+i) for i in range(8)];dm(X,Z,4.4,61,(255,226,120),Z+30);ext(rect(X+22,Z+6,16,10),8,W,(190,96,72),ridge=[(X+14,Z+6),(X+30,Z+6)],rh=4)
    if kind=='village':
        C_=[(206,96,70),(70,130,160),(236,196,90),(120,160,110),(238,236,226),(196,120,150)]
        def hs(x,z): a=math.atan2(z-Z,x-X);q=rect(x,z,14,11,a);m=lambda i,j:((q[i][0]+q[j][0])/2,(q[i][1]+q[j][1])/2);ext(q,8,C_[rn.randrange(6)],(214,110,78),ridge=[m(3,0),m(1,2)],rh=4)
        some(110,.25,.86,hs);some(260,.1,.92,tr)
    if kind=='casino':
        ext(rect(X,Z,96,60),24,(150,60,70),(226,186,90));dm(X,Z,14,24,(240,206,110))
        for x,z,w_,d_,h_ in((-150,40,84,26,118),(150,40,84,26,146),(0,150,90,26,176),(-120,-150,70,24,62),(130,-150,70,24,74)): ext(rect(X+x,Z+z,w_,d_),h_,(240,228,208),(120,170,200),fl=2)
        add(-4e5,'flat',X-40,X+40,Z-115,Z-50,rect(X,Z-83,72,54),(96,206,228));some(240,.3,.95,pm);some(120,.55,.88,tr)
    if kind=='space':
        ext(rect(X,Z,90,90),6,(190,190,184),(176,176,172));cyl(X,Z,7,90,W,W,6,key=Z+20);cone(X,Z,7,90,116,(214,70,40),14,Z+21);[cyl(X+e,Z+f,3.4,40,W,(214,70,40),6,key=Z+19+f*.01) for e,f in((-8,-6),(8,-6),(8,7),(-8,7))];ln([(X+26,Z,6),(X+26,Z,128)],(190,80,54),5,Z+22);ln([(X+26,Z,96),(X+6,Z,96)],(190,80,54),2.4,Z+23)
        ext(rect(X-190,Z+60,90,70),46,(214,218,222),(150,170,186));ext(rect(X-150,Z-120,60,30),14,W,(140,160,176));cyl(X+190,Z+110,24,22,(236,238,240),W);dm(X+190,Z+110,24,22,(236,240,244));add(-4e5,'flat',X-200,X+10,Z-20,Z+20,rect(X-95,Z,190,14),(206,204,198));some(160,.6,.9,tr)
    if kind=='farm':
        G_=(96,164,76);GD=(66,124,56);T_=(250,248,236);A3=lambda s,f:(X+s,Z+275+f)
        # the gate: cheeks, snout over the channel, eyes, teeth
        for s in(-1,1): ext(rect(X+s*27,Z+278,10,30),17,GD,GD,key=Z+279);ext(rect(X+s*23,Z+322,6,56),3.4,G_,(224,110,104),key=Z+322);[cone(X+s*23,Z+300+k*8,1.6,3.4,7,T_,6,Z+330+k*8) for k in range(6)]
        ext(rect(X,Z+282,46,24),32,G_,G_,y0=15,key=Z+300);ext(rect(X,Z+311,31,36),24,G_,GD,y0=16.4,key=Z+301);ext(rect(X,Z+334,25,14),26,G_,G_,y0=17.4,key=Z+302)
        for s in(-1,1): cyl(X+s*13,Z+286,5,40,(252,210,60),GD,y0=32,key=Z+303)
        ext(rect(X,Z+276,44,1.4),54,(255,226,80),(20,90,44),y0=44,key=Z+304)
        # stands, dome, cafe, pools, bridge
        for t in range(6):
            a=[(X+math.cos(q)*(84+t*3.4),Z+math.sin(q)*(84+t*3.4)) for q in np.linspace(-.6,.6,12)];b_=[(X+math.cos(q)*(87.4+t*3.4),Z+math.sin(q)*(87.4+t*3.4)) for q in np.linspace(.6,-.6,12)];ext(a+b_,3.4+t*1.6,(214,208,196),(70,150,104) if t%2 else (240,240,236),key=Z-90+t*.1)
        dm(X-110,Z+58,15,2,(150,206,206));ext(rect(X-138,Z+58,34,20),7,W,(130,180,140));ext(rect(X-124,Z-58,28,34),6.4,(238,216,172),(206,80,58));[cone(X-98-k%2*7,Z-44-(k>>1)*8,2.4,2.2,3.4,(238,200,80) if k%3 else (214,80,60),8) for k in range(8)]
        for k in range(8): x,z=X-(188 if k<4 else 242),Z+96-k%4*48;ext(rect(x,z,44,34),1.4,(220,212,196),(116,170,130))
        for u in range(-36,37,8): ext(rect(X+u,Z-222,8,3.4),13.4,(176,134,90),(196,154,108),y0=12.6,key=Z-222)
        for s in(-1,1): ext(rect(X+s*40,Z-222,3,5),25,(130,96,66),(150,112,80))
        for k in range(26): q=k/26*TAU;x,z=X+math.cos(q)*57,Z+math.sin(q)*57;(abs(x-X)>24) and ext(rect(x,z,5,1.3,q+k),1.2,(70,84,50),(84,100,58))
        fr=lambda f:(lambda x,z:f(x,z) if abs(x-X)>34 and math.hypot(x-X,z-Z)>112 and not(X-268<x<X-84 and abs(z-Z)<120) else None);some(230,.36,.92,fr(pm));some(150,.34,.86,fr(tr))
    if kind=='old':
        G_=(150,158,132);GD=(116,126,104);BR=(178,96,76)
        for s in(-1,1): ext(rect(X+s*27,Z+264,10,30),17,GD,GD,key=Z+265);ext(rect(X+s*23,Z+308,6,56),3.4,G_,(156,128,118),key=Z+308)
        ext(rect(X,Z+268,46,24),32,G_,G_,y0=15,key=Z+286);ext(rect(X,Z+297,31,36),24,G_,GD,y0=16.4,key=Z+287);ext(rect(X,Z+320,25,14),26,G_,G_,y0=17.4,key=Z+288)
        for s in(-1,1): cyl(X+s*13,Z+272,5,40,(170,150,90),GD,y0=32,key=Z+289)
        ext(rect(X,Z+262,44,1.4),54,(216,206,168),(90,88,72),y0=44,key=Z+290)
        ext(rect(X,Z-106,66,30),12,BR,(160,82,62),ridge=[(X-33,Z-106),(X+33,Z-106)],rh=5);[ext(rect(X+s*42,Z-109,20,22),8,BR,(160,82,62)) for s in(-1,1)];ext(rect(X,Z-88,35,8),12,W,W);ext(rect(X,Z-70,27,6),2.6,(110,106,98),(236,228,204))
        for k in range(6): ext(rect(X+98+k%2*24,Z+64-(k>>1)*30,16,13),4.6,(170,104,70),(150,140,120))
        for k in range(4): ext(rect(X-104-k%2*40,Z+10-(k>>1)*38,34,28),1.2,(178,176,162),(170,160,138))
        cyl(X-80,Z+66,1,20,(150,90,60),(150,90,60));cyl(X-80,Z+66,7,29,(170,120,90),(150,90,60),y0=20);ext(rect(X+100,Z-52,28,18),6,(140,124,104),(150,96,66),ridge=[(X+86,Z-52),(X+114,Z-52)],rh=5)
        fr=lambda f:(lambda x,z:f(x,z) if abs(x-X)>34 and math.hypot(x-X,z-Z)>92 and not(abs(z-Z)<80 and abs(x-X)<150) and not(Z-130<z<Z and abs(x-X)<60) else None);some(80,.42,.93,fr(pm));some(330,.34,.92,fr(tr))
    if kind=='dacha':
        D=json.load(open(S+'cg/dacha.json'));RC=[(150,152,148),(140,143,140),(150,98,74),(160,160,152),(112,126,110),(146,148,142),(132,92,78)];WC=[(140,118,90),(156,128,92),(122,108,94),(120,134,106),(112,132,142),(164,142,98),(134,98,80)];T_=[]
        for k_,w_,P_ in D['roads']:
            l=LineString([(X+a,Z+b) for a,b in P_]).buffer(w_+1.2);add(-4e5,'flat',X-400,X+400,Z-400,Z+400,list(l.exterior.coords),(158,134,102));[add(-4e5+1,'flat',X-400,X+400,Z-400,Z+400,list(i.coords),(164,180,104)) for i in l.interiors]
        for k,x,z,fx,fz,dry,sh,tip in D['homes']:
            l=math.hypot(fx,fz);fx/=l;fz/=l;q_=lambda u,v:(X+x+u*fz+v*fx,Z+z-u*fx+v*fz);an=math.atan2(fz,fx);rr=random.Random(k*7)
            g1=[q_(u,v) for u,v in((-12,-26),(12,-26),(12,20),(-12,20))];add(-3.9e5,'flat',X-400,X+400,Z-400,Z+400,g1,[(150,170,92),(172,178,106),(158,166,98)][k%3])
            for a_,b_ in((g1[0],g1[1]),(g1[1],g1[2])): ln([(*a_,.6),(*b_,.6)],[(150,140,122),(132,118,100),(140,142,138)][k%3],1,(a_[1]+b_[1])/2-3)
            b0=q_(-6,-20);add(-3.8e5,'flat',X-400,X+400,Z-400,Z+400,rect(*b0,7,8,an),(132,104,76))
            e0=(q_(0,-4.4),q_(0,4.4));ext(rect(X+x,Z+z,8.6,6.2,an),3.4,WC[k%7],RC[(k*3)%7],ridge=list(e0),rh=3)
            if k%3!=2: p_=q_(-8.3,12.6);ext(rect(*p_,3.4,4.6,an),2.4,(150,124,90),RC[(k+2)%7],fl=0)
            if k%4!=2: p_=q_(9.7,-7.4);ext(rect(*p_,3,2.4,an),2.2,(140,130,114),(146,148,142),fl=0)
            if not dry and k%11!=7: p_=[q_(u,v) for u,v in((.4,sh-13),(2.8,sh-13),(2.8,sh+tip),(.4,sh+tip))];add(-3.7e5,'plank',X-400,X+400,Z-400,Z+400,p_)
            T_+=[q_(0,0),q_(0,-15),q_(0,12)]
        for x,z,a,l in D['jet']: m=(X+x+math.cos(a)*l/2,Z+z+math.sin(a)*l/2);add(-3.6e5,'plank',X-400,X+400,Z-400,Z+400,rect(*m,l,4,a))
        for x,z,c in((24,-186,(190,188,174)),(-26,-186,(140,118,90))): ext(rect(X+x,Z+z,8,12),3.6,c,(150,152,148) if x>0 else (150,98,74),ridge=[(X+x,Z+z-6),(X+x,Z+z+6)],rh=2.4)
        cyl(X-60,Z-214,1.6,14,(188,194,196),(188,194,196));cyl(X-60,Z-214,3,20,(196,200,202),(150,98,74),y0=14)
        fl_(-247,-217,-44,4,(140,176,92));fl_(203,233,26,70,(136,106,78))
        for u,v in((-206,108),(-190,126),(-182,104),(-210,130)): cone(X+u,Z+v,2.8,0,3.6,(222,190,104),8)
        for u,v in D['fr']: add(Z+v,'tree',X+u-60,X+u+14,Z+v-60,Z+v+14,X+u,Z+v,6+rn.random()*2,rn.randrange(4))
        RD=[LineString([(X+a,Z+b) for a,b in P_]) for _,_,P_ in D['roads']]
        def tb(x,z):
            u,v=x-X,z-Z
            if GY(x,z)<1.2 or any(math.hypot(x-a,z-b)<15 for a,b in T_) or any(q.distance(Point(x,z))<5 for q in RD) or abs(u+232)<22 and abs(v+20)<30 or abs(u-218)<22 and abs(v-48)<30 or abs(u)<36 and -210<v<-160: return
            if rn.random()<.2: cone(x,z,2.6,1,15+rn.random()*5,(52,106,66),7)
            else: tr(x,z)
        some(620,.3,.96,tb)
    if kind=='ice':
        IC=(196,226,240);SN=(250,253,255)
        for k in range(64):
            a=k/64*TAU;d=abs(math.atan2(math.sin(a-1.45),math.cos(a-1.45)))
            if d<.85: continue
            m=float(RA(a))-20;w_=20+rn.random()*8;ext(ngon(X+math.cos(a)*m,Z+math.sin(a)*m,w_,7,1,rn.random()),(12+rn.random()*20)*min(1,max(.35,(d-.8)*2)),IC,SN)
        for x,z,q_,h_ in((-250,655,34,38),(330,700,42,52),(560,420,36,44),(-560,330,40,47),(-430,-560,46,58),(470,-480,38,36)):
            if abs(x)+q_<HW and abs(z)+q_<HW: [ext(ngon(X+x,Z+z,q_*(1-.26*j),8,1,x+j),h_*(j+1)/3,IC,SN,y0=h_*j/3,key=Z+z+j) for j in range(3)]
        for k in range(20): q=.55+2.2*rn.random();l=575+190*rn.random();add(-4e5,'flat',X-HW,X+HW,Z+l*math.sin(q)-12,Z+l*math.sin(q)+12,ngon(X+math.cos(q)*l,Z+math.sin(q)*l,6+rn.random()*5,8),SN)
        ext(rect(X+70,Z+418,40,11),8,(214,76,58),W);ext(rect(X+38,Z+404,14,22),8,(240,166,60),W);ext(rect(X+102,Z+402,14,26),8,(240,166,60),W);dm(X+102,Z+398,5.4,9,W);ln([(X+38,Z+398,8),(X+38,Z+398,31)],(206,70,50),1.4,Z+430)
        for x,z,q_ in((-92,452,5),(-112,440,4.4),(-76,436,4),(-104,466,4)): dm(X+x,Z+z,q_,.4,(226,240,248))
        for j in range(5): cone(X-34,Z+466,8.6-j*1.5,3+j*4.2,11+j*4.2,(48,134,80),12,Z+466+j*.1)
        dm(X-34,Z+466,1.4,27,(255,210,60),Z+470);ext(rect(X-34,Z+479,20,.8),6.4,(196,40,40),(196,40,40),y0=2.6)
        for k in range(50): q=1.45+(rn.random()-.5)*1.5;m=float(RA(q))-5-36*rn.random();ext(rect(X+math.cos(q)*m,Z+math.sin(q)*m,2.6,1,rn.random()*6),1,(118,124,132),(132,138,146),fl=0)
    DF=None
    if FLAT=='x': return dict(X=X,Z=Z,HW=HW,H=H,IT=IT)
    f=S+f'cg/i{n}{int(bool(FLAT))}.png';tile((X0,Z0,X0+WX,Z0+WZ,f));from PIL import Image;b=Image.open(f).convert('RGB');q=1100 if LONG else min(720,round(2*HW*.5));b=b.resize((q,q),Image.LANCZOS)
    if kind=='strip':
        t=(np.arange(q)+.5)/q*2*HW-HW;xx,zz=np.meshgrid(t,t);A_=(ss(-95,-20,inn_(xx,zz))*255).astype(np.uint8);b.putalpha(Image.fromarray(A_))
    b.save(S+f'g/c/{"j" if FLAT else "i"}{n}.webp','WEBP',quality=80,method=5);return n,q,round(HW,1)
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='isl':
    with Pool(1 if len(sys.argv)==3 else 3) as p: print(p.map(one,[int(v) for v in sys.argv[2:]] or range(18),chunksize=1))
