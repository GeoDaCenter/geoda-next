"""Diagnose the eigenspace actually used by the original solver.
Only instrument the reference harness. No cluster labels or spectral
coordinates from this file are loaded in the product.
"""
import hashlib,json,subprocess,tempfile
from pathlib import Path
import numpy as np
import spectral


def analyze(rows,x,o,result):
    a=np.array([[row['properties'][name] for name in x] for row in rows])
    a=(a-a.mean(0))/a.std(0,ddof=1)
    ds=((a[:,None,:]-a[None,:,:])**2).sum(2)
    m=np.zeros_like(ds)
    np.put_along_axis(m,ds.argsort(1)[:,1:o['neighbors']+1],1,axis=1)
    w=m*m.T if o['affinity']=='mutual' else (m+m.T)/2
    d=w.sum(1)
    inv=1/np.sqrt(np.where(d>0,d,1))
    lap=np.eye(len(d))-w*np.outer(inv,inv)
    lam,v=np.linalg.eigh(lap)
    count=int(sum(lam<1e-10))
    k=o['k']
    q=np.array(result['embedding']).reshape(len(d),k)/inv[:,None]
    rayleigh=np.diag(q.T@lap@q)/np.linalg.norm(q,axis=0)**2
    residual=np.linalg.norm(lap@q-q*rayleigh,axis=0)
    assert max(residual)<1e-6
    # Independently check the Krylov starting-vector projection.
    seed=1
    start=[]
    for _ in d:
        seed=16807*seed%2147483647
        start.append(seed/2147483647-.5)
    axes=[]
    spectrum=[]
    i=0
    while len(axes)<k:
        j=i+1
        while j<len(lam) and abs(lam[j]-lam[i])<1e-10: j+=1
        projected=v[:,i:j]@(v[:,i:j].T@np.array(start))
        axes.append(projected/np.linalg.norm(projected))
        spectrum.append(float(lam[i]))
        i=j
    basis=np.array(axes).T
    alignment=np.abs(np.diag(q.T@basis))
    labels=list(map(int,result['labels']))
    assert len(labels)==len(rows) and set(labels)==set(range(1,k+1))
    return dict(options=o,labels=labels,within=result['within'][0],components=count,
        isolates=int(sum(d==0)),eigenvalues=lam[:k].tolist(),rayleigh=rayleigh.tolist(),
        residual=residual.tolist(),alignment=alignment.tolist(),spectrum=spectrum,
        embedding=q.tolist(),projected=basis.tolist())


base=json.loads(Path(__file__).with_name('spectral18-legacy.json').read_bytes())
ref=dict(revision=spectral.REVISION,datasets={})
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    harness=Path(__file__).with_name('spectral.cpp').read_text()
    driver=folder/'diagnose.cpp'
    driver.write_text(harness.replace('    std::cout << std::endl;',r'''
    std::cout << "\nembedding";
    for(int i=0;i<n;++i)
        for(int j=0;j<k;++j)
            std::cout << ' ' << z(i,j);
    std::cout << std::endl;'''))
    exe=spectral.compile_legacy(folder,driver)
    data=folder/'inputs.txt'
    for name,x,settings in [
        ('Spirals',['x','y'],[('mutual',3,2),('mutual',4,2),('knn',2,2),('knn',3,2),('mutual',6,2)]),
        ('Chicago',['unemprt','lt_high','medinc'],[('mutual',i,2) for i in [2,3,4,5,6]]+
            [('knn',2,2),('knn',3,2),('mutual',3,3),('mutual',4,3)])]:
        src=spectral.ROOT/'assets/demo'/(name+'.geojson')
        rows=json.loads(src.read_bytes())['features']
        cases={}
        for affinity,nn,k in settings:
            key=affinity+str(nn)+('k3' if k==3 else '')
            o=dict(base['cases']['knn3']['options'],affinity=affinity,neighbors=nn,k=k)
            with data.open('w') as f:
                print(len(rows),len(x),*(o[p] for p in ['k','affinity','neighbors','sigma','starts','iterations','seed']),file=f)
                for row in rows: print(*(row['properties'][field] for field in x),file=f)
            stream=subprocess.check_output([exe,data],cwd=tmp,timeout=90,text=True)
            measurements={p:list(map(float,a)) for line in stream.splitlines() for p,*a in [line.split()] if p in ['labels','embedding','within']}
            item=analyze(rows,x,o,measurements)
            if name=='Spirals' and key in base['cases']:
                assert item['labels']==base['cases'][key]['values']
            cases[key]=item
            print(name,key,item['components'],np.round(item['rayleigh'],7),np.round(item['alignment'],7),flush=True)
        ref['datasets'][name]=dict(fields=x,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),cases=cases)
Path(__file__).with_name('modes79-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
