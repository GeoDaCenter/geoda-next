"""I §13.3–4. Directed links and exact additive contributions of opposite and same-side pairs."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit122', 'web-visit122', 'inference34']
IMAGES=[k+'122' for k in ['queen-signs', 'rook-signs']]

from book34_gate import contacts
from statistics import mean
from functools import lru_cache
from math import isclose

@lru_cache(maxsize=2)
def expected(rook):
    data=features('ChicagoCCA')
    parts=[contacts(f,rook) for f in data]
    rows=[[j for j,b in enumerate(parts) if i!=j and not a.isdisjoint(b)] for i,a in enumerate(parts)]
    x=[f['properties']['INCPERCAP'] for f in data]
    mu=mean(x)
    z=[t-mu for t in x]
    n=len(z)
    ss=sum(v*v for v in z)
    keys=[str(int(f['properties']['area_num_1'])) for f in data]
    groups=[dict(links=0,weight=0,moran=0,geary=0,gap=0) for _ in range(5)]
    masks=[0]*n
    for i,ns in enumerate(rows):
        w=1/len(ns)
        for j in ns:
            k=4 if z[i]*z[j]==0 else (0 if z[i]>0 else 1) if z[i]*z[j]>0 else (2 if z[i]>0 else 3)
            masks[i]|=1<<k
            masks[j]|=32<<k
            group=groups[k]
            group['links']+=1
            group['weight']+=w
            group['moran']+=w*z[i]*z[j]/ss
            group['geary']+=w*(x[i]-x[j])**2*(n-1)/(2*n*ss)
            group['gap']+=w*abs(x[i]-x[j])/n
    return groups,masks,keys

def contributions(r):
    def close(a,b):
        return isclose(a,b,abs_tol=1e-11,rel_tol=1e-11)
    answers={}
    ref=read(ROOT/'tests/reference/moran23-legacy.json')
    for w in ['queen','rook']:
        ui=r['native-visit122'][w]
        report=r['inference34'][w]
        groups,masks,keys=expected(w=='rook')
        check(len(ui['all'])==len(report['signs'])==5 and masks==report['incidence'],'graph endpoints')
        for i,g in enumerate(groups):
            for k,v in g.items():
                check(close(v,ui['all'][i][k]) and close(v,report['signs'][i][k]),w+' '+k)
        for k,stat in [('moran','i'),('geary','c'),('gap','meanGap')]:
            check(close(sum(g[k] for g in groups),ui['global'][stat]),'full total '+k)
        check(close(ref['cases'][w]['i'],ui['global']['i']),'C++ reference')
        for mode,bits,parts in [('same',99,[0,1]),('opposite',396,[2,3]),('from',4,[2]),('to',128,[2])]:
            cell=ui[mode]
            selected=sorted(key for key,mask in zip(keys,masks) if mask&bits)
            check(selected==cell['keys'] and len(selected)==cell['n'],'linked '+mode)
            check(len(cell['totals'])==4 and all(close(value,sum(groups[i][k] for i in parts))
                  for value,k in zip(cell['totals'],['weight','moran','geary','gap'])),'subtotal '+mode)
        answers[w]=dict(links=[g['links'] for g in groups],i=ui['global']['i'],
                    selected=[ui[m]['n'] for m in ['same','opposite','from','to']])
    return answers

CASES=[('1/13','13.3 13.3.1 13.3.2 13.4 13.4.3.1 13.4.3.2 13.4.3.3',contributions)]
CHANGES=[('native-visit122',p,v,contributions) for p,v in [
    (['queen','same','keys',0],'bad'),(['queen','all',2,'moran'],.7),(['rook','all',0,'weight'],99),
    (['rook','opposite','totals',2],.99),(['rook','from','keys',0],'bad'),(['rook','to','n'],1),
    (['queen','global','c'],.7)
]]+[('inference34',['rook','incidence',2],0,contributions)]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit122',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book122.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book122.json'),'changed book122 evidence')
