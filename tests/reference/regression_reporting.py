"""Pooled solvers, finite GMM updates and optional spatial diagnostics."""
import json
import numpy as np
from libpysal.weights import Kernel, W

from regression_compatibility import graph, stats
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE, ROOT, queen


def panel_cases(sp):
    data = columns(HERE / 'phase5-panel.geojson')
    order = np.lexsort((data['unit'], data['year']))
    x = np.column_stack([data['a'], data['b']])[order]
    y = data['y'][order, None]
    layout = dict(time='year', unit='unit')
    for t in [0, 1]:
        base = dict(time_effects=bool(t))
        fit = sp.PanelFE(y, x, graph(6), **base)
        yield f'panel_fe_graph_{t}', model('panel_fe', **layout, **base), stats(fit)
        for lag in [0, 1]:
            opts = dict(base)
            if lag:
                opts.update(slx_lags=1, slx_vars=[True, False])
            suffix = f'{t}_{lag}'
            off = dict(opts, spat_diag=False, BSK_list=['LM1'])
            fit = sp.PooledOLS(y, x, graph(6), **off)
            assert not hasattr(fit, 'bsk')
            yield 'panel_off_' + suffix, model('panel_pool', **layout, **off), stats(fit)
            for method in ['FULL', 'ORD', 'LU']:
                ml = dict(opts, method=method)
                fit = sp.ML_ErrorPooled(y, x, graph(6), **ml)
                yield f'panel_ml_{suffix}_{method}', model('panel_error_pool', **layout, **ml), dict(
                    **stats(fit), loglik=fit.logll, e_filtered=fit.e_filtered.ravel()[np.argsort(order)])
            for limit in [2, 4, 50]:
                for step in [0, 1]:
                    gm = dict(opts, max_iter=limit, step1c=bool(step))
                    fit = sp.GM_ErrorPooled(y, x, graph(6), **gm)
                    spec = model('panel_gm_error_pool', **layout, **gm)
                    yield f'panel_gm_{suffix}_{limit}_{step}', spec, dict(
                        **stats(fit), **{'solver/iterations': fit.iteration, 'solver/iter_stop': fit.iter_stop},
                        e_filtered=fit.e_filtered.ravel()[np.argsort(order)])


def iv_and_ols(sp, d, x, y, iv, fields):
    coords = np.column_stack([d['east'], d['north']])
    kernel = Kernel(coords, bandwidth=1.5, fixed=True, function='triangular', diagonal=True)
    names = dict(ak_test='ak', cfh_test='cfh', dwh='dwh', lm_lag='lmlag', lm_error='lmerr',
                 rlm_lag='rlmlag', rlm_error='rlmerr', lm_sarma='sarma', lm_wx='lmwx',
                 rlm_wx='rlmwx', rlm_durlag='rlmdurlag', lm_spdurbin='lmspdurbin')
    for cmd, cls in [('ols', sp.OLS), ('tsls', sp.TSLS), ('gm_lag', sp.GM_Lag)]:
        for cov in ['classic', 'white', 'hac']:
            for lag in [0, 1, 2]:
                modes = [('on', dict(spat_diag=True)), ('off', dict(spat_diag=False))]
                if cmd == 'tsls' and cov != 'classic':
                    modes += [('dwh', dict(nonspat_diag=True)), ('skip', dict(nonspat_diag=False))]
                for label, opts in modes:
                    if lag:
                        opts.update(slx_lags=lag)
                    if cov != 'classic':
                        opts.update(robust=cov)
                    args = opts.copy()
                    if cov == 'hac':
                        args.update(gwk=kernel)
                        opts.update(kernel=dict(x='east', y='north', bandwidth=1.5))
                    if cmd == 'tsls':
                        args.update(iv)
                        opts.update(fields)
                    fit = cls(y, x, w=graph(), **args)
                    ref = stats(fit)
                    if cmd == 'ols' and cov == 'classic':
                        del ref['vm']  # GeoDa's classic OLS summary reports the diagonal only.
                    for attr, key in names.items():
                        if hasattr(fit, attr):
                            stat, p = getattr(fit, attr)
                            ref[f'tests/{key}/stat'] = stat
                            ref[f'tests/{key}/p'] = p
                    kind = 'slx' if cmd == 'ols' and lag else cmd
                    yield f'{kind}_{cov}_{lag}_{label}', model(kind, **opts), ref


def cases(sp):
    yield from panel_cases(sp)
    grid = columns(HERE / 'phase5-grid.geojson')
    x = np.column_stack([grid['a'], grid['b']])
    y = grid['y'][:, None]
    iv = dict(yend=grid['end'][:, None], q=np.column_stack([grid['q'], grid['z']]))
    fields = dict(yend=['end'], q=['q', 'z'])
    yield from iv_and_ols(sp, grid, x, y, iv, fields)
    path = ROOT / 'assets/demo/Guerry.geojson'
    data = columns(path)
    neighbors = queen(json.loads(path.read_bytes())['features'])
    for family in ['GM_Error', 'GM_Endog_Error', 'GM_Combo']:
        for variant in ['Het', 'Hom']:
            cls = getattr(sp, family + '_' + variant)
            cmd = cls.__name__.lower()
            endog = family == 'GM_Endog_Error'
            for real in ([False] if endog else [False, True]):
                for limit in [1, 2, 4, 50]:
                    for step in ([0, 1] if variant == 'Het' else [0]):
                        opts = dict(max_iter=limit)
                        if variant == 'Het':
                            opts.update(step1c=bool(step))
                        if real:
                            w = W(dict(enumerate(neighbors)))
                            w.transform = 'r'
                            spec = dict(model=cmd, y='Crm_prs', x=['Litercy', 'Wealth'],
                                        weights='queen', options=opts)
                            xx = np.column_stack([data[name] for name in spec['x']])
                            fit = cls(data[spec['y']][:, None], xx, w=w, **opts)
                        else:
                            spec = model(cmd, **opts, **(fields if endog else {}))
                            fit = cls(y, x, w=graph(), **opts, **(iv if endog else {}))
                        prefix = 'guerry_' if real else 'iter_gmm_'
                        yield f'{prefix}{cmd}_{limit}_{step}', spec, dict(
                            **stats(fit), **{'solver/iterations': fit.iteration, 'solver/iter_stop': fit.iter_stop})


if __name__ == '__main__':
    check_cases(cases, (168, 10600))
