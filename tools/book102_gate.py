"""I §4.6.3. Open explicitly paired C++ project XML and GeoJSON, check the atomic load and project snapshot."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit102', 'web-visit102', 'project102']
IMAGES=[k+'102' for k in ['companion', 'reuse']]

FILES=['Ceara102.gda']


def lesson(r):
    ref=read(ROOT/'tests/reference/legacy-classifications.json')
    raw=r['project102']
    item=r['native-visit102']
    check(raw['fixture']==ref['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and
          raw['rejected']==7 and raw['maxError']<1e-11 and raw['comparisons']>=368,'two-engine restore checks')
    check(item['preview']==dict(rejected=5,name='Ceara · Ceara.geojson',
                                 choice='IBEU & Services · sanitation'),'paired layer and original classification')
    check(item['restored']['colors']==ref['colors']['sequential']['5'],'original RGB')
    rows=features('Ceara')
    for field,group,stage,expected in [('sanitation',4,'first',[0,75,95,12,2]),('infra',0,'last',[16,139,28,1,0])]:
        labels=[]
        for row in rows:
            x=row['properties'][field]
            labels.append((x>=.4)+(x>=.6)+(x>.8)+(x>.9))
        check(raw['classes'][field]==labels and [labels.count(i) for i in range(5)]==expected,'restored classifications')
        check(item[stage]==dict(field=field,method='custom:IBEU & Services',index=group,
              selected=labels.count(group),counts=expected,breaks=[.4,.6,.8,.9],
              keys=sorted(str(r['id']) for r,k in zip(rows,labels) if k==group)),'original breaks and linked records')
    return dict(classes=368,files=2,rejected=12,linked=[2,16],format='One GeoJSON layer and user-defined breaks')


CASES=[('1/4','4.6.2 4.6.3',lesson)]
CHANGES=[
    ('project102',['classes','infra',0],-1,lesson),
    ('project102',['rejected'],6,lesson),
    ('native-visit102',['preview','name'],'Other',lesson),
    ('native-visit102',['restored','colors',0],'bad',lesson),
    ('native-visit102',['first','index'],0,lesson),
    ('native-visit102',['last','keys',0],'bad',lesson),
    ('native-visit102',['last','counts',4],11,lesson),
]

def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit102',same)
    file=folder/FILES[0]
    check(file.read_text()==read(ROOT/'tests/reference/legacy-classifications.json')['xml'],'original .gda input')
    result['evidence'][file.name]=digest(file)
    return result

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book102.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book102.json'),'changed book102 evidence')
