"""Selected linked textbook workflows. Shared numerical checks plus two UI captures."""
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book17_gate import close
from book18_gate import run_gate
from book_replay import recorded_ui
from prepare import ROOT,digest

NAMES=['association18','themes18','statmaps19','native-visit19','web-visit19','hierarchy18','partition18']
IMAGES=['category19','cartogram19','movie19','colocation19']

def layers(r):
    a=r['association18']
    check(a['count']==1409 and len(a['gestures'])==4 and a['red']>0 and a['cleared']==0 and
          [g['phase'] for g in a['gestures']]==['pointermove','pointerup']*2 and
          [g['view'] for g in a['gestures']]==[0,0,1,1] and
          all(g['selected']>=g['related']>0 for g in a['gestures']),'brush and WebGPU overlay')
    sample=features('Carjackings')
    points=sorted(str(f['id']) for f in sample[:3])
    areas=sorted(str(f['properties']['Commu_Area']) for f in sample[:3])
    check(a['points']==points and a['areas']==areas==['26','31','68'],'selected communities')
    linked=sorted(str(f['id']) for f in sample if str(f['properties']['Commu_Area']) in areas)
    check(a['related']==linked and len(linked)==117 and a['summary']['pairs']==1412,'reverse association by key')
    return dict(related=117,areas=areas,gestures=4)

def themes(r):
    t=r['themes18']
    v=r['native-visit19']
    check(t['projectByteIdentical'] and t['rows']==t['savedCodes']==184 and
          t['sha256']==digest(ROOT/'assets/demo/Ceara.geojson'),'Ceará project and core')
    for method,kind,expected in [('geoquantile','quantile',[37,36,38,37,36]),
        ('geoequal','equal',[8,21,75,73,7]),('geojenks','natural',[9,36,66,67,6])]:
        check(v['themes'][method]['counts']==t['housing'][kind]['counts']==expected and
              v['themes'][method]['breaks']==t['housing'][kind]['breaks'], 'housing '+method)
    check(v['custom']=={'sanitation':[0,75,95,12,2],'infra':[16,139,28,1,0]} and
          v['first']==sorted(t['custom']['infra']['selected']) and v['last']==['2306801'] and
          v['field']=='CATEGORIES' and v['legend']['breaks']==[.4,.6,.8,.9], 'reused custom classes')
    rows=features('Ceara')
    check(v['categories']==[[str(f['id']),1+sum(f['properties']['infra']>=x for x in [.4,.6,.8,.9])]
          for f in rows[:100]],'saved codes')
    return v['custom']

def statistical(r, *, legacy=False):
    v=r['native-visit19']
    t=r['themes18']
    s=r['statmaps19']
    check(s['nativeWasm'] and s['rows']==184 and s['sha256']==t['sha256'] and s['negative']==5,'statistical maps')
    for method,expected in [('percentile',[2,16,74,74,16,2]),('stddev',[8,18,61,78,15,4]),
                            ('box15',[6,40,46,48,43,1]),('box30',[0,46,46,48,44,0])]:
        check(v['themes'][method]['counts']==expected and
              v['themes'][method]['breaks']==t['extreme'][method]['breaks'],method+' legend')
    rows=features('Ceara')
    names=[str(f['id']) for f in rows]
    props=[f['properties'] for f in rows]
    c=[p['zika_d'] if p['zika_d']==p['mic_d'] else -1 for p in props]
    both=[k for k,code in zip(names,c) if code==1]
    check(v['codes']==[[k,code] for k,code in zip(names[:100],c)] and
          v['colocation']['counts']==s['match']['counts']==[115,17,52] and len(both)==17 and
          v['colocation']['keys']==sorted(both) and s['match']['ids']==both,'binary agreement')
    for i in [1,100,200]:
        item=s['cartogram'][str(i)]
        check(item['edges']==513 and item['hostDelta']<1e-4 and item['positionError']<1e-4 and
              item['radiusError']<1e-6, 'original cartogram '+str(i))
    check(v['cartogram']['moved']>=170 and v['cartogram']['keys']==v['box']==
          sorted(t['extreme']['box15']['linked'][0]),'cartogram improvement and linking')
    left=[k for k,p in zip(names,props) if p['sanitation']<.536001]
    fields=['sanitation','infra'] if legacy else ['sanitation']
    check(len(left)==21 and v['movie']['keys']==sorted(left) and s['movie']['ids']==left and
          s['movie']['solo']==['2301208'] and v['movie']['fields']==fields
          and v['movie']['summary'].endswith('0.536'),'movie cutoff')
    return dict(cartogram=184,both=len(both),cutoff=.536,selected=len(left))

def hierarchy(r):
    c=r['hierarchy18']
    check(c['nativeWasmIdentical'] and c['sha256']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
         c['rows']==77 and c['mergeChecks']==532 and c['legacyTrees']==7 and c['cuts']==133 and
         c['saved']=='CLward' and len(c['selectedSlots'])==10 and len(c['textbookDiscrepancies'])==2
         and close(c['cases']['ward-euclidean']['ratio'],.6440887130764761),'hierarchy')
    return dict(trees=7,merges=532,cuts=133)

def partition(r):
    c=r['partition18']
    check(c['nativeWasmIdentical'] and c['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          c['rows']==791 and c['selected']==154 and c['saved']=='CLkm' and len(c['fields'])==16 and
          c['pca']['kaiser']==4 and close(c['pca']['cumulative'],.7735051560234282),'SDOH PCA')
    cases=c['cases']
    for k in ['default','bound','alt','k15']:
        check(cases[k]['cppEqualLabels'] and sum(cases[k]['sizes'])==791,k+' C++ labels')
    # The original fixture rounded the rejection threshold to an integer.
    floor = 271050 if r.recorded(19, 'partition18') else 271050.1
    check(close(cases['default']['within'],995.2264760680421,1e-6) and
          cases['default']['sizes']==[154,125,116,114,89,89,60,44] and
          min(cases['bound']['boundSums'])>=200000 and c['populationFloorRejected']==floor and
          [i['k'] for i in c['elbow']]==list(range(1,21)), 'partition constraints')
    return dict(tracts=791,partitions=4,components=4)

CASES=[
  ('1/3','3.6.1.1 3.6.3 3.8.1 3.8.2',layers),
  ('1/4','4.2.4 4.4.1 4.4.2 4.4.3 4.5.4 4.6.1 4.6.1.2 4.6.2 4.6.3',themes),
  ('1/5','5.2.1 5.2.2 5.2.3 5.3.2.1 5.3.2.2 5.4.2 5.5',statistical),
  ('2/5','5.3.2 5.4.1 5.4.2 5.4.3 5.4.4 5.4.5',hierarchy),
  ('2/6','6.3.1 6.3.2 6.3.3 6.3.4.1 6.3.4.2 6.3.4.4',partition),
]
CHANGES=[
  ('association18',['areas',0],'27',layers),
  ('native-visit19',['categories',0,1],8,themes),
  ('statmaps19',['movie','solo',0],'0',statistical),
  ('hierarchy18',['mergeChecks'],531,hierarchy),
  ('partition18',['cases','bound','boundSums',0],199999,partition),
]

def verify(folder, *, replay=False):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit19',
                    legacy_case=statistical if replay and recorded_ui(folder,19) else None)

if __name__=='__main__':
    from multi_gate import read
    from sustained import save
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book19.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book19.json'),'changed book19 evidence')
