"""I §3.2.3: Illinois East point CRS to a re-opened polygon project."""
from pathlib import Path
from struct import unpack_from
import sys,zipfile,json
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit89','web-visit89','state89']
FILES=['Cars89.zip']
IMAGES=['copycrs89','projected89']
PROJ='+proj=tmerc +lat_0=36.6666666666667 +lon_0=-88.3333333333333 +k=0.999975 +x_0=300000 +y_0=0 +datum=NAD83 +units=us-ft +no_defs'


def files(folder,m):
    path=folder/FILES[0]
    check(m['sha']==digest(path),'point archive fingerprint')
    with zipfile.ZipFile(path) as z:
        check(set(z.namelist())=={'features.'+s for s in ('shp','shx','dbf','prj','cpg')}|{'fields.json'},
              'point archive')
        shp=z.read('features.shp')
        dbf=z.read('features.dbf')
        prj=z.read('features.prj').decode()
        names=json.loads(z.read('fields.json'))
        check('NAD_1983_StatePlane_Illinois_East_FIPS_1201_Feet' in prj and
              'UNIT["US survey foot",0.304800609601219]' in prj and '984250' in prj,'state plane')
        check(list(names.values())==['geoda_id','ID','Commu_Area','X Coo_nate','Y Coo_nate'],'point fields')
        records,start,width=unpack_from('<IHH',dbf,4)
        check(records==1412 and start==193 and width==81 and len(shp)==100+records*28,'point rows')
        for i,f in enumerate(features('Carjackings')):
            xy=tuple(f['properties'][v+' Coo_nate'] for v in 'XY')
            check(unpack_from('<Idd',shp,108+28*i)==(1,*xy),'raw ftUS coordinates')
            row=dbf[start+i*width:start+(i+1)*width]
            check(row[1:9].decode().strip()==str(f['id']) and
                  [int(row[p:p+18]) for p in (9,27,45,63)]==[int(f['id']),f['properties']['Commu_Area'],*xy],
                  'DBF community, key and coordinates')


def compare(m,u):
    check(m['fixtures']=={k:digest(ROOT/'assets/demo'/(k+'.geojson')) for k in ('Carjackings','ChicagoCCA')},'samples')
    check(m['extent']==dict(name='Cars89.zip',features=1412,points=1412,bounds=[1099640,1816728,1203211,1950354],
                            recomputed=False,epsg=3435),'state plane extent')
    check(m['comparisons']>=238111 and m['fields']==232 and m['negative']==[
        'unit','conversion','offset','datum','scale','meridian','origin','flattening'],'projection controls')
    for k,n in [('pointsError',1412),('areasError',52641)]:
        check(m[k]['vertices']==n and 0<=m[k]['max']<1e-8,k)
    check(0<=m['ftMax']<.002,'forward projection')
    # Published point XY and pyproj + Shapely centroid of the first polygon.
    for k,ref in [('means',[1171154,1859576]),('centroid',[1179003.7146051466,1883317.3478258064])]:
        check(len(m[k])==2 and all(abs(v-r)<.002 for v,r in zip(m[k],ref)),k+' control point')
    check(u['copy']==dict(code='3435',crs='3435',definition=PROJ),'copied projection')
    shape=u['format']
    # Independently projected via pyproj Transformer, always_xy=True.
    box=[1091130.7723999945,1813891.8898190188,1205198.850100094,1951669.0197922396]
    check(shape['epsg']==3435 and shape['shape']==5 and shape['fields']==233 and len(shape['box'])==4 and
          all(abs(v-r)<.001 for v,r in zip(shape['box'],box)),'exported SHP')
    names=['area_num_1','community','districtno','2000_POP','2010_POP','TOT_POP']
    def value(v):return str(int(v)) if isinstance(v,float) else str(v)
    expected=[[str(f['id']),*(value(f['properties'][k]) for k in names)] for f in features('ChicagoCCA')]
    check(u['rows']==expected and u['selected']==['35'] and u['active']=='1 · community_areas_proj (EPSG:3435)',
          'reopened layer and selection')
    return dict(epsg=3435,units='US survey foot',rows=77,fields=m['fields'],vertices=52641,points=1412,
                projectionMaxDegrees=max(m['pointsError']['max'],m['areasError']['max']),forwardMaxFt=m['ftMax'])


def report(r):
    return compare(r['state89'],r['native-visit89'])


CASES=[('1/3','3.2 3.2.1 3.2.2 3.2.2.1 3.2.3',report)]
CHANGES=[
    ('state89',['extent','bounds',1],0,report),
    ('state89',['pointsError','vertices'],1411,report),
    ('state89',['areasError','max'],.001,report),
    ('state89',['negative',1],'missing',report),
    ('state89',['centroid',1],0,report),
    ('state89',['ftMax'],.5,report),
    ('native-visit89',['format','box',0],0,report),
    ('native-visit89',['format','fields'],232,report),
    ('native-visit89',['copy','definition'],'+proj=longlat',report),
    ('native-visit89',['rows',1,3],'0',report),
    ('native-visit89',['active'],'Chicago',report),
    ('native-visit89',['selected',0],'1',report),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit89',same)
    files(folder,read(folder/'state89.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book89.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book89.json'),'changed book89 evidence')
