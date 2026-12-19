"""Vol II §§6.3.4, 7.2. Check the complete restart stream against C++."""
from math import isclose
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit75','web-visit75','restarts75']
IMAGES=['random75','bound75','medians75']


def near(a,b,label):
    check(isclose(a,b,rel_tol=2e-12,abs_tol=1e-10),label)


def pairs(n):
    return n*(n-1)//2


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/restarts75-legacy.json')
    fs=features('ChicagoSDOH')
    check(a['passed'] and u['passed'] and len(fs)==a['rows']==791 and
          a['fixture']==ref['sha256']==digest(ROOT/a['source']) and
          a['fields']==ref['fields'] and len(a['fields'])==16 and a['revision']==ref['revision'] and
          a['rejections']==5 and a['comparisons']>=1137150 and a['maxError']<1e-9,'source, gate and engines')
    cases=a['cases']
    check(cases.keys()==ref['cases'].keys() and len(cases)==13,'restart recipes')
    total=0
    tasks={'random':48,'bound':69,'splitBound':133,'medians':70,'medBound':70}
    for name,expected in ref['cases'].items():
        c=cases[name]
        for k in ['labels','trials','accepted','bestSeed','starts']:
            check(c[k]==expected[k],name+' · '+k)
        for k in ['cost','within','ratio']:
            near(c[k],expected[k],name+' · '+k)
        near(c['ratio'],1-c['within']/3160,name+' · BSS/TSS')
        if name in ['medians','medBound']:
            check(round(c['distanceRatio'],6)==.527177,'K Medians · Manhattan within / total')
        total+=c['starts']
        k=expected['k']
        first=c['first']
        start,final=first['labels'],c['labels']
        check(first['seed']==expected['seed'] and len(start)==len(final)==791 and
              set(start)==set(range(k)) and set(final)==set(range(1,k+1)),name+' · complete partitions')
        counts=[[0]*k for _ in range(k)]
        populations=[0]*k
        for i,(g,h) in enumerate(zip(start,final)):
            counts[g][h-1]+=1
            populations[g]+=fs[i]['properties']['Pop2014']
        bound=expected['bound']
        check(first['feasible']==(min(populations)>=bound) and counts==c['counts'],name+' · feasibility and overlaps')
        common=sum(pairs(n) for row in counts for n in row)
        split=sum(pairs(sum(row)) for row in counts)-common
        joined=sum(pairs(sum(col)) for col in zip(*counts))-common
        check((split,joined)==(c['split'],c['joined']),name+' · pair changes')
        if name not in tasks:
            continue
        v=u[name]
        check(v['mode']==('split' if name=='splitBound' else 'fused') and v['bound']==bound and
              v['feasible']==first['feasible'],name+' · visible sampler')
        for field in ['accepted','bestSeed','starts','split','joined','counts']:
            check(v[field]==c[field],name+' · visible '+field)
        for field in ['cost','within','ratio']:
            near(v[field],c[field],name+' · visible '+field)
        near(v['firstCost'],first['cost'],name+' · first point')
        cluster=final[start.index(0)]
        keys=sorted(str(f['id']) for g,h,f in zip(start,final,fs) if g==0 and h==cluster)
        check(v['cluster']==c['cluster']==cluster and keys==v['keys']==c['keys'] and
              len(keys)==v['selected']==tasks[name],name+' · linked tracts')
    changed={}
    for name in ['first','random','bound','alt','k15']:
        other=cases['split'+name.capitalize()]
        changed[name]=sum(i!=j for i,j in zip(cases[name]['labels'],other['labels']))
    check(changed==a['changed']==dict(first=632,random=0,bound=204,alt=183,k15=745),'FP contraction')
    check(total==1392 and round(cases['random']['ratio'],3)==round(cases['plus']['ratio'],3)==.685 and
          cases['random']['labels']!=cases['plus']['labels'],'different solutions with the same rounded fit')
    return dict(starts=total,labels=total*791,changed=changed,linked=list(tasks.values()),boundary=a['boundary'])


def lesson(r):
    return verify_data(r['restarts75'],r['native-visit75'])


CASES=[('2/6','6.3.4.1 6.3.4.4',lesson),('2/7','7.2.1 7.2.2',lesson)]
CHANGES=[
    ('restarts75',['changed','first'],0,lesson),
    ('restarts75',['cases','random','trials'],'bad',lesson),
    ('restarts75',['cases','alt','labels',10],-1,lesson),
    ('restarts75',['cases','first','within'],996.77,lesson),
    ('restarts75',['cases','bound','accepted'],6,lesson),
    ('restarts75',['cases','splitBound','bestSeed'],145,lesson),
    ('restarts75',['cases','medians','distanceRatio'],.5272,lesson),
    ('restarts75',['cases','medBound','first','labels',0],-1,lesson),
    ('native-visit75',['random','counts',0,0],-1,lesson),
    ('native-visit75',['bound','split'],0,lesson),
    ('native-visit75',['splitBound','mode'],'fused',lesson),
    ('native-visit75',['medBound','keys',0],'bad',lesson),
    ('native-visit75',['medians','cost'],1347.45,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit75',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book75.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book75.json'),'changed book75 evidence')
