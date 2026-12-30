"""I §4.6.3. Two saved profiles, one layer, explicit field associations."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit118', 'web-visit118']
IMAGES=[k+'118' for k in ['profiles', 'restore']]

import xml.etree.ElementTree as ET

def verify_profiles(r):
    ref=read(ROOT/'tests/reference/legacy-classifications.json')
    data=features('Ceara')
    ui=r['native-visit118']
    check(ui['saved']['blocked'] and 'local GeoJSON layer' in ui['saved']['rejected'],'missing entries / unsafe path')
    doc=ET.fromstring(ui['saved']['xml'])
    layer=doc.find('layers/layer')
    specs=layer.findall('custom_classifications/classification_definition')
    check(len(specs)==2 and layer.findtext('datasource/path')=='Ceara.geojson' and
          layer.findtext('layername')=='Ceara' and layer.findtext('datasource/type')=='GeoJSON','one layer / two definitions')
    for i,(spec,name) in enumerate(zip(specs,['sanitation','infra'])):
        title='IBEU & Services'+(' 2' if i else '')
        check(spec.findtext('title')==title and spec.findtext('assoc_db_fld_name')==name and
              ui['items'][i]==title+' · '+name and spec.findtext('color_scheme')=='custom','restored choices')
        check([float(v.text) for v in spec.findall('breaks/break')]==[.4,.6,.8,.9] and
              [v.text for v in spec.findall('names/name')]==['Very low','Low','Moderate','High','Very high'] and
              ['#%02x%02x%02x'%tuple(int(c.findtext(k)) for k in ['red','green','blue'])
               for c in spec.findall('colors/color')]==ref['colors']['sequential']['5'],'C++ categories')
    check(ui['first']==sorted(str(row['id']) for row in data if .8<row['properties']['infra']<=.9) and
          ui['copy']['counts']==[16,139,28,1,0] and ui['copy']['profiles']==['','IBEU & Services','IBEU & Services 2'],
          'second classification')
    check(ui['last']==dict(method='custom:IBEU & Services 2',field='infra',index=0,selected=16,
          counts=[16,139,28,1,0],breaks=[.4,.6,.8,.9],
          keys=sorted(str(row['id']) for row in data if row['properties']['infra']<.4)),'reopen the second profile')
    return dict(profiles=2,classes=10,selected=[1,16])

CASES=[('1/4','4.6.2 4.6.3',verify_profiles)]
CHANGES=[('native-visit118',path,bad,verify_profiles) for path,bad in [
    (['saved','blocked'],False),(['items',1],'bad'),(['saved','xml'],'<project><layers><layer/></layers></project>'),
    (['first',0],'bad'),(['copy','counts',0],17),(['last','keys',0],'bad'),(['last','method'],'custom:IBEU & Services')
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit118',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book118.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book118.json'),'changed book118 evidence')
