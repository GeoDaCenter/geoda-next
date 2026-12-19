"""Oaxaca disability rates. Compare both live maps to the frozen C++ vectors."""
from collections import Counter
from math import isclose
from pathlib import Path
from statistics import mean,median
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit124','web-visit124']
IMAGES=['queen-pair124','inverse-pair124','eb-pair124','eb-wide124']


def box(x,hinge=1.5):
    s=sorted(x)
    q1,q3=median(s[:285]),median(s[285:])
    half=median(s)
    h=hinge*(q3-q1)
    return [sum(b<=v for b in [q1-h,q1,half])+sum(b<v for b in [q3,q3+h]) for v in x]


def correlation(x,y):
    a,b=mean(x),mean(y)
    return sum((i-a)*(j-b) for i,j in zip(x,y))/(sum((i-a)**2 for i in x)*sum((j-b)**2 for j in y))**.5


def spatial(r):
    d=r['native-visit124']
    ref=read(ROOT/'tests/reference/weightlab35-legacy.json')
    o=ref['Oaxaca']
    src=features('Oaxaca')
    keys=[str(f['id']) for f in src]
    check(ref['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95' and
          o['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and len(keys)==570,'C++ reference and source')
    check(d['matrices']=={name:o['graphs'][k]['edges'] for name,k in [('q1','queen'),('q2','queen2'),
          ('k6','k6'),('idk6','inverse'),('region','region')]},'Actual matrix configurations')
    values=o['values']
    byClass={name:box(v) for name,v in values.items()}
    rates={}
    for name,left,right,expected in [('q1','raw','q1',.504),('q2','raw','q2',.468),('both','q1','q2',.721),
                                     ('idk6','binaryK6','binaryInverse',1),('region','eb','ebBlock',.996),('wide','eb','ebBlock',.996)]:
        classes={key:box(values[key],3) for key in (left,right)} if name=='wide' else byClass
        item=d[name]
        check(item['name']==('R_SPAT_EBS' if name in ('region','wide') else 'R_SPAT_RT') and
              item['title'].endswith('DIS20 over PTOT20 · '+('q2' if name=='both' else 'region' if name=='wide' else name)),'Current map')
        check(len(item['maps'])==2,'Two spatial rate maps')
        for panel,kind in zip(item['maps'],[left,right]):
            check(len(panel)==570 and all(slot==i and group==classes[kind][i] and
                  isclose(value,values[kind][i],rel_tol=0,abs_tol=1e-11) for i,(slot,value,group) in enumerate(panel)),
                  'Independent box classifications with GeoDa rates '+kind)
        check(round(item['correlation'],3)==expected and
              isclose(item['correlation'],correlation(values[left],values[right]),abs_tol=1e-12),'Map correlation')
        rates[name]=item['correlation']
        changes=Counter(f'{i}-{j}' for i,j in zip(classes[left],classes[right]) if i!=j)
        check(item['moves']==changes and item['classified']==sum(changes.values()) and
              item['upper']==sum(v for k,v in changes.items() if k.endswith('-5')),'Linked class transition counts')
    check(d['idk6']['classified']==0 and values['binaryK6']==values['binaryInverse'],'Figure 12.11 uses membership')
    def linked(left,right,category,slots,selected,n):
        indices=[i for i,(a,b) in enumerate(zip(byClass[left],byClass[right])) if a!=b and category(a,b)]
        check(len(indices)==n and d[slots]==[indices,indices] and d[selected]==sorted(keys[i] for i in indices),
              'Two maps and whole-workspace selected IDs')
    linked('q1','q2',lambda a,b:b==5,'entered','twelve',12)
    linked('eb','ebBlock',lambda a,b:a==4 and b==3,'shift','four',4)
    linked('eb','ebBlock',lambda a,b:b==5,'upper','five',5)
    # The text mentions one additional upper outlier but does not state
    # the hinge here. Compare both choices against the same original rates.
    wideA,wideB=box(values['eb'],3),box(values['ebBlock'],3)
    extra=[i for i,(a,b) in enumerate(zip(wideA,wideB)) if a!=5 and b==5]
    check(wideA.count(5)==1 and wideB.count(5)==2 and d['enteredWide']==[extra,extra] and
          d['one']==[keys[i] for i in extra]==['20479'],'One additional upper outlier at hinge 3.0')
    check(byClass['eb'].count(5)==5 and byClass['ebBlock'].count(5)==10 and
          d['region']['moves']['1-2']==1,'Figure 12.13 quartile moves and hinge 1.5 outliers')
    check(len(d['saved'])==570 and all(k==keys[i] and abs(a-values['eb'][i])<1e-11 and
          abs(b-values['ebBlock'][i])<1e-11 for i,(k,a,b) in enumerate(d['saved'])),'Saved global and local EB columns')
    return dict(correlations=rates,mapped=6840,hinge3=d['one'],saved=1140,upperEntries=d['five'],fourthToThird=d['four'],
                betweenOrders=d['both']['classified'],betweenEB=d['region']['classified'])


CASES=[('1/12','12.4 12.4.0.1 12.4.1 12.4.1.1 12.4.1.2 12.4.2 12.4.2.1',spatial)]
CHANGES=[('native-visit124',p,bad,spatial) for p,bad in [
    (['matrices','q2'],3306),(['q1','correlation'],.504),(['q2','classified'],1),(['both','upper'],11),
    (['q2','maps',1,120,0],121),(['q1','maps',0,12,1],0),(['both','maps',1,26,2],-1),
    (['idk6','maps',0,0,1],.12),(['idk6','maps',1,0,1],.12),(['region','moves','4-3'],2),
    (['entered',1,0],-1),(['twelve',11],'x'),(['upper',0,0],0),(['four',1],'bad'),(['five',0],'bad'),
    (['one',0],'20503'),(['wide','upper'],5),(['saved',0,1],0),(['saved',569,2],0),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit124',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book124.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book124.json'),'changed book124 evidence')
