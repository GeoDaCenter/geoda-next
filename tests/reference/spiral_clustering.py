"""Ch. 8 Figs 8.2–3. Reuse GeoDa 4052f761 KMeans++ and LAB FastPAM."""
from pathlib import Path
from tempfile import TemporaryDirectory
import ast,hashlib,json,subprocess,shlex
import numpy as np

here=Path(__file__).resolve().parent
root=here.parents[1]
old=root.parent/'geoda'
source=(root/'assets/demo/Spirals.geojson').read_bytes()
ref=json.loads((here/'spectral18-legacy.json').read_bytes())
assert hashlib.sha256(source).hexdigest()==ref['sha256']
subprocess.run(['git','-C',old,'diff','--exit-code',ref['revision'],'--','Algorithms/cluster.cpp','Algorithms/pam.cpp'],check=True)
points=np.array([[row['properties'][f] for f in ('x','y')] for row in json.loads(source)['features']])
z=(points-points.mean(0))/points.std(0,ddof=1)
# Avoid executing a second reference suite when extracting its C++ test harness.
tree=ast.parse((here/'medoid_clustering.py').read_text())
driver=next(ast.literal_eval(s.value) for s in tree.body if isinstance(s,ast.Assign) and
            isinstance(s.targets[0],ast.Name) and s.targets[0].id=='DRIVER')
driver=driver.replace("1000,'m','b'","1000,'b','e'")
out=dict(sha256=ref['sha256'],revision=ref['revision'],cases={})
with TemporaryDirectory() as tmp:
    exe=Path(tmp)/'classic'
    flags=shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'],text=True))
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(old),'-I/opt/homebrew/include','-x','c++','-',
            old/'Algorithms/cluster.cpp',old/'Algorithms/pam.cpp',*flags,'-lboost_thread','-o',exe],input=driver,text=True,check=True)
    for i,key in enumerate(['kmeans','pam','spectral']):
        if i==2:
            raw=np.array(ref['cases']['knn3']['values'])
        else:
            args=[300,2,2,i,*z.flat]
            raw=np.fromstring(subprocess.check_output([exe],input=' '.join(map(str,args)),text=True),dtype=int,sep=' ')
            if i==1:
                assert len(raw)==2
                out['medoids']=raw.tolist()
                raw=np.argmin(abs(z[:,None,:]-z[raw][None,:,:]).sum(2),axis=1)
        groups=sorted([np.flatnonzero(raw==j) for j in np.unique(raw)],key=lambda v:(-len(v),v[0]))
        assert len(groups)==2
        labels=np.zeros(300,int)
        for j,g in enumerate(groups,1):labels[g]=j
        fit=1-sum(((z[g]-z[g].mean(0))**2).sum() for g in groups)/(z*z).sum()
        print(key,list(map(len,groups)),fit)
        out['cases'][key]=dict(labels=labels.tolist(),ratio=fit)
(here/'spirals115-legacy.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
