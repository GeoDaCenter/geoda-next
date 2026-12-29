"""II §§12.2–3. Internal scores, pair counts and linked category maps."""
from collections import Counter
from itertools import combinations
from functools import lru_cache
from math import pi, comb, isclose, log
from statistics import mean, stdev
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

FILES=['Valid63.gdan']
NAMES=['native-visit63','web-visit63','validity63']
IMAGES=['matrix63','n0163','schc63','match63']
INDICATORS=['kmeans','ward','skater','schc','redcap','azp','init','maxp']


def near(x,y,label,tol=1e-11):
    check(isclose(x,y,abs_tol=tol,rel_tol=1e-12),label)


def canonical(labels):
    return [labels.index(x) for x in labels]


def describe(group):
    return [group[k] for k in ('n','entropy','stdEntropy','simpson','stdSimpson')] if group else [0]*5


def reference(name):
    return read(ROOT/('tests/reference/validity63-'+name+'.json'))


def internal(part,ref,cols):
    labels=part['values']
    check(part['ids']==list(range(1,13)) and len(labels)==184 and canonical(labels)==canonical(ref['labels']),'indicator labels')
    check(part['sizes']==[labels.count(i) for i in part['ids']],'cluster sizes')
    for x,y in zip(describe(part['balance']),ref['summary']):
        near(x,y,'partition balance')
    check(len(part['detail'])==12,'group detail')
    within=joins=neighbors=0
    for i,row in enumerate(part['detail'],1):
        members=[j for j,v in enumerate(labels) if v==i]
        for col in cols:
            center=sum(col[j] for j in members)/len(members)
            within+=sum((col[j]-center)**2 for j in members)
        group=ref['labels'][members[0]]-1
        orig=ref['detail'][group]
        check(part['connected']==(len(orig)==6),'connectedness')
        extras=[row[k] for k in ('diameter','stepsPerObservation','ipq')] if part['connected'] else describe(row.get('fragmentation'))
        for j,x in enumerate([row['neighbors'],row['joins'],row['ratio'],*extras]):
            near(x,orig[j],'original validation',2e-8 if j==5 and part['connected'] else 1e-10)
        neighbors+=row['neighbors']
        joins+=row['joins']
    check(neighbors==part['neighbors'] and joins==part['joins'],'neighbor totals')
    near(part['ratio'],joins/neighbors,'join ratio')
    near(part['fit']['totalSS'],1098,'total variation')
    near(part['fit']['withinSS'],within,'within variation')
    near(part['fit']['betweenRatio'],1-within/1098,'explained share')


@lru_cache(maxsize=128)
def independent(a,b):
    counts=Counter(zip(a,b))
    cells=[[counts[i,j] for j in range(1,13)] for i in range(1,13)]
    pairs=Counter('n'+str(int(b[i]==b[j]))+str(int(a[i]==a[j])) for i,j in combinations(range(184),2))
    expected=(pairs['n11']+pairs['n01'])*(pairs['n11']+pairs['n10'])/comb(184,2)
    ari=(pairs['n11']-expected)/(pairs['n11']+(pairs['n01']+pairs['n10'])/2-expected)
    def entropy(s):
        return -sum(n/184*log(n/184) for n in Counter(s).values())
    ha,hb,hjoint=entropy(a),entropy(b),entropy(zip(a,b))
    mi=ha+hb-hjoint
    return cells,pairs,expected,ari,mi,[ha,hb],1-mi/max(ha,hb)


def scores(r,ref,cols,ui=None):
    parts=[r['origin'],r['target'],*r['matrix']['additional']]
    check(len(parts)==8 and list(map(len,r['matrix']['columns']))==[2,3,4,5,6,7],'eight validation inputs')
    for p,name in zip(parts,INDICATORS):
        internal(p,ref['cases'][name],cols)
    for i,j in combinations(range(8),2):
        c=r['comparison'] if j==1 else r['matrix']['columns'][j-2][i]
        cells,pairs,expected,ari,mi,h,nid=independent(tuple(parts[i]['values']),tuple(parts[j]['values']))
        check(c['counts']==cells and c['pairs']==dict(pairs),'28 overlap and pair count tables')
        for k,v in [('ari',ari),('nid',nid),('mi',mi),('expected',expected)]:
            near(c[k],v,k)
        for k in [0,1]:
            near(c['entropy'][k],h[k],'partition entropy')
        pair=ref['pairs'][INDICATORS[i]+'-'+INDICATORS[j]]
        for measure,v in [('ari',ari),('nid',nid)]:
            near(pair[measure],v,'external reference')
            if ui:
                near(ui[measure][f'{i}-{j}'],v,'visible agreement matrix')
    return parts


def verify_data(a,u,recorded_ui,recorded_scores):
    rows=features('Ceara')
    ids=[str(f['id']) for f in rows]
    src=reference('next')
    check(a['fixture']==src['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['rows']==len(rows)==184 and a['names']==INDICATORS and src['fields']==a['fields'] and
          src['revision']==a['revision'],'source and comparison settings')
    check(a['maxError']<1e-13 and a['comparisons']>15000,'both engines')
    cols=[]
    for field in src['fields']:
        raw=[r['properties'][field] for r in rows]
        mu,sd=mean(raw),stdev(raw)
        cols.append([(v-mu)/sd for v in raw])
    matrix=u['matrix']['values']
    check(matrix['order']==['skater','schc','redcap','field:CLazp','field:CLinit','field:CLmaxp'] and
          len(matrix['ari'])==len(matrix['nid'])==28,'UI matrix')
    legacy=scores(a['results']['legacy'],reference('legacy'),cols)
    parts=scores(a['results']['next'],src,cols,matrix)
    check([x['values']==y['values'] for x,y in zip(parts,legacy)]==[True]*5+[False]*3,'different stochastic solutions')
    check([round(matrix['ari'][k],3) for k in ('0-1','0-2','1-2','3-4')]==[.352,.062,.075,.910],'book ARIs')
    init = parts[6]['detail'][0].copy()
    if not recorded_scores:
        area, perimeter = init['area'], init['perimeter']
        check(area > 0 and perimeter > 0, 'projected measurements')
        near(init['ipq'], 4*pi*area/perimeter**2, 'isoperimetric quotient')
        if recorded_ui:
            # The archived panel reported the quotient without the raw measurements.
            del init['area'], init['perimeter']
    check(same(matrix['ward'],parts[1]['detail'][0]) and same(matrix['init'],init),'internal scores shown')
    check(matrix['ward']['fragmentation']['n']==9 and round(matrix['ward']['ratio'],3)==.405,'Ward group 1')
    km,ward,sk,schc,red=[p['values'] for p in parts[:5]]
    def selected(where):
        return sorted(ids[i] for i in range(184) if where(i))
    check(len(u['matrix']['keys'])==31 and u['matrix']['keys']==selected(lambda i:km[i]==1),'31 linked observations')
    check(matrix['pairs']==dict(independent(tuple(km),tuple(sk))[1]),'shown pair counts')
    for key in ['n11','n01']:
        i,j=u[key]['values']
        check(0<=i<184 and 0<=j<184 and i!=j and km[i]==km[j]==1 and (sk[i]==sk[j])==(key=='n11') and
              u[key]['keys']==sorted([ids[i],ids[j]]),'linked pair examples')
    check(u['schc']['keys']==selected(lambda i:schc[i]==3) and u['schc']['values']==[16,5] and
          u['overlap']['keys']==selected(lambda i:schc[i]==3 and red[i]==4),'SCHC and REDCAP intersection')
    for name,origins,missing in [('single',[2],143),('extras',[1,2],36)]:
        expected=[x if s in origins else None for s,x in zip(sk,km)]
        r=a[name]
        check(r['values']==expected and r['unmatched']==expected.count(None)==missing and
              r['masked']==[x or 0 for x in expected] and r['sizes']==[expected.count(i) for i in range(1,13)],
              'match indicators preserve nulls')
    check(a['single']['sizes']==[6,4,11,10,8,1,0,0,0,1,0,0] and u['match']['single']==143 and
          u['match']['both']==36 and u['match']['field']==u['saved']=='CL_COM','book map and saved field')
    check(a['keys']==u['match']['keys']==u['after']==selected(lambda i:sk[i]==2 and km[i]==3),'selection after save')
    return dict(classifications=8,referenceSets=2,pairwiseComparisons=56,pairsPerComparison=comb(184,2),
                linked=[31,2,2,21,16,11],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['validity63'],r['native-visit63'],
                       r.recorded(63, NAMES[0]), r.recorded(63, 'validity63'))


CASES=[('2/12','12.2 12.2.1 12.2.2 12.2.3 12.2.4 12.2.5 12.2.6 12.3 12.3.1 12.3.1.1 12.3.1.2 12.3.2 12.3.2.1 12.3.2.2',lesson)]
CHANGES=[
    ('validity63',['results','legacy','matrix','additional',3,'detail',0,'ipq'],0,lesson),
    ('validity63',['results','next','matrix','additional',4,'fit','withinSS'],545.063,lesson),
    ('validity63',['results','next','target','detail',0,'fragmentation','n'],10,lesson),
    ('validity63',['results','next','matrix','columns',0,0,'pairs','n01'],1,lesson),
    ('validity63',['results','next','comparison','entropy',0],1,lesson),
    ('validity63',['single','values',0],99,lesson),
    ('native-visit63',['matrix','values','ari','3-6'],.677,lesson),
    ('native-visit63',['matrix','values','nid','0-2'],0,lesson),
    ('native-visit63',['n01','keys',1],'2300705',lesson),
    ('native-visit63',['schc','values',1],6,lesson),
    ('native-visit63',['match','both'],143,lesson),
    ('native-visit63',['saved'],'CLkm',lesson),
    ('native-visit63',['after',0],'1',lesson),
]


def practice(path):
    project=read(path)
    check(project['format']=='GeoDa Next' and project['active']==0 and
          [layer['name'] for layer in project['layers']]==['Ceara'],'practice project')
    data=project['layers'][0]['dataset']
    rows=features('Ceara')
    check(data['keys']==[str(r['id']) for r in rows] and len(data['rows'])==184,'practice project IDs')
    src=reference('next')
    for name in src['fields']+['CLazp','CLinit','CLmaxp']:
        col=data['columns'].index(name)
        expected=src['cases'][name[2:]]['labels'] if name.startswith('CL') else [r['properties'][name] for r in rows]
        check([row[col] for row in data['rows']]==expected,'practice input '+name)


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit63',same)
    path=folder/FILES[0]
    practice(path)
    result['evidence'][FILES[0]]=digest(path)
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book63.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book63.json'),'changed book63 evidence')
