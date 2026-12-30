"""Verify every frontier in the Prim trace and all 36 printed distances."""
from hashlib import sha256
from json import dumps
from math import dist
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit49','web-visit49','prim49','prim49-cca']
IMAGES = ['first49','complete49','chicago49']
# L. Anselin, Vol. I Figure 3.12, upper triangle without zeroes on the diagonal.
PRINTED = [[18.03,47.43,30.41,36.06,45.28,54.08,63.25,77.62],[35,15.81,18.03,30.41,36.06,46.1,60.83],[42.72,29.15,50,33.54,51.48,65],[15,15,29.15,33.54,47.43],[21.21,18.03,30,45],[25,21.21,33.54],[18.03,31.62],[15]]
# Independent projected positions, rounded to 1 cm or 10 cm for the two
# constructions. To regenerate run python3 tests/reference/prim_tree.py.
CITY = {
    'mean': (100,'23c1cec1574ff7d5bdb2d08c32f51b292f40500068e712722575edee7b7fd7e7'),
    'centroid': (10,'cb688ebcb410f81bd4abe1e8dca6468ef93e9ce9c81037253c40265cf89cac8c'),
}


def trace(r,root,keys):
    points = r['points']
    n = len(keys)
    check(r['keys']==keys and len(points)==n and sorted(r['order'])==list(range(n)) and
          r['order'][0]==root and len(r['steps'])==n-1,'observation keys')
    d = [[dist(p,q) for q in points] for p in points]
    cutoff = max(min(v for j,v in enumerate(row) if j!=i) for i,row in enumerate(d))
    check(abs(r['threshold']-cutoff)<1e-8 and
          r['links']==sum(v<=cutoff for i,row in enumerate(d) for v in row[:i]),'max-min')
    if n==9:
        check([[round(v,2) for v in d[i][i+1:]] for i in range(n-1)]==PRINTED,'Figure 3.12')
    reached = {root}
    for slot,(a,b,length) in zip(r['order'][1:],r['steps']):
        check(a in keys and keys.index(a) in reached and keys[slot]==b,'frontier')
        minimum = min(d[i][j] for i in reached for j in range(n) if j not in reached)
        check(abs(minimum-length)<1e-8 and abs(d[keys.index(a)][slot]-length)<1e-8,'minimum edge')
        reached.add(slot)
    check(abs(sum(e[-1] for e in r['steps'])-r['total'])<1e-7,'total distance')


def screen(view,calc,n=None,band=True):
    edges = calc['steps'][:n]
    check(view['root']==calc['order'][0] and view['band']==(calc['links'] if band else 0) and
          abs(view['threshold']-calc['threshold'])<1e-6 and len(view['edges'])==len(edges),'tree display')
    check(all(x[:2]==y[:2] and abs(x[2]-y[2])<1e-6 for x,y in zip(view['edges'],edges))
          and abs(view['total']-sum(e[-1] for e in edges))<1e-6,'displayed steps')


def compare(toy,city,u):
    for name,m,k in [('Prim49',toy,184),('ChicagoCCA',city,214525)]:
        check(m['passed'] and m['comparisons']>=k and m['negative']==4 and
              m['fixture']==digest(ROOT/('assets/demo/'+name+'.geojson')) and
              0<=m['maxError']<1e-6,'native/Wasm comparison')
    initial,reverse = (toy['records'][s] for s in ['initial','reverse'])
    ids = list(map(str,range(1,10)))
    check(initial['points']==reverse['points']==[f['geometry']['coordinates'] for f in features('Prim49')],'Figure 3.11')
    trace(initial,0,ids)
    trace(reverse,8,ids)
    check(initial['order']==[0,1,3,4,5,6,7,8,2] and initial['links']==13 and
          abs(initial['total']-reverse['total'])<1e-10,'worked example')
    s = u['toy']
    screen(s['full'],initial,band=False)
    screen(s['part'],initial,2)
    screen(s['complete'],initial)
    screen(s['reverse'],reverse)
    check(s['initialKeys']==['2','4'] and s['endKeys']==['3','5'] and s['rootKeys']==['9'],'endpoint selection')

    keys = [str(f['id']) for f in features('ChicagoCCA')]
    for method,(scale,fingerprint) in CITY.items():
        record = city['records'][method]
        positions = [[round(v*scale) for v in point] for point in record['points']]
        check(sha256(dumps(positions).encode()).hexdigest()==fingerprint,'Chicago '+method)
        trace(record,0,keys)
    mean = city['records']['mean']
    screen(u['city']['full'],mean,band=False)
    screen(u['city']['part'],mean,5)
    check(u['city']['keys']==sorted(keys[i] for i in mean['order'][:6]),'six reached communities')
    return dict(points=9,distances=36,edges=8,length=initial['total'],threshold=initial['threshold'],
                chicagoEdges=len(mean['steps']),chicagoLength=mean['total'],reached=u['city']['keys'])


def prim(r):
    return compare(r['prim49'],r['prim49-cca'],r['native-visit49'])


CASES = [('1/3','3.4 3.4.1 3.4.1.1 3.4.2',prim)]
CHANGES = [
    ('prim49',['records','initial','order',1],2,prim),
    ('prim49',['records','initial','steps',2,2],18.03,prim),
    ('prim49',['records','reverse','points',0,0],11,prim),
    ('prim49-cca',['records','mean','points',0,1],0,prim),
    ('native-visit49',['toy','part','edges',1,1],'5',prim),
    ('native-visit49',['toy','complete','band'],8,prim),
    ('native-visit49',['toy','endKeys',0],'4',prim),
    ('native-visit49',['city','keys',0],'35',prim),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit49',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book49.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book49.json'),'changed book49 evidence')
