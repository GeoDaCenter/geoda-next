"""II §§4.3–4.5. Frozen-layout forces, sparse KL and directed neighbor links."""
from functools import lru_cache
from math import dist,log,isclose,fsum,sqrt
from pathlib import Path
import runpy
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit71','web-visit71','forces71']
IMAGES=['tree71','coverage71']
ORACLE=runpy.run_path(str(ROOT/'tests/reference/tsne.py'))


def near(x,y,label,tol=1e-11):
    check(isclose(x,y,rel_tol=1e-11,abs_tol=tol),label)


def rows(points):
    return tuple(tuple(row) for row in points)


@lru_cache(maxsize=20)
def knn(points):
    return [sorted((j for j in range(len(points)) if i!=j),key=lambda j:dist(p,points[j]))[:8]
            for i,p in enumerate(points)]


def shared(a,b,k):
    return [sorted(set(x[:k])&set(y[:k])) for x,y in zip(a,b)]


@lru_cache(maxsize=20)
def rank(x,y):
    return ORACLE['rank_correlation'](x,y)


@lru_cache(maxsize=4)
def independent_kl(x,y):
    return ORACLE['objective'](x,y,dict(perplexity=30,theta=.5))


@lru_cache(maxsize=8)
def direct(y):
    forces=[]
    z=0.
    for i,(x1,y1) in enumerate(y):
        fx=fy=0.
        for j,(x2,y2) in enumerate(y):
            if i==j:
                continue
            dx,dy=x1-x2,y1-y2
            q=1/(1+dx*dx+dy*dy)
            fx+=q*q*dx
            fy+=q*q*dy
            z+=q
        forces.append((fx,fy))
    return z,forces


@lru_cache(maxsize=8)
def rebuild(y):
    # Partition all points at once. The application inserts points one at a time.
    center=[sum(col)/len(y) for col in zip(*y)]
    half=[max(abs(t-m) for t in col)+1e-5 for col,m in zip(zip(*y),center)]
    def node(ids,center,half,depth=0):
        xs,ys=zip(*(y[i] for i in ids))
        mass=sum(xs)/len(ids),sum(ys)/len(ids)
        children=[]
        if len(set(xs))>1 or len(set(ys))>1:
            groups={}
            for i in ids:
                direction=tuple(1 if v>c else -1 for v,c in zip(y[i],center))
                groups.setdefault(direction,[]).append(i)
            if depth<60:
                for side,sub in groups.items():
                    nxt=[c+d*h/2 for d,c,h in zip(side,center,half)]
                    children.append(node(sub,nxt,[h/2 for h in half],depth+1))
        return ids,mass,max(half),children
    return node(list(range(len(y))),center,half)


@lru_cache(maxsize=20)
def approx(y,theta,legacy):
    root=rebuild(y)
    z,expected=direct(y)
    norm=0.
    terms=0
    calculated=[]
    for i,(x1,y1) in enumerate(y):
        fx=fy=0.
        stack=[root]
        while stack:
            indices,(x2,y2),width,children=stack.pop()
            dx,dy=x1-x2,y1-y2
            d=dx*dx+dy*dy
            if children and width>=theta*sqrt(d):
                stack.extend(children)
                continue
            # GeoDa drops the first occupant's whole leaf. If two points
            # coincide this changes the number of terms, not their sum.
            if legacy and not children and i==indices[0]:
                continue
            count=len(indices)-(not legacy and not children and i in indices)
            if not count:
                continue
            q=1/(1+d)
            norm+=q*count
            terms+=1
            fx+=count*q*q*dx
            fy+=count*q*q*dy
        calculated.append((fx,fy))
    rms=sqrt(fsum((x/norm-u/z)**2+(v/norm-w/z)**2 for (x,v),(u,w) in zip(calculated,expected))/len(y))
    return norm,terms,rms


def verify_force(c,x,cpp=None):
    d=c['diagnostic']
    y=rows(c['points'])
    slot=d['slot']
    check(slot==66 and d['theta']==.5 and [v['theta'] for v in d['angles']]==[0,.2,.5,.8,1.],'focal run and angles')
    near(d['mass'],1,'P mass')
    if cpp:
        check(ORACLE['coordinate_hash'](y)==cpp['hash'] and
              c['options']==dict(cpp['options'],legacyVp=True,inspect=slot),'unmodified C++ layout and options')
        near(cpp['metrics']['kl'],d['angles'][2]['kl'],'C++ final KL')
    else:
        check(c['options']['legacyVp'] is False and c['options']['iterations']==300,'clean control')
        kl,exact=independent_kl(x,y)
        near(kl,d['angles'][2]['kl'],'independent sparse P')
        near(exact,d['exact']['kl'],'independent pairwise Q')
    z,forces=direct(y)
    near(z,d['exact']['z'],'all-pairs normalization')
    check(d['exact']['terms']==261*260,'all directed pairs')
    attract=[sum(p*(y[slot][j]-y[t][j])/(1+dist(y[t],y[slot])**2) for t,p in d['edges']) for j in [0,1]]
    for j in [0,1]:
        near(attract[j],d['attraction'][j],'input edge attraction')
        near(forces[slot][j],d['exact']['force'][j],'direct force')
        near(attract[j]-forces[slot][j]/z,d['exact']['stepGradient'][j],'exact step')
    for idx,v in enumerate(d['angles']):
        theta=v['theta']
        if cpp:
            angle,norm,*pressure=cpp['frozen'][idx]
            check(angle==theta,'original opening criterion')
            near(norm,v['z'],'original SplitTree normalization')
            for j in [0,1]:
                near(pressure[j],v['force'][j],'original focal pressure')
        norm,terms,rms=approx(y,theta,bool(cpp))
        near(norm,v['z'],'separate quadtree')
        near(v['rms'],rms,'repulsion RMS')
        check(v['terms']==terms,'accepted-cell count')
        near(v['kl']-d['exact']['kl'],log(v['z']/z),'KL error from approximated Q')
        total=[0.,0.]
        members=[]
        for cell in v['cells']:
            ids=cell['slots']
            check(cell['count']==len(ids)>0,'cell mass')
            members.extend(ids)
            for j in [0,1]:
                near(cell['mass'][j],sum(y[t][j] for t in ids)/len(ids),'center of mass')
                check(all(abs(y[t][j]-cell['center'][j])<=cell['half'][j]+1e-12 for t in ids),'cell membership')
            radius=dist(y[slot],cell['mass'])
            check(cell['leaf'] or max(cell['half'])<theta*radius,'opening criterion')
            for j in [0,1]:
                total[j]+=len(ids)*(y[slot][j]-cell['mass'][j])/(1+radius*radius)**2
        check(sorted(members)==[i for i in range(261) if i!=slot],'cover the 260 other points once')
        for j in [0,1]:
            near(v['force'][j],total[j],'accepted-cell force')
            near(v['stepGradient'][j],attract[j]-total[j]/v['z'],'scaled step gradient')


def verify_data(a,u):
    src=ROOT/'assets/demo/ItalyBanks.geojson'
    cpp=read(ROOT/'tests/reference/forces71-legacy.json')
    check(a['rows']==261 and a['fixture']==cpp['fixture']==digest(src) and a['revision']==cpp['revision'] and
          a['comparisons']>53000 and a['maxError']==0 and a['fields']==cpp['cases'][0]['x'],'Italy bank fixture and engines')
    x=rows(ORACLE['standardized'](src,a['fields']))
    keys=[str(f['id']) for f in features('ItalyBanks')]
    cases=a['cases']
    for index,name in enumerate(['base','momentum','clean']):
        verify_force(cases[name],x,cpp['cases'][index] if index<2 else None)
    for i,name in enumerate(['base','classic','smacof','momentum','clean']):
        y=rows(cases[name]['points'])
        near(cases[name]['rank'],rank(x,y),'rank correlation')
        counts=[]
        for k,fit in zip([1,2,4,6,8],cases[name]['local']):
            count=sum(map(len,shared(knn(x),knn(y),k)))
            check(fit['k']==k and count==fit['links'],'local fit')
            near(fit['coverage'],100*count/(261*k),'coverage')
            counts.append(count)
        if name!='clean':
            record=u['coverage']['rows'][i]
            check(record['counts']==counts,'displayed local fit')
            near(record['rank'],cases[name]['rank'],'displayed rank')
    between=shared(knn(rows(cases['base']['points'])),knn(rows(cases['momentum']['points'])),6)
    check(between==a['between']['neighbors'] and sum(map(len,between))==a['between']['links']==u['coverage']['between']==931,'common links')
    near(a['between']['coverage'],93100/(261*6),'comparison percentage')
    check(u['coverage']['keys']==sorted(keys[i] for i in [66,*between[66]]),'focal neighbors')
    y=cases['base']['points']
    d=cases['base']['diagnostic']
    ui=u['tree']
    check(len(ui['summary'])==5 and [ui['exact'],ui['count'],ui['pooled']]==[259,38,23],'UI box counts')
    near(ui['direct'],d['exact']['kl'],'direct cost shown')
    for item,angle in zip(ui['summary'],d['angles']):
        for k in ['terms','rms','z','cost']:
            near(item[k],angle['kl' if k=='cost' else k],'visible approximation')
    largest=max(d['angles'][2]['cells'],key=lambda c:c['count'])
    check(u['tree']['keys']==a['keys']==sorted(keys[i] for i in largest['slots']) and len(a['keys'])==80,'cell brush')
    t,p=d['edges'][1]
    q=1/(1+dist(y[66],y[t])**2)/d['angles'][2]['z']
    check(t==u['edge']['slot'] and u['edge']['keys']==sorted([keys[66],keys[t]]),'edge brush')
    for k,v in [('p',p),('q',q),('term',p*log(p/q))]:
        near(v,u['edge'][k],'displayed edge term')
    return dict(frozenLayouts=3,cppCases=2,angleComparisons=15,links=931,selected=[80,2,3],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['forces71'],r['native-visit71'])


CASES=[('2/4','4.3 4.3.1 4.3.2 4.3.2.2 4.5 4.5.1 4.5.2',lesson)]
CHANGES=[
    ('forces71',['cases','clean','diagnostic','exact','kl'],0,lesson),
    ('forces71',['cases','base','diagnostic','angles',0,'terms'],67860,lesson),
    ('forces71',['cases','base','diagnostic','angles',2,'force',0],1,lesson),
    ('forces71',['cases','base','diagnostic','angles',2,'cells',0,'mass',0],77,lesson),
    ('forces71',['cases','momentum','diagnostic','angles',2,'rms'],0,lesson),
    ('forces71',['cases','base','diagnostic','angles',2,'stepGradient',1],0,lesson),
    ('forces71',['cases','classic','local',1,'links'],77,lesson),
    ('forces71',['between','coverage'],62.2,lesson),
    ('native-visit71',['tree','direct'],.692134,lesson),
    ('native-visit71',['tree','keys',0],'bad',lesson),
    ('native-visit71',['edge','term'],0,lesson),
    ('native-visit71',['coverage','rows',1,'counts',2],1,lesson),
    ('native-visit71',['coverage','keys',0],'bad',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit71',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book71.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book71.json'),'changed book71 evidence')
