"""Chicago point-to-area assignment, mixed spatial summaries and controls."""
from functools import lru_cache
from math import isclose
from pathlib import Path
from statistics import median, pstdev
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit61','web-visit61','join61']
IMAGES=['pointjoin61','operations61','groupjoin61','repeatjoin61']
FILES=['Join61.gdan']
FIELDS=['MonthTotal','MonthAvg','MiddleDay','BeatSD','DayTotal']


def polygons(f):
    g=f['geometry']
    return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']


def locate(layer):
    # Independent winding-number test, with holes and disjoint parts.
    rings=polygons(layer)
    x,y=zip(*(point for polygon in rings for point in polygon[0]))
    left,right,bottom,top=min(x),max(x),min(y),max(y)
    def inside(pt):
        px,py=pt
        if not (left<=px<=right and bottom<=py<=top):
            return False
        def winding(ring):
            n=0
            for (x1,y1),(x2,y2) in zip(ring,ring[1:]):
                if y1<=py<y2 or y2<=py<y1:
                    cross=(x2-x1)*(py-y1)-(y2-y1)*(px-x1)
                    n+=(1 if y1<=py<y2 and cross>0 else -1 if y2<=py<y1 and cross<0 else 0)
            return n!=0
        return any(winding(p[0]) and not any(winding(h) for h in p[1:]) for p in rings)
    return inside


@lru_cache(maxsize=1)
def expected():
    areas=features('ChicagoCCA')
    points=features('Carjackings')
    tests=list(map(locate,areas))
    groups={str(f['id']):[] for f in areas}
    lookup=[]
    missed=[]
    attrs=[]
    for f in points:
        matches=[i for i,test in enumerate(tests) if test(f['geometry']['coordinates'])]
        check(len(matches)<=1,'reference geometry overlap')
        i=matches[0] if matches else -1
        key=str(areas[i]['id']) if matches else '-1'
        p=f['properties']
        month,day=map(int,p['Date'].split('/')[:2])
        values=dict(p,Month=month,Day=day,
                    NullableDay=None if key=='26' or p['ID']%13==0 else day)
        attrs.append(values)
        lookup.append([str(f['id']),i,int(key)])
        if matches:
            groups[key].append(values)
        else:
            missed.append(str(f['id']))
    results=[]
    for key,rows in groups.items():
        n=len(rows)
        months=sum(p['Month'] for p in rows)
        days=[p['NullableDay'] for p in rows if p['NullableDay'] is not None]
        results.append([key,n,months,months/n if n else 0,median([p['Day'] for p in rows]) if n else 0,
                        pstdev([p['Beat'] for p in rows]) if n else 0,sum(days) if days or not n else None])
    return areas,points,attrs,lookup,sorted(missed),results


def project(path):
    data=read(path)
    check(data['format']=='GeoDa Next' and data['active']==2 and
          [l['name'] for l in data['layers']]==['ChicagoCCA','ChicagoOverlap test','Carjackings'] and
          [l['visible'] for l in data['layers']]==[True,False,True],'exercise project')
    areas,points,attrs,*_=expected()
    extra=next(f for f in areas if str(f['id'])=='26')
    replica={**extra,'id':'1026','properties':dict(extra['properties'],area_num_1=1026)}
    for i,(l,rows) in enumerate(zip(data['layers'],[areas,areas+[replica],points])):
        ds=l['dataset']
        check(not l['selected'] and ds['keys']==[str(f['id']) for f in rows] and
              len(ds['rows'])==len(ds['geometries'])==len(rows),'source IDs')
        for j,(f,g,r) in enumerate(zip(rows,ds['geometries'],ds['rows'])):
            props=attrs[j] if i==2 else f['properties']
            geometry={'Point':f['geometry']['coordinates']} if i==2 else {'Polygons':polygons(f)}
            check(dict(zip(ds['columns'],r))==props and geometry==g,'source values '+l['name'])


def compare(m,u):
    check(m['passed'] and u['passed'] and m['comparisons']>=38000 and 0<=m['maxError']<1e-10,'engine comparison')
    for key,name in [('area','ChicagoCCA'),('point','Carjackings')]:
        check(m[key]==digest(ROOT/('assets/demo/'+name+'.geojson')),'fixture '+name)
    areas,points,_,lookup,missed,values=expected()
    check(len(areas)==77 and len(points)==1412 and missed==m['unmatched']==u['unmatched'] and len(missed)==3,
          'unmatched points')
    check(m['order']==u['order']==lookup[:100] and u['record']==u['assignment']==dict(unmatched=3),
          'polygon record index and ID field')
    check(m['fields']==['SC']+FIELDS and u['fields']==FIELDS and
          m['metrics']==[dict(column=c,aggregate=a,field=f) for c,a,f in zip(
            ['Month','Month','Day','Beat','NullableDay'],['sum','avg','median','stddev','sum'],FIELDS)],
          'operation names')
    for rows in [m['values'],u['values']]:
        check(len(rows)==77,'area result count')
        for row,baseline in zip(rows,values):
            check(len(row)==7 and row[0]==baseline[0] and
                  all((x is None if y is None else type(x) in (float,int) and
                       isclose(x,y,rel_tol=1e-11,abs_tol=1e-12)) for x,y in zip(row[1:],baseline[1:])),
                  'area '+baseline[0])
    empty=sorted(r[0] for r in values if r[1]==0)
    missing=sorted(r[0] for r in values if r[-1] is None)
    check(u['empty']==empty==['18','47'] and m['missing']==u['missing']==u['after']==missing==['26'],
          'empty areas versus all-missing measurements')
    used=sum(r[1] for r in values)
    repeated=next(r[1] for r in values if r[0]=='26')
    check(used==1409 and repeated==74,'geometric membership')
    for step,n in [('coverage',0),('overlap',repeated)]:
        summary=dict(used=used,pairs=used+n,repeated=n,unused=len(missed))
        check(m[step]==dict(summary,unmatched=empty),'numeric '+step)
        for key in (['count','summary'] if step=='coverage' else ['overlap']):
            check(u[key]==dict(summary,unmatched=len(empty)),'display '+key)
    check(u['duplicate']==['1026'],'duplicate layer selection')
    check(set(m['errors'])=={'overlap','conflicting ID','ambiguous order','nonunique ID','wrong direction',
          'empty','over limit','duplicate operation','duplicate name','existing name','reserved name',
          'empty name','text column','invalid function'},'rejection cases')
    return dict(joined=used,unmatched=missed,areas=len(values),fields=m['fields'],empty=empty,missing=missing,
                repeated=repeated,controlPairs=used+repeated,rejected=len(m['errors']))


def report(r):
    return compare(r['join61'],r['native-visit61'])


CASES=[('1/3','3.7 3.7.1 3.7.2',report)]
CHANGES=[
    ('join61',['errors',0],'absent',report),
    ('join61',['metrics',1,'aggregate'],'sum',report),
    ('join61',['coverage','pairs'],1412,report),
    ('join61',['order',0,1],66,report),
    ('native-visit61',['unmatched',0],'0',report),
    ('native-visit61',['values',0,5],0,report),
    ('native-visit61',['values',0,6],None,report),
    ('native-visit61',['after',0],'18',report),
    ('native-visit61',['empty',0],'26',report),
    ('native-visit61',['overlap','repeated'],0,report),
    ('native-visit61',['duplicate',0],'26',report),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit61',same)
    path=folder/FILES[0]
    project(path)
    result['evidence'][FILES[0]]=digest(path)
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book61.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book61.json'),'changed book61 evidence')
