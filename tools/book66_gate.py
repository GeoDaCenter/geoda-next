"""Classic metric scaling, the Gram identity and observed SMACOF iterations."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit66', 'web-visit66', 'diagnostic66']
IMAGES=[k+'66' for k in ['gram', 'majorize']]

from statistics import mean,stdev
from math import sqrt,isclose
FIELDS='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split()

def close(a,b):
    return isclose(a,b,abs_tol=1e-10,rel_tol=1e-10)

def inspect(r):
    report=r['diagnostic66']
    ui=r['native-visit66']
    n=261
    check(report['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          report['n']==n and report['x']==FIELDS and report['checked']==138346 and
          0<=report['maxError']<1e-10,'input and equivalence')
    cases=report['cases']
    check(ui['keys']==ui['after']==['36','8'],'selected ID')
    raw=[[row['properties'][x] for row in features('ItalyBanks')] for x in FIELDS]
    normalized=[]
    for col in raw:
        avg,sd=mean(col),stdev(col)
        normalized.append([(v-avg)/sd for v in col])
    dot=sum(c[1]*c[7] for c in normalized)
    d=sum((c[1]-c[7])**2 for c in normalized)
    l1=sum(abs(c[1]-c[7]) for c in normalized)
    exact=cases['exact']
    check(close(exact['total'],2600) and cases['one']['iterations']==1 and not cases['one']['converged']
          and not cases['first']['converged'] and len(cases['three']['power'])==3,'truncated and 3D')
    for method,(stress,rank,it,target,distance) in {
       'power':(.394,.804,78,'L2',sqrt(d)),
       'euclidean':(.593,.910,421,'L2²',d),
       'manhattan':(.363,.782,713,'sqrt(L1)',sqrt(l1)),
    }.items():
        v=cases[method]
        u=ui[method]
        check(v['iterations']==it and v['converged'] and v['target']==target and
              round(v['stress'],3)==stress and round(v['rank'],3)==rank,method+' figures 3.3, 3.8, 3.9')
        p=v['pair']
        check(p==u['chosen'] and close(p['squared'],d) and close(p['gram'],dot)
              and close(p['target'],distance) and close(p['grand'],5200/n)
              and close(p['centered'],dot) and close(p['squared']-p['row']-p['col']+p['grand'],-2*dot),
              method+' double centering')
        if method=='power':
            for i,key in enumerate(['one','two']):
                eig=exact['scoresSquared'][i]
                step,a,b=v['power'][i]
                t=u[key]
                check(step==t['step']==[50,78][i] and [t['value'],t['movement']]==b and
                      t['first']==a[0] and close(b[0],eig) and 0<b[1]<1e-12 and
                      len(u['axis'+str(i+1)])==3 and all(close(actual,expected) for actual,expected in
                          zip(u['axis'+str(i+1)],[eig,eig/260,eig/26])),'Rayleigh quotient')
            check(u['first']['step']==1 and u['first']['value']==u['two']['first'],'rewind')
        else:
            a,b,c,end,movement=v['objective']
            check(u['invalid'] and u['recovered']==p and a>b>c>end>0 and
                  [u[k]['step'] for k in ['first','intermediate','last']]==[0,25,it] and
                  [u[k]['value'] for k in ['first','intermediate','last']]==[a,c,end] and
                  u['last']['movement']==movement and 0<movement<1e-6,'majorization timeline')
    check(cases['first']['objective'][:2]==cases['euclidean']['objective'][:2],'step 1')
    return dict(ids=ui['keys'],gram=dot,comparisons=report['checked'],objective={
        m:cases[m]['objective'] for m in ['euclidean','manhattan']})

CASES=[('2/3','3.2 3.2.1 3.2.1.1 3.2.1.2 3.2.1.3 3.3 3.3.1',inspect)]
CHANGES=[
    ('native-visit66',['keys'],['1'],inspect),
    ('native-visit66',['power','two','value'],100,inspect),
    ('native-visit66',['power','chosen','centered'],1,inspect),
    ('native-visit66',['euclidean','last','movement'],.04,inspect),
    ('native-visit66',['manhattan','invalid'],False,inspect),
    ('diagnostic66',['cases','manhattan','stress'],.593,inspect),
    ('diagnostic66',['cases','first','converged'],True,inspect),
    ('diagnostic66',['cases','three','power'],[],inspect),
    ('diagnostic66',['cases','euclidean','objective',1],0,inspect),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit66',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book66.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book66.json'),'changed book66 evidence')
