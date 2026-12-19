"""Textbook I §13.6.2.2. Profile isolation, independent Moran and Local Moran results."""
from pathlib import Path
import sys
from math import isclose
from benchmark import check
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit128','web-visit128']
IMAGES=['preferences128','local-seed128','default-seed128']


def seed(r):
    d=r['native-visit128']
    root=ROOT/'tests/reference'
    ref=read(root/'moran23-legacy.json')
    lisa=read(root/'seed128-legacy.json')
    check(d['passed'] and lisa['fixture']==ref['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson'),'Chicago CCA source')
    start=[True,123456789,False,6]
    custom=[True,12345,True,2]
    off=[False,12345,True,2]
    c=d['custom']
    check(c['before']==start and c['after']==custom and c['stored']==dict(fixed=True,seed=12345,manual=True,ranges=2)
          and len(c['rejected'])==2 and '4294967295' in c['rejected'][0] and '256' in c['rejected'][1],
          'Initial preferences and invalid values')
    check(d['disable']==dict(before=custom,after=off,disabled=True,cleared=False) and d['free'] is True
          and d['restore']==dict(before=off,after=start,disabled=False,cleared=True),
          'Disable fixed seed and restore defaults')
    check(d['rook']==d['repeat'] and d['pairs']=='Seed 12345','Repeat after study-specific changes and pair sampling')
    for method,name in [('rook','@rook'),('queen','')]:
        a=ref['cases'][method]
        u=d[method]
        z=(a['i']-a['mean'])/a['sd']
        check(u['n']==77 and u['fields']==['INCPERCAP'] and u['name']==name and
              isclose(u['i'],a['i'],rel_tol=1e-12) and isclose(u['random']['z'],z,rel_tol=1e-12) and
              all(isclose(u['random'][k],a[k],rel_tol=1e-12) for k in ['mean','sd','seed','p','permutations']),
              method+' Moran and permutation distribution vs original')
    q=ref['cases']['queen']
    high=sorted(k for k,a,b in zip(q['keys'],q['z'],q['lag']) if a>0 and b>0)
    check(len(high)==19 and d['high']==high,'High-high quadrant linked keys')
    a=lisa['cases']['INCPERCAP']
    u=d['local']
    cluster=[[i,b if p<=.05 else 0] for i,(p,b) in enumerate(zip(a['p'],a['quadrant']))]
    sig=[[i,sum(p<=c for c in [.05,.01,.001])] for i,p in enumerate(a['p'])]
    check(u['seed']==lisa['seed']==12345 and u['ranges']==a['ranges']==2 and u['shown']==[12345,2]
          and u['fields']==['INCPERCAP'] and a['permutations']==999 and a['keys']==q['keys']
          and u['counts']==[50,10,17,0,0] and u['cuts']==[50,12,11,4] and len(cluster)==77
          and u['cluster']==cluster and u['significance']==sig,'Local Moran two-stream maps vs original')
    return dict(n=77,rook=d['rook']['random'],queen=d['queen']['random'],localRanges=2,
                localCounts=u['counts'],mapChecks=154,high=len(high))


CASES=[('1/13','13.6.2 13.6.2.1 13.6.2.2',seed)]
CHANGES=[('native-visit128',p,bad,seed) for p,bad in [
    (['custom','before',0],False),(['custom','stored','seed'],0),(['custom','rejected',1],''),
    (['rook','i'],0),(['repeat','random','seed'],54321),(['pairs'],'Seed 1'),
    (['free'],False),(['disable','disabled'],False),(['restore','cleared'],False),
    (['queen','random','seed'],12345),(['queen','random','z'],8.82),(['queen','random','mean'],0),
    (['local','ranges'],6),(['local','counts',1],11),(['local','cluster',3,1],-1),
    (['local','significance',3,1],-1),(['local','shown',1],1),(['high',0],'1')
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit128',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book128.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book128.json'),'changed book128 evidence')
