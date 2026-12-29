"""I §2.2.1. Open the two Chicago GIS samples as stored and deflated Shapefile bundles."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit82', 'web-visit82', 'shape82']
IMAGES=[k+'82' for k in ['format', 'communities', 'points']]

from zipfile import ZipFile
from struct import unpack_from
import json

FILES=['Chicago82.zip','Cars82.zip']
INPUTS=[
    ('ChicagoCCA','Chicago82',77,52641,['area_num_1','community','TOT_POP','2000_POP','2010_POP']),
    ('Carjackings','Cars82',1412,1412,['ID','Case _mber','IUCR','Beat','FBI Code']),
]


def display(v):
    return str(int(v)) if isinstance(v,float) and v.is_integer() else str(v)


def lesson(r,archived=False):
    a=r['shape82']
    u=r['native-visit82']
    check(a['rejected']==['multiple','duplicate','missing','mismatch','traversal','index','metadata',
          'truncated','checksum','mixed drop','missing field','duplicate mapping','bad key'],'rejected inputs')
    counts={}
    for name,file,n,vertices,fields in INPUTS:
        x=a['layers'][name]
        ui=u[file]
        data=features(name)
        check(x['fixture']==digest(ROOT/'assets/demo'/(name+'.geojson')) and
              x['count']==n==len(data) and x['vertices']==vertices,'input GIS file')
        keys=[str(f['id']) for f in data]
        check(x['keys']==keys and len(set(keys))==n,'key restoration')
        check(x['maxError']==0 and x['comparisons']>=vertices*2,'native/Wasm')
        numeric=[k for k in fields if k not in ('community','Case _mber')]
        if name=='ChicagoCCA':
            numeric.append('districtno')
        check(x['columns']=={k:[f['properties'][k] for f in data] for k in numeric},'numeric values')
        formats=(['','shp','json','gpkg','gml','fgb','csv','dbf','workbook','project'] if archived else
                 ['','shp','gdb','json','gpkg','parquet','arrow','sqlite','gml','kml','mapinfo','fgb','csv','dbf','workbook','project'])
        check(ui['types']==formats and
              ui['opened'] is True,'format filter')
        check(ui['rows']==[[str(f['id'])]+[display(f['properties'][k]) for k in fields] for f in data[:5]],
              'restored table values')
        check(ui['keys']==keys[:1],'first linked row')
        counts[name]=dict(count=n,vertices=vertices,first=keys[0],columns=len(numeric))
    return counts


CASES=[('1/2','2.2.1 2.2.1.1 2.2.1.2 2.2.1.4',lesson)]
CHANGES=[(k,path,v,lesson) for k,path,v in [
  ('native-visit82',['Chicago82','types',1],'gml'),
  ('native-visit82',['Cars82','opened'],False),
  ('native-visit82',['Cars82','keys',0],'row:1'),
  ('native-visit82',['Chicago82','rows',0,2],'OAKLAND'),
  ('native-visit82',['Chicago82','rows',2,5],'0'),
  ('shape82',['rejected',0],''),
  ('shape82',['layers','ChicagoCCA','vertices'],77),
  ('shape82',['layers','Carjackings','columns','ID',1],0),
  ('shape82',['layers','Carjackings','keys',2],'row:3'),
  ('shape82',['layers','ChicagoCCA','maxError'],0.01),
]]


def verify(folder):
    # Pin the historical screenshot's menu only for that exact evidence.
    archived=digest(folder/'native-visit82.json')=='250087e317905e7d4989f8f3a94a088f9159b8dc40ea811b8ce36e76e7da69e0'
    def verify_menu(reports):
        return lesson(reports,archived)
    cases=[(k,v,verify_menu) for k,v,_ in CASES]
    changes=[(k,p,v,verify_menu) for k,p,v,_ in CHANGES]
    result=run_gate(folder,NAMES,IMAGES,cases,changes,'visit82',same)
    stats=read(folder/'shape82.json')['layers']
    for name,base,n,_,keys in INPUTS:
        path=folder/(base+'.zip')
        check(digest(path)==stats[name]['zip'],'test ZIP changed')
        result['evidence'][path.name]=digest(path)
        with ZipFile(path) as z:
            check(z.testzip() is None and len(z.infolist())==6,'sidecar CRC')
            check({e.compress_type for e in z.infolist()}==({0} if n==77 else {8}),'compression')
            root='' if n==77 else 'course/'
            shp=z.read(root+'features.shp')
            index=z.read(root+'features.shx')
            dbf=z.read(root+'features.dbf')
            mapping=json.loads(z.read(root+'fields.json'))
            check(len(index)==100+8*n and unpack_from('<I',dbf,4)[0]==n and
                  set(keys)<=set(mapping.values()) and mapping['geoda_id']=='geoda_id','SHP names and lengths')
            for i,f in enumerate(features(name)):
                offset,length=unpack_from('>II',index,100+i*8)
                check(unpack_from('>II',shp,offset*2)==(i+1,length),'record index')
                if n==1412:
                    check(list(unpack_from('<dd',shp,offset*2+12))==f['geometry']['coordinates'],'XY')
            if n==77:
                check(shp== (ROOT/'docs/next/results/book77/Chicago77.shp').read_bytes(),'same polygons as grid')
    return result

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book82.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book82.json'),'changed book82 evidence')
