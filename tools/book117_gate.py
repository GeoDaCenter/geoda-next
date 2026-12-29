"""I §2.4.2 and Figure 2.21. The operands are blank in the figure.
Evaluate all five operators independently from ChicagoCCA source values."""
import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit117','web-visit117','position117']
IMAGES=['integer117','precision117','insert117']
SOURCE='https://lanselin.github.io/introbook_vol1/pics/pics02/02_18_calculator.png'
OPS=['ADD','SUBTRACT','MULTIPLY','DIVIDE','POWER']
NEGATIVE=['unknown position','collision','fractional integer','display precision',
          'repeated key','unknown key','missing value','missing key']


def compare(m,u):
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['comparisons']==32879 and m['maxError']==0 and m['negative']==NEGATIVE,
          'source and keyed transaction controls')
    records=features('ChicagoCCA')
    properties=[r['properties'] for r in records]
    keys=[str(int(p['area_num_1'])) for p in properties]
    check(len(keys)==77 and len(set(keys))==77,'source keys')
    values={key.lower():[] for key in OPS}
    for p in properties:
        a,b=p['TOT_POP'],p['2010_POP']
        for key,x in zip(OPS,[a+b,a-b,a*b,a/b,a**2]):
            values[key.lower()].append(x)
    check(m['operations']==values and u['options']==OPS,'5 Bivariate operators')
    for key,series in values.items():
        check(sorted(u['operations'][key])==sorted([k,x] for k,x in zip(keys,series)),'all keyed previews '+key)
    fields=['Change',*sorted(properties[0]),'Label']
    fields.insert(fields.index('TOT_POP'),'Ratio')
    check(m['fields']==fields==u['table']['columns'],'physical and visible order')
    formats={'Change':'integer','Ratio':'number','Label':'text'}
    check(m['formats']=={k:dict(kind=v,digits=3 if k=='Ratio' else None,style='plain') for k,v in formats.items()},
          'persisted field types and digits')
    check(u['first']=='first' and u['last']=='Last column · append' and
          u['change']=={'first':'Change','selected':'true'} and 'fractional' in u['blocked'],
          'insertion controls')
    table=[[key,d,r,format(r,'.3f'),'Census'] for key,d,r in zip(keys,values['subtract'],values['divide'])]
    check(u['table']['rows']==table and table[0]==['35',3087,21325/18238,'1.169','Census'],'display vs raw')
    check(u['table']['selected']=='true' and m['selected']==u['selected']==u['retained']==['35'],'linked selection')
    check(sum(values['subtract'])==12902,'citywide 2020 minus 2010')
    return dict(source=SOURCE,rows=len(keys),operators=OPS,columns=len(fields),douglas=table[0],
                selected=u['retained'],change=sum(values['subtract']),comparisons=m['comparisons'])


def report(r):
    return compare(r['position117'],r['native-visit117'])


CASES=[('1/2','2.4.1.3 2.4.2 2.4.2.4',report)]
CHANGES=[
    ('position117',['fields',0],'Label',report),
    ('position117',['formats','Ratio','digits'],0,report),
    ('position117',['negative',6],'unknown',report),
    ('position117',['operations','power',76],0,report),
    ('native-visit117',['first'],'last',report),
    ('native-visit117',['options',0],'SUBTRACT',report),
    ('native-visit117',['operations','subtract',76,0],'1',report),
    ('native-visit117',['operations','divide',1,1],0,report),
    ('native-visit117',['table','columns',234],'Change',report),
    ('native-visit117',['table','rows',0,2],1.169,report),
    ('native-visit117',['table','rows',0,3],'1.17',report),
    ('native-visit117',['table','rows',2,4],'',report),
    ('native-visit117',['blocked'],'',report),
    ('native-visit117',['retained',0],'36',report)
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit117',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book117.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book117.json'),'changed book117 evidence')
