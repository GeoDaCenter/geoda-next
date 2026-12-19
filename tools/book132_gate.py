"""Figure 14.5. Raw and EB rates, including the original negative-alpha rule."""
from math import isclose,sqrt
from functools import lru_cache
from pathlib import Path
import sys
from benchmark import check
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit132','web-visit132']
IMAGES=['variance132','comparison132','eb-fields132']


def close(a,b):
    return type(a) in (int,float) and isclose(a,b,abs_tol=1e-11,rel_tol=1e-11)


def sign(case):
    return [(x>0,y>0) for _,x,y in case['points']]


@lru_cache(maxsize=1)
def oaxaca(source_hash):
    rows=read(ROOT/'assets/demo/Oaxaca.geojson')['features']
    return [[str(f['id']),f['properties']] for f in rows]


def rates(r):
    out=r['native-visit132']
    source_hash=digest(ROOT/'assets/demo/Oaxaca.geojson')
    rows=oaxaca(source_hash)
    keys=[k for k,_ in rows]
    ref=read(ROOT/'tests/reference/rates132-legacy.json')
    check(out['passed'] and len(set(keys))==570 and ref['fixture']==source_hash,'Oaxaca original observation order')
    base=[f['PTOT20'] for _,f in rows]
    for step,field in [('positive','DIS20'),('negative','PHH20')]:
        pair=out[step]
        cpp=ref['cases'][field]
        count=[f[field] for _,f in rows]
        beta=sum(count)/sum(base)
        raw_rate=[e/p for e,p in zip(count,base)]
        alpha=sum(p*(v-beta)**2 for p,v in zip(base,raw_rate))/sum(base)-beta/(sum(base)/570)
        variance=max(alpha,0)
        check(close(pair['alpha'],alpha) and close(pair['variance'],variance) and close(pair['beta'],beta)
              and pair['n']==570 and (alpha<0)==(step=='negative') and pair['truncated']==(alpha<0),
              field+' rate moments')
        check(pair['seed']==ref['seed']==123456789 and pair['permutations']==ref['permutations']==999
              and len(pair['pair'])==2,'Common randomization')
        check(pair['changed']==sum(a!=b for a,b in zip(sign(cpp['raw']),sign(cpp['adjusted']))),'Quadrant transition count')
        for ui,method,label in zip(pair['pair'],['raw','adjusted'],['raw','eb']):
            target=cpp[method]
            x=[p[1] for p in target['points']]
            check(ui['renderer']=='webgpu' and ui['label']==label and ui['high']==sign(target).count((True,True))
                  and all(close(ui[k],target[k]) for k in ['i','mean','sd','p'])
                  and close(ui['z'],(target['i']-target['mean'])/target['sd'])
                  and len(ui['extent'])==2 and close(ui['extent'][0],min(x)) and close(ui['extent'][1],max(x)),
                  method+' '+field+' C++ panel, axis and permutation results')
        check(all(close(t[0],(v-beta)/sqrt(variance+beta/b)) for t,v,b in zip(cpp['adjusted']['points'],raw_rate,base)),
              field+' Assunção–Reis prior vs compiled GeoDa')
    a,b=out['positive']['pair']
    check([round(t['i'],4) for t in [a,b]]==[.2649,.2680] and
          [round(t['z'],3) for t in [a,b]]==[10.354,10.452] and
          a['extent'][1]-a['extent'][0]>b['extent'][1]-b['extent'][0],'Textbook Fig 14.5')
    cpp=ref['cases']['DIS20']
    qa,qb=sign(cpp['raw']),sign(cpp['adjusted'])
    for q,k in [(qa,'raw'),(qb,'eb')]:
        check(out[k]==sorted(keys[i] for i,v in enumerate(q) if v==(True,True)),k+' brushed original rows')
    check(out['changed']==sorted(keys[i] for i in range(570) if qa[i]!=qb[i]),'Changed quadrant linked keys')
    check(out['names']==['MORAN_STD','MORAN_LAG','MORAN_EB'] and len(out['table'])==570 and
          all(row[0]==k and len(row)==4 and all(close(x,y) for x,y in zip(row[1:],(z,lag,eb)))
              for row,k,(eb,z,lag) in zip(out['table'],keys,cpp['adjusted']['points'])),
          'Read all 1,710 EB saved values, lag and standardized columns from Table')
    return dict(raw=a,adjusted=b,changed=len(out['changed']),saved=1710,negative=out['negative'])


CASES=[('1/14','14.2.2 14.2.2.1',rates)]
CHANGES=[('native-visit132',p,bad,rates) for p,bad in [
    (['positive','n'],569),(['positive','alpha'],.00047),(['negative','variance'],-.00005),
    (['negative','truncated'],False),(['positive','changed'],13),(['negative','changed'],60),
    (['negative','pair',1,'i'],.059),(['positive','pair',0,'z'],10.354),(['positive','pair',1,'mean'],0),
    (['positive','pair',0,'extent',0],-1),(['positive','pair',0,'renderer'],'canvas'),
    (['negative','seed'],1),(['negative','permutations'],199),
    (['raw',0],'x'),(['eb',2],'x'),(['changed',4],'x'),(['names',2],'MORAN_RATE'),
    (['table',0,1],50),(['table',129,2],50),(['table',569,3],50),(['table',56,0],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit132',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book132.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book132.json'),'changed book132 evidence')
