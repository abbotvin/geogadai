# geometry of the plan, once, into a pickle
import pickle,os,sys,time,shapely
t=time.time();os.chdir('/home/user/geogadai/boat/gen')
exec(open('make.py').read().split("if 'data' in what:")[0].replace("what=sys.argv[1:] or ['data','sea','map']",""))
U=unary_union
g=dict(land=land,main=main,isl=islets,beach_zone=beach_zone,park=U(PARK),pool=U(POOL),paths=paths,rs=rs,rw=rw,plaza=U(PLAZA),lmp=LMP,river=river,pond=pond,air=[(n,q) for n,q,c in AIRP],basin=basin)
pickle.dump({k:(shapely.to_wkb(v) if hasattr(v,'geom_type') else {a:shapely.to_wkb(b) for a,b in v.items()} if isinstance(v,dict) else [(a,shapely.to_wkb(b)) for a,b in v]) for k,v in g.items()},open('/tmp/claude-0/s/474825245842/scratchpad/cg/geo.pkl','wb'));print('ok',round(time.time()-t))
