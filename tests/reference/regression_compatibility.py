"""Live spreg checks for independent regimes, KKP, GMM and system diagnostics."""
import json
import numpy as np
from libpysal.weights import W, lat2W
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE, ROOT, queen


def graph(rows=12):
    w = lat2W(rows, 6)
    w.transform = 'r'
    return w


def stats(f):
    return dict(beta=f.betas.ravel(), se=np.sqrt(np.diag(f.vm)), vm=f.vm)


def chow(f):
    out = {}
    for i, (stat, prob) in enumerate(f.chow.regi):
        out[f'tests/chow_{i}/stat'] = stat
        out[f'tests/chow_{i}/p'] = prob
    out['tests/chow_joint/stat'], out['tests/chow_joint/p'] = f.chow.joint
    return out


def cases(sp):
    from spreg.w_utils import symmetrize

    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y, g = d['y'][:, None], d['g'].tolist()
    for cmd in ['ols', 'slx']:
        order = int(cmd == 'slx')
        for label, settings in [('shared', dict(cols2regi=[True, False]*(order+1))),
                                ('intercept', dict(constant_regi='one')),
                                ('many', dict(constant_regi='many'))]:
            for flag in (None, True, False):
                kw = settings.copy()
                if flag is not None:
                    kw['regime_err_sep'] = flag
                f = sp.OLS_Regimes(y, x, g, w=graph(), slx_lags=order, **kw)
                yield f'{cmd}_{label}_{flag}', model(cmd, regimes='g', **kw), stats(f)

    for cmd, cls in [('sdm', sp.ML_Lag_Regimes), ('sdem', sp.ML_Error_Regimes),
                     ('gm_sdm', sp.GM_Lag_Regimes), ('gm_lag', sp.GM_Lag_Regimes)]:
        kw = dict(regime_err_sep=True) if cmd == 'sdem' else dict(regime_lag_sep=True)
        if cmd.startswith('gm_'):
            kw['regime_err_sep'] = True
        f = cls(y, x, g, w=graph(), slx_lags=int(cmd != 'gm_lag'), **kw)
        ref = stats(f) | chow(f)
        yield cmd+'_split', model(cmd, regimes='g', **kw), ref
        if cmd != 'gm_lag':
            yield cmd+'_mode', model(cmd, regimes='g', regime_mode='separate'), ref
        else:
            for robust in ['white', 'classic']:
                f = cls(y, x, g, w=graph(), robust=None if robust=='classic' else robust, **kw)
                yield cmd+'_'+robust, model(cmd, regimes='g', robust=robust, **kw), stats(f)

    h = ROOT/'assets/demo/Guerry.geojson'
    data = columns(h)
    edges = queen(json.loads(h.read_bytes())['features'])
    for cmd in ['ols', 'slx']:
        for label, kw in [('default', {}), ('many', dict(constant_regi='many')),
                          ('separate', dict(constant_regi='many', regime_err_sep=True)),
                          ('joint', dict(constant_regi='many', regime_err_sep=False))]:
            w = W(dict(enumerate(edges)))
            w.transform = 'r'
            f = sp.OLS_Regimes(data['Crm_prs'][:, None], np.column_stack([data['Litercy'], data['Wealth']]),
                               data['Region'].tolist(), w=w, slx_lags=int(cmd=='slx'), **kw)
            spec = dict(model=cmd, x=['Litercy','Wealth'], y='Crm_prs', weights='queen',
                        options=dict(regimes='Region', **kw))
            yield f'guerry_{cmd}_{label}', spec, stats(f)

    p = columns(HERE/'phase5-panel.geojson')
    order = np.lexsort((p['unit'], p['year']))
    py = p['y'][order, None]
    px = np.column_stack([p['a'], p['b']])[order]
    panel = dict(unit='unit', time='year')
    for full in [False, True]:
        f = sp.GM_KKP(py, px, graph(6), full_weights=full, regimes=p['g'][order[:36]].tolist())
        ref = dict(beta=f.betas.ravel(), vm=f.vm, residuals=f.u.ravel()[np.argsort(order)]) | chow(f)
        yield 'panel_kkp_'+str(full), model('panel_gm_error_re', **panel, regimes='g', full_weights=full), ref

    # Only W's eigenpairs cross the language boundary. The optimizer starts
    # at (0, 0.1) and is independent of the fitted Python parameters.
    vals, vecs = np.linalg.eigh(symmetrize(graph(6)).toarray())
    spectrum = dict(eigenvalues=vals.tolist(), eigenvectors=vecs.T.tolist())
    f = sp.Panel_RE_Error(py, px, graph(6))
    yield 'panel_spectrum', model('panel_error_re_legacy', **panel, legacy_spectrum=spectrum), stats(f)

    for cmd, cls in [('gm_combo', sp.GM_Combo), ('gm_combo_hom', sp.GM_Combo_Hom)]:
        for flag in [None, False]:
            kw = dict(slx_lags=2)
            if flag is not None:
                kw['hard_bound'] = flag
            f = cls(y, x, w=graph(), **kw)
            assert abs(f.betas[-2, 0]) > 1
            yield cmd+'_bound_'+str(flag), model(cmd, **kw), stats(f) | dict(
                residuals=f.u.ravel(), fitted=f.predy_e.ravel(), pred_error=f.e_pred.ravel())
    for limit in [1, 2, 3]:
        kw = dict(slx_lags=2, max_iter=limit)
        f = sp.GM_Combo_Het(y, x, w=graph(), **kw)
        yield f'het_{limit}', model('gm_combo_het', **kw), stats(f)

    for cmd, cls in [('sur', sp.SUR), ('sur_error_ml', sp.SURerrorML),
                     ('sur_error_gm', sp.SURerrorGM), ('three_sls', sp.ThreeSLS), ('sur_lag_iv', sp.SURlagIV)]:
        for flag in [None, False, True]:
            kw = {} if flag is None else dict(nonspat_diag=flag)
            rhs = dict(y='ne', x=['a','z'])
            opts = dict(equations=[rhs], **kw)
            if cmd in ('three_sls','sur_lag_iv'):
                rhs.update(yend=['end'], q=['q'])
                opts.update(yend=['end'], q=['q'])
                kw.update(bigyend={i:d['end'][:,None] for i in range(2)},
                          bigq={i:d['q'][:,None] for i in range(2)})
            if cmd.startswith('sur_'):
                kw['w'] = graph()
            f = cls({0:y, 1:d['ne'][:,None]},
                    {0:np.column_stack([np.ones(len(y)), x]),
                     1:np.column_stack([np.ones(len(y)), d['a'], d['z']])}, **kw)
            b = f.b3SLS if hasattr(f,'b3SLS') else f.bSUR
            ref = dict(beta=np.concatenate([v.ravel() for v in b.values()]))
            for name in ['lmtest','lrtest']:
                if getattr(f,name,None) is not None:
                    stat, _, prob = getattr(f,name)
                    ref['tests/'+name+'/stat'] = stat
                    ref['tests/'+name+'/p'] = prob
            yield cmd+'_diag_'+str(flag), model(cmd, 'rook' if 'w' in kw else 'none', **opts), ref


if __name__ == '__main__':
    check_cases(cases, (60, 8311))
