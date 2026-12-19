"""Verify the grid extent and all quadrat counts against Chicago coordinates."""
from collections import Counter
from math import isclose
from pathlib import Path
from struct import unpack_from
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit77','web-visit77','grid77']
IMAGES=['gridfile77','quadrat77','gridcounts77']
FILES=['Chicago77.shp','Chicago77.prj']


def rings(f):
    g=f['geometry']
    groups=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    return [ring for group in groups for ring in group]


def files(folder,m):
    check(m['files']=={name:digest(folder/name) for name in FILES},'changed reference source')
    prj=(folder/FILES[1]).read_text()
    check(prj.startswith('GEOGCS["GCS_WGS_1984"') and 'UNIT["Degree",' in prj,'reference CRS')
    b=(folder/FILES[0]).read_bytes()
    check(unpack_from('>I',b,0)==(9994,) and unpack_from('<II',b,28)==(1000,5)
          and unpack_from('>I',b,24)[0]*2==len(b) and list(unpack_from('<dddd',b,36))==m['ext']['bounds'],
          'Shapefile header')
    at=100
    for i,f in enumerate(features('ChicagoCCA'),1):
        record,size=unpack_from('>II',b,at)
        at+=8
        parts,points=unpack_from('<II',b,at+36)
        expected=rings(f)
        check(record==i and unpack_from('<I',b,at)==(5,) and parts==len(expected) and
              points==sum(map(len,expected)) and size*2==44+parts*4+points*16,'polygon record '+str(i))
        k=0
        for j,ring in enumerate(expected):
            check(unpack_from('<I',b,at+44+j*4)==(k,),'ring offset')
            xy=[list(unpack_from('<dd',b,at+44+4*parts+16*(k+t))) for t in range(len(ring))]
            check(xy==ring or xy==ring[::-1],'ring coordinates')
            k+=len(ring)
        at+=size*2
    check(at==len(b),'trailing shape data')


def compare(m,u):
    check(m['area']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['point']==digest(ROOT/'assets/demo/Carjackings.geojson'),'Chicago samples')
    check(m['comparisons']>=3211 and m['maxError']<1e-8,'native, Wasm, GDAL grid')
    for code,corner in [('3857',[-87.8552347868892,41.92666139845997]),('32616',[-87.8452129743195,41.99890379387993])]:
        p=m['projections'][code]
        check(p['max']<1e-8 and len(p['first'])==2 and all(abs(x-y)<1e-8 for x,y in zip(p['first'],corner)),
              'projected grid '+code)
    check(set(m['errors'])=={'missing source','two layers','wrong sidecar','duplicate sidecar',
          'invalid projection','truncated','invalid coordinates','zero extent','invalid CRS',
          'too many cells','collapsed cells','outside projection','reversed','ambiguous'},'input validation')
    coords=[xy for f in features('ChicagoCCA') for ring in rings(f) for xy in ring]
    x,y=zip(*coords)
    bounds=[min(x),min(y),max(x),max(y)]
    check(m['ext']==dict(bounds=bounds,points=52641,features=77,recomputed=False,epsg=4326,name=FILES[0]),'extent')
    check(u['input']['features']==77 and u['input']['vertices']==len(coords)==52641,'source counts')
    for name,epsg,n,k,limits in [('file',4326,10,5,bounds),('manual',4326,10,5,[-87.9,41.6,-87.5,42]),
                               ('ascii',32616,4,2,[430000,4610000,450000,4650000])]:
        args=u['input'][name]
        check([args['epsg'],args['rows'],args['columns'],args['bounds']]==[epsg,n,k,limits] and
              isclose(args['dx'],(limits[2]-limits[0])/k) and isclose(args['dy'],(limits[3]-limits[1])/n),
              name+' grid parameters')
    check(u['layers']==['2 · Chicago grid (EPSG:4326)','1 · Carjackings (EPSG:4326)'],'extent does not add a source layer')
    check(u['cells']==[[str(i+1),i+1,i//5+1,i%5+1] for i in range(50)],'grid order and IDs')
    left,bottom,right,top=bounds
    counts=Counter()
    for f in features('Carjackings'):
        lon,lat=f['geometry']['coordinates']
        u1=(lon-left)*5/(right-left)
        v1=(top-lat)*10/(top-bottom)
        check(0<u1<5 and 0<v1<10 and not u1.is_integer() and not v1.is_integer(),'point inside cell')
        counts[5*int(v1)+int(u1)+1]+=1
    values=[counts[i] for i in range(1,51)]
    empty=sorted(str(i+1) for i,x in enumerate(values) if not x)
    check(sum(values)==1412 and m['counts']==values and m['outside']==0,'inclusive bounding box')
    check(u['join']==dict(unmatched=19,unused=0,used=1412,repeated=0,pairs=1412) and
          u['counts']==[[str(i+1),n] for i,n in enumerate(values)],'Spatial Count')
    check(u['empty']==u['retained']==m['empty']==empty,'linked quadrats')
    return dict(cells=len(values),points=sum(values),empty=len(empty),maxCount=max(values),crs=[4326,32616,3857],
                rejected=len(m['errors']))


def report(r):
    return compare(r['grid77'],r['native-visit77'])


CASES=[('1/2','2.3 2.3.2',report),('1/3','3.7 3.7.2',report)]
CHANGES=[
    ('grid77',['errors',0],'absent',report),
    ('grid77',['counts',1],0,report),
    ('grid77',['projections','32616','max'],.001,report),
    ('grid77',['ext','bounds',1],0,report),
    ('grid77',['outside'],1,report),
    ('native-visit77',['input','vertices'],0,report),
    ('native-visit77',['input','file','rows'],5,report),
    ('native-visit77',['input','ascii','epsg'],4326,report),
    ('native-visit77',['input','manual','dx'],1,report),
    ('native-visit77',['layers',0],'ChicagoCCA',report),
    ('native-visit77',['cells',1,2],2,report),
    ('native-visit77',['join','pairs'],1409,report),
    ('native-visit77',['counts',1,1],0,report),
    ('native-visit77',['empty',0],'2',report),
    ('native-visit77',['retained',0],'2',report),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit77',same)
    files(folder,read(folder/'grid77.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book77.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book77.json'),'changed book77 evidence')
