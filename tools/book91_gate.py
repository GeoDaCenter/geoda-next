"""II §11.3.1.1. Recompute the four enclave choices and submitted AZP seed."""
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


NAMES=['native-visit91','web-visit91','enclaves91']
IMAGES=['enclaves91','feasible91']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'enclave sum of squares')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/enclaves91-legacy.json')
    meta=read(ROOT/'tests/reference/arizona33-legacy.json')
    rows=[f['properties'] for f in features('Arizona14')]
    check(a['passed'] and u['passed'] and a['rejected']==6 and len(rows)==14 and
          a['fixture']==ref['sha256']==meta['sha256']==digest(ROOT/'assets/demo/Arizona14.geojson') and
          a['revision']==ref['revision']==meta['revision'] and a['boost']==ref['boost']=='1_90' and
          a['comparisons']>=887 and a['maxError']<1e-10,'Arizona exercise inputs')
    check([r['county_id'] for r in rows]==list(range(1,15)),'Arizona key order')
    core=[0,1,3,4,0,1,3,2,0,4,1,4,0,3]
    r,s,b=a['exercise'],u['start'],u['best']
    check(a['core']==core and r['forced']==[8,12] and r['free']==[0,4] and r['changing']==[1,4] and
          r['best']==s['best']==3 and s['free']=='1, 5' and s['forced']=='9, 13' and
          s['keys']==['1','5'] and s['start']==234253,'starting regions')
    graph=meta['adjacency']
    for i,expected in [(8,{3}),(12,{1}),(0,{1,4}),(4,{1,4})]:
        check({core[j] for j in graph[i]}-{0}==expected,'enclave adjacency')
    core[8]=3
    core[12]=1
    check(len(r['plans'])==4 and len(s['scores'])==5 and
          a['printed']==[1.7899,9.1840,9.1762,6.5476,6.2903],'all Figure 11.26 trials')
    def ss(ids,f):
        v=[r[f] for r in rows]
        center=mean(v[i] for i in ids)
        return sum((v[i]-center)**2 for i in ids)/stdev(v)**2
    for m,(p,pair,t,printed) in enumerate(zip([r['base'],*r['plans']],[(0,0),(1,1),(1,4),(4,1),(4,4)],s['scores'],a['printed'])):
        core[0],core[4]=pair
        check(p['labels']==core and len(p['regions'])==4 and p['valid']==t['valid']==(m>=2),'assignment and feasibility')
        total=affected=extra=0.
        for j,group in enumerate(p['regions'],1):
            ids=[i for i,x in enumerate(core) if x==j]
            population=sum(rows[i]['PO90'] for i in ids)
            check(group['lower']==population and group['reason']==('Below minimum' if population<250000 else ''),'raw population bound')
            loss=ss(ids,'ue90')
            near(group['ss'],loss)
            total+=loss
            extra+=ss(ids,'PO90')
            if j in [1,4]:
                affected+=loss
        if m:
            near(a['variants']['multi'][m-1],total+extra)
        for item in [t,p]:
            near(item['affected'],affected)
            near(item['within'],total)
        check(abs(affected-printed)<.00025,'printed sums within rounding tolerance')
    check(a['variants']['chain']==8 and a['variants']['equality'] and a['variants']['capped'] is None,'alternative constraints')
    check(core==ref['initial']==b['labels'] and b['sum']==322398 and b['blocked'] and
          a['keys']==b['keys']==u['after']==['1','10','12','4','5'] and u['saved']=='CLinit','linked feasible candidate')
    check(u['azp']['components']==[1]*4 and a['azp']['values']==ref['values'],'original AZP memberships')
    near(total,ref['initialSS'])
    for label in ('initialSS','withinSS'):
        near(a['azp']['metrics'][label],ref[label])
        near(u['azp'][label],ref[label])
    return dict(forced=[9,13],linked=[2,5],trials=4,feasible=3,initialSS=ref['initialSS'],
                withinSS=ref['withinSS'],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['enclaves91'],r['native-visit91'])


CASES=[('2/11','11.3.1.1',lesson)]
CHANGES=[
    ('enclaves91',['exercise','forced',0],9,lesson),
    ('enclaves91',['exercise','plans',0,'valid'],True,lesson),
    ('enclaves91',['exercise','plans',1,'affected'],9.1762,lesson),
    ('enclaves91',['exercise','plans',2,'regions',3,'lower'],277334,lesson),
    ('enclaves91',['variants','multi',0],9,lesson),
    ('enclaves91',['azp','values',0],9,lesson),
    ('native-visit91',['start','scores',0,'affected'],1.7899,lesson),
    ('native-visit91',['start','keys',0],'4',lesson),
    ('native-visit91',['best','blocked'],False,lesson),
    ('native-visit91',['after',0],'13',lesson),
    ('native-visit91',['azp','withinSS'],7.04,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit91',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book91.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book91.json'),'changed book91 evidence')
