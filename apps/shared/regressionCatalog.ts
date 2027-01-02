import advanced from './advanced-regression.json' with {type:'json'};
import gmm from './gmm.json' with {type:'json'};

export const modelNames={
  ...advanced,...gmm,
  ols:'Ordinary least squares',lag:'Spatial lag (ML)',error:'Spatial error (ML)',
  slx:'Spatially lagged X',gm_lag:'Spatial lag (GS2SLS)',tsls:'Two-stage least squares (2SLS)'
};

export type RegressionModel=keyof typeof modelNames;
export const modelGroups: {title:string; models:RegressionModel[]}[]=[
  {title:'Linear & binary',models:['ols','wls','tsls','probit']},
  {title:'Spatial regression',models:['lag','error','slx','gm_lag','nslx','sdm','sdem','gm_sdm','gns']},
  {title:'GMM error & combo',models:['gmm_error',...Object.keys(gmm) as (keyof typeof gmm)[]]},
  {title:'Panel data',models:['panel_pool','panel_fe','panel_re','panel_lag_fe','panel_error_fe','panel_lag_re','panel_error_re',
    'panel_error_pool','panel_gm_error_pool','panel_gm_error_re','panel_error_re_legacy']},
  {title:'Systems of equations',models:['sur','three_sls','sur_lag_iv','sur_error_gm','sur_error_ml']},
  {title:'Regimes & regions',models:['skater_reg','ols_endog_regimes','tsls_endog_regimes','gm_lag_endog_regimes']},
  {title:'Model search',models:['stge_classic','stge_kb','stge_pre','gets_sdm','gets_gns']}
];

const notes:Partial<Record<RegressionModel,string>>={
  ols:'Estimate a linear relationship with an intercept.',
  wls:'Weight observations by a column in your data.',
  lag:'Model how neighboring outcomes influence each other.',
  error:'Account for spatial dependence in the errors.',
  slx:'Include neighboring values of selected predictors.',
  gm_lag:'Estimate a spatial lag using instruments.',
  tsls:'Use instruments for endogenous predictors.',
  probit:'Estimate the probability of a 0 or 1 outcome.',
  nslx:'Estimate how effects decay with distance.',
  skater_reg:'Find contiguous regions with similar regression relationships.',
  sdm:'Include both neighboring outcomes and neighboring predictors.',
  sdem:'Combine lagged predictors with spatially correlated errors.',
  gm_sdm:'Estimate a spatial Durbin model using instruments.',
  gns:'Include spatial dependence in outcomes, predictors and errors.'
};
export function modelNote(model:RegressionModel){
  return notes[model]??(model.startsWith('gm_combo')?'Estimate spatial lag and error together.':
    model.startsWith('gm_endog')?'Use instruments with spatially correlated errors.':
    model.startsWith('gm')?'Estimate spatially correlated errors by moments.':'');
}

export function matchingModels(query:string,group:string,t:(s:string)=>string){
  const words=query.trim().toLowerCase().split(/\s+/);
  return modelGroups.filter(g=>!group||g.title===group).map(g=>({
    title:g.title,models:g.models.filter(id=>{
      const names=[g.title,id,id.replaceAll('_',' '),modelNames[id],modelNote(id)];
      const text=names.flatMap(v=>[v,t(v)]).join(' ').toLowerCase();
      return words.every(word=>text.includes(word));
    })
  })).filter(g=>g.models.length);
}
