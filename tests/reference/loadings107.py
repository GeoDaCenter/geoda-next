"""II Fig. 6.12: compare GeoDa float Eigen SVD and NumPy double SVD.
Orient each loading vector by the positive anchor named in the book.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import json,subprocess,os
import numpy as np

here=Path(__file__).resolve().parent
root=here.parents[1]
legacy=root.parent/'geoda'
source=(root/'assets/demo/ChicagoSDOH.geojson').read_bytes()
meta=json.loads((here/'partition18-legacy.json').read_bytes())
assert sha256(source).hexdigest()==meta['sha256']
subprocess.run(['git','-C',legacy,'diff','--exit-code',meta['revision'],'--','Algorithms/pca.cpp','Algorithms/pca.h'],check=True)
fields=meta['fields']
anchors=['EP_MINRTY','EP_LIMENG','Ovr6514P','HealthLit']
raw=np.array([[f['properties'][k] for k in fields] for f in json.loads(source)['features']])
z=(raw-raw.mean(axis=0))/raw.std(axis=0,ddof=1)
n,p=z.shape
assert n==791 and p==16
cxx=r"""
#include "pca.h"
#include <iostream>
#include <iomanip>
int main(){
    int n,p; std::cin>>n>>p;
    std::vector<double> rows(n*p);
    std::vector<double*> view;
    for(auto& x:rows)std::cin>>x;
    if(!std::cin)return 2;
    for(int i=0;i<n;i++)view.push_back(rows.data()+i*p);
    Pca pca(view.data(),n,p);
    if(pca.CalculateSVD()!=0)return 3;
    std::cout<<std::setprecision(16)<<pca.kaiser()<<" ";
    for(auto v:pca.prop_of_var())std::cout<<v<<" ";
    for(int i=0;i<p;i++)for(int j=0;j<4;j++)std::cout<<pca.eigen_vectors(i,j)<<" ";
    auto scores=pca.scores();
    for(int i=0;i<n;i++)for(int j=0;j<4;j++)std::cout<<scores[i*p+j]<<" ";
}
"""
with TemporaryDirectory() as tmp:
    exe=Path(tmp)/'pca'
    alg=legacy/'Algorithms'
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(alg),'-I'+os.getenv('EIGEN_INCLUDE','/opt/homebrew/include/eigen3'),
        '-x','c++','-',alg/'pca.cpp','-o',exe],input=cxx,text=True,check=True)
    raw=np.fromstring(subprocess.check_output([exe],input=' '.join(map(str,[n,p,*z.flat])),text=True),sep=' ')
kaiser=int(raw[0])
assert kaiser==4
cpp=raw[1+p:1+p+4*p].reshape(p,4).T
observed=raw[1+p+4*p:].reshape(n,4).T
_,s,basis=np.linalg.svd(z,full_matrices=False)
def orientation(v):
    return np.array([np.sign(row[fields.index(anchor)]) for anchor,row in zip(anchors,v)])[:,None]
cpp_sign=orientation(cpp)
coefficients=basis[:4]*orientation(basis)
scores=coefficients@z.T
strong=lambda v:[[name for name,x in zip(fields,row) if abs(x)>.30] for row in v]
assert strong(cpp)==strong(coefficients)
out=dict(sha256=meta['sha256'],revision=meta['revision'],fields=fields,anchors=anchors,kaiser=kaiser,
         cpp=dict(proportion=raw[1:5].tolist(),loadings=(cpp*cpp_sign).tolist(),scores=(observed*cpp_sign).tolist()),
         double=dict(proportion=(s*s/sum(s*s))[:4].tolist(),loadings=coefficients.tolist()),
         strong=strong(cpp))
print('Max deviations', np.max(abs(cpp*cpp_sign-coefficients)),np.max(abs(observed*cpp_sign-scores)))
print(out['strong'])
(here/'loadings107-legacy.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
