import math
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'python'))
from geoda_next import GeoDaBreaks

next_api = GeoDaBreaks(sys.argv[1])
legacy = bool(os.environ.get('GEODA_LEGACY'))
if legacy:
    import pygeoda

def call(api, method, k, values):
    f = getattr(api, method + '_breaks')
    return f(k, values) if method in ('quantile', 'natural', 'equal') else f(values)

def close(a, b):
    return len(a) == len(b) and all(math.isclose(x, y, rel_tol=2e-10, abs_tol=1e-11) for x, y in zip(a, b))

older = 0
cases = Path(sys.argv[2]).read_text().splitlines()
for line in cases:
    name, method, k, values, expected = line.split('\t')
    x = [float(v) if v != 'NA' else None for v in values.split(',')]
    want = tuple(map(float, expected.split(',')))
    actual = call(next_api, method, int(k), x)
    assert actual == want, (name, actual, want)
    if legacy and method not in ('natural', 'equal') and None not in x:
        reference = call(pygeoda, method, int(k), x)
        assert close(actual, reference), (name, actual, reference)
        older += 1

assert next_api.quantile_breaks(2, [1, 999, 3], undefs=[False, True, False]) == (2.,)
assert next_api.quantile_breaks(2, [1, None, float('nan'), 3]) == (2.,)
assert next_api.natural_breaks(4, [2, 2, 2]) == ()
assert next_api.natural_breaks(3, [1, 1, 2, 3, 20, 21, 23, 92, 94]) == (20., 92.)
for k, data, mask in [(1, [1], []), (2, [], []), (2, [1, 3], [True]), (2, [None], []),
                       (2, [float('inf')], []), (2**32+2, [1], [])]:
    try:
        next_api.quantile_breaks(k, data, undefs=mask)
    except ValueError:
        continue
    raise AssertionError((k, data))
print('PASS Python', len(cases), 'map classifications,', older, 'pygeoda comparisons')
