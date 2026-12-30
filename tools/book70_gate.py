"""Fig 3.15, map of Local Moran and SMACOF in a linked pair."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit70', 'web-visit70', 'paired70']
IMAGES=[k+'70' for k in ['lisa-mds', 'selection-mds']]

def mds(r):
    source=ROOT/'assets/demo/ItalyBanks.geojson'
    original=read(ROOT/'tests/reference/embedding70-legacy.json')
    d=r['paired70']
    u=r['native-visit70']
    rows=[f['properties'] for f in features('ItalyBanks')]
    keys=[str(int(row['idd'])) for row in rows]
    check(original['fixture']==d['fixture']==digest(source) and original['revision']==d['revision'] and
          original['queen']==read(ROOT/'tests/reference/distance-weights.json')['cases']['queen']['sha256'] and
          original['result']['keys']==keys and u['links']==1508 and d['checked']==1305 and d['delta']<1e-12
          and d['comparisons']>1500 and d['maxError']<1e-12,'GeoDa C++ and Thiessen weights')
    check(d['field']=='TE_OUT_13' and d['params']['fields']==['TE_OUT_13'] and
          all(d['params'][k]==v for k,v in original['params'].items()),'TE output efficiency')
    def slots(values,code):return [i for i,v in enumerate(values) if v==code]
    def ids(selection):return sorted(keys[i] for i in selection)
    def local(alpha):
        ref=original['result']
        return [q if p<=alpha else 0 for q,p in zip(ref['quadrant'],ref['p'])]
    groups=local(.01)
    high=slots(groups,1)
    c=u['clusters']
    check(c['bands']==d['counts']==[224,23,8,2,4] and c['classes']==groups==d['groups'] and
          high==c['selected'] and c['keys']==d['ids']==ids(high),'HH matches')
    check(u['map']==dict(selected=[1],keys=['8'],bands=[local(.05).count(i) for i in range(5)]),'switch alpha and pick ID 8')
    bins=u['bins']
    order=sorted(range(261),key=lambda j:rows[j]['TE_OUT_13'])
    check(bins['bands']==[43,44,43,44,43,44] and d['bands']==bins['classes'] and
          bins['selected']==sorted(order[:43]) and bins['keys']==d['first']==ids(order[:43]) and
          [d['bands'][i] for i in order]==sorted(d['bands']),'quantile map')
    check(d['coordinates']==c['coordinates'] and d['metrics']['iterations']==421 and
          round(d['metrics']['stress'],3)==.593 and round(d['metrics']['rank'],3)==.910,'SMACOF')
    x,y=zip(*d['coordinates'])
    selected=[i for i,(a,b) in enumerate(d['coordinates']) if
              120<=35+430*(a-min(x))/(max(x)-min(x))<=245 and 85<=240-215*(b-min(y))/(max(y)-min(y))<=195]
    check(u['plot']==selected and len(selected)==167 and u['keys']==ids(selected),'reverse MDS brush')
    return dict(links=u['links'],cpp=d['checked'],high=c['keys'],brush=len(selected),counts=c['bands'])

CASES=[('2/3','3.4 3.5 3.5.1',mds)]
CHANGES=[
    ('native-visit70',['links'],0,mds),
    ('native-visit70',['clusters','classes',0],99,mds),
    ('native-visit70',['map','keys'],['36'],mds),
    ('native-visit70',['bins','selected'],[],mds),
    ('native-visit70',['plot'],[],mds),
    ('paired70',['coordinates',10,1],0,mds),
    ('paired70',['metrics','iterations'],100,mds),
    ('paired70',['params','seed'],0,mds),
    ('paired70',['checked'],100,mds),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit70',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book70.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book70.json'),'changed book70 evidence')
