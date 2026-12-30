"""GeoDa Vol I §2.4.3. Compare Figure 2.23 and all 77 key joins against
the published source. The CSV is reversed, with two extended column names."""
import csv,sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit105','web-visit105','merge105']
IMAGES=['dbfnames105','mergekeys105']
FILES=['Chicago105.csv']
PROFILE=['GEOID','GEOG','2000_POP','2010_POP','TOT_POP']
CSV=['GEOID','GEOG','2000_POP','Population 2010','Population 2020','district']
COLUMNS=['area_num_1','community','shape_area','shape_len','districtno','district']
OUTPUT=['GEOID','GEOG','POP_2000','POP_2010','POP_2020']
SUGGESTED=['GEOID','GEOG','_2000_POP','Population','Populati_1']


def source(folder,m):
    path=folder/FILES[0]
    check(m['sha']==digest(path),'CSV fingerprint')
    with path.open(newline='',encoding='utf8') as f:
        data=list(csv.reader(f))
    check(data[0]==CSV and len(data)==78,'Chicago profiles CSV')
    records=features('ChicagoCCA')
    for item,row in zip(data[1:],reversed(records)):
        check([int(item[0]),item[1],*map(int,item[2:5]),item[5]]==
              [row['properties'][key] for key in PROFILE+['district']],'reversed source profiles')


def compare(m,u):
    book=read(ROOT/'tests/reference/merge-figure.json')
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['geometry']=='91fc12ca0fe5297a06432799c47adfb8c80b0cea6da9ddd56591fa0f1d10bd7f' and
          m['comparisons']>=924 and m['maxError']==0 and
          m['negative']==['length','case','digit','space','duplicate','missing'],'source and controls')
    check(m['left']==[76,1,1] and m['order']==9,'left join and record order')
    check(m['suggested']==SUGGESTED and m['aliases']==['geoda_id',*sorted(COLUMNS),*OUTPUT],'DBF header')
    names=u['names']
    check(names['keys']==['area_num_1','GEOID'] and names['included']==[*CSV[:-1],'district_1']
          and names['skipped']==names['restored']==CSV[:-1] and names['suggested']==SUGGESTED
          and names['fields']==OUTPUT and len(names['invalid'])==2 and '10 characters' in names['invalid'][0]
          and 'unique' in names['invalid'][1],'name conflict and edited DBF headers')
    check(u['selected']==u['retained']==['35'],'Douglas linked through preview and merge')
    records=features('ChicagoCCA')
    merged=[[row['properties'][key] for key in COLUMNS+PROFILE] for row in records]
    check(u['merged']==merged and len(merged)==77,'all original and imported values')
    observed=[[round(v,6) if j in (2,3) else v for j,v in enumerate(row[:9])] for row in u['merged'][:10]]
    check(m['figure']==observed==book['rows'] and book['fields']==COLUMNS+PROFILE[:3],'Fig 2.23 90 values')
    preview=u['preview']
    expected=sorted([[str(int(row[0])),str(int(row[6])),row[7],*map(lambda v:str(int(v)),row[8:])] for row in merged])
    check(preview['rows']==expected and preview['summary']=='77 matched · 0 unmatched · 0 unused import rows','key preview')
    totals=[sum(int(row[j]) for row in merged) for j in (8,9,10)]
    check(totals==[2895668,2695598,2708500],'population sums')
    return dict(source=book['source'],fields=OUTPUT,rows=len(merged),matches=77,printed=90,
                selected=u['retained'],totals=totals,partial=m['left'])


def report(r):
    return compare(r['merge105'],r['native-visit105'])


CASES=[('1/2','2.4 2.4.3',report)]
CHANGES=[
    ('merge105',['order'],35,report),
    ('merge105',['left',1],0,report),
    ('merge105',['figure',2,2],1,report),
    ('merge105',['aliases',7],'GEO',report),
    ('merge105',['negative',2],'missing',report),
    ('native-visit105',['names','keys',1],'GEO',report),
    ('native-visit105',['names','restored',4],'POP20',report),
    ('native-visit105',['names','invalid',1],'bad',report),
    ('native-visit105',['names','skipped',4],'district',report),
    ('native-visit105',['preview','rows',0,1],'35',report),
    ('native-visit105',['merged',76,10],0,report),
    ('native-visit105',['selected',0],'36',report),
    ('native-visit105',['retained',0],'36',report)
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit105',same)
    source(folder,read(folder/'merge105.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book105.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book105.json'),'changed book105 evidence')
