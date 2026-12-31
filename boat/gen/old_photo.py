# the old photograph of Dolphin street and a piece of the old plan
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
S='/tmp/claude-0/s/474825245842/scratchpad/';r=np.random.RandomState(4)
def age(a,k=1.):
    g=cv2.cvtColor(a,cv2.COLOR_RGB2GRAY).astype(np.float32)/255;g=cv2.GaussianBlur(g,(0,0),.8);g=np.clip((g-.5)*1.12+.53,0,1);h,w=g.shape
    g+=r.normal(0,.045,g.shape)+cv2.GaussianBlur(r.normal(0,1,g.shape).astype(np.float32),(0,0),40)*1.6
    y,x=np.mgrid[0:h,0:w];v=np.hypot((x/w-.5)*1.25,(y/h-.5)*1.25);g=g*(1-.55*np.clip(v-.3,0,1)*k)+.05
    o=np.stack([g*.98+.05,g*.86+.02,g*.66],-1)
    for _ in range(int(9*k)): x0=r.randint(0,w);cv2.line(o,(x0,r.randint(0,h//2)),(x0+r.randint(-5,5),r.randint(h//2,h)),(.96,.88,.72),1,cv2.LINE_AA)
    for _ in range(int(60*k)): cv2.circle(o,(r.randint(0,w),r.randint(0,h)),r.randint(1,3),(.95,.88,.74) if r.rand()<.6 else (.3,.22,.14),-1,cv2.LINE_AA)
    return Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8))
a=cv2.imread(S+'oa.jpg')[...,::-1].copy();a=a[20:520,60:900];p=age(cv2.resize(a,(660,393),interpolation=cv2.INTER_AREA))
b=np.load(S+'cg/big_old.npy',mmap_mode='r');c=lambda x,z:(int((x+4800)*.8),int((z+3500)*.8));x0,y0=c(420,-150);x1,y1=c(2130,190);m=np.array(b[y0:y1,x0:x1]);k=660/m.shape[1];m=cv2.resize(m,(660,int(m.shape[0]*k)),interpolation=cv2.INTER_AREA);q=age(m,.5)
F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',s)
d=ImageDraw.Draw(q);T=lambda x,z:(((x+4800)*.8-x0)*k,((z+3500)*.8-y0)*k);A,B=T(560,11),T(1990,29);d.rectangle([*A,*B],outline=(150,30,20),width=3);t='УЛИЦА ДЕЛЬФИНОВ';f=F(17);w=d.textlength(t,font=f);X=(A[0]+B[0]-w)/2;Y=B[1]+5;d.rectangle([X-7,Y-1,X+w+7,Y+22],fill=(236,220,184));d.text((X,Y),t,font=f,fill=(140,28,20))
W=700;H=20+p.height+44+q.height+20;o=Image.new('RGB',(W,H),(238,228,204));n=r.normal(0,3.2,(H,W,1));o=Image.fromarray(np.clip(np.array(o)+n,0,255).astype(np.uint8));o.paste(p,(20,20));o.paste(q,(20,20+p.height+44));d=ImageDraw.Draw(o);t='Улица Дельфинов, вид на восток';f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',21);d.text(((W-d.textlength(t,font=f))/2,20+p.height+9),t,font=f,fill=(88,66,44))
o.save(S+'g/m/old.webp','WEBP',quality=78,method=6);o.save(S+'gg.jpg');print(o.size)
