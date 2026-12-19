"""GeoDa II §§6.2.1–3, 6.3.4.3. Recompute each allocation and all candidate weights."""
from math import dist, fsum, isclose
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit44','web-visit44','relocate44','sensitivity44']
IMAGES=['relocation44','seed-choice44','elbow44']


def close(a,b):
    return isclose(a,b,rel_tol=1e-11,abs_tol=1e-11)


def equal_list(a,b):
    return len(a)==len(b) and all(close(x,y) for x,y in zip(a,b))


def mean(points):
    return [fsum(v)/len(points) for v in zip(*points)]


def walk(record,points,ids,total):
    check(record['rows']==points and record['seeds']==ids and equal_list(record['mean'],mean(points)), 'initial values')
    centers=[points[i] for i in ids]
    previous=None
    for step in record['steps']:
        distances=[[dist(p,v) for v in centers] for p in points]
        labels=[row.index(min(row)) for row in distances]
        moved=[] if previous is None else [i for i,v in enumerate(labels) if previous[i]!=v]
        check(step['labels']==labels and step['moved']==moved, 'nearest-center assignment')
        check(len(step['centers'])==2 and all(equal_list(a,b) for a,b in zip(centers,step['centers'])) and
              len(step['distances'])==7 and all(equal_list(a,b) for a,b in zip(distances,step['distances'])), 'assignment distances')
        groups=[[p for p,v in zip(points,labels) if v==i] for i in range(2)]
        centers=[mean(group) for group in groups]
        check(len(step['next'])==2 and all(equal_list(a,b) for a,b in zip(centers,step['next'])) and
              step['sizes']==list(map(len,groups)), 'updated means and counts')
        errors=[dist(p,centers[g])**2 for p,g in zip(points,labels)]
        within=fsum(errors)
        ss=[fsum(e for e,g in zip(errors,labels) if g==i) for i in range(2)]
        check(equal_list(step['errors'],errors) and equal_list(step['groups'],ss) and
              close(step['within'],within) and close(step['ratio'],1-within/total), 'sum of squares')
        previous=labels


def lesson(a,b,u):
    points=[[2,3],[4,2],[4,5],[6,6],[7,6],[8,8],[9,6]]
    check(a['fixture']==digest(ROOT/'assets/demo/SevenPoints.geojson') and
          [row['geometry']['coordinates'] for row in features('SevenPoints')]==points and
          a['comparisons']>=545 and 0<=a['maxError']<1e-12,'seven points')
    total=fsum(dist(p,mean(points))**2 for p in points)
    check(close(a['total'],total) and close(u['manual']['total'],total) and round(total,3)==62.286,'total SS')
    walk(a['manual'],points,[3,6],total)
    walk(a['plus'],points,[2,5],total)
    steps=a['manual']['steps']
    check(len(steps)==len(u['manual']['steps'])==4 and len(a['plus']['steps'])==3 and
          [step['moved'] for step in steps]==[[],[4],[3],[]] and
          a['limited']['steps']==steps[:2] and a['selected']==u['keys']==['5'],'moves and iteration limit')
    for step,shown,wss in zip(steps,u['manual']['steps'],[30.9,22.667,15.333,15.333]):
        check(round(step['within'],3)==wss and close(shown['wss'],step['within']) and
              close(shown['ratio'],step['ratio']) and shown['moved']==','.join(str(i+1) for i in step['moved']), 'visible relocation')
    draws=a['plus']['draws']
    check(len(draws)==2 and len(u['plus'])==7 and all(len(row)==2 for row in u['plus']),'initialization')
    for j,chosen in enumerate([2,5]):
        costs=[1 if j==0 else dist(p,points[2])**2 for p in points]
        weights=[cost/fsum(costs) for cost in costs]
        check(draws[j]['draws']==j+1 and draws[j]['chosen']==chosen and equal_list(draws[j]['probabilities'],weights),'candidate weights')
        check(all(close(row[j]['p'],weights[i]) and row[j]['chosen']==(i==chosen) for i,row in enumerate(u['plus'])),'KMeans++ table')

    legacy=read(ROOT/'tests/reference/sensitivity44-legacy.json')
    check(b['fixture']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson')==legacy['sha256'] and
          b['rows']==791 and b['comparisons']>=14700 and 0<=b['maxError']<1e-12, 'Chicago data')
    check(set(u['transforms'])==set(b['cases'])=={'zscore','mad','raw','demean','range','adjust'}, 'all transformations')
    for name,fit in b['cases'].items():
        cpp=legacy['cases'][name]
        shown=u['transforms'][name]
        check(fit['labels']==cpp['labels'] and fit['sizes']==[cpp['labels'].count(i) for i in range(1,9)] and
              all(close(fit[k],cpp[k]) and close(fit[k],shown[k]) for k in ('ratio','within')),name+' transformation')
    plot=b['elbow']
    check([row['k'] for row in plot]==list(range(1,21)) and close(plot[0]['within'],3160) and plot[0]['ratio']==0,'elbow')
    for row in plot[1:]:
        cpp=legacy['cases']['zscore' if row['k']==8 else 'k'+str(row['k'])]
        check(close(row['within'],cpp['within']) and close(row['ratio'],cpp['ratio']),'k vs C++')
    check([row['k'] for row in u['elbow']]==[8,9,10,15],'inspect k')
    for row in u['elbow']:
        i=row['k']-1
        check(close(row['gain'],plot[i]['ratio']-plot[i-1]['ratio']) and
              close(row['ratio'],plot[i]['ratio']) and close(row['within'],plot[i]['within']), 'gain in explained variance')
    return dict(example=u['manual'],moved=u['keys'],transforms=u['transforms'],elbow=u['elbow'],boundary=[a['boundary'],b['boundary']])


def check_case(r):
    return lesson(r['relocate44'],r['sensitivity44'],r['native-visit44'])


CASES=[('2/6','6.2.1 6.2.2 6.2.3 6.3.4 6.3.4.3',check_case)]
CHANGES=[
    ('relocate44',['manual','steps',1,'moved'],[3],check_case),
    ('relocate44',['manual','steps',2,'next',0,0],3.33,check_case),
    ('relocate44',['plus','draws',1,'probabilities',2],.1,check_case),
    ('sensitivity44',['cases','mad','labels',0],9,check_case),
    ('sensitivity44',['elbow',14,'ratio'],.685,check_case),
    ('native-visit44',['keys',0],'4',check_case),
    ('native-visit44',['manual','steps',0,'wss'],30,check_case),
    ('native-visit44',['plus',2,0,'chosen'],False,check_case),
    ('native-visit44',['elbow',0,'gain'],0,check_case),
    ('native-visit44',['transforms','raw','ratio'],.685,check_case),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit44',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book44.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book44.json'),'changed book44 evidence')
