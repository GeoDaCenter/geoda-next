import {runModel, type ClassicResult, type ClassicOptions} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useContext,useEffect,useRef,useState} from 'react';
import {expandedColumns,periodLabel} from './periods.ts';
import {RegressionPicker,RegIcon} from './RegressionPicker.tsx';
import {modelNames,modelNote,type RegressionModel} from './regressionCatalog.ts';
import {regressionStyles} from './regressionStyles.ts';
import {RegressionVariables} from './RegressionVariables.tsx';
import {Models,modelReport,type RegressionResult} from './Models.tsx';
import {SpregOptions} from './SpregOptions.tsx';
import {spregControls,spregDefaults,spregModels,spregFields,spregRequest,type SpregSettings} from './spreg.ts';
import {saveRegression} from './regression-view.ts';
import {MapHost} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import {classicOptions,classicSpec,defaults,outputs,selectedColumns,type RegressionColumn} from './classicRegression.ts';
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
  const [editor,edit]=useState<React.ComponentProps<typeof Models>['draft']>();
  const [restore,restoring]=useState(!!view&&!classic);
  const [picker,browse]=useState(false);
  const t=usePlotText(),host=useContext(MapHost) as {publish:(role:string,model:LegacyRecord,reopen:boolean)=>void}|null;
  const [fields,select]=useState<string[]>(()=>classic&&view?view.fields:[]);
  const [o,set]=useState<ClassicOptions>(()=>classic??defaults);
  const [custom,customize]=useState(false);
  const [model,setModel]=useState<RegressionModel>(o.estimator);
  const [settingsSpreg,setSpreg]=useState(()=>spregDefaults());
  const controls=spregControls(settingsSpreg);
  const spreg=model==='ols'?custom||controls.grouped:model!=='lag'&&model!=='error';
  const byRegime=model!=='lag'&&model!=='error'&&spregModels.find(m=>m.grouped&&m.model===controls.model);
  const lagMask=spreg&&controls.mask;
  const requiresWeights=spreg?controls.needsGraph:model!=='ols';
  const request=spreg?spregRequest(settingsSpreg,fields,o.weights,data.keys.length):null;
  const [y,...x]=fields;
  const fieldLabel=(f: string)=>periodLabel(props.time,f);
  const numeric=(props.fieldOrder??Object.keys(data.columns)).filter((f: string)=>Object.hasOwn(data.columns,f));
  const columns=expandedColumns(numeric,props.time);
  const [resetId,resetLists]=useState(0);
  const [latest,store]=useState<{
    fields:string[]; options:ClassicOptions; spreg:SpregSettings|null; items:RegressionColumn[];
    stale?:boolean; diagnostics?:ClassicResult['diagnostics']; label:string; n:number; r2?:number; reports:string[]; text:string;
  } | null>(null),[save,ask]=useState(false);
  const [busy,working]=useState(false),[error,warn]=useState('');
  const [notice,message]=useState('');
  const valid=request?request.spec:classicOptions(fields,o);
  const current=latest&&!latest.stale&&latest.fields===fields&&latest.options===o&&latest.spreg===(spreg?settingsSpreg:null);
  const pending=useRef(false);
  const lastWeights=useRef(activeWeights);
  // The manager changes the workspace matrix without replacing this dialog.
  useEffect(()=>{
    if(activeWeights===lastWeights.current)return;
    lastWeights.current=activeWeights;
    if(o.weights==='none'||o.weights==='active')settings({weights:activeWeights?'active':'none'});
  },[activeWeights]);
  const available=(request?request.spec?.weights:o.weights)!=='active'||data.hasWeights;
  const selected=settingsSpreg.lagged??x;
  const missing=!y?'Choose the dependent variable (Y).':!x.length?'Add at least one predictor (X).':
    x.length>16?'Choose up to 16 covariates.':lagMask&&!selected.length?'Select at least one variable to lag.':
    !available||requiresWeights&&o.weights==='none'?'Select spatial weights for this model.':request?.error;
  const effective=spreg&&controls.lag&&controls.order>0?'gm_sdm':model;
  const weights={none:t('None'),queen:t('queen'),rook:t('rook'),active:activeWeights||t('Active weights')};
  function clear(){
    warn('');message('');
    if(current)store({...latest,items:[],stale:true});
    if(current)record?.(null,null);
  }
  function settings(patch: Partial<ClassicOptions>){clear();set({...o,...patch})}
  function move(next: string[]){
    clear();select(next);setSpreg(spregFields(settingsSpreg,next));
  }
  function change(next:SpregSettings){clear();setSpreg(next)}
  function full(id:RegressionModel){
    clear();
    // Match the editor's model-change default when its selector excludes None.
    const weights=o.weights==='none'&&id!=='ols'?(data.hasWeights?'active':'queen'):o.weights;
    edit({model:id,fields,weights,options:id===effective?request?.spec?.options:undefined});
  }
  // Keep each model's choices while comparing specifications. Prune masks
  // by physical column when returning to a draft with a different X list.
  const white=useRef(o.whiteTest);
  const drafts=useRef<Partial<Record<RegressionModel,SpregSettings>>>({});
  function choose(id:RegressionModel){
    browse(false);
    if(id===model)return;
    const classicId=id==='ols'||id==='lag'||id==='error';
    if(!classicId&&id!=='slx'&&!spregModels.some(m=>m.model===id))return full(id);
    drafts.current[model]=settingsSpreg;
    const next=drafts.current[id]??(id==='slx'?{...spregDefaults(),order:1}:spregDefaults(classicId?'ols':id));
    setSpreg(spregFields(next,fields));
    setModel(id);
    if(model==='ols')white.current=o.whiteTest;
    settings({estimator:classicId?id:'ols',whiteTest:id==='ols'&&white.current});
  }
  function reset(){
    drafts.current={};white.current=false;setModel('ols');customize(false);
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
    if(!valid||pending.current||missing)return;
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
        store({fields,options:o,spreg:settingsSpreg,items,label:t(modelNames[spec.model]),n,r2:result.r2,...report});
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
      store({fields,options:o,spreg:null,items,diagnostics:result.diagnostics,label:t(modelNames[result.model]),n:result.n,r2:result.r2,reports,text});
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
  if(editor||restore)return <Models {...props as React.ComponentProps<typeof Models>} draft={editor}
    view={restore?view as React.ComponentProps<typeof Models>['view']:undefined}
    initialFit={restore?initialFit:undefined} onBack={(next,weights)=>{
      record?.(null,null);
      // The full editor can also have a saved CSR matrix. It is local to
      // that recipe and cannot be reused as the workspace's active graph.
      if(restore||next.length!==fields.length||next.some((f,i)=>f!==fields[i]))move(next);
      if(restore||weights!==editor?.weights)set({...o,weights:weights==='csr'?'none':weights});
      edit(undefined);restoring(false);store(null);
    }}/>;
  const check=(k:'predictions'|'coefficientMatrix'|'whiteTest',label:string)=>
    <label><input data-reg-flag={k} type="checkbox" checked={o[k]} onChange={e=>settings({[k]:e.target.checked})}/>{t(label)}</label>;
  const showWeights=!spreg||controls.needsGraph||controls.inference&&!controls.hac||controls.wx;
  const preview=[...x.map(fieldLabel),...(spreg?settingsSpreg.yend.map(fieldLabel):[])];
  if(model==='lag'||spreg&&(controls.lag||controls.combo))preview.push('W('+fieldLabel(y??'Y')+')');
  if(model==='nslx')for(const f of x)if(selected.includes(f))preview.push('W(α)·'+fieldLabel(f));
  if(spreg)for(let i=1;i<=controls.order;i++){
    for(const f of x)if(!lagMask||selected.includes(f))preview.push(['','W','W²','W³'][i]+'('+fieldLabel(f)+')');
  }
  const tests=current&&latest.diagnostics?.filter(d=>['lmlag','lmerr','rlmlag','rlmerr'].includes(d.id)&&d.p!=null);
  return <main className="reg-classic" aria-busy={busy}>
    <style>{regressionStyles}</style>
    <header data-window-header="">
      <RegIcon name="chart" size={21}/><strong>{t('Regression')}</strong>
      <small>{data.name} · {data.keys.length} {t('observations')}</small>
      <button data-reg-advanced="" disabled={busy} onClick={()=>full(effective)}><RegIcon name="sliders"/>{t('Full editor')}</button>
      <button className="reg-icon" aria-label={t('Close')} disabled={busy} onClick={onClose}><RegIcon name="close"/></button>
    </header>
    <fieldset disabled={busy}>
      <RegressionVariables key={resetId} columns={columns} fields={fields} fieldLabel={fieldLabel} move={move} t={t}/>
      <div className="reg-setup">
        <div className="reg-line">
          <strong className="reg-title">{t(modelNames[effective])}</strong>
          <button id="reg-model" aria-haspopup="dialog" onClick={()=>browse(true)}><RegIcon name="grid"/>{t('All models')}<RegIcon name="down" size={13}/></button>
        </div>
        <p className="reg-note">{t(modelNote(effective))}</p>
        <div className="reg-quick" role="group" aria-label={t('Models')}>
          {(['ols','slx','lag','error'] as const).map(id=>
            <button key={id} data-quick-model={id} aria-pressed={model===id} title={t(modelNote(id))}
              onClick={()=>choose(id)}>{id==='ols'||id==='slx'?id.toUpperCase():t(id==='lag'?'Spatial Lag':'Spatial Error')}</button>)}
        </div>
        <section>
          <label className="reg-y"><b>Y</b>{t('Dependent Variable')}
            <select id="reg-dependent" value={y??''} onChange={e=>move([e.target.value,...x])}>
              <option value="" disabled>{t('Select field')}</option>
              {columns.filter(f=>!x.includes(f)).map(f=><option key={f} value={f}>{fieldLabel(f)}</option>)}
            </select>
          </label>
          <div className="reg-line reg-xhead"><b>X</b><strong>{t('Predictors')}</strong><small>{x.length} / 16</small>
            {x.length>0&&<button id="reg-none" onClick={()=>move(fields.slice(0,1))}>{t('Clear all')}</button>}</div>
          <div id="reg-x">
            {!x.length&&<small>{t('Click variables to add predictors.')}</small>}
            {x.map(f=><div key={f} data-term={f}>
              <span>{fieldLabel(f)}</span>
              {lagMask&&<label><input type="checkbox" data-lag={f} checked={selected.includes(f)}
                onChange={e=>change({...settingsSpreg,lagged:e.target.checked?[...selected,f]:selected.filter(v=>v!==f)})}/>
                {t('Lag X')}</label>}
              <button className="reg-icon" data-remove={f} aria-label={t('Remove covariate')+' · '+fieldLabel(f)}
                onClick={()=>move(fields.filter(v=>v!==f))}><RegIcon name="close" size={14}/></button>
            </div>)}
          </div>
          {model==='slx'&&<label className="reg-order">{t('SLX lags of X')}
            <select id="spreg-order" value={settingsSpreg.order} onChange={e=>change({...settingsSpreg,order:+e.target.value})}>
              {[1,2,3].map(v=><option key={v}>{v}</option>)}
            </select></label>}
        </section>
        {showWeights&&<section>
          <div className="reg-line reg-weightline"><strong>{t('Spatial weights')}</strong>
            <small>{t(requiresWeights?'Required':'Optional')}</small>
            <select id="reg-weights" value={o.weights} aria-label={t('Spatial weights')} onChange={e=>settings({weights:e.target.value})}>
              {(['none','active','queen','rook'] as const).map(key=><option key={key} value={key}
                disabled={key==='active'&&!data.hasWeights}>{weights[key]}</option>)}
            </select>
            <button id="reg-manager" onClick={()=>run({model:'open_weights'}).catch((e:Error)=>warn(e.message))}>{t('Weights Manager')}</button>
          </div>
          {!requiresWeights&&<small>{t(spreg?'Weights apply when spatial terms or tests are enabled.':'Choose weights to include spatial diagnostics.')}</small>}
        </section>}
        {byRegime&&<div className="reg-switches">
          <label><input id="reg-grouped" type="checkbox" checked={controls.grouped} onChange={e=>change({...settingsSpreg,
            choice:e.target.checked?byRegime:spregDefaults(controls.model).choice,regime:''})}/>{t('By regime')}</label>
          {model==='ols'&&!controls.grouped&&<label><input id="reg-custom" type="checkbox" checked={custom}
            onChange={e=>{clear();customize(e.target.checked)}}/>{t('Customize inference')}</label>}
        </div>}
        {spreg?<SpregOptions settings={settingsSpreg} change={change} fields={fields} columns={columns}
          regimeFields={data.fields??numeric} label={fieldLabel} t={t}/>:
          <details className="reg-options">
            <summary>{t('Diagnostics and report')}</summary>
            <div>{model==='ols'&&check('whiteTest','White Test')}{check('predictions','Pred. Val. and Res.')}{check('coefficientMatrix','Coeff. Var. Mat.')}</div>
          </details>}
      </div>
      <footer className="reg-actions">
        {latest&&<div className="reg-result">
          <div className="reg-line"><strong>{current?'':t('Previous run')+' · '}{latest.label} · {fieldLabel(latest.fields[0])} · n = {latest.n}{Number.isFinite(latest.r2)&&' · R² = '+latest.r2!.toFixed(4)}</strong>
            <button data-report="" title={latest.reports.length===10?t('Latest 10 reports'):undefined} onClick={()=>show(latest.text)}>{t('Regression Report')}</button>
            <button id="reg-file" onClick={saveFile}>{t('Save to File')}</button>
            <button id="reg-table" disabled={!current||!latest.items.length} onClick={()=>ask(true)}>{t('Save to Table')}</button>
          </div>
          {tests&&tests.length>0&&<div className="reg-tests">{tests.map(d=><small key={d.id}>{t(d.name)} · p {d.p!<.001?'< 0.001':'= '+d.p!.toFixed(3)}</small>)}</div>}
        </div>}
        {notice&&<p role="status">{notice}</p>}
        {error&&<p role="alert">{error}</p>}
        <div className="reg-line">
          <div role="status" className="reg-preview">{missing?t(missing):<>
            <RegIcon name="check"/><span>{fieldLabel(y!)} ~ {preview.join(' + ')}</span></>}</div>
          <button id="reg-reset" onClick={reset}>{t('Reset')}</button>
          <button id="reg-run" disabled={!valid||!!missing} onClick={()=>execute()}><RegIcon name="run"/>{t('Run')}</button>
        </div>
      </footer>
    </fieldset>
    {picker&&<RegressionPicker current={effective} choose={choose} close={()=>browse(false)}/>}
    {save&&current&&<SaveResults items={latest.items} columns={data.fields??Object.keys(data.columns)} submit={saveTable} cancel={()=>ask(false)} t={t}/>}
  </main>;
}
