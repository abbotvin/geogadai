# old photographs of the crocodile farm for the museum
import sys;sys.argv=['x','none'];S='/tmp/claude-0/s/474825245842/scratchpad/';src=open(S+'cg/old.py').read().split("if 'street'")[0];exec(src)
a=cv2.imread(S+'v1.jpg')[...,::-1];b=cv2.imread(S+'v0.jpg')[...,::-1]
P=lambda im,w,h,k=.8:age(cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA).copy(),k)
F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',s)
o=Image.fromarray(np.clip(np.full((608,700,3),(238,228,204),np.float32)+r.normal(0,3.2,(608,700,1)),0,255).astype(np.uint8));d=ImageDraw.Draw(o)
o.paste(P(b[0:400,0:640][30:370],660,350),(20,20));o.paste(P(a[0:400,640:1280][96:308,0:400],322,170),(20,408));o.paste(P(a[400:800,640:1280][170:350,170:510],322,170),(358,408))
def T(s,x,y,z): f=F(z);d.text((x-d.textlength(s,font=f)/2,y),s,font=f,fill=(88,66,44))
T('Ворота фермы, 1954 год',350,376,19);T('Лагуна',181,582,15);T('Аллигаторы на пляже',519,582,15)
o.save(S+'g/m/old3.webp','WEBP',quality=78,method=6);o.save(S+'g8.jpg');print(o.size)
