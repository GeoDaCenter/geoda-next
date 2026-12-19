"""II §9.5. Reconstruct every GeoDa component move and destination."""
from functools import lru_cache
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



NAMES=['native-visit111','web-visit111','repair111']
IMAGES=['first111','grown111','end111']


def near(x,y):
    check(isclose(x,y,abs_tol=1e-9,rel_tol=1e-11),'attribute fit')


def components(adj,labels):
    seen=set()
    result=[]
    for root in range(len(adj)):
        if root in seen:
            continue
        stack=[root]
        seen.add(root)
        group=[]
        while stack:
            i=stack.pop()
            group.append(i)
            for j in adj[i]:
                if j not in seen and labels[i]==labels[j]:
                    stack.append(j)
                    seen.add(j)
        result.append(group)
    return result


@lru_cache(maxsize=8)
def source(keyed=None):
    ref=read(ROOT/'tests/reference/repair111-legacy.json')
    src=read(ROOT/'tests/reference/spatial21-legacy.json')
    rows=features('Ceara')
    adj=src['adjacency']
    cols=[]
    for f in src['fields']:
        values=[row['properties'][f] for row in rows]
        mu,sd=mean(values),stdev(values)
        cols.append([(v-mu)/sd for v in values])
    import json
    recorded=json.loads(keyed) if keyed else ref['traces']
    expected={}
    for key,trace in recorded.items():
        labels=src['cases'][key]['labels'][:]
        groups=components(adj,labels)
        sets={i:g for g in groups for i in g}
        states=[]
        def stats():
            within=0.
            for k in range(1,13):
                ids=[i for i,g in enumerate(labels) if g==k]
                for col in cols:
                    center=sum(col[i] for i in ids)/len(ids)
                    within+=sum((col[i]-center)**2 for i in ids)
            parts=[0]*12
            for g in components(adj,labels):
                parts[labels[g[0]]-1]+=1
            return dict(within=within,parts=parts)
        states.append(stats())
        for m in trace:
            slots=m['slots']
            check(slots and slots[0] in sets and slots==sets[slots[0]] and all(labels[i]==m['from'] for i in slots),'moving part')
            adjacent=[]
            for i in slots:
                for j in adj[i]:
                    if j not in slots and sets[j] not in adjacent:
                        adjacent.append(sets[j])
            sizes=list(map(len,adjacent))
            choice=sizes.index(max(sizes))
            target=adjacent[choice]
            check(target==m['target'] and labels[target[0]]==m['to'],'largest neighboring part')
            union=target+slots
            for i in union:
                sets[i]=union
                labels[i]=m['to']
            states.append(dict(**m,sizes=sizes,choice=choice,**stats()))
        check(states[-1]['parts']==[1]*12,'all connected')
        expected[key]=(states,labels)
    return ref,src,expected,[str(r['id']) for r in rows]


def verify_data(a,u):
    import json
    ref,src,cpp,ids=source()
    all_moves={k:[{x:m[x] for x in ('from','to','slots','target')} for m in a['cases'][k]['steps']] for k in cpp}
    _,_,expected,_=source(json.dumps(all_moves))
    check(a['passed'] and u['passed'] and a['revision']==ref['revision']==src['revision'] and
          a['fixture']==ref['sha256']==src['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['comparisons']>=8619 and a['maxError']<1e-8,'paired engines')
    for key,n in [('attributes',86),('include',47),('repair',0)]:
        states,labels=expected[key]
        r=a['cases'][key]
        check(r['values']==labels==cpp[key][1] and len(r['steps'])==n==len(states)-1,'original repair')
        mismatch=sum(l!=m for l,m in zip(all_moves[key],ref['traces'][key]))
        check(r['mismatches']==mismatch,'deviation from recorded sequence')
        for m,d in zip(r['steps'],states[1:]):
            for name in ['from','to','slots','target','choice','sizes','parts']:
                check(m[name]==d[name],'component move '+name)
            near(m['within'],d['within'])
        for side,state in [('before',states[0]),('final',states[-1])]:
            near(r[side]['withinSS'],state['within'])
            near(r[side]['betweenRatio'],1-state['within']/1098)
            check(r[side]['components']==state['parts'],'component counts')
    states,labels=expected['attributes']
    original=src['cases']['attributes']['labels']
    check(labels==src['cases']['repair']['labels'] and round(1-states[-1]['within']/1098,3)==.285,'Fig 9.13')
    linked=[]
    for key,num in [('first',4),('seed',7),('grown',72),('arrival',72),('target',72),('end',86)]:
        v=u[key]
        step=states[num]
        check(v['step']==num and v['len']==86,'displayed step')
        for name in ['from','to','choice','sizes']:
            check(v[name]==step[name],'displayed '+name)
        for j,state in enumerate(states[num-1:num+1]):
            check(v['views'][j]['parts']==sum(state['parts']),'visible parts')
            near(v['views'][j]['ratio'],1-state['within']/1098)
        slots=step['slots']
        if key=='first':
            slots=[i for i,g in enumerate(original) if g==step['from']]
        elif key=='arrival':
            slots=[i for i in slots if original[i]!=step['from']]
        elif key=='target':
            slots=step['target']
        check(v['keys']==sorted(ids[i] for i in slots) and v['n']==len(slots),'linked repair members')
        linked.append(len(slots))
    check(linked==[4,1,3,1,18,24] and u['grown']['keys']==a['keys'],'all selections')
    return dict(moves=[86,47,0],divergentSteps=[a['cases'][k]['mismatches'] for k in expected],parts=[98,12],linked=linked,ratio=a['cases']['attributes']['final']['betweenRatio'],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['repair111'],r['native-visit111'])


CASES=[('2/9','9.5 9.5.1',lesson)]
CHANGES=[
    ('repair111',['cases','attributes','steps',24,'from'],0,lesson),
    ('repair111',['cases','attributes','steps',71,'target',0],185,lesson),
    ('repair111',['cases','include','steps',1,'sizes',0],0,lesson),
    ('repair111',['cases','repair','values',1],0,lesson),
    ('repair111',['cases','include','steps',3,'within'],12,lesson),
    ('native-visit111',['first','from'],11,lesson),
    ('native-visit111',['seed','step'],8,lesson),
    ('native-visit111',['grown','n'],2,lesson),
    ('native-visit111',['arrival','keys',0],'0',lesson),
    ('native-visit111',['target','n'],17,lesson),
    ('native-visit111',['end','views',1,'parts'],13,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit111',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book111.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book111.json'),'changed book111 evidence')
