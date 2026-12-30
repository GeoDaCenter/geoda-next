"""Weighted and post-estimation checks against the local spreg checkout."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from libpysal.weights import W, lat2W
from scipy.sparse import csr_matrix

from regression_regimes_and_panels import columns
from regression_three_way import ROOT, HERE, LIMITS, load_spreg, close


def inline(matrix):
    a = csr_matrix(matrix)
    a.sort_indices()
    return dict(weights='csr', csr=dict(indptr=a.indptr.tolist(),
                                       indices=a.indices.tolist(), data=a.data.tolist()))


def cases(sp):
    from spreg.twosls_regimes import _optimal_weight
    d = columns(HERE/'phase5-grid.geojson')
    x = np.column_stack([d['a'], d['b']])
    y = d['y'][:, None]
    w = lat2W(12, 6)
    w.transform = 'r'
    raw = W(w.neighbors, {i: [5 if abs(i-j) == 6 else 1 for j in row]
                          for i, row in w.neighbors.items()})
    links = inline(raw.sparse)
    raw.transform = 'r'

    def spec(model, graph='rook', outcome='y', **options):
        return dict(model=model, x=['a', 'b'], y=outcome, options=options,
                    **(dict(weights=graph) if isinstance(graph, str) else graph))

    def stats(reg):
        return dict(beta=reg.betas.ravel(), vm=reg.vm, fitted=getattr(reg,'predy_e',reg.predy).ravel(),
                    residuals=getattr(reg,'e_filtered',reg.u).ravel())

    def effects(reg, graph, methods, lags):
        expected = {}
        for method in methods:
            m = sp.sputils.spmultiplier(graph, reg.rho, method)
            path = 'impacts_by_method/'+method+'/'
            for key in ('adi', 'aii', 'ati', 'pow'):
                expected[path+('power' if key == 'pow' else key)] = m[key]
            if lags:
                total = m['ati']*(reg.betas[1:3]+reg.betas[3:5])
                direct = m['adi']*reg.betas[1:3]
                effects = total, direct, total-direct
            else:
                effects = sp.sputils._sp_effects(reg, reg.output.iloc[1:3], m)
            for field, values in zip(('total','direct','indirect'), effects):
                for i, value in enumerate(values.ravel()):
                    expected[f'{path}rows/{i}/{field}'] = value
        return expected

    ols = sp.OLS(y, x, w=raw, spat_diag=True, moran=True)
    yield 'weighted_ols', spec('ols', links), dict(beta=ols.betas.ravel(), se=ols.std_err,
        **{'tests/moran/stat':ols.moran_res[1], 'tests/lmlag/stat':ols.lm_lag[0],
           'tests/lmerr/stat':ols.lm_error[0]})
    for lag in (1, 2):
        reg = sp.OLS(y, x, w=raw, slx_lags=lag, nonspat_diag=False)
        yield 'weighted_slx'+str(lag), spec('slx', links, slx_lags=lag), dict(
            beta=reg.betas.ravel(), residuals=reg.u.ravel())
    for model, cls in [('lag', sp.ML_Lag), ('error', sp.ML_Error)]:
        for method in ['FULL','LU','ORD']:
            graph = w if method == 'ORD' else raw
            fit = cls(y, x, graph, method=method)
            expected = stats(fit)
            expected['loglik'] = fit.logll
            yield model+method, spec(model, 'rook' if graph is w else links, method=method), expected
        fit = cls(y,x,w,epsilon=0.01)
        yield model+'Epsilon', spec(model, epsilon=0.01), stats(fit)
    for model, cls in [('gm_error',sp.GM_Error), ('gm_lag',sp.GM_Lag)]:
        fit = cls(y,x,w=raw)
        ref=stats(fit)
        if model=='gm_error':
            ref.update(residuals=fit.u.ravel(),e_filtered=fit.e_filtered.ravel())
        yield 'weighted_'+model, spec(model,links), ref

    iv = dict(yend=d['end'][:,None], q=np.column_stack([d['q'],d['z']]))
    fields = dict(yend=['end'],q=['q','z'],robust='ogmm')
    for model, cls, regime in [('tsls',sp.TSLS,sp.TSLS_Regimes),
                               ('gm_lag',sp.GM_Lag,sp.GM_Lag_Regimes)]:
        fit = cls(y,x,**iv,w=w,spat_diag=False)
        _optimal_weight(fit,False)
        ref=stats(fit)
        if model=='gm_lag':
            # _optimal_weight updates beta and u, leaving the pre-GMM reduced form cached.
            ref['fitted']=np.linalg.solve(np.eye(w.n)-fit.betas[-1,0]*w.full()[0],
                                          fit.z[:,:-1]@fit.betas[:-1]).ravel()
        yield model+'_optimal',spec(model,ogmm_mode='optimal',**fields),ref
        options = dict(spat_impacts=None) if model=='gm_lag' else {}
        fit = regime(y,x,**iv,regimes=d['g'].tolist(),regime_err_sep=False,
                     robust='ogmm',w=w,spat_diag=False,**options)
        yield model+'_joint',spec(model,**fields,regimes='g',regime_err_sep=False),stats(fit)
    fit = sp.TSLS_Regimes(y,x,**iv,regimes=d['g'].tolist(),regime_err_sep=True,
                          robust='ogmm',w=w,spat_diag=False)
    yield 'tsls_separate',spec('tsls','none',**fields,regimes='g',regime_err_sep=True),stats(fit)
    coords=np.column_stack([d['east'],d['north']])
    opts=dict(gtol=1e-5,maxiter=100)
    fit=sp.NSLX(d['ne'][:,None],x,coords,params=[(5,np.inf,'exponential')],
                slx_vars=[True,False],var_flag=0,options=opts)
    yield 'bfgs',spec('nslx','none','ne',coords=['east','north'],neighbors=5,
        transform='exponential',slx_vars=[True,False],var_flag=0,options=opts),dict(
            beta=fit.betas.ravel(),vm=fit.vm,se=fit.std_err)

    fit = sp.ML_Lag(y,x,w,spat_impacts='all')
    yield 'all',spec('lag',spat_impacts='all'),effects(fit,w,['full','power','simple'],0)
    methods=['power','full']
    fit=sp.ML_Lag(y,x,raw,slx_lags=1,spat_impacts=methods)
    yield 'methods',spec('sdm',links,spat_impacts=methods),effects(fit,raw,methods,1)
    lr=sp.likratiotest(ols,fit)
    yield 'lr',dict(model='likelihood_ratio',y='y',options=dict(
        null=dict(model='ols',x=['a','b']),alternative=dict(model='sdm',x=['a','b'])),**links),dict(
            stat=lr['likr'],df=lr['df'],p=lr['p-value'])
    args=dict(rho=0.5,method='power',mtol=1e-4)
    mult=sp.sputils.spmultiplier(raw,**args)
    yield 'multiplier',dict(model='spmultiplier',options=args,**links),dict(
        adi=mult['adi'],aii=mult['aii'],ati=mult['ati'],power=mult['pow'])
    for kind in ['lag','slx','kernel','power','exponential']:
        a=raw.full()[0]
        if kind=='kernel':
            np.fill_diagonal(a,1.)
        graph=csr_matrix(a) if kind in ('power','exponential') else a
        args=dict(model=kind,coef=0.3)
        res=sp.sputils.i_multipliers(graph,**args)
        yield 'individual_'+kind,dict(model='i_multipliers',options=args,**inline(a)),dict(
            direct=res.Direct,of_neighbors=res.EofNbrs,on_neighbors=res.EonNbrs)

    # Independent directional links for non-ML fits.
    from scipy.spatial.distance import cdist
    from spreg.ols import BaseOLS
    dist=cdist(coords,coords)
    decay=np.exp(-dist)*(dist>0)*(dist<=np.partition(dist,5,axis=1)[:,5,None])
    wx=decay@x/decay.sum(axis=1,keepdims=True)
    yield 'distance_decay',spec('slx',inline(decay)),dict(
        beta=np.linalg.lstsq(np.column_stack((np.ones(w.n),x,wx)),y,rcond=None)[0].ravel())
    directed=np.diag(np.ones(71),1)
    directed[-1,0]=1
    directed+=0.2*raw.full()[0]
    yield 'directed',spec('slx',inline(directed)),dict(
        beta=np.linalg.lstsq(np.column_stack((np.ones(w.n),x,directed@x/1.2)),y,rcond=None)[0].ravel())
    affinity=np.exp(-cdist(x,x)/10)
    reg=sp.Skater_reg(affinity=lambda _:affinity)
    reg.fit(3,w,data=x,data_reg=dict(reg=BaseOLS,y=y,x=x),quorum=10)
    yield 'affinity',spec('skater_reg',n_clusters=3,quorum=10,affinity=affinity.tolist()),{
        'regionalization/labels':reg.current_labels_}
    w.transform='r'
    expected=[]
    for group in np.unique(d['g']):
        idx=d['g']==group
        mat=raw.full()[0][idx]
        lag=mat@x/mat.sum(axis=1,keepdims=True)
        design=np.column_stack((np.ones(idx.sum()),x[idx],lag))
        expected.extend(np.linalg.lstsq(design,y[idx],rcond=None)[0].ravel())
    yield 'weighted_regimes',spec('slx',links,slx_lags=1,regimes='g'),dict(beta=expected)

    p=columns(HERE/'phase5-panel.geojson')
    order=np.lexsort((p['unit'],p['year']))
    px=np.column_stack([p['a'],p['b']])[order]
    py=p['y'][order,None]
    pw=lat2W(6,6)
    pw.transform='r'
    layout=dict(time='year',unit='unit')
    ww=W(pw.neighbors,{i:[5 if abs(i-j)==6 else 1 for j in row] for i,row in pw.neighbors.items()})
    ww.transform='r'
    full=np.kron(np.eye(len(order)//ww.n),ww.full()[0])
    idx=np.argsort(order)
    blocks=inline(full[idx][:,idx])
    fit=sp.ML_LagFE(py,px,ww)
    yield 'panel_weighted',spec('panel_lag_fe',blocks,**layout),dict(beta=fit.betas.ravel(),vm=fit.vm)
    for cls in [sp.Panel_FE_Lag,sp.Panel_FE_Error,sp.Panel_RE_Lag,sp.GM_KKP]:
        fit=cls(py,px,pw,**({} if cls is sp.GM_KKP else dict(epsilon=1e-10)))
        yield 'panel_alias_'+cls.__name__,spec(cls.__name__,**layout),dict(beta=fit.betas.ravel(),vm=fit.vm)
    fit=sp.PooledOLS(py,px,pw,nonspat_diag=False)
    for gm in (False,True):
        result=sp.diagnostics_panel.BSK_tests(fit,pw,GM_BSK=gm)
        expected={}
        ids=['LM1','LM2','LMJ','LMC_spatial','LMC_RE']
        assert len(result)==len(ids)
        for name,row in zip(ids,result.to_numpy()):
            for key,value in zip(['stat','df','p'],row[1:]):
                expected['tests/'+name+'/'+key]=value
        yield 'panel_bsk'+str(gm),spec('panel_pool',**layout,BSK_list='all',GM_BSK=gm),expected
    fit=sp.GM_ErrorPooled(py,px,pw,step1c=True,nonspat_diag=False)
    yield 'panel_step1c',spec('panel_gm_error_pool',**layout,step1c=True),dict(
        beta=fit.betas.ravel(),vm=fit.vm)


def check_cases(generate, expected_counts):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--study', type=Path, default=ROOT/'target/release/examples/study')
    parser.add_argument('--spreg-source', type=Path, default=Path.home()/'github/spreg')
    parser.add_argument('--report',type=Path)
    parser.add_argument('--freeze',type=Path)
    args=parser.parse_args()
    sp,source=load_spreg(args.spreg_source)
    if not __debug__ or source['dirty']:
        raise RuntimeError('Use a clean spreg checkout with Python assertions enabled')
    metrics,specs,frozen={},{},{}
    with tempfile.TemporaryDirectory() as tmp:
        file=Path(tmp)/'spec.json'
        for key,spec,expected in generate(sp):
            assert key not in specs
            sample='guerry' if key.startswith('guerry_') else ('panel' if key.startswith('panel_') else 'grid')
            specs[key]=dict(sample=sample,spec=spec)
            frozen[key]={k:np.asarray(v).tolist() for k,v in expected.items()}
            file.write_text(json.dumps({key:spec}))
            dataset=ROOT/'assets/demo/Guerry.geojson' if sample=='guerry' else HERE/f'phase5-{sample}.geojson'
            proc=subprocess.run([args.study,dataset,file],
                                capture_output=True,text=True)
            if proc.returncode:
                raise RuntimeError(f'{key}: {proc.stderr}')
            result=json.loads(proc.stdout)[key]
            if isinstance(result,dict):
                result['tests']={v['id']:v for v in result.get('diagnostics',[])}
            for field,target in expected.items():
                v=result
                for part in field.split('/'):
                    v=v[int(part) if isinstance(v,list) else part]
                if isinstance(target, str):
                    assert v == target, (key, field, v, target)
                    continue  # Exact labels are separate from numerical counts.
                tol=LIMITS['phase5']
                if key.startswith(('split_gmm_', 'iter_gmm_')):
                    tol={k:LIMITS['gmm'][k] for k in ('atol','rtol')}
                    if key.startswith('iter_gmm_') and field in ('predy', 'residuals', 'e_filtered'):
                        # Same observation gate as regression_gmm.compare on the synthetic grid.
                        tol['atol'] = LIMITS['gmm']['grid_row_atol']
                if key in ('bfgs','bfgs_eps','bfgs_norm','bfgs_leaf') and field in ('vm','se'):
                    tol=LIMITS['bfgs_'+field]
                close(metrics,key+'/'+field.replace('/','.'),v,target,**tol)
    total=sum(v['count'] for v in metrics.values())
    if expected_counts:
        assert (len(specs),total)==expected_counts,(len(specs),total)
    print('PASS',len(specs),total,source)
    if args.freeze:
        args.freeze.write_text(json.dumps(dict(source=source,cases=specs,expected=frozen),allow_nan=False)+'\n')
    if args.report:
        args.report.write_text(json.dumps(dict(source=source,specs=specs,metrics=metrics),indent=2)+'\n')


if __name__=='__main__':
    check_cases(cases,(40,4264))
