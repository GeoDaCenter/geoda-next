"""Regression defaults, numerical edge cases and explicit alternatives (48–57)."""
import json
import numpy as np
from libpysal.weights import W, lat2W
from regression_completion import check_cases, inline
from regression_regimes_and_panels import columns
from regression_three_way import HERE, ROOT, queen


def cases(sp):
    from spreg.ols import BaseWLS
    from spreg import dgp

    def graph(scale='r', rows=12):
        w = lat2W(rows, 6)
        w.transform = scale
        return w

    def recipe(model, weights='rook', **opts):
        if model.startswith('panel_'):
            opts.update(time='year', unit='unit')
        return dict(model=model, x=['a','b'], y='y', options=opts,
                    **(weights if isinstance(weights, dict) else dict(weights=weights)))

    def stats(f):
        out = dict(beta=f.betas.ravel(), se=np.sqrt(np.diag(f.vm)), vm=f.vm)
        for name, attr in [('ak','ak_test'),('cfh','cfh_test'),('dwh','dwh')]:
            if hasattr(f, attr):
                out[f'tests/{name}/stat'], out[f'tests/{name}/p'] = getattr(f, attr)
        if hasattr(f, 'moran_res'):
            out.pop('vm')
            for field, v in zip(('value','stat','p'), f.moran_res):
                out['tests/moran/'+field] = v
        if getattr(f,'sp_multipliers',None):
            for field,v in zip(('adi','aii','ati'), f.sp_multipliers['simple']):
                out['impacts/'+field] = v
        return out

    def nonspat(f):
        out = stats(f)
        for name,attr in [('jb','jarque_bera'),('bp','breusch_pagan'),('kb','koenker_bassett')]:
            out[f'tests/{name}/stat'] = getattr(f,attr)[name]
            out[f'tests/{name}/p'] = getattr(f,attr)['pvalue']
        return out

    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y = d['y'][:,None]
    g = d['g'].tolist()
    n = len(y)
    flags = dict(moran=True, spat_diag=True)
    for scale in (0.5, 1., 2.):
        rows = graph().neighbors
        w = W(rows, {i:[scale]*len(v) for i,v in rows.items()})
        s = recipe('ols', inline(w.sparse), **flags)
        s['weights_transform'] = 'original'
        yield f'scale_{scale}', s, stats(sp.OLS(y,x,w=w,**flags))
    yield 'row', recipe('ols', **flags), stats(sp.OLS(y,x,w=graph(),**flags))

    file = ROOT/'assets/demo/Guerry.geojson'
    h = columns(file)
    adj = dict(enumerate(queen(json.loads(file.read_bytes())['features'])))
    hy = h['Crm_prs'][:,None]
    hx = np.column_stack([h['Litercy'],h['Wealth']])
    spec = dict(x=['Litercy','Wealth'], y='Crm_prs', weights='queen')
    for scale in ('binary','row'):
        w = W(adj)
        w.transform = scale[0]
        yield 'guerry_'+scale, dict(spec, model='ols', weights_transform=scale, options=flags), stats(sp.OLS(hy,hx,w=w,**flags))
    yield 'guerry_bounds', dict(spec,model='gm_lag',options=dict(w_lags=2)), stats(sp.GM_Lag(hy,hx,w=w,w_lags=2))

    for layout, opts in [('slope',dict(cols2regi=[True,False])), ('intercept',dict(constant_regi='one'))]:
        for flag in (None,False,True):
            args = {} if flag is None else dict(regime_err_sep=flag)
            yield layout+str(flag), recipe('ols','none',regimes='g',**opts,**args), stats(sp.OLS_Regimes(y,x,g,**opts,**args))
    opts = dict(regime_err_sep=False,nonspat_diag=True)
    yield 'joint_tests', recipe('ols','none',regimes='g',**opts), nonspat(sp.OLS_Regimes(y,x,g,**opts))
    yield 'binary_slx', recipe('slx',regimes='g',regime_err_sep=False)|dict(weights_transform='binary'), stats(
        sp.OLS_Regimes(y,x,g,w=graph('b'),regime_err_sep=False,slx_lags=1))
    f = sp.GM_Error(y,x,w=graph('b'))
    yield 'binary_error', recipe('gm_error')|dict(weights_transform='binary'), dict(
        beta=f.betas.ravel(),vm=f.vm,e_filtered=f.e_filtered.ravel())
    for model, cls in [('lag',sp.ML_Lag),('gm_lag',sp.GM_Lag)]:
        yield model, recipe(model), stats(cls(y,x,w=graph()))
        regional = getattr(sp, cls.__name__+'_Regimes')
        yield model+'_regimes', recipe(model,regimes='g'), stats(regional(y,x,g,w=graph()))
        durbin = 'sdm' if model=='lag' else 'gm_sdm'
        yield durbin, recipe(durbin,regimes='g'), stats(regional(y,x,g,w=graph(),slx_lags=1))
    for flag in (True,False):
        yield 'tsls'+str(flag), recipe('tsls', yend=['end'],q=['q','z'],nonspat_diag=flag), stats(sp.TSLS(
            y,x,yend=d['end'][:,None],q=np.column_stack([d['q'],d['z']]),w=graph(),nonspat_diag=flag))
    for model, cls in [('lag',sp.ML_Lag),('error',sp.ML_Error)]:
        raw = graph('b')
        numeric = W(raw.neighbors,{i:[5. if abs(i-j)==6 else 1. for j in row] for i,row in raw.neighbors.items()})
        directed = W({i:[(i+1)%n,(i+6)%n] for i in range(n)})
        island = W({i:row if i else [] for i,row in raw.neighbors.items()}, silence_warnings=True)
        for label,w,method in [('numeric',numeric,'ORD'),('directed',directed,'LU'),
                               ('directed',directed,'ORD'),('island',island,'FULL')]:
            w.transform='r'
            f = cls(y,x,w=w,method=method)
            yield '_'.join([label,model,method]), recipe(model,inline(w.sparse),method=method), dict(stats(f),loglik=f.logll)
    for name,col,v in [('duplicate','g',np.array(g)==1),('two_rows','b',np.arange(n)<2)]:
        s = recipe('wls','none',observation_weights=v.astype(float).tolist())
        s['x'][1] = col
        f = BaseWLS(y,np.column_stack([np.ones(n),x[:,0],d[col]]),v[:,None].astype(float))
        yield name, s, stats(f)
    for i,(var,cor) in enumerate([([1,2],.3),([1,1],-.45),([2,1],.7),([1,2],0.)]):
        cfg = dict(method='bivnormal',mu=[1,-2],varu=var,cor=cor)
        s = dict(model='dgp',x=['a','b'],options=dict(family='ols',beta=[1,2,3],rng='numpy',seed=42,generate_x=cfg))
        yield 'biv'+str(i), s, dict(columns=dgp.make_x(np.random.default_rng(42),n,**cfg).T)

    p = columns(HERE/'phase5-panel.geojson')
    order = np.lexsort((p['unit'],p['year']))
    px = np.column_stack([p['a'],p['b']])[order]
    py = p['y'][order,None]
    for model,cls,ids in [('panel_pool',sp.PooledOLS,['LM1','LM2','LMJ']),
                          ('panel_re',sp.PanelRE,['LMC_spatial']),
                          ('panel_error_pool',sp.ML_ErrorPooled,['LMC_RE']),
                          ('panel_gm_error_pool',sp.GM_ErrorPooled,['LMC_RE']),
                          ('panel_lag_fe',sp.ML_LagFE,[]),('panel_lag_re',sp.ML_LagRE,[])]:
        f = cls(py,px,w=graph(rows=6))
        out = stats(f)
        if ids:
            assert len(f.bsk)==len(ids)
            for name,row in zip(ids,f.bsk.to_numpy()):
                for key,v in zip(['stat','df','p'],row[1:]):
                    out[f'tests/{name}/{key}'] = v
        if model=='panel_re':
            out['tests/hausman/stat']=f.hausman_stat
            out['tests/hausman/p']=f.hausman_p
        yield model,recipe(model),out
    opts = dict(nonspat_diag=True,spat_diag=False)
    yield 'panel_tests',recipe('panel_pool','none',**opts),nonspat(sp.PooledOLS(py,px,w=graph(rows=6),**opts))


if __name__=='__main__':
    check_cases(cases,(45,2080))
