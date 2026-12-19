"""Chicago incident assignments and unresolved community keys, Vol I."""
from datetime import datetime
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

FILES=['Table57.gdan']
NAMES=['native-visit57','web-visit57','table57']
IMAGES=['assign57','areas57','coverage57']


def source(m,u):
    check(m['passed'] and u['passed'] and m['comparisons']>=46000 and m['maxError']==0,'native/WebAssembly')
    for name,field in [('ChicagoCCA','area'),('Carjackings','point')]:
        check(m[field]==digest(ROOT/('assets/demo/'+name+'.geojson')),'source '+name)
    return [r['properties'] for r in features('Carjackings')]


def table(m,u):
    rows=source(m,u)
    times=[datetime.strptime(r['Date'],'%m/%d/%Y %I:%M:%S %p') for r in rows]
    check(len(rows)==m['dates']==m['rows']==1412 and
          m['first']==u['date']==u['recall']==times[0].isoformat(' ') and
          m['pattern']=='%m/%e/%Y %I:%M:%S %p','calendar conversion')
    ids=sorted(str(r['ID']) for r,d in zip(rows,times) if d.month==11)
    check(u['updated']==u['afterUndo']==u['november']==m['november']==ids and
          m['updated']==len(ids)==207 and m['retained']==len(rows)-len(ids) and
          m['restored'] and m['missing']==len(range(0,len(rows),13)) and
          u['confirm']=='Update 207 records in Flag','selection or assignment')
    for mode in ['applied','restored']:
        expected=[]
        for i,row in enumerate(rows[:100]):
            selected=times[i].month==11
            flag='Missing' if i%13==0 else '-1'
            expected.append([str(row['ID']),selected,'1' if mode=='applied' and selected else flag])
        check(same(u[mode],expected),mode+' table values or flags')
    check(set(m['invalid'])=={'weight key','unknown association','no matches','all matched',
          'bad date','stale selection','association key','row identifier','text column',
          'unconfirmed','no writes','unchecked value','fractional integer','wrong undo target',
          'repeat undo','empty transfer'},'negative edit paths')
    return dict(converted=len(rows),november=len(ids),retained=m['retained'],restored=True,
                rejected=len(m['invalid']),comparisons=m['comparisons'])


def maps(m,u):
    rows=source(m,u)
    areas={int(r['properties']['area_num_1']) for r in features('ChicagoCCA')}
    all_keys={r['Commu_Area'] for r in rows}
    subset={r['Commu_Area'] for r in rows if r['Date'].startswith('11/')}
    orphan=sorted(map(str,areas-all_keys))
    check(len(areas)==77 and len(all_keys)==75 and all_keys<=areas and
          m['linked']==u['linked']==sorted(map(str,subset)) and len(subset)==55 and
          u['summary']=='1,412 matching pairs · 55 related records','linked selection')
    check(m['unmatched']==u['unmatched']==u['areas']==orphan==['18','47'] and
          same(u['before'],dict(unmatched=2,selected=0,disabled=False)) and
          same(u['after'],dict(unmatched=2,selected=2,disabled=True)),'unmatched keys or transfer button')
    return dict(matched=len(all_keys),related=len(subset),unmatched=orphan)


def assignments(r):
    return table(r['table57'],r['native-visit57'])


def coverage(r):
    return maps(r['table57'],r['native-visit57'])


CASES=[('1/2','2.4.1 2.4.1.2 2.5.1 2.5.1.1 2.5.2 2.5.4 2.5.4.3',assignments),
       ('1/3','3.8 3.8.2',coverage)]
CHANGES=[
    ('table57',['invalid',0],'duplicate',assignments),
    ('table57',['maxError'],0.01,assignments),
    ('native-visit57',['recall'],'2020-12-11 11:45:00',assignments),
    ('native-visit57',['afterUndo',0],'missing',assignments),
    ('native-visit57',['applied',0,2],'0',assignments),
    ('native-visit57',['applied',85,2],'-1',assignments),
    ('native-visit57',['restored',85,2],'1',assignments),
    ('table57',['linked',0],'99',coverage),
    ('native-visit57',['unmatched',1],'48',coverage),
    ('native-visit57',['before','selected'],1,coverage),
    ('native-visit57',['after','disabled'],False,coverage),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit57',same)
    path=folder/FILES[0]
    project=read(path)
    check(project['format']=='GeoDa Next' and project['active']==1 and
          project['associations']==[dict(layers=[1,0],fields=['Commu_Area','area_num_1'],
                                         lines=True,color='#ff0000')],'practice project')
    check([layer['name'] for layer in project['layers']]==['ChicagoCCA','Carjackings'],'layers')
    for layer in project['layers']:
        rows=features(layer['name'])
        data=layer['dataset']
        check(data['keys']==[str(r['id']) for r in rows],'practice project IDs')
    result['evidence'][FILES[0]]=digest(path)
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book57.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book57.json'),'changed book57 evidence')
