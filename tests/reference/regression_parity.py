"""Live numerical checks for the advanced options in phases 16 through 24."""
import argparse
import json
import tempfile
import subprocess
from pathlib import Path

import numpy as np
from libpysal.weights import lat2W

from regression_extended import model
from regression_regimes_and_panels import columns
from regression_three_way import HERE, ROOT, LIMITS, close, load_spreg


def cases(sp, path):
    d = columns(path)
    y = d['y'][:, None]
    x = np.column_stack((d['a'], d['b']))
    g = d['g'].tolist()
    w = lat2W(12, 6)
    w.transform = 'r'
    for name, cls in [('tsls', sp.TSLS_Regimes), ('gm_lag', sp.GM_Lag_Regimes),
                      ('slx', sp.OLS_Regimes), ('sdm', sp.ML_Lag_Regimes),
                      ('sdem', sp.ML_Error_Regimes)]:
        for mixed in [False, True]:
            args = dict(w=w, regimes=g)
            opts = dict(regimes='g', constant_regi='many')
            if name in ('tsls','gm_lag'):
                if mixed or name=='tsls':
                    opts.update(yend=['end'], q=['q','z'])
                    args.update(yend=d['end'][:,None], q=np.column_stack((d['q'],d['z'])))
                if name=='gm_lag':
                    args.update(spat_diag=False, spat_impacts=None)
                if mixed:
                    args['cols2regi'] = opts['cols2regi'] = [True,False,False]
            else:
                args.update(slx_lags=1)
                if name=='slx':
                    opts['regime_err_sep']=False
                    args.update(robust=None, nonspat_diag=False, spat_diag=False, regime_err_sep=False)
                else:
                    args.update(epsilon=1e-10)
                    if name=='sdm':
                        args.update(spat_impacts=None,spat_diag=False)
                if mixed:
                    args['cols2regi'] = opts['cols2regi'] = [True,False,True,False]
            spec=model(name, 'none' if name=='tsls' else 'rook', **opts)
            fit=cls(y,x,**args)
            ref=dict(beta=fit.betas.ravel(),vm=fit.vm,chow=np.vstack((fit.chow.regi,fit.chow.joint)))
            if name in ('tsls','gm_lag'):
                ref.update(predy=fit.predy.ravel(),residuals=fit.u.ravel(),fitted=getattr(fit,'predy_e',fit.predy).ravel())
            yield name+str(mixed),spec,ref
    for name,cls,kwargs in [
            ('gm_sdm',sp.GM_Lag_Regimes,dict(slx_lags=1,spat_diag=False,spat_impacts=None)),
            ('gm_error_het',sp.GM_Error_Het_Regimes,dict(step1c=True)),
            ('gm_combo_het',sp.GM_Combo_Het_Regimes,dict(step1c=True)),
            ('gm_endog_error_het',sp.GM_Endog_Error_Het_Regimes,dict(step1c=True)),
            ('gm_lag',sp.GM_Lag_Regimes,dict(spat_diag=True,spat_impacts=None,robust=None)),
            ('tsls',sp.TSLS_Regimes,dict(robust='white',slx_lags=1))]:
        opts={k:v for k,v in kwargs.items() if k!='spat_impacts'}
        if name in ('gm_endog_error_het','tsls'):
            kwargs.update(yend=d['end'][:,None],q=d['q'][:,None])
            opts.update(yend=['end'],q=['q'])
        if name=='gm_lag':
            opts['robust']='classic'
        fit=cls(y,x,regimes=g,w=w,regime_err_sep=False,**kwargs)
        ref=dict(beta=fit.betas.ravel(),vm=fit.vm,residuals=fit.u.ravel())
        if name=='gm_lag':
            ref['ak']=[fit.ak_test[0],1,fit.ak_test[1]]
        yield 'joint_'+name,model(name,regimes='g',regime_err_sep=False,**opts),ref
    for name,cls in [('sur',sp.SUR), ('three_sls',sp.ThreeSLS), ('sur_error_gm',sp.SURerrorGM),
                     ('sur_lag_iv',sp.SURlagIV), ('sur_error_ml',sp.SURerrorML)]:
        for mode in (['plain','groups','local'] if name=='sur_lag_iv' else ['plain','groups']):
            args,opts={},{}
            outcomes={0:y,1:d['ne'][:,None]}
            inputs={0:np.column_stack((np.ones(len(y)),x)),1:np.column_stack((np.ones(len(y)),d['a'],d['z']))}
            other=dict(y='ne',x=['a','z'])
            opts['equations']=[other]
            if mode!='plain':
                opts['regimes']='g'
                args['regimes']=g
            if mode=='local':
                args['regime_lag_sep']=opts['regime_lag_sep']=True
            if name!='three_sls':
                args['w']=w
            else:
                opts.update(yend=['end'],q=['q'])
                other.update(yend=['end'],q=['q'])
                args.update(bigyend={i:d['end'][:,None] for i in range(2)},bigq={i:d['q'][:,None] for i in range(2)})
            if name in ('sur','sur_error_ml'):
                args['nonspat_diag']=opts['nonspat_diag']=True
                args['spat_diag']=opts['spat_diag']=True
            if name=='sur_error_ml':
                args['vm']=opts['vm']=True
            if name=='sur_lag_iv' and mode=='plain':
                args['spat_diag']=opts['spat_diag']=True
            # SURlagIV's summary formatter indexes a non-existent name for joint rho.
            from unittest.mock import patch
            with patch('spreg.summary_output.SUR'):
                fit=cls(outcomes,inputs,**args)
            b=fit.b3SLS if name in ('three_sls','sur_lag_iv') else fit.bSUR
            ref=dict(beta=np.concatenate([v.ravel() for v in b.values()]),vm=fit.varb,
                     sigma=fit.sig,errors=fit.bigE.T)
            for key in ['lrtest','lmtest','lmEtest','lmlagtest','lamtest','joinlam','joinrho','likrlambda']:
                if getattr(fit,key,None) is not None:
                    ref[key]=getattr(fit,key)
            if name=='sur_error_ml':
                from regression_extended import precise_sur_error
                from spreg.sur_error import surerrvm
                from scipy.stats import chi2
                from scipy.sparse import issparse
                xx={i:v.toarray() if issparse(v) else v for i,v in fit.bigX.items()}
                # In this checkout sparse regime X gives an infinite null
                # likelihood. Use the identical, dense expanded equations.
                from spreg.sur_error import BaseSURerrorML
                base=BaseSURerrorML(outcomes,xx,w)
                ref['lrtest']=[2*(base.cliksurerr-base.clikerr),1,chi2.sf(2*(base.cliksurerr-base.clikerr),1)]
                precise=precise_sur_error(sp,outcomes,xx,w,base.lamols)
                # The original likelihood must agree even when the sparse null diverges.
                np.testing.assert_allclose(fit.cliksurerr,precise['concentrated_loglik'],**LIMITS['phase5'])
                l=precise['lambda']
                cov=surerrvm(w.n,2,w,l[:,None],precise['sigma'])
                ref.update(precise)
                ref['lambda_sigma_vm']=cov
                for key,R in [('joinlam',np.eye(2)),('lamtest',np.array([[1.,-1.]]))]:
                    stat=(R@l)@np.linalg.solve(R@cov[:2,:2]@R.T,R@l)
                    ref[key]=[stat,len(R),chi2.sf(stat,len(R))]
            elif hasattr(fit,'lamsur'):
                ref['lambda']=fit.lamsur.ravel()
            yield name+mode,model(name,'none' if name=='three_sls' else 'rook',**opts),ref
    for name,cls in [('gm_error_het',sp.GM_Error_Het),('gm_endog_error_het',sp.GM_Endog_Error_Het),
                     ('gm_combo_het',sp.GM_Combo_Het)]:
        for method in (['power_exp','true_inv'] if name!='gm_error_het' else [None]):
            opts=dict(step1c=True)
            args=dict(step1c=True,w=w)
            if method:
                opts['inv_method']=args['inv_method']=method
            if 'endog' in name:
                opts.update(yend=['end'],q=['q','z'])
                args.update(yend=d['end'][:,None],q=np.column_stack((d['q'],d['z'])))
            fit=cls(y,x,**args)
            yield name+str(method),model(name,**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for kind in ['hom','hom_sc','het']:
        fit=sp.GM_Error_Hom(y,x,w,A1=kind)
        yield 'A1_'+kind,model('gm_error_hom',A1=kind),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for order in (1,2):
        opts=dict(slx_lags=order,slx_vars=[True,False],bstart=[0.]*(3+order))
        fit=sp.Probit(d['binary'][:,None],x,w=w,**opts)
        yield 'binary'+str(order),model('probit',y='binary',**opts),dict(beta=fit.betas.ravel(),vm=fit.vm,fitted=fit.predy.ravel())
    for method in ['ncg','bfgs']:
        fit=sp.Probit(d['binary'][:,None],x,optim=method)
        yield method,model('probit','none','binary',optim=method),dict(beta=fit.betas.ravel(),vm=fit.vm)
    coords=np.column_stack((d['east'],d['north']))
    for metric in ['Euclidean','Arc']:
        fit=sp.NSLX(d['ne'][:,None],x,coords,params=[(5,np.inf,'exponential')],distance_metric=metric,slx_vars=[True,False])
        yield metric,model('nslx','none','ne',coords=['east','north'],params=[[5,None,'exponential']],
                          distance_metric=metric,slx_vars=[True,False]),dict(beta=fit.betas.ravel(),vm=fit.vm)
    from libpysal.weights import Kernel
    for kind in ['quadratic','quartic','gaussian','uniform']:
        gwk=Kernel(coords,bandwidth=2.2,function=kind,diagonal=True)
        fit=sp.OLS(y,x,robust='hac',gwk=gwk)
        yield kind,model('ols','none',kernel=dict(x='east',y='north',bandwidth=2.2,function=kind),
                         robust='hac'),dict(beta=fit.betas.ravel(),vm=fit.vm)
    kernel=Kernel(coords,bandwidth=2.2,function='triangular',diagonal=True)
    matrix=kernel.full()[0]
    edges=[[int(i),int(j),float(matrix[i,j])] for i,j in zip(*np.nonzero(np.triu(matrix,1)))]
    assert edges
    fit=sp.OLS(y,x,robust='hac',gwk=kernel)
    yield 'custom_hac',model('ols','none',kernel=dict(gwk=edges),robust='hac'),dict(beta=fit.betas.ravel(),vm=fit.vm)
    from spreg.sputils import spmultiplier
    from spreg.regimes import wald_test
    fit=sp.OLS(y,x)
    R=np.array([[1.,0.,0.],[0.,1.,-1.]])
    q=np.array([[1.],[0.]])
    stat,p=wald_test(fit.betas,R,q,fit.vm)
    for method in ['simple','power','full']:
        mult=spmultiplier(w,0.4,method)
        yield 'wald_'+method,model('ols',wald=dict(r=R.tolist(),q=q.ravel().tolist()),
                    multipliers=dict(method=method,rho=0.4)),dict(wald=[stat,2,p],multipliers=[mult[k] for k in ('adi','aii','ati','pow')])
    from spreg.ols import BaseOLS
    from scipy.spatial.distance import cdist
    for method,metric in [('manhattan','cityblock'),('chebyshev','chebyshev')]:
        reg=sp.Skater_reg(dissimilarity=lambda a,b=None:cdist(a,a if b is None else b,metric))
        reg.fit(3,w,data=x,data_reg=dict(reg=BaseOLS,y=y,x=x),quorum=10,trace=True)
        yield method,model('skater_reg',n_clusters=3,quorum=10,dissimilarity=method),dict(labels=reg.current_labels_)
    w.transform='r'
    for name in ['stge_classic','stge_kb','stge_pre','gets_sdm','gets_gns']:
        opts=dict(p_value=0.05,robust='white',sig2n_k=False)
        _,fit=getattr(sp.spsearch,name)(y,x,w,**opts,finmod=True,mprint=False)
        yield name,model(name,**opts),dict(beta=fit.betas.ravel(),se=fit.std_err)


def panels(sp,path,legacy):
    d=columns(path)
    w=lat2W(6,6)
    w.transform='r'
    order=np.lexsort((d['unit'],d['year']))
    y=d['y'][order,None]
    x=np.column_stack((d['a'],d['b']))[order]
    for cmd,cls in [('lag_fe',sp.Panel_FE_Lag),('error_fe',sp.Panel_FE_Error),
                    ('lag_re',sp.Panel_RE_Lag),('error_re',sp.Panel_RE_Error),('gm_error_re',sp.GM_KKP)]:
        kw={} if cmd=='gm_error_re' else dict(epsilon=1e-10)
        fit=cls(y,x,w,**kw)
        if cmd=='error_re':
            # The retired eigenvector estimator is a different implementation.
            # Record its raw discrepancy and enforce parity with the modern class.
            legacy.update(beta=fit.betas.ravel().tolist(),vm=fit.vm.tolist())
            fit=sp.ML_ErrorRE(y,x,w,**kw)
        yield cls.__name__,model('panel_'+cmd,time='year',unit='unit'),dict(beta=fit.betas.ravel(),vm=fit.vm)



def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--spreg-source', type=Path, default=Path.home()/'github/spreg')
    parser.add_argument('--study', type=Path, default=ROOT/'target/release/examples/study')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--freeze',type=Path)
    args=parser.parse_args()
    sp,source=load_spreg(args.spreg_source)
    metrics,specs,legacy,frozen={},{},{},{}
    if not __debug__ or source['dirty']:
        raise RuntimeError('Use a clean reference checkout with Python assertions enabled')
    def all_cases():
        for sample,generate in [('grid',cases),('panel',panels)]:
            path=HERE/f'phase5-{sample}.geojson'
            for key,spec,ref in generate(sp,path,*([legacy] if sample=='panel' else [])):
                yield sample,path,key,spec,ref
    with tempfile.TemporaryDirectory() as tmp:
        f=Path(tmp)/'spec.json'
        for sample,path,key,spec,ref in all_cases():
            assert key not in specs
            specs[key]=dict(sample=sample,spec=spec)
            frozen[key]={k:np.asarray(value).tolist() for k,value in ref.items()}
            f.write_text(json.dumps({key:spec}))
            result=subprocess.run([args.study,path,f],capture_output=True,text=True)
            if result.returncode:
                raise RuntimeError(f'{key}: {result.stderr}')
            v=json.loads(result.stdout)[key]
            if 'chow' in ref:
                v['chow']=[[a['stat'],a['p']] for a in v['diagnostics'] if a['id'].startswith('chow')]
            for diag in v.get('diagnostics',[]):
                v[diag['id']]=[diag['stat'],diag['df'],diag['p']]
            if 'multipliers' in v:
                v['multipliers']=[v['multipliers'][k] for k in ('adi','aii','ati','power')]
            if 'regionalization' in v:
                v['labels']=v['regionalization']['labels']
            if 'equations' in v:
                v['errors']=[eq['residuals'] for eq in v['equations']]
            for field,target in ref.items():
                close(metrics,key+'/'+field,v[field],target,**LIMITS['phase5'])
                if key=='Panel_RE_Error':
                    delta=float(np.max(np.abs(np.asarray(v[field])-legacy[field])))
                    assert np.isfinite(delta)
                    legacy['max_abs_'+field]=delta
                    legacy['modern_'+field]=v[field]
            if key=='Panel_RE_Error':
                print('Legacy versus modern Panel_RE_Error max beta difference',legacy['max_abs_beta'])
    if args.freeze:
        args.freeze.write_text(json.dumps({'source':source,'cases':specs,'expected':frozen},allow_nan=False)+'\n')
    count=sum(v['count'] for v in metrics.values())
    assert (len(specs),count)==(61,6854)
    print('PASS',len(specs),count,source)
    if args.report:
        args.report.write_text(json.dumps(dict(source=source,specs=specs,metrics=metrics,legacy_error_re=legacy),indent=2)+'\n')


if __name__=='__main__':
    main()
