"""GeoDa I §18.2 and §18.5 · linking local matches to multivariate Geary."""
from math import isclose
from pathlib import Path
from statistics import mean,stdev
import sys

from benchmark import check
from textbook_math import ordered_sum
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit84','web-visit84']
IMAGES=['intersection84','exceptions84','neighbors84']


def match(r):
    report=r['native-visit84']
    compare=report['compare']
    ref=read(ROOT/'tests/reference/lisa54-legacy.json')
    links=read(ROOT/'tests/reference/neighbor-links.json')
    rows=features('ChicagoSDOH')
    keys=ref['keys']
    check(digest(ROOT/'assets/demo/ChicagoSDOH.geojson')==ref['fixture']==links['sha256'] and
          (ref['permutations'],ref['ranges'],ref['seed'])==(99999,6,123456789) and
          links['epsg']==3435 and len(keys)==791 and keys==[str(f['id']) for f in rows],'Chicago data and C++ settings')
    legacy=ref['cases']['multi']
    a={i for i,ids in enumerate(ref['matches']) if len(ids)==2}
    b={i for i,p in enumerate(legacy['p']) if p<=.01/791}
    check(compare['cores']==sorted(b) and compare['unadjusted']==sum(p<=.01 for p in legacy['p'])==344 and
          compare['bound']==.01/791 and compare['sizes']==dict(all=10,both=6,only=4,geary=17),
          'Figure 18.17 and Bonferroni filter')
    for k,sites in [('all',a),('both',a&b),('only',a-b),('geary',b-a)]:
        current=compare if k=='all' else compare[k]
        check(current['keys']==sorted(keys[i] for i in sites) and
              current['views']==[dict(type=t,slots=sorted(sites)) for t in ['matches','geary']],
              'Linked site IDs '+k)
    cols=[[f['properties'][name] for f in rows] for name in ref['fields']]
    std=list(map(stdev,cols))
    def sq(i,j):
        return ordered_sum(((v[i]-v[j])/s)**2 for v,s in zip(cols,std))
    def close(a,b):
        return isclose(a,b,rel_tol=1e-11,abs_tol=1e-12)
    check([d['slot'] for d in report['details']]==sorted(a-b),'Four match-only focal sites')
    summary={}
    max_feet=0.
    for detail in report['details']:
        i=detail['slot']
        distances={int(j):d for j,d in links['distances'][str(i)].items()}
        spatial=sorted(ref['spatial'][i],key=distances.get)
        attribute=sorted(ref['attribute'][i],key=lambda j:sq(i,j))
        others=[j for j in attribute if j not in spatial]
        check(detail['keys']==[keys[i]] and [row['i'] for row in detail['rows']]==spatial+others,
              'Ordered union of two six-neighbor sets')
        check(len(detail['lines'])==10,'Ten distinct directed edges')
        for row,line in zip(detail['rows'],detail['lines']):
            j=row['i']
            ranks=[g.index(j)+1 if j in g else None for g in (spatial,attribute)]
            label='both' if all(ranks) else 'spatial' if ranks[0] else 'attribute'
            check(ranks==row['ranks'] and row['id']==keys[j] and line==label,'Geographic and attribute ranks')
            check(close(row['sq'],sq(i,j)),'Squared standardized attribute distance')
            max_feet=max(max_feet,abs(row['geo']-distances[j]))
        avg=[mean(sq(i,j) for j in g) for g in (spatial,attribute)]
        check(avg[0]>avg[1] and detail['means']==[float(f'{v:.6g}') for v in avg] and
              close(detail['geary'],legacy['local'][i]) and close(detail['geary'],avg[0]/len(cols)),
              'Reconstruct multivariate Local Geary from the six distances')
        far=max(others,key=distances.get)
        check(detail['pair']==dict(slot=far,keys=sorted([keys[i],keys[far]]),
                                   views=[dict(type='matches',slots=sorted([i,far]))]),
              'Selected distant attribute neighbor')
        summary[keys[i]]=dict(averages=avg,farthest=keys[far],feet=distances[far])
    check(max_feet<.0001,'PROJ / GEOS projected centroid distances')
    return dict(cpp=ref['revision'],maxErrorFeet=max_feet,groups=compare['sizes'],exceptions=summary)


CASES=[('1/18','18.2 18.5 18.5.1 18.5.1.1 18.5.1.2 18.5.2',match)]
CHANGES=[('native-visit84',path,bad,match) for path,bad in [
    (['compare','bound'],.01),(['compare','cores',0],0),(['compare','unadjusted'],23),
    (['compare','both','keys',0],'x'),(['compare','geary','views',1,'slots',0],0),
    (['compare','only','views',0,'slots',0],0),(['compare','sizes','both'],10),
    (['details',1,'rows',2,'geo'],1),(['details',0,'rows',3,'sq'],2),
    (['details',2,'rows',1,'ranks',0],4),(['details',0,'lines',8],'both'),
    (['details',1,'geary'],3.12),(['details',3,'keys',0],'x'),
    (['details',2,'means',1],1),(['details',3,'pair','keys',0],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit84',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book84.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book84.json'),'changed book84 evidence')
