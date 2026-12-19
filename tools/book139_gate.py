"""II §12.3. Derive entropy, signed mutual information terms and NID from the source groups."""
from math import isclose,log
from pathlib import Path
from statistics import mean,stdev
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save


NAMES=['native-visit139','web-visit139','information139']
IMAGES=['negative139','match139']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'information term')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/validity22-legacy.json')
    raw=features('Ceara')
    n=len(raw)
    check(a['passed'] and u['passed'] and n==184 and a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['revision']==ref['revision'] and a['comparisons']>=8316 and a['maxError']<1e-10,
          'Ceará and dual engine comparisons')
    check(len(a['pairs'])==10 and a['pairs'].keys()==ref['pairs'].keys(),'all pairs')
    linked={}
    for name,r in a['pairs'].items():
        left,right=name.split('-')
        canonical=lambda v:[v.index(i) for i in v]
        check(canonical(r['x'])==canonical(ref['cases'][left]['labels']) and
              canonical(r['y'])==canonical(ref['cases'][right]['labels']),'C++ members')
        overlap=[[[] for _ in range(12)] for _ in range(12)]
        for i,(x,y) in enumerate(zip(r['x'],r['y'])):
            overlap[x-1][y-1].append(i)
        matrix=[[len(c) for c in row] for row in overlap]
        check(matrix==r['counts'],'overlap table')
        sx,sy=list(map(sum,matrix)),list(map(sum,zip(*matrix)))
        h=[-sum(v/n*log(v/n) for v in sizes) for sizes in (sx,sy)]
        e=[[p*q/n for q in sy] for p in sx]
        terms=[[v/n*log(v/e[i][j]) if v else 0 for j,v in enumerate(row)] for i,row in enumerate(matrix)]
        check(len(r['terms'])==12 and all(len(row)==12 for row in r['terms']),'matrix dimensions')
        for i,row in enumerate(terms):
            for j,term in enumerate(row):
                near(r['terms'][i][j],term)
        # H(X)+H(Y)-H(X,Y) is independent of the UI cell-sum expression.
        mi=sum(h)+sum(v/n*log(v/n) for row in matrix for v in row if v)
        nid=1-mi/max(h)
        near(mi,r['mi'])
        near(mi/log(2),r['bits'])
        near(nid,r['nid'])
        near(nid,ref['pairs'][name]['nid'])
        for i in range(2):
            near(h[i],r['entropy'][i])
        if name not in ('kmeans-skater','schc-redcap'):
            continue
        low=min((terms[i][j],i+1,j+1) for i in range(12) for j in range(12))
        check(low[0]<0,'negative term')
        picks=([(1,0),(1,1)] if left=='kmeans' else [(3,0),(3,4)])+[low[1:]]
        lengths=[]
        for t,(i,j) in enumerate(picks):
            choice=r['chosen'][t]
            visit=u[name][t]
            slots=overlap[i-1][j-1] if j else sum(overlap[i-1],[])
            keys=sorted(str(raw[q]['id']) for q in slots)
            count=len(keys)
            lengths.append(count)
            check((choice['i'],choice['j'])==(i,j) and visit['keys']==keys==choice['keys'] and
                  visit['n']==count and visit['painted']==[count,count],'two maps and selected rows')
            if not j:
                continue
            check(visit['at']==f'{i}-{j}','active intersection')
            for unit,scale in [('bits',log(2)),('nats',1)]:
                view=visit[unit]
                for k,v in [('term',terms[i-1][j-1]/scale),('mi',mi/scale),('nid',nid),
                            ('observed',count),('expected',e[i-1][j-1])]:
                    check(abs(view[k]-v)<.00000051,'log base and rounded measures')
        linked[name]=lengths
    ranking=sorted(ref['pairs'],key=lambda key:ref['pairs'][key]['nid'])
    check(ranking==a['ranking'] and ranking[0]=='schc-redcap' and
          ranking[-2:]==['kmeans-skater','ward-skater'],'NID ranking')
    check(linked=={'kmeans-skater':[31,21,4],'schc-redcap':[21,16,2]},'illustrations')
    return dict(cells=1440,linked=linked,ranking=ranking)


def lesson(r):
    return verify_data(r['information139'],r['native-visit139'])


CASES=[('2/12','12.3.1.2 12.3.2.1',lesson)]
CHANGES=[
    ('information139',['pairs','kmeans-skater','terms',0,0],0,lesson),
    ('information139',['pairs','schc-redcap','bits'],0,lesson),
    ('information139',['pairs','ward-skater','counts',1,1],-1,lesson),
    ('information139',['pairs','ward-redcap','nid'],0,lesson),
    ('information139',['ranking',0],'ward-skater',lesson),
    ('native-visit139',['schc-redcap',0,'n'],20,lesson),
    ('native-visit139',['schc-redcap',1,'bits','mi'],0,lesson),
    ('native-visit139',['kmeans-skater',1,'nats','expected'],21,lesson),
    ('native-visit139',['kmeans-skater',2,'nats','term'],.01,lesson),
    ('native-visit139',['kmeans-skater',2,'keys',0],'0',lesson),
    ('native-visit139',['schc-redcap',1,'painted',0],15,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit139',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book139.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book139.json'),'changed book139 evidence')
