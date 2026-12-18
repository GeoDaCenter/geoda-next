"""Run pinned GeoDa FastPAM/BUILD and its Inference Settings cutoff in a temporary harness."""
from pathlib import Path
from hashlib import sha256
import json
import os
import subprocess
import tempfile
from contextlib import redirect_stdout
import sys
import legacy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OLD = ROOT.parent/'geoda'
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'

DRIVER = r"""
#include <iostream>
#include <iomanip>
using namespace std;
struct Matrix : DistMatrix {
    vector<vector<double>> d;
    double getDistance(int i, int j) { return d[i][j]; }
};
int main(){
    int n,k,fast; cin>>n>>k>>fast;
    cout<<setprecision(17);
    if(k==0){
        double current_p,fdr;
        cin>>current_p;
        vector<double> p_vals(n);
        for(auto& p:p_vals)cin>>p;
        // FDR_HERE
        cout<<fdr<<endl;
        return 0;
    }
    int m; char method;
    cin>>m>>method;
    vector<vector<double>> x(n,vector<double>(m));
    vector<double*> data;
    vector<int> ones(m,1);
    vector<int*> mask(n,ones.data());
    vector<double> weight(m,1.);
    for(auto& row:x){
        for(auto& v:row)cin>>v;
        data.push_back(row.data());
    }
    Matrix dm;
    dm.d.resize(n,vector<double>(n));
    for(int i=0;i<n;i++)for(int j=0;j<i;j++)dm.d[i][j]=dm.d[j][i]=
        (method=='e'?euclid:cityblock)(m,data.data(),data.data(),mask.data(),mask.data(),weight.data(),i,j,0);
    BUILD init(&dm);
    FastPAM solver(n,&dm,&init,k,100,fast);
    cout<<solver.run()<<endl;
    for(int v:solver.getMedoids())cout<<v<<" ";
    cout<<endl;
    for(int v:solver.getResults())cout<<v<<" ";
    cout<<endl;
}
"""


def build():
    sources={}
    def source(file):
        data=subprocess.check_output(['git','-C',OLD,'show',REV+':'+file])
        sources[file]=sha256(data).hexdigest()
        return data.decode()
    panel=source('DialogTools/RandomizationDlg.cpp').split('void InferenceSettingsDlg::Init(')[1]
    fdr=panel[panel.index('std::vector<double> pvals;'):panel.index('wxString fdr_str')]
    matrix=source('Algorithms/DataUtils.h').split('class DistMatrix\n')[1].split('\n};')[0]
    cluster=source('Algorithms/cluster.cpp')
    metrics=[]
    for name in ('euclid','cityblock'):
        a=cluster.index('double '+name+' (int n,')
        metrics.append(cluster[a:cluster.index('\n}',a)+2])
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)
        for file in ['pam.h','rng.h']:
            (path/file).write_text(source('Algorithms/'+file))
        (path/'DataUtils.h').write_text('class DistMatrix\n'+matrix+'\n};')
        cpp=source('Algorithms/pam.cpp')+'\n'+'\n'.join(metrics)+'\n'+DRIVER.replace('// FDR_HERE',fdr)
        exe=path/'solver'
        subprocess.run(['c++','-std=c++17','-ffp-contract=off','-I'+str(path),
                        '-I'+os.environ.get('BOOST_INCLUDE','/opt/homebrew/include'),'-O1','-x','c++','-','-o',exe],
                       input=cpp,text=True,check=True)
        def run(data):
            return subprocess.check_output([exe],input=' '.join(map(str,data)),text=True,timeout=30).splitlines()
        cases=[]
        f=json.loads((HERE/'guerry-legacy.json').read_bytes())
        assert f['revision']==REV and f['files']['DialogTools/RandomizationDlg.cpp']==sources['DialogTools/RandomizationDlg.cpp']
        assert all(sha256((OLD/key).read_bytes()).hexdigest()==value for key,value in f['files'].items())
        legacy.tmp=path
        with redirect_stdout(sys.stderr):
            f['cases']['fine']=legacy.run(legacy.compile_reference(),'fine','Litercy','queen',12345,.05,9999)
        for key in ['queen','fine','main']:
            g=f['cases'][key]
            p=g['stats']['p']
            cfg=g['config']
            cutoff=float(run([len(p),0,0,cfg['alpha'],*p])[0])
            cases.append(dict(sample='Guerry',method='inference',x=[cfg['field']],
                options={k:cfg[k] for k in ('alpha','permutations','seed')},
                p=p,cutoff=cutoff,values=[1 if v<=cutoff else 2 if v<=cfg['alpha'] else 3 for v in p]))
        x=['unemprt','lt_high','medinc']
        source_data=(ROOT/'assets/demo/Chicago.geojson').read_bytes()
        rows=json.loads(source_data)['features']
        def z(field):
            v=[r['properties'][field] for r in rows]
            mean=sum(v)/len(v)
            sd=(sum((a-mean)**2 for a in v)/(len(v)-1))**.5
            return [(a-mean)/sd for a in v]
        data=[a for row in zip(*(z(field) for field in x)) for a in row]
        for k,metric,fast in [(3,'euclidean',1),(4,'manhattan',0)]:
            cost,representatives,labels=run([len(rows),k,fast,len(x),metric[0],*data])
            labels=list(map(int,labels.split()))
            centers=list(map(int,representatives.split()))
            order=sorted(range(1,k+1),key=lambda i:-labels.count(i))
            assert len(labels)==len(rows) and len(set(labels))==k and len(set(centers))==k
            cases.append(dict(sample='Chicago',method='pam',x=x,options=dict(k=k,transform='zscore',
                distance=metric,iterations=100,fastSwap='on' if fast else 'off'),
                cost=float(cost),medoids=[centers[j-1] for j in order],values=[order.index(i)+1 for i in labels]))
    return dict(revision=REV,sources=sources,chicago=sha256(source_data).hexdigest(),guerry=f['sourceSHA256'],cases=cases)


if __name__=='__main__':
    print(json.dumps(build(),indent=2,allow_nan=False))
