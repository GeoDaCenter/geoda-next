"""Vol I §§9.4.1–2. Compare GeoDa's OLS and period-major export on the Oaxaca panel."""
from hashlib import sha256
from io import StringIO
from math import isclose
from pathlib import Path
import csv
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit116','web-visit116']
IMAGES=['save-panel116','regimes-before116','regimes-did116','regimes-control116']


def near(x,y,eps=1e-9):
    return isclose(x,y,rel_tol=1e-11,abs_tol=eps)


def policy(r):
    d=r['native-visit116']
    ref=read(ROOT/'tests/reference/averages-panel.json')
    src=features('Oaxaca')
    check(ref['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and len(src)==570 and
          ref['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95','Oaxaca sample and C++ revision')
    check(d['group']==dict(groups=['p_PHA'],labels=['2000','2010','2020']),'Grouped variable')
    ids=[str(f['id']) for f in src]
    treated=[i for i,f in enumerate(src) if f['properties']['ALTID']>=1807]
    mask=set(treated)
    check(len(mask)==190 and d['treated']==d['final']==sorted(ids[i] for i in treated),'High altitude municipalities')
    cases=d['cases']
    check(set(cases)==set(ref['cases'])|{'control'},'Five original regressions and the untreated trend')
    checked=0

    def panel(file,mode,dummy=False):
        c=cases[mode]
        model=c['report']
        terms=[x['term'] for x in model['coefficients']]
        columns=['STID','KEY','PERIOD','p_PHA']+[k for k in ['TIME','SPACE','INTERACT'] if k in terms]
        if not dummy:columns+=['OLS_PREDIC','OLS_RESIDU']
        check(file['filename']==('high-altitude.tsv' if dummy else 'Oaxaca.csv') and file['blocked'] is True
              and file['header']==columns,'Export dialog settings')
        line=csv.reader(StringIO(file['contents']),delimiter='\t' if dummy else ',')
        check(next(line,None)==columns,'File header')
        cells=list(line)
        check(len(cells)==model['n'] and len(file['head'])==5,'File row count')
        slots=[i for i in range(570) if mode!='control' or i not in mask]
        years=([2000] if mode=='before' else [2020] if mode=='after' else [2000,2020])
        check(len(cells)==len(slots)*len(years),'Panel dimensions')
        payload=sha256()
        rss=0
        for k,row in enumerate(cells):
            i=slots[k%len(slots)]
            year=years[k//len(slots)]
            g,post=int(i in mask),int(year==(2000 if mode=='reverse' else 2020))
            factors=dict(CONSTANT=1,TIME=post,SPACE=g,INTERACT=g*post)
            check(len(row)==len(columns) and row[:3]==[str(k+1),ids[i],str(year)],'Stacked row and source identity')
            value=src[i]['properties'][f'p_PHA{year%100:02d}']
            check(near(float(row[3]),value),'p_PHA by observation and year')
            cols=columns[4:] if dummy else columns[4:-2]
            dummies=[int(v) for v in row[4:4+len(cols)]]
            check(dummies==[factors[col] for col in cols],'Time, space and interaction indicators')
            payload.update((' '.join(map(str,[k+1,i,year]+dummies))+'\n').encode())
            if not dummy:
                fit=sum(b['estimate']*factors[b['term']] for b in model['coefficients'])
                check(near(float(row[-2]),fit) and near(float(row[-1]),value-fit),'OLS prediction and residual')
                rss+=float(row[-1])**2
            if k<5:
                expected=file['head'][k]
                check(expected[:3]==row[:3] and len(expected)==len(columns) and
                      all(near(float(a),float(b),.0000051) for a,b in zip(expected[3:],row[3:])),'Preview rows')
        if not dummy:check(near(rss,model['sse']),'Residual sum of squares')
        if mode!='control':
            check(payload.hexdigest()==ref['cases'][mode]['panels'],'GeoDa LineChartView panel ordering and dummy columns')
        return len(cells)

    checked+=panel(d['dummy'],'before',True)
    for mode,c in cases.items():
        model=c['report']
        terms=model['coefficients']
        ids_term=['CONSTANT']+(['SPACE'] if mode in ['before','after'] else ['TIME'] if mode in ['control','time']
                              else ['SPACE','TIME','INTERACT'])
        check([b['term'] for b in terms]==ids_term and len(c['terms'])==len(terms)
              and model['df']==model['n']-len(terms),'Regression design')
        title='Compare Regimes' if ids_term[-1]=='SPACE' else 'Compare Time Periods' if ids_term[-1]=='TIME' else 'Difference-in-Differences'
        check(c['title']==title+' · OLS','Report mode')
        for row,b in zip(c['terms'],terms):
            term=b['term']
            if term=='TIME':term='T2020_2000' if mode=='reverse' else 'T2000_2020'
            check(row==[term,f"{b['estimate']:.5f}",f"{b['se']:.5f}",f"{b['t']:.4f}",
                        '< 0.0001' if b['p']<.0001 else f"{b['p']:.4f}"],'Formatted coefficient table')
        if mode!='control':
            cpp=ref['cases'][mode]
            check(model['n']==cpp['n'] and near(model['f'],cpp['f']) and near(model['r2'],cpp['r2']) and
                  near(model['sse'],cpp['rss']) and all(near(b['estimate'],x) and near(b['se'],s)
                  for b,x,s in zip(terms,cpp['beta'],cpp['se'])),'GeoDa classicalRegression '+mode)
        if len(terms)==2:
            check(near(c['comparison']['f'],model['f']) and near(terms[1]['t']**2,model['f']) and
                  near(c['comparison']['p'],model['p']) and near(terms[1]['p'],model['p']),'Dummy regression and ANOVA')
        else:check(c['comparison'] is None and terms[-1]['p']<.0001,'Interaction significance')
        checked+=panel(c['file'],mode)

    def means(mode):
        return [row[2] for row in cases[mode]['values']]
    check(means('before')==['10.45','14.74'] and means('after')==['79.51','73.90'] and
          means('control')==['14.74','73.90'],'Figures 9.14 and 9.17')
    beta=[c['estimate'] for c in cases['did']['report']['coefficients']]
    check([round(b,2) for b in beta]==[14.74,-4.29,59.16,9.90] and
          near(beta[3],-cases['reverse']['report']['coefficients'][-1]['estimate']) and
          near(beta[2],cases['control']['report']['coefficients'][-1]['estimate']),'Figures 9.16 and 9.17')
    return dict(treated=len(mask),control=380,observations=1140,exportedRows=checked,
                originalModels=5,coefficients=beta,afterGap=cases['after']['comparison']['difference'])


CASES=[('1/9','9.4 9.4.1 9.4.2 9.4.2.1 9.4.2.2',policy)]
CHANGES=[('native-visit116',p,bad,policy) for p,bad in [
    (['group','labels',1],'2012'),(['treated',0],'x'),(['final',189],'x'),(['dummy','filename'],'high-altitude.csv'),
    (['dummy','blocked'],False),(['dummy','header',1],'STID'),(['dummy','head',0,1],'bad'),(['dummy','contents'],''),
    (['cases','before','report','coefficients',1,'se'],1),(['cases','after','values',0,2],'79.50'),
    (['cases','time','report','sse'],1),(['cases','time','comparison','f'],0),
    (['cases','did','terms',3,1],'9.89'),(['cases','did','file','contents'],'bad data'),
    (['cases','reverse','report','coefficients',3,'estimate'],9.9),(['cases','control','values',1,2],'14.74'),
    (['cases','control','file','head',2,1],'invalid'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit116',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book116.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book116.json'),'changed book116 evidence')
