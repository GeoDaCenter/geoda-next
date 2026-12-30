"""I §3.3, Fig. 3.6. Compare 40 printed coordinates at six places and
the entire Chicago sample against an independent pyproj + GEOS calculation.
"""
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT
from sustained import save

NAMES=['native-visit93','web-visit93','centers93']
IMAGES=['meansave93','centroidsave93','thiessensave93','dupids93']
REF=ROOT/'tests/reference'


def close(actual,expected):
    return len(actual)==len(expected) and all(abs(a-b)<.000001 for a,b in zip(actual,expected))


def compare(m,u):
    book=read(REF/'shape-centers-figure.json')
    ref=read(REF/'shape-centers.json')
    rows=ref['centerRows']
    check(ref['crs']==3435 and len(rows)==len(m['coordinates'])==77 and len(book['rows'])==10,'geometry reference')
    check(m['comparisons']>=352810 and m['negative']==['empty name','path','stale key','truncated','too many fields',
          'page 77,1','page 0,0','page 0,1025','page 0,283'],'geometry export validation')
    check(len(m['cells'])==len(ref['cellAreaFt2'])==77 and all(
        y>0 and abs(x/y-1)<1e-8 for x,y in zip(m['cells'],ref['cellAreaFt2'])),'Thiessen areas')
    first=features('ChicagoCCA')
    for i,(id,name,*xy) in enumerate(rows):
        check(int(first[i]['id'])==id and first[i]['properties']['community']==name,'community')
        row=m['coordinates'][i]
        check(row[:2]==[id,name] and close(row[2:],xy),'projected center and centroid')
        if i<10:
            check([id,name,*[round(v,6) for v in row[2:]]]==book['rows'][i],'Figure 3.6 row '+str(i+1))
        for key,k in [('mean',0),('centroid',2)]:
            linked=u[key]['table']['values'][i]
            check(linked[0]==str(id) and close(linked[1:],xy[:k+2]),key+' fields')
            check(close(u[key]['file']['points'][i],xy[k:k+2]),key+' points')
            if i<10:
                check([round(v,6) for v in linked[1:]]==book['rows'][i][2:4+k],'classroom fields')
    for name,id,n in [('mean','35',233),('centroid','36',235),('layer','37',0),('thiessen','38',237)]:
        t=u[name]
        check(t['view']==dict(epsg=3435,key=id,points=77,polygons=77) and t['selected']==[id],name+' brush')
        if name!='thiessen':
            check(t['retained']==t['table']['selection']==[id],name+' retained')
        if name=='layer':continue
        file=t['file']
        check(file['n']==77 and file['epsg']==3435 and file['fields']==n and
              file['type']==(5 if name=='thiessen' else 1),name+' saved schema')
        if name!='thiessen':
            check(len(file['points'])==len(t['table']['values'])==77,name+' exported points')
        check(m['files'][name]==dict(epsg=3435,count=77,fields=232,kind='Polygon' if name=='thiessen' else 'Point'),
              name+' reopened')
    seen={}
    duplicates=[]
    for i,f in enumerate(features('Carjackings'),1):
        xy=tuple(f['properties'][k+' Coo_nate'] for k in 'XY')
        if xy in seen:duplicates.append([str(f['id']),seen[xy]])
        else:seen[xy]=i
    keys=[r[0] for r in duplicates]
    dup=u['duplicates']
    check(len(duplicates)==32 and dup['view']=='DUP_IDS' and dup['table']['values']==m['duplicate']==duplicates,
          'first duplicate row')
    check(dup['selected']==dup['retained']==sorted(keys) and keys==dup['table']['selection'],'linked duplicates')
    return dict(source=book['source'],epsg=3435,units='US survey feet',rows=77,coordinates=308,
                printed=40,decimals=6,thiessen=77,events=1412,duplicates=len(keys),comparisons=m['comparisons'])


def report(r):
    return compare(r['centers93'],r['native-visit93'])


CASES=[('1/3','3.3 3.3.1 3.3.1.1 3.3.2 3.3.2.1',report)]
CHANGES=[
    ('centers93',['negative',1],'bad',report),
    ('centers93',['coordinates',0,4],1179003.714607,report),
    ('centers93',['coordinates',42,3],0,report),
    ('centers93',['cells',6],0,report),
    ('centers93',['files','thiessen','kind'],'Point',report),
    ('centers93',['duplicate',3,1],0,report),
    ('native-visit93',['mean','file','fields'],232,report),
    ('native-visit93',['mean','file','points',38,0],0,report),
    ('native-visit93',['centroid','table','values',2,3],1,report),
    ('native-visit93',['centroid','selected',0],'37',report),
    ('native-visit93',['layer','table','selection',0],'1',report),
    ('native-visit93',['thiessen','file','type'],1,report),
    ('native-visit93',['duplicates','table','values',1,1],0,report),
    ('native-visit93',['duplicates','selected',0],'0',report)
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit93',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book93.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book93.json'),'changed book93 evidence')
