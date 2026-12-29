"""Ceará categorical and bivariate box maps. Raw membership and IDs."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book_replay import recorded_ui
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit36', 'web-visit36']
IMAGES=[k+'36' for k in ['category-swap', 'compare-pop', 'compare-gdp']]

from statistics import median

def categories(r, *, legacy=False):
    u=r['native-visit36']['unique']
    data=[f['properties'] for f in features('Ceara')]
    cases=sorted(str(v['code7']) for v in data if v['zika_d'])
    common=sorted(str(v['code7']) for v in data if v['zika_d'] and v['mic_d'])
    absent=sum(not(v['zika_d'] or v['mic_d']) for v in data)
    # The co-location picker includes integer fields absent in the first row.
    candidates=sorted(k for k in set().union(*data)
        if all(p.get(k) is None or isinstance(p[k],(int,float)) and float(p[k]).is_integer() for p in data))
    if not legacy:
        check(u.get('candidates')==candidates,'co-location integer fields')
    check(u['passed'] and u['fields']==11 and len(data)==184 and u['zika']['counts']==[152,32] and
          len(cases)==32 and u['positive']==cases,'integer values')
    check(u['common']==common and u['match']['counts']==[len(common),absent,len(data)-len(common)-absent]==[17,115,52],
          'matching categories')
    palette=['#a7d3e9','#185482','#dbe2e6'] if legacy else ['#f0f0f0','#a6cee3','#1f78b4']
    check(u['match']['palette']==palette and
          u['zika']['palette']==['#2769a7','#ed8827'],'colors')
    return dict(positive=len(cases),matches=u['match']['counts'])

def compare(r):
    u=r['native-visit36']['compare']
    data=[f['properties'] for f in features('Ceara')]
    def box(field):
        y=sorted(v[field] for v in data)
        a,b,c=median(y[:92]),median(y),median(y[92:])
        fence=1.5*(c-a)
        return [sum(v[field]>k for k in [a-fence,a,b,c,c+fence]) for v in data]
    for name,x,y,i,j,expected,total in [('population','pop','popdens',4,1,[10,13],6),('gdp','gdp','gdpcap',5,5,[25,18],17)]:
        left,right=box(x),box(y)
        ids=sorted(str(v['code7']) for v,a,b in zip(data,left,right) if (a,b)==(i,j))
        check([left.count(5),right.count(5)]==expected and len(ids)==total and u['passed'] and
              u[name]==dict(fields=[x,y],outliers=expected,cell=f'{i}-{j}',count=total,keys=ids),'joint box groups')
    return u

CASES=[('1/5','5.3.1 5.3.2',categories),('1/6','6.2.1',compare)]
CHANGES=[
    ('native-visit36',['unique','common',0],'2300200',categories),
    ('native-visit36',['unique','zika','palette',0],'#ed8827',categories),
    ('native-visit36',['compare','population','outliers',1],10,compare),
    ('native-visit36',['compare','gdp','keys',0],'2300101',compare),
]

def verify(folder, *, replay=False):
    archived=replay and recorded_ui(folder,36)
    changes=CHANGES if archived else CHANGES+[('native-visit36',['unique','candidates'],[],categories)]
    return run_gate(folder,NAMES,IMAGES,CASES,changes,'visit36',same,
                    legacy_case=categories if archived else None)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book36.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book36.json'),'changed book36 evidence')
