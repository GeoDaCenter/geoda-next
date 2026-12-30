"""Compile the original GeoDa smoother over MakeCorrAllPairs results from distance_plots.py."""
import json
import os
from pathlib import Path
from subprocess import check_output, run
from tempfile import TemporaryDirectory

base = Path(os.environ.get('GEODA_SOURCE', '../geoda'))
reference = json.loads(Path(__file__).with_name('distance-plots.json').read_text())
fine = reference['correlograms']['fine']
width = fine['maximum'] / fine['bins']
source = ''.join(f'{(i+.5)*width} {y}\n' for i,y in enumerate(fine['avg']))
with TemporaryDirectory() as tmp:
    path = Path(tmp)
    for ext in ('cpp', 'h'):
        filename = 'Lowess.' + ext
        (path / filename).write_bytes(check_output([
            'git','show', reference['revision']+':ShapeOperations/'+filename], cwd=base))
    (path / 'main.cpp').write_text(r"""
#include <vector>
#include <iostream>
#include <iomanip>
#include "Lowess.h"
int main() {
  std::vector<double> xs,ys,out;
  double a,b;
  while(std::cin >> a >> b) {xs.push_back(a);ys.push_back(b);}
  std::cout<<std::setprecision(17);
  for (Lowess smoother:{Lowess(),Lowess(0.6,2,0.12)}) {
    smoother.calc(xs,ys,out);
    for(double y:out)std::cout<<y<<" ";
    std::cout<<"\n";
  }
}
""")
    run(['clang++','-O2','-std=c++17','-I/opt/homebrew/include','main.cpp','Lowess.cpp','-o','ref'],
        cwd=path, check=True)
    result = check_output(['./ref'], input=source, text=True, cwd=path).splitlines()
default, edited = [list(map(float,line.split())) for line in result]
assert len(default)==len(edited)==15 and abs(default[1]-edited[1])>0.05
report = dict(revision=reference['revision'],sha256=reference['sha256'],source=reference['source'],
              default=default,edited=edited,parameters=[[.2,5,.02],[.6,2,.12]])
Path(__file__).with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n')
