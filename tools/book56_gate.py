"""Vol I Figures 20.13–17. Compare every removed edge, component and
point contribution with the public example coordinates and original GeoDa.
The schematic profile is tested for topology, not treated as actual data.
"""
from math import dist, isclose
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit56','web-visit56']
IMAGES = [key+'56' for key in ['prune-mst','stability','level-set']]


def near(x,y):
    return isclose(x,y,abs_tol=1e-12,rel_tol=1e-12)


def components(edges):
    sets = [{i} for i in range(9)]
    for a,b,_ in edges:
        left = next(g for g in sets if a in g)
        right = next(g for g in sets if b in g)
        check(left!=right,'Cycle in original MST')
        sets.remove(right)
        left.update(right)
    return sorted(sorted(g) for g in sets)


def prune(points,k,fit,steps,cpp):
    core = [sorted(dist(p,q) for q in points)[k-1] for p in points]
    check(len(fit['edges'])==8 and len(steps)==9 and fit['labels']==cpp['values'] and
          all(near(x,y) for x,y in zip(core,cpp['core'])),'MST size, core distances and partition')
    for cut,s in enumerate(steps):
        index = max(0,cut-1)
        a,b,d = fit['edges'][index]
        i,j,w = cpp['edges'][7-index]
        length = dist(points[a],points[b])
        check((i,j)==(a,b) and near(d,w) and near(d,max(core[a],core[b],length)) and
              near(s['distance'],length) and near(s['lambda'],1/d if cut else 0),
              'Mutual reachability and lambda at cut '+str(cut))
        expected = components(cpp['edges'][:8-cut])
        check(s['groups']==expected and len(expected)==cut+1,'Connected components '+str(cut))
        if k==2 and 0<cut<3:
            check(s['keys']==[str(v+1) for v in expected[0]],'Linked keys after cut '+str(cut))
    if k==2:
        check(steps[1]['groups']==[[0,1,3,4,5,6,7,8],[2]] and
              steps[2]['groups']==[[0,1,3,4,5,6],[2],[7,8]] and core[7]==15 and
              round(steps[1]['lambda'],3)==.034 and round(steps[2]['lambda'],3)==.055,
              'Figures 20.15 and 20.16')
    return core


def persistence(rows,cpp):
    # The C++ condensed tree records an exit or a new child. A parent loses
    # every member of a child when the child forms, even for later noise.
    def expand(node):
        if node<9:
            return [node]
        return [i for a,b,_,_ in cpp['condensed'] if a==node for i in expand(int(b))]
    def from_two_places(z):
        return 1/round(1/z,2) if z else 0
    check(len(rows)==len(cpp['mass']),'Condensed tree size')
    for index,branch in enumerate(rows):
        parent = 9+index
        birth = next((z for _,child,z,_ in cpp['condensed'] if child==parent),0)
        exits = {}
        children = 0
        for a,b,z,n in cpp['condensed']:
            if a!=parent:
                continue
            ids = expand(int(b))
            check(len(ids)==n,'Condensed branch size')
            exits.update({i:z for i in ids})
            if b>=9:
                children += cpp['mass'][int(b)-9]
        slots = sorted(exits)
        check(near(branch['birth'],birth) and near(branch['childMass'],children) and
              branch['keys']==[str(i+1) for i in slots] and branch['selected']==(index!=0) and
              len(branch['rows'])==len(branch['display'])==len(exits),'Condensed membership and decisions')
        raw=rounded=before=0
        for slot,exact,shown in zip(slots,branch['rows'],branch['display']):
            stop = exits[slot]
            z,b = from_two_places(stop),from_two_places(birth)
            delta = round(z,6)-round(b,6)
            check(exact[0]==shown[0]==slot and near(exact[1],cpp['core'][slot]) and exact[1]==shown[1]
                  and near(exact[2],stop) and near(exact[3],stop-birth) and near(shown[2],round(z,6)) and
                  near(shown[3],delta), 'Point stability '+str(slot+1))
            raw += stop-birth
            before += z-b
            rounded += delta
        check(near(raw,cpp['mass'][index]) and near(raw,branch['stability']) and
              near(before,branch['reciprocal']) and near(rounded,branch['rounded']),
              'GeoDa stability and display rounding C'+str(index+1))


def hierarchy(r):
    u = r['native-visit56']
    ref = read(ROOT/'tests/reference/density56-legacy.json')
    check(ref['sha256']==digest(ROOT/'assets/demo/Prim49.geojson'),'Nine-point fixture changed')
    points = [f['geometry']['coordinates'] for f in features('Prim49')]
    pair = prune(points,2,u['pair'],u['cuts'],ref['pair'])
    persistence(u['mass'],ref['pair'])
    check(u['point']==u['retained']==['8'] and u['mass'][1]['keys']==['1','2','4','5','6','7'] and
          u['mass'][2]['keys']==['8','9'] and round(u['mass'][0]['reciprocal'],8)==.47801025 and
          [b['rounded'] for b in u['mass'][1:]]==[.041400,.022408],'Figure 20.17 rounded arithmetic')
    four = u['four']
    prune(points,4,four,four['cuts'],ref['four'])
    persistence([four['branch']],ref['four'])
    check(any(e[2]>step['distance']+1e-9 for e,step in zip(four['edges'],four['cuts'][1:])),
          'MinPts 4 must inflate a short edge')
    level = u['level']
    check(level['profile']==[[.02,1],[.04,2],[.09,1],[.12,2],[.17,0],[.06,2]]
          and level['parent']>level['children']>0,'Figure 20.13 level sets and relative excess of mass')
    return dict(cpp=ref['revision'],minPts=[2,4],cuts=16,profile='illustrative',
                exact=[b['stability'] for b in u['mass']],
                printed=[u['mass'][0]['reciprocal'],u['mass'][1]['rounded'],u['mass'][2]['rounded']],
                figure2014Point8=dict(printed=18.03,coordinateDistance=pair[7],matched=False),
                finalPartition=[b['keys'] for b in u['mass'][1:]])


CASES = [('1/20','20.4.1 20.5.1 20.5.1.1 20.5.1.2 20.5.1.3 20.5.2 20.5.2.1 20.5.2.2',hierarchy)]
CHANGES = [('native-visit56',path,bad,hierarchy) for path,bad in [
    (['pair','edges',0,2],29.15), (['pair','labels',7],1), (['cuts',1,'lambda'],.034),
    (['cuts',2,'groups',0,0],2), (['cuts',1,'keys',2],'3'),
    (['mass',0,'childMass'],0), (['mass',1,'selected'],False), (['mass',1,'rows',1,3],.007788),
    (['mass',2,'rows',0,1],18.03), (['mass',2,'display',1,3],.0112),
    (['mass',1,'stability'],.041400), (['mass',2,'rounded'],.022393),
    (['four','cuts',1,'distance'],36.0555), (['four','branch','keys',0],'9'),
    (['level','profile',2,1],2), (['level','parent'],0), (['retained',0],'9'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit56',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book56.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book56.json'),'changed book56 evidence')
