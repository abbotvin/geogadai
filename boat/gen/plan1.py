import re,json
s=open('/home/user/geogadai/boat/gen/plan.py').read()
exec(s)
import shapely
json.dump(dict(pond=[list(p) for p in pond.exterior.coords] if pond.geom_type=='Polygon' else [], river=shapely.to_wkt(river), path=[[list(c) for c in p.coords] for p in PATH]),open('/tmp/claude-0/s/474825245842/scratchpad/base/plan.json','w'))
print(pond.bounds,len(PATH))
