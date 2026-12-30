"""Live comparisons for independent IV, SKATER, nonlinear and boundary settings."""
import json
import numpy as np
from libpysal.weights import W
from regression_compatibility import graph, stats, chow
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE, ROOT, queen


def independent_iv(sp):
    for sample in ('grid', 'guerry'):
        if sample == 'grid':
            d = columns(HERE/'phase5-grid.geojson')
            response, fields, end, q, field = 'y', ['a', 'b'], 'end', ['q', 'z'], 'g'
            groups, weights, w = d[field].tolist(), 'rook', graph()
        else:
            path = ROOT/'assets/demo/Guerry.geojson'
            d = columns(path)
            response, fields, end, q, field = 'Crm_prs', ['Litercy', 'Wealth'], 'Crm_prp', ['Donatns', 'Suicids'], 'Region'
            features = json.loads(path.read_bytes())['features']
            groups = [f['properties'][field] for f in features]
            weights, w = 'queen', W(dict(enumerate(queen(features))))
            w.transform = 'r'
        y = d[response][:, None]
        x = np.column_stack([d[c] for c in fields])
        iv = dict(yend=d[end][:, None], q=np.column_stack([d[c] for c in q]))
        for label, kw in [('default', {}), ('white', dict(robust='white')),
                          ('ml', dict(sig2n_k=False)), ('wx', dict(slx_lags=1)),
                          ('mask', dict(slx_lags=2, slx_vars=[True, False])),
                          ('ak', dict(spat_diag=True)), ('wx_ak', dict(slx_lags=1, spat_diag=True))]:
            f = sp.TSLS_Regimes(y, x, regimes=groups, w=w, regime_err_sep=True, **iv, **kw)
            spec = dict(model='tsls', weights=weights, y=response, x=fields,
                        options=dict(regimes=field, regime_err_sep=True, yend=[end], q=q, **kw))
            ref = dict(beta=f.betas.ravel(), residuals=f.u.ravel(), predy=f.predy.ravel()) | chow(f)
            if kw.get('spat_diag'):
                ref['tests/ak/stat'], ref['tests/ak/p'] = f.ak_test
            else:
                ref.update(stats(f))
            yield sample+'_iv_'+label, spec, ref



def regions(sp):
    from spreg.ols import BaseOLS
    from spreg.twosls import BaseTSLS
    from spreg.twosls_sp import BaseGM_Lag
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y = d['y'][:, None]
    for cmd, cls in [('ols', sp.OLS_Endog_Regimes), ('tsls', sp.TSLS_Endog_Regimes),
                     ('gm_lag', sp.GM_Lag_Endog_Regimes)]:
        fields = dict(yend=['end'], q=['z']) if cmd == 'tsls' else {}
        iv = dict(yend=d['end'][:, None], q=d['z'][:, None]) if fields else {}
        variants = [('white',dict(robust='white')), ('variance',dict(sig2n_k=False)),
                    ('spatial',dict(spat_diag=True)), ('wx',dict(slx_lags=1)),
                    ('fixed',dict(constant_regi='one', cols2regi=[True,False], regime_err_sep=cmd=='gm_lag'))]
        if cmd == 'gm_lag':
            variants.extend([('higher',dict(w_lags=2)), ('classic',dict(robust=None))])
        for label, kw in variants:
            f = cls(y, x, w=graph(), n_clusters=3, quorum=10, **iv, **kw)
            opts = dict(kw)
            if label == 'classic':
                opts['robust'] = 'classic'
            ref = dict(beta=f.betas.ravel(), residuals=f.u.ravel(),
                       **{'regionalization/labels':f.clusters}) | chow(f)
            if hasattr(f,'vm'):
                ref.update(stats(f))
            if hasattr(f,'ak_test'):
                ref['tests/ak/stat'], ref['tests/ak/p'] = f.ak_test
            if hasattr(f,'lm_error'):
                ref['tests/lmerr/stat'], ref['tests/lmerr/p'] = f.lm_error
                ref['tests/lmlag/stat'], ref['tests/lmlag/p'] = f.lm_lag
            yield cmd+'_'+label, model(cmd+'_endog_regimes', n_clusters=3, quorum=10, **fields, **opts), ref

    for scorer, cls in [('ols',BaseOLS), ('tsls',BaseTSLS), ('gm_lag',BaseGM_Lag)]:
        w = graph()
        data = dict(reg=cls, y=y, x=x)
        opts = dict(scorer=scorer, n_clusters=3, quorum=10)
        if scorer == 'gm_lag':
            data.update(w=w)
        if scorer == 'tsls':
            data.update(yend=d['end'][:,None],q=d['z'][:,None])
            opts.update(yend=['end'], q=['z'])
        f = sp.Skater_reg().fit(3,w,data=x,data_reg=data,quorum=10,trace=True)
        ref = {'regionalization/labels':f.current_labels_}
        for i, (_, cut) in enumerate(f._trace[1:]):
            ref[f'regionalization/cuts/{i}/sse'] = cut.score
        yield 'skater_'+scorer, model('skater_reg', **opts), ref


def options(sp):
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y = d['y'][:, None]
    coords = np.column_stack([d['east'],d['north']])
    for key, kw in [('leaf',dict(leafsize=8)), ('norm',dict(options=dict(norm=2)))]:
        f = sp.NSLX(d['ne'][:,None],x,coords,params=[(5,np.inf,'exponential')],
                    slx_vars=[True,False],var_flag=0,**kw)
        yield 'bfgs_'+key, model('nslx','none','ne',coords=['east','north'],neighbors=5,
              transform='exponential',slx_vars=[True,False],var_flag=0,**kw), stats(f)
    for method in ('newton','bfgs','ncg'):
        f = sp.Probit(d['binary'][:,None],x,optim=method,maxiter=2)
        opts = dict(optim=method,maxiter=2)
        if method=='newton':
            opts['return_last'] = True
        yield 'probit_'+method, model('probit','none','binary',**opts), stats(f)
    for mode in (True,False):
        f = sp.GMM_Error(y,x,w=graph(),spat_diag=mode)
        yield 'gmm_diag_'+str(mode), model('gmm_error',spat_diag=mode), stats(f)
    for name, cls in [('gm_combo',sp.GM_Combo),('gm_combo_hom',sp.GM_Combo_Hom)]:
        f = cls(y,x,w=graph(),slx_lags=2,hard_bound=True)
        assert abs(f.betas[-2,0])>1
        yield name+'_lambda_bound', model(name,slx_lags=2,hard_bound=True,strict_rho=False), stats(f) | dict(
            residuals=f.u.ravel(), fitted=f.predy_e.ravel(), pred_error=f.e_pred.ravel())


def portable(sp, archive=False, predictors=("a","b")):
    # The new portable mode targets a canonical basis and the likelihood
    # optimum. Use NumPy to build the basis independently and request a
    # precise gradient from SciPy on spreg's own likelihood. The historical
    # defaults are checked separately in regression_compatibility.py.
    from unittest.mock import patch
    from spreg import panel_re
    from scipy.optimize import minimize
    eigh = np.linalg.eigh

    def precise(*args, **kw):
        fit = minimize(*args, **kw, jac='3-point', options=dict(gtol=1e-9, ftol=1e-14))
        assert fit.success and np.max(np.abs(fit.jac)) < 1e-5
        return fit

    basis = {}

    def canonical(w):
        eig, vec = eigh(w)
        out = []
        start = 0
        while start < len(eig):
            end = np.searchsorted(eig, eig[start]+1e-12, side='right')
            span = vec[:,start:end]
            proj = span @ span.T
            for _ in range(start,end):
                diag = np.diag(proj)
                axis = np.flatnonzero(diag>=diag.max()-1e-12)[0]
                v = proj[:,axis] / np.linalg.norm(proj[:,axis])
                out.append(v)
                proj -= np.outer(v,v)
            start = end
        q = np.column_stack(out)
        eig[np.abs(np.abs(eig)-1)<=1e-12] = np.nextafter(np.sign(eig[np.abs(np.abs(eig)-1)<=1e-12]),0.)
        np.testing.assert_allclose(q.T@q, np.eye(len(eig)), atol=1e-10)
        np.testing.assert_allclose(w@q, q*eig, atol=1e-10)
        basis.update(eigenvalues=eig.tolist(), eigenvectors=q.T.tolist())
        return eig, q

    d = columns(HERE/'phase5-panel.geojson')
    order = np.lexsort((d['unit'],d['year']))
    x = np.column_stack([d[k] for k in predictors])[order]
    with patch.object(panel_re.la,'eigh',side_effect=canonical) as decomposition, patch.object(panel_re,'minimize',precise):
        f = sp.Panel_RE_Error(d['y'][order,None],x,graph(6))
        assert decomposition.call_count==1
    opts = dict(time='year', unit='unit', legacy_portable=True)
    if archive:
        opts.update(legacy_spectrum=basis)
    spec = model('panel_error_re_legacy', **opts)
    spec['x'] = list(predictors)
    yield 'panel_canonical', spec, stats(f)


def cases(sp):
    yield from independent_iv(sp)
    yield from regions(sp)
    yield from options(sp)
    yield from portable(sp)


if __name__ == '__main__':
    check_cases(cases, (44, 12337))
