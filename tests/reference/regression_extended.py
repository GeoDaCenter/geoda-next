"""Compare extended study commands with the local spreg source."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from libpysal.weights import lat2W
from regression_regimes_and_panels import columns
from regression_three_way import HERE, LIMITS, ROOT, close, load_spreg


def model(name, weights='rook', y='y', **opts):
    return dict(model=name, weights=weights, y=y, x=['a','b'], options=opts)


def precise_sur_error(sp, y, x, w, initial):
    """Same SUR outer loop with a high precision inner likelihood score."""
    from scipy.optimize import root
    from spreg.sur_utils import filter_dict, sur_est, sur_crossprod, sur_resids
    from spreg.sur import BaseSUR
    n=w.n
    W=w.full()[0]
    eig=np.linalg.eigvals(W).real
    lag=lambda data:{i:W@col for i,col in data.items()}
    e=BaseSUR(y,x,iter=True).bigE
    lam=initial.ravel().copy()
    old=np.inf
    for _ in range(100):
        ys=filter_dict(lam[:,None],y,lag(y))
        xs=filter_dict(lam[:,None],x,lag(x))
        b,v,s=sur_est(*sur_crossprod(xs,ys),e-(W@e)*lam,np.array([[len(a.T)] for a in x.values()]))
        e=sur_resids(y,x,b)
        we=W@e
        def score(l):
            u=e-we*l
            tr=(eig[:,None]/(1-eig[:,None]*l)).sum(0)
            return (np.linalg.inv(u.T@u/n)@u.T@we).diagonal()-tr
        lam=root(score,lam,tol=1e-12).x
        assert np.linalg.norm(score(lam))<1e-8 and np.max(abs(lam))<1
        u=e-we*lam
        ll=np.log(1-eig[:,None]*lam).sum()-n/2*np.linalg.slogdet(u.T@u/n)[1]
        if abs(old-ll)<=1e-7:
            return {'beta':np.concatenate([a.ravel() for a in b.values()]),'vm':v,'sigma':s,
                    'errors':e.T,'lambda':lam,'concentrated_loglik':ll}
        old=ll
    raise ArithmeticError('Reference SUR profile failed to converge')


def grid(sp, path):
    d = columns(path)
    y = d['y'][:, None]
    x = np.column_stack((d['a'], d['b']))
    w = lat2W(12, 6)
    w.transform = 'r'
    for key, kind, cls, order, mask, method in [
        ('sdm','sdm',sp.ML_Lag,1,None,'full'),
        ('sdm_power','sdm',sp.ML_Lag,1,None,'power'),
        ('sdm2','sdm',sp.ML_Lag,2,None,'simple'),
        ('subset','sdm',sp.ML_Lag,1,[False, True],'simple'),
        ('sdem','sdem',sp.ML_Error,1,None,None),
        ('gm_sdm','gm_sdm',sp.GM_Lag,1,None,'simple'),
        ('gns','gns',sp.GM_Combo,1,None,'simple'),
        ('gm_sdem','gm_error',sp.GM_Error,1,None,None),
    ]:
        opts = dict(slx_lags=order)
        if mask:
            opts.update(slx_vars=mask)
        args = dict(opts)
        if cls in (sp.ML_Lag,sp.ML_Error):
            args['epsilon'] = 1e-10
        if method:
            opts.update(spat_impacts=method)
            if cls!=sp.GM_Combo:
                args.update(spat_impacts=None)
        fit = cls(y,x,w=w,**args)
        ref = dict(beta=fit.betas.ravel(),vm=fit.vm,fitted=getattr(fit,'predy_e',fit.predy).ravel(),
                   residuals=(fit.e_filtered if cls==sp.ML_Error else fit.u).ravel())
        if hasattr(fit,'logll'):
            ref['loglik']=fit.logll
        if method:
            from spreg.sputils import spmultiplier
            rho = float(np.asarray(fit.rho).item())
            mult = spmultiplier(w,rho,method)
            ref['multipliers']=[mult[k] for k in ('adi','aii','ati','pow')]
            direct=mult['adi']*fit.betas[1:3,0]
            total=fit.betas[1:3,0].copy()
            pos=3
            for _ in range(order):
                for i, flag in enumerate(mask or [True]*2):
                    if flag:
                        total[i]+=fit.betas[pos,0]
                        pos+=1
            total*=mult['ati']
            ref['effects']=np.column_stack((direct,total-direct,total))
            if order==1 and not mask and cls!=sp.GM_Combo:
                ref['cfh']=sp.diagnostics_sp.comfac_test(rho,fit.betas[1:3],fit.betas[3:5],fit.vm[1:,1:])
        yield key, model(kind,**opts),ref


    wide=dict(periods=[1,2],y=['y','ne'],x=[['a','end'],['b','z']])
    stack=np.vstack((x,np.column_stack((d['end'],d['z']))))
    from spreg.panel import PanelFE
    fit=PanelFE(np.vstack((y,d['ne'][:,None])),stack,w)
    yield 'wide',model('panel_fe','none',wide=wide),dict(beta=fit.betas.ravel(),vm=fit.vm,
         fitted=fit.predy.ravel(),residuals=fit.u.ravel())
    for kind in ['ols','slx']:
        for robust in ['white','hac']:
            from libpysal.weights import Kernel
            opts=dict(robust=robust)
            args=dict(slx_lags=int(kind=='slx'),robust=robust,nonspat_diag=False)
            if robust=='hac':
                args['gwk']=Kernel(np.column_stack((d['east'],d['north'])),bandwidth=1.5,fixed=True,function='triangular',diagonal=True)
                opts['kernel']=dict(x='east',y='north',bandwidth=1.5)
            fit=sp.OLS(y,x,w=w,**args)
            expected=dict(beta=fit.betas.ravel(),vm=fit.vm,se=fit.std_err)
            if kind=='ols':
                opts['lm_tests' if robust=='hac' else 'spat_diag']=True
                test=sp.LMtests(fit,w)
                for name in ['lmwx','rlmwx','lmspdurbin','rlmdurlag','lmslxerr']:
                    expected[name]=getattr(test,name)
            yield kind+robust,model(kind,**opts),expected
    fit=sp.OLS(y,x,nonspat_diag=False)
    yield 'vif',model('ols','none',vif=True),dict(vif=sp.diagnostics.vif(fit)[1:])
    for kind,cls in [('tsls',sp.TSLS),('gm_lag',sp.GM_Lag)]:
        kwargs=dict(yend=d['end'][:,None],q=np.column_stack((d['q'],d['z'])))
        if kind=='gm_lag':
            kwargs.update(w=w,spat_impacts=None)
        fit=cls(y,x,**kwargs)
        yield 'dwh_'+kind,model(kind,'rook' if kind=='gm_lag' else 'none',yend=['end'],q=['q','z'],dwh=True),dict(dwh=sp.diagnostics.dwh(fit))
    for scalem in ['xmean','phimean']:
        fit=sp.Probit(d['binary'][:,None],x,w=w,scalem=scalem,spat_diag=True)
        expected=dict(slopes=fit.slopes.ravel(),slopes_vm=fit.slopes_vm)
        for name in ['Pinkse_error','KP_error','PS_error']:
            expected[name]=getattr(fit,name)
        yield 'probit_'+scalem,model('probit',y='binary',spat_diag=True,scalem=scalem),expected


    for kind,cls,sep,const in [('ols',sp.OLS_Regimes,False,'many'),('ols',sp.OLS_Regimes,True,'many'),
                              ('lag',sp.ML_Lag_Regimes,False,'one'),('error',sp.ML_Error_Regimes,False,'many')]:
        opts=dict(cols2regi=[True,False],constant_regi=const)
        if kind!='lag':
            opts['regime_err_sep']=sep
        kw=dict(robust=None,spat_diag=False,nonspat_diag=False) if kind=='ols' else dict(w=w,epsilon=1e-10)
        if kind=='lag':
            kw['spat_impacts']=None
        fit=cls(y,x,d['g'].tolist(),**opts,**kw)
        yield kind+'_mixed'+str(sep),model(kind,'none' if kind=='ols' else 'rook',regimes='g',**opts),dict(
            beta=fit.betas.ravel(),vm=fit.vm,chow=np.vstack((fit.chow.regi,fit.chow.joint)))
    for est,add in [('kp98',False),('het',True),('hom',False)]:
        opts=dict(estimator=est,add_wy=add)
        fit=sp.GMM_Error(y,x,w=w,**opts)
        yield 'auto_'+est,model('gmm_error',**opts),dict(beta=fit.betas.ravel(),vm=fit.vm)


    for key,cls in [('sur',sp.SUR),('iterated',sp.SUR),('three_sls',sp.ThreeSLS),('sur_lag_iv',sp.SURlagIV),
                    ('sur_error_gm',sp.SURerrorGM),('sur_error_ml',sp.SURerrorML)]:
        m='sur' if key=='iterated' else key
        outcomes={0:y,1:d['ne'][:,None]}
        inputs={0:np.column_stack((np.ones(len(y)),x)),1:np.column_stack((np.ones(len(y)),d['a'],d['z']))}
        other=dict(y='ne',x=['a','z'])
        opts=dict(equations=[other])
        args={}
        if key=='iterated':
            args['iter']=opts['iter']=True
        if m=='three_sls':
            opts.update(yend=['end'],q=['q'])
            other.update(yend=['end'],q=['q'])
            args.update(bigyend={i:d['end'][:,None] for i in range(2)},bigq={i:d['q'][:,None] for i in range(2)})
        if m.startswith('sur_'):
            args['w']=w
        fit=cls(outcomes,inputs,**args)
        betas=fit.b3SLS if m in ('three_sls','sur_lag_iv') else fit.bSUR
        expected=dict(beta=np.concatenate([b.ravel() for b in betas.values()]),vm=fit.varb,sigma=fit.sig,corr=fit.corr,
                      errors=fit.bigE.T)
        if hasattr(fit,'lamsur'):
            expected['lambda']=fit.lamsur.ravel()
        if m=='sur':
            expected.update(loglik=fit.llik)
        if m=='sur_error_ml':
            expected.update(concentrated_loglik=fit.cliksurerr)
            expected.update({'score_'+k:v for k,v in precise_sur_error(sp,outcomes,inputs,w,fit.lamols).items()})
        yield key,model(m,'rook' if 'w' in args else 'none',**opts),expected


    yield from regime_wrappers(sp,d,y,x)
    yield from joint_gmm(sp,d,y,x)

    from spreg.skater_reg import Skater_reg
    from spreg.ols import BaseOLS
    # The same unstable spatial lag must fail in both engines.
    reason,failed=sp.spsearch.gets_sdm(d['ne'][:,None],x,w,p_value=0.05,mprint=False)
    assert failed is False and 'out of bounds' in reason
    for response in ('y','end','z'):
        for algorithm in ['stge_classic','stge_kb','stge_pre','gets_sdm','gets_gns']:
            selected,fit=getattr(sp.spsearch,algorithm)(d[response][:,None],x,w,p_value=0.05,finmod=True,mprint=False)
            assert fit is not False,selected
            selected={'LAGr':'LAG','ERRORr':'ERROR','LAG_BR':'LAG','ERROR_Br':'ERROR',
                      'LAG_Nr':'LAG','ERROR_Nr':'ERROR','SLX-Err':'SLX-ERR'}.get(selected,selected)
            print(algorithm, response, selected)
            yield algorithm+'_'+response,model(algorithm,y=response,p_value=0.05),dict(
                selection=SEARCH.index(selected),beta=fit.betas.ravel(),se=fit.std_err,
                residuals=fit.u.ravel())
    reg=Skater_reg().fit(3,w,data=x,data_reg=dict(reg=BaseOLS,y=y,x=x),quorum=10,trace=True)
    yield 'skater_reg',model('skater_reg',n_clusters=3,quorum=10),dict(
        regions=reg.current_labels_,cuts=[part.score for _,part in reg._trace[1:]])


SEARCH=['OLS','LAG','ERROR','SARSAR','SLX','SDM','SLX-ERR','GNS']


def regime_wrappers(sp,d,y,x):
    for estimator in ('kp98','het','hom'):
        w=lat2W(12,6)
        w.transform='r'
        opts=dict(estimator=estimator,add_wy=estimator=='het')
        kw=dict(regime_err_sep=True,regime_lag_sep=opts['add_wy'])
        if estimator=='hom':
            kw.update(A1='hom_sc',yend=d['end'][:,None],q=np.column_stack((d['q'],d['z'])))
        fit=sp.GMM_Error_Regimes(y,x,d['g'].tolist(),w,**opts,**kw)
        if estimator=='hom':
            opts.update(yend=['end'],q=['q','z'])
        yield 'gmm_regimes_'+estimator, model('gmm_error',regimes='g',regime_mode='separate',**opts), dict(
            beta=fit.betas.ravel(),vm=fit.vm,residuals=fit.u.ravel(),
            e_filtered=fit.e_filtered.ravel(),fitted=getattr(fit,'predy_e',fit.predy).ravel(),
            chow=np.vstack((fit.chow.regi,fit.chow.joint)))

    for name,cls in [('ols_endog_regimes',sp.OLS_Endog_Regimes),
                     ('tsls_endog_regimes',sp.TSLS_Endog_Regimes),
                     ('gm_lag_endog_regimes',sp.GM_Lag_Endog_Regimes)]:
        for k,quorum in [(3,10),(2,10),(None,10),(None,5)]:
            if k is None and cls!=sp.OLS_Endog_Regimes:
                if quorum==5:
                    continue
                quorum=13
            opts=dict(quorum=quorum)
            if k is not None:
                opts['n_clusters']=k
            args=opts.copy()
            if cls==sp.TSLS_Endog_Regimes:
                opts.update(yend=['end'],q=['z'])
                args.update(yend=d['end'][:,None],q=d['z'][:,None])
            # Each spreg search changes its own graph to binary.
            w=lat2W(12,6)
            w.transform='r'
            fit=cls(y,x,w=w,**args)
            assert w.transform=='B'
            expected=dict(regions=fit.clusters,cuts=fit.SSR,
                          # Compare unordered endpoints of each undirected cut in sequence.
                          edges=[sorted([e.in_node,e.out_node]) for _,e in fit._trace[1:]],
                          selected=len(set(fit.clusters)),chosen_ssr=fit.score,
                          beta=fit.betas.ravel(),se=np.sqrt(fit.vm.diagonal()),vm=fit.vm,
                          residuals=fit.u.ravel(),chow=np.vstack([fit.chow.regi,fit.chow.joint]))
            expected.update(stat=fit.output['zt_stat'].to_numpy(dtype=float),
                            p=fit.output['prob'].to_numpy(dtype=float))
            if cls==sp.GM_Lag_Endog_Regimes:
                expected.update(predy=fit.predy.ravel(),fitted=fit.predy_e.ravel(),
                                pred_error=fit.e_pred.ravel(),ak=fit.ak_test)
            else:
                expected.update(fitted=fit.predy.ravel())
            label=name if k==3 else name+('_auto' if k is None else '_two')
            yield label+('_long' if quorum==5 else ''),model(name,**opts),expected


def joint_gmm(sp,d,y,x):
    for est,suffix in [('kp98',''),('hom','_hom'),('het','_het')]:
        for family in ('error','endog_error','combo'):
            name='gm_'+family+suffix
            variants=['all','mixed','wrapper','binary','slx']
            if est!='kp98':
                variants.append('iterated')
            if est=='hom':
                variants.extend(['hom_sc','hom'])
            if family=='endog_error':
                variants.extend(['shared_iv','mixed_iv'])
            if family=='combo':
                variants.extend(['combo_iv','order'])
            for kind in variants:
                field='binary' if kind=='binary' else 'g'
                groups=d[field].tolist()
                w=lat2W(12,6)
                w.transform='r'
                opts=dict(regime_err_sep=False)
                args={}
                use_iv=family=='endog_error' or kind=='combo_iv'
                if use_iv:
                    opts.update(yend=['end'],q=['q','z'])
                    args.update(yend=d['end'][:,None],q=np.column_stack((d['q'],d['z'])))
                if kind=='wrapper':
                    opts.update(estimator=est,add_wy=family=='combo')
                    cls=sp.GMM_Error_Regimes
                    cmd='gmm_error'
                else:
                    cls=getattr(sp,dict(error='GM_Error',endog_error='GM_Endog_Error',combo='GM_Combo')[family]+suffix.title()+'_Regimes')
                    cmd=name
                if kind=='mixed':
                    opts.update(constant_regi='one',cols2regi=[True,False]+([False] if use_iv else []))
                if kind=='mixed_iv':opts.update(cols2regi=[True,False,True])
                if kind=='order':opts.update(w_lags=2)
                if kind=='shared_iv':opts.update(cols2regi=[True,True,False])
                if kind=='slx':opts.update(slx_lags=1)
                if kind=='iterated':opts.update(max_iter=50)
                if kind in ('hom_sc','hom'):opts['A1']=kind
                args.update({k:v for k,v in opts.items() if k not in ('q','yend')})
                fit=cls(y,x,regimes=groups,w=w,**args)
                if name=='gm_combo_het' and kind=='slx':
                    # Exercise the reference soft-bound fit explicitly.
                    assert abs(fit.betas[-1,0])==0.99
                    opts['hard_bound']=False
                ref=dict(beta=fit.betas.ravel(),vm=fit.vm,se=np.sqrt(np.diag(fit.vm)),
                         chow=np.vstack((fit.chow.regi,fit.chow.joint)),predy=fit.predy.ravel(),
                         residuals=fit.u.ravel(),e_filtered=fit.e_filtered.ravel(),
                         fitted=getattr(fit,'predy_e',fit.predy).ravel())
                if kind=='mixed_iv':
                    # buildR1var assumes all regime terms precede fixed X.
                    # Here the shared b is at index 4, followed by the two IV
                    # coefficients. Keep the upstream result and verify a
                    # separate Wald calculation with explicit restrictions.
                    from spreg.regimes import wald_test
                    ref['spreg_chow']=ref['chow']
                    eye=np.eye(fit.vm.shape[0])
                    rows=eye[[0,1,5]]-eye[[2,3,6]]
                    ref['chow']=np.asarray([wald_test(fit.betas[:len(eye)],r,np.zeros((len(r),1)),fit.vm)
                                            for r in [*np.split(rows,3),rows]])
                if family=='combo':ref.update(pred_error=fit.e_pred.ravel())
                if hasattr(fit,'sig2'):ref['sigma2']=float(np.asarray(fit.sig2).item())
                # The printed table groups IV terms by regime. Restore
                # the coefficient/covariance order before comparing z and p.
                table=fit.output.sort_index()
                np.testing.assert_allclose(table.coefficients.to_numpy(dtype=float),ref['beta'])
                for key,label in [('stat','zt_stat'),('p','prob')]:
                    ref[key]=table[label].to_numpy(dtype=float)[:len(fit.vm)]
                if est!='kp98':ref.update(iterations=fit.iteration)
                yield 'joint_'+name+'_'+kind,model(cmd,regimes=field,**opts),ref


def panels(sp,path):
    from spreg import panel
    from regression_regimes_and_panels import PANELS
    d=columns(path)
    order=np.lexsort((d['unit'],d['year']))
    y=d['y'][order,None]
    x=np.column_stack((d['a'],d['b']))[order]
    w=lat2W(6,6)
    w.transform='r'
    for key,name in PANELS.items():
        if key.endswith('_full'):
            continue
        args=dict(slx_lags=1,time_effects=True)
        opts=dict(args,unit='unit',time='year')
        if name.startswith('ML_'):
            args['epsilon']=1e-10
        if name=='ML_LagRE':
            args['spat_impacts']=None
        if key in ['panel_pool','panel_re']:
            args['spat_diag']=False
        if name.endswith('Pooled'):
            args['nonspat_diag']=False
        fit=getattr(panel,name)(y,x,w,**args)
        expected=dict(beta=fit.betas.ravel(),vm=fit.vm)
        if key in ('panel_lag_fe','panel_lag_re'):
            from spreg.sputils import spmultiplier
            mult=spmultiplier(w,float(np.asarray(fit.rho).item()),'full')
            expected['multipliers']=[mult[k] for k in ('adi','aii','ati','pow')]
            opts['spat_impacts']='full'
        yield key+'_time_wx',model(key,**opts),expected
    tests=['panel_LMlag','panel_LMerror','panel_rLMlag','panel_rLMerror']
    yield 'scores',model('panel_pool',unit='unit',time='year',spat_diag=True),{k:getattr(sp,k)(y,x,w) for k in tests}
    for family in ['lag_','error_','']:
        def fit(effect):
            name=PANELS['panel_'+family+effect]
            opts=dict(epsilon=1e-10) if family else dict(spat_diag=False)
            if name=='ML_LagRE':
                opts['spat_impacts']=None
            return getattr(panel,name)(y,x,w,**opts)
        re=fit('re')
        h=sp.panel_Hausman(fit('fe'),re) if family else [re.hausman_stat,re.hausman_p]
        yield family+'hausman',model('panel_'+family+'re','rook' if family else 'none',unit='unit',time='year',hausman=True),dict(hausman=h)


def normalize(out):
    if 'iterations' in out.get('solver',{}):
        out['iterations']=out['solver']['iterations']
    if 'search' in out:
        out['selection']=SEARCH.index(out['search']['selected'])
    if 'regionalization' in out:
        out['regions']=out['regionalization']['labels']
        out['edges']=[v['edge'] for v in out['regionalization']['cuts']]
        out['selected']=out['regionalization'].get('selected')
        out['chosen_ssr']=out['regionalization'].get('score')
        out['cuts']=[v['sse'] for v in out['regionalization']['cuts']]
    if 'equations' in out:
        out['errors']=[r['residuals'] for r in out['equations']]
    if 'marginal' in out:
        out['slopes_vm']=out['marginal']['vm']
    if 'impacts' in out:
        imp=out['impacts']
        out['multipliers']=[imp[k] for k in ('adi','aii','ati','power')]
        out['effects']=[[r[k] for k in ('direct','indirect','total')] for r in imp['rows']]
    out['chow']=[[v['stat'],v['p']] for v in out.get('diagnostics',[]) if v['id'].startswith('chow_')]
    for row in out.get('diagnostics',[]):
        out[row['id']]=[row['stat'],row['p']]
    return out


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--spreg-source',type=Path,default=Path.home()/'github/spreg')
    ap.add_argument('--study',type=Path,default=ROOT/'target/release/examples/study')
    ap.add_argument('--report',type=Path)
    ap.add_argument('--export',type=Path)
    args=ap.parse_args()
    sp, origin=load_spreg(args.spreg_source)
    metrics,cases={},{}
    for sample, generate in [('grid',grid),('panel',panels)]:
        path=HERE/f'phase5-{sample}.geojson'
        for label, spec, ref in generate(sp,path):
            key=sample+'/'+label
            print(key,flush=True)
            assert key not in cases
            with tempfile.TemporaryDirectory() as folder:
                recipe=Path(folder)/'spec.json'
                recipe.write_text(json.dumps({key:spec}))
                actual=normalize(json.loads(subprocess.check_output([args.study,path,recipe]))[key])
            for field, value in ref.items():
                # Upstream L-BFGS-B stops on likelihood improvement. Also
                # enforce the strict gate on the independent score solution.
                tol=LIMITS['phase5']
                if label=='sur_error_ml' and not field.startswith('score_') and field!='concentrated_loglik':
                    tol=LIMITS['sur_error_ml']
                close(metrics,key+'/'+field,actual[field.removeprefix('score_')],value,**tol)
            cases[key]=dict(sample=sample,spec=spec,expected={k:np.asarray(v).tolist() for k,v in ref.items()})
    count=sum(v['count'] for v in metrics.values())
    assert (len(cases),count)==(143,39968), (len(cases),count)
    print('PASS',len(cases),'cases',count,'values',origin)
    if args.report:
        args.report.write_text(json.dumps(dict(source=origin,metrics=metrics),indent=2)+'\n')
    if args.export:
        assert not origin['dirty']
        with args.export.open('x') as f:
            json.dump(dict(source=origin,cases=cases),f,allow_nan=False)
            f.write('\n')


if __name__=='__main__':
    main()
