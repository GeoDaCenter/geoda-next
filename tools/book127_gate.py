"""II §9.3. Fit measures on common attributes and axes, fragmentation and selected members."""
from math import isclose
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


NAMES=['native-visit127','web-visit127','features127']
IMAGES=['base127','axes127']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'per-variable fit')


def components(slots,adj):
    todo=set(slots)
    count=0
    while todo:
        count+=1
        stack=[todo.pop()]
        while stack:
            for j in adj[stack.pop()]:
                if j in todo:
                    todo.remove(j)
                    stack.append(j)
    return count


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/features127-legacy.json')
    src=read(ROOT/'tests/reference/spatial21-legacy.json')
    xy=read(ROOT/'tests/reference/coordinates99-legacy.json')
    raw=features('Ceara')
    check(a['passed'] and u['passed'] and len(raw)==184 and
          a['fixture']==ref['sha256']==src['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['revision']==ref['revision']==src['revision']==xy['revision'] and
          ref['fields']==src['fields'] and ref['points']==xy['points'] and
          a['comparisons']>=12535 and a['maxError']<1e-10,'Ceará, projected centroids and both engines')
    columns=[[r['properties'][name] for r in raw] for name in ref['fields']]+list(zip(*xy['points']))
    centered=[]
    for arr in columns:
        mu=mean(arr)
        centered.append([v-mu for v in arr])
    methods=['kmeans','kmedians','pam','ward','spectral']
    axes={'attributes':[], 'x':[6], 'y':[7], 'xy':[6,7]}
    linked={}
    for name in methods:
        for key,add in axes.items():
            c=ref['cases'][name+'_'+key]
            item=a['cases'][name][key]
            labels=item['values']
            canonical=lambda arr:[arr.index(v) for v in arr]
            check(canonical(labels)==canonical(c['labels']) and item['errors']==0,'C++ membership')
            groups=[[i for i,g in enumerate(labels) if g==j] for j in range(1,13)]
            sizes=list(map(len,groups))
            parts=[components(g,src['adjacency']) for g in groups]
            check(sizes==item['sizes']==c['sizes'] and parts==item['components'],'fragment counts')
            explained=[]
            for col in centered:
                bss=ordered_sum(ordered_sum(col[i] for i in ids)**2/len(ids) for ids in groups)
                explained.append(bss/ordered_sum(v*v for v in col))
            check(len(item['byField'])==8,'field count')
            for v,q in zip(explained,item['byField']):
                near(v,q)
            fit=mean(explained[i] for i in list(range(6))+add)
            attr=mean(explained[:6])
            for row in [item,c]:
                near(row['attributeRatio'],attr)
                near(row['ratio'],fit)
            weight=len(add)/(6+len(add))
            near(item['coordinateShare'],weight)
            if name!='kmeans':
                continue
            ui=u[key]
            ratio=ui['fields']
            check(len(ratio)==4 and abs(ratio[0]-weight*100)<.005 and
                  abs(ratio[1]-fit)<.00000051 and abs(ratio[2]-attr)<.00000051 and
                  ratio[3]==sum(parts),'reported input and attribute fit')
            check(len(ui['fragments'])==12 and all(f[:2]==[p,s] and abs(f[2]-p/s)<=.00050001
                  for f,p,s in zip(ui['fragments'],parts,sizes)),'cluster fragmentation ratio')
            group={'attributes':3,'x':1,'y':1,'xy':8}[key]
            ids=groups[group-1]
            n=len(ids)
            keys=sorted(str(raw[i]['id']) for i in ids)
            check(ui['group']==group and ui['n']==n and ui['keys']==keys and
                  ui['linked']==[n]*3,'linked members')
            linked[key]=dict(count=n,fragments=sum(parts),input=fit,attributes=attr)
            if key=='xy':
                check(a['selected']==keys and abs(fit-.618)<.0005 and
                      parts[:10]==[8,8,3,3,7,8,3,9,3,2],'textbook appended coordinates')
            if key=='attributes':
                check(abs(fit-.682)<.0005 and parts[2]==9 and parts[4:6]==[12,12] and
                      parts[7]==7 and sorted(parts[-2:])==[1,4],'textbook attributes and equal-sized groups')
    return dict(methods=methods,assignments=20*len(raw),kmeans=linked)


def lesson(r):
    return verify_data(r['features127'],r['native-visit127'])


CASES=[('2/9','9.3 9.3.1',lesson)]
CHANGES=[
    ('features127',['cases','kmeans','attributes','values',0],0,lesson),
    ('features127',['cases','kmedians','x','coordinateShare'],.25,lesson),
    ('features127',['cases','ward','y','ratio'],.618,lesson),
    ('features127',['cases','pam','xy','byField',6],0,lesson),
    ('features127',['cases','spectral','xy','components',0],0,lesson),
    ('features127',['selected',0],'0',lesson),
    ('native-visit127',['attributes','fragments',2,0],8,lesson),
    ('native-visit127',['x','fields',0],25,lesson),
    ('native-visit127',['y','linked',0],31,lesson),
    ('native-visit127',['xy','keys',0],'0',lesson),
    ('native-visit127',['xy','fields',2],.618,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit127',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book127.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book127.json'),'changed book127 evidence')
