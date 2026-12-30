"""Validate rendered answers, both directions of every new link, and M10 prerequisites."""
import csv
from collections import Counter
from itertools import combinations
import json
import math
from pathlib import Path
from statistics import mean, stdev
import subprocess
import sys

from benchmark import check
from m8_stage import require
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

sys.path.insert(0, str(ROOT / 'tests/lessons'))
from check import compare, damage
from lab import center, connected_cut, components

CONFIG = read(ROOT/'apps/shared/analysis-tools.json')
MENUS = read(ROOT/'apps/shared/commands.json')
CATALOG = read(ROOT/'tests/lessons/catalog.json')
BOX = ROOT/'tests/reference/box-legacy.json'


def sample(name):
    return read(ROOT/'assets/demo'/(name+'.geojson'))['features']


def distance(a,b):
    x,y = a
    u,v = b
    hav = math.sin((y-v)/2)**2 + math.cos(y)*math.cos(v)*math.sin((x-u)/2)**2
    return 12742.0176*math.asin(math.sqrt(hav))


def brushes():
    """Reconstruct expected group keys without using new study replies."""
    core = json.loads(subprocess.check_output([ROOT/'target/release/examples/lessons'],cwd=ROOT))
    g = sample('Guerry')
    ids = [r['properties']['CODE_DE'] for r in g]
    focus = ['01','02','75']
    chosen = dict(knn=['38','39','69','71'], lagmean=focus, geary=focus,
                  localproduct=focus, joins=['52','88'], relocate=['11'], medoids=['52','76','60'])
    pairs = [center(r) for r in g]
    chosen['correlogram'] = [ids[i] for i in range(1,len(ids)) if distance(pairs[0],pairs[i])<200]
    crime = [f['properties']['Crm_prs'] for f in g]
    x = [r['properties']['Litercy'] for r in g]
    chosen['bivariate'] = [ids[i] for i,v in enumerate(core['crimeLag']) if (x[i]-mean(x))*(v-mean(crime))>0]
    chosen['correction'] = [ids[i] for i,v in enumerate(core['queen']['stats']['p']) if v<=.05]
    counties = sample('SIDS')
    check(digest(ROOT/'assets/demo/SIDS.geojson')==digest(ROOT/'tests/lessons/data/sids.geojson'),'county fixture')
    rates = core['rates']
    chosen['rate'] = [k for k,v in zip(rates['keys'],rates['a']) if v<=rates['theme']['breaks'][0]]
    chosen['change'] = [k for k,a,b in zip(rates['keys'],rates['a'],rates['b']) if b>a]
    with (ROOT/'tests/lessons/data/spirals.csv').open() as source:
        rows = list(csv.DictReader(source))
    coords = [(float(r['x']),float(r['y'])) for r in rows]
    check([(f['id'],tuple(f['geometry']['coordinates'])) for f in sample('Spirals')] ==
          [(r['id'],p) for r,p in zip(rows,coords)], 'spirals fixture')
    graph = [set([i]) for i in range(len(rows))]
    for a,b in combinations(range(len(rows)),2):
        if math.dist(coords[a],coords[b])<=.16:
            graph[a].add(b)
            graph[b].add(a)
    core_points = {i for i,adj in enumerate(graph) if len(adj)>=4}
    smaller = min(components(core_points,graph),key=len)
    chosen['dbscan'] = [rows[i]['id'] for i in smaller]
    c = sample('Chicago')
    keys = core['keys']
    def col(key):
        return [r['properties'][key] for r in c]
    def standardize(values):
        return [(v-mean(values))/stdev(values) for v in values]
    z = list(zip(standardize(col('unemprt')),standardize(col('lt_high'))))
    chosen['scale'] = [k for k,(a,b) in zip(keys,z) if a>=0]
    chosen['pca'] = chosen['mds'] = [k for k,(a,b) in zip(keys,z) if a+b>=0]
    chosen['sne'] = keys[:1]
    labels = core['means']['labels']
    chosen['ncut'] = chosen['connected'] = chosen['agreement'] = [k for k,t in zip(keys,labels) if t==labels[0]]
    graph = [[keys.index(k) for k in row] for row in core['chicago']['neighbors']]
    chosen['constrained'] = [keys[i] for i in connected_cut(graph,col('medinc'))[0]]
    order = dict(Guerry=ids, SIDS=[r['properties']['fips'] for r in counties],
                 Chicago=keys, Spirals=[r['id'] for r in rows])
    check(set(chosen)==set(CONFIG),'missing row oracle')
    return chosen,order


def parse(text, expected):
    if isinstance(expected,list):
        check(len(text)==len(expected),'displayed length')
        return [parse([x],y) for x,y in zip(text,expected)]
    value, = text
    if type(expected) is str:
        return value
    if type(expected) is bool:
        check(value in ('true','false'),'boolean')
        return value=='true'
    return type(expected)(value)


def box(out):
    original = read(BOX)
    check(original['fixture']==digest(ROOT/'assets/demo/Guerry.geojson'),'Box Map fixture')
    desktop,web = [read(out/(h+'-box.json')) for h in ('native','web')]
    check(desktop['map']==web['map'] and desktop['map']['field']=='Donatns','different legends')
    steps = desktop['map']['steps']
    check(len(steps)==6,'Box Map missing steps')
    for i,hinge in [(0,'1.5'),(3,'3')]:
        ref=original['cases'][hinge]
        legend=steps[i]
        check(legend['breaks']==ref['breaks'] and
              legend['counts']==[list(ref['classes'].values()).count(k) for k in range(6)],'C++ hinge')
        for host in (desktop,web):
            records=host['records']
            colors=records[legend['name']]['colors']
            check(len(colors)==85,'all classes')
            for item,rgb in zip(sample('Guerry'),colors):
                key=item['properties']['CODE_DE']
                check('#'+bytes(rgb).hex()==legend['colors'][ref['classes'][key]],'class '+key)
            upper=sorted(k for k,b in ref['classes'].items() if b==5)
            check(records[steps[i+1]['name']]['keys']==upper==records['hinge '+hinge]['keys'],'upper keys')
            check(records['map table 79']['keys']==['79'] and steps[2]['selected']==[0,0,0,0,1,0],'reverse map')
    return {'上界':steps[0]['breaks'][-1],'CODE_DE':desktop['records']['map 1.5 upper']['keys']}


def reports(out):
    data = [read(out/(h+'-chapters.json')) for h in ('native','web')]
    check(data[0]['windows']==21 and data[1]['worker']['wasm'] and data[1]['worker']['dedicated']
          and not data[1]['worker']['restarts'], 'window or Worker')
    check(all(d['passed'] for d in data) and data[0]['results']==data[1]['results'],'desktop and web UI mismatch')
    records=data[0]['results']
    check(len(records)==len(CONFIG)==21 and {r['method'] for r in records}==set(CONFIG),'coverage')
    key,order=brushes()
    observed={'1.05':box(out)}
    for r in records:
        method=r['method']
        config=CONFIG[method]
        case, = [c for c in CATALOG if c['id']==r['id']]
        check(config['id']==case['id'] and config['x']==r['fields'] and
              config['menu']==r['menu'] and MENUS[r['menu']][method]==r['title'],method+' controls')
        check(r['params']=={k:str(v) for k,v in config['options'].items()},method+' parameters')
        metrics=r['metrics']
        if method=='joins':
            metrics['CODE_DE']=metrics.pop('keys')
        check(metrics.keys()==case['expected'].keys(),method+' result keys')
        values={k:parse(metrics[k],v) for k,v in case['expected'].items()}
        compare(values,case['expected'],method)
        observed[case['id']]=values
        check(r['sample']==case['data'].split()[0],method+' source')
        ids=order[r['sample']]
        wanted=set(key[method])
        check(r['rows']==len(ids) and 0<len(wanted)<len(ids) and r['first']['count']==len(wanted),method+' group size')
        slot=int(wanted=={ids[0]})
        for action,keys in [('group',wanted),('table',{ids[slot]})]:
            entry=r[action]
            check(entry['keys']==[k for k in ids if k in keys] and sum(entry['bins'])==len(keys)
                  and entry['visible']==sorted(set(ids[:100])&keys),method+' '+action)
        check(r['reverse']['key']==ids[slot],method+' reverse')
        if method in ('rate','change','pca','mds','dbscan'):
            marks='polygons' if method in ('rate','change') else 'points'
            check(r[marks]==len(ids) and r['reverse']['marked']==[slot],method+' linked marks')
            check(2<=r['clicked']<len(ids) and r['fromPlot']['keys']==[ids[r['clicked']]]
                  and sum(r['fromPlot']['bins'])==1,method+' plot to table')
        if method=='change':
            check(r['periods']==3,'unchanged period map')
    return observed


def accept(out):
    require(out)
    older=read(out/'lessons.json')
    check(older['passed'] and older['scopes']==dict(ui=11,lab=19,core=3),'legacy chapters')
    check(read(out/'m9-start.json')['m8SHA256']==digest(out/'m8.json'),'incomplete entry')
    newer=reports(out)
    check(set(newer)=={c['id'] for c in CATALOG if c['scope']!='ui'},'chapter mapping')
    rejected=[]
    for c in older['cases']:
        if c['id'] not in newer:
            continue
        values=newer[c['id']]
        compare(values,c['expected'],c['id'])
        c['observed']=values
        k=next(iter(values))
        try:
            compare({**values,k:damage(values[k])},c['expected'],c['id'])
        except ValueError:
            rejected.append(c['id'])
    check(len(set(rejected))==22,'changed metric accepted')
    evidence={k:digest(out/(k+'.json')) for k in
              ('native-chapters','web-chapters','native-box','web-box','m8','m9-start','lessons')}
    save(out/'ui-lessons.json',dict(passed=True,dualUI=True,cases=older['cases'],newChecks=rejected,
                                   evidence=evidence))
    print('PASS 22 new dual UI checks and 22 negative controls')


def complete(out):
    # Revalidate source reports at the promotion boundary as well as at export.
    original=digest(out/'ui-lessons.json')
    accept(out)
    check(digest(out/'ui-lessons.json')==original,'workbook evidence changed')
    guide=read(out/'ui-guide.json')
    check(guide['passed'] and guide['bundled']==guide['measured']==[c['id'] for c in CATALOG],'workbook')
    evidence={k:digest(out/(k+'.json')) for k in ('m8','m9-start','performance','lessons','teaching',
        'native-box','web-box','native-chapters','web-chapters','ui-lessons','ui-guide')}
    save(out/'m9.json',dict(stage='M9',passed=True,chapters=33,previousUI=11,additionalUI=22,
        scope='One linked classroom exercise per numbered chapter, not exhaustive feature coverage.',
        referenceSHA256=digest(BOX),workbookSHA256=digest(out/'ui-classroom.html'),evidence=evidence))
    print('PASS M9. Starting M10 parameter sensitivity.')


def require_chapter_walkthroughs(out):
    require(out)
    m=read(out/'m9.json')
    check(m['stage']=='M9' and m['passed'] and len(m['evidence'])==11,'M9 required')
    for name,sha in m['evidence'].items():
        check(digest(out/(name+'.json'))==sha,'stale '+name)
    check(m['workbookSHA256']==digest(out/'ui-classroom.html'),'stale workbook')


def advance(out):
    require_chapter_walkthroughs(out)
    reports = [read(out/(name+'-sensitivity.json')) for name in ('native','web')]
    check(reports[0]['windows']==2 and reports[1]['worker']['wasm'] and reports[1]['worker']['dedicated'],
          'sensitivity hosts')
    events = reports[0]['results']
    check(events==reports[1]['results'] and len(events)==6,'different sensitivity results')
    changes=[]
    for i,name in enumerate(('Guerry','Chicago')):
        features=sample(name)
        keys=[f['properties']['CODE_DE'] if name=='Guerry' else str(f['id']) for f in features]
        pts=list(map(center,features))
        for j,k in enumerate((1,4,8)):
            record=events[3*i+j]
            check(record['sample']==name and record['method']=='knn' and int(record['params']['k'])==k,'scenario')
            check(int(record['metrics']['有向边'][0])==len(keys)*k,'link count')
            for slot in (0,1):
                chosen=sorted((distance(pts[slot],b),h) for h,b in enumerate(pts) if slot!=h)[:k]
                want=[keys[h] for _,h in sorted(chosen,key=lambda pair:pair[1])]
                check(record['metrics'][keys[slot]]==want,'displayed neighbors')
                if not slot:
                    check(record['group']['keys']==want and sum(record['group']['bins'])==k,'neighbor brush')
            check(record['table']['keys']==[keys[0]],'reverse table')
            changes.append(dict(sample=name,k=k,links=k*len(keys),selected=record['group']['keys']))
    save(out/'m10-start.json',dict(passed=True, stage='M10 entry',m9SHA256=digest(out/'m9.json'),
        scenarios=changes,evidence={h:digest(out/(h+'-sensitivity.json')) for h in ('native','web')}))
    print('PASS M10 entry. Six linked k-nearest neighbor scenarios across two samples.')


if __name__=='__main__':
    out=Path(sys.argv[1])
    {'verify':accept,'finish':complete,'require':require_chapter_walkthroughs,'advance':advance}[sys.argv[2]](out)
