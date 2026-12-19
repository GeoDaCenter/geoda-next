"""II §§10.2 and 10.4. Compare cut rules on five identical trees."""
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


NAMES=['native-visit123','web-visit123','cuts123']
IMAGES=['ward123','same123']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'BSS/TSS')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/regional21-legacy.json')
    raw=features('Ceara')
    check(a['passed'] and u['passed'] and len(raw)==184 and
          a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['revision']==ref['revision'] and a['comparisons']>=48434 and a['maxError']<1e-10,
          'Ceará reference and engines')
    expected={'ward':7,'single':5,'average':7,'complete':8,'first':11}
    result={}
    def tree(src):
        return {tuple(sorted(pair)) for pair in src['edges']}
    def cuts(src):
        return {e for e in tree(src) if src['labels'][e[0]]!=src['labels'][e[1]]}
    def ids(edges):
        return sorted({i for edge in edges for i in edge})
    for link,common in expected.items():
        first=link=='first'
        left=ref['cases']['first' if first else 'redcap'+link]
        right=ref['cases']['skater' if first else 'schc'+link]
        check(tree(left)==tree(right) and len(tree(left))==183,'original tree equality')
        x,y=cuts(left),cuts(right)
        check(len(x)==len(y)==11 and len(x&y)==common,'original shared cuts')
        item=a['cases'][link]
        ui=u[link]
        for category,edges in [('common',x&y),('red',x-y),('alternative',y-x)]:
            check(sorted(map(tuple,item['cuts'][category]))==sorted(edges),'edge identity')
        check(item['cuts']['matching']==ids(x&y) and item['cuts']['different']==ids(x^y),'endpoint unions')
        slots=ids(x&y if first else x^y)
        n=len(slots)
        check(item['count']==ui['n']==n and ui['keys']==sorted(str(raw[i]['id']) for i in slots)
              and ui['highlights']==[n]*3 and ui['disabled']==first,'brush across three maps')
        check(len(ui['charts'])==len(item['ratio'])==2,'paired tree count')
        for i,(title,source) in enumerate([('REDCAP',left),('SKATER' if first else 'SCHC',right)]):
            chart=ui['charts'][i]
            check(chart['name']==title and chart['edges']==183 and chart['shared']==common and
                  chart['only']==11-common,'cut colors')
            near(item['ratio'][i],source['ratio'])
            near(chart['ratio'],source['ratio'])
        result[link]=dict(both=common,only=11-common,linked=n,ratio=item['ratio'])
    return result


def lesson(r):
    return verify_data(r['cuts123'],r['native-visit123'])


CASES=[('2/10','10.2 10.4',lesson)]
CHANGES=[
    ('cuts123',['cases','ward','cuts','common',0,0],-1,lesson),
    ('cuts123',['cases','single','cuts','different',2],-1,lesson),
    ('cuts123',['cases','average','cuts','red',0,1],-1,lesson),
    ('cuts123',['cases','complete','cuts','alternative',0,0],-1,lesson),
    ('cuts123',['cases','first','ratio',0],0,lesson),
    ('native-visit123',['ward','charts',1,'shared'],6,lesson),
    ('native-visit123',['single','charts',0,'edges'],182,lesson),
    ('native-visit123',['average','highlights',0],14,lesson),
    ('native-visit123',['complete','keys',0],'0',lesson),
    ('native-visit123',['first','disabled'],False,lesson),
    ('native-visit123',['first','charts',1,'name'],'SCHC',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit123',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book123.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book123.json'),'changed book123 evidence')
