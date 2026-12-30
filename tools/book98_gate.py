"""I §4.6.3. Real original XML, edited titles, labels and color schemes."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit98', 'web-visit98']
IMAGES=[k+'98' for k in ['original', 'exported']]

import xml.etree.ElementTree as ET


def compare(r):
    ref=read(ROOT/'tests/reference/legacy-classifications.json')
    check(ref['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and
          ref['colors']==read(ROOT/'apps/shared/geoda-palettes.json'),'Ceará and 27 C++ palettes')
    u=r['native-visit98']
    xml=ET.fromstring(u['saved']['xml'])
    layer=xml.find('layers/layer')
    check(layer.findtext('datasource/type')=='GeoJSON' and layer.findtext('datasource/path')=='Ceara.geojson'
          and layer.findtext('layername')=='Ceara','GeoDa layer and relative path')
    spec=layer.find('custom_classifications/classification_definition')
    check(spec.findtext('type')=='custom' and spec.findtext('num_cats')=='5'
          and spec.findtext('assoc_db_fld_name')=='infra' and spec.findtext('automatic_labels')=='false'
          and spec.findtext('color_scheme')=='custom','original category fields')
    check([float(x.text) for x in spec.findall('breaks/break')]==[.4,.6,.8,.9],'absolute IBEU breaks')
    labels=['Very low','Low','Moderate','High','Very high']
    colors=ref['colors']['sequential']['5']
    check([x.text for x in spec.findall('names/name')]==labels and
          ['#%02x%02x%02x'%tuple(int(c.findtext(ch)) for ch in ('red','green','blue'))
           for c in spec.findall('colors/color')]==colors,'exported labels and RGB')
    check(u['read']['rejected']==9 and u['copy']['profiles']==['','IBEU & Services','IBEU & Services 2']
          and spec.findtext('title')=='IBEU & Services','no stale or overwritten definition')
    for name,field,group,expected in [('read','sanitation',4,[0,75,95,12,2]),
                                       ('saved','infra',0,[16,139,28,1,0]),('copy','infra',3,[16,139,28,1,0])]:
        item=u[name]
        check(item['field']==field and item['colors']==colors and item['labels']==labels and
              item['title']=='IBEU & Services'+(' 2' if name=='copy' else ''),'GeoDa preview')
        bins=[[] for _ in range(5)]
        for f in features('Ceara'):
            x=f['properties'][field]
            k=(x>=.4)+(x>=.6)+(x>.8)+(x>.9)
            bins[k].append(str(f['id']))
        check(item['counts']==expected==list(map(len,bins)) and item['keys']==sorted(bins[group]),'linked bars')
    return dict(palettes=27,rejected=9,labels=5,linked=[2,16,1],fields=['sanitation','infra'],
                scope='One user-defined classification with a relative GeoJSON reference. Data files stay separate.')


CASES=[('1/4','4.6 4.6.1.3 4.6.2 4.6.3',compare)]
CHANGES=[
    ('native-visit98',['copy','keys',0],'bad',compare),
    ('native-visit98',['copy','profiles',2],'IBEU & Services',compare),
    ('native-visit98',['saved','labels',0],'bad',compare),
    ('native-visit98',['read','rejected'],0,compare),
    ('native-visit98',['read','colors',2],'#010201',compare),
    ('native-visit98',['saved','counts',0],19,compare),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit98',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book98.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book98.json'),'changed book98 evidence')
