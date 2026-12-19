"""Compare GeoDa §2.3.1 control points and the displayed aspect ratio in
degrees versus Illinois East survey feet. Reopen both serialized projects."""
import csv,sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from book89_gate import PROJ
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit97','web-visit97','points97']
IMAGES=['degrees97','feet97','projectedcenters97']
FILES=['Chicago97.csv']
COORDS={'degrees':('Longitude','Latitude',4326),'feet':('X Coo_nate','Y Coo_nate',3435)}


def records():
    return [{k:v for k,v in f['properties'].items() if k!='CODE_DE'} for f in features('Carjackings')]


def source(folder,m):
    file=folder/FILES[0]
    check(digest(file)==m['sha'],'exercise CSV changed')
    with file.open(newline='',encoding='utf8') as handle:
        check(list(csv.DictReader(handle))==[{k:str(v) for k,v in f.items()} for f in records()],
              'all 1,412 source records and 15 columns')


def compare(m,u):
    check(m['fixture']==digest(ROOT/'assets/demo/Carjackings.geojson') and m['comparisons']>=17557 and
          m['maxError']<1e-8 and m['negative']==['ID','Unknown','Date','same field','bad degree','bad foot','reversed XY'],
          'source, native/Wasm and rejected inputs')
    rows=records()
    ids=[str(f['ID']) for f in rows]
    selected=[ids[i] for i in (0,78,1411)]
    check(u['defaults']==['ID','Longitude','Latitude','4326'],'CSV axes')
    ratios={}
    for name,(x,y,epsg) in COORDS.items():
        coords=[[r[x],r[y]] for r in rows]
        bounds=[op(r[c] for r in rows) for op in (min,max) for c in (x,y)]
        point=m[name]
        projected=epsg==3435
        check(point['fields']==[x,y,epsg] and point['epsg']==epsg and point['count']==1412 and
              point['selected']==selected and point['layers']==([0,4326,3435] if projected else [0,4326]) and
              point['bounds']==bounds and 0<=point['delta']<1e-7 and 0<=point['geographic']<1e-9,name+' project')
        part=u[name]
        check(part['view']==dict(axes=[x,y,str(epsg)],wrong=projected,bounds=bounds,n=1412,unit=True,marks=1412),
              name+' preview, extent and units')
        check(part['first']==ids[0] and part['retained']==[ids[0]] and part['selected']==[ids[1]],name+' linked keys')
        shape=part['shape']
        expected=PROJ if projected else '+proj=longlat +ellps=WGS84 +datum=WGS84 +no_defs'
        check(shape['epsg']==shape['code']==epsg and shape['def']==expected and shape['count']==1412 and
              shape['kind']==1 and shape['fields']==['geoda_id',*rows[0]] and shape['points']==coords,
              name+' SHP point coordinates, fields and PRJ')
        view=part['centers']
        ratios[name]=(bounds[2]-bounds[0])/(bounds[3]-bounds[1])
        check(view['epsg']==epsg and view['key']==ids[1] and view['n']==1412 and view['unit'] and
              abs(view['ratio']-ratios[name])<1e-10,name+' point spread')
    g=m['grid']
    check(u['grid']==dict(epsg=3435,source=2,degrees=4326,feet=3435) and g['cells']==50 and
          g['width']==20714.2 and g['height']==13362.6 and 0<=g['error']<1e-7,'projected grid')
    return dict(points=1412,coordinates=5648,ratios=ratios,units=['degrees','US survey feet'],
                restored=selected,grid=g['cells'],comparisons=m['comparisons'])


def report(r):
    return compare(r['points97'],r['native-visit97'])


CASES=[('1/2','2.2.2 2.3 2.3.1 2.3.1.1 2.3.2',report),('1/3','3.2.1 3.2.2.1 3.3.1',report)]
CHANGES=[
    ('points97',['degrees','layers',1],3435,report),
    ('points97',['negative',1],'absent',report),
    ('points97',['feet','selected',0],'unknown',report),
    ('points97',['feet','geographic'],1e-6,report),
    ('points97',['grid','error'],0.00029,report),
    ('native-visit97',['degrees','view','unit'],False,report),
    ('native-visit97',['degrees','shape','points',0,0],0,report),
    ('native-visit97',['degrees','shape','code'],3435,report),
    ('native-visit97',['degrees','retained',0],'unknown',report),
    ('native-visit97',['feet','view','wrong'],False,report),
    ('native-visit97',['feet','shape','points',1411,1],1,report),
    ('native-visit97',['feet','view','bounds',2],1,report),
    ('native-visit97',['feet','centers','ratio'],1,report),
    ('native-visit97',['feet','centers','epsg'],4326,report),
    ('native-visit97',['grid','feet'],4326,report)
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit97',same)
    source(folder,read(folder/'points97.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book97.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book97.json'),'changed book97 evidence')
