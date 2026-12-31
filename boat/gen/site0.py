exec(open('/tmp/claude-0/s/474825245842/scratchpad/occ.py').read().replace("pub/d/wtn.json","base2/wtn.json").replace("pub/m/wtn_map.webp","base2/wtn_map.webp"))
for x,z,w,d,*_ in J['lot']: cv2.rectangle(occ,px(x-w/2-5,z-d/2-5),px(x+w/2+5,z+d/2+5),1,-1)
for a in [(x,585,20,26) for x in range(516,1452,20)]+[(x,-1088,18,28) for x in(470,492,514,672,694,716,738,905,927,949,1060,1082)]+[(467,695,64,100),(1175,-1092,84,52),(466,905,50,104),(594,-1090,96,46),(822,-1090,102,46),(-41,1130,500,60)]: cv2.rectangle(occ,px(a[0]-a[2]/2,a[1]-a[3]/2),px(a[0]+a[2]/2,a[1]+a[3]/2),1,-1)
a=cv2.imread(S+'g/m/wtn_sea.webp')[...,::-1].astype(float);D=((a[...,0]*256+a[...,1])/65535)**2*1600
def sd(x,z):
    u=(x/12288+.5)*2048-.5;v=(z/12288+.5)*2048-.5;i,j=int(u),int(v);f,t=u-i,v-j;q=lambda i,j:D[j,i]**.5
    return ((q(i,j)*(1-f)+q(i+1,j)*f)*(1-t)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*t)**2
X=np.tile(np.arange(W)/K+X0,(H,1)).astype('f4');Z=np.tile((np.arange(H)/K+Z0)[:,None],(1,W)).astype('f4')
SD=cv2.remap(D.astype('f4'),(X/12288+.5)*2048-.5,(Z/12288+.5)*2048-.5,cv2.INTER_LINEAR)
land2=SD<7;free=(land2&(occ==0)&land).astype(np.uint8)
