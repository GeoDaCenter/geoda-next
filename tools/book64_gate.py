"""Vol I §6. Rate maps use independent bins and the same linked row keys."""
from math import isclose
from pathlib import Path
from statistics import median
import sys

from benchmark import check
from textbook_math import ordered_sum
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit64','web-visit64']
IMAGES=[name+'64' for name in ['risk-pair','eb-pair','posterior']]


def same(a,b):
    if type(a)!=type(b):
        return False
    if type(a)==list:
        return len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
    if type(a)==dict:
        return a.keys()==b.keys() and all(same(x,b[k]) for k,x in a.items())
    return isclose(a,b,rel_tol=2e-12,abs_tol=1e-18) if type(a)==float else a==b


def classes(side,series,style,counts):
    vals=sorted(series)
    if style=='risk':
        bounds=[.25,.5,1,2,4]
    elif style=='box15':
        a,b,c=median(vals[:92]),median(vals),median(vals[92:])
        bounds=[a-1.5*(c-a),a,b,c,c+1.5*(c-a)]
    else:
        # GeoDa interpolates on the percentage ranks of the bin centers.
        def cut(i):
            j,t=divmod(184*i/6-.5,1)
            return (1-t)*vals[int(j)]+t*vals[int(j)+1]
        bounds=[cut(i) for i in range(1,6)]
    bins=[sum(v>=cut if j<3 else v>cut for j,cut in enumerate(bounds)) for v in series]
    check(side['classes']==bins and side['counts']==counts==[bins.count(i) for i in range(6)],
          style+' linked polygons and counts')
    check(len(side['values'])==len(series)==184 and all(isclose(x,y,rel_tol=2e-12,abs_tol=1e-18)
          for x,y in zip(side['values'],series)),style+' map values')


def rates(r):
    report=r['native-visit64']
    g,z,posterior,saved=[report[k] for k in ['gdp','zika','posterior','saved']]
    rows=[f['properties'] for f in features('Ceara')]
    ids=[str(row['code7']) for row in rows]
    ref=read(ROOT/'tests/reference/rates19-legacy.json')
    check(len(rows)==len(set(ids))==184 and ref['fixture']==digest(ROOT/'assets/demo/Ceara.geojson'),
          'Ceará fixture or keys')
    for data,fields,theme,k,scale in [(g,['gdp','pop'],'box15',6,1),
                                      (z,['acu_zik_3q','pop_zikv'],'geoquantile',5,100000)]:
        check(data['fields']==fields and len(data['sides'])==2 and
              data['eb']==dict(fields=fields,theme=theme,k=k,scale=scale) and
              data['risk']==dict(fields=fields,theme=None,k=k,scale=scale),'change rate method')
    gross=sum(v['gdp'] for v in rows)
    total=sum(v['pop'] for v in rows)
    raw=[v['gdp']/v['pop'] for v in rows]
    ratio=[v/(gross/total) for v in raw]
    risk=ref['cases']['risk'][0]
    check((gross,total)==(77865442,8452380) and all(round(v,3)==row['gdpcap'] for v,row in zip(raw,rows))
          and risk['x']==g['fields'] and same(ratio,risk['values']),'GDP per capita and C++ risk')
    classes(g['sides'][0],raw,'box15',[0,46,46,46,28,18])
    classes(g['sides'][1],ratio,'risk',[0,104,71,5,3,1])
    highest=ratio.index(max(ratio))
    above=[i for i,v in enumerate(ratio) if v>1]
    check(g['cut']==1 and g['highest']==[highest] and g['keys']==[ids[highest]]==['2311504'] and
          round(ratio[highest],2)==4.34 and rows[highest]['mun_name']=='Quixeré' and
          g['above']==above and len(above)==9 and g['excess']==sorted(ids[i] for i in above),
          'GDP excess above the regional reference')
    obs=[row['acu_zik_3q'] for row in rows]
    base=[row['pop_zikv'] for row in rows]
    check((sum(obs),sum(base))==(2262,8904459),'Zika reference')
    mu=sum(obs)/sum(base)
    crude=[o/p for o,p in zip(obs,base)]
    dispersion=ordered_sum(p*(rate-mu)**2 for p,rate in zip(base,crude))/sum(base)
    correction=mu*184/sum(base)
    variance=max(0.,dispersion-correction)
    beta=mu/variance
    alpha=mu*beta
    eb=[(o+alpha)/(p+beta) for o,p in zip(obs,base)]
    cpp=ref['cases']['eb'][1]
    check(cpp['x']==z['fields'] and same(eb,cpp['values']),'Posterior mean vs original GeoDa EBS')
    # 184 / 6 yields four bins of 31 and two of 30 despite the prose in §6.4.3.
    classes(z['sides'][0],crude,'quantile',[0,0,0,152,1,31])
    classes(z['sides'][1],eb,'quantile',[31,30,31,31,30,31])
    zero=[i for i,o in enumerate(obs) if o==0]
    lift=[i for i in zero if eb[i]>median(eb)]
    check(len(zero)==152 and len(lift)==60 and same(z['cut'],median(eb)) and z['zero']==zero and
          z['lift']==lift and z['zeroKeys']==sorted(ids[i] for i in zero) and
          z['liftKeys']==sorted(ids[i] for i in lift),'zero cases above the EB median')
    # A reproducible group like the three highlighted areas in Fig 6.9.
    # The book does not identify its three highlighted municipalities by name.
    slots=[i for i,v in enumerate(rows) if v['mun_name'] in ['Guaramiranga','Mulungu','Pacoti']]
    check(len(slots)==3 and set(slots)<=set(lift) and
          report['brush']==dict(held=True,slots=slots,keys=sorted(ids[i] for i in slots)),'paired-map brush')
    i=base.index(min(base))
    p,o=base[i],obs[i]
    weight=variance/(variance+mu/p)
    terms=dict(events=o,base=p,raw=crude[i],expected=mu*p,mu=mu,variance=variance,weight=weight,
               estimate=weight*crude[i]+(1-weight)*mu,posterior=eb[i],dispersion=dispersion,
               correction=correction,alpha=alpha,beta=beta)
    check((p,o)==(3720,0) and posterior['keys']==[ids[i]]==['2305100'] and
          all(isclose(posterior['terms'][key],v,rel_tol=2e-12,abs_tol=1e-18) for key,v in terms.items()),
          'selected posterior parameter update')
    shown=[o,p,0,mu*1e5,p*mu,0,dispersion*1e10,correction*1e10,variance*1e10,mu/p*1e10,weight,
           alpha,beta,alpha+o,beta+p,eb[i]*1e5,eb[i]/(p+beta)*1e10,eb[i]*1e5]
    check(posterior['shown']==[float(format(v,'.7g')) for v in shown],'visible units and Bayes steps')
    check(saved['names']==['R_RAW_RT','R_EBS'] and saved['collision'] and saved['keys']==[ids[i]]
          and len(saved['rows'])==184,'paired writeback')
    for j,(key,active,v,u) in enumerate(saved['rows']):
        check(key==ids[j] and active==(j==i) and isclose(v,crude[j],rel_tol=2e-12) and
              isclose(u,eb[j],rel_tol=2e-12),'saved values or selection on row '+key)
    return dict(cpp=ref['revision'],areas=184,aboveReference=len(above),zero=len(zero),
                aboveMedian=len(lift),brush=report['brush']['keys'],
                smallestPer100k=eb[i]*1e5,verifiedTableCells=368)


CASES=[('1/6','6.2 6.2.2 6.3 6.3.1 6.3.2 6.4 6.4.1 6.4.2 6.4.2.1 6.4.2.2 6.4.3 6.4.3.1 6.4.3.2',rates)]
CHANGES=[('native-visit64',path,bad,rates) for path,bad in [
    (['gdp','eb','fields',0],'pop'),(['zika','risk','scale'],1),(['zika','eb','k'],6),
    (['gdp','sides',1,'values',151],40),(['gdp','excess',0],'0'),(['gdp','keys',0],'0'),
    (['zika','sides',0,'counts',3],151),(['zika','sides',1,'classes',68],1),
    (['zika','cut'],0),(['zika','liftKeys',0],'0'),(['brush','held'],False),(['brush','slots',1],58),
    (['posterior','terms','correction'],0),(['posterior','terms','beta'],4),
    (['posterior','shown',16],0),(['saved','collision'],False),(['saved','names',0],'R_EBS'),
    (['saved','rows',68,1],False),(['saved','rows',183,3],0),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit64',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book64.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book64.json'),'changed book64 evidence')
