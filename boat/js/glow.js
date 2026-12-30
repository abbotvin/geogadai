// Light of the street lamps on the ground at night.
// w: place on the ground in metres, m: how much street or square there is, d: distance
export const GLOW=/* glsl */`
vec3 nh3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec3 glow(vec2 w,float m,float d){float fw=sqrt(length(dFdx(w))*length(dFdy(w)))+.001,s=38.*exp2(ceil(log2(max(fw*3./38.,1.))));vec2 q=w/s,c=floor(q);vec3 h=nh3(c+7.);vec2 p=(fract(q)-.5-(h.xy-.5)*.55)*s;float r=max(13.,fw*.9),k=exp(-dot(p,p)/(r*r));
  float far=smoothstep(1.5,9.,fw);vec3 L=h.z<.6?vec3(1.,.56,.2):h.z<.93?vec3(1.,.78,.5):vec3(.82,.92,1.);return L*m*(mix(.1,.02,far)+k*mix(.62,.25+h.x*h.x*1.3,far));}
`;
