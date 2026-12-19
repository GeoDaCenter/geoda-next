"""Vol I §§8.2–8.3. Oaxaca records, the original C++ bubble radii and
an exhaustive reference search. The book's random nearest-neighbor example
has no published seed, so the dimension exercise uses the real §8.3 data.
"""
from functools import lru_cache
from itertools import combinations
from math import dist, isclose, sqrt
from statistics import mean, pstdev, stdev
from benchmark import check
from book16_gate import features
from multi_gate import read
from prepare import ROOT, digest

AXES = ['peduc_20', 'pserv_20', 'pepov_20']


def near(a, b):
    return isclose(a, b, rel_tol=1e-12, abs_tol=1e-12)


@lru_cache(maxsize=1)
def reference():
    source = features('Oaxaca')
    ids = [str(f['id']) for f in source]
    points = [tuple(f['properties'][k] for k in AXES) for f in source]
    check(len(points) == len(set(ids)) == 570, 'Oaxaca row domain')
    y = [p[2] for p in points]
    m, sd, sample_sd = mean(y), pstdev(y), stdev(y)
    radii = [sqrt(max(9, 509 + 300 * (x - m) / sd)) for x in y]
    original = read(ROOT / 'tests/reference/bubble20-legacy.json')
    check(original['fixture'] == digest(ROOT / 'assets/demo/Oaxaca.geojson') and
          len(original['radii']) == len(points) and
          all(near(a, b) for a, b in zip(radii, original['radii'])), 'all C++ bubble radii')
    classes = [sum(x > m + j * sample_sd for j in range(-2, 3)) for x in y]
    counts = [classes.count(i) for i in range(6)]
    upper = sorted(key for key, c in zip(ids, classes) if c == 5)
    pairs = []
    for k in range(1, 4):
        d, i, j = min((dist(points[i][:k], points[j][:k]), i, j)
                      for i, j in combinations(range(len(points)), 2))
        pairs.append((d, [i, j], [ids[i], ids[j]]))
    return m, sd, radii, counts, upper, pairs


def verify(r):
    charts = r['native-visit40']['charts']
    check(charts['passed'] is True, 'missing chapter 8 results')
    for kind, title, labels in [
        ('bubble', 'Bubble Chart Variables', ['X-Axis', 'Y-Axis', 'Bubble Size', 'Bubble Color']),
        ('cube', '3D Scatter Plot Variables', ['X', 'Y', 'Z']),
    ]:
        expected = AXES + (['pepov_20'] if kind == 'bubble' else [])
        section = charts[kind]
        check(section['dialog'] == dict(title=title, labels=labels, copied='pfood_20',
                                        initial=expected, n=570) and
              section['plot']['fields'] == AXES and section['plot']['n'] == 570 and
              section['restored'] == expected, kind + ' variable setup and cancel')
    m, sd, radii, counts, upper, pairs = reference()
    bubble = charts['bubble']['plot']
    check(bubble['color'] == 'pepov_20' and bubble['scale'] == 0.5 and
          near(bubble['mean'], m) and near(bubble['sd'], sd) and
          len(bubble['sample']) == 5 and
          all(near(a, b) for a, b in zip(bubble['sample'], radii)), 'bubble area scaling')
    check(bubble['counts'] == counts == [0, 90, 225, 152, 82, 21] and
          charts['bubble']['keys'] == upper, 'linked upper class municipalities')
    cube = charts['cube']['plot']
    check(len(cube['pairs']) == len(cube['ids']) == 3, 'three dimensions')
    for k, (d, slots, keys) in enumerate(pairs, 1):
        pair = cube['pairs'][k-1]
        check((pair['dimensions'], pair['grid']) == (k, 10**k) and
              near(pair['distance'], d) and pair['slots'] == slots and
              cube['ids'][k-1] == keys, f'{k}D nearest neighbors')
    check(charts['cube']['keys'] == sorted(pairs[-1][2]) == ['20156', '20405'], 'linked cube pair')
    return dict(rows=570, classes=counts, linked=len(upper), nearest=pairs[-1][2],
                distance=pairs[-1][0], cppRadii=len(radii))


CASES = [('1/8', '8.2 8.3 8.3.1.1 8.3.2.1', verify)]
CHANGES = [
    ('native-visit40', ['charts', 'bubble', 'dialog', 'copied'], 'Region', verify),
    ('native-visit40', ['charts', 'bubble', 'plot', 'sample', 0], 10, verify),
    ('native-visit40', ['charts', 'bubble', 'keys', 0], '20001', verify),
    ('native-visit40', ['charts', 'cube', 'restored', 2], 'pfood_20', verify),
    ('native-visit40', ['charts', 'cube', 'plot', 'pairs', 1, 'grid'], 10, verify),
    ('native-visit40', ['charts', 'cube', 'plot', 'pairs', 2, 'distance'], 0.146, verify),
    ('native-visit40', ['charts', 'cube', 'keys', 1], '20153', verify),
]
