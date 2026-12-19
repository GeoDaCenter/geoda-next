"""Local GeoPackage and Table → Merge → Stack. No external database needed."""
from collections import defaultdict
from contextlib import closing
from pathlib import Path
import sqlite3
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit45','web-visit45','database45']
FILES = ['Chicago45.gpkg']
IMAGES = ['database45','stack45','stacked45']
FIELDS = ['area_num_1','community','districtno','TOT_POP']
LAYERS = [['features',33,'EPSG:32616'],['Other areas',44,'EPSG:4326']]


def records():
    return [[int(p['area_num_1']),p['community'],int(p['districtno']),int(p['TOT_POP'])]
            for p in (feature['properties'] for feature in features('ChicagoCCA'))]


def package(folder):
    file = folder/'Chicago45.gpkg'
    fingerprint = digest(file)
    check(fingerprint==read(folder/'database45.json')['database'],'GeoPackage changed')
    values = []
    with closing(sqlite3.connect(file.resolve().as_uri()+'?mode=ro&immutable=1',uri=True)) as con:
        check(con.execute('PRAGMA application_id').fetchone()==(1196444487,),'GPKG')
        available = dict(con.execute('SELECT table_name,srs_id FROM gpkg_geometry_columns'))
        check(available=={'features':32616,'Other areas':4326},'spatial tables')
        for name,count,crs in LAYERS:
            rows = con.execute('SELECT area_num_1,community,districtno,TOT_POP,substr(geometry,1,8) '
                               'FROM "'+name+'" ORDER BY fid').fetchall()
            check(len(rows)==count and all(bytes(r[-1])==b'GP\x00\x01'+available[name].to_bytes(4,'little')
                                             for r in rows),crs)
            values.extend(list(row[:4]) for row in rows)
    check(values==records(),'source package attributes and order')
    return fingerprint


def compare(m,u):
    raw = records()
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson'),'source')
    check(m['passed'] and u['passed'] and m['negative']>=9,'invalid input')
    check([[e['name'],e['rows'],e['crs']] for e in m['layers']]==LAYERS,'layer catalog')
    check(m['coordinates']==2*52641 and 0<=m['maxError']<1e-8,'projection round trip')
    check(m['stacked']==raw and m['order']==len(raw)+1 and
          m['matched']==1 and m['update']==[raw[0][-1],5555],'keyed vs append')
    s = u['stack']
    check([u['layer'],s['layer']]==LAYERS and u['count']==2,'selected spatial layers')
    check(s['fields']==FIELDS and s['rows']==[list(map(str,r)) for r in raw],'Stack preview')
    check(s['linked']==33 and s['appended']==44 and s['matched']==0,'source memberships')
    check(u['before']==u['after']==raw[0][-1]==21325 and
          u['source']==['row:1'] and u['selected']==['feature:1'],'Douglas selection')
    totals = defaultdict(int)
    for _,_,district,pop in raw:
        totals[district] += pop
    check(len(totals)==9 and sum(totals.values())==2708500,'city population')
    return dict(layers=LAYERS,rows=len(raw),population=sum(totals.values()),vertices=m['coordinates']//2,
                linked=s['linked'],first=raw[0],firstSelected=u['selected'])


def stack(reports):
    return compare(reports['database45'],reports['native-visit45']['database'])


CASES = [
    ('1/2','2.2.1.1 2.2.3 2.4.3',stack),
    ('1/3','3.2.3 3.6.2',stack),
]
CHANGES = [
    ('database45',['layers',0,'crs'],'EPSG:4326',stack),
    ('database45',['order'],77,stack),
    ('database45',['stacked',33,3],21325,stack),
    ('database45',['update',1],21325,stack),
    ('native-visit45',['database','stack','linked'],77,stack),
    ('native-visit45',['database','stack','rows',33,0],'35',stack),
    ('native-visit45',['database','selected',0],'row:1',stack),
    ('native-visit45',['database','stack','layer',0],'features',stack),
]


def verify(folder):
    fingerprint = package(folder)
    result = run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit45',same)
    result['evidence']['Chicago45.gpkg'] = fingerprint
    return result


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book45.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book45.json'),'changed book45 evidence')
