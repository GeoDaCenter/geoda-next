"""Vol I §5.2–5.4. Link true polygon areas to repeatedly improved circles
and compare each intermediate classification with the source attributes.
"""
from math import exp, hypot, sqrt
from pathlib import Path
from statistics import mean,median,stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES = ['native-visit60','web-visit60']
IMAGES = [key+'60' for key in ['cart-link','cart-percentile','cart-unique']]


def same(a,b):
    if type(a)!=type(b):
        return False
    if type(a)==list:
        return len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
    if type(a)==dict:
        return a.keys()==b.keys() and all(same(x,b[k]) for k,x in a.items())
    # SVG coordinates only. All integer classes, keys and counts must agree.
    return abs(a-b)<1e-6 if type(a)==float else a==b


def layout(reference,shown):
    left=min(x-r for x,y,r in reference)
    right=max(x+r for x,y,r in reference)
    bottom=min(y-r for x,y,r in reference)
    top=max(y+r for x,y,r in reference)
    scale=min(590/(right-left),470/(top-bottom))
    check(len(reference)==len(shown)==184,'Cartogram length')
    delta=0
    for (x,y,r),(cx,cy,rad) in zip(reference,shown):
        a=310+scale*(x-(left+right)/2)
        b=250-scale*(y-(bottom+top)/2)
        delta=max(delta,abs(a-cx),abs(b-cy),abs(rad-scale*r))
        check(0<rad<=min(cx,cy,620-cx,500-cy),'Cartogram circle clipping')
    check(delta<1e-6,'Layout differs from original GeoDa')
    return delta


def highlighted_municipality(rows):
    # The text does not identify this municipality. Infer it from the center
    # of the highlighted shape on the right-hand map of Figure 5.10.
    # Pixel bounds and marker read from pics/pics04/04_29_linkedcartogram.png.
    def rings(f):
        shape=f['geometry']
        if shape['type']=='Polygon':
            return shape['coordinates']
        return [ring for p in shape['coordinates'] for ring in p]
    coords=[point for f in rows for ring in rings(f) for point in ring]
    xs,ys=zip(*coords)
    x=min(xs)+(max(xs)-min(xs))*(2258-1619)/(2620-1619)
    y=max(ys)-(max(ys)-min(ys))*(1107-166)/(1383-166)
    def contains(f):
        crossings=0
        for ring in rings(f):
            for (a,b),(c,d) in zip(ring,ring[1:]):
                if (b>y)!=(d>y) and a+(c-a)*(y-b)/(d-b)>x:
                    crossings+=1
        return crossings%2
    return [str(f['id']) for f in rows if contains(f)]


def classifications(records,values,keys):
    vals=sorted(values)
    def quantile(p):
        n=len(vals)*p/100-.5
        i=int(n)
        return vals[i]+(vals[i+1]-vals[i])*(n-i)
    a,b,c=median(vals[:92]),median(vals),median(vals[92:])
    def box(factor):
        x=factor*(c-a)
        return [a-x,a,b,c,c+x]
    cases={'box15':(box(1.5),[6,40,46,48,43,1],0),'box30':(box(3),[0,46,46,48,44,0],1),
           'percentile':([quantile(p) for p in (1,10,50,90,99)],[2,16,74,74,16,2],5),
           'stddev':([mean(vals)+k*stdev(vals) for k in range(-2,3)],[8,18,61,78,15,4],5),
           'unique':(None,[152,32],1)}
    zika=[f['properties']['zika_d'] for f in features('Ceara')]
    check(records.keys()==cases.keys(),'Missing map type')
    for name,(cuts,counts,selected) in cases.items():
        classes=zika if cuts is None else [
            sum(value>=cut if k<3 else value>cut for k,cut in enumerate(cuts)) for value in values]
        check(records[name]==dict(counts=counts,classes=classes,iterations=100,
              field='zika_d' if cuts is None else 'housing',
              keys=sorted(key for key,g in zip(keys,classes) if g==selected)),name+' class membership')
    return zika


def cartogram(r):
    u=r['native-visit60']
    ref=read(ROOT/'tests/reference/cartogram19-legacy.json')
    check(ref['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and ref['field']=='housing','Ceará source')
    rows=features('Ceara')
    ids=[str(f['id']) for f in rows]
    props=[f['properties'] for f in rows]
    housing=[p['housing'] for p in props]
    pair=u['pair']
    improved=u['improved']
    reset=u['stopped']
    fixed=[100,500,1000] if r.recorded(60,'native-visit60') else [100,500,1000,5000,10000,20000]
    check(pair['fixed']==fixed and pair['timed']==[5,30,60] and
          pair['iterations']==100 and improved['iterations']==200 and improved['partial'] and
          reset['stopped'] and pair['points']==reset['reset'],'Incremental improvement and reset')
    delta=max(layout(ref['iterations']['100'],pair['points']),layout(ref['iterations']['200'],improved['points']))
    # GeoDa sizes use an exponential of the sample z-score, plus a floor for
    # extreme ratios. Recheck relative areas independently of the C++ result.
    mu,sd=mean(housing),stdev(housing)
    areas=[exp((x-mu)/sd) for x in housing]
    pad=(max(areas)-min(areas))/10
    offset=pad if min(areas)<pad else 0
    for points in [pair['points'],improved['points']]:
        factors=[p[2]**2/(area+offset) for p,area in zip(points,areas)]
        check(max(factors)/min(factors)-1<1e-10,'Circle areas are not proportional to transformed sizes')
    moved=sum(hypot(a-x,b-y)>1e-5 for (a,b,_),(x,y,_) in zip(pair['points'],improved['points']))
    check(moved>170 and pair['fields']==['housing','housing'],'Cartogram repositioning')
    slot=pair['slot']
    check(ids[slot]=='2301802' and props[slot]['mun_name']=='Baixio' and housing[slot]==.87900001 and
          pair['keys']==improved['keys']==u['reverse']==highlighted_municipality(rows)==['2301802'] and pair['bin']==4,
          'Figure 5.10 inferred municipality or linked IDs')
    zika=classifications(u['classifications'],housing,ids)
    check(u['field']=='CATEGORIES' and u['saved']==[[key,value+1] for key,value in zip(ids[:100],zika)],
          'Cartogram category codes in the Table')
    return dict(cpp=ref['revision'],iterations=[100,200],moved=moved,maxSvgDifference=delta,
                inferredFigure510='Baixio · 2301802',selected=[len(u['classifications'][key]['keys'])
                for key in ['box15','box30','percentile','stddev','unique']],verifiedTableRows=len(u['saved']))


CASES=[('1/5','5.2 5.3 5.4 5.4.1 5.4.2',cartogram)]
CHANGES=[('native-visit60',path,bad,cartogram) for path,bad in [
    (['pair','fixed',2],2000), (['pair','timed',0],10), (['pair','slot'],79),
    (['improved','iterations'],100), (['improved','partial'],False), (['improved','points',20,0],240),
    (['improved','points',10,2],11), (['stopped','stopped'],False), (['reverse',0],'2305704'),
    (['classifications','box30','counts',0],6), (['classifications','stddev','classes',20],0),
    (['classifications','percentile','keys',0],'0000000'),
    (['classifications','unique','field'],'mic_d'), (['saved',0,1],0),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit60',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book60.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book60.json'),'changed book60 evidence')
