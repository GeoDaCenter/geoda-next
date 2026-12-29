"""Chicago local statistics. Preserve the distinction between 999 and 99,999 draws."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit25', 'web-visit25', 'lisa28', 'lisa29']
IMAGES=[k+'25' for k in ['lisa-bivariate', 'lisa-geary-multi', 'neighbor-match', 'joinLocal', 'joinBi', 'joinCo', 'quantileLocal', 'quantileOutlier', 'quantileMulti']]

def source(label):
    ref=read(ROOT/'tests/reference'/('lisa'+label+'-legacy.json'))
    check(ref['fixture']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          (ref['seed'],ref['ranges'],ref['permutations'])==(123456789,6,999),'reference input')
    return ref

def multiple(r):
    a,u=r['lisa28'],r['native-visit25']['multivariate']
    b=a['book']
    ref=source('28')
    check(a['fixture']==ref['fixture'] and a['rows']==791 and a['hostChecks']>=54098 and
          a['legacyChecks']>=19216 and a['maxDelta']<1e-12,'C++ checks')
    fields=ref['fields']
    for k,q,f in [('forward',3,fields[:2]),('reverse',3,fields[1::-1]),('multi',2,fields)]:
        c=ref['cases'][k]
        keys=sorted(key for key,p,g in zip(ref['keys'],c['p'],c['quadrant']) if p<=.05 and g==q)
        check(u[k]['fields']==f and u[k]['keys']==keys and u[k]['counts']==b[k]['counts'] and
              u[k]['cuts']==b[k]['cuts'] and (u[k]['seed'],u[k]['permutations'],u[k]['ranges'])==
              (123456789,999,6) and len(keys)==b[k]['counts'][q],k)
    m=u['match']
    check(m['epsg']==3435 and m['k']==6 and [c['n'] for c in m['counts']]==b['match']==[680,101,10]
          and abs(m['counts'][2]['p']-.000707376907933235)<1e-14 and
          m['keys']==sorted(b['doubleKeys'])==sorted(key for key,row in zip(ref['keys'],ref['matches']) if len(row)==2),
          'nearest neighbor match')
    z=b['precise']
    check(z['forward']==[609,58,95,15,14] and z['reverse']==[560,72,119,38,2] and
          z['multi']==[447,342,2] and z['chld'][1]==101 and b['corr']==[.486,.632] and
          b['upper']==[0,27,3] and b['overlap']==dict(uni=[15,74],geary=[10,39],cutoff=.01/791,
          bonferroni=23,coincident=12,matched=6),'fine inference')
    return dict(rows=791,linked=[34,72,6,10],lowHigh=[15,38],geary=z['multi'],overlap=b['overlap'],
                host=a['hostChecks'],reference=a['legacyChecks'])

def joins(r):
    a,u=r['lisa29'],r['native-visit25']['joins']
    ref=source('29')
    keys=source('28')['keys']
    check((a['seed'],a['ranges'],a['permutations'],a['n'])==(123456789,6,99999,791)
          and a['comparisons']>=43082 and a['maxError']<1e-13,'Chicago joins')
    for k,c,alpha,n in [('joinLocal','hisp',.01,98),('joinBi','blkHisp',.05,7),('joinCo','blkCar',.01,59),
                        ('quantileLocal','top',.05,78),('quantileMulti','mixed',.05,8)]:
        ui=u[k]
        expected=sorted(key for key,p in zip(keys,ref['cases'][c]['p']) if p is not None and p<=alpha)
        check(ui['keys']==expected and len(expected)==ui['selected']==n and ui['sites']==a['book'][c]['sites']
              and sorted(ui['names'][:3])==['JC','NN','PP_VAL'] and sum(ui['cuts'])==791, k)
    counts={name:791-o['counts'][0] for name,o in a['book'].items()}
    check(counts==dict(hisp=132,blk=227,hispBlk=12,blkHisp=7,blkCar=90,top=78,lowHigh=1,highLow=0,mixed=8)
          and u['quantileOutlier']['keys']==['17031550200'] and a['outlier']==17031843500
          and a['selected']==12 and a['neighbors']==11,'99,999 draws and outlier')
    hh=ref['figure19_6']['hh']
    p=ref['figure19_6']['top']
    retained=lambda cut:sum(p[i] is not None and p[i]<=cut for i in hh)
    fig=a['figure19_6']
    check(len(hh)==101 and fig['reported']==61 and fig['observed']==retained(.05)==69 and
          fig['strict']==retained(.01)==62 and fig['highest']==3 and fig['matched'] is False,'Figure 19.6')
    return dict(counts=counts,linked=[98,7,59,78,1,8],figure19_6=fig,checks=a['comparisons'])

CASES=[
    ('1/18','18.3.1 18.3.1.1 18.3.1.2 18.3.1.3 18.3.1.4 18.4.1 18.4.1.1 18.4.1.2 18.4.1.3 18.5.1 18.5.1.1 18.5.1.2 18.5.2',multiple),
    ('1/19','19.2.1 19.2.1.1 19.2.1.2 19.3.1 19.4.1 19.5.1 19.5.2 19.5.3 19.5.3.1 19.5.3.2',joins)
]
CHANGES=[
    ('native-visit25',['multivariate','reverse','fields',0],'ChldPvt14',multiple),
    ('native-visit25',['multivariate','match','epsg'],4326,multiple),
    ('lisa28',['book','overlap','matched'],10,multiple),
    ('lisa29',['figure19_6','observed'],61,joins),
    ('lisa29',['book','hispBlk','counts',0],784,joins),
    ('native-visit25',['joins','joinLocal','keys',0],'0',joins)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit25',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book25.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book25.json'),'changed book25 evidence')
