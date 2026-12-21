"""Parameter combinations, archived spectral replay and NumPy simulation."""
import numpy as np
from libpysal.weights import Kernel, W, lat2W
from regression_completion import check_cases, inline
from regression_phase5 import columns
from regression_three_way import HERE


def cases(sp):
    from spreg import dgp
    from spreg.ols import BaseWLS
    from spreg.regimes import wald_test
    from spreg.panel_re import symmetrize

    d=columns(HERE/'phase5-grid.geojson')
    p=columns(HERE/'phase5-panel.geojson')
    x=np.column_stack([d['a'],d['b']])
    y=d['y'][:,None]
    g=d['g'].tolist()
    order=np.lexsort((p['unit'],p['year']))
    px=np.column_stack([p['a'],p['b']])[order]
    py=p['y'][order,None]
    n=len(y)

    def graph(rows=12):
        w=lat2W(rows,6)
        w.transform='r'
        return w

    def spec(model,weights='rook',**opts):
        if model.startswith(('panel_','Panel_')):
            opts.update(unit='unit',time='year')
        return dict(model=model,x=['a','b'],y='y',options=opts,
                    **(dict(weights=weights) if isinstance(weights,str) else weights))

    def stats(f):
        return dict(beta=f.betas.ravel(),se=np.sqrt(np.diag(f.vm)),vm=f.vm)

    def effects(f):
        return {'impacts_by_method/'+method+'/'+field:value
                for method,values in f.sp_multipliers.items()
                for field,value in zip(('adi','aii','ati'),values)}

    for model,cls in [('lag',sp.ML_Lag_Regimes),('error',sp.ML_Error_Regimes),
                      ('gm_lag',sp.GM_Lag_Regimes),('gm_error',sp.GM_Error_Regimes),
                      ('ols',sp.OLS_Regimes),('tsls',sp.TSLS_Regimes)]:
        opts=dict(regimes='g')
        args=dict(regimes=g,w=graph())
        if model=='tsls':
            args.update(yend=d['end'][:,None],q=np.column_stack([d['q'],d['z']]))
            opts.update(yend=['end'],q=['q','z'])
        yield 'default_'+model,spec(model,**opts),stats(cls(y,x,**args))

    for robust in ('white','hac',None):
        opts=dict(regime_err_sep=False,sig2n_k=robust is not None)
        args=opts.copy()
        if robust:
            args.update(robust=robust)
            opts.update(robust=robust)
        if robust=='hac':
            gwk=Kernel(np.column_stack([d['east'],d['north']]),k=4,diagonal=True)
            args.update(gwk=gwk)
            m=gwk.full()[0]
            opts.update(kernel=dict(gwk=[[int(i),int(j),m[i,j]] for i,j in zip(*np.where(np.triu(m,1)>0))]))
        f=sp.OLS_Regimes(y,x,g,**args)
        yield 'joint_'+str(robust),spec('ols','none',regimes='g',**opts),stats(f)
    f=sp.OLS_Regimes(y,x,g,w=graph(),spat_diag=True,moran=True,regime_err_sep=False)
    out=stats(f)
    for key,values in [('moran',f.moran_res[-2:]),('lmerr',f.lm_error),('lmlag',f.lm_lag),
                       ('rlmerr',f.rlm_error),('rlmlag',f.rlm_lag),('sarma',f.lm_sarma)]:
        for field,value in zip(('stat','p'),values):
            out['tests/'+key+'/'+field]=value
    yield 'joint_tests',spec('ols',regimes='g',regime_err_sep=False,spat_diag=True,moran=True),out
    for key,cls,name,options in [
            ('lag_lu',sp.ML_Lag_Regimes,'lag',dict(method='LU')),
            ('err_lu',sp.ML_Error_Regimes,'error',dict(method='LU',regime_err_sep=False)),
            ('lag_eps',sp.ML_Lag_Regimes,'lag',dict(epsilon=.01)),
            ('lag_all',sp.ML_Lag_Regimes,'lag',dict(spat_impacts='all')),
            ('iv_all',sp.GM_Lag_Regimes,'gm_lag',dict(spat_impacts='all',spat_diag=False))]:
        f=cls(y,x,g,w=graph(),**options)
        expected=stats(f)
        if 'spat_impacts' in options:
            expected.update(effects(f))
        yield key,spec(name,regimes='g',**options),expected
    yield 'hard_bound',spec('gm_lag',hard_bound=True),stats(sp.GM_Lag(y,x,w=graph(),hard_bound=True))
    yield 'sdm_no_cfh',spec('sdm',spat_diag=False),stats(sp.ML_Lag(y,x,graph(),slx_lags=1,spat_diag=False))
    for model,cls in [('lag_fe',sp.ML_LagFE),('error_fe',sp.ML_ErrorFE),('error_pool',sp.ML_ErrorPooled),
                      ('lag_re',sp.ML_LagRE),('error_re',sp.ML_ErrorRE)]:
        yield 'panel_'+model,spec('panel_'+model,epsilon=1e-4),stats(cls(py,px,graph(6),epsilon=1e-4))
    yield 'panel_lu',spec('panel_error_pool',method='LU'),stats(sp.ML_ErrorPooled(py,px,graph(6),method='LU'))
    yield 'panel_white',spec('panel_pool','none',robust='white'),stats(
        sp.PooledOLS(py,px,w=graph(6),robust='white',spat_diag=False))

    # The retired estimator mixes two filters. Preserve the original LAPACK
    # eigenspace orientation and optimizer stop, never pass betas or covariance.
    w=graph(6)
    f=sp.Panel_RE_Error(py,px,w)
    _,v=np.linalg.eigh(symmetrize(w).toarray())
    state={'lambda':float(f.lam),'phi':float(f.phi),'eigenvectors':v.T.tolist()}
    yield 'panel_archive',spec('Panel_RE_Error',legacy_state=state),dict(
        **stats(f),loglik=f.logll,residuals=f.u.ravel()[np.argsort(order)],e_filtered=f.e_filtered.ravel()[np.argsort(order)])

    directed=W({i:[(i+1)%n,(i+6)%n] for i in range(n)})
    directed.transform='r'
    raw=graph()
    raw.transform='b'
    for model,cls in [('lag',sp.ML_Lag),('error',sp.ML_Error)]:
        for tag,w in [('directed',directed),('raw',raw)]:
            recipe=spec(model,inline(w.sparse),method='FULL')
            if tag=='raw':
                recipe['weights_transform']='original'
            yield tag+'_'+model,recipe,stats(cls(y,x,w,method='full'))
    for transform in ['original','binary','row']:
        recipe=spec('slx',inline(raw.sparse))
        recipe['weights_transform']=transform
        f=sp.OLS(y,x,w=graph() if transform=='row' else raw,slx_lags=1)
        yield 'slx_'+transform,recipe,dict(beta=f.betas.ravel(),se=f.std_err)
    weights=1+abs(x[:,0])
    f=BaseWLS(y,np.column_stack([np.ones(n),x]),weights[:,None])
    yield 'wls',spec('wls','none',observation_weights=weights.tolist()),dict(
        **stats(f),residuals=f.u.ravel(),fitted=f.predy.ravel())
    f=sp.NSLX(d['ne'][:,None],x,np.column_stack([d['east'],d['north']]),slx_vars=[True,False],
              params=[(5,np.inf,'exponential')],var_flag=0,options={'eps':1e-7})
    yield 'bfgs_eps',spec('nslx','none',coords=['east','north'],var_flag=0,neighbors=5,
                          slx_vars=[True,False],options={'eps':1e-7})|dict(y='ne'),stats(f)

    f=sp.GM_Lag(y,x,w=graph(),spat_diag=True)
    r=np.eye(len(f.betas))[1:3]
    q=np.array([[.5],[-.2]])
    stat,prob=wald_test(f.betas,r,q,f.vm)
    yield 'wald',spec('wald_test','none',beta=f.betas.ravel().tolist(),vm=f.vm.tolist(),
                      r=r.tolist(),q=q.ravel().tolist()),dict(stat=stat,p=prob)
    yield 'ak',spec('ak_test',z=f.z.T.tolist(),residuals=f.u.ravel().tolist(),
                    inverse=f.varb.tolist()),dict(stat=f.ak_test[0],p=f.ak_test[1])
    yield 'iv_tests',spec('diagnostics',estimator='gm_lag',spat_diag=True,tests=['ak']),{
        '0/stat':f.ak_test[0],'0/p':f.ak_test[1]}

    # spreg's statsmodels branch accepts a class with fit().resid.
    class Projection:
        def __init__(self,y,x):
            self.resid=y-x@np.linalg.lstsq(x,y,rcond=None)[0]
        def fit(self):
            return self
    sk=sp.Skater_reg()
    sk.fit(3,graph(),data=x,data_reg=dict(reg=Projection,y=y,x=x),quorum=10,model_family='statsmodels')
    yield 'skater',spec('skater_reg',n_clusters=3,quorum=10,model_family='statsmodels'),{
        'regionalization/labels':sk.current_labels_}
    for distribution in ['normal','laplace','lognormal','cauchy']:
        seed=2**37+42
        rng=np.random.default_rng(seed)
        u=dgp.make_error(rng,n,method=distribution)
        yield 'numpy_'+distribution,dict(model='dgp',x=['a','b'],options=dict(family='ols',
            beta=[1,2,3],rng='numpy',seed=seed,distribution=distribution)),dict(u=u.ravel())
    for name in ('ols','probit'):
        rng=np.random.default_rng(42)
        beta=[.3,.25,-.2]
        xb=np.column_stack([np.ones(n),x])@np.array(beta)[:,None]
        draws=[]
        for _ in range(5):
            u=dgp.make_error(rng,n)
            fit=sp.OLS(xb+u,x) if name=='ols' else sp.Probit(dgp.dgp_probit(u,xb),x)
            draws.append(fit.betas.ravel())
        yield 'mc_'+name,dict(model='monte_carlo',x=['a','b'],options=dict(
            family=name,beta=beta,rng='numpy',seed=42,replications=5)),dict(draws=draws)


if __name__=='__main__':
    check_cases(cases,(44,2095))
