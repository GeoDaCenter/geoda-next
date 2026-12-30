"""II §§7.3 and 8.3–8.5. Validate assignments and Laplacians from original coordinates."""
from functools import lru_cache
from math import exp, fsum, isclose, sqrt
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit48','web-visit48','medoids48','starts48','laplacian48']
IMAGES=[label+'48' for label in ('pam-steps','initialization','adjacency','gaussian')]


def close(a,b):
    return isclose(a,b,abs_tol=1e-10,rel_tol=1e-10)


def vector(a,b):
    return len(a)==len(b) and all(close(x,y) for x,y in zip(a,b))


def medoids(a,b,ui):
    coords=[item['geometry']['coordinates'] for item in features('SevenPoints')]
    d=[[abs(x-u)+abs(y-v) for u,v in coords] for x,y in coords]
    shown=ui['pam']
    check(a['fixture']==digest(ROOT/'assets/demo/SevenPoints.geojson') and
          len(d)==a['rows']==7 and a['comparisons']>=1627 and 0<=a['maxError']<1e-12,'illustrated medoids')
    check(list(map(sum,d))==a['sums']==shown['sums']==[43,38,27,24,25,38,33],'Manhattan matrix totals')
    check(a['medoids']==shown['keys']==['2','5'] and
          shown['centers']==['4,7','3,7','3,5','2,5'],'chosen path and highlighted final medoids')

    def objective(ids):
        return sum(min(row[i] for i in ids) for row in d)

    for method,expected in [('book',[20,15,13,12]),('manual',[20,14,13,12]),('greedy',[14,13,12])]:
        r=a[method]
        check(r['distances']==d and len(r['build'])==2 and [s['cost'] for s in r['steps']]==expected,method+' trace')
        current=[]
        for stage in r['build']:
            all_costs={i:objective(current+[i]) for i in range(7) if i not in current}
            check({v['slot']:v['objective'] for v in stage['trials']}==all_costs and
                  stage['minimum']==min(all_costs,key=all_costs.get),'BUILD minimum')
            current.append(stage['chosen'])
        check(current==([3,0] if method=='greedy' else [3,6]),method+' seeds')
        for j,step in enumerate(r['steps']):
            check(current==step['medoids'] and step['cost']==objective(current),method+' objective')
            check(all(d[i][assigned]==min(d[i][c] for c in current) and assigned in current
                      for i,assigned in enumerate(step['assignment'])) and len(step['assignment'])==len(d),'nearest representative')
            check(len({(t['remove'],t['insert']) for t in step['trials']})==10,'all medoid exchanges')
            for trial in step['trials']:
                old,new=trial['remove'],trial['insert']
                joint=objective(current+[new])
                swapped=objective([new if i==old else i for i in current])
                check(old in current and new not in current and trial['delta']==swapped-step['cost'] and
                      trial['gain']==joint-step['cost'] and trial['penalty']==swapped-joint,'cached SWAP cost')
            changes=[t['delta'] for t in step['trials']]
            if step['choice'] is None:
                check(j==len(expected)-1 and step['minimum'] is None and min(changes)>=0,method+' optimum')
            else:
                check(step['minimum']==changes.index(min(changes)),method+' best exchange')
                trial=step['trials'][step['choice']]
                check(trial['delta']<0 and (method=='book' or trial['delta']==min(changes)),method+' chosen exchange')
                current[current.index(trial['remove'])]=trial['insert']
        check(sorted(current)==[1,4],'same optimum')
    check(shown['automatic']==[20,14,13,12] and shown['book']==[20,15,13,12],'two interactive paths')
    old=read(ROOT/'tests/reference/medians18-legacy.json')
    chicago=features('ChicagoSDOH')
    check(b['fixture']==old['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          len(chicago)==b['rows']==791 and b['comparisons']>=3278 and 0<=b['maxError']<1e-12,'Chicago data')
    for method in ['lab','build']:
        fit=b['starts'][method]
        shown=ui['starts'][method]
        reference=old['cases'][method]
        check(fit['values']==reference['labels'] and fit['medoids']==reference['medoids']==shown['medoids'] and
              close(fit['ratio'],reference['distanceRatio']) and close(fit['cost'],shown['cost']),method+' C++ medoids')
        check(shown['keys']==sorted(str(chicago[i]['id']) for i in reference['medoids']),method+' representatives')
    return dict(path=ui['pam'],starts=ui['starts'],boundary=a['boundary'])


@lru_cache(maxsize=1)
def spirals():
    points=features('Spirals')
    def standard(key):
        raw=[pt['properties'][key] for pt in points]
        avg=fsum(raw)/len(raw)
        sd=sqrt(fsum((v-avg)**2 for v in raw)/(len(raw)-1))
        return [(v-avg)/sd for v in raw]
    z=list(zip(standard('x'),standard('y')))
    return [[(x-u)**2+(y-v)**2 for u,v in z] for x,y in z]


@lru_cache(maxsize=5)
def graph(name):
    d=spirals()
    n=len(d)
    if name.startswith('sigma'):
        sigma=float(name[5:])
        w=[[0. if i==j else exp(-v/(2*sigma*sigma)) for j,v in enumerate(row)] for i,row in enumerate(d)]
    else:
        k=int(name[-1])
        nearest=[set(sorted((j for j in range(n) if j!=i), key=lambda j:row[j])[:k]) for i,row in enumerate(d)]
        def combine(i,j):
            links=(i in nearest[j])+(j in nearest[i])
            return float(links==2) if name=='mutual3' else links/2
        w=[[combine(i,j) for j in range(n)] for i in range(n)]
    degree=list(map(fsum,w))
    scale=[sqrt(v) if v>0 else 1. for v in degree]
    lap=[[1. if i==j else -v/scale[i]/scale[j] for j,v in enumerate(row)] for i,row in enumerate(w)]
    return degree,w,scale,lap


def spectral(a,u):
    points=features('Spirals')
    ref=read(ROOT/'tests/reference/spectral18-legacy.json')
    check(a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/Spirals.geojson') and
          a['rows']==len(points)==300 and a['comparisons']>=12100 and 0<=a['maxError']<1e-12,'Spirals')
    check(set(u)==set(a['cases'])=={'knn3','knn6','mutual3','sigma0.08','sigma0.707107'},'spectral settings')
    for name,case in a['cases'].items():
        old=ref['cases'][name]
        shown=u[name]
        degree,w,scale,lap=graph(name)
        check(case['slot']==0 and vector(case['degrees'],degree) and vector(case['weights'],w[0]) and
              close(case['degree'],degree[0]) and close(shown['degree'],degree[0]),name+' weights')
        check(vector(case['raw'],[degree[0]]+[-x for x in w[0][1:]]) and vector(case['normalized'],lap[0]),name+' Laplacians')
        check(len(case['embedding'])==300 and all(len(v)==2 for v in case['embedding']) and len(case['eigenvalues'])==2 and
              case['residual']<1e-8,name+' dimensions')
        for j,ev in enumerate(case['eigenvalues']):
            check(abs(ev-old['eigenvalues'][j])<1e-6,name+' reference eigenvalue')
            v=[z[j]*scale[i] for i,z in enumerate(case['embedding'])]
            check(close(fsum(x*x for x in v),1.) and
                  max(abs(fsum(x*y for x,y in zip(v,row))-v[i]*ev) for i,row in enumerate(lap))<1e-8,
                  name+' generalized eigenvector')
        check(abs(shown['ratio']-case['ratio'])<1e-6 and sum(case['sizes'])==300,name+' fit')
        if name=='mutual3':
            check(case['components']==10,'disconnected graph')
        else:
            check(case['sizes']==[old['values'].count(i) for i in [1,2]],name+' C++ cluster sizes')
        slots=sorted((i for i,x in enumerate(w[0]) if x>0),key=lambda i:(-w[0][i],i))
        visible=[0]+slots[:12]
        check([int(row[0]) for row in shown['matrix']]==visible,name+' inspected graph row')
        for row,j in zip(shown['matrix'],visible):
            check(vector(row[1:],[w[0][j],case['raw'][j],lap[0][j]]),name+' displayed values')
        if not name.startswith('sigma'):
            check(shown['keys']==sorted(str(points[i]['id']) for i in visible),name+' linked neighborhood')
    check(close(u['knn3']['degree'],2.5) and close(u['mutual3']['degree'],2.),'symmetrization')
    return dict(graphs={name:dict(degree=g['degree'],ratio=g['ratio']) for name,g in u.items()},boundary=a['boundary'])


def verify_medoid_steps(r):
    return medoids(r['medoids48'],r['starts48'],r['native-visit48'])


def verify_spectral_graphs(r):
    return spectral(r['laplacian48'],r['native-visit48']['graphs'])


CASES=[('2/7','7.3.1 7.3.2 7.3.4',verify_medoid_steps),
       ('2/8','8.3.1 8.4.1 8.4.2 8.4.3 8.5.2',verify_spectral_graphs)]
CHANGES=[
    ('medoids48',['sums',1],32,verify_medoid_steps),
    ('medoids48',['book','steps',0,'trials',0,'delta'],-10,verify_medoid_steps),
    ('medoids48',['manual','build',1,'minimum'],6,verify_medoid_steps),
    ('starts48',['starts','lab','medoids',0],0,verify_medoid_steps),
    ('native-visit48',['pam','keys',0],'4',verify_medoid_steps),
    ('native-visit48',['pam','automatic',1],15,verify_medoid_steps),
    ('native-visit48',['starts','build','cost'],570,verify_medoid_steps),
    ('laplacian48',['cases','knn3','degrees',0],3,verify_spectral_graphs),
    ('laplacian48',['cases','knn3','embedding',7,1],1,verify_spectral_graphs),
    ('laplacian48',['cases','mutual3','components'],2,verify_spectral_graphs),
    ('native-visit48',['graphs','knn3','keys',0],'0',verify_spectral_graphs),
    ('native-visit48',['graphs','sigma0.08','matrix',1,3],0,verify_spectral_graphs),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit48',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book48.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book48.json'),'changed book48 evidence')
