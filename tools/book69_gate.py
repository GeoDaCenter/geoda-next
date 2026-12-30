"""Volume I §12.3. Reconstruct each focal contribution from Italian bank locations."""
from math import fsum,hypot,isclose
from pathlib import Path
from statistics import median
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit69','web-visit69','lag69']
IMAGES=['meanlag69','potential69','lagwindow69','lagkernel69']


def compare(m,u):
    rows={str(f['id']):f['properties'] for f in features('ItalyBanks')}
    check(len(rows)==261 and m['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson'),'Italian bank data')
    check(m['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95' and
          m['legacyValues']==2610 and m['legacyError']<2e-12 and
          m['comparisons']>=13931 and m['maxError']<2e-12,'native, Web and original GeoDa parity')
    check(u['links']==dict(d73=5358,k6=1566,d73k6=1509,idm=1566,idk=1566,idk2=1566,epa=2088)
          and u['active']=='epa','weights creation')
    check(set(m['errors'])=={'absent ID','two IDs','invalid slot','negative slot','invalid operation',
          'text column','kernel binary','kernel median','kernel diagonal','kernel standard'},'invalid requests')
    def distance(i,j):
        return hypot(rows[i]['XKM']-rows[j]['XKM'],rows[i]['YKM']-rows[j]['YKM'])
    def closest(i):
        return sorted((j for j in rows if j!=i),key=lambda j:distance(i,j))[:7]
    def close(x,y):
        if x is None or y is None:
            return x is y
        return isclose(x,y,rel_tol=2e-12,abs_tol=1e-15)
    seven=closest('1')
    six=seven[:6]
    d={j:distance('1',j) for j in seven}
    check(sorted(six,key=int)==['64','95','96','267','272','309'] and seven[-1]=='249','nearest banks')
    check(m['isolated']==['269','287'] and u['isolates']==[None,None]
          and all(distance(k,closest(k)[0])>73 for k in m['isolated']),'isolates stay missing')
    check(u['linked']==sorted(six) and u['support']==sorted(seven) and u['after']==['1'] and
          u['neighbor']==['95'],'source keys and zero-weight support')
    selected_neighbor_values=[rows[j]['SERV_16'] for j in closest('95')[:6] if distance('95',j)<=73]
    check(close(u['selectedLag'],fsum(selected_neighbor_values)/len(selected_neighbor_values)) and close(m['selectedLag'],u['selectedLag']),'selected row')
    periods=[fsum(rows[j]['SERV_'+str(t)]/d[j] for j in six) for t in range(11,18)]
    check(len(m['periods'])==7 and all(map(close,m['periods'],periods)),'year-specific potential')
    y={i:r['SERV_16'] for i,r in rows.items()}
    first=dict(mean=.605840,sum=3.635042,median=.637403,window=.610750,windowSum=4.275251,
               scaled=.093700,standard=.564334,kernel=1.508157)
    check(all(abs(m['first'][k]-v)<=5.1e-7 for k,v in first.items()),'textbook precision')
    methods=set(first)|{'meters','squared','inverseWindow','binary','inverseSum'}
    check(set(m['first'])==set(m['breakdown'])==methods and
          set(u['cases'])==methods-{'binary','inverseSum'},'lag methods')
    for name,detail in m['breakdown'].items():
        if name in u['cases']:
            check(same(u['cases'][name],detail),'Calculator components '+name)
        kernel=name=='kernel'
        diagonal=name in {'kernel','window','windowSum','inverseWindow','inverseSum'}
        ids=(seven if kernel else six)+(['1'] if diagonal else [])
        terms=detail['terms']
        check(len(terms)==len(ids) and sorted(x[0] for x in terms)==sorted(ids),'support '+name)
        divisor={'mean':6,'binary':6,'window':7,'standard':fsum(1/d[j] for j in six),
                 'inverseWindow':fsum(1/d[j] for j in six)}.get(name)
        check(close(detail['normalizer'],divisor),'normalizer '+name)
        for j,v,w,e,p in terms:
            check(close(v,y[j]),'source value')
            if name=='median':
                check([w,e,p]==[None]*3,'median excludes coefficients')
                continue
            if kernel:
                weight=.75*(1-(d.get(j,0)/d[seven[-1]])**2)
            elif j=='1' or name in {'mean','binary','sum','window','windowSum'}:
                weight=1
            else:
                weight=1/(d[j]**(2 if name=='squared' else 1)*(1000 if name=='meters' else 1))
            effective=weight/(1 if j=='1' and name=='inverseWindow' else divisor or 1)
            check(close(w,weight) and close(e,effective) and close(p,v*effective),'contribution '+name+' '+j)
        value=median(y[j] for j in six) if name=='median' else fsum(t[-1] for t in terms)
        check(close(value,detail['result']) and close(m['first'][name],value),'reconstruct '+name)
    check(close(u['saved'],m['first']['kernel']),'EPA_SERV16 written to table')
    return dict(transformations=len(methods),interactive=len(u['cases']),banks=len(rows),cpp=m['legacyValues'],
                isolates=m['isolated'],potential=m['first']['scaled'],kernel=u['saved'])


def report(r):
    return compare(r['lag69'],r['native-visit69'])


CASES=[('1/12','12.3 12.3.1 12.3.1.1 12.3.1.2 12.3.1.3 12.3.1.4 12.3.2 12.3.2.1 12.3.2.2 12.3.2.3 12.3.3',report)]
CHANGES=[
    ('lag69',['errors',0],'absent',report),
    ('lag69',['breakdown','binary','terms',0,2],0,report),
    ('lag69',['breakdown','inverseSum','terms',6,4],0,report),
    ('lag69',['first','scaled'],.1,report),
    ('lag69',['periods',0],0,report),
    ('lag69',['legacyValues'],0,report),
    ('native-visit69',['cases','kernel','terms',7,3],1,report),
    ('native-visit69',['cases','inverseWindow','terms',6,2],.5,report),
    ('native-visit69',['cases','median','normalizer'],1,report),
    ('native-visit69',['cases','meters','result'],.0937,report),
    ('native-visit69',['neighbor',0],'1',report),
    ('native-visit69',['support',0],'1',report),
    ('native-visit69',['isolates',1],0,report),
    ('native-visit69',['saved'],0,report),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit69',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book69.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book69.json'),'changed book69 evidence')
