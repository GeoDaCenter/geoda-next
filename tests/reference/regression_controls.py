"""Non-default parameter checks complementing the signature inventory."""
import numpy as np
from libpysal.weights import lat2W

from regression_extended import model
from regression_regimes_and_panels import columns
from regression_grid import check_grid


def cases(sp, path):
    d=columns(path)
    w=lat2W(12,6)
    w.transform='r'
    y=d['y'][:,None]
    x=np.column_stack([d['a'],d['b']])
    iv=dict(yend=d['end'][:,None],q=np.column_stack([d['q'],d['z']]))
    fields=dict(yend=['end'],q=['q','z'])
    for family in ('GM_Error','GM_Endog_Error','GM_Combo'):
        for suffix in ('','_Hom','_Het'):
            name=family+suffix
            opts=dict(slx_lags=1)
            if suffix:
                opts.update(max_iter=50,epsilon=1e-6)
            if suffix=='_Hom':
                opts['A1']='het'
            if family=='GM_Combo':
                opts.update(w_lags=2,lag_q=False,slx_vars=[True,False])
            args=dict(opts)
            if family!='GM_Error':
                args.update(iv)
                opts.update(fields)
            fit=getattr(sp,name)(y,x,w=w,**args)
            yield name,model(name.lower(),**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
            common=dict(regime_err_sep=False,regime_lag_sep=False)
            if family=='GM_Combo':
                common.update(lag_q=False,w_lags=2)
            if suffix:
                common.update(max_iter=50,epsilon=1e-6)
            args=dict(common)
            opts=dict(common,regimes='g')
            if family!='GM_Error':
                args.update(iv)
                opts.update(fields)
            fit=getattr(sp,name+'_Regimes')(y,x,w=w,regimes=d['g'].tolist(),**args)
            yield name+'_Regimes',model(name.lower(),**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for name,cls in [('tsls',sp.TSLS_Regimes),('gm_lag',sp.GM_Lag_Regimes)]:
        common=dict(regime_err_sep=False,sig2n_k=True)
        if name=='gm_lag':
            common.update(regime_lag_sep=False,w_lags=2,lag_q=False)
        else:
            common['spat_diag']=True
        opts=dict(common,regimes='g',**fields)
        kw=dict(common,**iv)
        if name=='gm_lag':
            kw.update(spat_impacts=None,spat_diag=False,robust=None)
            opts.update(robust='classic')
        fit=cls(y,x,w=w,regimes=d['g'].tolist(),**kw)
        yield name+'_Regimes',model(name,**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for k,cls in [('slx',sp.OLS_Regimes),('sdm',sp.ML_Lag_Regimes),('sdem',sp.ML_Error_Regimes)]:
        opts=dict(slx_lags=1,constant_regi='many')
        kw={}
        if k=='slx':
            opts['regime_err_sep']=False
            kw.update(robust=None,nonspat_diag=False,spat_diag=False)
        else:
            kw.update(epsilon=1e-10)
            if k=='sdm':
                opts.update(regime_lag_sep=False)
                kw.update(spat_impacts=None,spat_diag=False)
        fit=cls(y,x,w=w,regimes=d['g'].tolist(),**opts,**kw)
        yield k+'_Regimes',model(k,regimes='g',**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for regime in (False,True):
        args=dict(slx_lags=1,estimator='het',**iv)
        opts=dict(slx_lags=1,estimator='het',**fields)
        if regime:
            common=dict(regime_err_sep=False,constant_regi='many',regime_lag_sep=False)
            opts.update(regimes='g',**common)
            args.update(regimes=d['g'].tolist(),**common)
        fit=(sp.GMM_Error_Regimes if regime else sp.GMM_Error)(y,x,w=w,**args)
        yield 'gmm'+str(regime),model('gmm_error',**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for k,cls in [('tsls',sp.TSLS),('ols',sp.OLS)]:
        args,opts=({}, {}) if k=='ols' else (dict(iv,w=w,slx_lags=1),dict(fields,slx_lags=1))
        fit=cls(y,x,sig2n_k=False,**args)
        yield k,model(k,'none' if k=='ols' else 'rook',sig2n_k=False,**opts),dict(
            beta=fit.betas.ravel(),se=fit.std_err)
    fit=sp.Probit(d['binary'][:,None],x,maxiter=45)
    yield 'probit',model('probit','none',y='binary',maxiter=45),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for name in ['stge_classic','stge_kb','stge_pre','gets_sdm','gets_gns']:
        _,fit=getattr(sp.spsearch,name)(y,x,w,w_lags=1,finmod=True,mprint=False)
        yield name,model(name,w_lags=1),dict(beta=fit.betas.ravel(),se=fit.std_err)
    for name in ('sur','sur_lag_iv'):
        args={}
        opts=dict(equations=[dict(y='ne',x=['a','z'])])
        if name=='sur':
            opts.update(iter=True,max_iter=7,epsilon=1e-6)
            args=dict(iter=True,maxiter=7,epsilon=1e-6)
        else:
            opts.update(w_lags=2,lag_q=False)
            args=dict(w=w,w_lags=2,lag_q=False)
        yy={0:y,1:d['ne'][:,None]}
        xx={0:np.column_stack([np.ones(w.n),x]),1:np.column_stack([np.ones(w.n),d['a'],d['z']])}
        fit=(sp.SUR if name=='sur' else sp.SURlagIV)(yy,xx,**args)
        b=fit.bSUR if name=='sur' else fit.b3SLS
        yield name,model(name,'none' if name=='sur' else 'rook',**opts),dict(
            beta=np.concatenate([v.ravel() for v in b.values()]),vm=fit.varb)


if __name__ == '__main__':
    check_grid(__doc__, cases, (35, 2100))
