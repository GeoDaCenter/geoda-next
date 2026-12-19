"""II §12.4. Apply the original GeoDa rate formula to Ceará's original
and pooled counts. The chapter motivates this exercise without printing values."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib,json,subprocess

here=Path(__file__).resolve().parent
root=here.parents[1]
ref=json.loads((here/'validity22-legacy.json').read_text())
source=root/'assets/demo/Ceara.geojson'
assert hashlib.sha256(source.read_bytes()).hexdigest()==ref['sha256']
rows=[f['properties'] for f in json.loads(source.read_bytes())['features']]
old=root.parent/'geoda'
file=Path('ShapeOperations/RateSmoothing.cpp')
subprocess.run(['git','-C',old,'diff','--exit-code',ref['revision'],'--',file],check=True)
cpp=(old/file).read_text()
start=cpp.index('bool GdaAlgs::RateSmoother_RawRate(')
driver="""#include <iostream>
#include <vector>
#include <iomanip>
namespace GdaAlgs { bool RateSmoother_RawRate(int,double*,double*,double*,std::vector<bool>&); }
"""+cpp[start:cpp.index('\n}',start)+2]+"""
int main(){
    int n;std::cin>>n;
    std::vector<double> b(n),e(n),rate(n);
    std::vector<bool> missing(n);
    for(int i=0;i<n;i++)std::cin>>e[i]>>b[i];
    if(GdaAlgs::RateSmoother_RawRate(n,b.data(),e.data(),rate.data(),missing))return 2;
    for(double x:rate)std::cout<<std::setprecision(17)<<x*100000<<' ';
}
"""
with TemporaryDirectory() as tmp:
    path=Path(tmp)/'raw'
    subprocess.run(['clang++','-x','c++','-std=c++17','-','-o',path],text=True,input=driver,check=True)
    def aggregate(members):
        e=sum(rows[i]['zik_1q'] for i in members)
        b=sum(rows[i]['pop_zikv'] for i in members)
        return [e,b]
    def compare(labels):
        groups=[]
        for v in sorted(set(labels)):
            slots=[i for i,g in enumerate(labels) if g==v]
            groups.append([slots,*aggregate(slots)])
        inp=[str(len(groups))]+[str(x) for _,e,b in groups for x in (e,b)]
        rates=subprocess.check_output([path],input=' '.join(inp),text=True).split()
        assert len(rates)==len(groups)
        return [[*r,float(v)] for r,v in zip(groups,rates)]
    n=len(rows)
    cases={id:compare(ref['cases'][id]['labels']) for id in ['schc','skater','redcap']}
    cases['raw']=compare(range(n))
    cases['overall']=compare([0]*n)
    assert max(abs(r[-1]-v['inc_zik_1q']) for r,v in zip(cases['raw'],rows))<.005
    print(cases['overall'][0][1:])
    out=dict(cases=cases,revision=ref['revision'],sha256=ref['sha256'])
    (here/'pooled131-legacy.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
