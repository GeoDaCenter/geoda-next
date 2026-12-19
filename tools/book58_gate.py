"""Threshold sensitivity and geographical extent via independent vertex contacts."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit58', 'web-visit58', 'lisa26', 'lisa27']
IMAGES=[k+'58' for k in ['minimum', 'sensitivity', 'extent']]

from collections import defaultdict
from functools import lru_cache
from book46_gate import originals

@lru_cache(maxsize=1)
def queen():
    raw=features('Oaxaca')
    def vertices(shape):
        if not isinstance(shape[0],list):
            yield tuple(shape)
        else:
            for part in shape:
                yield from vertices(part)
    indices=defaultdict(set)
    adj=[set() for _ in raw]
    for i,r in enumerate(raw):
        for p in set(vertices(r['geometry']['coordinates'])):
            for j in indices[p]:
                adj[i].add(j)
                adj[j].add(i)
            indices[p].add(i)
    check(sum(map(len,adj))==3306 and all(i not in v for i,v in enumerate(adj)),'Oaxaca Queen')
    return adj

def cuts(c):
    vals=sorted(c['p'])
    b=.05/len(vals)
    th=b
    for i,p in enumerate(vals,1):
        if p>=.05*i/len(vals):
            break
        th=.05*i/len(vals)
    return [('0.05',.05),('0.01',.01),('0.001',.001),('0.0001',.0001),
            ('0.00001',.00001),('bonferroni',b),('fdr',th)]

def slots(c,t):
    return {i for i,p in enumerate(c['p']) if p<=t}

def summary(x,count,m=None):
    rows=[]
    for name,cut in cuts(x):
        a=slots(x,cut)
        right=dict(cuts(m))[name] if m else 0
        b=slots(m,right) if m else set()
        row=[name,cut,right,len(a)]
        if m:
            row.extend([len(a-b),len(a&b),len(b-a)])
        rows.append(row+[1/(count+1)>cut])
    return rows

def sensitivity(r):
    x,methods=originals(r)
    m=methods['medianLocal']
    u=r['native-visit58']
    small=read(ROOT/'tests/reference/lisa26-legacy.json')['cases']['999']
    check(same(u['limited'],summary(small,999)) and same(u['full'],summary(x,99999)),
          'minimum p and nested thresholds')
    a=slots(x,dict(cuts(x))['fdr'])
    n=set.union(*(queen()[i] for i in a))-a
    check(len(a)==17 and len(n)==84 and len(a|n)==101,'neighborhood extent')
    for label,g in [('core',a),('neighbors',n),('both',a|n)]:
        check(u['linked']['fdr-'+label]==dict(slots=[sorted(g)]*2,
              ids=sorted(x['keys'][i] for i in g)),'FDR '+label)
    check(u['retained']==sorted(x['keys'][i] for i in a|n),'extent after filtering')
    return dict(minimum=[.001,.00001],size=[len(a),len(n),len(a|n)],links=sum(map(len,queen())))

def comparison(r):
    x,methods=originals(r)
    m=methods['medianLocal']
    u=r['native-visit58']
    check(same(u['compare'],summary(x,99999,m)),'sensitivity table')
    for label,cat,n in [('0.05','first',33),('0.05','second',15),('0.05','common',84),('fdr','common',3)]:
        a=slots(x,dict(cuts(x))[label])
        b=slots(m,dict(cuts(m))[label])
        s={'first':a-b,'second':b-a,'common':a&b}[cat]
        check(len(s)==n and u['linked'][label+'-'+cat]==dict(slots=[sorted(s)]*2,
              ids=sorted(x['keys'][i] for i in s)),'matched keys '+label+' '+cat)
    check(len(u['applied'])==2,'map count')
    for c,counts in zip([x,m],u['applied']):
        group=slots(c,dict(cuts(c))['fdr'])
        check(counts==[570-len(group)]+[sum(c['quadrant'][i]==v for i in group)
              for v in range(1,5)],'recolored legends')
    return dict(regular=u['compare'][0],fdr=u['compare'][-1],counts=u['applied'])

CASES=[
    ('1/16','16.2 16.3 16.4 16.5 16.5.2 16.5.3',sensitivity),
    ('1/17','17.2 17.5',comparison)
]
CHANGES=[('native-visit58',path,bad,fn) for path,bad,fn in [
    (['limited',5,-1],False,sensitivity),(['full',6,3],19,sensitivity),
    (['linked','fdr-neighbors','slots',0,0],-1,sensitivity),
    (['retained',0],'0',sensitivity),(['applied',0,1],42,comparison),
    (['linked','fdr-common','ids',1],'0',comparison),(['compare',0,4],3,comparison)
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit58',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book58.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book58.json'),'changed book58 evidence')
