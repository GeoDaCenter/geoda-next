"""Verify an original textbook illustration in memory, never redistribute it.

Usage from the repository root: python3 tests/reference/verify_map_figure.py FILE.png
or pass --refresh to read the published PNG. Optional dependencies for this
manual check only: Pillow, NumPy, SciPy. The regular chapter gate is offline.
"""
import sys
from pathlib import Path
from urllib.request import urlopen
from PIL import Image
import io, numpy as np, json
from hashlib import sha256
url='https://lanselin.github.io/introbook_vol1/pics/pics03/03_23_selectoncomm.png'
if len(sys.argv)!=2:raise SystemExit(__doc__)
raw=urlopen(url,timeout=16).read() if sys.argv[1]=='--refresh' else Path(sys.argv[1]).read_bytes()
if sha256(raw).hexdigest()!='0c2570cd1c2394ba44495aa4856218b4768c20d0246609a6d780645d26071d9c':
    raise ValueError('Figure 3.23 changed. Recheck the raster alignment.')
im=Image.open(io.BytesIO(raw))
p=np.asarray(im).astype('int16')[:,:,:3]
r,g,b=np.moveaxis(p,-1,0)
yy,xx=np.indices(r.shape)
ink=(r<70)&(g<70)&(b<70)&(yy>200)&(yy<1120)&(xx>660)
x=np.where(ink.sum(0)>300)[0].tolist()
y=np.where(ink.sum(1)>300)[0].tolist()
assert x==[1258,1259,1584,1585] and y==[441,442,753,754],(x,y)
# Map bounds read from the westernmost, southernmost, northernmost and
# easternmost visible Chicago edges. Test complete outlines rather than
# sampling interior pixels, which may be obscured by incident markers.
from PIL import ImageDraw
from scipy.ndimage import distance_transform_edt
areas=json.load(open('assets/demo/ChicagoCCA.geojson'))['features']
def rings(f):
 g=f['geometry']
 return [ring for part in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']) for ring in part]
xy=[v for f in areas for ring in rings(f) for v in ring]
xs,ys=zip(*xy); x0,x1=min(xs),max(xs);y0,y1=min(ys),max(ys)
def screen(x,y):return (574.5+(x-x0)/(x1-x0)*1176.5,1234-(y-y0)/(y1-y0)*1070.5)
mask=(g-r>50)&(r<120)
dist=distance_transform_edt(~mask)
result=[]
for f in areas:
 canvas=Image.new('1',im.size);draw=ImageDraw.Draw(canvas)
 for ring in rings(f):
  draw.line([screen(*v) for v in ring],fill=1,width=1)
 pts=np.asarray(canvas)
 ratio=(dist[pts]<3).mean()
 result.append((round(ratio,3),int(f['id']),f['properties']['community']))

green=sorted(k for coverage,k,name in result if coverage==1)
next_best=max(coverage for coverage,k,name in result if k not in green)
assert next_best<.45
means=[]
for area in areas:
    coords=[p for ring in rings(area) for p in ring]
    u,v=screen(*np.mean(coords,axis=0))
    if np.mean(x[:2])<u<np.mean(x[2:]) and np.mean(y[:2])<v<np.mean(y[2:]):
        means.append(int(area['id']))
assert green==sorted(means)==[7,8,22,24,28,31,32,33,34,35,36,58,59,60]
print(dict(source=url,green=green,meanCenters=sorted(means),otherMax=next_best))
