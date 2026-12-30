"""I §2.2.1.2–3. Verify GeoJSON, GML 3.2, the explicit source excerpt in
Figure 2.6, and session-scoped reopen. No network or database is needed."""
import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit101','web-visit101','recent101']
IMAGES=['gml3101','recent101']
FILES=['Chicago101.geojson']
COLUMNS=['area_num_1','community','shape_area','shape_len','districtno','district']
FIGURE=ROOT/'tests/reference/gml-figure.json'


def source(folder,m):
    file=folder/FILES[0]
    check(digest(file)==m['sha'],'exercise GeoJSON changed')
    original=read(ROOT/'assets/demo/ChicagoCCA.geojson')
    for row in original['features']:
        row['properties']={name:row['properties'][name] for name in COLUMNS}
    check(original==read(file),'all source points and fields')


def compare(m,u):
    book=read(FIGURE)
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and m['comparisons']>=211213 and
          0<=m['maxError']<1e-10 and m['edges']==52641 and m['legacy']==77 and m['fields']==sorted(COLUMNS)
          and m['negative']==['unknown handle','stale source','forgotten file','evicted handle',
                             'DTD','link','include','schema','instruction','depth'],'source, conversion and controls')
    check(u['format']==dict(version='3.2',epsg='4326'),'GML version and EPSG')
    for view in [m['printed'],u['printed']]:
        check(view['first']==book['first'] and view['rows']==view['surfaces']==77,'Fig 2.6 Douglas attributes')
        def values(d):
            return d['box']+[x for name in ('tail','head') for pair in d[name] for x in pair]
        actual,expected=values(view),values(book)
        check(len(view['tail'])==len(view['head'])==6 and len(view['box'])==4 and len(actual)==len(expected)==28 and
              all(abs(a-b)<1e-12 for a,b in zip(actual,expected)),'Fig 2.6 envelope and vertices')
    geo,gml=[FILES[0],77,4326],['Chicago_community_areas.gml',77,4326]
    check(u['lists']==[[gml,geo],[geo,gml],[gml,geo]],'Recent order and identity')
    check(u['clear']==dict(kept=[gml],cleared=[]),'remove and clear')
    expected=[[str(f['id']),*(f['properties'][c] for c in COLUMNS)] for f in features('ChicagoCCA')]
    check(len(u['loads'])==4,'two opens and two reopens')
    for i,loaded in enumerate(u['loads']):
        check(loaded['selection']==[expected[i][0]] and loaded['rows']==expected,'records and selection '+str(i))
    check(u['retained']==[expected[3][0]],'clearing history keeps active layer and selection')
    return dict(source=book['source'],points=m['edges'],rows=77,attributes=6,printedXY=28,
                keys=[row[0] for row in expected[:4]],gml=['2','3.2'],reopens=2)


def report(r):
    return compare(r['recent101'],r['native-visit101'])


CASES=[('1/2','2.2.1 2.2.1.1 2.2.1.2 2.2.1.3',report)]
CHANGES=[
    ('recent101',['edges'],77,report),
    ('recent101',['legacy'],0,report),
    ('recent101',['negative',0],'unknown',report),
    ('recent101',['printed','head',2,1],0,report),
    ('native-visit101',['format','version'],'2',report),
    ('native-visit101',['printed','first','community'],'unknown',report),
    ('native-visit101',['printed','box',2],1,report),
    ('native-visit101',['printed','tail',5,0],0,report),
    ('native-visit101',['loads',0,'rows',3,1],0,report),
    ('native-visit101',['loads',3,'selection',0],'unexpected',report),
    ('native-visit101',['lists',2,1,0],'missing',report),
    ('native-visit101',['clear','kept'],[],report),
    ('native-visit101',['retained',0],'missing',report)
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit101',same)
    source(folder,read(folder/'recent101.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book101.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book101.json'),'changed book101 evidence')
