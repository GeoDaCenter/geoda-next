"""Compare the unmodified public NSLX constructor separately from matched-Jacobian tests."""
import argparse
import json
from collections import Counter
from pathlib import Path
import subprocess
import tempfile
import warnings

import numpy as np
from regression_extended import model
from regression_phase5 import columns
from regression_three_way import HERE, ROOT, load_spreg


def run(sp, study):
    data = HERE/'phase5-grid.geojson'
    d = columns(data)
    x = np.column_stack([d['a'], d['b']])
    coords = np.column_stack([d['east'], d['north']])
    limits = json.loads((HERE/'regression-tolerances.json').read_text())
    specs = {}
    refs = {}
    for transform, dep in [('exponential','ne'), ('power','npow')]:
        for neighbors in (4, 5, 8, 10):
            for width in (1, 2):
                for flag in (0, 1):
                    key = f'{transform}/{neighbors}/{width}/{flag}'
                    opts = dict(slx_vars=[True, width == 2], var_flag=flag)
                    with warnings.catch_warnings(record=True) as caught:
                        fit = sp.NSLX(d[dep][:, None], x, coords,
                                      params=[(neighbors, np.inf, transform)], **opts)
                    if not fit.success:
                        raise ValueError((key, fit.message))
                    refs[key] = (fit, sorted(set(str(w.message) for w in caught)))
                    specs[key] = model('nslx', 'none', dep, coords=['east','north'],
                                       transform=transform, neighbors=neighbors, **opts)
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp)/'recipes.json'
        file.write_text(json.dumps(specs))
        results = json.loads(subprocess.check_output([study, data, file]))
    if results.keys() != refs.keys() or len(results) != 32:
        raise ValueError('Incomplete NSLX results')
    cases = {}
    for key, (fit, notes) in refs.items():
        result = results[key]
        checks = {}
        for field, target in [('beta',fit.betas.ravel()), ('vm',fit.vm), ('se',fit.std_err)]:
            actual = np.array(result[field])
            expected = np.asarray(target).reshape(-1) if field == 'se' else np.asarray(target)
            if actual.shape != expected.shape or not np.isfinite(actual).all():
                raise ValueError((key, field, actual))
            limit = limits['bfgs_'+field if key.endswith('/0') and field != 'beta' else 'phase5']
            finite = np.isfinite(expected)
            delta = np.abs(actual[finite] - expected[finite])
            allowed = limit['atol'] + limit['rtol'] * np.abs(expected[finite])
            checks[field] = dict(missing=int((~finite).sum()), outside=int(np.sum(delta > allowed)),
                                 max_abs=float(delta.max()), tolerance=limit)
        nonfinite = any(c['missing'] for c in checks.values())
        failed = [name for name, check in checks.items() if check['outside']]
        status = 'nonfinite_reference' if nonfinite else ('outside' if failed else 'pass')
        cases[key] = dict(status=status, fields=checks, failed=failed, warnings=notes, spec=specs[key])
    return dict(counts=dict(Counter(c['status'] for c in cases.values())), cases=cases)


def verify(report, source):
    """Keep all previously passing direct comparisons under the original gates."""
    cases = report['cases']
    if report['source'] != source or len(cases) != 32:
        raise ValueError('Incomplete public NSLX comparison')
    statuses = Counter()
    for transform in ['exponential', 'power']:
        for k in [4, 5, 8, 10]:
            for width in [1, 2]:
                for flag in [0, 1]:
                    key = f'{transform}/{k}/{width}/{flag}'
                    row = cases[key]
                    checks = row['fields']
                    if set(checks) != {'beta','vm','se'}:
                        raise ValueError(key)
                    missing = any(c['missing'] for c in checks.values())
                    failed = any(c['outside'] for c in checks.values())
                    status = 'nonfinite_reference' if missing else ('outside' if failed else 'pass')
                    if status != row['status'] or missing and (transform != 'power' or flag != 1):
                        raise ValueError(f'Unexpected public NSLX output at {key}')
                    statuses[status] += 1
                    stable = (width == 1 and (transform == 'power' and flag == 0 or
                              transform == 'exponential' and (flag == 1 or k != 8))) or (
                              width == 2 and transform == 'exponential' and flag == 1 and k != 8)
                    if stable and status != 'pass':
                        raise ValueError(f'Public NSLX regression at {key}')
    if dict(statuses) != report['counts']:
        raise ValueError('Inconsistent NSLX status counts')
    return dict(statuses)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--study', type=Path, default=ROOT/'target/release/examples/study')
    parser.add_argument('--spreg-source', type=Path, default=Path.home()/'github/spreg')
    parser.add_argument('--report', type=Path, required=True)
    parser.add_argument('--strict', action='store_true', help='Require all default outputs to be finite and within tolerance')
    args = parser.parse_args()
    sp, source = load_spreg(args.spreg_source)
    if source['dirty']:
        raise RuntimeError('Use a clean reference checkout')
    report = dict(source=source, **run(sp, args.study))
    args.report.write_text(json.dumps(report, allow_nan=False, indent=2)+'\n')
    print('Public NSLX defaults', verify(report, source))
    if args.strict and report['counts'].get('pass') != 32:
        raise SystemExit('NSLX default parity incomplete')
