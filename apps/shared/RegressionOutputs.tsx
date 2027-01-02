import React,{useContext,useEffect,useRef,useState} from 'react';
import {MapHost} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import {errorMessage} from './errorMessage.ts';
import {saveReport} from './TextReport.tsx';
import {regressionText} from './RegressionReport.tsx';
import {outputs,selectedColumns,type RegressionColumn} from './classicRegression.ts';
import type {ClassicResult,ClassicOptions} from './modelResults.ts';
import type {RegressionResult} from './Models.tsx';
import type {StudyData,LegacyRecord,RunModel} from './types.ts';

export function spregColumns(result:RegressionResult,rows:number){
  const items:RegressionColumn[]=[];
  function add(key:string,label:string,name:string,values:number[]){
    if(values?.length===rows&&values.every(Number.isFinite))items.push({key,label,name:'SPR_'+name,values});
  }
  if(result.regionalization){
    add('region','Region','REGION',result.regionalization.labels);
  }else{
    const reduced=result.solver?.reduced_available!==false;
    // spreg's yhat is structural predy, paired with u. Only e_pred uses
    // the reduced form, which may be unavailable for unstable spatial fits.
    add('fitted','Predicted Value','PREDIC',result.predy??result.fitted);
    add('residuals','Residual','RESIDU',result.residuals);
    if(reduced&&(result.model.startsWith('gm_combo')||['gm_lag','gm_sdm'].includes(result.model)))
      add('pred_error','Prediction Error','PRDERR',result.pred_error);
  }
  return items;
}

function SaveResults({items,columns,submit,cancel,t}: {
  items: RegressionColumn[];
  columns: string[];
  submit: (columns: ReturnType<typeof selectedColumns>) => Promise<void>;
  cancel: () => void;
  t: (label: string) => string;
}){
  const ref=useRef<HTMLDialogElement>(null);
  const [names,set]=useState(()=>Object.fromEntries(items.map(({key,name})=>[key,name])));
  const [enabled,enable]=useState(()=>items.map(()=>true));
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  let fields: ReturnType<typeof selectedColumns> | undefined,message;
  try{fields=selectedColumns(items,Object.fromEntries(items.flatMap(({key},i)=>enabled[i]?[[key,names[key]]]:[])),columns)}
  catch(e){message=t(errorMessage(e))}
  return <dialog ref={ref} data-reg-save="" onCancel={cancel}>
    <strong>{t('Save Regression Results')}</strong>
    {items.map(({key,label},i)=><div key={key}>
      <label><input type="checkbox" checked={enabled[i]} onChange={()=>enable(enabled.map((v,j)=>i===j?!v:v))}/>{t(label)}</label>
      <input data-output={key} aria-label={t(label)} disabled={!enabled[i]} value={names[key]} maxLength={128} onChange={e=>set({...names,[key]:e.target.value})}/>
    </div>)}
    {message&&<p role="alert">{message}</p>}
    <footer><button onClick={cancel}>{t('Close')}</button>
      <button data-commit="" disabled={!fields} onClick={()=>submit(fields!)}>{t('OK')}</button></footer>
  </dialog>;
}


export function classicOutput(result:ClassicResult,fields:string[],options:ClassicOptions,data:StudyData,
  labelFor:(field:string)=>string,weightLabel:string,t:(label:string)=>string,timed:boolean){
  const inputLabels=fields.map(labelFor);
  const coefficientLabels=result.names.map((name,i)=>{
    if(i>0&&i<inputLabels.length)return inputLabels[i];
    if(i===inputLabels.length&&result.model==='lag')return 'W_'+inputLabels[0];
    return name;
  });
  const text=regressionText(data.name,{fields:inputLabels,options,weightLabel},{...result,names:coefficientLabels},t);
  const items=outputs(result.model).map(([key,label,name])=>({key,label,name,values:result[key]}));
  const {fitted,residuals,pred_error,solver,...stats}=result;
  return {text,items,summary:(reports:string[])=>({...stats,...(timed?{inputLabels,coefficientLabels}:{}),
    outputs:{reports,keys:data.keys,model:result.model,fitted,residuals,pred_error}})};
}

export function reportHistory(body:string,log:string[]){
  log.unshift('>>'+new Date().toISOString()+'\n'+body);
  log.splice(10);
  return log.slice();
}

export function RegressionOutputs({reports,items,changed,run,data,epoch}:{
  reports:string[];items:RegressionColumn[];changed:boolean;run:RunModel;
  data:StudyData&{fields:string[]};epoch:number|string;
}){
  const t=usePlotText();
  const host=useContext(MapHost) as {publish:(role:string,model:LegacyRecord,reopen:boolean)=>void}|null;
  const [save,ask]=useState(false),[busy,working]=useState(false);
  const [notice,message]=useState(''),[error,warn]=useState('');
  const text=reports.join('\n');
  async function submit(columns:ReturnType<typeof selectedColumns>){
    if(changed||busy)return;
    ask(false);working(true);warn('');
    try{await run({model:'save_regression',fields:columns,keys:data.keys})}
    catch(e){warn(errorMessage(e))}
    finally{working(false)}
  }
  async function exportHistory(){
    working(true);message('');warn('');
    try{message(await saveReport(text,epoch,'Regression',t))}
    catch(e){warn(t(errorMessage(e)))}
    finally{working(false)}
  }
  return <div className="md-history">
    <button data-report="" title={reports.length===10?t('Latest 10 reports'):undefined}
      onClick={()=>host?.publish('regressionReport',{renderer:'regressionReport',title:t('Regression Report'),text,keys:data.keys},true)}>
      {t('Regression Report')}</button>
    <button id="reg-file" disabled={busy} onClick={exportHistory}>{t('Save report history')}</button>
    {items.length>0&&<button id="reg-table" disabled={changed||busy} onClick={()=>ask(true)}>{t('Save to Table')}</button>}
    {save&&!changed&&<SaveResults items={items} columns={data.fields??Object.keys(data.columns)} submit={submit} cancel={()=>ask(false)} t={t}/>}
    {notice&&<p role="status">{notice}</p>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
