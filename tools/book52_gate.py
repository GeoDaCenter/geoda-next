"""Vol II §4.4. Validate the diagnostic trace, frame data and geographical match."""
from hashlib import sha256
from math import comb, cos, sin, dist, radians, isclose
from pathlib import Path
from struct import pack
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit52','web-visit52','replay52']
IMAGES=['tsne-base52','tsne-momentum52']


def sphere(feature):
    lon,lat=map(radians,feature['geometry']['coordinates'])
    return (cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat))


def nearest(points):
    return [set(sorted((j for j in range(len(points)) if j!=i),
                       key=lambda j:(dist(row,points[j]),j))[:6])
            for i,row in enumerate(points)]


def timeline(a,u):
    old=read(ROOT/'tests/reference/replay52-legacy.json')
    records=features('ItalyBanks')
    check(a['fixture']==old['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          a['revision']==old['revision'] and len(records)==a['rows']==261 and
          a['comparisons']>=108620 and 0<=a['maxError']<1e-12,'t-SNE bank sample')
    summary={}
    for index,name in enumerate(['base','momentum']):
        expected=old['cases'][index]
        case,ui=a['cases'][name],u[name]
        check(case['options']['legacyVp'] and case['options']['trace'] and
              all(case['options'][k]==v for k,v in expected['options'].items()),name+' settings')
        check(case['kl']==ui['kl']==expected['metrics']['kl'] and
              case['kl']!=case['trace'][-1]['error'],name+' final cost')
        check(case['frames']==expected['frames'] and len(case['frames'])==101 and
              len(case['trace'])==len(expected['trace'])==100,name+' full frame and trace counts')
        for j,(row,(iteration,value)) in enumerate(zip(case['trace'],expected['trace'])):
            check(row['iteration']==iteration==(j+1)*50 and float(format(row['error'],'.6g'))==value,
                  name+' C++ sample '+str(iteration))
        stages={'final':5000}
        if name=='base':
            stages.update(early=250,next=300,middle=2500,late=4000)
        for stage,t in stages.items():
            probe=ui[stage]
            check(probe['iteration']==t and probe['first']==expected['frames'][t//50]['first'] and
                  probe['error']==case['trace'][t//50-1]['error'],stage+' visible coordinates and error')
        summary[name]=dict(kl=ui['kl'],checkpoints={key:ui[key] for key in stages},keys=ui['keys'])
    location=records[66]
    check(location['properties']['City']=='LACES/LATSCH' and u['base']['slots']==[66] and
          u['base']['keys']==[str(location['id'])]==['162'],'Latsch row and key')
    coords=a['coordinates']
    check(len(coords)==261 and all(len(pair)==2 for pair in coords) and
          sha256(b''.join(pack('<dd',*pair) for pair in coords)).hexdigest()==old['cases'][1]['frames'][-1]['hash'],'momentum coordinates')
    spatial=nearest([sphere(row) for row in records])
    values=nearest(coords)
    counts=[len(left&right) for left,right in zip(spatial,values)]
    check(counts==a['counts'] and counts[66]==1 and max(counts)==3 and len(a['cpval'])==261,'geographical intersection')
    for n,p in zip(counts,a['cpval']):
        if n==0:
            check(p is None,'no overlap')
        else:
            check(isclose(p,comb(6,n)*comb(254,6-n)/comb(260,6),rel_tol=1e-12),'exact probability')
    slots=[i for i,n in enumerate(counts) if n==3]
    ids=sorted(str(records[i]['id']) for i in slots)
    check(len(ids)==7 and u['momentum']['slots']==slots and u['momentum']['keys']==a['keys']==ids,'map and scatter brush')
    return dict(cases=summary,frames=202,logSamples=200,latsch=counts[66],maxMatches=max(counts),boundary=a['boundary'])


def lesson(r):
    return timeline(r['replay52'],r['native-visit52'])


CASES=[('2/4','4.4.0.1 4.4.1 4.4.3',lesson)]
CHANGES=[
    ('replay52',['cases','base','frames',6,'hash'],'x',lesson),
    ('replay52',['cases','momentum','trace',4,'error'],54.7166,lesson),
    ('replay52',['cases','base','options','legacyVp'],False,lesson),
    ('replay52',['coordinates',0,0],0,lesson),
    ('replay52',['counts',66],4,lesson),
    ('replay52',['cpval',66],.000001,lesson),
    ('native-visit52',['base','early','error'],54.7166,lesson),
    ('native-visit52',['base','next','iteration'],350,lesson),
    ('native-visit52',['base','middle','first',1],3,lesson),
    ('native-visit52',['base','kl'],.714386,lesson),
    ('native-visit52',['momentum','keys',0],'162',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit52',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book52.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book52.json'),'changed book52 evidence')
