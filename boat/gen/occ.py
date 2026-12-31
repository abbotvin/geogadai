import json,numpy as np,cv2,math
S='/tmp/claude-0/s/474825245842/scratchpad/'
J=json.load(open(S+'pub/d/wtn.json'));R=J['H']['raw']
M=4.0;X0,X1,Z0,Z1=-3700,3300,-2800,2400;W=int((X1-X0)/M*2);H=int((Z1-Z0)/M*2);K=2/M # 2 m a cell
px=lambda x,z:(int(round((x-X0)*K)),int(round((z-Z0)*K)))
im=cv2.imread(S+'pub/m/wtn_map.webp');kM=.30
xs=(np.arange(W)/K+X0+4800)*kM;zs=(np.arange(H)/K+Z0+3500)*kM
mp=cv2.remap(im,np.tile(xs.astype('f4'),(H,1)),np.tile(zs.astype('f4')[:,None],(1,W)),cv2.INTER_NEAREST).astype(int)
b,g,r=mp[...,0],mp[...,1],mp[...,2]
green=(g>r+4)&(g>b+25);beige=(r>215)&(g>215-6)&(b>195)&(r-b>8)&(r<240);sand=(r>225)&(g>205)&(b<195)
occ=np.zeros((H,W),np.uint8);tall=np.zeros((H,W),np.float32)
# buildings
cb=J['H'].get('cells') or R.get('cb');
hh=R['h'];nn=R['n'];Xr=R['X'];off=np.concatenate([[0],np.cumsum(nn)])
for (cx,cz,s,n) in J['H']['cells']:
    for i in range(s,s+n):
        P=np.array([Xr[2*k:2*k+2] for k in range(off[i],off[i+1])],float)/10;P[:,0]+=cx*256;P[:,1]+=cz*256;P[:,1]*=-1
        q=((P-[X0,Z0])*K).round().astype(int);cv2.fillPoly(occ,[q],1)
        t=np.zeros_like(tall);
for w,c,P in J['ln']: cv2.polylines(occ,[((np.array(P)-[X0,Z0])*K).round().astype(int)],False,1,max(1,int((w+5)*K)))
for s in J['sight']:
    r={'stadium':96,'opera':62,'fair':0,'market':45,'terminal':0,'tv':28,'dome':38,'church':30,'arch':22,'wheel':25,'hangar':60,'fort':50}.get(s['k'],20)
    if r: cv2.circle(occ,px(s['x'],s['z']),int(r*K),1,-1)
cv2.rectangle(occ,px(-190,925),px(330,1000),1,-1)
for x,z,k in J['hero']: cv2.circle(occ,px(x,z),int(55*K),1,-1)
land=(green|beige|sand)
free=(land&(occ==0)).astype(np.uint8)
trees=[]
for (cx,cz,s,n) in J['ti']:
    for k in range(s,s+n): t=J['t'][k];trees.append((cx*256+t[0],-(cz*256+t[1])))
