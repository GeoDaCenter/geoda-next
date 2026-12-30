"""Inventory public spreg signatures and link individual parameters to frozen Rust recipes."""
import argparse
from collections import Counter
import inspect
import json
from pathlib import Path

from regression_three_way import HERE, load_spreg

SNAPSHOT = HERE/'spreg-signatures.json'
LEGACY = {'Panel_FE_Lag','Panel_FE_Error','Panel_RE_Lag','Panel_RE_Error','GM_KKP'}
HELPERS = {'Regimes_Frame','RegressionPropsVM','RegressionPropsY'}
POST = {'wald_test':'wald_test', 'spmultiplier':'spmultiplier',
        'i_multipliers':'i_multipliers','likratiotest':'likelihood_ratio'}
DIAGNOSTICS = {'MoranRes','AKtest','LMtests','Chow','Wald'}
REPORT = {'vm','predflag','verbose','mprint','trace','finmod','summ','latex',
          'conv_flag','names'}
LIMITED = {
    'gwk':'kernel settings only',
    'inv_method':'accepted with or without step 1c for Het IV, used in step 1c',
    'slx_vars':'boolean column mask',
    'cols2regi':'all or boolean column mask',
    'spat_impacts':'supported impact methods only',
    'robust':'supported covariance estimators only',
    'regimes':'one grouping column',
    'method':'supported Rust solvers only',
    'params':'kernel triples, null for unbounded distance',
    'optim':'shared Probit objective, convergence may differ',
    'hard_bound':'model dependent stability checks',
    'dissimilarity':'weighted built-in distances and distance matrices',
    'islands':'components subject to quorum, singleton for attribute scoring only',
    'options':'NSLX BFGS scalar/vector eps, finite_diff_rel_step (validated only), gtol, norm, maxiter, xrtol, c1, c2, hess_inv0, return_all, disp',
    'affinity':'precomputed matrix', 'center':'mean, median and midrange for attribute scoring',
    'reduction':'sum, mean, median and max for attribute scoring',
}
GAPS = {
    'kwargs':'typed options only', 'cores':'automatic scheduling',
    'df':'study dataset',
}


def exported(sp):
    api={k:c for k,c in vars(sp).items() if not k.startswith('_')
         and (inspect.isclass(c) or inspect.isfunction(c))
         and c.__module__.startswith('spreg.')}
    api['Skater_reg.fit']=sp.Skater_reg.fit
    return dict(sorted(api.items()))


def signature(obj):
    def default(v):
        if v is inspect.Parameter.empty:
            return None
        if callable(v):
            return v.__module__ + '.' + v.__qualname__
        return repr(v)
    return [[p.name,p.kind.name,default(p.default)] for p in inspect.signature(obj).parameters.values()
            if p.name!='self']


def inventory(sp):
    return {name:signature(obj) for name,obj in exported(sp).items()}


def verify_signatures(current, expected):
    changes=[name for name in sorted(current.keys() | expected.keys())
             if current.get(name)!=expected.get(name)]
    if changes:
        raise ValueError('Review changed spreg parameters and defaults for '+', '.join(changes))


# Preserve the suite IDs used by existing acceptance reports.
def suite_filename(suite):
    return {'phase2':'spatial-estimators', 'phase5':'regimes-and-panels'}.get(suite, suite)


def recipes():
    for suite in ('phase2','gmm','phase5','extended','parity','simulation','controls','completion','expansion','defaults','compatibility','regional','split','inference','reporting','optimization','contracts','boundaries'):
        data=json.loads((HERE/f'spreg-{suite_filename(suite)}.json').read_bytes())
        for sample,group in data.get('samples',{'':data}).items():
            for label,case in group['cases'].items():
                yield '/'.join(filter(None,(suite,sample,label))),case['spec']


def classify(name, p, group, cases):
    if group=='utility':
        return 'utility', 'outside standalone estimator API', None
    models={'OLS':'ols','ML_Lag':'lag','ML_Error':'error','TSLS':'tsls','GM_Lag':'gm_lag','Probit':'probit','NSLX':'nslx'}
    if name in models and (p=='name_ds' and name!='NSLX' or p in ('vm','latex') and name!='Probit'
                           or name=='NSLX' and p in ('name_x','name_coords')):
        key={'name_ds':'name','name_x':'name','name_coords':'coords'}.get(p,p)
        return 'exercised','report option','boundaries/'+models[name]+'_'+key
    if name=='ML_Error_Regimes' and p=='regime_lag_sep':
        return 'fixed','false only','boundaries/regimes_error_lagsep'
    if name=='Probit' and p in ('name_x','name_y','vm','latex','bstart','maxiter'):
        return 'exercised','Probit fit and report options','contracts/labels_1'
    if name=='NSLX' and p=='verbose':
        return 'exercised','structured optimizer trace','contracts/public_verbose'
    if name=='Probit' and p=='predflag':
        return 'exercised','confusion matrix and classification rates','optimization/bfgs_1_1_1'
    if name=='NSLX' and p=='conv_flag':
        return 'exercised','structured convergence metadata','optimization/jac_power_4_2_0'
    if name in POST:
        if p=='mtol':
            return 'exercised','mtol','completion/multiplier'
        return 'integrated',POST[name],None
    if name=='SURerrorGM' and p in ('vm','spat_diag'):
        return 'report','accepted, no lambda covariance or additional test','split/sur_error_gm_True_'+p
    if name=='GMM_Error' and p=='spat_diag':
        return 'report','accepted and ignored by the reference wrapper','regional/gmm_diag_True'
    if name.endswith('_Endog_Regimes') and p in ('constant_regi','cols2regi','regime_err_sep'):
        return 'limited','conflicting settings ignored as in spreg','regional/'+name.split('_Endog')[0].lower()+'_fixed'
    if name=='Skater_reg.fit' and p=='data_reg':
        return 'adapter','scorer, y, x, yend, q','regional/skater_tsls'
    if name=='Panel_RE_Error':
        return 'legacy','bounded search with graph spectrum or archived replay','compatibility/panel_spectrum'
    if name=='GM_KKP' and p in ('regimes','full_weights'):
        return 'exercised',p,'compatibility/panel_kkp_True'
    if p=='nonspat_diag' and name in ('ThreeSLS','SURerrorGM','SURlagIV'):
        return 'report','accepted reporting flag, no correlation test',next(
            label for label,s in cases if s.get('options',{}).get(p) is True)
    if name in LEGACY:
        return 'legacy', 'modern equivalent, see parity report', None
    if name in DIAGNOSTICS:
        return 'integrated', 'regression diagnostics or restriction tests', None
    if group=='simulation':
        aliases={'rng':'SplitMix64 or NumPy scalar-seeded PCG64','n':'row count','u':'innovations or generated error',
                 'o':'gamma length divided by x width','model':'process','wx':'lagged design',
                 'wxg':'gamma','xb':'beta','yy':'ybin','v':'variance',
                 'vlow':'variance.low or counts','vup':'variance.high or levels'}
        if p=='method':
            return 'adapter',dict(make_x='generate_x.method',make_error='distribution',
                                  make_vmult='variance.method')[name],None
        if p in ('mu','varu','cor') and name=='make_x':
            return 'adapter','generate_x.'+p,None
        if p=='rng' or p=='imethod':
            return 'limited',aliases.get(p,'true_inv requires reciprocal support'),None
        return 'adapter',aliases.get(p,{'w':'weights'}.get(p,p)),None
    if p.startswith('name_') or p in REPORT and not (name=='SURerrorML' and p=='vm'):
        return 'report','host-controlled output',None
    if name=='Skater_reg.fit' and p=='model_family':
        return 'limited','spreg or statsmodels OLS scoring','expansion/skater'
    if p=='BSK_list':
        return 'integrated','panel score selection','completion/panel_bskFalse'
    if p in ('moran','white_test','nonspat_diag') and name=='OLS':
        return 'integrated','diagnostic flags',None
    if p in GAPS:
        return 'fixed',GAPS[p],None
    if name.startswith(('gets_','stge_')) and p in ('robust','sig2n_k'):
        return 'limited','accepted, spsearch does not forward to candidates',None
    if p in ('bigy','bigX','bigyend','bigq'):
        return 'adapter','equation fields',None
    if name=='Skater_reg.fit' and p in ('data','data_reg'):
        return 'adapter','attributes and regression fields',None
    if p in ('y','x','w','W'):
        return 'adapter','weights' if p.lower()=='w' else p,None
    target={'gwk':'kernel','maxiter':'max_iter' if name.startswith('SUR') else 'maxiter'}.get(p,p)
    witness=next((label for label,s in cases if target in s.get('options',{})),None)
    if p in LIMITED:
        return 'limited',LIMITED[p],witness
    if witness:
        return 'exercised',target,witness
    if p=='epsilon' and name=='ML_Error_Regimes':
        return 'integrated','shared spatial ML controls',None
    if p=='epsilon' and name.startswith('ML_'):
        return 'fixed','Rust likelihood convergence criterion',None
    if p=='epsilon' and name=='SURerrorML':
        return 'limited','convergence threshold, no frozen override',None
    if p=='add_lag':
        return 'adapter','use the corresponding GM_Combo regime model',None
    if p=='max_iter' and name=='GM_ErrorPooled':
        return 'exercised','max_iter','phase5/stress/panel_gm_error_pool'
    if name=='PanelRE' and p=='spat_diag':
        return 'limited','panel scores with supplied graph',None
    if p=='nonspat_diag' and name in ('ML_ErrorPooled','GM_ErrorPooled'):
        return 'integrated','pooled panel score diagnostics',None
    if name=='ML_Lag_Regimes' and p=='spat_diag':
        return 'integrated','common factor test for joint Durbin models',None
    if name=='OLS_Regimes' and p=='white_test':
        return 'integrated','White test for estimable auxiliary designs',None
    if p in ('nonspat_diag','spat_diag','white_test','moran'):
        return 'fixed','no independent toggle, see command diagnostics',None
    if name=='OLS_Regimes' and p=='sig2n_k':
        return 'fixed','estimator default only',None
    raise ValueError(f'Unreviewed parameter {name}.{p}')


def audit(sp,matrix):
    sig=inventory(sp)
    verify_signatures(sig,json.loads(SNAPSHOT.read_bytes()))
    rows={}
    counts=Counter()
    all_recipes=list(recipes())
    for name,params in sig.items():
        if name.startswith(('make_','dgp_')) and name!='make_wnslx':
            group='simulation'
            command='dgp'
        elif name in POST:
            group='post-estimation'
            command=POST[name]
        elif name=='Skater_reg.fit' or name in matrix and name not in HELPERS:
            group='estimator'
            command=matrix[name.split('.')[0]]['command']
        else:
            group='utility'
            command=None
        candidates=[]
        if group=='estimator':
            regimes=name.endswith('_Regimes') and not name.endswith('_Endog_Regimes')
            commands=command.replace(' + regimes','').split(' / ')
            if regimes:
                commands.extend({'ols':['slx'],'lag':['sdm'],'error':['sdem'],
                                 'gm_lag':['gm_sdm'],'gm_combo':['gns']}.get(commands[0],[]))
            for label,spec in all_recipes:
                if spec['model'] not in commands:
                    continue
                if name!='GM_KKP' and spec['model'] not in ('sur','three_sls','sur_lag_iv','sur_error_gm','sur_error_ml'):
                    if regimes != ('regimes' in spec.get('options',{})):
                        continue
                candidates.append((label,spec))
        details={}
        for p,_,_ in params:
            state,target,witness=classify(name,p,group,candidates)
            counts[state]+=1
            details[p]=dict(status=state,target=target)
            if witness:
                details[p]['recipe']=witness
        rows[name]=dict(group=group,command=command,parameters=details)
    assert set(matrix)<=rows.keys()
    assert sum(v['group']=='simulation' for v in rows.values())==19
    assert sum(counts.values())==sum(map(len,sig.values()))
    assert (len(rows), sum(counts.values()))==(226,1651)
    return dict(entries=len(rows),parameters=sum(counts.values()),counts=dict(sorted(counts.items())),rows=rows)


if __name__=='__main__':
    from regression_acceptance import coverage
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--spreg-source',type=Path,default=Path.home()/'github/spreg')
    parser.add_argument('--snapshot',type=Path,help='Write a new candidate snapshot to a fresh path')
    parser.add_argument('--report',type=Path)
    args=parser.parse_args()
    sp,source=load_spreg(args.spreg_source)
    if not __debug__ or source['dirty']:
        raise RuntimeError('Use a clean reference checkout with assertions enabled')
    if args.snapshot:
        with args.snapshot.open('x') as f:
            f.write('{\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k,v in inventory(sp).items())+'\n}\n')
    else:
        result=audit(sp,coverage(sp))
        print(result['entries'],result['parameters'],result['counts'])
        if args.report:
            args.report.write_text(json.dumps(dict(source=source,**result),indent=2)+'\n')
