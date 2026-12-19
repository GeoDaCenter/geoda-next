"""II §6.3.4.2. Check both gains, all 20 rows and four refitted partitions."""
from math import isclose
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


NAMES=['native-visit135','web-visit135','elbow135']
IMAGES=['evolution135','refit135']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'fit or change')


def rounded(a,b,places=6):
    if b is None:
        check(a is None,'undefined change')
    else:
        check(a is not None and abs(a-b)<=.500001*10**(-places),'rounded table entry')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/sensitivity44-legacy.json')
    raw=features('ChicagoSDOH')
    check(a['passed'] and u['passed'] and len(raw)==791 and
          a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          a['revision']==ref['revision'] and a['comparisons']>=12301 and a['maxError']<1e-8,
          'ChicagoSDOH source and both engines')
    cases={i:ref['cases']['zscore' if i==8 else 'k'+str(i)] for i in range(2,21)}
    cases[1]=dict(within=(791-1)*4,ratio=0)
    table=u['table']
    check(len(a['rows'])==len(table['table'])==20 and table['blocked'],'20 visible k and k=1 inspection only')
    for k,row in enumerate(a['rows'],1):
        check(row['k']==k,'k sequence')
        near(row['within'],cases[k]['within'])
        near(row['ratio'],cases[k]['ratio'])
        near(row['ratio'],1-row['within']/3160)
        gain=None if k==1 else cases[k]['ratio']-cases[k-1]['ratio']
        relative=None if k<=2 else gain*100/cases[k-1]['ratio']
        for name,v in [('gain',gain),('relative',relative)]:
            if v is None:
                check(row[name] is None,'undefined initial growth')
            else:
                near(row[name],v)
        visible=table['table'][k-1]
        check(len(visible)==4,'all four columns')
        for actual,value,p in zip(visible,[row['within'],row['ratio'],gain,relative],[3,6,6,3]):
            rounded(actual,value,p)
    for key,middle in [('intervals',8),('adjusted',10)]:
        for i,(start,end) in enumerate([(5,middle),(middle,15)]):
            delta=cases[end]['ratio']-cases[start]['ratio']
            change=100*delta/cases[start]['ratio']
            per=delta/(end-start)
            visible=table[key][i]
            rounded(visible[0],delta)
            rounded(visible[1],change,3)
            rounded(visible[2],per)
            if key=='intervals':
                point=a['intervals'][i]
                check((point['from'],point['to'])==(start,end),'book ranges')
                near(point['gain'],delta)
                near(point['relative'],change)
                near(point['perGroup'],per)
    counts=[]
    for k,old in [(5,8),(10,5),(15,10),(8,15)]:
        tag='k'+str(k)
        row=a['selections'][tag]
        ui=u[tag]
        canonical=lambda v:[v.index(i) for i in v]
        check(canonical(row['labels'])==canonical(cases[k]['labels']),'GeoDa partition')
        keys=sorted(str(raw[i]['id']) for i,v in enumerate(row['labels']) if v==1)
        check(ui['k']==k and ui['old']==old and ui['n']==ui['orange']==len(keys)
              and ui['keys']==keys==row['keys'],'refit C1 selection')
        near(ui['within'],cases[k]['within'])
        near(ui['ratio'],cases[k]['ratio'])
        counts.append(len(keys))
    check(counts==[200,107,70,154],'linked groups')
    rounded(.685,cases[8]['ratio'],3)
    rounded(.786,cases[15]['ratio'],3)
    return dict(rows=20,linked=counts,intervals=a['intervals'])


def lesson(r):
    return verify_data(r['elbow135'],r['native-visit135'])


CASES=[('2/6','6.3.4.2',lesson)]
CHANGES=[
    ('elbow135',['rows',0,'within'],3161,lesson),
    ('elbow135',['rows',1,'relative'],0,lesson),
    ('elbow135',['rows',12,'ratio'],.685,lesson),
    ('elbow135',['intervals',0,'gain'],.101,lesson),
    ('elbow135',['selections','k10','labels',0],0,lesson),
    ('native-visit135',['table','table',1,3],0,lesson),
    ('native-visit135',['table','adjusted',1,2],.02,lesson),
    ('native-visit135',['table','blocked'],False,lesson),
    ('native-visit135',['k5','keys',0],'0',lesson),
    ('native-visit135',['k8','old'],10,lesson),
    ('native-visit135',['k15','orange'],71,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit135',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book135.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book135.json'),'changed book135 evidence')
