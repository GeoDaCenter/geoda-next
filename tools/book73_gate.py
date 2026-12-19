"""Ceará, Figures 4.3–4.7, equal interval histogram and shifts under other classifications."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit73', 'web-visit73', 'classification73']
IMAGES=[k+'73' for k in ['setup', 'equal', 'move', 'mixed']]

def comparison(r):
    ui=r['native-visit73']
    m=r['classification73']
    src=features('Ceara')
    check(m['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and
          m['comparisons']>=4071 and m['maxError']<1e-12,'Ceará input')
    values=[f['properties']['housing'] for f in src]
    order=sorted(range(184),key=values.__getitem__)
    counts=[8,21,75,73,7]
    quantile=[37,36,38,37,36]
    natural=[9,36,66,67,6]
    eq=[min(4,int(5*(v-min(values))/(max(values)-min(values)))) for v in values]
    check([eq.count(k) for k in range(5)]==counts and ui['theme']['counts']==quantile,'Figure 4.5')
    def groups(sizes):
        assignment=[None]*184
        start=0
        for c,n in enumerate(sizes):
            for j in order[start:start+n]:
                assignment[j]=c
            start+=n
        check(start==184 and len(set(zip(values,assignment)))==len(set(values)),'tied values stay together')
        return assignment
    def verify(key,left,right,names,slots):
        item=ui[key]
        l=groups(left)
        b=groups(right)
        full=[0]*(len(left)*len(right))
        partial=[0]*len(full)
        for j in range(len(src)):
            pos=l[j]*len(right)+b[j]
            full[pos]+=1
            partial[pos]+=int(j in slots)
        if names:
            data=m['grid'][names]
            check(data['first']==left and data['second']==right and
                  sum(data['matrix'],[])==full,'dual engine matrix '+key)
        check(item['matrix']==full and item['cells']==partial and item['count']==right,'contingency '+key)
        check(item['selected']==slots and item['keys']==sorted(str(src[j]['id']) for j in slots)
              and item['bins']==[sum(b[j]==i for j in slots) for i in range(len(right))],'bar, map and keys '+key)
    slots=lambda k:[i for i,v in enumerate(eq) if v==k]
    check(m['high']==slots(4) and len(slots(4))==7,'Fig 4.6')
    verify('setup',quantile,counts,'equal',slots(4))
    verify('equal',counts,counts,None,slots(4))
    verify('natural',natural,counts,'natural',slots(4))
    verify('brush',natural,counts,'natural',slots(2))
    verify('move',natural,counts,'natural',slots(3))
    mixed=m['grid']['mixed']
    a,b=mixed['first'],mixed['second']
    check(len(a)==6 and len(b)==8,'rectangular comparison')
    cells=sum(mixed['matrix'],[])
    k=cells.index(max(cells))
    picked=[j for j,(row,col) in enumerate(zip(groups(a),groups(b))) if 8*row+col==k]
    check(picked==ui['mixed']['right'] and len(picked)==24,'back to map')
    verify('mixed',a,b,'mixed',picked)
    return dict(fifth=ui['setup']['keys'],frequency=counts,drop=ui['natural']['cells'][-6],retained=len(slots(3)))

CASES=[('1/4','4.2 4.2.1 4.2.2 4.2.4 4.3 4.4 4.4.1 4.4.2 4.4.3',comparison)]
CHANGES=[('native-visit73',path,value,comparison) for path,value in [
    (['setup','bins',4],6),(['equal','keys'],[]),(['natural','matrix',0],9),
    (['brush','cells',12],0),(['move','selected'],[]),(['mixed','right'],[]),
    (['mixed','count',3],0),
]]+[('classification73',['grid','equal','matrix',0,0],9,comparison)]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit73',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book73.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book73.json'),'changed book73 evidence')
