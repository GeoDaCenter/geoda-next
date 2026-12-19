"""II §4.2. Entropy, asymmetric KL and pre-symmetrization profiles."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit90', 'web-visit90', 'information90']
IMAGES=[k+'90' for k in ['entropy', 'gaussian']]

from math import dist, exp, log, fsum
from statistics import stdev,mean
from book71_gate import near


def stats(row,p):
    h=-fsum(x*log(x) for x in p if x>0)
    for field,value in zip(['nats','bits','power','effective'],[h,h/log(2),2**h,exp(h)]):
        near(row[field],value,field)


def inspect(r):
    raw=r['information90']
    ui=r['native-visit90']
    ref=read(ROOT/'tests/reference/forces71-legacy.json')
    check(raw['fixture']==ref['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          raw['fields']==ref['cases'][0]['x'] and raw['comparisons']>5000 and raw['maxError']<1e-10,'fit baseline')
    records=features('ItalyBanks')
    keys=[str(f['id']) for f in records]
    cols=[]
    for field in raw['fields']:
        xs=[f['properties'][field] for f in records]
        mu,sd=mean(xs),stdev(xs)
        cols.append([(x-mu)/sd for x in xs])
    scale=max(map(max,cols))
    data=[tuple(x/scale for x in row) for row in zip(*cols)]
    table=[[.25]*4,[.125,.125,.25,.5],[.125,.125,.125,.625]]
    total=0
    for ix,(case,i,target) in enumerate([('base',66,30),('alt',66,50),('kd',205,30)]):
        a=raw['cases'][case]
        check(a['slot']==i and a['target']==target and len(a['examples'])==3,'case and focal record')
        if ix<2:
            check(a['digest']==ref['cases'][ix]['hash'],'frozen C++ coordinates')
        for k,row in enumerate(a['examples']):
            p=table[k]
            check(row['values']==p,'four events')
            stats(row,p)
            near(row['power'],[2.614,2.318,2.105][k],'printed example',.001)
            for j,q in enumerate(table):
                near(row['kl'][j],fsum(u*log(u/v) for u,v in zip(p,q)),'asymmetric KL')
        distances=sorted((dist(row,data[i]),j) for j,row in enumerate(data) if i!=j)
        for field,power,n in [('input',1,3*target),('gaussian',2,260)]:
            v=a[field]
            values=v['rows']
            check(len(values)==n and v['beta']>0,'neighbor support')
            ordered=sorted(values,key=lambda row:(-row[2],row[0]))
            expected=[(d**power,j) for d,j in distances[:n]]
            denom=fsum(exp(-v['beta']*d) for d,j in expected)
            for (j,x,p),(d,z) in zip(ordered,expected):
                check(j==z,'neighbor ID')
                near(x,d,'distance power')
                near(p,exp(-v['beta']*d)/denom,'conditional probability')
            probs=[item[2] for item in ordered]
            total+=n
            stats(v,probs)
            check(abs(log(v['effective']/target))<1e-5,'effective count')
            if case!='base':
                continue
            entry,cut,count=('entropy',.5,7) if power==1 else ('gaussian',.9,26)
            s=ui[entry]
            check(s['size']==n and fsum(probs[:count-1])<cut<=fsum(probs[:count]),'mass cutoff')
            near(s['cumulative'],fsum(probs[:count]),'UI cumulative')
            for col in ['beta','effective']:
                near(s[col],v[col],'display '+col)
            check(s['keys']==sorted([keys[i]]+[keys[j] for _,j in expected[:count]]),'cumulative brush')
            if power==1:
                check(s['examples']==[[e['nats'],e['power']] for e in a['examples']],'UI entropy')
                for x,y in zip(s['kl'],[.291,.313,.173]):
                    near(x,y,'printed KL',.001)
                check(len(s['kl'])==3,'KL directions')
            else:
                check(ui['pair']['keys']==sorted([keys[i],keys[expected[1][1]]]),'pair brush')
                near(ui['pair']['probability'],probs[1],'pair weight')
    return dict(printedPowers=[2.614,2.318,2.105],focal=keys[66],profiles=6,
                probabilities=total,linked=[8,27,2],cppLayouts=2)

CASES=[('2/4','4.2 4.2.1',inspect)]
CHANGES=[
    ('information90',['cases','base','examples',2,'power'],1,inspect),
    ('information90',['cases','base','examples',1,'kl',2],0,inspect),
    ('information90',['cases','kd','input','rows',0,1],0,inspect),
    ('information90',['cases','alt','gaussian','rows',4,2],0,inspect),
    ('information90',['cases','base','input','beta'],10,inspect),
    ('native-visit90',['entropy','kl',1],.291,inspect),
    ('native-visit90',['entropy','keys',0],'bad',inspect),
    ('native-visit90',['pair','keys',1],'bad',inspect),
    ('native-visit90',['gaussian','cumulative'],1,inspect)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit90',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book90.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book90.json'),'changed book90 evidence')
