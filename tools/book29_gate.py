"""GIS exchange, map legend selection and projected overlays."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit29', 'web-visit29', 'data32']
IMAGES=[k+'29' for k in ['gml-save-as']]

def exchange(r):
    a,u=r['data32'],r['native-visit29']['data']
    months=[0]*12
    for f in features('Carjackings'):
        months[int(f['properties']['Date'].split('/')[0])-1]+=1
    check(a['months']==months and sum(months)==1412 and a['november']==months[10]==207,'legend')
    check(a['projections']==123 and u['format']=='GML' and u['epsg']==32616,'EPSG')
    areas=features('ChicagoCCA')
    check(u['rows']==len(areas)==77 and u['population']==areas[0]['properties']['TOT_POP']==21325
          and u['keys']==[str(areas[0]['id'])]==['35'],'Douglas')
    check(u['before']==['Chicago32 (current)','Carjackings'] and u['after']==u['before'][::-1],'layer order')
    for host in ['native','wasm']:
        check(len(a[host])==3 and [(v['epsg'],v['vertices'],v['rows']) for v in a[host]]==
              [(32616,207,207),(4326,52641,77),(3435,52641,77)] and
              all(0<=v['maxError']<1e-10 for v in a[host]),host+' readback')
    return dict(crs=[32616,4326,3435],files=6,vertices=52641,november=207,retained=u['keys'])

CASES=[
    ('1/2','2.2.1.1 2.2.1.2 2.2.1.3 2.2.1.4 2.3.1.1 2.5.4.2 2.5.4.3',exchange),
    ('1/3','3.2.1 3.2.2 3.2.2.1 3.2.3 3.6.1 3.6.1.2 3.6.2',exchange)
]
CHANGES=[
    ('data32',['months',10],206,exchange),
    ('data32',['wasm',2,'epsg'],4326,exchange),
    ('native-visit29',['data','keys',0],'1',exchange),
    ('native-visit29',['data','after',0],'Chicago32 (current)',exchange)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit29',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book29.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book29.json'),'changed book29 evidence')
