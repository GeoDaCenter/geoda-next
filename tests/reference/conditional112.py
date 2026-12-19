"""Exercise the original GeoDa LOWESS implementation on Figure 8.16 cells."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import tempfile

from rates import ROOT, REV, original


def generate(folder):
    raw=(ROOT/'assets/demo/Oaxaca.geojson').read_bytes()
    rows=[f['properties'] for f in json.loads(raw)['features']]
    z=sorted(r['ALTID'] for r in rows)
    assert len(rows)==570 and z[189:191]==[1414,1414] and z[379:381]==[1806,1807]
    groups=[]
    for row in range(3):
        for col in range(2):
            groups.append([i for i,r in enumerate(rows) if r['pch12']==col and
                           (2 if r['ALTID']<1414 else 1 if r['ALTID']<=1806 else 0)==row])
    assert list(map(len,groups))==[109,81,46,145,64,125]
    view=original('Explore/ConditionalScatterPlotView.cpp').decode()
    cache=original('ShapeOperations/SmoothingUtils.cpp').decode()
    assert 'SmoothingUtils::UpdateLowessCacheForTime' in view and 'lowess.calc(lce->X_srt, lce->Y_srt, lce->YS_srt)' in cache
    sort='std::sort(Xpairs.begin(), Xpairs.end(), Gda::dbl_int_pair_cmp_less);'
    assert sort in cache
    source=original('GenUtils.cpp').decode()
    start=source.index('bool Gda::dbl_int_pair_cmp_less(')
    comparator=source[start:source.index('\n}',start)+2].replace('Gda::','')
    for filename in ['Lowess.cpp','Lowess.h']:
        (folder/filename).write_bytes(original('ShapeOperations/'+filename))
    program="""
#include <vector>
#include <algorithm>
#include <iomanip>
#include <iostream>
#include "Lowess.h"
namespace Gda {
using dbl_int_pair_type=std::pair<double,int>;
"""+comparator+"""
}
int main(){
    std::vector<Gda::dbl_int_pair_type> Xpairs;
    std::vector<double> X,Y,X_srt,Y_srt,YS_srt;
    double x,y;
    while(std::cin>>x>>y){
        Xpairs.emplace_back(x,X.size());
        X.push_back(x);
        Y.push_back(y);
    }
    """+sort+"""
    std::cout<<std::setprecision(17);
    for(const auto& row:Xpairs){
        X_srt.push_back(row.first);
        Y_srt.push_back(Y[row.second]);
    }
    for(Lowess lowess:{Lowess(),Lowess(.6,2,.12)}){
        lowess.calc(X_srt,Y_srt,YS_srt);
        std::vector<double> curve(Xpairs.size());
        for(size_t j=0;j<curve.size();++j)curve[Xpairs[j].second]=YS_srt[j];
        for(double value:curve)std::cout<<value<<" ";
        std::cout<<"\\n";
    }
}
"""
    (folder/'main.cpp').write_text(program)
    subprocess.run(['clang++','-O2','-std=c++17','-I/opt/homebrew/include','main.cpp','Lowess.cpp','-o','reference'],
                   cwd=folder,check=True)
    cells=[]
    for slots in groups:
        inputs=''.join(f"{rows[i]['peduc_20']} {rows[i]['pfood_20']}\n" for i in slots)
        curves=subprocess.check_output(['./reference'],input=inputs,text=True,cwd=folder).splitlines()
        default,edited=[list(map(float,line.split())) for line in curves]
        assert len(default)==len(edited)==len(slots)
        cells.append(dict(slots=slots,default=default,edited=edited))
    return dict(fixture=sha256(raw).hexdigest(),revision=REV,cells=cells)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        print(json.dumps(generate(Path(tmp)),separators=(',',':'),allow_nan=False))
