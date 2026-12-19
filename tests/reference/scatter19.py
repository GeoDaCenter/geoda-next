"""Oaxaca, Figure 7.11. Regenerate with clang++, Boost and SciPy on macOS.
Extract original SimpleLinearRegression and Lowess; no wxWidgets dependencies.
"""
import json, os, hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import check_output,run
from scipy.stats import f as fisher,linregress

rev='4052f761b8c694d9a40d3902f6bed6c926881c95'
def get(path):
    return check_output(['git','show',rev+':'+path],cwd=os.environ.get('GEODA_SOURCE','../geoda')).decode()

geo=Path('assets/demo/Oaxaca.geojson').read_bytes()
rows=[f['properties'] for f in json.loads(geo)['features']]
# Figure 7.11 is a screenshot, not a list of keys. Read its x scale (8 to 108)
# and use the observed 0.1% grid and published fit to disambiguate the right edge.
data=[(r['ppov_20'],r['pfood_20'],int(35<=r['ppov_20']<=77.3)) for r in rows]
assert len(data)==570 and sum(z for x,y,z in data)==206
header=get('GenUtils.h')
src=get('GenUtils.cpp')
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    for ext in ['h','cpp']:
        (work/('Lowess.'+ext)).write_text(get('ShapeOperations/Lowess.'+ext))
    (work/'main.cpp').write_text('''
#include "Lowess.h"
#include <boost/math/distributions/students_t.hpp>
#include <iostream>
#include <iomanip>
#include <string>
#include <numeric>
#include <cfloat>
#include <algorithm>
'''+header[header.index('struct SimpleLinearRegression {'):header.index('struct AxisScale {')]+
    src[src.index('void SimpleLinearRegression::CalculateRegression'):src.index('std::string SimpleLinearRegression::ToString')]+r'''
int main(){
   double a,b; int selected;
   std::vector<double> x,y; std::vector<int> active, slots;
   while(std::cin>>a>>b>>selected){
       slots.push_back(x.size()); x.push_back(a);y.push_back(b);active.push_back(selected);
   }
   std::cout<<std::setprecision(17);
   for(int g:{-1,1,0}){
      std::vector<double> u,v;
      for(int i:slots)if(g<0||active[i]==g){u.push_back(x[i]);v.push_back(y[i]);}
      double mx=std::accumulate(u.begin(),u.end(),0.)/u.size();
      double my=std::accumulate(v.begin(),v.end(),0.)/v.size();
      double xx=0, yy=0;
      for(double t:u)xx+=(t-mx)*(t-mx);
      for(double t:v)yy+=(t-my)*(t-my);
      SimpleLinearRegression m;
      m.CalculateRegression(u,v,mx,my,xx/u.size(),yy/v.size());
      for(double n:{double(m.n),m.r_squared,m.error_sum_squares,m.alpha,m.std_err_of_alpha,
          m.t_score_alpha,m.p_value_alpha,m.beta,m.std_err_of_beta,m.t_score_beta,m.p_value_beta})
          std::cout<<n<<" ";
      std::cout<<"\n";
   }
   std::stable_sort(slots.begin(),slots.end(),[&](int i,int j){return x[i]<x[j];});
   std::vector<double> xs,ys,fit,out(x.size());
   for(int i:slots){xs.push_back(x[i]);ys.push_back(y[i]);}
   for(double f:{.05,.2,.6,1.}){
       Lowess smooth(f,5,.02);
       smooth.calc(xs,ys,fit);
       for(int i=0;i<slots.size();++i)out[slots[i]]=fit.at(i);
       for(double v:out)std::cout<<v<<" ";
       std::cout<<"\n";
   }
}''')
    run(['clang++','-O2','-std=c++17','-I/opt/homebrew/include','main.cpp','Lowess.cpp','-o','ref'],cwd=work,check=True)
    lines=check_output(['./ref'],text=True,cwd=work,input=''.join(f'{x} {y} {z}\n' for x,y,z in data)).splitlines()
models={}
for g,key,line in zip([-1,1,0],['full','selected','other'],lines):
    a=list(map(float,line.split()))
    x,y=zip(*[(x,y) for x,y,z in data if g<0 or z==g])
    ref=linregress(x,y)
    assert abs(a[7]-ref.slope)<1e-11 and abs(a[10]-ref.pvalue)<1e-11
    def coef(i):return dict(zip(['value','se','t','p'],a[i:i+4]))
    models[key]=dict(n=int(a[0]),r2=a[1],sse=a[2],intercept=coef(3),slope=coef(7))
sse=models['selected']['sse']+models['other']['sse']
ratio=(models['full']['sse']/sse-1)*283
p=fisher.sf(ratio,2,566)
assert round(ratio,4)==3.2539 and round(p,4)==.0393
expected=dict(revision=rev,sha256=hashlib.sha256(geo).hexdigest(),models=models,chow=dict(f=ratio,p=p,df=566),
              curves={name:list(map(float,line.split())) for name,line in zip(['0.05','0.2','0.6','1'],lines[3:])})
assert all(len(v)==570 for v in expected['curves'].values())
Path('tests/reference/scatter19-legacy.json').write_text(json.dumps(expected,allow_nan=False)+'\n')
print(models['selected'],expected['chow'])
