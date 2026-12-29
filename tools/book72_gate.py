"""Vol I §13. Inference and the difference between updating weights
and fitting static regimes to saved standardized values and spatial lags.
"""
from math import cos, isclose, radians, sin
from pathlib import Path
from statistics import mean,stdev
import sys

from benchmark import check
from textbook_math import ordered_sum
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit72','web-visit72','moran23']
IMAGES=[s+'72' for s in ['compare-I','boundary-I','lag-chow']]


def near(x,y):
    return isclose(x,y,rel_tol=1e-11,abs_tol=2e-13)


def weights(rows):
    vertices={}
    centers=[]
    for i,f in enumerate(rows):
        g=f['geometry']
        polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
        x=y=a=0.
        for poly in polys:
            for ring in poly:
                for (u,v),(r,s) in zip(ring,ring[1:]):
                    vertices.setdefault((u,v),set()).add(i)
                    cross=u*s-v*r
                    a+=cross
                    x+=(u+r)*cross
                    y+=(v+s)*cross
        centers.append((x/(3*a),y/(3*a)))
    queen=[set() for _ in rows]
    for sharing in vertices.values():
        for i in sharing:
            queen[i].update(sharing-{i})
    knn=[]
    for i,(lon,lat) in enumerate(centers):
        def d(j):
            x,y=centers[j]
            return sin(radians(y-lat)/2)**2+cos(radians(lat))*cos(radians(y))*sin(radians(x-lon)/2)**2
        knn.append(set(sorted(set(range(77))-{i},key=d)[:8]))
    # A count- and slope-matched window. Figures 13.14–15 omit the source IDs.
    selected={i for i,(x,y) in enumerate(centers) if x>=-87.73 and 41.7063<=y<=41.80}
    return queen,knn,selected


def lag(values,w):
    center,scale=mean(values),stdev(values)
    z=[(x-center)/scale for x in values]
    return z,[mean(z[j] for j in row) for row in w]


def regression(x,y,rows):
    a,b=mean(x[i] for i in rows),mean(y[i] for i in rows)
    slope=ordered_sum((x[i]-a)*(y[i]-b) for i in rows)/ordered_sum((x[i]-a)**2 for i in rows)
    return slope,ordered_sum((y[i]-b-slope*(x[i]-a))**2 for i in rows)


def global_moran(r):
    ui=r['native-visit72']
    legacy=read(ROOT/'tests/reference/moran23-legacy.json')
    data=features('ChicagoCCA')
    q,knn,region=weights(data)
    all_ids=set(range(77))
    props=[f['properties'] for f in data]
    native=r['moran23']
    ref=legacy['cases']['queen']
    check(legacy['fixture']==native['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          native['legacyChecks']>=1514 and native['hostChecks']>=7800 and native['maxDelta']<1e-12,
          'Chicago, GeoDa C++ and native/WebAssembly')
    check(len(data)==77 and sum(map(len,q))==394 and ui['resolution']=='resolution' and len(ui['results'])==4,
          'inference precision or Queen topology')
    labels=[('INCPERCAP','Chicago_2020_q',q,'queen'),('INCPERCAP','Chicago_k8',knn,'knn'),
            ('pop_change','Chicago_2020_q',q,'growth'),('AG','Chicago_2020_q',q,None)]
    for result,(field,name,w,case) in zip(ui['results'],labels):
        values=[(p['TOT_POP']/p['2010_POP']-1)*100 if field=='pop_change' else p[field] for p in props]
        x,y=lag(values,w)
        i=regression(x,y,all_ids)[0]
        z=(i-result['mean'])/result['sd']
        check(near(result['i'],i) and near(result['z'],z) and result['permutations']==999 and
              result['seed']==123456789 and result['row']==[field,name,'77',format(i,'.6g'),format(z,'.6g'),
                format(result['p'],'.6g'),'999','123456789'],'Moran comparison '+field)
        if case:
            check(same({k:result[k] for k in native['book'][case]},native['book'][case]) and
                  result['p']==.001 and i> -1/76 and result['status']=='positive','positive spatial autocorrelation')
        else:
            check(i < -1/76 and result['p']==.243 and result['status']=='inconclusive','non-significant sign')
    income,neighbors,change,_=ui['results']
    check(income['i']>neighbors['i']>change['i'] and neighbors['z']>income['z']>change['z'] and
          near(income['i'],ref['i']) and near(income['z'],(ref['i']-ref['mean'])/ref['sd']),
          'I vs standardized evidence')
    outside=all_ids-region
    ids=[str(f['id']) for f in data]
    check(ids==ref['keys'] and len(region)==22 and
          ui['keys']==sorted(ids[i] for i in region)==sorted(native['book']['geography']['keys']),
          '22 community area window')
    x,y=lag([p['INCPERCAP'] for p in props],q)
    check(ui['fields']==['MORAN_STD','MORAN_LAG'] and len(ui['table'])==77,'save variable names')
    for i,(key,highlight,value,lagged) in enumerate(ui['table']):
        check(key==ids[i] and highlight==(i in region) and near(value,x[i]) and near(lagged,y[i]) and
              near(value,ref['z'][i]) and near(lagged,ref['lag'][i]),'saved row '+key)
    links=sum(len(q[i]-group) for group in (region,outside) for i in group)
    boundary=[sum(bool(q[i]-group) for i in group) for group in (region,outside)]
    check(links==58 and boundary==[14,15] and same(ui['preview'],ui['dynamic']),'boundary and live fit')
    full,sse=regression(x,y,all_ids)
    slopes=[full]
    residual=0
    for key,dynamic in [('dynamic',True),('frozen',False)]:
        row=ui[key]
        label='Moran’s I' if dynamic else 'Slope'
        check(row['dynamic']==dynamic and row['labels']==[label,'Moran’s I',label] and
              row['boundary']==boundary and row['cross']==links,'regimes and links')
        for side,group in [('selected',region),('other',outside)]:
            if dynamic:
                lags={i:mean(x[j] for j in q[i]&group) for i in group}
                slope,_=regression(x,lags,group)
            else:
                slope,loss=regression(x,y,group)
                slopes.append(slope)
                residual+=loss
            check(near(slope,row[side]),key+' '+side)
    # For F(2,ν) the survival probability has this closed form.
    f=(sse-residual)*73/(2*residual)
    p=(1+2*f/73)**(-73/2)
    chart=ui['scatter']
    check(chart['keys']==ui['keys'] and chart['marked']==22 and chart['chow']['df']==73 and
          chart['visible']==f'Chow test · F(2, 73) = {f:.4f} · p = {p:.4f}' and
          len(chart['slopes'])==3 and all(near(v,u) for v,u in zip(slopes,chart['slopes'])) and
          near(f,chart['chow']['f']) and near(p,chart['chow']['p']),'ordinary scatter on static lag and Chow')
    return dict(cpp=legacy['revision'],saved=154,selected=len(region),boundary=boundary,links=links,
                interpretation=[item['status'] for item in ui['results']],slopes=slopes,chow=[f,p])


CASES=[('1/13','13.5 13.5.2 13.5.2.2 13.5.3 13.5.3.1 13.6 13.6.1 13.6.2 13.6.2.1 13.6.2.2 13.6.3 13.6.3.1',global_moran)]
CHANGES=[('native-visit72',path,bad,global_moran) for path,bad in [
    (['resolution'],'positive'),(['results',1,'z'],8.82),(['results',1,'row',1],'Queen'),
    (['results',2,'i'],0),(['results',3,'status'],'negative'),(['keys',0],'18'),
    (['table',76,2],0),(['table',19,3],0),(['fields',1],'lag'),(['dynamic','other'],.59),
    (['preview','selected'],.2),(['frozen','labels',0],'Moran’s I'),(['frozen','boundary',1],0),
    (['frozen','cross'],29),(['scatter','chow','p'],.01),(['scatter','slopes',1],.006),
    (['scatter','keys',2],'x'),
]]


FILES=['Chicago72.gdan']
def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit72',same)
    path=folder/FILES[0]
    project=read(path)
    layer=project['layers'][0]
    rows=features('ChicagoCCA')
    data=layer['dataset']
    check(len(project['layers'])==1 and not layer['selected'] and len(data['rows'])==77,'starting project')
    for i,f in enumerate(rows):
        p=f['properties']
        for field in ['INCPERCAP','AG','pop_change']:
            expected=(p['TOT_POP']/p['2010_POP']-1)*100 if field=='pop_change' else p[field]
            check(near(data['rows'][i][data['columns'].index(field)],expected),'source field '+field)
    q,knn,_=weights(rows)
    entries=layer['weights22']['entries']
    check(len(entries)==2,'weight count')
    for entry,graph,name in zip(entries,[q,knn],['Chicago_2020_q','Chicago_k8']):
        check(entry['name']==name and [set(a) for a in entry['matrix']['neighbors']]==graph,name)
    result['evidence'][FILES[0]]=digest(path)
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book72.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book72.json'),'changed book72 evidence')
