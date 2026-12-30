"""Reconstruct GeoDa I Figures 7.20–7.26, 9.14–9.17 from the shipped Oaxaca sample.
This verifier uses only numpy/scipy and the original, unprojected ring vertices.
Figure coordinates are estimates. No image files are required or redistributed.
"""
from pathlib import Path
import json, hashlib
import numpy as np
from scipy import stats

raw=Path('assets/demo/Oaxaca.geojson').read_bytes()
features=json.loads(raw)['features']
def values(name):
    return np.array([f['properties'][name] for f in features])
def vertices(f):
    return np.concatenate([ring for part in f['geometry']['coordinates'] for ring in part])
parts=[vertices(f) for f in features]
vertices_all=np.concatenate(parts)
left,bottom=vertices_all.min(axis=0)
right,top=vertices_all.max(axis=0)
# At the resolution of the public figures, the visible map is about 995 x 641
# pixels. For all six panels the same registration (992 px, 2 px from the
# visible top) matches the printed counts and rounded statistics. Rectangles
# are relative to the first visible map pixel. The book gives no original IDs.
boxes=[[126,218,409,499],[272,210,555,491],[468,230,751,511],
       [114,302,363,509],[414,310,663,517],[668,326,949,535]]
scale=992/(right-left)
def coords(x,y):
    return [float(left+x/scale),float(top-(y-2)/scale)]
px,py=((np.array([p.mean(axis=0) for p in parts])-[left,top])*[scale,-scale]+[0,2]).T
def two_groups(a,b):
    test=stats.f_oneway(a,b)
    return dict(means=[a.mean(),b.mean()],sd=[a.std(ddof=1),b.std(ddof=1)],f=test.statistic,p=test.pvalue)
def record(mask):
    return dict(ids=[str(f['id']) for f,t in zip(features,mask) if t])
poverty,change=values('ppov_20'),values('c_ptot12')
reports=[]
for i,(x,y,u,v) in enumerate(boxes):
    mask=(px>=x)&(px<=u)&(py>=y)&(py<=v)
    assert mask.sum()==[213,215,87,93,77,33][i]
    sample=dict(figure='7.'+str(i+21),rectangle=[coords(x,y),coords(u,v)],**record(mask))
    if i<3:
        sample.update(two_groups(poverty[mask],poverty[~mask]))
    else:
        def fit(m):
            r=stats.linregress(poverty[m],change[m])
            return dict(slope=r.slope,p=r.pvalue,r2=r.rvalue**2,
                ss=float(((change[m]-r.intercept-r.slope*poverty[m])**2).sum()))
        full,a,b=fit(slice(None)),fit(mask),fit(~mask)
        chow=283*(full['ss']/(a['ss']+b['ss'])-1)
        sample.update(full=full,selected=a,other=b,chow=dict(f=chow,p=stats.f.sf(chow,2,566)))
    reports.append(sample)
mask=values('Region')==8
food=values('pfood_20')
region=dict(**record(mask),**two_groups(food[mask],food[~mask]))
before,after=values('p_PHA00'),values('p_PHA20')
treatment=values('ALTID')>=1807
space=np.tile(treatment,2).astype(float)
time=np.repeat([0.,1.],len(before))
x=np.stack([np.ones_like(space),space,time,time*space],axis=1)
y=np.concatenate([before,after])
beta=np.linalg.lstsq(x,y,rcond=None)[0]
sse=sum((y-x@beta)**2)
r2=1-sse/sum((y-y.mean())**2)
se=np.sqrt(np.diag(np.linalg.inv(x.T@x)*sse/(len(y)-4)))
differences=dict(**record(treatment),estimate=beta.tolist(),se=se.tolist(),
    p=(2*stats.t.sf(np.abs(beta/se),len(y)-4)).tolist(),r2=r2,sse=sse,
    before=two_groups(before[treatment],before[~treatment]),
    after=two_groups(after[treatment],after[~treatment]))
assert round(region['f'],2)==64.99 and round(beta[-1],2)==9.90
for sample in reports:
    print(sample['figure'],len(sample['ids']),sample.get('means',sample.get('selected')),sample.get('p',sample.get('chow')))
print(beta,se,r2)
Path('tests/reference/averages-chart.json').write_text(json.dumps(dict(
    sha256=hashlib.sha256(raw).hexdigest(),scipy=True,region=region,
    panels=reports,differences=differences),indent=2,allow_nan=False)+'\n')
