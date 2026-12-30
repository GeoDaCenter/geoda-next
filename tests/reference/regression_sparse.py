"""Live sparse ML parity on an irregular-degree grid above the old unit limit."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from libpysal.weights import lat2W
from regression_regimes_and_panels import columns, large_panel, panels
from regression_three_way import ROOT, LIMITS, close, load_spreg

SIDE = 23


def grids(folder):
    long = folder / 'long.geojson'
    grid = folder / 'grid.geojson'
    large_panel(long, SIDE)
    data = json.loads(long.read_text())
    later = {v['properties']['unit']: v['properties'] for v in data['features']
             if v['properties']['year'] == 2001}
    data['features'] = sorted((v for v in data['features'] if v['properties']['year'] == 2000),
                               key=lambda f: f['properties']['unit'])
    for feature in data['features']:
        p = feature['properties']
        other = later[p['unit']]
        p.update(next_y=other['y'], next_a=other['a'], next_b=other['b'])
    grid.write_text(json.dumps(data))
    return long, grid


def cross(sp, path):
    d = columns(path)
    x = np.column_stack((d['a'], d['b']))
    y = d['y'][:, None]
    w = lat2W(SIDE, SIDE)
    w.transform = 'r'
    for model, cls in [('lag', sp.ML_Lag), ('error', sp.ML_Error),
                       ('sdm', sp.ML_Lag), ('sdem', sp.ML_Error)]:
        lag = cls == sp.ML_Lag
        opts = dict(method='LU')
        kw = dict(spat_impacts=None) if lag else {}
        fit = cls(y, x, w=w, method='LU', slx_lags=int(model.startswith('s')),
                  epsilon=1e-10, **kw)
        ref = dict(beta=fit.betas.ravel(), vm=fit.vm, se=fit.std_err, loglik=fit.logll,
                   fitted=(fit.predy_e if lag else fit.predy).ravel(),
                   residuals=(fit.u if lag else fit.e_filtered).ravel())
        if lag:
            from spreg.sputils import spmultiplier
            opts['spat_impacts'] = mode = 'full' if model == 'lag' else 'power'
            mult = spmultiplier(w, float(np.asarray(fit.rho).item()), mode)
            ref['multipliers'] = [mult[k] for k in ('adi', 'aii', 'ati', 'pow')]
        yield model, dict(model=model, y='y', x=['a','b'], weights='rook', options=opts), ref

    # The triangular specification needs more than 200 outer updates on
    # this grid. Compare the complete system at the usual stopping rule.
    for key, target, names in [('sur_error_ml', 'next_y', ['next_a', 'next_b']),
                               ('slow_sur', 'b', ['a'])]:
        outcomes = {0:y, 1:d[target][:, None]}
        inputs = {0:np.column_stack((np.ones(w.n), x)),
                  1:np.column_stack([np.ones(w.n), *(d[c] for c in names)])}
        fit = sp.SURerrorML(outcomes, inputs, w=w)
        ref = dict(beta=np.concatenate([a.ravel() for a in fit.bSUR.values()]),
                   vm=fit.varb, sigma=fit.sig, errors=fit.bigE.T,
                   concentrated_loglik=fit.cliksurerr, **{'lambda':fit.lamsur.ravel()})
        yield key, dict(model='sur_error_ml', y='y', x=['a','b'], weights='rook',
                        options=dict(equations=[dict(y=target,x=names)])), ref


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--spreg-source',type=Path,default=Path.home()/'github/spreg')
    ap.add_argument('--study',type=Path,default=ROOT/'target/release/examples/study')
    ap.add_argument('--report',type=Path)
    ap.add_argument('--export-dir',type=Path)
    args=ap.parse_args()
    sp, origin=load_spreg(args.spreg_source)
    metrics={}
    with tempfile.TemporaryDirectory() as tmp:
        folder=args.export_dir or Path(tmp)
        folder.mkdir(exist_ok=True)
        long, grid = grids(folder)
        for path, runs in ((grid,cross(sp,grid)), (long,panels(long,stress=True,side=SIDE,ml_only=True))):
            specs={}
            for name, spec, ref in runs:
                print(name, flush=True)
                assert name not in specs
                specs[name]=spec
                recipe=Path(tmp)/'request.json'
                recipe.write_text(json.dumps({name:spec}))
                out=json.loads(subprocess.check_output([args.study,path,recipe]))[name]
                assert out['n']==SIDE**2*(4 if path==long else 1)
                if 'multipliers' in ref:
                    out['multipliers']=[out['impacts'][k] for k in ('adi','aii','ati','power')]
                if spec['model']=='sur_error_ml':
                    out['errors']=[eq['residuals'] for eq in out['equations']]
                if name == 'slow_sur':
                    assert 200 < out['solver']['iterations'] <= 600
                if name in ('lag','error','sdm','sdem'):
                    assert out['solver']['method']=='Sparse LU'
                for field,v in ref.items():
                    tol='sur_error_ml' if spec['model']=='sur_error_ml' and field!='concentrated_loglik' else 'phase5'
                    close(metrics, name+'/'+field, out[field], np.asarray(v).tolist(), **LIMITS[tol])
            (folder/(path.stem+'.json')).write_text(json.dumps(specs))
    assert len({k.split('/')[0] for k in metrics})==11
    count=sum(v['count'] for v in metrics.values())
    assert count == 51200
    if args.report:
        args.report.write_text(json.dumps(dict(source=origin,metrics=metrics),indent=2)+'\n')
    print('PASS 11 cases', count, 'values', origin)


if __name__=='__main__':
    main()
