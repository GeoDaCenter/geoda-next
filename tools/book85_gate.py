"""Vol I §3.5. Keep the illustration and current dataset independent."""
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit85','web-visit85','aggregate85']
IMAGES=['aggvars85','dissolvevars85','districts85']
# Read directly from the published image, SHA-256 7feb0294b5841d154271fb1a710754c11e7f82bee71ec84f329e6b3417080730.
# The optional tests/reference/district_aggregation.py checks the image digest and
# independently verifies all 77 current official DBF records.
FIGURE='https://lanselin.github.io/introbook_vol1/pics/pics03/03_18_chicagodistricttable.png'
BOOK=[
    [1,12,487735,453704,470570],
    [2,5,316830,302404,316777],
    [3,6,283845,276594,277922],
    [4,3,98708,131157,156702],
    [5,9,537987,481491,469746],
    [6,12,414936,389547,363731],
    [7,12,299422,257920,262896],
    [8,6,191393,177988,176055],
    [9,12,264812,224793,214123],
]


def compare(m,u):
    check(m['sha']==digest(ROOT/'assets/demo/ChicagoCCA.geojson'),'Chicago source')
    check(m['negative']==['unknown key','geometry key','row key','non-numeric','duplicate','unsupported operation',
                          'too many','invalid format','points'],'invalid aggregation inputs')
    community_areas=features('ChicagoCCA')
    groups=[[f for f in community_areas if int(f['properties']['districtno'])==i] for i in range(1,10)]
    keys=[sorted(str(f['id']) for f in group) for group in groups]
    check(len(community_areas)==77 and m['keys']==keys,'district membership')
    fields=['2000_POP','2010_POP','TOT_POP']
    functions={'count':None,'avg':lambda v:sum(v)/len(v),'min':min,'max':max,'sum':sum}
    for name,fn in functions.items():
        rows=[[i,len(g)]+([fn([f['properties'][k] for f in g]) for k in fields] if fn else [])
              for i,g in enumerate(groups,1)]
        check(rows==m['methods'][name],name+' values')
    check([row[:4] for row in BOOK]==[row[:4] for row in rows],'Figure 3.18 ID, AGG_COUNT, 2000 and 2010')
    delta=[r[4]-b[4] for r,b in zip(rows,BOOK)]
    check(delta==[-4,-2,-2,-1,-3,-3,-2,-1,-4],'documented 2020 sample differences')
    expected_aggregate_options=dict(available=208,fields=fields,methods=['Count','Average','Max','Min','Sum','Median','Std. deviation'])
    names=['districtno','AGG_COUNT']+fields
    for i,(name,fmt) in enumerate([('aggregate','csv'),('dissolve','shp')]):
        item=u[name]
        check(item['input']==expected_aggregate_options and item['keys']==keys[i] and item['values']==rows,name+' rows')
        file=dict(rows=rows,names=names)
        if fmt=='shp':file.update(polygons=9,epsg=4326)
        check(m['files'][fmt]==item['file']==file,name+' saved file')
    check(m['files']['dbf']==dict(rows=rows,names=['districtno','AGG_COUNT','_2000_POP','_2010_POP','TOT_POP']),'DBF')
    check(u['applied']==dict(data=rows,picked=['feature:2']) and u['selected']==['feature:2'],'dissolved layer and selection')
    return dict(districts=9,source=77,methods=list(functions),exports=['csv','dbf','shp'],figure=FIGURE,
                match=['districtno','AGG_COUNT','2000_POP','2010_POP'],sample2020=sum(r[-1] for r in rows),
                figure2020=sum(r[-1] for r in BOOK),sampleMinusFigure=delta)


def report(r):
    return compare(r['aggregate85'],r['native-visit85'])


CASES=[('1/3','3.5 3.5.1 3.5.2',report)]
CHANGES=[
    ('aggregate85',['negative',1],'wrong',report),
    ('aggregate85',['keys',0,0],'0',report),
    *[('aggregate85',['methods',op,2,-1],0,report) for op in ['count','avg','min','max','sum']],
    ('aggregate85',['files','dbf','names',1],'COUNT',report),
    ('aggregate85',['files','csv','rows',0,4],470570,report),
    ('native-visit85',['aggregate','input','fields',1],'TOT_POP',report),
    ('native-visit85',['aggregate','keys',2],'0',report),
    ('native-visit85',['aggregate','values',1,2],0,report),
    ('native-visit85',['dissolve','file','rows',2,3],0,report),
    ('native-visit85',['dissolve','file','polygons'],8,report),
    ('native-visit85',['dissolve','keys',0],'0',report),
    ('native-visit85',['applied','data',3,3],0,report),
    ('native-visit85',['selected',0],'feature:1',report),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit85',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book85.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book85.json'),'changed book85 evidence')
