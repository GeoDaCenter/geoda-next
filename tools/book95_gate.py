"""II §§12.2–3. Check serial zoning, internal measures and graph paths."""
from collections import deque
from statistics import mean,stdev
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from book63_gate import scores, near, reference, INDICATORS
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit95','web-visit95','connectivity95']
FILES=['Valid95.gdan']
IMAGES=['matrix95','route95']


def distances(root,members,adj):
    queue=deque([root])
    distance={root:0}
    while queue:
        i=queue.popleft()
        for j in adj[i]:
            if j in members and j not in distance:
                distance[j]=distance[i]+1
                queue.append(j)
    return distance


def inspect(part,adj):
    paths=fragments=0
    for k,d in enumerate(part['detail'],1):
        members={i for i,x in enumerate(part['values']) if x==k}
        if part['connected']:
            paths+=1
            route=d['path']
            check(len(route)==len(set(route))==d['diameter']+1 and set(route)<=members,'diameter membership')
            check(all(j in adj[i] for i,j in zip(route,route[1:])),'contiguous path')
            lengths=[distances(root,members,adj) for root in route[:1]+sorted(members)]
            check(all(set(row)==members for row in lengths),'connected group')
            check(lengths[0][route[-1]]==max(max(r.values()) for r in lengths)==d['diameter'],'longest shortest path')
        else:
            groups=d['components']
            fragments+=len(groups)
            check(len(groups)==d.get('fragmentation',{}).get('n',1) and
                  sorted(i for g in groups for i in g)==sorted(members),'component coverage')
            for g in groups:
                check(len(g)>0 and set(distances(g[0],members,adj))==set(g),'fragment identity')
    return paths,fragments


def verify_data(a,u):
    ref=reference('legacy')
    graph=read(ROOT/'tests/reference/spatial21-legacy.json')
    rows=features('Ceara')
    check(a['passed'] and u['passed'] and a['revision']==ref['revision']==graph['revision'] and
          a['fixture']==ref['sha256']==graph['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['fields']==ref['fields'] and a['names']==INDICATORS and
          a['comparisons']>=8930 and a['maxError']<1e-12,'Ceará inputs and paired engines')
    cols=[]
    for name in a['fields']:
        v=[r['properties'][name] for r in rows]
        mu,sd=mean(v),stdev(v)
        cols.append([(x-mu)/sd for x in v])
    m=u['matrix']
    parts=scores(a['r'],ref,cols,m)
    for name,part in zip(['azp','init','maxp'],parts[5:]):
        check(part['values']==ref['cases'][name]['labels'],'serial '+name+' labels')
    results=[inspect(p,graph['adjacency']) for p in parts]
    check(a['paths']==72==sum(x for x,_ in results) and a['fragments']==200==sum(y for _,y in results),'all paths and fragments')
    metrics=dict(ratio=lambda p:p['ratio'],fit=lambda p:p['fit']['betweenRatio'],
                 entropy=lambda p:p['balance']['stdEntropy'],simpson=lambda p:p['balance']['stdSimpson'])
    winners={}
    for key,f in metrics.items():
        ranking=sorted(range(8),key=lambda i:f(parts[i]),reverse=key!='simpson')
        check([x[0] for x in m['ranks'][key]]==ranking,'order '+key)
        for i,v in m['ranks'][key]:
            near(f(parts[i]),v,'score '+key)
        winners[key]=INDICATORS[ranking[0]]
    check(winners==dict(ratio='skater',fit='kmeans',entropy='maxp',simpson='maxp'),'classroom comparison')
    def keys(slots):
        return sorted(str(rows[i]['id']) for i in slots)
    groups=parts[1]['detail'][0]['components']
    check(m['sizes']==list(map(len,groups)) and m['largest']==1 and m['n']==13 and m['keys']==keys(groups[1]),'Ward selection')
    route=u['route']
    detail=parts[6]['detail']
    check(route['route']==detail[0]['path'] and route['keys']==a['keys']==keys(route['route']) and route['n']==24,'route selection')
    near(route['steps'],23/96,'steps / N')
    end=u['end']
    check(end['slot']==route['route'][-1] and end['keys']==keys([end['slot']]) and end['n']==1 and
          end['single']==9 and detail[9]['path']==[end['singleSlot']],'endpoint and singleton')
    return dict(winners=winners,paths=72,fragments=200,linked=[13,24,1],serialLabels=552,
                printedVsCurrent=dict(join=[.564,parts[6]['ratio']],schc=[.677,m['ari']['3-6']],redcap=[.700,m['ari']['4-6']]),
                boundary=a['boundary'])


def lesson(r):
    return verify_data(r['connectivity95'],r['native-visit95'])


CASES=[('2/12','12.2.1 12.2.2 12.2.3 12.2.4 12.2.5 12.2.6 12.3.1',lesson)]
CHANGES=[
    ('connectivity95',['r','matrix','additional',4,'detail',0,'path',5],191,lesson),
    ('connectivity95',['r','matrix','additional',4,'ratio'],.564,lesson),
    ('connectivity95',['r','target','detail',0,'components',1,0],185,lesson),
    ('connectivity95',['r','matrix','additional',5,'values',82],0,lesson),
    ('connectivity95',['r','matrix','additional',3,'detail',1,'ipq'],2,lesson),
    ('native-visit95',['matrix','ranks','ratio',0,0],0,lesson),
    ('native-visit95',['matrix','ranks','entropy',0,1],1,lesson),
    ('native-visit95',['matrix','ari','3-6'],.677,lesson),
    ('native-visit95',['matrix','keys',0],'1',lesson),
    ('native-visit95',['route','steps'],.286,lesson),
    ('native-visit95',['route','route',1],186,lesson),
    ('native-visit95',['end','singleSlot'],199,lesson),
]


def practice(path):
    project=read(path)
    check(project['format']=='GeoDa Next' and project['active']==0 and
          [layer['name'] for layer in project['layers']]==['Ceara'],'practice project')
    data=project['layers'][0]['dataset']
    rows=features('Ceara')
    check(data['keys']==[str(r['id']) for r in rows] and len(data['rows'])==184,'practice project IDs')
    src=reference('legacy')
    for name in src['fields']+['SAazp','SAinit','SAmaxp']:
        col=data['columns'].index(name)
        expected=src['cases'][name[2:]]['labels'] if name.startswith('SA') else [r['properties'][name] for r in rows]
        check([row[col] for row in data['rows']]==expected,'practice input '+name)


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit95',same)
    path=folder/FILES[0]
    practice(path)
    result['evidence'][FILES[0]]=digest(path)
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book95.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book95.json'),'changed book95 evidence')
