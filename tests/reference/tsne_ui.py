"""M12 exact t-SNE UI replay. Keep M11's quality-only historical gate intact.

Run after both 'advanced' (Chicago) and 'panel' (CountyPanel) UI suites.
No coordinate alignment, point reordering, rounding or tolerance is applied.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import tsne


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def require(ok, what):
    if not ok:
        raise ValueError('t-SNE exact replay: ' + what)


def verify_trial(trial, case, keys, sample):
    params = {k: str(v) for k, v in case['options'].items()}
    params.update(transform='zscore', distance='euclidean')
    require(trial['sample'] == sample and trial['params'] == params and
            trial['fields'] == case['x'] and trial['rows'] == len(keys), 'wrong inputs')
    data = trial['output']
    require(data['keys'] == keys and data['values'] == [p[0] for p in case['points']], 'CSV order')
    for name in ('first', 'points'):
        require(len(data[name]) == len(keys) and all(
            len(row) == 2 and all(map(math.isfinite, row)) for row in data[name]), 'invalid ' + name)
        require(tsne.coordinate_hash(data[name]) == tsne.coordinate_hash(case[name]), name)
    require(all(data['metrics'][k] == v for k, v in case['metrics'].items()), 'metrics')
    group = [key for key, (x, _) in zip(keys, case['points']) if x >= 0]
    x = [p[0] for p in case['points']]
    brush = [key for key, value in zip(keys, x) if value <= (min(x) + max(x)) / 2]
    require(trial['group']['keys'] == group and trial['preview']['keys'] == brush
            and trial['release']['keys'] == brush, 'legacy selection')
    require(trial['table']['keys'] == keys[:1] and trial['fromRow']['keys'] == keys[2:3]
            and trial['reverse']['marked'] == [0] and trial['reverse']['key'] == keys[0],
            'reverse table links')
    xs=[p[0] for p in case['points']]
    minimum,spread=min(xs),max(xs)-min(xs)
    moved=[]
    for dx,trace in zip((61,163,163),trial['slides']):
        included=[k for k,x in zip(keys,xs) if 20+dx <= 35+430*(x-minimum)/spread <= 250+dx]
        require(trace['keys']==included and sum(trace['bins'])==len(included)
                and trace['visible']==sorted(set(included)&set(keys[:100])), 'moving retained box')
        moved.append(len(included))
    require(len(trial['slides'])==len(moved)==3 and moved[0]!=moved[1]==moved[2],'continuous translation')
    return dict(sample=sample, rows=len(keys), settings=case['options'], selected=len(group), slides=moved,
                brush=len(brush), bitwiseMatch=True, maxPointError=0, maxFirstError=0,
                legacyGroupSymmetricDifference=0, metrics=case['metrics'],
                firstSHA256=tsne.coordinate_hash(data['first']),
                finalSHA256=tsne.coordinate_hash(data['points']))


def verify(out):
    evidence, references, trials = {}, {}, []
    for stage, fixture, sample, count in [('advanced', 'tsne', 'Chicago', 3),
                                          ('panel', 'tsne11', 'CountyPanel', 2)]:
        ref = tsne.ROOT / 'tests/reference' / (fixture + '-legacy.json')
        references[ref.name] = digest(ref)
        oracle = json.loads(ref.read_bytes())
        demo = tsne.ROOT / 'assets/demo' / (sample + '.geojson')
        require(oracle['revision'] == tsne.REV and oracle['sample'] == sample
                and digest(demo) == oracle['fixture'] and len(oracle['cases']) == count,
                'reference input')
        keys = [f['id'] for f in json.loads(demo.read_bytes())['features']]
        require(len(set(keys)) == len(keys), 'duplicate keys')
        paired = []
        for host in ('native', 'web'):
            name = host + '-' + stage
            file = out / (name + '.json')
            evidence[name] = digest(file)
            report = json.loads(file.read_bytes())
            require(report['passed'], name)
            if host == 'web':
                worker = report['worker']
                require(worker['dedicated'] and worker['wasm'] and not worker['restarts'], name)
            else:
                require(report['windows'] >= 1, name)
            records = [r for r in report['results'] if r['method'] == 'tsne']
            require(len(records) == count, name)
            paired.append([verify_trial(r, c, keys, sample) for r, c in zip(records, oracle['cases'])])
        require(paired[0] == paired[1], 'cross-host mismatch')
        trials += paired[0]
        # A single ulp in the second coordinate must fail even if the region,
        # selected keys, KL and all exported first-coordinate values agree.
        row = records[-1]['output']['points'][0]
        row[1] = math.nextafter(row[1], math.inf)
        try:
            verify_trial(records[-1], oracle['cases'][-1], keys, sample)
        except ValueError as error:
            require(str(error).endswith(': points'), 'unexpected negative control')
        else:
            raise ValueError('accepted changed coordinate')
    return dict(passed=True, revision=tsne.REV, trials=trials, negativeControls=2,
                evidence=evidence, references=references)


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    (folder / 'tsne12.json').write_text(json.dumps(result, indent=2, allow_nan=False) + '\n')
    print('PASS t-SNE exact first and final frames, KL, group and bidirectional brush on 5 cases')
