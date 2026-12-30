"""Vol I · Period-specific Box Maps/Moran plots, correlogram LOWESS and distance LOESS."""
from functools import lru_cache
from itertools import combinations
from math import hypot,isclose
from pathlib import Path
from statistics import mean,stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from book43_gate import counts
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit76','web-visit76']
IMAGES=[name+'76' for name in ['health','plots','correlation','distance']]


def near(a,b):
    return isclose(a,b,rel_tol=1e-12,abs_tol=1e-12)


def health(r):
    view=r['native-visit76']['health']
    ref=read(ROOT/'tests/reference/moran24-legacy.json')
    rows=features('Oaxaca')
    fields=['p_PHA10','p_PHA20']
    check(digest(ROOT/'assets/demo/Oaxaca.geojson')==ref['fixture'] and len(rows)==570 and
          ref['seed']==123456789 and ref['permutations']==999,'Oaxaca and Queen inference')
    cases=ref['cases']
    check(view['periods']==fields and near(view['differential'],cases['differential']['i']),'Period order and change')
    check(len(view['plots'])==len(view['means'])==len(view['counts'])==2,'Two periods')
    for i,field in enumerate(fields):
        data=[f['properties'][field] for f in rows]
        ordered=sorted(data)
        q1,q2,q3=ordered[142],mean(ordered[284:286]),ordered[427]
        h=1.5*(q3-q1)
        groups=counts(data,[q1-h,q1,q2,q3,q3+h],True)
        check(groups==view['counts'][i] and near(mean(data),view['means'][i]) and
              round(view['means'][i],1)==[53.4,75.8][i],'Figure 14.1 means and classes')
        cpp=cases['health'+field[-2:]]
        plot=view['plots'][i]
        check(plot['field']==field and near(plot['i'],cpp['i']) and
              round(plot['i'],3)==[.221,.286][i] and plot['p']==cpp['p']==.001 and
              near(plot['z'],(cpp['i']-cpp['mean'])/cpp['sd']),'Figure 14.3 and GeoDa inference')
    lower=[i for i,x in enumerate(data) if x<q1-h]
    keys=sorted(str(rows[i]['id']) for i in lower)
    check(len(keys)==14 and view['selected']==[lower,lower] and view['kept']==view['keys']==keys,
          'Lower outliers selected in both maps and retained by plots')
    return dict(means=view['means'],plots=view['plots'],lower=keys,cpp=ref['revision'],
                note='C++ with seed 123456789 gives z = 8.3719295 in 2010. The text prints 8.371.')


@lru_cache(maxsize=1)
def banks():
    # Independently count visible, linked pairs after clipping at 1.5.
    rows=features('ItalyBanks')
    coords=[(f['properties']['COORD_X'],f['properties']['COORD_Y']) for f in rows]
    llp=[f['properties']['LLP_16'] for f in rows]
    sd=stdev(llp)
    pairs=[]
    for i,j in combinations(range(len(rows)),2):
        d=hypot(coords[i][0]-coords[j][0],coords[i][1]-coords[j][1])
        if d<=150000:
            pairs.append((d,i,j,abs(llp[i]-llp[j])/sd))
    pairs.sort()
    selected={i for d,a,b,v in pairs if d<10000 for i in [a,b]}
    keys=sorted(str(rows[i]['id']) for i in selected)
    linked=sum(1 for d,i,j,v in pairs if v<=1.5 and (i in selected or j in selected))
    check(len(rows)==261 and len(pairs)==6579 and len(keys)==102,'ItalyBanks distance bands')
    return keys,linked,[[pairs[k][0],pairs[k][3]] for k in [0,75,300,6578]]


def distance(r):
    view=r['native-visit76']
    corr,scatter=view['corr'],view['distance']
    ref=read(ROOT/'tests/reference/distance-plots.json')
    legacy=read(ROOT/'tests/reference/period-lowess.json')
    check(ref['revision']==legacy['revision'] and ref['sha256']==legacy['sha256']==
          digest(ROOT/'assets/demo/ItalyBanks.geojson'),'GeoDa source and data')
    fine=ref['correlograms']['fine']
    keys,linked,witness=banks()
    check(corr['keys']==scatter['keys']==keys and linked==scatter['linked']==3748,
          'First band endpoints and visible pairs linked')
    raw=corr['csv']
    check(raw['filename']=='correlogram.csv' and raw['count']==len(raw['values'])==15 and
          raw['header']=='distance_lower,distance_upper,num_pairs,autocorrelation','Correlogram export')
    for i,(lo,hi,n,avg) in enumerate(raw['values']):
        check(lo==10000*i and hi==10000*(i+1) and n==fine['count'][i] and near(avg,fine['avg'][i]),
              'Raw band averages before smoothing')
    a,b=fine['avg'][4:6]
    crossing=45000+10000*a/(a-b)
    for label,target in [('baseline','default'),('edited','edited')]:
        trace=corr[label]
        check(trace['links']==102 and trace['line']==len(trace['curve'])==15 and
              all(near(x,y) for x,y in zip(trace['curve'],legacy[target])) and
              near(trace['range'],crossing),'C++ LOWESS by bin, raw crossing and linked endpoints')
    check(corr['first']=='0.50339' and corr['axis']==('0.52' if r.recorded(76,'native-visit76') else '1'),'Separate axis and table precision')
    check([scatter[k] for k in ('top','points','line','background')]==['1.5','#166073','#850c42','#f1f7ff'],
          'Figure 15.9 axis and color settings')
    csv=scatter['csv']
    check(csv['header']=='geo_distance,var_distance' and csv['filename']=='distance.csv' and
          csv['count']==6579 and len(csv['values'])==4 and
          all(near(d,x) and near(v,y) for (d,v),(x,y) in zip(csv['values'],witness)),
          'Geographic and standardized distances')
    expected=ref['curves']['local']['grid']
    check(len(scatter['fit'])==len(expected)==20 and all(near(d,x) and near(v,y)
          for (d,v),(x,y) in zip(scatter['fit'],expected)),'GeoDa LOESS 0.50 quadratic gaussian')
    return dict(cpp=ref['revision'],bins=15,crossing=crossing,endpoints=len(keys),linked=linked,
                pairs=csv['count'],lowess=legacy['parameters'],loessPoints=len(expected))


CASES=[('1/14','14.2 14.2.1 14.2.1.1',health),
       ('1/15','15.2 15.3 15.3.1 15.3.1.1 15.3.2 15.3.2.1 15.4 15.4.2 15.4.3 15.4.3.1',distance)]
CHANGES=[('native-visit76',['health',*path],bad,health) for path,bad in [
    (['means',0],53.4),(['differential'],.22),(['counts',1,0],13),(['selected',0,1],0),
    (['keys',0],'x'),(['kept',1],'y'),(['plots',0,'i'],.221),(['plots',0,'z'],8.371),
    (['plots',1,'p'],.01),
]]+[('native-visit76',path,bad,distance) for path,bad in [
    (['corr','edited','curve',2],.1),(['corr','edited','range'],50000),
    (['corr','baseline','links'],101),(['corr','axis'],'0.50'),(['corr','first'],'0.503'),
    (['corr','csv','values',13,2],0),(['distance','linked'],6579),(['distance','fit',2,1],0),
    (['distance','csv','values',2,1],0),(['distance','line'],'#fff'),
    (['distance','top'],'2'),(['distance','keys',2],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit76',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book76.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book76.json'),'changed book76 evidence')
