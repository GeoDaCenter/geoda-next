import type {ClassicOptions,ClassicResult,Estimator} from './modelResults.ts';
import {isRecord,oneOf} from './guards.ts';
// Classic regression recipes deliberately store only fields and settings.
const estimators={ols:'Classic',lag:'Spatial Lag',error:'Spatial Error'};
const defaults: ClassicOptions & {classic:true}={classic:true,estimator:'ols',weights:'none',whiteTest:false,coefficientMatrix:false,predictions:false};
function classicOptions(fields: string[],options: unknown){
  if(!isRecord(options))return null;
  if(fields.length<2||fields.length>17||new Set(fields).size!==fields.length||
    Object.keys(options).some(k=>!Object.hasOwn(defaults,k)))return null;
  const o: Record<string,unknown>={...defaults,...options};
  if(o.classic!==true||!oneOf(o.estimator,['ols','lag','error'])||!oneOf(o.weights,['none','queen','rook','active'])||
    typeof o.whiteTest!=='boolean'||typeof o.coefficientMatrix!=='boolean'||typeof o.predictions!=='boolean'||
    (o.estimator!=='ols'&&o.weights==='none'))return null;
  return {classic:true as const,estimator:o.estimator,weights:o.weights,whiteTest:o.whiteTest,coefficientMatrix:o.coefficientMatrix,predictions:o.predictions};
}
function classicSpec({fields:[y,...x],options:o}: {fields: string[];options: ClassicOptions}){
  if(y===undefined)throw Error('Choose a dependent variable.');
  return {model:o.estimator,y,x,weights:o.weights,
    options:{classic_report:true as const,white:o.whiteTest&&o.estimator==='ols',covariance:o.coefficientMatrix}};
}
type Output = ['fitted'|'residuals'|'pred_error',string,string];
function outputs(model: Estimator): Output[]{
  const prefix={ols:'OLS_',lag:'LAG_',error:'ERR_'}[model];
  return [['fitted','Predicted Value',prefix+'PREDIC'],['residuals','Residual',prefix+'RESIDU'],
    ...(model==='ols'?[]:[['pred_error','Prediction Error',prefix+'PRDERR'] as Output])];
}
function saveColumns(fit: Pick<ClassicResult,'model'|Output[0]>,names: Record<string,string>,columns: string[]){
  return selectedColumns(outputs(fit.model).map(([key,label,name])=>({key,label,name,values:fit[key]})),names,columns);
}
export type RegressionColumn={key:string;label:string;name:string;values:number[]};
export function selectedColumns(items:RegressionColumn[],names: Record<string,string>,columns: string[]){
  const used=new Set(columns.map(n=>n.toLowerCase()));
  const fields=[];
  for(const {key,values} of items){
    if(names[key]===undefined)continue;
    const field=names[key].trim();
    if(!field||used.has(field.toLowerCase()))throw Error('Choose distinct new column names.');
    used.add(field.toLowerCase());
    fields.push({field,values});
  }
  if(!fields.length||fields.length!==Object.keys(names).length)throw Error('Choose available results to save.');
  return fields;
}
export {classicOptions,classicSpec,defaults,estimators,outputs,saveColumns};
