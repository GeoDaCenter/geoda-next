"""One local acceptance run. Production hosts do not import this module."""
import argparse
import inspect
import json
import os
from pathlib import Path
import subprocess
import sys

from regression_three_way import ROOT, HERE, load_spreg
from regression_regimes_and_panels import PANELS, REGIMES
from regression_parameters import audit, suite_filename
from regression_nslx_defaults import verify as verify_nslx

EXPECTED = {
    'legacy': (9,8319), 'legacy-lu': (9,8319), 'phase2': (68,78727),
    'gmm': (91,35093), 'phase5': (42,66340), 'extended': (143,39968), 'sparse': (11,51200),
    'joint': (9,5547), 'parity': (61,6854), 'simulation': (39,14274), 'controls': (35,2100), 'completion': (40,4264), 'expansion': (44,2095), 'defaults': (45,2080), 'compatibility': (60,8311), 'regional': (44,12337), 'split': (71,26735), 'inference': (98,32192), 'reporting': (168,10600), 'optimization': (90,17023), 'contracts': (73,8709), 'boundaries': (70,1772)
}


def coverage(sp):
    # Public concrete classes exported by spreg. Include diagnostics and
    # mixins so a previously unknown public class cannot disappear silently.
    rows = {}
    def add(name, command, scope, evidence):
        assert name not in rows
        rows[name] = dict(command=command, scope=scope, evidence=evidence)
    for command, name in REGIMES.items():
        if command == 'slx':
            continue
        group = 'legacy' if command in ('ols','lag','error') else (
            'phase2' if command in ('tsls','gm_lag') else 'gmm')
        extras = {'ols':' / slx','lag':' / sdm','error':' / sdem',
                  'gm_lag':' / gm_sdm','gm_combo':' / gns'}
        add(name,command+extras.get(command,''),'Tested specifications',group)
        add(name+'_Regimes',command+' + regimes','Separate and joint',
            'phase5 + parity' if group=='phase2' else 'phase5 + extended')
    for command, name in PANELS.items():
        if name not in rows:
            add(name,command,'Balanced panels','phase5 + extended')
    for name,cmd in [('Probit','probit'),('NSLX','nslx')]:
        add(name,cmd,'Binary or nonlinear','phase5 + parity')
    for name,cmd in [('GMM_Error','gmm_error'),('SUR','sur'),('ThreeSLS','three_sls'),
                     ('SURerrorGM','sur_error_gm'),('SURerrorML','sur_error_ml'),
                     ('SURlagIV','sur_lag_iv'),('Skater_reg','skater_reg')]:
        scope = ('OLS, TSLS, GM Lag and attribute cut scores' if name=='Skater_reg' else
                 'Regimes and lambda inference' if name=='SURerrorML' else
                 'Lambda estimates only for spatial parameters' if name.startswith('SURerror') else
                 'Tested specifications')
        add(name,cmd,scope,'extended + parity' if name!='GMM_Error' else 'extended')
    for name,cmd in [('LMtests','ols'),('MoranRes','ols'),('AKtest','tsls / gm_lag'),
                     ('Chow','regimes')]:
        add(name,cmd,'Integrated diagnostics','legacy / gmm / phase5 / extended')
    searches={'stge_classic','stge_kb','stge_pre','gets_sdm','gets_gns'}
    for name in searches:
        assert callable(getattr(sp.spsearch,name))
        add(name,name,'Search function','extended + parity')
    for name,cmd in [('Panel_FE_Lag','panel_lag_fe'),('Panel_FE_Error','panel_error_fe'),
                     ('Panel_RE_Lag','panel_lag_re'),('Panel_RE_Error','panel_error_re_legacy'),
                     ('GM_KKP','panel_gm_error_re')]:
        if name=='Panel_RE_Error':
            add(name,cmd,'Bounded spectral fit and archived replay','compatibility + expansion')
        elif name=='GM_KKP':
            add(name,cmd,'Common and grouped coefficients','compatibility + parity')
        else:
            add(name,cmd,'Legacy comparison','parity')
    for name in ('OLS_Endog_Regimes','TSLS_Endog_Regimes','GM_Lag_Endog_Regimes'):
        add(name,name.lower(),'Fixed or automatic count and final fit options','extended + regional')
    add('GMM_Error_Regimes','gmm_error + regimes','Separate and joint','extended + joint')
    add('Wald','wald_test','Linear restrictions','parity')
    for name in ('RegressionPropsVM','RegressionPropsY','Regimes_Frame'):
        add(name,'—','Helper, no standalone API','Not applicable')
    for name in ('TSLS_Regimes','AKtest','Chow','Skater_reg','Probit','NSLX',
                 'GMM_Error','GM_Combo','GM_Combo_Hom','Panel_RE_Error'):
        rows[name]['evidence'] += ' + regional'
    for name in ('GMM_Error_Regimes','GM_Combo_Regimes','GM_Combo_Hom_Regimes',
                 'GM_Combo_Het_Regimes','GM_Lag_Regimes','GM_Lag_Endog_Regimes',
                 'TSLS_Regimes','SURerrorGM','SURerrorML','Chow','AKtest'):
        rows[name]['evidence'] += ' + split'
    for name in ('TSLS_Regimes','GM_Lag_Regimes','GMM_Error_Regimes','ML_Lag_Regimes','Chow'):
        rows[name]['evidence'] += ' + inference'
    for name in ('PanelFE','PooledOLS','ML_ErrorPooled','GM_ErrorPooled','OLS','TSLS','GM_Lag',
                 'GM_Error_Het','GM_Error_Hom','GM_Endog_Error_Het','GM_Endog_Error_Hom',
                 'GM_Combo_Het','GM_Combo_Hom'):
        rows[name]['evidence'] += ' + reporting'
    for name in ('Probit','TSLS','GM_Lag','NSLX','Skater_reg'):
        rows[name]['evidence'] += ' + optimization + contracts'
    for name in ('OLS','ML_Lag','ML_Error','TSLS','GM_Lag','Probit','NSLX','Panel_RE_Error',
                 'OLS_Regimes','TSLS_Regimes','ML_Lag_Regimes','ML_Error_Regimes',
                 'GM_Lag_Regimes','GM_Error_Het_Regimes'):
        rows[name]['evidence'] += ' + boundaries'
    public={n for n,c in vars(sp).items() if not n.startswith(('_','Base'))
            and inspect.isclass(c) and c.__module__.startswith('spreg.')}
    assert not public-set(rows), sorted(public-set(rows))
    assert set(rows)==public|searches, sorted(set(rows)-public-searches)
    return dict(sorted(rows.items()))


def count(d):
    if isinstance(d,dict):
        if 'max_abs' in d:
            assert 0 <= d['max_fraction_of_tolerance'] <= 1
            return d['count']
        return sum(map(count,d.values()))
    return sum(map(count,d)) if isinstance(d,list) else 0


def verify(folder,origin):
    stats={}
    for name,expected in EXPECTED.items():
        data=json.loads((folder/(name+'.json')).read_bytes())
        assert data.get('spreg',data.get('source')) == origin, name
        if name.startswith('legacy'):
            assert data['sparse_lu']==name.endswith('-lu')
            assert len(data['cases'])==3
            for case in data['cases'].values():
                assert set(case['models'])=={'ols','lag','error'}
                for fit in case['models'].values():
                    assert 'live_geoda.' in json.dumps(fit)
            total=sum(len(v['models']) for v in data['cases'].values())
        elif name in ('phase2','gmm'):
            total=sum(len(data.get(k,{})) for k in ('metrics','iterated','synthetic'))
        else:
            total=len({k.rsplit('/',1)[0] for k in data['metrics']})
        if name in ('parity','simulation','controls','completion','expansion','defaults','compatibility','regional','split','inference','reporting','optimization','contracts','boundaries'):
            assert data['specs']==json.loads((HERE/f'spreg-{name}.json').read_bytes())['cases']
        actual=(total,count(data))
        assert actual==expected,(name,actual,expected)
        stats[name]=actual
    host=json.loads((folder/'hosts.json').read_bytes())
    assert len(host['byCase'])==1134 and host['checked']==sum(host['byCase'].values())
    assert all(v>0 for v in host['byCase'].values())
    for group in ('simulation','controls','completion','expansion','defaults','compatibility','regional','split','inference','reporting','optimization','contracts','boundaries'):
        cases=json.loads((HERE/f'spreg-{group}.json').read_bytes())['cases']
        assert {group+'/'+key for key in cases}=={
            key for key in host['byCase'] if key.startswith(group+'/')}

    return stats


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--spreg-source',type=Path,default=Path.home()/'github/spreg')
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--verify-existing',action='store_true')
    args=p.parse_args()
    if not __debug__:
        p.error('Reference checks require Python assertions')
    out=args.out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    sp,origin=load_spreg(args.spreg_source)
    matrix=coverage(sp)
    assert not origin['dirty'], 'Use a clean reference checkout'
    parameters=dict(source=origin,**audit(sp,matrix))
    audited=out/'parameters.json'
    if args.verify_existing:
        assert json.loads(audited.read_bytes())==parameters, 'Parameter audit changed'
    else:
        audited.write_text(json.dumps(parameters,indent=2)+'\n')
        env=dict(os.environ,OPENBLAS_NUM_THREADS='1',PY=sys.executable,
                 GEODA_SPARSE_CASES=str(out/'large'),PYTHONDONTWRITEBYTECODE='1')
        def run(*args,**kw):
            subprocess.run(args,check=True,cwd=ROOT,env=env,**kw)
        run('bash','tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core','--example','study')
        run('npm','run','build:web')
        run('npm','run','test:wasm')
        run('node','--test','tests/integration/regression-project.test.cjs')
        for key in EXPECTED:
            script='three_way' if key.startswith('legacy') else suite_filename(key).replace('-', '_')
            opts=['--live-geoda'] if key.startswith('legacy') else []
            if key=='legacy-lu':
                opts.append('--sparse-lu')
            if key in ('phase2','gmm'):
                opts.append('--synthetic')
            if key=='sparse':
                opts+=['--export-dir',out/'large']
            run(sys.executable,'-B',HERE/f'regression_{script}.py','--spreg-source',
                args.spreg_source.resolve(),'--report',out/(key+'.json'),*opts)
        run(sys.executable,'-B',HERE/'regression_nslx_defaults.py','--spreg-source',
            args.spreg_source.resolve(),'--report',out/'nslx-defaults.json')
        with (out/'hosts.json').open('w') as f:
            run('node','tools/regression-hosts.mts',stdout=f)
    stats=verify(out,origin)
    defaults=verify_nslx(json.loads((out/'nslx-defaults.json').read_bytes()),origin)
    report=dict(source=origin,checks=stats,coverage=matrix,nslx_defaults=defaults,
                parameters={k:parameters[k] for k in ('entries','parameters','counts')})
    (out/'acceptance.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
    print('PASS',stats,len(matrix),'coverage entries')
    print('Separate public NSLX comparison', defaults)


if __name__=='__main__':
    main()
