"""Chicago §19.5. Use independent Queen and projected kNN graphs and linked GeoDa algorithms."""
import json
import subprocess
import sys
from pathlib import Path
import legacy

tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
legacy.require_source('Explore/LocalGearyCoordinator.cpp')
refs=Path(__file__).parent
knn=json.loads((refs/'lisa54-legacy.json').read_text())
joins=json.loads((refs/'lisa88-legacy.json').read_text())
file=legacy.root/'assets/demo/ChicagoSDOH.geojson'
assert legacy.digest(file)==knn['fixture']==joins['fixture']
rows=json.loads(file.read_bytes())['features']
assert knn['keys']==[row['id'] for row in rows]
for name,graph in [('knn',knn['spatial']),('queen',joins['queen'])]:
    with (tmp/(name+'.gal')).open('w') as f:
        print(len(graph),file=f)
        for i,row in enumerate(graph):
            print(i+1,len(row),file=f)
            print(*(j+1 for j in row),file=f)
with (tmp/'data.txt').open('w') as f:
    for row in rows:
        print(*(row['properties'][field] for field in knn['fields']),file=f)
driver=(refs/'legacy.cpp.in').read_text().split('extern "C" int geoda_reference')[0]+r"""
#include "Explore/LocalGearyCoordinator.h"
extern "C" int geoda_reference(int argc,char** argv){
    wxLog::EnableLogging(false);
    const int n=791,reps=99999,seed=123456789;
    std::ifstream src("data.txt");
    std::vector<std::vector<double>> vars(3,std::vector<double>(n));
    for(int i=0;i<n;i++)for(auto& v:vars)src>>v[i];
    if(!src)return 3;
    std::ofstream out("scores.txt");
    out<<std::setprecision(17);
    LisaCoordinator m(wxString::FromUTF8("knn.gal"),n,vars[0],{},0,reps,true,true);
    LocalGearyCoordinator g(wxString::FromUTF8("queen.gal"),n,vars,reps,false,true);
    g.sig_local_geary_vecs[0]=new double[n];
    g.sig_cat_vecs[0]=new int[n];
    for(int i=0,start=0;i<6;i++){
        int end=start+n/6+(i<n%6);
        m.CalcPseudoP_range(start,end-1,seed+start);
        g.CalcPseudoP_range(start,end-1,seed+start);
        start=end;
    }
    for(int i=0;i<n;i++)out<<m.GetClusterIndicators(0)[i]<<" "<<m.GetLocalSignificanceValues(0)[i]
        <<" "<<g.cluster_vecs[0][i]<<" "<<g.sig_local_geary_vecs[0][i]<<"\n";
    out.close();return 0;
}
"""
exe=legacy.compile_reference(driver)
subprocess.run([exe],cwd=tmp,check=True,timeout=300)
lines=[[float(v) for v in line.split()] for line in (tmp/'scores.txt').read_text().splitlines()]
assert len(lines)==791
fields=['moran','geary']
cases={key:dict(quadrant=[int(row[2*j]) for row in lines],p=[row[2*j+1] for row in lines]) for j,key in enumerate(fields)}
def positive(case,cutoff,q=None):
    return {i for i,p in enumerate(case['p']) if p is not None and p<=cutoff and (q is None or case['quadrant'][i]==q)}
for field,key,cutoff,q in [('moran','top',.01,1),('geary','mixed',.01/791,None)]:
    x=positive(cases[field],cutoff,q)
    y=positive(joins['cases'][key],.05)
    print(field,len(x),key,len(y),'both',len(x&y))
report=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
            fixture=legacy.digest(file),fields=knn['fields'],permutations=99999,seed=123456789,ranges=6,cases=cases)
(refs/'quantile-comparison.json').write_text(json.dumps(report,allow_nan=False)+'\n')
