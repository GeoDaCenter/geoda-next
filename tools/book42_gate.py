"""Reconstruct the ItalyBanks neighborhoods from coordinates and attributes."""
from hashlib import sha256
from json import dumps
from math import hypot, isclose
from pathlib import Path
from statistics import median
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit42', 'web-visit42', 'weightops39']
IMAGES = [name+'42' for name in ('mutual39','sets39','ties39','average39')]


def randik(seed):
    """GeoDa subtractive sequence, used only to order cutoff ties."""
    state = [0] * 55
    state[0] = a = 161803398 - seed
    b = 1
    for i in range(1,55):
        state[21*i % 55] = b
        a,b = b,(a-b) % 1000000000
    i = 0
    while True:
        i += 1
        offset = 31 if i <= 220 else 21
        state[i%55] = (state[i%55]-state[(i+offset)%55]) % 1000000000
        if i > 220:
            yield state[i%55]


def algebra(m,u):
    raw = [f['properties'] for f in features('ItalyBanks')]
    keys = [str(int(row['idd'])) for row in raw]
    n = len(keys)
    ref = read(ROOT/'tests/reference/weightlab35-legacy.json')
    check(m['revision']==ref['revision'] and n==len(set(keys))==261 and
          digest(ROOT/'assets/demo/ItalyBanks.geojson')==m['fixture']==ref['ItalyBanks']['fixture'],'fixture')
    check(m['passed'] and u['passed'] and m['comparisons']>=42525 and
          m['maxError']<1e-12 and m['negative']>=8,'native/Wasm + invalid operations')

    def ranked(i,x,y):
        return sorted((hypot(raw[i][x]-other[x],raw[i][y]-other[y]),j)
                      for j,other in enumerate(raw) if i!=j)

    streams = dict(random=randik(42),alternate=randik(43))
    rows = {key:[] for key in ['d73','k6','source','all',*streams]}
    tied = []
    threshold = 0
    for i,source in enumerate(keys):
        spatial = ranked(i,'XKM','YKM')
        threshold = max(threshold,spatial[0][0])
        rows['d73'].append({j for d,j in spatial if d<=73})
        rows['k6'].append({j for d,j in spatial[:6]})
        attr = ranked(i,'TE_OUT_11','TE_OUT_17')
        cutoff = attr[2][0]
        closer = {j for d,j in attr if d<cutoff}
        pool = [j for d,j in attr if d==cutoff]
        places = 3-len(closer)
        rows['source'].append({j for _,j in attr[:3]})
        rows['all'].append(closer.union(pool))
        for policy,rng in streams.items():
            chosen = sorted(pool,key=lambda j: next(rng))[:places] if len(pool)>places else pool
            rows[policy].append(closer.union(chosen))
        if len(pool)>places:
            tied.append(dict(source=source,**{p:[keys[j] for j in sorted(rows[p][i])]
                                              for p in ('all',*streams)}))

    check(all(isclose(t,threshold,rel_tol=1e-13) for t in (m['threshold'],u['threshold'])),'max-min')
    check(m['ties']==tied and len(tied)==11 and rows['random']!=rows['alternate'],'seeded KNN')
    check(tied[0]['source']=='13' and all(u['ties'][p]['ids']==tied[0][p] for p in ('all','random'))
          and u['ends']==sorted(tied[0]['all']),'tie selections')

    k,d = rows['k6'],rows['d73']
    reverse = [{j for j,r in enumerate(k) if i in r} for i in range(n)]
    rows['intersection'] = [a&b for a,b in zip(k,d)]
    rows['union'] = [a|b for a,b in zip(k,d)]
    rows['mutual'] = [a&b for a,b in zip(k,reverse)]
    rows['inclusive'] = [a|b for a,b in zip(k,reverse)]
    rows['average'] = rows['inclusive']
    rows['three'] = [a|b for a,b in zip(rows['inclusive'],d)]
    check(m['summary'].keys()==rows.keys(),'matrix inventory')
    for name,adj in rows.items():
        graph = dumps(list(map(sorted,adj)),separators=(',',':')).encode()
        fingerprint = sha256(graph).hexdigest()
        degree = list(map(len,adj))
        edges = sum(degree)
        stats = dict(links=edges,min=min(degree),max=max(degree),median=median(degree),
                     density=round(100*edges/n**2,2),
                     symmetric=all(i in adj[j] for i,row in enumerate(adj) for j in row))
        isolated = [key for key,deg in zip(keys,degree) if deg==0]
        check(m['summary'][name]==dict(stats,fingerprint=fingerprint,isolated=isolated),name+' topology')
        if name in ('d73','k6','union','intersection'):
            check(ref['ItalyBanks']['graphs'][name]==dict(edges=edges,sha256=fingerprint),name+' C++')
        if name not in ('alternate','source'):
            observed = u['ties'][name]['stats'] if name in ('random','all') else u[name]
            check(observed==dict(stats,isolates=len(isolated)),name+' properties')
    check(u['isolated']==sorted(m['summary']['mutual']['isolated'])==['187','191','269'],'isolates')

    weights = {j:((j in k[0])+(0 in k[j]))/2 for j in rows['inclusive'][0]}
    total = sum(raw[j]['SERV_16']*w for j,w in weights.items())
    first = dict(sum=total,weighted=total/sum(weights.values()),
                 binary=sum(raw[j]['SERV_16'] for j in weights)/len(weights))
    check(same(first,m['first']) and same(first,u['first']) and u['focus']==[keys[0]],'weighted lag')
    return dict(links={name:sum(map(len,adj)) for name,adj in rows.items()},
                threshold=threshold,ties=len(tied),isolated=u['isolated'],first=first)


def operations(reports):
    return algebra(reports['weightops39'],reports['native-visit42']['weights'])


CASES = [('1/11','11.2.1 11.3 11.3.1 11.3.2 11.3.3 11.6 11.6.1 11.6.2',operations)]
CHANGES = [
    ('native-visit42',['weights','mutual','links'],1954,operations),
    ('native-visit42',['weights','three','links'],5415,operations),
    ('native-visit42',['weights','ties','random','ids',0],'128',operations),
    ('native-visit42',['weights','isolated',1],'287',operations),
    ('native-visit42',['weights','first','weighted'],.6185833714285714,operations),
    ('weightops39',['summary','k6','fingerprint'],'invalid',operations),
    ('weightops39',['ties',0,'alternate',0],'265',operations),
    ('weightops39',['negative'],7,operations),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit42',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book42.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book42.json'),'changed book42 evidence')
