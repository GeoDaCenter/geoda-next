"""Nonlinear optimizers, public vs two-step OGMM, and SKATER scoring."""
import numpy as np
from scipy.optimize import minimize
from scipy.spatial.distance import cdist
from regression_compatibility import graph, stats
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE


def probit_cases(sp, d, x):
    for method in ['newton', 'ncg', 'bfgs']:
        for lag in [0, 1, 2]:
            for partial in ([False, True] if lag else [False]):
                for zero in [False, True]:
                    opts = dict(optim=method, spat_diag=True, predflag=True)
                    if lag:
                        opts.update(slx_lags=lag)
                    if partial:
                        opts.update(slx_vars=[True, False])
                    if zero:
                        opts.update(bstart=[0.] * (3 + lag * (1 if partial else 2)))
                    fit = sp.Probit(d['binary'][:, None], x, w=graph(), **opts)
                    ref = dict(**stats(fit), fitted=fit.predy.ravel(), classification=fit.predybin.ravel(),
                               loglik=fit.logl, slopes=fit.slopes.ravel())
                    for field in ['predtable', 'fit']:
                        for key, value in getattr(fit, field).items():
                            ref[f'{field}/{key}'] = value
                    for test in ['Pinkse_error', 'KP_error', 'PS_error']:
                        ref[f'tests/{test}/stat'], ref[f'tests/{test}/p'] = getattr(fit, test)
                    key = f'{method}_{lag}_{int(partial)}_{int(zero)}'
                    yield key, model('probit', 'rook', 'binary', **opts), ref


def iv_cases(sp, d, x):
    from spreg.utils import sp_att
    from spreg.twosls_regimes import _optimal_weight
    iv = dict(yend=d['end'][:, None], q=np.column_stack([d['q'], d['z']]))
    fields = dict(yend=['end'], q=['q', 'z'], robust='ogmm')
    y = d['y'][:, None]
    for cmd, cls in [('tsls', sp.TSLS), ('gm_lag', sp.GM_Lag)]:
        for lag in [0, 1, 2]:
            wx = dict(slx_lags=lag) if lag else {}
            for mode in ['optimal', 'spreg']:
                for diag in ([None, True, False] if cmd == 'tsls' and mode == 'spreg' else [None]):
                    args = dict(wx, spat_diag=mode == 'spreg')
                    if diag is not None:
                        args.update(nonspat_diag=diag)
                    opts = dict(fields, **args, ogmm_mode=mode)
                    w = graph()
                    if mode == 'spreg':
                        fit = cls(y, x, w=w, robust='ogmm', **iv, **args)
                    else:
                        fit = cls(y, x, w=w, **iv, **args)
                        _optimal_weight(fit, False)
                    # Recompute the structural and reduced predictions after the
                    # two-step update. spreg caches the initial reduced form.
                    pred = fit.z @ fit.betas if mode == 'optimal' else fit.predy
                    ref = dict(**stats(fit), predy=pred.ravel(), residuals=(y-pred).ravel())
                    ref['solver/ogmm_mode'] = mode
                    reduced, error = pred, y-pred
                    if cmd == 'gm_lag':
                        reduced, error, _ = sp_att(w, y, pred, fit.z[:, -1:], fit.betas[-1, 0])
                        if mode == 'spreg':
                            np.testing.assert_allclose(reduced, fit.predy_e)
                            np.testing.assert_allclose(error, fit.e_pred)
                    ref.update(fitted=reduced.ravel(), pred_error=error.ravel())
                    if mode == 'spreg':
                        ref['solver/covariance'] = 'white'
                        for name, key in [('dwh','dwh'), ('ak_test','ak'), ('cfh_test','cfh')]:
                            if hasattr(fit, name):
                                ref[f'tests/{key}/stat'], ref[f'tests/{key}/p'] = getattr(fit, name)
                    yield f'{cmd}_{mode}_{lag}_{diag}', model(cmd, **opts), ref


def skater_cases(sp, x):
    weights = [0.25, 2.]
    for metric in ['euclidean', 'sqeuclidean', 'cityblock']:
        for center, reduction in [('mean', 'sum'), ('midrange', 'mean'), ('median', 'median')]:
            def distance(X, Y=None):
                return cdist(X, X if Y is None else Y, metric=metric, w=weights)

            def midrange(X, axis):
                return (X.max(axis=axis) + X.min(axis=axis)) * .5

            fit = sp.Skater_reg(dissimilarity=distance, reduction=getattr(np, reduction),
                                center=midrange if center == 'midrange' else getattr(np, center))
            fit.fit(2, graph(), data=x, quorum=10)
            opts = dict(n_clusters=2, quorum=10, criterion='attributes', attributes=['a','b'],
                        dissimilarity='manhattan' if metric == 'cityblock' else metric,
                        center=center, reduction=reduction, attribute_weights=weights)
            yield f'skater_{metric}_{center}', model('skater_reg', **opts), {
                'regionalization/labels': fit.current_labels_,
                'regionalization/cuts/0/score': fit._trace[-1][1].score}


def nslx_cases(sp, d, x, stable=False, sensitivity=False):
    from spreg.nslx import nlmod, nslxobj
    from spreg.utils import make_wnslx
    coords = np.column_stack([d['east'], d['north']])
    design = np.column_stack([np.ones(len(x)), x])
    for kind, dep in [('exponential', 'ne'), ('power', 'npow')]:
        y = d[dep][:, None]
        for k in [4, 5, 8, 10]:
            w = make_wnslx(coords, (k, np.inf, kind))
            # Dropping explicit zeros implements lim(t^a log(t)) = 0 for a>0.
            if kind == 'power':
                assert np.count_nonzero(w.data == 0.) == len(y)
                w.eliminate_zeros()
            for width in [1, 2]:
                xw = x[:, :width]
                opts = dict(coords=['east', 'north'], transform=kind, neighbors=k,
                            slx_vars=[True, width == 2])
                start = np.r_[np.linalg.solve(design.T @ design, design.T @ y).ravel(), np.ones(width)]

                def objective(v):
                    return nslxobj(v, y, design, xw, [w], [kind], False).item()

                def derivatives(v):
                    # The likelihood derivative differs from the exponential
                    # reporting derivative in spreg. Compute it independently.
                    wy = nlmod(v[3:], xw, [w], [kind])
                    u = y.ravel() - design @ v[:3] - wy.sum(axis=1)
                    steps = (v + np.sqrt(np.finfo(float).eps)) - v
                    deriv = []
                    for j, a in enumerate(v[3:]):
                        z = w.copy()
                        log = -w.data if kind == 'exponential' else np.log(w.data)
                        slope = np.expm1(steps[j+3]*log) / steps[j+3] if stable else log
                        z.data = np.exp(a * log) * slope
                        deriv.append(z @ xw[:, j])
                    slopes = np.column_stack([design, *deriv])
                    return slopes, u, steps

                def jac(v):
                    slopes, u, steps = derivatives(v)
                    score = -2 * slopes.T @ u
                    return score + steps * (slopes**2).sum(axis=0) if stable else score

                settings = dict(return_all=True)
                if width == 1:
                    settings['hess_inv0'] = np.diag([1., .75, 1., .5])
                fit = minimize(objective, start, method='BFGS', jac=jac, options=settings)
                assert fit.success and np.all(fit.x[3:] > 0)
                sigma = fit.fun / len(y)
                if sensitivity:
                    J = derivatives(fit.x)[0]
                    decay = np.sqrt(np.diag(np.linalg.inv(J.T @ J))[3:] * sigma)
                    settings_json = dict(return_all=True)
                    if width == 1:
                        settings_json['hess_inv0'] = settings['hess_inv0'].tolist()
                    yield f'signal_{kind}_{k}_{width}', model(
                        'nslx','none',dep,**opts,var_flag=0,conv_flag=True,options=settings_json), {
                            'solver/decay_se':decay, 'solver/decay_signal':fit.x[3:]/decay,
                            'solver/gradient_inf':np.max(np.abs(fit.jac)), 'solver/termination':'gradient',
                            'solver/inverse_hessian':fit.hess_inv, 'beta':fit.x}
                    continue
                report = nlmod(fit.x[3:], xw, [w], [kind], gradflag=1)
                for flag in [0, 1]:
                    vm = fit.hess_inv * sigma
                    if flag:
                        vm = np.zeros_like(vm)
                        vm[:3,:3] = sigma * np.linalg.inv(design.T @ design)
                        vm[3:,3:] = sigma * np.linalg.inv(report.T @ report)
                    options = dict(return_all=True)
                    if width == 1:
                        options['hess_inv0'] = settings['hess_inv0'].tolist()
                    ref = dict(beta=fit.x, vm=vm, se=np.sqrt(np.diag(vm)), sigma2=sigma, sse=fit.fun)
                    ref.update({'solver/status':fit.status, 'solver/message':fit.message,
                                'solver/iterations':fit.nit, 'solver/allvecs':fit.allvecs,
                                'solver/gradient':'stable_forward' if stable else 'analytic'})
                    controls = dict(verbose=True) if stable else dict(gradient='analytic')
                    if stable:
                        ref['solver/sse_path'] = [objective(v) for v in fit.allvecs]
                        if not flag:
                            ref['solver/inverse_hessian'] = fit.hess_inv
                    yield f'jac_{kind}_{k}_{width}_{flag}', model(
                        'nslx', 'none', dep, **opts, var_flag=flag, conv_flag=1, **controls, options=options), ref
    if stable:
        return
    # Direct public constructor with forward differences and vector steps.
    eps = [1e-7] * 4
    f = sp.NSLX(d['ne'][:, None], x, coords, params=[(5,np.inf,'exponential')],
                slx_vars=[True,False], var_flag=1, options=dict(eps=np.array(eps)))
    yield 'vector_eps', model('nslx', 'none', 'ne', coords=['east','north'], neighbors=5,
                              slx_vars=[True,False], options=dict(eps=eps)), stats(f)


def cases(sp):
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    yield from probit_cases(sp, d, x)
    yield from iv_cases(sp, d, x)
    yield from skater_cases(sp, x)
    yield from nslx_cases(sp, d, x)


if __name__ == '__main__':
    check_cases(cases, (90, 17023))
