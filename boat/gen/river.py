# The Port river: a straight narrow canal beside the Ocean avenue, from the harbour to the Central canal. Starts from base4/.
import json,math,random,numpy as np
from shapely.geometry import Polygon,box
from PIL import Image
S='/tmp/claude-0/s/474825245842/scratchpad/';J=json.load(open(S+'base4/wtn.json'));R=J['H']['raw']
Xw,Xe,Zn,Zs=1060,1076,43,620;XC=(Xw+Xe)/2;ZB=[[200,7.4],[380,7.4],[560,7.4]];ZF=[52,606]
n=len(R['h']);off=np.concatenate([[0],np.cumsum(R['n'])])
for i in (5490,5491):   # the tower at the corner of the two canals steps back from the water
    for k in range(off[i],off[i+1]): R['X'][2*k]=int(round(R['X'][2*k]-170))
L=[]
for l in J['lot']:
    if l[:2]==[1039,149]: l=[1034,*l[1:]]
    if l[0]+l[2]/2>Xw-6 and l[0]-l[2]/2<Xe+4 and Zn<l[1]<Zs: print('lot out',l);continue
    L.append(l)
J['lot']=L
near=lambda z,d:any(abs(z-a)<w+d for a,w in ZB) or any(abs(z-a)<d+2.5 for a in ZF)
bad=lambda x,z:Xw-9<x<Xe+7 and Zn-8<z<Zs+3
r=random.Random(21);cell=lambda x,z:(math.floor(x/256),math.floor(-z/256))
def refit(ik,k,f,add=()):
    M={};cut=0
    for cx,cz,q,m in J[ik]:
        for t in J[k][q:q+m]:
            if f(cx*256+t[0],-(cz*256+t[1])): cut+=1
            else: M.setdefault((cx,cz),[]).append(t)
    for x,z,*e in add: c=cell(x,z);M.setdefault(c,[]).append([round(x-c[0]*256,1),round(-z-c[1]*256,1),*e])
    I=[];T=[]
    for c in sorted(M): I.append([c[0],c[1],len(T),len(M[c])]);T+=M[c]
    J[ik]=I;J[k]=T;print(k,'-',cut,'+',len(add))
new=[(Xw-4.6,z,r.choice((0,0,3)),5.6+r.random()*1.6,r.randrange(64)) for z in np.arange(66,575,12.) if not near(z,5)]
refit('ti','t',bad,new);refit('ci','c',bad);J['pl']=[p for p in J['pl'] if not bad(p[0],p[1])]
# the stone edge of the Central canal opens; two new edges, the normal looks at the water
E=[]
for l in J['edge']:
    if l[0][1]==Zn and l[-1][1]==Zn and l[0][0]<Xw<l[-1][0]:
        a,b=l[0][0],l[-1][0]
        for p,q in((a,Xw),(Xe,b)): m=math.ceil((q-p)/12);E.append([[round(p+(q-p)*i/m,2),Zn,0,-1] for i in range(m+1)])
    else: E.append(l)
for x,nx in((Xw,1),(Xe,-1)): m=math.ceil((Zs-Zn)/12);E.append([[x,round(Zn+(Zs-Zn)*i/m,2),nx,0] for i in range(m+1)])
J['edge']=E
J['river']=dict(x0=Xw,x1=Xe,z0=Zn,z1=Zs,br=ZB,fb=ZF)
json.dump(J,open(S+'g/d/wtn.json','w'),separators=(',',':'),ensure_ascii=False)
wat=box(Xw-3,Zn,Xe+2,Zs);B=[];raw=R
for cx,cz,s,m in J['H']['cells']:
    for i in range(s,s+m):
        P=Polygon([(cx*256+raw['X'][2*k]/10,-(cz*256+raw['X'][2*k+1]/10)) for k in range(off[i],off[i+1])]).buffer(0);B.append((i,P))
        if P.intersects(wat): print('IN WATER house',i,P.bounds)
T=[P for i,P in B if i==5490][0]
for i,P in B:
    if i not in(5490,5491) and P.intersects(T): print('overlap house',i,P.bounds)
for l in J['lot']:
    q=box(l[0]-l[2]/2,l[1]-l[3]/2,l[0]+l[2]/2,l[1]+l[3]/2)
    if q.intersects(T) or q.intersects(wat): print('overlap lot',l)
# mask of the water
SH=12288;M=2048;im=np.array(Image.open(S+'base4/wtn_sea.webp').convert('RGB'));v=im[...,0].astype(float)*256+im[...,1];D=(v/65535)**2*1600;px=lambda x:(x+SH/2)/SH*M-.5
i0,i1,j0,j1=int(px(1020)),int(px(1116)),int(px(20)),int(px(650));xx,zz=np.meshgrid((np.arange(i0,i1)+.5)/M*SH-SH/2,(np.arange(j0,j1)+.5)/M*SH-SH/2)
sd=np.minimum(np.minimum(xx-Xw,Xe-xx),np.minimum(zz-20,650-zz));old=D[j0:j1,i0:i1];D[j0:j1,i0:i1]=np.maximum(old,np.where(sd>-6,np.clip(9+sd*1.0,0,1600),0))
V=np.round(np.sqrt(D/1600)*65535).astype(np.uint16);o=np.dstack([V>>8,V&255,im[...,2]]).astype(np.uint8);im2=im.copy();im2[j0:j1,i0:i1]=o[j0:j1,i0:i1];Image.fromarray(im2).save(S+'g/m/wtn_sea.webp',lossless=True,quality=90,method=5)
at=lambda x,z:(lambda u,w:(lambda i,j,f,g:(np.sqrt(D[j,i])*(1-f)*(1-g)+np.sqrt(D[j,i+1])*f*(1-g)+np.sqrt(D[j+1,i])*(1-f)*g+np.sqrt(D[j+1,i+1])*f*g)**2)(int(u),int(w),u%1,w%1))(px(x),px(z))
print('middle',round(min(at(XC,z) for z in np.arange(30,660,3)),1),'across',[(x,round(at(x,300),1)) for x in(1057,1059,1060,1061,1062,1064,1068,1072,1074,1075,1076,1077,1079)],'mouths',[round(at(1068,z),1) for z in(25,36,43,50,610,620,630,645,665)])
