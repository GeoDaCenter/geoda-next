"""Original GeoDa DBSCAN / HDBSCAN audit for Vol I Figures 20.5–6 and 20.22.

Run from a GeoDa Next checkout alongside the original geoda repository.
Only the compiler's temporary directory and the reference JSON are written.
"""
import hashlib
import json
import shlex
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
OLD = ROOT.parent/'geoda'
DRIVER = r"""
#include <iostream>
#include <iomanip>
#include <vector>
#include <set>
#include "Algorithms/cluster.h"
#include "Algorithms/pam.h"
#include "Algorithms/dbscan.h"
#include "Algorithms/hdbscan.h"

template<class T> void output(const T &a) {
    for (auto value : a) std::cout << value << " ";
    std::cout << "\n";
}

int main() {
    int n, k, size;
    double eps;
    std::cin >> n >> k >> size >> eps;
    std::vector<double*> data(n);
    for (auto &row : data) {
        row = new double[2];
        std::cin >> row[0] >> row[1];
    }
    if (!std::cin) return 1;
    std::cout << std::setprecision(17);
    auto core = Gda::HDBScan::ComputeCoreDistance(data.data(), n, 2, k, 'e');
    output(core);
    if (size == 0) {
        DBSCAN db(k, eps, (const double**)data.data(), n, 2, 2);
        output(db.getResults());
    } else {
        int valid[] = {1, 1};
        std::vector<int*> mask(n, valid);
        double w[] = {1., 1.};
        RawDistMatrix dist(distancematrix(n, 2, data.data(), mask.data(), w, 'e', 0));
        std::vector<bool> missing(n,false);
        Gda::HDBScan fit(size, k, 1, false, false, n, 2, &dist, core, missing);
        output(fit.labels);
    }
    for (auto row : data) delete[] row;
}
"""


def estimate(program, file, x, y, params):
    raw = (ROOT/'assets/demo'/(file+'.geojson')).read_bytes()
    rows = [f['properties'] for f in json.loads(raw)['features']]
    points = [p[key] for p in rows for key in (x, y)]
    args = ' '.join(map(str, [len(rows), *params, *points]))
    radii, labels = subprocess.check_output([program], text=True, input=args).splitlines()
    source = list(map(int,labels.split()))
    # The UI names clusters by size, ties by first record in source order.
    groups = sorted(set(source)-{-1},key=lambda g:(-source.count(g), source.index(g)))
    return dict(sha256=hashlib.sha256(raw).hexdigest(), core=list(map(float,radii.split())),
                values=[0 if g==-1 else groups.index(g)+1 for g in source])


def main():
    ref = dict(revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip())
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        (work/'main.cpp').write_text(DRIVER)
        flags = shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'], text=True))
        subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include','main.cpp',
                        OLD/'Algorithms/cluster.cpp',OLD/'Algorithms/dbscan.cpp',OLD/'Algorithms/hdbscan.cpp',
                        *sorted((OLD/'kNN').glob('*.cpp')),*flags,'-lboost_thread','-o','driver'],cwd=work,check=True)
        ref['nine'] = estimate(work/'driver','Prim49','X','Y',[4,0,20])
        ref['banks'] = estimate(work/'driver','ItalyBanks','COORD_X','COORD_Y',[10,10,0])
    for name in ['nine','banks']:
        v = ref[name]['values']
        print(name, len(v), {g:v.count(g) for g in sorted(set(v))})
    Path(__file__).with_name('density51-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()
