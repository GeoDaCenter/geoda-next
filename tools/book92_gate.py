"""Quantile LISA against continuous measures. Preserve the Fig. 19.6 discrepancy."""
from functools import lru_cache
from math import comb
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit92','web-visit92']
IMAGES=['upper92','outlier92','geary92']


@lru_cache(maxsize=1)
def reference():
    raw=features('ChicagoSDOH')
    keys=[str(row['id']) for row in raw]
    joins=read(ROOT/'tests/reference/lisa88-legacy.json')
    continuous=read(ROOT/'tests/reference/quantile-comparison.json')
    old=read(ROOT/'tests/reference/lisa29-legacy.json')['figure19_6']
    check(continuous['fixture']==joins['fixture']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          continuous['revision']==joins['revision'] and
          all((r['permutations'],r['seed'],r['ranges'])==(99999,123456789,6) for r in [joins,continuous]),
          'Independent C++ sources')
    fields=continuous['fields']
    indicators=[]
    for field in fields:
        # For n=791 the 80% cutoff interpolates between 0-based slots
        # 632 and 633. As in GeoDa, ties stay in the lower interval.
        column=[row['properties'][field] for row in raw]
        ordered=sorted(column)
        high=ordered[632]+.3*(ordered[633]-ordered[632])
        indicators.append([int(v>high) for v in column])
    check([sum(v) for v in indicators]==[158,158,157],'Quintile ties')
    moran=continuous['cases']['moran']
    high={i for i,p in enumerate(moran['p']) if p<=.01 and moran['quadrant'][i]==1}
    low={i for i,p in enumerate(moran['p']) if p<=.01 and moran['quadrant'][i]==3}
    geary={i for i,p in enumerate(continuous['cases']['geary']['p']) if p<=.01/791}
    check(sorted(high)==old['hh'] and len(high)==101 and len(low)==9 and len(geary)==35 and
          old['top']==joins['cases']['top']['p'],'Projected k6 Local Moran and Queen Local Geary')
    column=[row['properties'][fields[0]] for row in raw]
    ordered=sorted(column)
    bottom=ordered[157]+.7*(ordered[158]-ordered[157])
    lower={i for i,v in enumerate(column) if v<=bottom}
    upper={i for i,v in enumerate(indicators[0]) if v}
    # Independent exact hypergeometric probabilities. Use only their
    # significance bands, never substitute them for permutation p-values.
    def exact(sources,targets):
        values=[]
        for i,row in enumerate(joins['queen']):
            k,n=len(targets.intersection(row)),len(row)
            if not k or i not in sources:
                values.append(None)
                continue
            p=sum(comb(len(targets),j)*comb(790-len(targets),n-j) for j in range(k,n+1))/comb(790,n)
            values.append(min(p,1-p))
        return values
    check(len(lower)==158 and not lower.intersection(upper),'Exclusive lower and upper quintiles')
    check(not any(p is not None and p<=.05 for p in exact(upper,lower)),'No upper-low tract')
    return keys,joins,high,low,geary,indicators,exact(lower,upper)


def verify_quantiles(r):
    keys,joins,high,low,geary,indicators,exact=reference()
    report=r['native-visit92']
    levels=[.05,.01,.001,.0001,.00001]
    def compare(case,key,base,code,tag,what,alpha=.05):
        raw=report[case]
        entry=raw[tag]
        p=joins['cases'][key]['p'] if key else exact
        cut=[sum(v<=t for t in levels if t<=alpha) if v is not None else 0 for v in p]
        bins=[cut.count(j) for j in range(1+sum(t<=alpha for t in levels))]
        q={i for i,x in enumerate(cut) if x}
        sets=dict(q=q,other=base,both=base&q,only=q-base,rest=base-q)
        counts={k:len(v) for k,v in sets.items()}
        selected=sorted(sets[what])
        check(entry['groups']==counts and entry['bands']==bins and entry['views']==[selected,selected]
              and entry['keys']==sorted(keys[i] for i in selected),'Linked '+case+' / '+tag)
        if alpha==.05:
            check(raw['groups']==counts and raw['bands']==bins and raw['code']==code and
                  raw['cut']==.01 and raw['bonferroni']==(code==0) and
                  raw['comparisonWeights']==('' if code==0 else '@knn'),'Independent thresholds and weights')
    top,outlier,mixed=report['top'],report['outlier'],report['mixed']
    compare('top','top',high,1,'high','other')
    compare('top','top',high,1,'shared','both')
    compare('top','top',high,1,'strict','both',.01)
    compare('top','top',high,1,'lowest','both',.00001)
    retained=[len(top[t]['keys']) for t in ['shared','strict','lowest']]
    check(top['counts']==[633,158] and retained==[69,62,3],'Figure 19.6 measured intersections')
    compare('outlier',None,low,3,'low','q')
    check(outlier['counts']==[475,158,158] and outlier['reverse']==[791,0,0,0,0,0] and
          outlier['low']['keys']==['17031550200'] and outlier['groups']['both']==1,'Figure 19.7 asymmetry')
    compare('mixed','mixed',geary,0,'shared','both')
    compare('mixed','mixed',geary,0,'only','only')
    check(mixed['counts']==[471,19,301] and mixed['groups']==dict(q=8,other=35,both=2,only=6,rest=33)
          and mixed['kept']==mixed['only']['keys'],'Figure 19.8 linked exceptions')
    legacy=joins['cases']['mixed']
    rows=[[key,legacy['local'][i],legacy['p'][i],len(joins['queen'][i]),*(col[i] for col in indicators)]
          for i,key in enumerate(keys)]
    columns=['JC','PP_VAL','NN','QT1','QT2','QT3']
    check(sorted(mixed['names'])==sorted(columns),'Saved join count fields')
    order=[columns.index(name)+1 for name in mixed['names']]
    check(mixed['rows']==[[row[0],*(row[i] for i in order)] for row in rows],
          'All six join count and indicator columns')
    return dict(cpp=joins['revision'],figure19_6=dict(text=61,actual=retained[0],strict=retained[1],
                smallest=retained[2],matched=False),outlier=outlier['low']['keys'][0],
                mixed=mixed['groups'],savedCells=6*len(keys))


CASES=[('1/19','19.5 19.5.1 19.5.2 19.5.3 19.5.3.1 19.5.3.2',verify_quantiles)]
CHANGES=[('native-visit92',path,bad,verify_quantiles) for path,bad in [
    (['top','groups','both'],61),(['top','high','views',1,0],999),
    (['top','shared','keys',0],'x'),(['top','lowest','groups','both'],0),
    (['top','strict','bands',2],9),(['top','comparisonWeights'],''),
    (['outlier','code'],4),(['outlier','reverse',0],790),(['outlier','low','keys',0],'x'),
    (['mixed','shared','keys',1],'x'),(['mixed','only','views',0,0],999),
    (['mixed','bonferroni'],False),(['mixed','rows',2,6],0),
    (['mixed','rows',0,2],0),(['mixed','names',4],'QT4'),(['mixed','kept',2],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit92')


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book92.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book92.json'),'changed book92 evidence')
