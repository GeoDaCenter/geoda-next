"""Vol II §5.3: illustrated merges, actual tie candidates and selected IDs."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit37', 'web-visit37', 'seven34']
IMAGES=[k+'37' for k in ['single-linkage']]

def single(r):
    a,u=r['seven34'],r['native-visit37']['seven']
    ref=read(ROOT/'tests/reference/seven34-legacy.json')
    check(a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/SevenPoints.geojson') and
          a['rows']==7 and a['comparisons']>=3630 and a['maxError']<1e-12 and
          a['cppChecks']==len(ref['cases'])==7,'illustration')
    for key,source in ref['cases'].items():
        v=a['cases'][key]
        check(v['cppChecked'] and len(v['trace'])==len(source['merges'])==6 and
              abs(v['ratio']-source['ratio'])<1e-12,key)
        groups=[[i+1] for i in range(7)]
        for row,(left,right,distance) in zip(v['trace'],source['merges']):
            check(int(left)==left and int(right)==right,'merge indices')
            groups.append(sorted(groups[int(left)]+groups[int(right)]))
            check(row['group']==groups[-1] and abs(row['d']-distance)<1e-12,key)
    traces=a['cases']
    check(not traces['heap']['cppChecked'] and
          traces['heap']['trace'][3]['group']!=traces['ward-euclidean']['trace'][3]['group'],'Ward tied distances')
    check(u['passed'] and u['keys']==['3','4','5','7'] and u['selected']==a['selected']==4 and
          len(u['records'])==6,'linked leaves')
    for actual,example,count in zip(u['records'],traces['single-euclidean']['trace'],[1,1,3,2,1,1]):
        check(sorted(map(int,actual['pair'].split(',')))==example['group'] and
              abs(actual['cost']-example['d'])<1e-12 and actual['ties']==len(example['tied'])==count,'single merge')
    return dict(records=u['records'],selected=u['keys'],checks=a['cppChecks'],boundary=a['boundary'])

CASES=[('2/5','5.3.1.1 5.3.1.2 5.3.1.3 5.3.1.4 5.3.1.5',single)]
CHANGES=[
    ('native-visit37',['seven','records',2,'ties'],2,single),
    ('native-visit37',['seven','keys',3],'6',single),
    ('seven34',['cases','ward-euclidean','trace',3,'group'],[3,4,5],single),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit37',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book37.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book37.json'),'changed book37 evidence')
