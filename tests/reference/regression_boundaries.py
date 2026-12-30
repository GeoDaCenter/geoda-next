"""Public constructor spellings, reports, standalone diagnostics and NSLX controls."""
import contextlib
import io
import numpy as np
from regression_compatibility import graph, stats
from regression_completion import check_cases
from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE
from regression_optimization import nslx_cases
from regression_regional import portable


def public(sp, d, x):
    y = d['y'][:, None]
    g = d['g'].tolist()
    iv = dict(yend=d['end'][:, None], q=np.column_stack([d['q'], d['z']]))
    fields = dict(yend=['end'], q=['q','z'])
    for cmd, cls in [('ols',sp.OLS_Regimes), ('tsls',sp.TSLS_Regimes),
                     ('gm_lag',sp.GM_Lag_Regimes), ('lag',sp.ML_Lag_Regimes),
                     ('error',sp.ML_Error_Regimes), ('gm_error_het',sp.GM_Error_Het_Regimes)]:
        use = cmd not in ('ols','tsls')
        controls = dict(all=dict(cols2regi='all'), cores=dict(cores=False))
        if cmd == 'error':
            controls['lagsep'] = dict(regime_lag_sep=False)
        for label, opts in controls.items():
            f = cls(y,x,regimes=g,**({'w':graph()} if use else {}),**opts,**(iv if cmd=='tsls' else {}))
            spec = model(cmd,'rook' if use else 'none',regimes='g',**opts,**(fields if cmd=='tsls' else {}))
            yield f'regimes_{cmd}_{label}',spec,stats(f)
    for cmd, cls in [('ols',sp.OLS), ('lag',sp.ML_Lag), ('error',sp.ML_Error),
                     ('gm_lag',sp.GM_Lag), ('tsls',sp.TSLS), ('probit',sp.Probit)]:
        dep = 'binary' if cmd=='probit' else 'y'
        controls = dict(name=dict(name_ds='grid'), wx0=dict(slx_lags=0,slx_vars=[True,False]))
        if cmd!='probit':
            controls.update(vm=dict(vm=True),latex=dict(latex=True))
        if cmd=='ols':
            controls.update(wx1=dict(slx_lags=1),wx2=dict(slx_lags=2,slx_vars=[False,True]))
        if cmd in ('ols','tsls','gm_lag'):
            controls['white'] = dict(robust='White')
        for label, opts in controls.items():
            use = cmd in ('lag','error','gm_lag') or opts.get('slx_lags',0)>0
            f = cls(d[dep][:,None],x,**({'w':graph()} if use else {}),**opts,**(iv if cmd=='tsls' else {}))
            spec = model(cmd,'rook' if use else 'none',dep,**opts,**(fields if cmd=='tsls' else {}))
            ref = dict(beta=f.betas.ravel(),se=np.sqrt(np.diag(f.vm)))
            if label=='vm':
                ref['report/vm'] = f.vm
            if label=='name':
                ref['report/name_ds'] = f.name_ds
            yield f'{cmd}_{label}',spec,ref
    xy = np.column_stack([d['east'],d['north']])
    for label,opts in [('vm',dict(vm=True)), ('latex',dict(latex=True)),
                       ('coords',dict(name_coords=['east','north'])), ('name',dict(name_x=['aa','bb'])),
                       ('metric',dict(distance_metric='euclidean')), ('eps',dict(options=dict(eps=1e-8)))]:
        f = sp.NSLX(d['ne'][:,None],x,xy,**opts)
        spec = model('nslx','none','ne',coords=['east','north'],**opts)
        ref = dict(beta=f.betas.ravel(),se=np.sqrt(np.diag(f.vm)))
        if label=='name':
            ref.update({f'report/name_x/{i}':name for i,name in enumerate(f.name_x)})
        if label=='coords':
            ref.update({f'report/name_coords/{i}':name for i,name in enumerate(f.name_coords)})
        if label=='vm':
            ref['report/vm'] = f.vm
        yield 'nslx_'+label,spec,ref


def helpers(sp,d,x):
    from spreg import diagnostics
    for lag in [0,1,2]:
        opts = dict(slx_lags=lag,slx_vars=[True,False])
        fit = sp.OLS(d['y'][:,None],x,w=graph() if lag else None,**opts)
        names = ['r2','ar2','akaike','schwarz','log_likelihood','condition_index','se_betas','t_stat']
        spec = model('diagnostics','rook' if lag else 'none',estimator='ols',tests=names,**opts)
        ref = {f'{i}/values':getattr(diagnostics,name)(fit) for i,name in enumerate(names)}
        yield 'helpers_'+str(lag),spec,ref


def cases(sp):
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'],d['b']])
    with contextlib.redirect_stdout(io.StringIO()):
        yield from public(sp,d,x)
        yield from helpers(sp,d,x)
    yield from portable(sp,archive=True,predictors=('b','a'))
    yield from nslx_cases(sp,d,x,stable=True,sensitivity=True)
    xy = np.column_stack([d['east'],d['north']])
    for k in (5,10):
        for it in (1,2):
            opts = dict(options=dict(maxiter=it))
            f = sp.NSLX(d['ne'][:,None],x,xy,params=[(k,np.inf,'exponential')],**opts)
            assert not f.success and f.status==1
            spec = model('nslx','none','ne',coords=['east','north'],neighbors=k,return_last=True,**opts)
            yield f'stop_{k}_{it}',spec,{'beta':f.betas.ravel(), 'sse':f.utu,
                'solver/iterations':f.nit, 'solver/status':f.status, 'solver/message':f.message,
                'solver/termination':'iteration_limit'}


if __name__ == '__main__':
    check_cases(cases, (70,1772))
