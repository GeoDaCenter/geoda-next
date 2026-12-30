"""Public option defaults, diagnostic calls, optimizer traces and graph-only refits."""
import contextlib
import io
import numpy as np
from scipy.spatial.distance import cdist
from regression_compatibility import graph, stats
from regression_completion import check_cases
from regression_extended import model
from regression_optimization import nslx_cases
from regression_regimes_and_panels import columns
from regression_regional import portable
from regression_three_way import HERE


def public_nslx(sp, d, x):
    xy = np.column_stack([d['east'], d['north']])
    mask = [True, False]
    for name, opts in [
        ('masked', dict(slx_vars=mask, params=[(5,None,'exponential'),(8,None,'power')])),
        ('all', dict(slx_vars='all', params=[(5,None,'exponential')])),
        ('verbose', dict(slx_vars=mask, verbose=True)),
        ('relative', dict(slx_vars=mask, options=dict(finite_diff_rel_step=1e-6))),
        ('one', dict(slx_vars=mask, params=[(1,None,'exponential')])),
        ('case', dict(slx_vars=mask, params=[(5,None,'Exponential')])),
        ('mixed', dict(slx_vars=[True,True], params=[(5,None,'exponential'),(8,None,'exponential')]))]:
        kwargs = dict(opts)
        if 'params' in opts:
            kwargs['params'] = [(k,np.inf,kind) for k,_,kind in opts['params']]
        with contextlib.redirect_stdout(io.StringIO()):
            fit = sp.NSLX(d['ne'][:,None], x, xy, **kwargs)
        yield 'public_'+name, model('nslx','none','ne',coords=['east','north'],**opts), stats(fit)


def defaults(sp, d, x):
    y = d['y'][:,None]
    iv = dict(yend=d['end'][:,None], q=np.column_stack([d['q'], d['z']]))
    fields = dict(yend=['end'], q=['q','z'])
    for cmd, cls in [('lag',sp.ML_Lag), ('error',sp.ML_Error), ('gm_lag',sp.GM_Lag),
                     ('tsls',sp.TSLS), ('ols',sp.OLS)]:
        for lag in [0,1]:
            opts = dict(slx_lags=lag, slx_vars='All' if lag else 'all')
            fit = cls(y,x,w=graph(),**opts,**(iv if cmd=='tsls' else {}))
            name = 'slx' if cmd=='ols' and lag else cmd
            spec = model(name, **opts, **(fields if cmd=='tsls' else {}))
            yield f'wx_{cmd}_{lag}', spec, dict(beta=fit.betas.ravel(), se=fit.std_err)
        if cmd in ['gm_lag','tsls']:
            for adjust in [True,False]:
                for lag in [0,1,2]:
                    opts = dict(sig2n_k=adjust, robust='ogmm', spat_diag=False, slx_lags=lag)
                    fit = cls(y,x,w=graph(),**iv,**opts)
                    yield f'ogmm_{cmd}_{adjust}_{lag}', model(cmd,**fields,**opts), {
                        **stats(fit), 'solver/ogmm_mode':'spreg', 'solver/covariance':'white',
                        'residuals':fit.u.ravel(), 'predy':fit.predy.ravel()}


def probit(sp, d, x):
    y = d['binary'][:,None]
    for lag in [0,1,2]:
        opts = dict(bstart=False, maxiter=300, slx_lags=lag, slx_vars='all',
                    name_y='case_1', name_x=['income','size'], latex=True, vm=True)
        fit = sp.Probit(y,x,w=graph() if lag else None,**opts)
        ref = dict(**stats(fit), loglik=fit.logl, fitted=fit.predy.ravel())
        ref.update({'report/name_y':fit.name_y, 'report/vm':fit.vm})
        ref.update({f'report/name_x/{i}':s for i,s in enumerate(fit.name_x)})
        yield f'labels_{lag}', model('probit','rook' if lag else 'none','binary',**opts), ref
    fit = sp.Probit(y,x,w=graph(),spat_diag=True,predflag=True)
    from spreg import diagnostics_probit as diag
    tests = ['Pinkse_error','KP_error','PS_error']
    spec = model('diagnostics','rook','binary',estimator='probit',tests=tests+['sp_tests','moran_KP'])
    ref = {f'{i}/{k}':v for i,t in enumerate(tests) for k,v in zip(['stat','p'],getattr(fit,t))}
    ref['3/values'] = diag.sp_tests(fit)
    ref['4/values'] = diag.moran_KP(fit.w,fit.u_naive,fit.predy*(1-fit.predy))
    yield 'spatial_tests', spec, ref
    tests = ['probit_lrtest','pred_table','probit_fit','probit_ape','mcfad_rho']
    spec = model('diagnostics','none','binary',estimator='probit',tests=tests)
    helpers = [diag.probit_lrtest(fit), diag.pred_table(fit), diag.probit_fit(fit)]
    ref = {f'{i}/values/{k}':v for i,row in enumerate(helpers) for k,v in row.items()}
    scale, slopes, vm, se, z = diag.probit_ape(fit)
    for k,v in dict(scale_factor=scale.item(),beta=slopes.ravel(),vm=vm,se=se.ravel(),
                    stat=np.array(z)[:,0],p=np.array(z)[:,1]).items():
        ref['3/values/'+k] = v
    ref['4/values'] = diag.mcfad_rho(fit)
    yield 'prediction_tests', spec, ref


def cuts(sp, x):
    weights = [.25,2.]
    for metric in ['euclidean','sqeuclidean','cityblock']:
        def distance(X, Y=None):
            return cdist(X,X if Y is None else Y,metric=metric,w=weights)
        for n in [3,4]:
            fit = sp.Skater_reg(dissimilarity=distance,center=np.mean,reduction=np.sum)
            fit.fit(n,graph(),data=x,quorum=6)
            spec = model('skater_reg',n_clusters=n,quorum=6,criterion='attributes',
                         attributes=['a','b'],attribute_weights=weights,center='mean',reduction='sum',
                         dissimilarity='manhattan' if metric=='cityblock' else metric)
            ref = {'regionalization/labels':fit.current_labels_}
            ref.update({f'regionalization/cuts/{i}/score':c[1].score for i,c in enumerate(fit._trace[1:])})
            yield f'cuts_{metric}_{n}', spec, ref


def cases(sp):
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'],d['b']])
    yield from public_nslx(sp,d,x)
    yield from defaults(sp,d,x)
    yield from probit(sp,d,x)
    yield from cuts(sp,x)
    yield from portable(sp,archive=True)
    yield from nslx_cases(sp,d,x,stable=True)


if __name__ == '__main__':
    check_cases(cases, (73, 8709))
