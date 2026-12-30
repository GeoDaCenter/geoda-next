"""Regenerate the additional GeoDa AZP fixtures using the pinned legacy code.

The M10 harness passes empty initial labels. Here the only driver change is
reading an integer seed column and forwarding it to the AZP constructor.
"""
from contextlib import contextmanager
from hashlib import sha256
import json
import os
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path

import azp


@contextmanager
def fixture(sample):
    data = (azp.ROOT / 'assets/demo' / (sample + '.geojson')).read_bytes()
    previous = azp.ROWS
    azp.ROWS = json.loads(data)['features']
    try:
        yield sha256(data).hexdigest()
    finally:
        azp.ROWS = previous


def check(case, result):
    with fixture(case['sample']) as digest:
        if case['fixture'] != digest:
            raise ValueError('Changed AZP sample')
        if case['values'] != result['values']:
            raise ValueError('Different saved AZP region numbers')
        return azp.check(case, result)


def driver():
    files = ('Algorithms/azp.cpp', 'Algorithms/azp.h', 'Algorithms/rng.h',
             'Algorithms/DataUtils.h', 'GenUtils.cpp', 'DialogTools/AZPDlg.cpp')
    source = {name: subprocess.check_output(['git', '-C', azp.ROOT.parent / 'geoda', 'show',
                                             azp.REV + ':' + name]).decode() for name in files}
    body, header, rng, utils, gen, dialog = source.values()

    def grab(text, start, end):
        i = text.index(start)
        return text[i:text.index(end, i)]

    cpp = '#include <boost/heap/priority_queue.hpp>\n' + azp.HEADER + rng
    for f in ('void GenUtils::DeviationFromMean', 'bool GenUtils::StandardizeData'):
        cpp += grab(gen, f + '(int nObs, double* data)', '\n}') + '\n}\n'
    cpp += grab(gen, 'bool GenUtils::less_vectors(', '\n}') + '\n}\n'
    cpp += grab(utils, 'class DistMatrix', '    static void doubleCenter') + '};\n'
    cpp += grab(header, 'typedef boost::unordered_map<int, boost::unordered_map', 'class MaxpRegionMaker')
    cpp += grab(header, 'class AZP : public RegionMaker', '#endif')
    cpp += grab(body, 'ZoneControl::ZoneControl', 'MaxpRegionMaker::MaxpRegionMaker')
    cpp += body[body.index('void AZPSA::LocalImproving'):]
    output = grab(dialog, 'std::vector<std::vector<int> > cluster_ids;', 'for (int i = 1; i < rows; i++) free')
    output += grab(dialog, 'int ncluster = (int)cluster_ids.size();', '// summary')
    main = azp.MAIN.replace('SORT_OUTPUT', output).replace('RegionMaker *a;', '''
  int count;
  std::cin >> count;
  std::vector<int> initial(count);
  for (auto& v : initial) std::cin >> v;
  if (!std::cin) return 3;
  RegionMaker *a;''').replace('starts,{},seed', 'starts,initial,seed')
    return cpp + main, {name: sha256(raw.encode()).hexdigest() for name, raw in source.items()}


def build():
    cases = []
    cpp, files = driver()
    with TemporaryDirectory() as directory:
        exe = Path(directory) / 'azp11'
        subprocess.run(['c++', '-I' + os.environ.get('BOOST_INCLUDE', '/opt/homebrew/include'),
                        '-std=c++17', '-fwrapv', '-ffp-contract=off', '-O1', '-x', 'c++',
                        '-', '-o', exe], input=cpp.encode(), check=True)
        for sample, x, k, seed, initial in [
            ('Chicago', ['unemprt', 'lt_high', 'medinc'], 4, 12345, 'ogc_fid'),
            ('Counties', ['hr90', 'ue90', 'rd90'], 8, 12345, ''),
        ]:
            options = dict(k=k, seed=seed, starts=1, weights='queen', search='azp', tabu=10,
                           cooling=0.85, iterations=50, initialField=initial)
            with fixture(sample) as digest:
                graph = azp.neighbors(options['weights'])
                args = [len(graph), len(x)] + [options[key] for key in
                        ('k', 'seed', 'starts', 'search', 'iterations', 'tabu', 'cooling')]
                for row in graph:
                    args += [len(row)] + sorted(row)
                for key in x:
                    args.extend(r['properties'][key] for r in azp.ROWS)
                seeds = [int(r['properties'][initial]) for r in azp.ROWS] if initial else []
                args.extend([len(seeds), *seeds])
                output = subprocess.check_output([exe], input=' '.join(map(str, args)),
                                                 text=True, timeout=90)
                boost, before, after, *labels = output.split()
                if len(labels) != len(graph):
                    raise ValueError('Incomplete AZP result')
                cases.append(dict(sample=sample, fixture=digest, x=x, options=options, initialSS=float(before),
                                  withinSS=float(after), edges=sum(map(len, graph)), values=list(map(int, labels))))
    return dict(revision=azp.REV, boost=boost, files=files, cases=cases)


if __name__ == '__main__':
    print(json.dumps(build(), sort_keys=True, indent=2))
