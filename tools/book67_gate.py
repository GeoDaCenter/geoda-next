"""II §§9.4–10.5. Recompute geographic and feature fits separately."""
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


NAMES=['native-visit67','web-visit67','weights67']
IMAGES=['optimize67','fragment67','skater67']


def near(x,y,label,tol=1e-10):
    check(isclose(x,y,abs_tol=tol,rel_tol=1e-11),label)


def z(cols):
    result=[]
    for col in cols:
        mu,sd=mean(col),stdev(col)
        result.append([(v-mu)/sd for v in col])
    return result


def score(cols,groups):
    wss=0.
    for col in cols:
        for indices in groups:
            center=sum(col[i] for i in indices)/len(indices)
            wss+=sum((col[i]-center)**2 for i in indices)
    return 1-wss/(183*len(cols)),wss


def groups_by_membership(ids):
    check(len(ids)==184 and set(ids)==set(range(1,13)),'twelve labels')
    return [[i for i,v in enumerate(ids) if v==g] for g in range(1,13)]


def connected_parts(groups,adj):
    parts=[]
    for group in groups:
        remaining=set(group)
        components=[]
        while remaining:
            found=[remaining.pop()]
            for vertex in found:
                for neighbor in adj[vertex]:
                    if neighbor in remaining:
                        found.append(neighbor)
                        remaining.remove(neighbor)
            components.append(sorted(found))
        parts.append(sorted(components))
    return parts


def verify_data(a,u):
    cpp=read(ROOT/'tests/reference/weights67-legacy.json')
    reg=read(ROOT/'tests/reference/regional21-legacy.json')
    rows=features('Ceara')
    keys=[str(row['id']) for row in rows]
    check(a['fixture']==cpp['sha256']==reg['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['rows']==len(rows)==184 and a['fields']==cpp['fields'] and a['revision']==cpp['revision'],'fixture')
    check(a['comparisons']>21000 and a['maxError']==0,'engine comparison')
    xy=z(list(zip(*cpp['centroids'])))
    cols=z([[r['properties'][c] for r in rows] for c in cpp['fields']])
    adj=cpp['adjacency']
    check(set(a['samples'])=={'w'+k for k in cpp['trials']} and len(a['samples'])==28,'weight trial coverage')
    for id,r in a['samples'].items():
        old=cpp['trials'][id[1:]]
        groups=groups_by_membership(r['labels'])
        check(sorted(groups)==sorted(groups_by_membership(old['labels'])) and
              r['applied']==int(id[1:])/100,'original weighted membership '+id)
        near(r['ratio'],old['ratio'],'C++ weighted fit')
        near(r['ratio'],score(cols,groups)[0],'attribute-only fit')
        check(r['components']==list(map(len,connected_parts(groups,adj))),'weighted connectedness')

    trace=a['trace']
    check(len(trace)==len(cpp['trace'])==14,'search length')
    lo,hi=0.,1.
    for row,reference in zip(trace,cpp['trace']):
        mid=(lo+hi)/2
        pct=int(mid*100)
        components=a['samples']['w'+str(pct)]['components']
        ok=max(components)==1
        check(reference==[lo,hi,mid,pct,ok] and row==dict(lo=lo,hi=hi,weight=mid,applied=pct/100,
              components=sum(components),connected=ok),'bisection trial')
        if ok:
            hi=mid
        else:
            lo=mid
    check(hi-lo<=.0001 and hi==cpp['autoWeight']==a['autoWeight'] and round(hi,6)==.890015,'search tolerance')
    same_groups=groups_by_membership(a['samples']['w25']['labels'])
    check(sorted(same_groups)==sorted(groups_by_membership(cpp['cases']['include']['labels'])),'same combined assignment')
    near(score(cols+xy,same_groups)[0],a['augmented'],'fit on eight variables',2e-8)
    manual=u['manual']
    check(manual['quarter']==dict(fit=.584854,fields=6,weight=.25,slider=.25) and
          manual['fraction']==dict(fit=.58352,fields=6,weight=.29,slider=.29) and
          manual['augmented']==round(a['augmented'],6)==.618359,'manual and augmented controls')

    assessment=a['assessment']
    entries=assessment['entries']
    visible=u['optimize']
    check(assessment['chosen']=='w89' and assessment['isolates']==assessment['skipped']==[] and
          visible['mid']==.890015 and visible['slider']==.89 and visible['fit']==.247392,'original choice')
    old={'attributes':cpp['cases']['attributes'],'schc':reg['cases']['schcward'],
         'redcap':reg['cases']['redcapward'],'skater':reg['cases']['skater']}
    check(set(entries)==set(visible['metrics'])==set(old)|{'w'+str(n) for n in [50,75,87,88,89,90,91,93,100]},'comparisons')
    for id,item in entries.items():
        labels=item['values']
        groups=groups_by_membership(labels)
        original=old.get(id) or cpp['trials'][id[1:]]
        check(sorted(groups)==sorted(groups_by_membership(original['labels'])),'reference '+id)
        m,detail=item['metrics'],item['audit']
        fit,within=score(cols,groups)
        location,geo_ss=score(xy,groups)
        near(fit,m['betweenRatio'],'attribute ratio')
        near(within,m['withinSS'],'attribute SS')
        near(location,detail['spatialRatio'],'location ratio',2e-8)
        near(geo_ss,detail['spatialWithin'],'location SS',1e-5)
        links=sum(map(len,adj))
        joins=sum(labels[i]==labels[j] for i,row in enumerate(adj) for j in row)
        check(detail['joins']==joins and detail['links']==links,'same-class neighbors')
        components=connected_parts(groups,adj)
        check(m['components']==list(map(len,components)) and m['sizes']==list(map(len,groups)),'components and sizes')
        expected={i+1:g for i,g in enumerate(components) if len(g)>1}
        check(expected=={f['id']:sorted(sorted(part) for part in f['parts']) for f in detail['fragments']},'fragment labels')
        check(visible['metrics'][id]==[12,round(fit,6),round(location,6),round(joins/links,4),
              len(expected),sum(len(g)==1 for g in groups)],'displayed assessment '+id)
        if id in ['w91','schc','skater','redcap']:
            check(u[id]['keys']==sorted(keys[i] for i in groups[0]) and u[id]['selected']==len(groups[0])
                  and u[id]['fit']==round(fit,6),'map and linked plot selection '+id)
    first=entries['w88']['audit']['fragments'][0]
    check(first['id']==10 and u['fragment']['components']==6 and len(a['keys'])==12 and
          a['keys']==u['fragment']['keys']==sorted(keys[i] for i in first['parts'][0]) and
          u['fragment']['weights']==[s['applied'] for s in trace] and u['fragment']['fit']==.359936,'trial #7 and component')
    check(visible['metrics']['w91'][1]>visible['metrics']['w89'][1] and
          not entries['w91']['audit']['fragments'],'sensitivity and non-optimality')
    return dict(weights=28,steps=14,assessment=len(entries),linked=[12,25,107,77,79],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['weights67'],r['native-visit67'])


CASES=[('2/9','9.4 9.4.1 9.4.1.1 9.4.2',lesson),('2/10','10.5',lesson)]
CHANGES=[
    ('weights67',['samples','w29','applied'],.28,lesson),
    ('weights67',['samples','w57','labels',1],100,lesson),
    ('weights67',['trace',7,'connected'],True,lesson),
    ('weights67',['trace',12,'weight'],.89,lesson),
    ('weights67',['augmented'],.585,lesson),
    ('weights67',['assessment','entries','redcap','audit','joins'],0,lesson),
    ('weights67',['assessment','entries','w91','audit','spatialRatio'],1,lesson),
    ('weights67',['assessment','entries','w88','audit','fragments',0,'id'],1,lesson),
    ('native-visit67',['manual','quarter','fit'],.618359,lesson),
    ('native-visit67',['optimize','mid'],.89,lesson),
    ('native-visit67',['optimize','metrics','skater',3],.678,lesson),
    ('native-visit67',['fragment','keys',1],'bad',lesson),
    ('native-visit67',['schc','keys',0],'bad',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit67',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book67.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book67.json'),'changed book67 evidence')
