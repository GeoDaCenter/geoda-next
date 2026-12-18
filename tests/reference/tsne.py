"""Replay GeoDa's single-thread t-SNE at a fixed revision on Chicago.

The original code uses the host's rand(), exp and log. This frozen reference
targets macOS and pins one lane and no FMA contraction. No C++ is linked to
either GeoDa Next runtime. Requires clang++, wx-config and Homebrew Boost.
"""
import hashlib
import json
import math
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'
DATA = ROOT / 'assets/demo/Chicago.geojson'
FIELDS = ['unemprt', 'lt_high', 'medinc']
DRIVER = r"""
#include <cmath>
#include <cfloat>
#include <iostream>
#include <iomanip>
#include "tsne.h"
int main() {
    int n, d, iterations, change;
    unsigned seed;
    double p, theta, rate, cost;
    std::cin >> n >> d >> p >> theta >> iterations >> change >> seed >> rate;
    std::vector<double> x(n*d), y(2*n);
    for (auto& a:x) std::cin >> a;
    if (!std::cin) return 2;
    TSNE run(x.data(), n, d, y.data(), 2, p, theta, 1, iterations, change,
             seed, false, 0, 12, rate, &cost);
    run.set_speed(0);
    boost::lockfree::queue<int> queue(iterations+1);
    std::vector<std::string> log;
    std::vector<std::vector<double>> result(iterations);
    run.run(queue, log, result);
    std::cout << std::setprecision(17) << cost << '\n';
    for (const auto& frame : {result.front(), result.back()}) {
        for (auto f:frame) std::cout << f << ' ';
        std::cout << '\n';
    }
}
"""


def standardized():
    cols = []
    rows = json.loads(DATA.read_bytes())['features']
    for field in FIELDS:
        col = [r['properties'][field] for r in rows]
        center = sum(col) / len(col)
        sd = math.sqrt(sum((x-center)**2 for x in col)/(len(col)-1))
        cols.append([(x-center)/sd for x in col])
    return list(zip(*cols))


def neighbors(points):
    return [set(sorted((j for j in range(len(points)) if j != i),
                       key=lambda j: math.dist(row, points[j]))[:5])
            for i, row in enumerate(points)]


def overlap(a, b):
    return sum(len(s&t) for s,t in zip(neighbors(a), neighbors(b)))/(5*len(a))


def adjust_math(work, variant):
    """Control arithmetic or self interaction. Never use this variant as the legacy baseline."""
    (work/'Cargo.toml').write_text("""
[package]
name = "tsne_scalar"
version = "0.0.1"
edition = "2021"

[lib]
path = "scalar.rs"
crate-type = ["staticlib"]

[dependencies]
libm = {version = "=0.2.16", default-features = false}
""")
    (work/'scalar.rs').write_text("""
#[no_mangle]
pub extern "C" fn scalar_exp(x:f64) -> f64 { libm::exp(x) }
#[no_mangle]
pub extern "C" fn scalar_log(x:f64) -> f64 { libm::log(x) }
""")
    subprocess.run(['bash',ROOT/'tools/cargo.sh','build','--offline','--release',
                    '--manifest-path',work/'Cargo.toml','--target-dir',work/'target'],check=True)
    source = work/'tsne.cpp'
    cpp = source.read_text()
    declarations = 'extern "C" double scalar_exp(double);\nextern "C" double scalar_log(double);\n'
    cpp = declarations + cpp.replace('exp(', 'scalar_exp(').replace('log(', 'scalar_log(')
    # Shift distances before exponentiation to avoid underflow, an algebraic
    # identity after row normalization. Align entropy multiplication order.
    cpp = cpp.replace('scalar_exp(-beta * distances[m + 1])',
                      'scalar_exp(-beta * (distances[m + 1] - distances[1]))')
    cpp = cpp.replace('beta * (distances[m + 1] * cur_P[m])',
                      'beta * (distances[m + 1] - distances[1]) * cur_P[m]')
    source.write_text(cpp)
    if variant == 'excludeSelf':
        tree = work/'splittree.cpp'
        tree.write_text(tree.read_text().replace('is_leaf || m / sqrt(D) < theta',
            'is_leaf || (!boundary.containsPoint(data + ind) && m / sqrt(D) < theta)'))
    return [work/'target/release/libtsne_scalar.a']


def generate(control=False):
    x = standardized()
    files = {}
    cases = []
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        for name in ['tsne.cpp','tsne.h','splittree.cpp','splittree.h','vptree.h']:
            content = subprocess.check_output(
                ['git','-C',ROOT.parent/'geoda','show',REV+':Algorithms/'+name])
            (work/name).write_bytes(content)
            files[name] = hashlib.sha256(content).hexdigest()
        (work/'main.cpp').write_text(DRIVER)
        libs = adjust_math(work, control) if control else []
        def flags(*args):
            return shlex.split(subprocess.check_output(['wx-config', *args], text=True))
        subprocess.run(['clang++','-std=c++17','-O2','-ffp-contract=off','-I/opt/homebrew/include',
                        *flags('--cxxflags'), 'main.cpp','tsne.cpp','splittree.cpp',
                        *flags('--libs','base'), '-lboost_thread', *libs, '-o','tsne'],cwd=work,check=True)
        for p,theta,count,change,seed,rate in [(5,0,400,50,12345,8), (10,0.5,500,100,42,12),
                                              (15,0.5,500,250,12345,200)]:
            options = dict(perplexity=p, theta=theta, iterations=count, learningRate=rate,
                           momentum=0.5, finalMomentum=0.8, switch=change, seed=seed)
            data = [len(x),len(FIELDS),p,theta,count,change,seed,rate] + [a for row in x for a in row]
            out = subprocess.check_output([work/'tsne'],input=' '.join(map(str,data)),text=True)
            cost, first, final = out.splitlines()
            def parse(frame):
                v = list(map(float, frame.split()))
                if len(v) != 2*len(x):
                    raise ValueError('Incomplete t-SNE reference')
                return [v[i:i+2] for i in range(0,len(v),2)]
            points = parse(final)
            cases.append(dict(x=FIELDS, options=options, first=parse(first), points=points,
                              metrics=dict(kl=float(cost),overlap=overlap(x,points),iterations=count)))
    return dict(revision=REV,files=files,fixture=hashlib.sha256(DATA.read_bytes()).hexdigest(),
                sample='Chicago',cases=cases)


def coordinate_hash(points):
    """Little-endian f64 pairs, independent of JSON serialization."""
    import struct
    packed = b''.join(struct.pack('<dd', *p) for p in points)
    return hashlib.sha256(packed).hexdigest()


def controls():
    """Supplementary experiment. Both variants modify temporary C++ files."""
    result = dict(revision=REV, fixture=hashlib.sha256(DATA.read_bytes()).hexdigest(),
                  diagnostic='Modified GeoDa source, separate from unmodified tsne-legacy.json',
                  arithmetic='Rust libm for exp/log, stabilized conditional weights and entropy',
                  excludeSelf='Arithmetic control plus opening cells containing the current point')
    for key in ['arithmetic', 'excludeSelf']:
        control = generate(key)
        result[key+'Cases'] = [
            dict(options=c['options'], metrics=c['metrics'],
                 firstSHA256=coordinate_hash(c['first']), pointsSHA256=coordinate_hash(c['points']))
            for c in control['cases']]
    return result


def objective(x, y, options):
    """Recompute sparse P, Q and KL from raw features and the final coordinates.

    Rebuild sectors by partitioning points instead of the optimizer's online
    quadtree construction. Also evaluate the all-pairs normalization.
    """
    n = len(y)
    means = [sum(col)/n for col in zip(*x)]
    scale = max(v-m for row in x for v,m in zip(row, means))
    p = options['perplexity']
    joint = {}
    for i, a in enumerate(x):
        d = sorted((math.dist(a,b)/scale,j) for j,b in enumerate(x) if i != j)[:int(3*p)]
        low, high, beta = 0, math.inf, 1
        for _ in range(200):
            row = [math.exp(-r*beta) for r,_ in d]
            total = sum(row)
            row = [v/total for v in row]
            delta = -sum(t*math.log(t) for t in row if t) - math.log(p)
            if abs(delta)<1e-5:
                break
            if delta>0:
                low = beta
            else:
                high = beta
            beta = beta*2 if math.isinf(high) else (low+high)/2
        else:
            raise ValueError('Unable to recompute conditional affinities')
        for (_,j),v in zip(d,row):
            pair = tuple(sorted((i,j)))
            joint[pair] = joint.get(pair,0) + v/(2*n)

    def partition(rows, center, half, depth=0):
        centroid = [sum(y[i][d] for i in rows)/len(rows) for d in range(2)]
        children = []
        if len(rows)>1 and depth<60:
            sectors = {}
            for i in rows:
                region = tuple(1 if v>c else -1 for v,c in zip(y[i],center))
                sectors.setdefault(region,[]).append(i)
            for region, sector in sectors.items():
                child = [c+s*h/2 for c,s,h in zip(center,region,half)]
                children.append(partition(sector,child,[v/2 for v in half],depth+1))
        return rows,centroid,max(half),children

    def force_sum(i, node):
        rows, center, width, children = node
        d = math.dist(y[i],center)
        if children and (i in rows or width>=options['theta']*d):
            return sum(force_sum(i,child) for child in children)
        return (len(rows)-(i in rows))/(1+d*d)

    center = [sum(col)/n for col in zip(*y)]
    half = [max(abs(t-m) for t in col)+1e-5 for col,m in zip(zip(*y),center)]
    root = partition(list(range(n)),center,half)
    z = sum(force_sum(i, root) for i in range(n))
    dense = sum(1/(1+math.dist(a,b)**2) for i,a in enumerate(y) for j,b in enumerate(y) if i!=j)
    def loss(norm):
        return sum(2*v*math.log(v*norm*(1+math.dist(y[i],y[j])**2))
                   for (i,j),v in joint.items() if v)
    return loss(z),loss(dense)


def rank_correlation(x,y):
    def ranks(rows):
        distances=[math.dist(row,other) for i,row in enumerate(rows) for other in rows[:i]]
        # Midranks, also for observations at identical distances.
        from bisect import bisect_left, bisect_right
        ordered=sorted(distances)
        return [(bisect_left(ordered,d)+bisect_right(ordered,d)-len(ordered))/2 for d in distances]
    a,b=ranks(x),ranks(y)
    return math.fsum(i*j for i,j in zip(a,b))/math.sqrt(math.fsum(i*i for i in a)*math.fsum(j*j for j in b))


def check(case,result):
    """Compare coordinates for stable runs and quality for the high-rate run."""
    x = standardized()
    y = result['points']
    first = result.get('first')
    if first is None:
        first = result['frames'][0]['points']
    for rows in [first,y]:
        if len(rows)!=len(x) or any(len(p)!=2 or not all(map(math.isfinite,p)) for p in rows):
            raise ValueError('t-SNE coordinates')
    if result['values']!=[row[0] for row in y] or any(abs(sum(col))>1e-9 for col in zip(*y)):
        raise ValueError('t-SNE row order or centroid')
    params = case['options']
    legacy = case['metrics']
    metrics = result['metrics']
    cost, exact = objective(x,y,params)
    _, legacy_exact = objective(x,case['points'],params)
    rank = rank_correlation(x,y)
    if abs(metrics['rank']-rank)>1e-9:
        raise ValueError('t-SNE distance rank correlation')
    recall = overlap(x,y)
    shared = overlap(case['points'],y)
    if (not all(map(math.isfinite,metrics.values())) or abs(metrics['kl']-cost)>1e-9 or metrics['iterations']!=params['iterations']
            or abs(metrics['overlap']-recall)>1e-10 or recall<0.7):
        raise ValueError('t-SNE objective or neighbor recall')
    first_error = max(map(math.dist,first,case['first']))
    last_error = max(map(math.dist,y,case['points']))
    high_rate = params['learningRate']==200
    if first_error>1e-10:
        raise ValueError('t-SNE initial update differs from GeoDa')
    if high_rate:
        # The high-rate phase amplifies arithmetic and cell opening differences.
        # Compare both layouts under the same exact Q normalization.
        if abs(exact-legacy_exact)>0.03 or abs(recall-legacy['overlap'])>0.05 or shared<0.7:
            raise ValueError('t-SNE neighborhood quality differs from GeoDa')
    elif last_error>1e-5 or abs(legacy['kl']-cost)>1e-8 or shared!=1:
        raise ValueError('t-SNE final coordinates differ from GeoDa')
    diagnostic = json.loads(Path(__file__).with_name('tsne-controls.json').read_bytes())
    if diagnostic['revision']!=REV or diagnostic['fixture']!=hashlib.sha256(DATA.read_bytes()).hexdigest():
        raise ValueError('t-SNE diagnostic source')
    def matches(variant):
        trial, = [c for c in diagnostic[variant+'Cases'] if c['options']==params]
        return (coordinate_hash(first)==trial['firstSHA256'] and
                coordinate_hash(y)==trial['pointsSHA256'])
    if not matches('excludeSelf'):
        raise ValueError('t-SNE arithmetic + self-cell control differs')
    return dict(rankCorrelation=rank,legacyLayoutRank=rank_correlation(x,case['points']),arithmeticControl=matches('arithmetic'),excludeSelfControl=True,
                comparison='quality' if high_rate else 'coordinates',
                maxFirstError=first_error,maxPointError=last_error,
                kl=cost,legacyKL=legacy['kl'],exactKL=exact,legacyExactKL=legacy_exact,
                recall=recall,legacyRecall=legacy['overlap'],sharedNeighbors=shared)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--controls',action='store_true',
                        help='Rebuild two modified diagnostics. Requires cached Rust libm 0.2.16.')
    print(json.dumps(controls() if parser.parse_args().controls else generate(),
                     indent=2,allow_nan=False))
