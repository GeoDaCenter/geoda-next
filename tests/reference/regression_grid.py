"""Shared live and frozen comparisons for fixed-grid study suites."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np

from regression_three_way import HERE, ROOT, LIMITS, close, load_spreg


def check_grid(description, generate, counts):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument('--study', type=Path, default=ROOT/'target/release/examples/study')
    parser.add_argument('--spreg-source', type=Path, default=Path.home()/'github/spreg')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--freeze', type=Path)
    args = parser.parse_args()
    sp, source = load_spreg(args.spreg_source)
    if not __debug__ or source['dirty']:
        raise RuntimeError('Use a clean reference checkout with assertions enabled')
    path = HERE/'phase5-grid.geojson'
    specs, expected, metrics = {}, {}, {}
    for key, spec, ref in generate(sp, path):
        assert key not in specs and ref, key
        specs[key] = dict(sample='grid', spec=spec)
        expected[key] = {field: np.asarray(v).tolist() for field, v in ref.items()}
    with tempfile.TemporaryDirectory() as tmp:
        recipe = Path(tmp)/'study.json'
        recipe.write_text(json.dumps({k: v['spec'] for k, v in specs.items()}))
        results = json.loads(subprocess.check_output([args.study, path, recipe]))
    assert results.keys() == specs.keys()
    for key, case in specs.items():
        limits = LIMITS['phase2' if case['spec']['model']=='dgp' else 'phase5']
        for field, value in expected[key].items():
            close(metrics, key+'/'+field, results[key][field], value, **limits)
    total = sum(m['count'] for m in metrics.values())
    assert (len(specs), total) == counts, (len(specs), total)
    if args.freeze:
        frozen = dict(source=source, cases=specs, expected=expected)
        args.freeze.write_text(json.dumps(frozen, allow_nan=False)+'\n')
    if args.report:
        report = dict(source=source, specs=specs, metrics=metrics)
        args.report.write_text(json.dumps(report, indent=2)+'\n')
    print('PASS', len(specs), total, source)
