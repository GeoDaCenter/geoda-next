"""Chicago SDOH, two directions of local correlation and linked Geary cores."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit54', 'web-visit54', 'lisa28']
IMAGES=[k+'54' for k in ['directions', 'profiles', 'either']]

from statistics import mean,stdev

def components(graph,significant,both):
    # Search induced subgraph directly, independently from the Rust unions.
    todo=set(significant)
    groups=[]
    while todo:
        group=[todo.pop()]
        for i in group:
            for j in list(todo):
                present=(j in graph[i],i in graph[j])
                if all(present) if both else any(present):
                    group.append(j)
                    todo.remove(j)
        groups.append(sorted(group))
    return sorted(groups,key=lambda v:(-len(v),v[0]))

def check_chicago(r):
    ref=read(ROOT/'tests/reference/lisa54-legacy.json')
    keys=ref['keys']
    raw=features('ChicagoSDOH')
    m=r['lisa28']
    check(m['fixture']==ref['fixture']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          (ref['permutations'],ref['ranges'],ref['seed'])==(99999,6,123456789) and
          m['preciseChecks']==9492 and 0<=m['maxDelta']<2e-12 and
          [str(f['id']) for f in raw]==keys,'full reference')
    u=r['native-visit54']
    def categories(which,cut=.01):
        c=ref['cases'][which]
        return [int(q) if p<=cut else 0 for q,p in zip(c['quadrant'],c['p'])]
    a,b=categories('forward'),categories('reverse')
    def cell(i,j):
        return [k for k,(l,v) in enumerate(zip(a,b)) if i in [5,l] and j in [5,v]]
    counts=[[len(cell(i,j)) for j in range(6)] for i in range(6)]
    bi=u['bi']
    check(bi['counts']==[row[-1] for row in counts[:-1]] and counts==bi['cross'],'both directions')
    for tag,i,j,n in [('1-1',1,1,15),('2-2',2,2,74),('3-all',3,5,15),('all-3',5,3,38)]:
        hits=cell(i,j)
        check(len(hits)==n and bi['cells'][tag]==dict(marks=[hits,hits],keys=sorted(keys[k] for k in hits)),tag)
    g=u['geary']
    check(g['counts']==[447,342,2] and g['fine']==[707,84,0] and g['adjusted']==[768,23,0],'Geary')
    sig=[i for i,c in enumerate(categories('multi',.01/791)) if c>0]
    check(len(sig)==23 and g['record']==dict(slots=[599],keys=[keys[599]]),'chosen tract')
    columns=[[f['properties'][v] for f in raw] for v in ref['fields']]
    for link,expected in [('mutual',[543,599,619]),('either',[309,543,599,619])]:
        groups=components(ref['spatial'],sig,link=='mutual')
        x=g[link]
        check(x['rendered'] is True and groups==m['components'][link] and x['sizes']==list(map(len,groups)) and
              x['marks']==groups[1]==expected and x['keys']==sorted(keys[i] for i in expected),'component '+link)
        check(len(x['profiles'])==len(expected),'line count')
        for i,row in zip(expected,x['profiles']):
            z=[(c[i]-mean(c))/stdev(c) for c in columns]
            check(row[:2]==[i,keys[i]] and len(row)==5 and
                  all(abs(s-t)<1e-12 for s,t in zip(z,row[2:])),link+' standardized profile')
    return dict(legacyChecks=m['preciseChecks'],cross=counts,sizes=g['mutual']['sizes'],
                highlighted=g['mutual']['keys'],unilateralExpansion=g['either']['keys'])

CASES=[('1/18','18.3 18.3.2 18.4 18.4.2 18.4.2.1',check_chicago)]
CHANGES=[
    ('native-visit54',['geary','mutual','rendered'],False,check_chicago),
    ('lisa28',['preciseChecks'],0,check_chicago),
    ('lisa28',['components','either',1,0],543,check_chicago),
    ('native-visit54',['bi','cells','3-all','keys',0],'bad',check_chicago),
    ('native-visit54',['bi','cross',2,2],73,check_chicago),
    ('native-visit54',['geary','fine',1],23,check_chicago),
    ('native-visit54',['geary','mutual','profiles',1,3],0,check_chicago),
    ('native-visit54',['geary','record','slots',0],619,check_chicago),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit54',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book54.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book54.json'),'changed book54 evidence')
