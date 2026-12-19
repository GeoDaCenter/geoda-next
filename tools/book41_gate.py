"""Vol II §§3.2.2.2–3 and 3.3.2.2. Saved results, axis comparisons and linked observations."""
import sys
from math import fsum, sqrt, isfinite
from pathlib import Path

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit41', 'web-visit41', 'axes41']
IMAGES = ['axes-' + method + '41' for method in ('smacof', 'power', 'pca')]
FIELDS = 'CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split()
SAVED = {'pca': ['PC1','PC2'], 'classic': ['V1','V2'], 'power': ['PW1','PW2'], 'smacof': ['SM1','SM2']}


def dot(a, b):
    return fsum(x*y for x, y in zip(a, b))


def centered(v):
    mean = fsum(v) / len(v)
    return [x-mean for x in v]


def standard(v):
    c = centered(v)
    sd = sqrt(dot(c, c)/(len(v)-1))
    return [x/sd for x in c]


def algebra(a, u):
    data = features('ItalyBanks')
    check(a['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          len(data)==a['rows']==261 and a['variables']==FIELDS and
          a['comparisons']>=6661 and 0<=a['maxError']<1e-12, 'bank sample and cross-engine checks')
    check(u['passed'] and u['saved'].keys()==SAVED.keys(), 'saved analyses')
    for name, variables in SAVED.items():
        control = u['saved'][name]
        check(control['vars']==variables, name+' field names')
        if name=='pca':
            check(control['solver']=='SVD', 'PCA method')
        else:
            check(control['solver']==('smacof' if name=='smacof' else 'classic') and
                  control['power']==(name=='power') and control['mirror']==(name!='smacof') and
                  control['iterations']==1000, name+' settings')
    cols = a['axes']
    check(set(cols)=={key for pair in SAVED.values() for key in pair} and
          all(len(v)==261 and all(map(isfinite, v)) and abs(fsum(v))<1e-8 for v in cols.values()), 'axis samples')
    z = [standard([row['properties'][field] for row in data]) for field in FIELDS]
    loadings = a['loadings']
    check(len(loadings)==len(a['eigenvalues'])==2 and all(len(v)==10 for v in loadings) and
          abs(dot(*loadings))<1e-10, 'two orthogonal loading vectors')
    # Reconstruct the first two scores from raw data. Check XXᵀv = λ(n−1)v
    # via the small Xᵀv product to avoid materializing an n by n Gram matrix.
    errors = []
    for i, direction in enumerate(loadings):
        pc, v, power = (cols[SAVED[method][i]] for method in ['pca','classic','power'])
        score = [dot(direction, row) for row in zip(*z)]
        ev = a['eigenvalues'][i]
        check(abs(dot(direction,direction)-1)<1e-10 and abs(ev-[2.986745,1.763177][i])<1e-6 and
              abs(dot(v,v)/260-ev)<1e-10, 'eigenvalue and unit vector')
        check(max(abs(x-y) for x, y in zip(pc,score))<1e-10 and
              max(abs(x-(-1 if i==0 else 1)*y) for x,y in zip(pc,v))<1e-10, 'score orientation')
        projection = [dot(column, v)/260 for column in z]
        check(max(abs(dot(row,projection)-ev*x) for row,x in zip(zip(*z), v))<1e-10, 'Gram eigenpair')
        errors.append(max(abs(x-y) for x,y in zip(v,power)))
    check(max(errors)<1e-9 and abs(a['maxPowerError']-max(errors))<1e-14 and
          a['metrics']['power']['iterations']==78, 'power approximation')
    for name, (stress, rank) in {'classic':(.394,.804), 'power':(.394,.804), 'smacof':(.593,.910)}.items():
        values = a['metrics'][name]
        check(round(values['stress'],3)==stress and round(values['rank'],3)==rank, name+' fit')
    check(len(a['fits'])==len(u['fits'])==6, 'all six comparisons')
    for name in ['pca','power','smacof']:
        for i in [0,1]:
            label = name+str(i+1)
            fields = [SAVED['classic'][i],SAVED[name][i]]
            x,y = [centered(cols[f]) for f in fields]
            slope = dot(x,y)/dot(x,x)
            r2 = slope*dot(x,y)/dot(y,y)
            check((slope<0)==(label=='pca1' or name=='smacof') and
                  round(r2,3)==([.894,.831][i] if name=='smacof' else 1.), label+' textbook')
            for record in (a['fits'][label],u['fits'][label]):
                check(record['fields']==fields and record['n']==261 and
                      abs(record['r2']-r2)<1e-12 and abs(record['slope']-slope)<1e-12, label+' scatter')
    keys = sorted(str(f['id']) for f,pc,v in zip(data,cols['PC1'],cols['V1']) if .94<=pc<=2.43 and -2.43<=v<=-.94)
    check(len(keys)==50 and u['keys']==keys, 'linked mirrored scores')
    return dict(rows=261, fits=u['fits'], keys=keys, maxPowerError=max(errors), boundary=a['boundary'])


def axes(r):
    return algebra(r['axes41'], r['native-visit41'])


CASES = [('2/3','3.2.2.2 3.2.2.3 3.3.2.2',axes)]
CHANGES = [
    ('axes41',['loadings',0,0],0,axes),
    ('axes41',['axes','PW1',14],.99,axes),
    ('axes41',['metrics','power','iterations'],1000,axes),
    ('axes41',['fits','smacof2','r2'],.894,axes),
    ('native-visit41',['saved','classic','mirror'],False,axes),
    ('native-visit41',['fits','pca1','slope'],1,axes),
    ('native-visit41',['fits','smacof1','fields',1],'SM2',axes),
    ('native-visit41',['keys',0],'7',axes),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit41',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book41.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book41.json'),'changed book41 evidence')
