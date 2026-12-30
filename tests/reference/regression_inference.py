"""Regional HAC, finite GMM iterations and independently selectable diagnostics."""
import numpy as np
from libpysal.weights import Kernel
from scipy.linalg import block_diag

from regression_compatibility import chow, graph
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_split import structural
from regression_three_way import HERE


def cases(sp):
    d = columns(HERE / 'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y, g = d['y'][:, None], d['g'].tolist()
    iv = dict(yend=d['end'][:, None], q=np.column_stack([d['q'], d['z']]))
    fields = dict(yend=['end'], q=['q', 'z'])
    coords = np.column_stack([d['east'], d['north']])
    kernel = Kernel(coords, bandwidth=1.5, fixed=True, function='triangular', diagonal=True)
    matrix = kernel.full()[0]
    assert np.allclose(matrix, matrix.T) and np.any(matrix[np.not_equal.outer(g, g)])
    edges = [[int(i), int(j), matrix[i, j]] for i, j in zip(*np.where(np.triu(matrix, 1) > 0))]
    kernels = dict(coords=dict(x='east', y='north', bandwidth=1.5), edges=dict(gwk=edges))
    for cmd, cls, extra in [('tsls', sp.TSLS_Regimes, True), ('gm_lag', sp.GM_Lag_Regimes, False),
                            ('gm_lag', sp.GM_Lag_Regimes, True)]:
        for order in (0, 1):
            kw = dict(regime_err_sep=True, robust='hac', spat_diag=True)
            if cmd == 'gm_lag':
                kw['regime_lag_sep'] = True
            if order:
                kw['slx_lags'] = order
            f = cls(y, x, regimes=g, w=graph(), gwk=kernel, **kw, **(iv if extra else {}))
            assert not f.regime_err_sep and not hasattr(f, 'ak_test')
            # Check the full sandwich and recompute named Wald contrasts independently.
            names = f.name_z
            contrast = np.array([np.eye(len(names))[i] - np.eye(len(names))[names.index('2' + n[1:])]
                                 for i, n in enumerate(names) if n.startswith('1_')])
            assert len(contrast) * 2 == len(names)
            diff = (contrast @ f.betas).ravel()
            cov = contrast @ f.vm @ contrast.T
            np.testing.assert_allclose(diff @ np.linalg.solve(cov, diff), f.chow.joint[0])
            np.testing.assert_allclose(diff ** 2 / np.diag(cov), f.chow.regi[:, 0])
            ref = structural(f) | chow(f)
            if cmd == 'gm_lag':
                ref.update(fitted=f.predy_e.ravel(), pred_error=f.e_pred.ravel())
            for kind, settings in kernels.items():
                spec = model(cmd, regimes='g', kernel=settings, **kw, **(fields if extra else {}))
                yield f'hac_{cmd}_{int(extra)}_{order}_{kind}', spec, ref

    for est in ('kp98', 'hom', 'het'):
        for family in ('error', 'endog', 'combo', 'combo_iv'):
            combo = family.startswith('combo')
            extra = family in ('endog', 'combo_iv')
            for sep in (False, True):
                variants = {}
                if combo and sep:
                    variants['mask'] = dict(cols2regi=[True, False] + ([True] if extra else []))
                if est != 'kp98':
                    variants['iter'] = dict(max_iter=4, epsilon=1e-6)
                    variants['iterwx'] = dict(max_iter=4, slx_lags=1)
                if est == 'het' and (extra or combo):
                    variants['inverse'] = dict(inv_method='true_inv')
                    variants['power'] = dict(inv_method='power_exp', step1c=True)
                if est == 'het' and combo:
                    variants['higher'] = dict(w_lags=2)
                for key, opts in variants.items():
                    kw = dict(estimator=est, add_wy=combo, regime_err_sep=sep,
                              regime_lag_sep=sep and combo, **opts)
                    f = sp.GMM_Error_Regimes(y, x, g, w=graph(), **kw, **(iv if extra else {}))
                    spec = model('gmm_error', regimes='g', **kw, **(fields if extra else {}))
                    ref = structural(f) | chow(f)
                    if 'max_iter' in opts:
                        if sep:
                            for i, fit in enumerate(f.multi.values()):
                                ref[f'groups/{i}/solver/iterations'] = fit.iteration
                        else:
                            ref['solver/iterations'] = f.iteration
                        if key == 'iterwx':
                            spec['options']['return_last'] = True
                    prefix = 'iter_gmm' if 'max_iter' in opts else 'split_gmm'
                    yield f'{prefix}_{est}_{family}_{int(sep)}_{key}', spec, ref
    yield from reports(sp, y, x, g, iv, fields)


def reports(sp, y, x, g, iv, fields):
    # Some spreg report combinations fail after fitting. Disable only
    # the affected section and use that same option in the Rust request.
    for order in (1, 2):
        for subset in (False, True):
            for layout in ('vary', 'fixed', 'one'):
                opts = dict(slx_lags=order, regime_lag_sep=False)
                if subset:
                    opts['slx_vars'] = [False, True]
                if layout == 'fixed':
                    opts['cols2regi'] = [True, False] + ([True] if subset else [True, False]) * order
                if layout == 'one':
                    opts['constant_regi'] = 'one'
                if order == 1:
                    opts['spat_diag'] = False
                else:
                    opts['spat_impacts'] = None
                f = sp.ML_Lag_Regimes(y, x, g, w=graph(), **opts)
                if order == 2:
                    opts['spat_impacts'] = 'none'
                spec = model('sdm', regimes='g', **opts)
                yield f'ml_{order}_{int(subset)}_{layout}', spec, dict(beta=f.betas.ravel(), vm=f.vm)
    for sep in (False, True):
        for inst in (1, 2):
            for use_iv in (False, True):
                for order in (1, 2):
                    opts = dict(slx_lags=order, w_lags=inst, constant_regi='one',
                                regime_lag_sep=sep, regime_err_sep=sep)
                    if order == 1:
                        opts['spat_diag'] = False
                    else:
                        opts['spat_impacts'] = None
                    f = sp.GM_Lag_Regimes(y, x, regimes=g, w=graph(), **opts, **(iv if use_iv else {}))
                    if order == 2:
                        opts['spat_impacts'] = 'none'
                    spec = model('gm_sdm', regimes='g', **opts, **(fields if use_iv else {}))
                    yield f'iv_{int(sep)}_{inst}_{int(use_iv)}_{order}', spec, structural(f)
        opts = dict(w_lags=2, slx_lags=2, lag_q=False, constant_regi='one',
                    regime_lag_sep=sep, regime_err_sep=sep)
        f = sp.GM_Lag_Regimes(y, x, regimes=g, w=graph(), **opts, **iv, spat_impacts=None)
        spec = model('gm_sdm', regimes='g', **opts, **fields, spat_impacts='none')
        yield f'iv_fixed_q_{int(sep)}', spec, structural(f)

    # The separate ML wrapper fails while naming a subset of WX. Build the
    # same full-graph design and call the upstream estimator for each group.
    from spreg.ml_lag import BaseML_Lag
    wx = x[:, 1:2]
    design = np.column_stack([np.ones(len(y)), x])
    for order in (1, 2):
        wx = graph().sparse @ wx
        design = np.column_stack([design, wx])
        models = []
        for group in sorted(set(g)):
            rows = np.asarray(g) == group
            models.append(BaseML_Lag(y[rows], design[rows], graph(6), method='full'))
        spec = model('sdm', regimes='g', regime_lag_sep=True, slx_vars=[False, True],
                     slx_lags=order, spat_diag=False, spat_impacts='none')
        yield f'ml_base_{order}', spec, dict(beta=np.vstack([m.betas for m in models]).ravel(),
                                             vm=block_diag(*(m.vm for m in models)))


if __name__ == '__main__':
    check_cases(cases, (98, 32192))
