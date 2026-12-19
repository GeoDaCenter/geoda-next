"""Check K-means, conditional boxes, aggregate and dissolve against original memberships."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit28', 'web-visit28', 'profile32']
IMAGES=[k+'28' for k in ['sdoh-box']]

def profiles(r):
    a,u=r['profile32'],r['native-visit28']['profile']
    ref=read(ROOT/'tests/reference/partition18-legacy.json')
    check(a['sha256']==ref['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          a['rows']==791 and a['nativeWasmIdentical'] and a['order']==[1,2,3,4,6,5,7,8],'source and order')
    labels=[a['order'][i-1] for i in ref['cases']['default']['labels']]
    data=features('ChicagoSDOH')
    groups=[[f for label,f in zip(labels,data) if label==k] for k in range(1,9)]
    rows=[[i,len(g),sum(f['properties']['Pop2014'] for f in g)] for i,g in enumerate(groups,1)]
    check(rows==u['aggregate']==u['dissolve'] and rows[-2:]==[[7,60,213285],[8,44,122842]] and
          a['aggregate']==dict(engine='DuckDB Native',population=2710501,regions=8,selected=60),'areas and totals')
    check(u['seventh']==sorted(str(f['id']) for f in groups[6]) and u['eighth']==sorted(str(f['id']) for f in groups[7]),'keys')
    check(len(a['profile'])==len(u['box'])==8,'box count')
    for b,box,row in zip(a['profile'],u['box'],rows):
        check([b['cluster'],b['tracts'],b['population']]==row and
              same([b[k] for k in ['tracts','mean','median','q1','q3']],box) and
              b['min']<=b['q1']<=b['median']<=b['q3']<=b['max'],'box '+str(row[0]))
    return dict(sizes=[len(g) for g in groups],population=[row[2] for row in rows],linked=[60,44,60])

CASES=[('2/6','6.3.3.1 6.4 6.4.1 6.4.2',profiles)]
CHANGES=[
    ('profile32',['order',4],5,profiles),
    ('native-visit28',['profile','box',0,1],0,profiles),
    ('native-visit28',['profile','seventh',0],'missing',profiles),
    ('native-visit28',['profile','dissolve',7,2],213285,profiles)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit28',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book28.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book28.json'),'changed book28 evidence')
