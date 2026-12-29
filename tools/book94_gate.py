"""I §20.3. Border competition and reversed expansion on 261 banks."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit94', 'web-visit94', 'borders94']
IMAGES=[k+'94' for k in ['small', 'shared']]

from math import dist
from book71_gate import near


def assignment(r):
    original=read(ROOT/'tests/reference/density30-legacy.json')
    b=r['borders94']
    check(b['revision']==original['revision'] and b['fixture']==original['sha256']==digest(ROOT/'assets/demo/ItalyBanks.geojson')
          and b['comparisons']>40000 and b['maxError']<1e-11,'GeoDa ANN and source')
    fs=features('ItalyBanks')
    ids=[str(f['id']) for f in fs]
    xy=[(f['properties']['XKM'],f['properties']['YKM']) for f in fs]
    keys=lambda slots:sorted(ids[i] for i in slots)
    distances=[[dist(x,y) for y in xy] for x in xy]
    for name in ('default','fifty','border'):
        ref=original['cases'][name]
        a=b['cases'][name]
        groups=ref['dbscan']
        check(groups==a['values'],'C++ assignments')
        eps=ref['radius']
        core={i for i,row in enumerate(distances) if sum(t<=eps for t in row)>=ref['minPts']}
        seeds=[]
        remap={0:0}
        for group in range(1,max(groups)+1):
            members=sorted(i for i in core if groups[i]==group)
            seeds.append([min(members),max(members),len(members)])
            remap[a['rev'][min(members)]]=group
        check(seeds==a['borders']['seeds'] and len(remap)==len(seeds)+1,'core seeds and components')
        contested=[]
        rev=groups.copy()
        for i,g in enumerate(groups):
            if i in core:
                continue
            by={}
            for j in sorted(core):
                d=distances[i][j]
                if d<=eps:
                    k=groups[j]
                    by[k]=min((d,j),by.get(k,(d,j)))
            if not by:
                check(g==0,'isolated noise')
                continue
            order=sorted(by,key=lambda k:seeds[k-1][0])
            check(g==order[0],'first expansion wins')
            rev[i]=max(by,key=lambda k:seeds[k-1][1])
            if len(by)>1:
                contested.append((i,[(k,by[k][1],by[k][0]) for k in order]))
        check(rev==[remap.get(j) for j in a['rev']],'actual fit in reverse order')
        conflicts=a['borders']['conflicts']
        check(len(conflicts)==len(contested),'all shared border points')
        for c,(i,contacts) in zip(conflicts,contested):
            check(c['slot']==i and c['reverse']==rev[i] and len(c['contacts'])==len(contacts),'competing components')
            for (g,j,d),(group,slot,x) in zip(c['contacts'],contacts):
                check(g==group and slot==j,'closest core')
                near(d,x,'distance')
    check(len(seeds)==10 and groups.count(10)==6 and rev.count(10)==8 and seeds[9]==[248,248,1] and
          groups.count(0)==38 and round(a['metrics']['fit'],3)==.960,'20.3.3.3 below Min Points')
    shared=[i for i,_ in contested]
    changed=[i for i,(g,h) in enumerate(zip(groups,rev)) if g!=h]
    check(keys(changed)==['475','476'] and len(shared)==5,'reassigned bank IDs')
    ui=r['native-visit94']
    tasks={'small':[i for i,g in enumerate(groups) if g==10],'lost':changed,
        'reverse':[i for i,g in enumerate(rev) if g==10],'changed':changed,'shared':shared,'pair':[256,248]}
    for name,slots in tasks.items():
        v=ui[name]
        reverse=name not in ('small','lost')
        check(v['members']==(8 if reverse else 6) and v['lost']==(0 if reverse else 2)
              and (v['firstCore'],v['numCore'])==(248,1),'displayed cluster')
        # Regions now uses a stroke to mark selected banks. Their fills still
        # expose the assignment, including every change in the reverse search.
        visible=[i for i in changed if i not in slots] if r.recorded(94,NAMES[0]) else changed
        check(v['keys']==keys(slots) and v['changes']==(visible if reverse else []),
              'linked bank IDs and colors')
        check(len(v['contacts'])==5,'UI shared border count')
        for row,(idx,contacts) in zip(v['contacts'],contested):
            check(row[0]==idx and len(row)==len(contacts)+1,'displayed contacts')
            for (g,d,selected),(k,slot,x) in zip(row[1:],contacts):
                check(g==k and selected==((rev if reverse else groups)[idx]==k),'chosen component')
                near(d,x,'UI distance')
    return dict(clusters=len(seeds),fit=round(a['metrics']['fit'],3),noise=38,firstCore=ids[248],changed=keys(changed),
                shared=keys(shared),sizes=[6,8],linked=list(map(len,tasks.values())))


CASES=[('1/20','20.3 20.3.1 20.3.2 20.3.3.3',assignment)]
CHANGES=[
    ('borders94',['cases','border','borders','seeds',9,0],0,assignment),
    ('borders94',['cases','fifty','borders','conflicts',0,'contacts',0,1],0,assignment),
    ('borders94',['cases','border','rev',257],0,assignment),
    ('borders94',['cases','border','borders','conflicts',3,'reverse'],3,assignment),
    ('native-visit94',['shared','contacts',3,1,2],True,assignment),
    ('native-visit94',['lost','keys',0],'bad',assignment),
    ('native-visit94',['pair','changes'],[],assignment),
    ('native-visit94',['reverse','members'],6,assignment),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit94',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book94.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book94.json'),'changed book94 evidence')
