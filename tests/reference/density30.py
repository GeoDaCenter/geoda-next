"""GeoDa I §20 and II §3.5.4. Compile the original C++ density estimators
including their own ANN and metric implementations. Use an independent tree
cut for DBSCAN* and an independent uniform-kernel count for Heat Map.
"""
import hashlib,json,os,shlex,subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from scipy.spatial.distance import cdist

ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
SRC=ROOT/'assets/demo/ItalyBanks.geojson'
DRIVER=r"""
#include <iostream>
#include <iomanip>
#include <set>
#include <vector>
#include "Algorithms/cluster.h"
#include "Algorithms/pam.h"
#include "Algorithms/dbscan.h"
#include "Algorithms/hdbscan.h"
template<class T>void show(const T &arr){for(auto v:arr)std::cout<<v<<" ";std::cout<<"\n";}
int main(){
    int n,k,size,leaf;
    double eps;
    std::cin>>n>>k>>size>>leaf>>eps;
    std::vector<double*> x(n);
    std::vector<int> valid(2,1);
    std::vector<int*> mask(n,valid.data());
    double weights[]={1.,1.};
    for(auto& row:x){row=new double[2];std::cin>>row[0]>>row[1];}
    if(!std::cin)return 2;
    std::cout<<std::setprecision(17);
    DBSCAN db(k,eps,(const double**)x.data(),n,2,2);
    show(db.getResults());
    auto core=Gda::HDBScan::ComputeCoreDistance(x.data(),n,2,k,'e');
    show(core);
    auto distances=distancematrix(n,2,x.data(),mask.data(),weights,'e',0);
    RawDistMatrix dist(distances);
    std::vector<bool> defs(n,false);
    Gda::HDBScan hdb(size,k,1,leaf,false,n,2,&dist,core,defs);
    show(hdb.labels);show(hdb.probabilities);show(hdb.outliers);
    for(auto e:hdb.mst_edges)std::cout<<e->orig<<" "<<e->dest<<" "<<e->length<<" ";
    std::cout<<"\n";
}
"""
def normalize(labels):
    labels=np.array(labels)
    groups=sorted([np.flatnonzero(labels==i) for i in np.unique(labels) if i>=0],key=lambda g:(-len(g),g[0]))
    ids=np.zeros(len(labels),int)
    for g,idx in enumerate(groups,1):ids[idx]=g
    return ids.tolist()
def cut(n,tree,eps,size):
    labels=np.arange(n)
    for i,j,value in tree:
        if value>eps:break
        labels[labels==labels[int(i)]]=labels[int(j)]
    for g in np.unique(labels):
        if (labels==g).sum()<size:labels[labels==g]=-1
    return normalize(labels)
def stats(z,ids):
    labels=np.array(ids)
    groups=[z[labels==i] for i in sorted(set(labels)-{0})]
    within=sum(((v-v.mean(0))**2).sum() for v in groups)
    members=z[labels!=0]
    fit=1-within/((members-members.mean(0))**2).sum() if groups else None
    return dict(sizes=[len(v) for v in groups],noise=ids.count(0),fit=fit)
features=json.loads(SRC.read_bytes())['features']
x=np.array([[f['properties'][c] for c in ['XKM','YKM']] for f in features])
pair=cdist(x,x)
ref=dict(sha256=hashlib.sha256(SRC.read_bytes()).hexdigest(),revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),
         bandwidth=np.sort(pair,axis=1)[:,1].max(),heat73=(pair<=73).sum(1).tolist(),cases={})
# Optional historical oracle. Only hdbscan.cpp sees the old sort headers.
# Match Rust's separate multiply/add on all hosts, including Apple Silicon.
if headers:=os.environ.get('GEODA_CLASSIC_LIBCXX'):
    with TemporaryDirectory() as tmp:
        work=Path(tmp)
        (work/'main.cpp').write_text(DRIVER)
        compile_flags=['clang++','-std=c++17','-O2','-ffp-contract=off','-I'+str(OLD),'-I/opt/homebrew/include',
                       *shlex.split(subprocess.check_output(['wx-config','--cxxflags'],text=True))]
        subprocess.run([*compile_flags,'-nostdinc++','-isystem',headers,'-c',OLD/'Algorithms/hdbscan.cpp'],
                       cwd=work,check=True)
        subprocess.run([*compile_flags,'main.cpp',OLD/'Algorithms/cluster.cpp',OLD/'Algorithms/dbscan.cpp',
                        *sorted((OLD/'kNN').glob('*.cpp')),'hdbscan.o',
                        *shlex.split(subprocess.check_output(['wx-config','--libs','base'],text=True)),
                        '-lboost_thread','-o','driver'],cwd=work,check=True)
        text=' '.join(map(str,[len(x),10,10,0,50,*x.flat]))
        lines=subprocess.check_output([work/'driver'],input=text,text=True).splitlines()
        labels=normalize(np.fromstring(lines[2],sep=' '))
        edges=np.fromstring(lines[5],sep=' ').reshape(-1,3)
        metrics=stats(x,labels)
        assert metrics['sizes']==[67,41,22,20,19,13,10] and metrics['noise']==69
        audit=dict(sha256=ref['sha256'],revision=ref['revision'],
                   header=hashlib.sha256((Path(headers)/'__algorithm/sort.h').read_bytes()).hexdigest(),
                   labels=labels,edges=edges[:,:2].astype(int).tolist(),metrics=metrics)
        Path(__file__).with_name('density30-classic.json').write_text(json.dumps(audit,separators=(',',':'))+'\n')
    raise SystemExit

# Use the live release MDS coordinates for the separate density cross-check.
job=dict(model='cluster_tool',method='mds',x='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split(),
         options=dict(algorithm='smacof',distance='euclidean',dimensions=2,transform='z',iterations=1000,epsilon=1e-6))
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'recipe.json').write_text(json.dumps({'mds':job}))
    mds=np.array(json.loads(subprocess.check_output([ROOT/'target/release/examples/study',SRC,work/'recipe.json']))['mds']['coordinates'])
    (work/'main.cpp').write_text(DRIVER)
    flags=shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'],text=True))
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include',
            'main.cpp',OLD/'Algorithms/cluster.cpp',OLD/'Algorithms/dbscan.cpp',OLD/'Algorithms/hdbscan.cpp',
            *sorted((OLD/'kNN').glob('*.cpp')),*flags,'-lboost_thread','-o','driver'],cwd=work,check=True)
    for name,k,size,eps,leaf in [('default',4,4,124.660,0),('fifty',10,10,50,0),('k9',9,10,50,0),('k11',11,10,50,0),('k12',12,10,50,0),('border',8,8,50,0),
        ('seventy',10,10,73,0),('leaf',10,10,50,1),('mds',7,7,.25,0),('mdsz',7,7,.25,0)]:
        z=x if not name.startswith('mds') else mds if name=='mds' else (mds-mds.mean(0))/mds.std(0,ddof=1)
        text=' '.join(map(str,[len(z),k,size,leaf,eps,*z.flat]))
        lines=subprocess.check_output([work/'driver'],input=text,text=True).splitlines()
        db,core,hdb,pval,out,tree=[np.fromstring(line,sep=' ') for line in lines]
        tree=tree.reshape(-1,3)
        assert len(tree)==len(z)-1
        db,star,hdb=normalize(db),cut(len(z),tree,eps,size),normalize(hdb)
        row=dict(minPts=k,minSize=size,radius=eps,selection='leaf' if leaf else 'eom')
        if name in ('fifty','mds','mdsz','leaf','k9','k11','k12'):
            row.update(hdbscan=hdb,core=core.tolist(),membership=pval.tolist(),outlier=out.tolist(),distances=tree[:,2].tolist())
        if name in ('default','fifty','border'):row.update(dbscan=db)
        if name in ('fifty','seventy'):row.update(star=star)
        row['metrics']={method:stats(z,row[method]) for method in ['dbscan','star','hdbscan'] if method in row}
        ref['cases'][name]=row
        print(name,row['metrics'])
Path(__file__).with_name('density30-legacy.json').write_text(json.dumps(ref,separators=(',',':'),allow_nan=False)+'\n')
