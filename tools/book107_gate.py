"""II §6.3.1. Signed PCA loadings, saved score columns and cluster labels."""
from functools import lru_cache
from math import fsum
from math import isclose
from pathlib import Path
from statistics import mean,stdev
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save



NAMES=['native-visit107','web-visit107','loadings107']
IMAGES=['above107','below107']


def near(x,y,eps=1e-11):
    check(isclose(x,y,abs_tol=eps,rel_tol=1e-13),'signed PCA comparison')


@lru_cache(maxsize=1)
def source():
    ref=read(ROOT/'tests/reference/loadings107-legacy.json')
    original=read(ROOT/'tests/reference/partition18-legacy.json')
    rows=features('ChicagoSDOH')
    cols=[]
    for name in ref['fields']:
        values=[f['properties'][name] for f in rows]
        m,s=mean(values),stdev(values)
        cols.append([(v-m)/s for v in values])
    return ref,original,[str(f['id']) for f in rows],list(zip(*cols))


def verify_data(a,u):
    ref,original,ids,z=source()
    check(a['passed'] and u['passed'] and a['revision']==ref['revision']==original['revision'] and
          a['fixture']==ref['sha256']==original['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          a['fields']==ref['fields']==original['fields'] and len(ids)==791 and
          a['comparisons']>=45309 and a['maxError']<1e-11 and a['rejected']==7,'paired engines and input')
    check(a['kaiser']==ref['kaiser']==4 and len(a['loadings'])==4 and len(u['above']['weights'])==64,'Kaiser counts')
    check([round(x*100,1) for x in a['proportion']]==[44.3,17.7,8.6,6.7] and
          round(100*sum(a['proportion']),1)==77.4,'Fig. 6.12 variance')
    near(u['above']['variance'],sum(a['proportion']))
    limits={'cppScore':3e-5,'cppLoading':4e-6,'doubleLoading':1e-12,'eigenScore':1e-10}
    for key,limit in limits.items():
        check(0<=a['errors'][key]<limit,key)
    errors=dict(cppScore=0,cppLoading=0,doubleLoading=0)
    for j,weights in enumerate(a['loadings']):
        check(len(weights)==16 and weights[ref['fields'].index(ref['anchors'][j])]>.3,'book sign')
        near(a['proportion'][j],ref['double']['proportion'][j])
        near(a['proportion'][j],ref['cpp']['proportion'][j],1e-6)
        for i,w in enumerate(weights):
            near(w,u['above']['weights'][4*i+j])
            for method in ['cpp','double']:
                key=method+'Loading'
                errors[key]=max(errors[key],abs(w-ref[method]['loadings'][j][i]))
        scores=[fsum(x*w for x,w in zip(row,weights)) for row in z]
        sd=stdev(scores)
        near(sd**2/16,a['proportion'][j])
        errors['cppScore']=max(errors['cppScore'],max(abs(a-b) for a,b in zip(scores,ref['cpp']['scores'][j])))
        for key,factor in [('high',1),('low',-1)]:
            expected=sorted(k for k,v in zip(ids,scores) if factor*v>sd)
            check(expected==a['tails'][j][key],'all tails')
    for key,v in errors.items():
        near(v,a['errors'][key],1e-12)
    for lim,name,step,attr in [(.3,'threshold','above','high'),(.29,'relaxed','below','relaxed')]:
        groups=[[field for field,w in zip(a['fields'],weights) if abs(w)>lim] for weights in a['loadings']]
        check(groups==a[name] and (lim!=.3 or groups==ref['strong']),'strong loadings')
        cells=[f'{i}-{j}' for i,field in enumerate(a['fields']) for j in range(4) if field in groups[j]]
        check(cells==u[step][attr],'visible loadings')
    check(set(a['relaxed'][1])-set(a['threshold'][1])=={'EP_UNINSUR','EP_NOVEH'},'near-cutoff variables')
    check(u['above']['n0']==len(a['tails'][0]['high'])==147 and
          u['above']['n']==133==len(u['above']['keys']) and u['above']['keys']==a['tails'][1]['high'] and
          u['below']['n']==112==len(u['below']['keys']) and u['below']['keys']==a['tails'][3]['low']==u['after'],'linked tails')
    check(u['saved']==u['kmeans']['fields']==['PC1','PC2','PC3','PC4'] and
          a['clusters']==original['cases']['default']['labels'],'K Means on saved components')
    near(a['ratio'],original['cases']['default']['ratio'])
    near(u['kmeans']['ratio'],a['ratio'])
    return dict(loadings=64,retained=[5,4,3,3],linked=[133,112],fit=a['ratio'],errors=a['errors'],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['loadings107'],r['native-visit107'])


CASES=[('2/6','6.3.1',lesson)]
CHANGES=[
    ('loadings107',['loadings',1,5],-.4975,lesson),
    ('loadings107',['tails',2,'high',0],'000',lesson),
    ('loadings107',['threshold',1,0],'EP_NOVEH',lesson),
    ('loadings107',['errors','cppScore'],0,lesson),
    ('loadings107',['clusters',17],0,lesson),
    ('native-visit107',['above','high',0],'10-1',lesson),
    ('native-visit107',['above','weights',4],0,lesson),
    ('native-visit107',['above','variance'],.774,lesson),
    ('native-visit107',['below','relaxed',0],'10-0',lesson),
    ('native-visit107',['after',0],'000',lesson),
    ('native-visit107',['kmeans','fields',2],'PC4',lesson),
    ('native-visit107',['kmeans','ratio'],.685,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit107',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book107.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book107.json'),'changed book107 evidence')
