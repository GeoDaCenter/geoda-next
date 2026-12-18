"""M11 large-sample GeoDa replay. The frozen answers come from unmodified C++."""
import heapq
import json
import math
from functools import lru_cache
import tsne

DATA = tsne.ROOT / 'assets/demo/CountyPanel.geojson'
FIELDS = ['hr', 'ue', 'rd']
CONFIGS = [(10, .5, 60, 20, 42, 12), (10, .5, 500, 250, 42, 200)]


def neighbors(points, k=5):
    """Independent exact search. Split at the longest side of each bounding box."""
    def tree(rows):
        if len(rows) < 12:
            return rows, None
        cols = zip(*(points[i] for i in rows))
        axis = max((max(col) - min(col), i) for i, col in enumerate(cols))[1]
        rows.sort(key=lambda i: points[i][axis])
        mid = len(rows)//2
        return axis, (points[rows[mid]][axis], tree(rows[:mid]), tree(rows[mid:]))

    def visit(x, node):
        tag, branches = node
        if branches is None:
            for j in tag:
                if i != j:
                    key = (-math.dist(x, points[j]), -j)
                    if len(best) < k:
                        heapq.heappush(best, key)
                    elif key > best[0]:
                        heapq.heapreplace(best, key)
            return
        split, near, far = branches
        delta = x[tag] - split
        if delta > 0:
            near, far = far, near
        visit(x, near)
        if len(best) < k or abs(delta) <= -best[0][0]:
            visit(x, far)

    root = tree(list(range(len(points))))
    rows = []
    for i, x in enumerate(points):
        best = []
        visit(x, root)
        rows.append({-j for _, j in best})
    return rows


def score(a,b):
    if len(a) != len(b):
        raise ValueError('Different number of t-SNE neighborhoods')
    return sum(len(row & other) for row,other in zip(a,b))/(5*len(a))


def generate():
    return tsne.generate(data_path=DATA, fields=FIELDS, configurations=CONFIGS,
                         measure=lambda a,b: score(neighbors(a),neighbors(b)))


@lru_cache(maxsize=1)
def input_rows():
    x = tsne.standardized(DATA, FIELDS)
    return x, neighbors(x), neighbors(x, 30)


def check(case,result):
    """Verify full row order and independently recompute the objective and recall.

    The short diagnostic run is a coordinate test. High-rate optimization can
    branch after many iterations, so compare loss and neighborhoods as well as
    recording (never silently discarding) exact point and selection differences.
    """
    x, source, candidates = input_rows()
    params, legacy = case['options'], case['metrics']
    trial = tuple(params[k] for k in ('perplexity','theta','iterations','switch','seed','learningRate'))
    if (case['x'] != FIELDS or trial not in CONFIGS or len(x)!=6170
            or params['momentum']!=0.5 or params['finalMomentum']!=0.8):
        raise ValueError('Unexpected CountyPanel trial')
    metrics, y = result['metrics'], result['points']
    first = result['first'] if 'first' in result else result['frames'][0]['points']
    for frame in (y, first, case['first'], case['points']):
        if len(frame)!=len(x) or any(len(p)!=2 or not all(map(math.isfinite,p)) for p in frame):
            raise ValueError('Incomplete t-SNE layout')
    if result['values']!=[p[0] for p in y] or any(abs(math.fsum(col))>1e-7 for col in zip(*y)):
        raise ValueError('t-SNE row order or centroid')
    initial = max(map(math.dist,first,case['first']))
    final = max(map(math.dist,y,case['points']))
    if initial > 1e-10:
        raise ValueError('Large t-SNE initialization differs')
    if any(not math.isfinite(v) for v in legacy.values()):
        raise ValueError('Invalid legacy t-SNE metrics')
    layout = neighbors(y)
    recall = score(source,layout)
    common = score(neighbors(case['points']),layout)
    cost, _ = tsne.objective(x,y,params,candidates)
    if (not all(map(math.isfinite,metrics.values())) or metrics['iterations']!=params['iterations']
            or abs(metrics['overlap']-recall)>1e-10 or abs(metrics['kl']-cost)>1e-8):
        raise ValueError(f'Unexpected large t-SNE diagnostics {metrics} vs {cost}, {recall}')
    diff = sum((p[0]>=0)!=(q[0]>=0) for p,q in zip(y,case['points']))
    if trial == CONFIGS[0]:
        mode='coordinates'
        if final>1e-5 or abs(cost-legacy['kl'])>1e-8 or common!=1. or diff:
            raise ValueError('Large t-SNE low-rate trajectory differs')
    else:
        mode='quality'
        if abs(cost-legacy['kl'])>0.03 or abs(recall-legacy['overlap'])>0.05 or common<0.7:
            raise ValueError('Large t-SNE high-rate quality differs')
    return dict(comparison=mode,maxFirstError=initial,maxPointError=final,
                kl=cost,legacyKL=legacy['kl'],recall=recall,legacyRecall=legacy['overlap'],
                sharedNeighbors=common,legacyGroupSymmetricDifference=diff)


if __name__ == '__main__':
    print(json.dumps(generate(), separators=(',', ':'), allow_nan=False))
