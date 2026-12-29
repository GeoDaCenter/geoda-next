// Classic regression recipes deliberately store only fields and settings.
const estimators={ols:'Classic',lag:'Spatial Lag',error:'Spatial Error'};
/** @type {import('./modelResults.ts').ClassicOptions & {classic:true}} */
const defaults={classic:true,estimator:'ols',weights:'none',whiteTest:false,coefficientMatrix:false,predictions:false};
function classicOptions(fields,options){
  if(fields.length<2||fields.length>17||new Set(fields).size!==fields.length||
    Object.keys(options).some(k=>!Object.hasOwn(defaults,k)))return null;
  const o={...defaults,...options};
  if(o.classic!==true||!Object.hasOwn(estimators,o.estimator)||!['none','queen','rook','active'].includes(o.weights)||
    ![o.whiteTest,o.coefficientMatrix,o.predictions].every(x=>typeof x==='boolean')||
    (o.estimator!=='ols'&&o.weights==='none'))return null;
  return o;
}
/** @param {{fields: string[], options: import('./modelResults.ts').ClassicOptions}} view */
function classicSpec({fields:[y,...x],options:o}){
  return {model:o.estimator,y,x,weights:o.weights,
    options:{classic_report:/** @type {const} */ (true),white:o.whiteTest&&o.estimator==='ols',covariance:o.coefficientMatrix}};
}
function outputs(model){
  const prefix={ols:'OLS_',lag:'LAG_',error:'ERR_'}[model];
  return [['fitted','Predicted Value',prefix+'PREDIC'],['residuals','Residual',prefix+'RESIDU'],
    ...(model==='ols'?[]:[['pred_error','Prediction Error',prefix+'PRDERR']])];
}
function saveColumns(fit,names,columns){
  const used=new Set(columns.map(n=>n.toLowerCase()));
  const fields=[];
  for(const [key] of outputs(fit.model)){
    if(names[key]===undefined)continue;
    const field=names[key].trim();
    if(!field||used.has(field.toLowerCase()))throw Error('Choose distinct new column names.');
    used.add(field.toLowerCase());
    fields.push({field,values:fit[key]});
  }
  if(!fields.length||fields.length!==Object.keys(names).length)throw Error('Choose available results to save.');
  return fields;
}
module.exports={classicOptions,classicSpec,defaults,estimators,outputs,saveColumns};
