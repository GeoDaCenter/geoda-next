"""Compare constrained Chicago regions with GeoDa 4052f761's actual AZP implementations.

The AZP dialog exposes count/sum minima. The underlying GeoDa ZoneControl
also accepts upper limits. For the paired bounds we use half-integers in
its strict move tests, exactly equivalent to inclusive limits on these
integer columns. Record the C++ inputs separately from the UI options.
"""
import json
import math
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import azp
import azp_initial_labels


def driver():
    cpp, files = azp_initial_labels.driver()
    # Add input only. Keep GeoDa's search, ZoneControl, and dialog output unchanged.
    cpp = cpp.replace("RegionMaker *a;", """
    int count_controls;
    std::cin >> count_controls;
    std::vector<ZoneControl> controls;
    for (int i=0; i<count_controls; i++) {
        int lower;
        double limit;
        std::cin >> lower >> limit;
        std::vector<double> weights(n);
        for (double& v : weights) std::cin >> v;
        ZoneControl z(weights);
        z.AddControl(ZoneControl::SUM, lower ? ZoneControl::MORE_THAN : ZoneControl::LESS_THAN, limit);
        controls.push_back(z);
    }
    if (!std::cin) return 4;
    RegionMaker *a;""")
    assert cpp.count("n,m,{},") == 3
    cpp = cpp.replace("n,m,{},", "n,m,controls,")
    cpp = cpp.replace("auto final_solution = a->GetResults();",
                      "if (!a->IsSatisfyControls()) return 5; auto final_solution = a->GetResults();")
    return cpp, files


def settings(**params):
    return dict(dict(k=4, seed=12345, starts=1, search="azp", weights="queen", transform="zscore",
                     tabu=10, cooling=0.85, iterations=50, initialField="",
                     minSize=1, boundField="", bound=0, maxSize=0, upperField="", upperBound=0), **params)


def values(name):
    return [r["properties"][name] for r in azp.ROWS] if name else [1]*len(azp.ROWS)


def controls(o):
    limits = []
    # CheckRemove in GeoDa for a raw lower threshold has a different
    # equality rule than SatisfyLowerBound. Paired limits use integral
    # attributes, eliminating any ambiguity at either boundary.
    offset = 0.5 if o['maxSize'] or o['upperBound'] else 0
    if o['minSize'] > 1:
        limits.append((1, o['minSize']-offset, ''))
    if o['bound'] > 0:
        limits.append((1, o['bound']-offset, o['boundField']))
    if o['maxSize'] > 0:
        limits.append((0, o['maxSize']+offset, ''))
    if o['upperBound'] > 0:
        limits.append((0, o['upperBound']+offset, o['upperField']))
    return limits


def execute(exe, options):
    x = ['unemprt', 'lt_high', 'medinc']
    graph = azp.neighbors(options['weights'])
    args = [len(graph), len(x)] + [options[key] for key in
            ('k', 'seed', 'starts', 'search', 'iterations', 'tabu', 'cooling')]
    for row in graph:
        args += [len(row)] + sorted(row)
    for key in x:
        args.extend(values(key))
    initial = options["initialField"]
    seeds = [int(v) for v in values(initial)] if initial else []
    limits = controls(options)
    args.extend([len(seeds), *seeds, len(limits)])
    for lower, limit, field in limits:
        column = values(field)
        assert all(int(v)==v for v in column)
        args.extend([lower, limit, *column])
    output = subprocess.check_output([exe], input=' '.join(map(str, args)), text=True, timeout=5)
    boost, before, after, *labels = output.split()
    assert len(labels)==len(graph)
    return boost, dict(sample='Chicago', fixture=azp.sha256(azp.FIXTURE).hexdigest(), x=x, options=options,
                       controls=limits, initialSS=float(before), withinSS=float(after),
                       edges=sum(map(len, graph)), values=list(map(int, labels)))


def compile_driver(exe):
    cpp, files = driver()
    subprocess.run(['c++', '-I' + os.environ.get('BOOST_INCLUDE', '/opt/homebrew/include'),
                    '-std=c++17', '-fwrapv', '-ffp-contract=off', '-O1', '-x', 'c++',
                    '-', '-o', exe], input=cpp.encode(), check=True)
    return files

def check(case, result):
    """Recompute bounds, connectivity, within-region SSE and exact membership."""
    verified = azp_initial_labels.check(case, result)
    o = case['options']
    if [list(c) for c in controls(o)] != [list(c) for c in case['controls']]:
        raise ValueError("Altered C++ constraint thresholds")
    labels = result['values']
    groups = [[i for i, r in enumerate(labels) if r == j] for j in range(1, o['k']+1)]
    if any(len(g) < o['minSize'] or (o['maxSize'] and len(g) > o['maxSize']) for g in groups):
        raise ValueError("AZP region size constraint")
    for name, field, limit, lower in [('lowerSums', o['boundField'], o['bound'], True),
                                      ('upperSums', o['upperField'], o['upperBound'], False)]:
        if limit:
            column = values(field)
            sums = [sum(column[i] for i in g) for g in groups]
            if result['metrics'][name] != sums or any((v < limit if lower else v > limit) for v in sums):
                raise ValueError("AZP region attribute sum constraint")
            verified[name] = sums
    within = 0
    for field in case['x']:
        column = values(field)
        mean = math.fsum(column) / len(column)
        variance = math.fsum((v-mean)**2 for v in column)/(len(column)-1)
        for g in groups:
            center = math.fsum(column[i] for i in g) / len(g)
            within += math.fsum((column[i]-center)**2 for i in g)/variance
    if abs(within-result['metrics']['withinSS']) > 1e-9:
        raise ValueError('Independent AZP objective')
    return dict(verified, independentSS=within)


def build():
    plans = [
        settings(minSize=4, boundField='medinc', bound=200000),
        settings(minSize=5, maxSize=26, boundField='medinc', bound=200000,
                 upperField='medinc', upperBound=1830000),
        settings(minSize=4, maxSize=30, boundField='medinc', bound=200000,
                 upperField='med_rent', upperBound=30000, search='tabu', iterations=12),
        settings(minSize=5, maxSize=26, boundField='medinc', bound=200000,
                 upperField='medinc', upperBound=1820000, search='sa', iterations=3, weights='rook'),
        settings(minSize=1, maxSize=72, boundField='medinc', bound=20000,
                 upperField='medinc', upperBound=4130000, initialField='ogc_fid'),
    ]
    with TemporaryDirectory() as directory:
        exe = Path(directory) / 'azp12'
        files = compile_driver(exe)
        cases = []
        for plan in plans:
            boost, case = execute(exe, plan)
            cases.append(case)
    return dict(revision=azp.REV, boost=boost, files=files, cases=cases)


if __name__ == '__main__':
    print(json.dumps(build(), sort_keys=True, indent=2, allow_nan=False))
