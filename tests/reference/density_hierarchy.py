"""Vol I §20.4–20.5. Compile the original GeoDa HDBSCAN and inspect the
raw condensed tree and its pre-selection stability, with tied MST edges.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import json
import shlex
import subprocess

from density_reachability import ROOT, OLD, DRIVER

OUTPUT = """
        for (auto e : fit.mst_edges)
            std::cout << e->orig << " " << e->dest << " " << e->length << " ";
        std::cout << "\\n";
        for (auto &row : fit.condensed_tree)
            std::cout << row->parent << " " << row->child << " " << row->lambda_val << " " << row->child_size << " ";
        std::cout << "\\n";
        auto mass = fit.compute_stability(fit.condensed_tree);
        for (size_t i=0; i<mass.size(); i++) std::cout << mass.at(n+i) << " ";
        std::cout << "\\n";
"""


def main():
    raw = (ROOT/'assets/demo/Prim49.geojson').read_bytes()
    points = [v for f in json.loads(raw)['features'] for v in f['geometry']['coordinates']]
    result = dict(revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),
                  sha256=hashlib.sha256(raw).hexdigest())
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        (work/'main.cpp').write_text(DRIVER.replace('output(fit.labels);','output(fit.labels);'+OUTPUT))
        flags = shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'],text=True))
        subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include','main.cpp',
                        OLD/'Algorithms/cluster.cpp',OLD/'Algorithms/dbscan.cpp',OLD/'Algorithms/hdbscan.cpp',
                        *sorted((OLD/'kNN').glob('*.cpp')),*flags,'-lboost_thread','-o','driver'],cwd=work,check=True)
        for key,k in [('pair',2),('four',4)]:
            text=' '.join(map(str,[9,k,2,0,*points]))
            rows = subprocess.check_output([work/'driver'],text=True,input=text).splitlines()
            core,raw_ids,edges,condensed,mass = [list(map(float,r.split())) for r in rows]
            groups = sorted(set(raw_ids)-{-1},key=lambda g:(-raw_ids.count(g),raw_ids.index(g)))
            result[key] = dict(core=core,values=[0 if v<0 else groups.index(v)+1 for v in raw_ids],
                edges=[edges[i:i+3] for i in range(0,len(edges),3)],
                condensed=[condensed[i:i+4] for i in range(0,len(condensed),4)],mass=mass)
            print(key,result[key]['values'],mass)
    Path(__file__).with_name('density56-legacy.json').write_text(json.dumps(result,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()
