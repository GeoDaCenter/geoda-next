"""Run the pinned GeoDa AZP, AZPTabu and AZPSA on the Chicago teaching extract.

Needs Boost headers (1.90 for the recorded iteration order). No wxWidgets or
live GeoDa checkout modifications. Inputs are raw columns and independently
indexed polygon vertices/segments in source order.
"""
from collections import defaultdict
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'
FIXTURE = (ROOT/'assets/demo/Chicago.geojson').read_bytes()
ROWS = json.loads(FIXTURE)['features']


def neighbors(weights):
    owners = defaultdict(set)
    for i, row in enumerate(ROWS):
        g = row['geometry']
        polygons = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for polygon in polygons:
            for ring in polygon:
                for a, b in zip(ring, ring[1:]):
                    if a == b:
                        continue
                    key = tuple(a) if weights == 'queen' else tuple(sorted((tuple(a), tuple(b))))
                    owners[key].add(i)
    graph = [set() for _ in ROWS]
    for group in owners.values():
        for i in group:
            graph[i].update(group - {i})
    return graph


def canonical(labels):
    lookup = {}
    return [lookup.setdefault(v, len(lookup)+1) for v in labels]


def check(case, result):
    """Require matching objective and exact region membership up to relabelling."""
    labels = result['values']
    graph = neighbors(case['options']['weights'])
    metrics = result['metrics']
    k = case['options']['k']
    if len(labels) != len(graph) or set(labels) != set(range(1, k+1)):
        raise ValueError('AZP lost a region or observation')
    if [labels.count(i+1) for i in range(k)] != metrics['sizes']:
        raise ValueError('AZP region sizes')
    if metrics['sizes'] != sorted(metrics['sizes'], reverse=True):
        raise ValueError('AZP dialog order')
    if not math.isclose(metrics['initialSS'], case['initialSS'], rel_tol=1e-10):
        raise ValueError('AZP construction mismatch')
    for label in range(1, k+1):
        members = {i for i, v in enumerate(labels) if v == label}
        seen = {min(members)}
        todo = list(seen)
        while todo:
            new = (graph[todo.pop()] & members) - seen
            todo.extend(new)
            seen.update(new)
        if seen != members:
            raise ValueError('Disconnected AZP region')
    mismatched = sum(a != b for a, b in zip(canonical(labels), canonical(case['values'])))
    error = abs(metrics['withinSS'] - case['withinSS'])
    ratio = 1 - (case['withinSS'] / ((len(ROWS)-1)*len(case['x'])))
    if mismatched or error > 1e-8 or abs(metrics['betweenRatio']-ratio) > 1e-10:
        raise ValueError(f'AZP differs on {mismatched} canonical labels, SSE delta {error}')
    return dict(mismatched=mismatched, error=error, contiguous=k)


HEADER = r"""
#include <cmath>
#include <algorithm>
#include <queue>
#include <stack>
#include <map>
#include <set>
#include <vector>
#include <iostream>
#include <iomanip>
#include <boost/version.hpp>
struct GalElement {
  std::vector<long> nbrs;
  int Size() {return nbrs.size();}
  const std::vector<long>& GetNbrs() {return nbrs;}
};
struct GenUtils {
  static void DeviationFromMean(int nObs, double* data);
  static bool StandardizeData(int nObs, double* data);
  static bool less_vectors(const std::vector<int>& a,const std::vector<int>& b);
};
"""

MAIN = r"""
int main(){
  int n,m,k,starts,iterations,tabu;
  long long seed;
  std::string method;
  double cooling;
  std::cin>>n>>m>>k>>seed>>starts>>method>>iterations>>tabu>>cooling;
  std::vector<GalElement> w(n);
  std::vector<double*> data(n), dist(n);
  for(int i=0;i<n;i++){
    int count;
    std::cin>>count;
    w[i].nbrs.resize(count);
    for(auto& nb:w[i].nbrs)std::cin>>nb;
    data[i]=new double[m];
    dist[i]=new double[i];
  }
  std::vector<double> col(n);
  for(int j=0;j<m;j++){
    for(auto& v:col) std::cin>>v;
    if(!std::cin || !GenUtils::StandardizeData(n,col.data()))return 2;
    for(int i=0;i<n;i++)data[i][j]=col[i];
  }
  // Unweighted squared Euclidean, the default distance matrix.
  for(int i=0;i<n;i++)for(int j=0;j<i;j++)
    dist[i][j]=DataUtils::EuclideanDistance(data[i],data[j],m,nullptr);
  RawDistMatrix dm(dist.data());
  RegionMaker *a;
  if(method=="tabu")a=new AZPTabu(k,w.data(),data.data(),&dm,n,m,{},tabu,iterations,starts,{},seed);
  else if(method=="sa")a=new AZPSA(k,w.data(),data.data(),&dm,n,m,{},cooling,iterations,starts,{},seed);
  else a=new AZP(k,w.data(),data.data(),&dm,n,m,{},starts,{},seed);
  std::cout<<BOOST_LIB_VERSION<<' '<<std::setprecision(17)
           <<a->GetInitObjectiveFunction()<<' '<<a->GetFinalObjectiveFunction();
  auto final_solution = a->GetResults();
  // Match the DialogTools/AZPDlg.cpp output field rather than seed order.
  int rows = n;
  using wxInt64 = long long;
  SORT_OUTPUT
  for(auto v:clusters) std::cout<<' '<<v;
  std::cout<<std::endl;
  delete a;
  for(int i=0;i<n;i++){delete[] data[i]; delete[] dist[i];}
}
"""


def build():
    files = ('Algorithms/azp.cpp', 'Algorithms/azp.h', 'Algorithms/rng.h',
             'Algorithms/DataUtils.h', 'GenUtils.cpp', 'DialogTools/AZPDlg.cpp')
    source = {name: subprocess.check_output(['git', '-C', ROOT.parent/'geoda', 'show',
                                             REV+':'+name]).decode() for name in files}
    body, header, rng, utils, gen, dialog = source.values()

    def grab(text, start, end):
        i = text.index(start)
        return text[i:text.index(end, i)]

    # Compile original AZP methods verbatim, omitting unrelated Max-p thread pool.
    cpp = HEADER + rng
    for f in ('void GenUtils::DeviationFromMean', 'bool GenUtils::StandardizeData'):
        cpp += grab(gen, f+'(int nObs, double* data)', '\n}') + '\n}\n'
    cpp += grab(gen, 'bool GenUtils::less_vectors(', '\n}') + '\n}\n'
    cpp += grab(utils, 'class DistMatrix', '    static void doubleCenter') + '};\n'
    cpp += grab(header, 'typedef boost::unordered_map<int, boost::unordered_map', 'class MaxpRegionMaker')
    cpp += grab(header, 'class AZP : public RegionMaker', '#endif')
    cpp += grab(body, 'ZoneControl::ZoneControl', 'MaxpRegionMaker::MaxpRegionMaker')
    output = grab(dialog, 'std::vector<std::vector<int> > cluster_ids;', 'for (int i = 1; i < rows; i++) free')
    output += grab(dialog, 'int ncluster = (int)cluster_ids.size();', '// summary')
    cpp += body[body.index('void AZPSA::LocalImproving'):] + MAIN.replace('SORT_OUTPUT',output)
    # Header section containing the AZP types requires the heap adapter.
    cpp = '#include <boost/heap/priority_queue.hpp>\n' + cpp
    selections = [
        dict(k=4, seed=12345),
        dict(k=5, seed=42, weights='rook'),
        dict(k=6, seed=77, starts=4, search='tabu', iterations=25),
        dict(k=5, seed=13, search='sa', cooling=0.8, iterations=3),
    ]
    cases = []
    with TemporaryDirectory() as directory:
        exe = Path(directory)/'azp'
        subprocess.run(['c++', '-I'+os.environ.get('BOOST_INCLUDE', '/opt/homebrew/include'),
                        '-std=c++17', '-fwrapv', '-ffp-contract=off', '-O1', '-x', 'c++',
                        '-', '-o', exe], input=cpp.encode(), check=True)
        for setting in selections:
            options = dict(starts=1, weights='queen', search='azp', tabu=10,
                           cooling=0.85, iterations=50)
            options.update(setting)
            x = ['unemprt','lt_high','medinc']
            graph = neighbors(options['weights'])
            args = [len(graph),len(x)] + [options[key] for key in
                     ('k','seed','starts','search','iterations','tabu','cooling')]
            for row in graph:
                args += [len(row)] + sorted(row)
            for key in x:
                args.extend(r['properties'][key] for r in ROWS)
            output = subprocess.check_output([exe], input=' '.join(map(str,args)),
                                             text=True, timeout=20)
            boost, before, after, *labels = output.split()
            if len(labels) != len(graph):
                raise ValueError('Incomplete AZP result')
            cases.append(dict(x=x, options=options, initialSS=float(before), withinSS=float(after),
                              edges=sum(map(len,graph)), values=list(map(int, labels))))
    return dict(revision=REV, boost=boost, sample='Chicago', fixture=sha256(FIXTURE).hexdigest(),
                files={name:sha256(raw.encode()).hexdigest() for name,raw in source.items()},
                cases=cases)


if __name__ == '__main__':
    print(json.dumps(build(), sort_keys=True, indent=2))
