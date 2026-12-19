"""Oaxaca inference ranks and matched municipal selections across cluster maps."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit46', 'web-visit46', 'lisa27']
IMAGES=[k+'46' for k in ['fdr-ranks', 'compare-medianLocal', 'compare-gearyLocal', 'compare-getis']]


def originals(r):
    a=read(ROOT/'tests/reference/lisa26-legacy.json')
    b=read(ROOT/'tests/reference/lisa46-legacy.json')
    m=r['lisa27']
    check(a['fixture']==b['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and
          a['revision']==b['revision']==m['cpp']['revision'] and
          (m['n'],m['permutations'],m['ranges'],m['seed'])==(570,99999,6,123456789) and
          m['cpp']['comparisons']==8550 and m['cpp']['maxError']==0 and
          m['maxError']<1e-12 and m['comparisons']>=29709,'compiled reference')
    x=a['cases']['99999']
    check(x['keys']==[str(f['id']) for f in features('Oaxaca')],'municipality order')
    return x,b['cases']

def ranks(r):
    x,_=originals(r)
    u=r['native-visit46']['local']
    order=sorted(range(570),key=lambda i:(x['p'][i],i))
    bound=.05/570
    for j,i in enumerate(order,1):
        if x['p'][i]>=j*.05/570:
            break
        bound=j*.05/570
    expected=[[j,i+1,x['keys'][i],x['p'][i],j*.05/570,x['p'][i]<=bound]
              for j,i in enumerate(order[:25],1)]
    check(same(expected,u['rows']) and u['focal']==[expected[16][2]]==['20050'] and
          u['fields']==['pOrder','pLimit','LISA_P'],'ranked table')
    selected=sorted(x['keys'][i] for i in order if x['p'][i]<=bound)
    counts=[sum(v<=t for v in x['p']) for t in [.05,.05/570,bound]]
    check(u['keys']==selected and counts==[117,2,17] and expected[16][3]==.00139,'FDR')
    return dict(counts=counts,cutoff=bound,rank17=expected[16])

def categories(case):
    return [int(q) if p<=.05 else 0 for q,p in zip(case['quadrant'],case['p'])]

def intersection(r):
    x,other=originals(r)
    u=r['native-visit46']['local']
    left=categories(x)
    groups={'medianLocal':['all-1'],'gearyLocal':['1-1','all-4'],'getis':['all-1','3-1','all-2','4-2']}
    results={}
    for name,tags in groups.items():
        right=categories(other[name])
        def slots(a,b):
            return [i for i,(v,w) in enumerate(zip(left,right))
                    if a in ('all',str(v)) and b in ('all',str(w))]
        counts=[[len(slots(a,b)) for b in [*map(str,range(1+max(right))),'all']]
                for a in ['0','1','2','3','4','all']]
        check(u[name]['counts']==counts and set(u[name]['cells'])==set(tags),name)
        for tag in tags:
            marked=slots(*tag.split('-'))
            check(u[name]['cells'][tag]==dict(slots=marked,ids=sorted(x['keys'][i] for i in marked)),tag)
        results[name]=counts
    g=results['gearyLocal']
    hot=results['getis']
    check(results['medianLocal'][-1]==[471,35,49,10,5,570] and
          g[1][1]==16 and [row[4] for row in g]==[0,0,1,7,8,16] and
          [row[1:3] for row in hot]==[[0,0],[42,0],[0,48],[12,0],[0,15],[54,63]],'chapter 17 figures')
    return dict(legendTables=results,cpp=r['lisa27']['cpp'])

CASES=[
    ('1/16','16.5.1 16.5.1.1 16.5.1.2 16.5.1.3',ranks),
    ('1/17','17.2.1 17.3.3 17.3.3.1 17.3.3.2 17.4.3.1 17.4.3.2',intersection),
]
CHANGES=[
    ('lisa27',['cpp','maxError'],.00001,ranks),
    ('native-visit46',['local','rows',17,5],True,ranks),
    ('native-visit46',['local','keys',2],'20050',ranks),
    ('native-visit46',['local','fields',2],'id',ranks),
    ('native-visit46',['local','gearyLocal','cells','all-4','slots',0],-1,intersection),
    ('native-visit46',['local','getis','cells','4-2','ids',0],'20000',intersection),
    ('native-visit46',['local','medianLocal','counts',1,0],80,intersection),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit46',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book46.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book46.json'),'changed book46 evidence')
