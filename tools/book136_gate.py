import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from sustained import save
from math import asinh, cos, radians, hypot, tan
from prepare import ROOT

NAMES=['native-visit136','web-visit136']
IMAGES=[s+'136' for s in ('rectangle','circle','line','azp','maxp')]

def centers(rows, mercator):
    # Live maps project each vertex before computing area-weighted centers.
    # The original evidence used a local equirectangular approximation.
    def parts(g):
        return g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    data=[parts(r['geometry']) for r in rows]
    if mercator:
        def projected(ring):
            return [(radians(x),asinh(tan(radians(y)))) for x,y,*_ in ring]
        data=[[[projected(ring) for ring in part] for part in geom] for geom in data]
    xs,ys=zip(*(p[:2] for geom in data for part in geom for ring in part for p in ring))
    x0,y0=(max(xs)+min(xs))/2,(max(ys)+min(ys))/2
    ratio=1 if mercator else cos(radians(y0))
    scale=min(550/((max(xs)-min(xs))*ratio),345/(max(ys)-min(ys)))
    for geom in data:
        x=y=mass=0
        for part in geom:
            for j,ring in enumerate(part):
                a=cx=cy=0
                for p,q in zip(ring,ring[1:]):
                    u,v=p[0]-x0,p[1]-y0
                    s,t=q[0]-x0,q[1]-y0
                    cross=u*t-s*v
                    a+=cross
                    cx+=(u+s)*cross
                    cy+=(v+t)*cross
                if not a:continue
                w=abs(a)*(-1 if j else 1)
                x+=w*cx/(3*a)
                y+=w*cy/(3*a)
                mass+=w
        yield round(292+x/mass*scale*ratio,2),round(185-y/mass*scale,2)

def brushes(r):
    rows=features('Oaxaca')
    pts=list(centers(rows,mercator=not r.recorded(136,NAMES[0])))
    result={}
    for key,hit in [
        ('rectangle',lambda x,y:115<=x<=280 and 90<=y<=200),
        ('circle',lambda x,y:hypot(x-205,y-145)<=85),
        ('line',lambda x,y:95<=x<=425 and 100<=y<=230 and abs(13*(x-95)-33*(y-100))<=3*hypot(13,33))]:
        slots=[i for i,p in enumerate(pts) if hit(*p)]
        actual=r[NAMES[0]][key]
        check(slots and actual['slots']==slots and actual['keys']==sorted(str(rows[i]['id']) for i in slots),key+' members')
        result[key]=len(slots)
    return result

def zones(r):
    old=read(ROOT/'docs/next/results/book22/native-visit22.json')
    for k in ('azp','maxp'):
        item=r[NAMES[0]][k]
        check(item['visible'] and item['keys']==old[k]['keys'],k+' selection and map')
    return {k:len(old[k]['keys']) for k in ('azp','maxp')}

CASES=[('1/16','16.3.2.1 16.3.2.4',brushes),('2/11','11.2.6 11.3',zones)]
CHANGES=[(NAMES[0],[k,'keys',0],'bad',brushes) for k in ('rectangle','circle','line')]
CHANGES.extend((NAMES[0],[k,'visible'],False,zones) for k in ('azp','maxp'))

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit136',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book136.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book136.json'),'changed book136 evidence')
