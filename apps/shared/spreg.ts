import gmm from './gmm.json' with {type:'json'};
import advanced from './advanced-regression.json' with {type:'json'};

// Cross-sectional choices in GeoDa's Regression dialog. Regimes use the
// same Rust estimator with a grouping field, not a second estimator ID.
const linear = {
  ols: 'Classical (OLS)', ...gmm, gmm_error: advanced.gmm_error,
  gm_lag: 'Spatial lag (GS2SLS)', tsls: 'Two-stage least squares (2SLS)'
};
const other = {probit: advanced.probit, nslx: advanced.nslx, skater_reg: advanced.skater_reg};
type Model = keyof typeof linear | keyof typeof other;
function choices(labels: Partial<Record<Model,string>>, grouped: boolean) {
  return (Object.keys(labels) as Model[]).map(model=>({
    id: model+(grouped?'_regimes':''), model, grouped, label: labels[model]!
  }));
}
export const spregModels = [
  ...choices({...linear,...other},false), ...choices(linear,true)
];

export function spregDefaults(id='ols') {
  const choice=spregModels.find(item=>item.id===id);
  if(!choice)throw Error('Choose a Spreg model.');
  return {
    choice, regime:'', constant:'many', separate:choice.model.startsWith('gm_') && choice.model!=='gm_lag',
    yend:[] as string[], q:[] as string[], order:0, lagged:null as string[]|null,
    instruments:1, lagQ:true, robust:'', adjust:true, general:true, white:false,
    spatial:choice.model==='gm_lag', moran:false, east:'', north:'', bandwidth:'',
    iterations:'1', epsilon:'0.0000001', step:false, optim:'newton', maxiter:'100',
    scale:'phimean', predictions:true, metric:'Euclidean', leafsize:'30',
    variance:'analytic', neighbors:'10', decay:'exponential',
    regions:'5', quorum:'', family:'spreg'
  };
}
export type SpregSettings=ReturnType<typeof spregDefaults>;

export function spregControls(s:SpregSettings) {
  const {model,grouped}=s.choice;
  const ols=model==='ols', lag=model==='gm_lag', tsls=model==='tsls';
  const probit=model==='probit', nslx=model==='nslx', skater=model==='skater_reg';
  const combo=model.startsWith('gm_combo'), required=tsls||model.startsWith('gm_endog_error');
  const iv=required||lag||combo, inference=ols||lag||tsls;
  const hac=inference&&s.robust==='hac';
  const iterative=model.endsWith('_het')||model.endsWith('_hom');
  const wx=!skater&&!nslx&&(grouped||inference||probit||required||combo||model==='gmm_error');
  const mask=nslx||(ols&&s.order>0);
  // An empty OLS selection explicitly requests no WX block, even at positive order.
  const noLags=ols&&s.order>0&&s.lagged?.length===0;
  const order=wx&&!noLags?s.order:0;
  const needsGraph=!(nslx||ols||tsls||probit) || order>0 || (inference&&!hac&&s.spatial);
  return {model,grouped,ols,lag,tsls,probit,nslx,skater,combo,required,iv,inference,hac,iterative,wx,mask,needsGraph,noLags,order};
}

// null keeps the default "all" live as X changes. After a selection, track
// physical fields, including individual periods, until building the mask.
export function spregFields(s:SpregSettings, [y,...x]:string[]) {
  const free=(name:string)=>name!==y&&!x.includes(name);
  return {...s,lagged:s.lagged?.filter(name=>x.includes(name))??null,
    regime:free(s.regime)?s.regime:'',yend:s.yend.filter(free),q:s.q.filter(free)};
}

export function defaultQuorum(covariates:number) {
  return Math.max(30,10*(covariates+1));
}

export function spregRequest(s:SpregSettings,[y,...x]:string[],weights:string,rows:number) {
  const {model,grouped,ols,lag,tsls,probit,nslx,skater,combo,required,iv,inference,hac,iterative,mask,needsGraph,noLags,order}=spregControls(s);
  if(!y||!x.length||x.length>16)return {error:''};
  if(needsGraph&&(!weights||weights==='none'))return {error:'Select spatial weights for this model.'};
  if(grouped&&!s.regime)return {error:'Choose a regime variable.'};
  if(iv&&((required&&!s.yend.length)||s.q.length<s.yend.length||(!s.yend.length&&s.q.length)))
    return {error:'Choose endogenous variables and at least as many instruments.'};
  if((nslx||hac)&&(!s.east||!s.north||s.east===s.north))return {error:'Choose two distinct coordinate variables.'};
  if(hac&&!(Number(s.bandwidth)>0))return {error:'Enter a positive kernel bandwidth.'};
  const selected=x.map(name=>s.lagged===null||s.lagged.includes(name));
  if(nslx&&!selected.some(Boolean))return {error:'Select at least one variable to lag.'};
  const integer=(v:string,min:number,max:number)=>Number.isSafeInteger(+v)&&+v>=min&&+v<=max;
  if(iterative&&(!integer(s.iterations,1,100)||(+s.iterations>1&&!(+s.epsilon>0&&+s.epsilon<1))))
    return {error:'Choose 1–100 iterations and a tolerance between 0 and 1.'};
  if(probit&&!integer(s.maxiter,1,10000))return {error:'Choose 1–10000 optimizer iterations.'};
  if(nslx&&(!integer(s.neighbors,s.decay==='power'?2:1,Math.min(4999,rows-1))||!integer(s.leafsize,1,Number.MAX_SAFE_INTEGER)))
    return {error:'Check the neighbor count and leaf size.'};
  const quorum=s.quorum===''?defaultQuorum(x.length):+s.quorum;
  if(skater&&(!integer(s.regions,2,32)||!integer(String(quorum),1,rows)||quorum*(+s.regions)>=rows))
    return {error:'Choose 2–32 regions and a quorum with regions × quorum below the row count.'};
  const options={
    ...(grouped&&{regimes:s.regime,constant_regi:s.constant,
      ...(!inference&&{regime_err_sep:s.separate,...(combo&&{regime_lag_sep:s.separate})})}),
    ...(iv&&{yend:s.yend,q:s.q}),
    ...((lag||combo)&&{w_lags:s.instruments,lag_q:s.lagQ}),
    ...(order>0&&{slx_lags:order}),
    ...(mask&&!noLags&&{slx_vars:selected}),
    ...(inference&&{sig2n_k:s.adjust,spat_diag:!hac&&s.spatial,
      ...(s.robust?{robust:s.robust}:grouped&&lag?{robust:'classic'}:{}),
      ...(hac&&{kernel:{x:s.east,y:s.north,bandwidth:+s.bandwidth}})}),
    ...(ols&&{moran:!hac&&s.spatial&&s.moran,white_test:!s.robust&&s.general&&s.white,nonspat_diag:s.general}),
    ...(tsls&&!grouped&&{nonspat_diag:s.general}),
    ...(iterative&&{max_iter:+s.iterations,...(+s.iterations>1&&{epsilon:+s.epsilon}),
      ...(model.endsWith('_het')&&s.step&&{step1c:true})}),
    ...(probit&&{optim:s.optim,maxiter:+s.maxiter,scalem:s.scale,predflag:s.predictions}),
    ...(nslx&&{coords:[s.east,s.north],distance_metric:s.metric,leafsize:+s.leafsize,
      var_flag:s.variance==='analytic'?1:0,neighbors:+s.neighbors,transform:s.decay}),
    ...(skater&&{n_clusters:+s.regions,quorum,model_family:s.family})
  };
  const estimator:Model|'slx'|'gm_sdm'=order>0&&ols?'slx':order>0&&lag?'gm_sdm':model;
  const warning=noLags?'No SLX variables selected. The model will run without lagged covariates.':'';
  return {spec:{model:estimator,y,x,weights:needsGraph?weights:'none',options},warning};
}
