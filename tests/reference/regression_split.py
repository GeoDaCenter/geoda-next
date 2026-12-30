"""Spatial regime switches, grouped IV projections and system diagnostics."""
import numpy as np
from regression_compatibility import chow, graph
from regression_completion import check_cases
from regression_extended import model, precise_sur_error
from regression_regimes_and_panels import columns
from regression_three_way import HERE, LIMITS


def structural(fit):
    result = dict(beta=fit.betas.ravel(), vm=fit.vm, predy=fit.predy.ravel(),
                  residuals=fit.u.ravel())
    if hasattr(fit, 'e_filtered'):
        result['e_filtered'] = fit.e_filtered.ravel()
    return result


def cases(sp):
    d = columns(HERE / 'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y, g = d['y'][:, None], d['g'].tolist()
    iv = dict(yend=d['end'][:, None], q=np.column_stack([d['q'], d['z']]))
    fields = dict(yend=['end'], q=['q', 'z'])

    for est in ('kp98', 'hom', 'het'):
        for family in ('error', 'endog', 'combo', 'combo_iv'):
            extra = family in ('endog', 'combo_iv')
            combo = family.startswith('combo')
            for order in (0, 1, 2):
                opts = dict(estimator=est, add_wy=combo, regime_err_sep=True, regime_lag_sep=combo)
                if order:
                    opts['slx_lags'] = order
                f = sp.GMM_Error_Regimes(y, x, g, w=graph(), **opts, **(iv if extra else {}))
                spec = model('gmm_error', regimes='g', **opts, **(fields if extra else {}))
                yield f'split_gmm_{est}_{family}_{order}', spec, structural(f) | chow(f)

    for est, order in [('hom', 2), ('het', 1), ('het', 2)]:
        opts = dict(estimator=est, add_wy=True, slx_lags=order, regime_err_sep=False)
        f = sp.GMM_Error_Regimes(y, x, g, w=graph(), **opts)
        assert abs(f.betas[-1, 0]) == 0.99
        yield f'split_gmm_soft_{est}_{order}', model('gmm_error', regimes='g', **opts), structural(f)

    for cmd, cls in [('gm_lag', sp.GM_Lag_Regimes), ('gm_combo', sp.GM_Combo_Regimes),
                     ('gm_combo_hom', sp.GM_Combo_Hom_Regimes), ('gm_combo_het', sp.GM_Combo_Het_Regimes)]:
        for label, opts in [('err', dict(regime_err_sep=True)), ('lag', dict(regime_lag_sep=True)),
                            ('split', dict(regime_lag_sep=True, regime_err_sep=False)),
                            ('joint', dict(regime_lag_sep=False, regime_err_sep=True))]:
            f = cls(y, x, g, w=graph(), **opts)
            spec = model(cmd, regimes='g', **opts)
            yield cmd+'_'+label, spec, structural(f) | chow(f)

    for cmd, cls in [('tsls', sp.TSLS_Regimes), ('gm_lag', sp.GM_Lag_Regimes)]:
        ts = cmd == 'tsls'
        for label, opts in [('shared', dict(constant_regi='one')),
                            ('fixed', dict(cols2regi=[True, False] + ([True] if ts else []))),
                            ('fixedwx', dict(cols2regi=[True, False, True, False, True], slx_lags=1))]:
            if not ts and label == 'fixedwx':
                continue
            opts.update(regime_err_sep=True)
            if not ts:
                opts.update(regime_lag_sep=True)
            f = cls(y, x, regimes=g, w=graph(), **opts, **(iv if ts else {}))
            # Shared X precedes varying endogenous terms in spreg's positional tests.
            ref = structural(f) | dict(spreg_chow=np.vstack((f.chow.regi, f.chow.joint)))
            if not ts:
                ref.update(fitted=f.predy_e.ravel(), pred_error=f.e_pred.ravel(),
                           **{'tests/ak/stat': f.ak_test[0], 'tests/ak/p': f.ak_test[1]})
            yield cmd+'_'+label, model(cmd, regimes='g', **opts, **(fields if ts else {})), ref

    for order in (1, 2):
        opts = dict(regime_err_sep=True, regime_lag_sep=True, constant_regi='one', slx_lags=order)
        f = sp.GM_Lag_Regimes(y, x, regimes=g, w=graph(), **opts)
        ref = structural(f) | dict(fitted=f.predy_e.ravel(), pred_error=f.e_pred.ravel(),
                                   spreg_chow=np.vstack((f.chow.regi, f.chow.joint)))
        ref.update({'tests/ak/stat': f.ak_test[0], 'tests/ak/p': f.ak_test[1]})
        yield f'gm_sdm_shared_{order}', model('gm_sdm', regimes='g', **opts), ref

    for lag_q in (False, True):
        opts = dict(n_clusters=3, quorum=10, lag_q=lag_q)
        f = sp.GM_Lag_Endog_Regimes(y, x, graph(), **opts, **iv)
        ref = structural(f) | chow(f) | {'regionalization/labels': f.clusters}
        yield 'endog_iv_'+str(lag_q), model('gm_lag_endog_regimes', **opts, **fields), ref
    yield from systems(sp, d, y, x, g)


def systems(sp, d, y, x, g):
    from scipy.sparse import issparse
    from spreg.sur_error import BaseSURerrorML

    for cmd, cls in [('sur_error_gm', sp.SURerrorGM), ('sur_error_ml', sp.SURerrorML)]:
        for split in ([False, True] if cmd == 'sur_error_gm' else [True]):
            for flag in (['spat_diag', 'vm'] if cmd == 'sur_error_gm' else ['spat_diag', 'vm', None]):
                w = graph()
                args = {flag: True} if flag else {}
                spec = model(cmd, equations=[dict(y='ne', x=['a', 'z'])], **args)
                if split:
                    args['regimes'] = g
                    spec['options']['regimes'] = 'g'
                outputs = {0: y, 1: d['ne'][:, None]}
                inputs = {0: np.column_stack((np.ones(len(y)), x)),
                          1: np.column_stack((np.ones(len(y)), d['a'], d['z']))}
                f = cls(outputs, inputs, w=w, **args)
                if cmd == 'sur_error_gm':
                    ref = dict(beta=np.concatenate([v.ravel() for v in f.bSUR.values()]),
                               vm=f.varb, sigma=f.sig, errors=f.bigE.T)
                    ref['lambda'] = f.lamsur.ravel()
                else:
                    # Existing grouped SUR gate. The upstream sparse null LR can be infinite.
                    dense = {i: v.toarray() if issparse(v) else v for i, v in f.bigX.items()}
                    base = BaseSURerrorML(outputs, dense, w)
                    ref = precise_sur_error(sp, outputs, dense, w, base.lamols)
                    np.testing.assert_allclose(f.cliksurerr, ref['concentrated_loglik'], **LIMITS['phase5'])
                for index, residuals in enumerate(ref.pop('errors')):
                    ref[f'equations/{index}/residuals'] = residuals
                yield f'{cmd}_{split}_{flag}', spec, ref


if __name__ == '__main__':
    check_cases(cases, (71, 26735))
