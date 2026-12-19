"""Offline tests for Web source loading. No live service or proxy is used."""
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES = ['native-visit53','web-visit53','source53']
IMAGES = ['point53','wfs53','source53']


def compare(m,u):
    check(m['passed'] and u['passed'] and m['transport']==u['transport']=='offline fixture','scope')
    check(m['unsafeRequests']==0 and m['blocked']>=26 and m['badResponses']>=13 and
          u['rejected']=='blocked','invalid sources or responses')
    check(m['fetchPolicy']==dict(mode='cors',credentials='omit',redirect='error',cache='no-store',
                                 referrerPolicy='no-referrer',targetAddressSpace='public'),'request policy')
    check(m['catalog']==dict(service='WFS',version='2.0.0',request='GetCapabilities'),'catalog')
    for version,param in [('1.0.0','typeName'),('1.1.0','typeName'),('2.0.0','typeNames')]:
        expected = dict(service='WFS',version=version,request='GetFeature',
                        outputFormat='application/json',srsName='EPSG:4326')
        expected[param] = 'geo:cca'
        check(m['versions'][version]==expected,'GetFeature '+version)
    check(m['checks']==[['Prim49','/prim.geojson',{}],['ChicagoCCA','/wfs',expected]],'source routing')
    for sample,kind,column,n in [('Prim49','point','X',9),('ChicagoCCA','wfs','TOT_POP',77)]:
        item = m['samples'][sample]
        raw = features(sample)
        types = list(dict.fromkeys(f['geometry']['type'] for f in raw))
        check(item['sha256']==digest(ROOT/('assets/demo/'+sample+'.geojson')) and
              item['ids']==[str(f['id']) for f in raw] and item['geometry']==types and
              item['rows']==len(raw)==u[kind]['count']==n,sample)
        check(u[kind]['keys']==item['ids'][:1] and u[kind]['value']==raw[0]['properties'][column],
              'table selection '+sample)
    check(u['point']['workers']==1 and u['wfs']['workers']==2 and not u['point']['layers']
          and u['wfs']['layers']==['geo:points','geo:cca'],'WFS layer picker')
    return dict(transport=m['transport'],versions=sorted(m['versions']),rejected=m['blocked'],
                responseErrors=m['badResponses'],points=u['point'],features=u['wfs'])


def sources(r):
    return compare(r['source53'],r['native-visit53'])


CASES = [('1/2','2.2.3',sources)]
CHANGES = [
    ('source53',['fetchPolicy','credentials'],'include',sources),
    ('source53',['unsafeRequests'],1,sources),
    ('source53',['samples','ChicagoCCA','ids',1],'35',sources),
    ('source53',['versions','1.1.0','typeName'],'geo:points',sources),
    ('native-visit53',['wfs','value'],21324,sources),
    ('native-visit53',['point','keys',0],'2',sources),
    ('native-visit53',['transport'],'live server',sources),
    ('native-visit53',['wfs','workers'],1,sources),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit53',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book53.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book53.json'),'changed book53 evidence')
