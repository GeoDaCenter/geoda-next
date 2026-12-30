"""Joint GMM on Guerry's five named regions with cross-region Queen links."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from libpysal.weights import W

from regression_extended import normalize
from regression_regimes_and_panels import columns
from regression_three_way import LIMITS, ROOT, close, load_spreg, queen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--spreg-source', type=Path, default=Path.home() / 'github/spreg')
    parser.add_argument('--study', type=Path, default=ROOT / 'target/release/examples/study')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    sp, source = load_spreg(args.spreg_source)
    path = ROOT / 'assets/demo/Guerry.geojson'
    d = columns(path)
    neighbors = queen(json.loads(path.read_bytes())['features'])
    w = W(dict(enumerate(neighbors)))
    w.transform = 'r'
    groups = d['Region'].tolist()
    assert w.n == 85 and w.nonzero == 420 and len(set(groups)) == 5
    assert any(groups[i] != groups[j] for i, row in enumerate(neighbors) for j in row)
    names = ['Wealth', 'Clergy']
    x = np.column_stack([d[k] for k in names])
    y = d['Litercy'][:, None]
    specs, references, metrics = {}, {}, {}
    for estimator in ('het', 'hom', 'kp98'):
        for family in ('error', 'endog', 'combo'):
            options = dict(regime_err_sep=False, estimator=estimator, add_wy=family == 'combo')
            request = dict(options, regimes='Region')
            if family == 'endog':
                options.update(yend=d['Commerc'][:, None], q=np.column_stack([d['Crm_prn'], d['Lottery']]))
                request.update(yend=['Commerc'], q=['Crm_prn', 'Lottery'])
            name = estimator + '-' + family
            specs[name] = dict(model='gmm_error', weights='queen', y='Litercy', x=names, options=request)
            fit = sp.GMM_Error_Regimes(y, x, groups, w, **options)
            references[name] = dict(
                beta=fit.betas.ravel(), vm=fit.vm, se=np.sqrt(np.diag(fit.vm)),
                chow=np.vstack((fit.chow.regi, fit.chow.joint)), residuals=fit.u.ravel(),
                e_filtered=fit.e_filtered.ravel(), fitted=getattr(fit, 'predy_e', fit.predy).ravel())
    with tempfile.TemporaryDirectory() as folder:
        spec = Path(folder) / 'guerry.json'
        spec.write_text(json.dumps(specs))
        results = json.loads(subprocess.check_output([args.study, path, spec]))
    assert results.keys() == specs.keys()
    for name, expected in references.items():
        out = normalize(results[name])
        assert out['links'] == 420 and out['solver']['method'] == 'Joint regimes'
        assert [g['label'] for g in out['groups']] == sorted(set(groups))
        for field, values in expected.items():
            close(metrics, name + '/' + field, out[field], values, **LIMITS['phase5'])
    count = sum(v['count'] for v in metrics.values())
    assert (len(specs), count) == (9, 5547)
    if args.report:
        args.report.write_text(json.dumps(dict(source=source, specs=specs, metrics=metrics), indent=2) + '\n')
    print('PASS', len(specs), 'Guerry joint GMM cases', count, 'values', source)


if __name__ == '__main__':
    main()
