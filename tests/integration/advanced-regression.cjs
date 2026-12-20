// Same dialog actions and independent spreg checks in Chrome and Electron.
const reference = require('../reference/spreg-phase5.json').cases;
const {atol, rtol} = require('../reference/regression-tolerances.json').phase5;
const samples = {guerry:['ols'],grid: ['ols','slx','gm_combo','probit','exponential','power'], panel: [
  'panel_pool','panel_fe','panel_re','panel_lag_fe','panel_error_fe','panel_error_pool','panel_gm_error_pool',
  'panel_error_re','panel_lag_re','panel_gm_error_re','panel_gm_error_re_full'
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
  const values = {...result, theta:result.panel?.theta,
    chow:result.diagnostics.map(d => [d.stat,d.p]), lr:result.diagnostics.flatMap(d => [d.stat,d.p])};
  for (const [field,target] of Object.entries(expected)) compare(values[field], target, key+'/'+field);
  return result.beta;
}
module.exports = {samples,verify};
