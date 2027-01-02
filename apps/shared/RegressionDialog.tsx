import {runModel, type ClassicResult, type ClassicOptions} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useContext,useEffect,useRef,useState} from 'react';
import {expandedColumns,periodLabel} from './periods.ts';
import {RegressionVariables} from './RegressionVariables.tsx';
import {Models,modelReport,type RegressionResult} from './Models.tsx';
import {SpregOptions} from './SpregOptions.tsx';
import {spregDefaults,spregFields,spregRequest,type SpregSettings} from './spreg.ts';
import {saveRegression} from './regression-view.ts';
import {MapHost} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import {classicOptions,classicSpec,defaults,estimators,outputs,selectedColumns,type RegressionColumn} from './classicRegression.ts';
import {saveReport} from './TextReport.tsx';
import {regressionText} from './RegressionReport.tsx';


type RegressionDialogProps = Omit<React.ComponentProps<typeof Models>, 'view'> & {
  view?:
    | {fields: string[]; options: ClassicOptions & {classic?: boolean}}
    | React.ComponentProps<typeof Models>['view'];
  fieldOrder: string[];
  activeWeights: string;
  reportLog: string[];
};

function spregColumns(result:RegressionResult,rows:number){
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

export function RegressionDialog(props: RegressionDialogProps){
  const {view,initialFit,data,run,record,onClose,activeWeights}=props;
  const classic=view&&'classic' in view.options&&view.options.classic?view.options:null;
  const [advanced,expand]=useState(!!view&&!classic);
  const t=usePlotText(),host=useContext(MapHost) as {publish:(role:string,model:LegacyRecord,reopen:boolean)=>void}|null;
  const [fields,select]=useState<string[]>(()=>classic&&view?view.fields:[]);
  const [o,set]=useState<ClassicOptions>(()=>classic??defaults);
  const [spreg,chooseSpreg]=useState(false);
  const [settingsSpreg,setSpreg]=useState(()=>spregDefaults());
  const request=spreg?spregRequest(settingsSpreg,fields,o.weights,data.keys.length):null;
  const [, ...x]=fields;
  const fieldLabel=(f: string)=>periodLabel(props.time,f);
  const numeric=(props.fieldOrder??Object.keys(data.columns)).filter((f: string)=>Object.hasOwn(data.columns,f));
  const [resetId,resetLists]=useState(0);
  const [latest,store]=useState<{
    fields:string[]; options:ClassicOptions; spreg:SpregSettings|null; items:RegressionColumn[];
    label:string; n:number; r2?:number; reports:string[]; text:string;
  } | null>(null),[save,ask]=useState(false);
  const [busy,working]=useState(false),[error,warn]=useState('');
  const [notice,message]=useState('');
  const valid=request?request.spec:classicOptions(fields,o);
  const current=latest&&latest.fields===fields&&latest.options===o&&latest.spreg===(spreg?settingsSpreg:null);
  const pending=useRef(false);
  const lastWeights=useRef(activeWeights);
  // The manager changes the workspace matrix without replacing this dialog.
  useEffect(()=>{
    if(activeWeights===lastWeights.current)return;
    lastWeights.current=activeWeights;
    if(o.weights===''||o.weights==='active')settings({weights:activeWeights?'active':''});
  },[activeWeights]);
  const graph=o.weights!=='none';
  const available=(request?request.spec?.weights:o.weights)!=='active'||data.hasWeights;
  const weights={none:t('None'),queen:t('queen'),rook:t('rook'),active:activeWeights||t('Active weights')};
  function clear(){
    warn('');message('');
    if(current)record?.(null,null);
  }
  function settings(patch: Partial<ClassicOptions>){clear();set({...o,...patch})}
  function move(next: string[]){
    clear();select(next);setSpreg(spregFields(settingsSpreg,next));
  }
  function reset(){
    move([]);setSpreg(spregDefaults());store(null);resetLists(id=>id+1);
    set({...defaults,predictions:o.predictions,coefficientMatrix:o.coefficientMatrix});
  }
  function show(text: string){
    host?.publish('regressionReport',{renderer:'regressionReport',title:t('Regression Report'),text,keys:data.keys},true);
  }
  function appendReport(body:string){
    const report='>>'+new Date().toISOString()+'\n'+body;
    const reports=[report,...props.reportLog].slice(0,10);
    props.reportLog.splice(0,props.reportLog.length,...reports);
    message('');
    return {reports,text:reports.join('\n')};
  }
  async function execute(fit?: ClassicResult | null,open=true){
    if(!valid||pending.current)return;
    pending.current=true;working(true);warn('');
    try{
      if(request?.spec){
        const spec=request.spec;
        const snapshot=saveRegression(spec);
        const result=await run(spec) as RegressionResult;
        if(spec.weights==='active'&&lastWeights.current!==activeWeights)throw Error(t('Weights changed. Run again.'));
        if(request.warning)result.warnings=[...(result.warnings??[]),t(request.warning)];
        const report=appendReport(modelReport(data.name,spec,result,fieldLabel,weights[spec.weights as keyof typeof weights]));
        const n=result.n??result.regionalization?.labels.length;
        const items=spregColumns(result,data.keys.length);
        store({fields,options:o,spreg:settingsSpreg,items,label:t(settingsSpreg.choice.label),n,r2:result.r2,...report});
        record?.(snapshot.fields,snapshot.options,{spreg:true,model:spec.model,n,names:result.names,beta:result.beta,r2:result.r2});
        if(open)show(report.text);
        return;
      }
      const result=fit??await runModel(run,classicSpec({fields,options:o}));
      if(o.weights==='active'&&lastWeights.current!==activeWeights)throw Error(t('Weights changed. Run again.'));
      // Labels belong to the run. The model, row API and saved recipe keep
      // physical columns even when two inputs come from the same series.
      const inputLabels=fields.map(fieldLabel);
      const coefficientLabels=result.names.map((v: string,i: number)=>{
        if(i>0&&i<inputLabels.length)return inputLabels[i];
        if(i===inputLabels.length&&result.model==='lag')return 'W_'+inputLabels[0];
        return v;
      });
      const {text,reports}=appendReport(regressionText(data.name,
        {fields:inputLabels,options:o,weightLabel:weights[o.weights as keyof typeof weights]},{...result,names:coefficientLabels},t));
      const items=outputs(result.model).map(([key,label,name])=>({key,label,name,values:result[key]}));
      store({fields,options:o,spreg:null,items,label:t(estimators[result.model]),n:result.n,r2:result.r2,reports,text});
      const {fitted,residuals,pred_error,solver,...stats}=result;
      record?.(fields,o,{...stats,...(props.time?{inputLabels,coefficientLabels}:{}),outputs:{reports,keys:data.keys,model:result.model,fitted,residuals,pred_error}});
      if(open)show(text);
    }catch(e){
      const noEdges='Spatial diagnostics require at least one link';
      warn(errorMessage(e).includes(noEdges)?t(noEdges):errorMessage(e));
    }
    finally{pending.current=false;working(false)}
  }
  useEffect(()=>{
    if(classic&&(initialFit||data.keys.length<=5000))execute(initialFit as ClassicResult|undefined,false);
  },[]);
  async function saveFile(){
    working(true);message('');warn('');
    try{message(await saveReport(latest!.text,props.epoch,'Regression',t))}
    catch(e){warn(t(errorMessage(e)))}
    finally{working(false)}
  }
  async function saveTable(columns: ReturnType<typeof selectedColumns>){
    if(!current||busy)return;
    ask(false);working(true);
    try{await run({model:'save_regression',fields:columns,keys:data.keys})}
    catch(e){warn(errorMessage(e))}
    finally{working(false)}
  }
  if(advanced)return <Models {...props as React.ComponentProps<typeof Models>} view={classic?undefined:view as React.ComponentProps<typeof Models>['view']} initialFit={classic?undefined:initialFit}/>;
  const check=(k: 'predictions' | 'coefficientMatrix' | 'whiteTest',label: string,disabled=false)=><label><input data-reg-flag={k} type="checkbox" disabled={disabled} checked={o[k]}
    onChange={e=>settings({[k]:e.target.checked})}/>{t(label)}</label>;
  return <main className="reg-classic" data-spreg={spreg||undefined} aria-busy={busy}>
    <style>{css}</style>
    <header data-window-header=""><strong>{t('Regression')}</strong>
      <button data-reg-advanced="" disabled={busy} onClick={()=>{clear();expand(true)}}>{t('Advanced Models…')}</button></header>
    <fieldset disabled={busy}>
      <RegressionVariables key={resetId} columns={expandedColumns(numeric,props.time)} fields={fields}
        fieldLabel={fieldLabel} move={move} t={t}/>
      {x.length>16&&<p role="alert">{t('Choose up to 16 covariates.')}</p>}
      <div className="reg-weights"><label><input type="checkbox" disabled={!x.length} id="reg-weighted" checked={graph}
        onChange={e=>settings(e.target.checked?{weights:data.hasWeights?'active':''}:{weights:'none',estimator:'ols'})}/>{t('Weights File')}</label>
        <select id="reg-weights" disabled={!graph||!x.length} value={graph?o.weights:data.hasWeights?'active':''} aria-label={t('Weights File')} onChange={e=>settings({weights:e.target.value})}>
          <option value="" disabled>{t('Choose weights…')}</option>
          {['active','queen','rook'].map(key=><option key={key} value={key} disabled={key==='active'&&!data.hasWeights}>{weights[key as keyof typeof weights]}</option>)}
        </select>
        <button id="reg-manager" disabled={!graph||!x.length} onClick={()=>run({model:'open_weights'}).catch((e: Error)=>warn(e.message))}>{t('Weights Manager')}</button>
      </div>
      <fieldset><legend>{t('Models')}</legend>
        <div className="reg-tabs" role="group" aria-label={t('Models')}>
          {[false,true].map(value=><button key={String(value)} id={value?'reg-spreg':'reg-default'}
            aria-pressed={spreg===value} onClick={()=>{
              if(value===spreg)return;
              clear();store(null);chooseSpreg(value);
            }}>{value?'Spreg':t('Default')}</button>)}
        </div>
        {spreg?<SpregOptions settings={settingsSpreg} change={next=>{clear();setSpreg(next)}}
          fields={fields} columns={expandedColumns(numeric,props.time)} regimeFields={data.fields??numeric}
          label={fieldLabel} t={t}/>:<div className="reg-models">
          {Object.entries<string>(estimators).map(([k,v])=><label key={k}><input type="radio" name="estimator" value={k}
            disabled={!x.length||(!graph&&k!=='ols')} checked={o.estimator===k} onChange={()=>settings({estimator:k as keyof typeof estimators})}/>{t(v)}</label>)}
          {check('predictions','Pred. Val. and Res.')}{check('coefficientMatrix','Coeff. Var. Mat.')}{check('whiteTest','White Test',o.estimator!=='ols')}
        </div>}
        {(request?.error||request?.warning)&&<p className="reg-hint">{t(request.error||request.warning!)}</p>}
      </fieldset>
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error}</p>}
      {latest&&<div role="status"><button data-report="" onClick={()=>show(latest.text)}>{t('Regression Report')}</button>
        {latest.label} · {fieldLabel(latest.fields[0])} · n = {latest.n}
        {Number.isFinite(latest.r2)&&' · R² = '+latest.r2!.toFixed(6)}
        {latest.reports.length===10&&' · '+t('Latest 10 reports')}</div>}
      <footer>
        <button id="reg-run" disabled={!valid||!available} onClick={()=>execute()}>{t('Run')}</button>
        <button id="reg-table" disabled={!current||!latest.items.length} onClick={()=>ask(true)}>{t('Save to Table')}</button>
        <button id="reg-file" disabled={!latest} onClick={saveFile}>{t('Save to File')}</button>
        <button id="reg-reset" onClick={reset}>{t('Reset')}</button><button onClick={onClose}>{t('Close')}</button>
      </footer>
    </fieldset>
    {save&&current&&<SaveResults items={latest.items} columns={data.fields??Object.keys(data.columns)} submit={saveTable} cancel={()=>ask(false)} t={t}/>}
  </main>;
}

const css=`
.reg-classic{font:13px system-ui;overflow:auto;height:100%;padding:14px;box-sizing:border-box;background:Canvas;color:CanvasText}
.reg-classic header,.reg-classic footer,.reg-classic .reg-weights,.reg-classic [role=status],.reg-classic dialog>div{display:flex;gap:10px;align-items:center;margin:8px 0;flex-wrap:wrap}
.reg-classic header,.reg-classic dialog>div{justify-content:space-between}
.reg-classic header strong{font-size:17px}
.reg-classic fieldset{border:1px solid #8194a86b;border-radius:6px;min-width:0;padding:10px;margin:0}
.reg-classic>fieldset{max-width:740px;margin:auto;border:none;padding:0}
.reg-classic label{display:flex;gap:5px;align-items:center}
.reg-classic :is(input,select,button){font:inherit;min-width:0;accent-color:#07837d}
.reg-classic :is(input[readonly],select,button){border:1px solid #8298ad87;background:Field;color:FieldText;padding:5px 9px;border-radius:5px}
.reg-classic button:disabled{opacity:.45}
.reg-classic button:not(:disabled){cursor:pointer}
.reg-classic button:enabled:hover{border-color:#008578}
.reg-classic #reg-run{background:#00756e;color:white;min-width:80px}
.reg-classic #reg-reset{margin-left:auto}
.reg-classic .reg-vars{display:grid;grid-template-columns:minmax(0,1fr) 40px minmax(0,1fr);gap:10px}
.reg-classic .reg-vars section,.reg-classic .reg-arrows{display:flex;flex-direction:column;gap:5px}
.reg-classic .reg-vars select{flex:1;height:0;min-height:138px;padding:3px}
.reg-classic .reg-vars option{padding:3px 7px}
.reg-classic .reg-arrows{padding-top:21px}
.reg-classic .reg-arrows button{font-size:20px;line-height:20px}
.reg-classic #reg-add{margin-top:26px}
.reg-classic .reg-tabs{display:flex;gap:4px;margin-bottom:10px;border-bottom:1px solid #8298ad87}
.reg-classic .reg-tabs button{border:none;background:none;padding:6px 16px;border-radius:4px 4px 0 0}
.reg-classic .reg-tabs [aria-pressed=true]{background:#00756e;color:white}
.spreg-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:9px 16px;align-items:center}
.reg-classic[data-spreg] header{margin:0 0 5px}
.reg-classic[data-spreg] .reg-vars select{min-height:90px}
.reg-classic[data-spreg]>fieldset>footer{position:sticky;bottom:-14px;background:Canvas;padding:9px 0;margin:0;border-top:1px solid #8298ad87}
.spreg-options .spreg-model{grid-column:1/-1;display:flex}
.spreg-options .spreg-model select{flex:1}
.spreg-options label:not(.spreg-flag,.spreg-model){display:grid;grid-template-columns:minmax(0,1fr)}
.spreg-options input[type=number]{border:1px solid #8298ad87;border-radius:5px;padding:5px 9px}
.reg-classic .reg-hint{margin:10px 0 0}
.reg-classic .reg-models{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.reg-classic [role=alert]{color:#d26042}
.reg-classic dialog{border:1px solid #8298ad87;border-radius:8px;min-width:310px;padding:18px}
.reg-classic dialog::backdrop{background:#13233555}
.reg-classic dialog footer{justify-content:flex-end}
`;
