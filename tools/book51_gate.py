"""Vol I Figures 20.5–6 and 20.22. Rebuild the graph from the original
coordinates, and compare each radius and membership to an independent
GeoDa C++ run. Figure 20.18 has a known, explicitly recorded difference.
"""
from collections import Counter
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

NAMES = ['native-visit51', 'web-visit51']
IMAGES = [key + '51' for key in ['dbscan-noise','dbscan-path','hdbscan-meters','hdbscan-heat']]


def near(x,y):
    return isclose(x,y,abs_tol=1e-9,rel_tol=1e-12)


def source(ref, key, sample, x, y):
    features_ = features(sample)
    check(ref[key]['sha256']==digest(ROOT/'assets/demo'/(sample+'.geojson')),sample+' source drift')
    coords = [(f['properties'][x],f['properties'][y]) for f in features_]
    return coords, [str(f['id']) for f in features_]


def nine(u,ref):
    coords,ids = source(ref,'nine','Prim49','X','Y')
    d = [[dist(p,q) for q in coords] for p in coords]
    k = [sorted(row)[3] for row in d]
    epsilon = max(sorted(row)[1] for row in d)
    check(ids==list('123456789') and round(epsilon,4)==29.1548 and
          all(near(a,b) for a,b in zip(k,ref['nine']['core'])), 'Figure 20.5 nine points')
    for name,threshold,degree in [('automatic',epsilon,[1,5]), ('nine',20,[0,3])]:
        v = u[name]
        edges = [(i,j,d[i][j]) for i in range(9) for j in range(i) if d[i][j]<=threshold]
        check(near(v['radius'],threshold) and near(v['maxmin'],epsilon) and v['degree']==degree and
              len(v['edges'])==len(edges) and all(i==a and j==b and near(x,y)
                   for (i,j,x),(a,b,y) in zip(edges,v['edges'])), 'Figure 20.5 connectivity '+name)
        labels = [1]*9 if name=='automatic' else [1,1,0,1,1,1,1,0,0]
        roles = ['Core' if radius<=threshold else 'Border' if label else 'Noise' for radius,label in zip(k,labels)]
        check(v['clusters']==labels and v['roles']==roles and len(v['core'])==9 and
              all(near(x,y) for x,y in zip(v['core'],k)), 'Core distance and cluster roles '+name)
    check(u['nine']['clusters']==ref['nine']['values'] and
          u['roles']==dict(Core=['2','4','5'],Border=['1','6','7'],Noise=['3','8','9']),
          'Figure 20.6 GeoDa DBSCAN and linked observation IDs')
    # Validate actual expansion events. The stack order of core points does
    # not affect the published partition. Point 1 changes from noise to border.
    timeline = u['trace']
    state = ['Pending']*9
    check(len(timeline)==7 and timeline[0]['current']==0 and timeline[1]['current']==1 and
          sorted(step['current'] for step in timeline)==[0,1,2,3,4,7,8], 'DBSCAN visit sequence')
    for step in timeline:
        i = step['current']
        if k[i]>20:
            check(not step['added'] and state[i]=='Pending','Incorrect noise visit')
            state[i]='Noise'
        else:
            reached = sorted(j for j in range(9) if d[i][j]<=20 and state[j] in ['Pending','Noise'])
            check(sorted(step['added'])==reached,'Missing or extraneous direct neighbor')
            for j in reached:
                state[j]='Core' if k[j]<=20 else 'Border'
        check(state==step['roles'],'Provisional DBSCAN roles')
    check(state==u['nine']['roles'],'Replay disagrees with final map')
    for name,i,j,path in [('direct',1,0,[1,0]), ('reverse',0,1,[]),
                          ('blocked',1,7,[]), ('chain',1,6,[1,4,6])]:
        step = u[name]
        check(step['path']==path and near(step['mutual'],max(k[i],k[j],d[i][j])) and
              step.get('keys',[])==sorted(ids[x] for x in path), 'Directed paths and mutual reachability '+name)
    check(u['reachable']==['1','4','5','6','7'],'Border cannot expand to noise')
    return dict(maxMin=round(epsilon,4),links=len(u['nine']['edges']),roles=u['roles'],
                reachableFrom2=u['reachable'],trace=len(timeline))


def heat(u,ref):
    xy,keys = source(ref,'banks','ItalyBanks','COORD_X','COORD_Y')
    labels = ref['banks']['values']
    core = ref['banks']['core']
    counts = Counter(labels)
    s = u['summary']
    check(len(xy)==len(core)==len(labels)==261 and s['noise']==counts[0]==78 and
          s['sizes']==[counts[i] for i in range(1,len(counts))]==[68,41,21,21,20,12],
          'C++ EOM partition in metres')
    def ss(group):
        points = [p for p,n in zip(xy,labels) if n==group or (group is None and n)]
        center = [sum(v)/len(v) for v in zip(*points)]
        return sum(dist(p,center)**2 for p in points)
    total,within = ss(None),sum(ss(g) for g in counts if g)
    check(near(s['fit'],1-within/total) and near(s['totalSS'],total) and near(s['withinSS'],within),
          'Projected cluster fit')
    xs,ys = zip(*xy)
    scale = 300/max(max(xs)-min(xs),max(ys)-min(ys))
    x0,y0 = (min(xs)+max(xs))/2,(min(ys)+max(ys))/2
    m = u['projected']
    check(m==u['restored'] and near(m['scale'],scale) and len(m['rows'])==261,
          'Saved CL and HDB_CORE must reproduce the cluster heat map')
    colors = {}
    for i,((x,y),radius,group,row) in enumerate(zip(xy,core,labels,m['rows'])):
        cx,cy,raw,display,observed,color = row
        # Footnote 133 requires radii in map units. MinPts includes the point
        # itself, hence index 9 is the distance to the ninth other bank.
        native = sorted(dist((x,y),q) for q in xy)[9]
        check(near(cx,175+(x-x0)*scale) and near(cy,175-(y-y0)*scale) and
              near(radius,native) and near(raw,radius) and near(display,radius*scale) and
              observed==group and color==colors.setdefault(group,color),
              'Projected coordinates, C++ core distance and fill for bank '+keys[i])
    check(len(set(colors.values()))==7 and u['options']['top'] and near(u['options']['alpha'],.28),
          'Separate fills for clusters and noise, layer order and transparency')
    check(len(u['saved'])==10 and all(key==keys[i] and label==labels[i] and near(value,core[i])
          for i,(key,label,value) in enumerate(u['saved'])), 'Table fields and order')
    check(u['chosen']==u['linked']==sorted(key for key,n in zip(keys,labels) if n==1),
          'Same bank IDs after reading the saved fields')
    return dict(metreRadii=len(core),colors=len(colors),clusters=s['sizes'],noise=s['noise'],
                fit=round(s['fit'],6),linked=len(u['linked']),
                printedFigure2018=dict(clusters=7,noise=69,fit=.970,matched=False))


def density(r):
    u = r['native-visit51']
    ref = read(ROOT/'tests/reference/density51-legacy.json')
    return dict(dbscan=nine(u,ref),hdbscan=heat(u,ref),cpp=ref['revision'])


CASES = [('1/20','20.3.1.1 20.3.1.2 20.3.2.1 20.4.1 20.5.5.3',density)]
CHANGES = [('native-visit51',path,bad,density) for path,bad in [
    (['automatic','degree',0],0), (['nine','radius'],19), (['nine','edges',0,2],18.03),
    (['roles','Border',2],'8'), (['trace',0,'roles',0],'Border'), (['trace',1,'added',0],2),
    (['direct','keys',0],'3'), (['reverse','path'],[0,1]), (['blocked','path'],[1,4,6,7]),
    (['chain','mutual'],25), (['reachable',1],'3'), (['summary','noise'],69),
    (['projected','rows',0,2],61.542), (['restored','rows',0,3],16.45),
    (['restored','rows',3,5],'#227f89'), (['options','top'],False),
    (['saved',0,1],3), (['linked',0],'0000'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit51',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book51.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book51.json'),'changed book51 evidence')
