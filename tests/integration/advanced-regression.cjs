// Same dialog actions and independent spreg checks in Chrome and Electron.
const reference = {...require('../reference/spreg-regimes-and-panels.json').cases};
for (const [key, value] of Object.entries(require('../reference/spreg-extended.json').cases)) {
  if (Object.hasOwn(reference,key)) throw Error('Duplicate regression case '+key);
  reference[key]=value;
}
const {atol, rtol} = require('../reference/regression-tolerances.json').phase5;
const samples = {guerry:['ols'],grid: ['ols','slx','gm_combo','probit','exponential','power','sdm','olswhite','lag_mixedFalse','sur','stge_kb_y','skater_reg','ols_endog_regimes','tsls_endog_regimes','gm_lag_endog_regimes','ols_endog_regimes_auto','wide',
  'joint_gm_error_mixed','joint_gm_endog_error_hom_mixed_iv','joint_gm_combo_het_all',
  'joint_gm_error_het_wrapper','joint_gm_error_hom_hom_sc','joint_gm_error_het_slx'], panel: [
  'panel_pool','panel_fe','panel_re','panel_lag_fe','panel_error_fe','panel_error_pool','panel_gm_error_pool',
  'panel_error_re','panel_lag_re','panel_gm_error_re','panel_gm_error_re_full','panel_lag_fe_time_wx','scores'
]};
function verify(key, result) {
  const {expected, spec} = reference[key];
  if (result.model !== spec.model) throw Error('Wrong regression for ' + key);
  function compare(a, b, label) {
    if (b === null) {
      if (a !== null) throw Error(label + ' unexpected inference');
    } else if (Array.isArray(b)) {
      if (!Array.isArray(a) || a.length !== b.length) throw Error(label + ' dimensions');
      b.forEach((v,i) => compare(a[i],v,label+'['+i+']'));
    } else if (!Number.isFinite(a) || Math.abs(a-b) > atol + rtol*Math.abs(b)) {
      throw Error(label + ' ' + a + ' vs ' + b);
    }
  }
  const values = {...result, iterations:result.solver?.iterations, theta:result.panel?.theta,
    chow:result.diagnostics.filter(d=>d.id.startsWith("chow_")).map(d => [d.stat,d.p]), lr:result.diagnostics.flatMap(d => [d.stat,d.p])};
  for (const d of result.diagnostics) values[d.id]=[d.stat,d.p];
  if(result.impacts){
    const i=result.impacts;
    values.effects=i.rows.map(v=>[v.direct,v.indirect,v.total]);
    values.multipliers=[i.adi,i.aii,i.ati,i.power];
  }
  if (result.equations) values.errors=result.equations.map(e=>e.residuals);
  if (result.search) values.selection=['OLS','LAG','ERROR','SARSAR','SLX','SDM','SLX-ERR','GNS'].indexOf(result.search.selected);
  if(result.regionalization){
    values.regions=result.regionalization.labels;
    values.edges=result.regionalization.cuts.map(v=>v.edge);
    values.chosen_ssr=result.regionalization.score;
    values.selected=result.regionalization.selected;
    values.cuts=result.regionalization.cuts.map(v=>v.sse);
  }
  for (const [field,target] of Object.entries(expected)) compare(values[field], target, key+'/'+field);
  return result.beta;
}
module.exports = {samples,verify};
