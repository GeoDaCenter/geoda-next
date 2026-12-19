import sys
from pathlib import Path
from benchmark import check
from xml.etree import ElementTree as ET
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from sustained import save

NAMES=['native-visit137','web-visit137']
IMAGES=['timePlayer137','weights22137']

def restore(r):
    a=r[NAMES[0]]
    check(a['project']==dict(periods='Time groups · 1 · 2000 → 2020',rejected=3),'legacy preview')
    check(a['timePlayer']=='2020' and a['weights22']==['Chain','Flow'],'time and weights')
    layer=ET.fromstring(a['exported']).find('layers/layer')
    check(layer.findtext('datasource/path')=='Panel.geojson' and
          [e.text for e in layer.findall('variable_order/time_ids/id')]==['2000','2020'] and
          layer.findtext('variable_order/group/name')=='Rate' and
          [e.text for e in layer.findall('variable_order/group/var')]==['a','b'],'time XML')
    return dict(periods=2,weights=2,rejected=3)

CASES=[('1/9','9.2.1.1 9.3',restore),('1/1','1.2.4',restore)]
CHANGES=[(NAMES[0],['weights22',0],'wrong',restore),(NAMES[0],['timePlayer'],'2000',restore),
         (NAMES[0],['project','rejected'],0,restore),
         (NAMES[0],['exported'],'<project><layers><layer/></layers></project>',restore)]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit137',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book137.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book137.json'),'changed book137 evidence')
