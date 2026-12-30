"""Vol I Figure 3.23. IDs read from highlighted rings, not printed in the text.
See tests/reference/verify_map_figure.py for the independent image check.
"""
import math,sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import digest
from sustained import save

NAMES=['native-visit81','web-visit81','layers81']
IMAGES=['mapmenu81','pointradius81']
FILES=['Layers81.gdan']
IDS=[7,8,22,24,28,31,32,33,34,35,36,58,59,60]


def files(folder,m):
    file=folder/FILES[0]
    check(m['sha']==digest(file),'changed project')
    p=read(file)
    check(p['active']==0 and len(p['layers'])==2 and p['camera']==[.5,.5,1]
          and not p.get('associations'),'map stack')
    for i,(name,epsg) in enumerate([('ChicagoCCA',4326),('Carjackings',3857)]):
        layer=p['layers'][i]
        data=layer['dataset']
        src=features(name)
        check(layer['name']==name and layer['visible'] and data['epsg']==epsg and
              sorted(map(int,layer['selected']))==([] if i else IDS),'project layer '+name)
        check(data['keys']==[str(f['id']) for f in src] and len(data['geometries'])==len(src),'keys')
        field=data['columns'].index('Commu_Area' if i else 'area_num_1')
        for f,g,row in zip(src,data['geometries'],data['rows']):
            check(row[field]==f['properties'][data['columns'][field]],'association key')
            geom=f['geometry']
            if i:
                check(len(g['Point'])==2 and all(abs(a-b)<1e-10 for a,b in zip(g['Point'],geom['coordinates'])),
                      'projected point')
            else:
                coords=geom['coordinates']
                check(g['Polygons']==([coords] if geom['type']=='Polygon' else coords),'community geometry')


def vertices(f):
    g=f['geometry']
    if g['type']=='Point':return [g['coordinates']]
    groups=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    return [xy for group in groups for ring in group for xy in ring]


def extent(records):
    xs,ys=zip(*(xy for f in records for xy in vertices(f)))
    mercator=lambda lat: -math.asinh(math.tan(math.radians(lat)))
    return [(min(xs),max(xs)),(mercator(max(ys)),mercator(min(ys)))]


def compare(m,u):
    check(m['comparisons']>=34463 and m['maxError']<2e-6 and m['negative']==8,'native and Wasm checks')
    check(m['points']==1412 and m['vertices']==52641 and m['ids']==IDS,'source and Figure 3.23')
    areas,points=features('ChicagoCCA'),features('Carjackings')
    # Reconstruct the drawn black rectangle in the book's unprojected map.
    xs,ys=zip(*(xy for f in areas for xy in vertices(f)))
    picked=[]
    for f in areas:
        coords=vertices(f)
        lon,lat=[sum(v)/len(v) for v in zip(*coords)]
        x=574.5+1176.5*(lon-min(xs))/(max(xs)-min(xs))
        y=1234-1070.5*(lat-min(ys))/(max(ys)-min(ys))
        if 1258.5<x<1584.5 and 441.5<y<753.5:picked.append(f)
    check(sorted(int(f['id']) for f in picked)==IDS,'figure rectangle')
    check(u['ids']==u['retained']==u['restored']==sorted(map(str,IDS)),'retained selection')
    codes={int(f['properties']['area_num_1']) for f in picked}
    related=[f for f in points if int(f['properties']['Commu_Area']) in codes]
    check(len(related)==297 and u['linked']==m['linked']==sorted(str(f['id']) for f in related),'linked points')
    check(u['summary']=='1,412 matching pairs · 297 related records','association summary')
    check(u['style']==dict(radius=7,fill='#e6780f',outline='#264658',visible=True,opacity=.55)
          and m['style']==dict(radius=7,fill=[230,120,15],outline=[38,70,88],visible=True,boundary=False),
          'symbol style')
    check(u['menu']['layers']==['2 · Carjackings (EPSG:3857)','1 · ChicagoCCA (EPSG:4326)'],'point above active polygons')
    for index,key in [(u['menu'],'Change Point Radius…'),(u,'Only Map Boundary')]:
        check(index['options']==['Layer Full Extent','Zoom to Selected','Set Highlight Association…',
              'Clear Highlight Association','Change Associate Line Color…','Change Fill Color…','Change Outline Color…',
              'Outline Visible',key,'Hide','Make Current','Remove…'],'layer menu')
    full=extent(areas+points)
    for name,records,frac in [('full',areas,1),('points',points,1),('areas',picked,.9),('related',related,.9)]:
        xy=[((a-l)/(r-l),(b-l)/(r-l)) for (a,b),(l,r) in zip(extent(records),full)]
        z=max(1,min(24,frac/max(b-a for a,b in xy)))
        expected=[max(.5/z,min(1-.5/z,(a+b)/2)) for a,b in xy]+[z]
        for d in (u,m):
            obs=d['cams'][name]
            check(len(obs)==3 and all(abs(a-b)<2e-6 for a,b in zip(obs,expected)),name+' camera')
    return dict(fig='3.23',ids=IDS,points=len(points),related=len(related),radius=7,crs=[4326,3857],negative=m['negative'])


def report(r):
    return compare(r['layers81'],r['native-visit81'])


CASES=[('1/3','3.6 3.6.1 3.6.1.1 3.6.2 3.6.3 3.8.2',report)]
CHANGES=[
    ('layers81',['ids',1],0,report),
    ('layers81',['points'],0,report),
    ('layers81',['negative'],0,report),
    ('layers81',['vertices'],0,report),
    ('layers81',['linked',0],'0',report),
    ('layers81',['cams','related',1],.5,report),
    ('native-visit81',['menu','layers',0],'Carjackings',report),
    ('native-visit81',['menu','options',8],'Only Map Boundary',report),
    ('native-visit81',['style','radius'],4,report),
    ('native-visit81',['summary'],'',report),
    ('native-visit81',['cams','areas',2],1,report),
    ('native-visit81',['cams','points',0],.5,report),
    ('native-visit81',['linked',0],'0',report),
    ('native-visit81',['retained',0],'0',report),
    ('native-visit81',['restored',1],'0',report),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit81',same)
    files(folder,read(folder/'layers81.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book81.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book81.json'),'changed book81 evidence')
